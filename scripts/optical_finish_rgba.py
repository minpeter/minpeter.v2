#!/usr/bin/env python3
"""
PETERMADE 결 / GYUL — Transparent RGBA Optical Finishing Pipeline

Takes a 16-bit Display-P3/sRGB supersampled RGBA PNG (e.g. 1536x2304 at 1.5x)
and produces a crisp, halo-free 1024x1536 WebP turntable frame:
  1. Exact 16-bit RGBA ingest via ImageMagick -> float32 [0, 1]
  2. Linear premultiplication -> separable Mitchell-Netravali (B=1/3, C=1/3) downscale
  3. Clean unpremultiply -> alpha-eroded luminance-only USM (zero silhouette ringing)
  4. Fixed-seed midtone-weighted monochrome CMOS grain strictly masked by alpha
  5. 6-px morphological RGB edge bleed into alpha == 0 (prevents 4:2:0 dark fringes)
  6. Deterministic Bayer +/-0.5 LSB dither -> ImageMagick sharp-YUV / exact-alpha WebP
"""

from __future__ import annotations

import struct
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

DEFAULT_DISPLAY_P3_ICC = Path(__file__).resolve().parent / "profiles" / "srgb_p3d65_display.icc"


def inject_webp_icc(webp_path: Path, icc_bytes: bytes) -> None:
    """Losslessly inject/replace an ICCP chunk in an extended WebP (VP8X) container."""
    data = webp_path.read_bytes()
    if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        raise ValueError(f"Not a RIFF/WEBP file: {webp_path}")

    chunks: list[tuple[bytes, bytes]] = []
    pos = 12
    while pos < len(data):
        cid = data[pos : pos + 4]
        csz = struct.unpack("<I", data[pos + 4 : pos + 8])[0]
        payload = data[pos + 8 : pos + 8 + csz]
        if cid != b"ICCP":
            chunks.append((cid, payload))
        pos += 8 + csz + (csz & 1)

    if not chunks or chunks[0][0] != b"VP8X":
        raise ValueError(f"Expected VP8X extended WebP header in {webp_path}")

    vp8x = bytearray(chunks[0][1])
    vp8x[0] |= 0x20  # Set ICCP flag (bit 5) per RFC 9649
    chunks[0] = (b"VP8X", bytes(vp8x))
    chunks.insert(1, (b"ICCP", icc_bytes))

    body = bytearray(b"WEBP")
    for cid, payload in chunks:
        body.extend(cid)
        body.extend(struct.pack("<I", len(payload)))
        body.extend(payload)
        if len(payload) & 1:
            body.append(0)

    out = b"RIFF" + struct.pack("<I", len(body)) + bytes(body)
    webp_path.write_bytes(out)


def srgb_to_linear(x: np.ndarray) -> np.ndarray:
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)


def linear_to_srgb(x: np.ndarray) -> np.ndarray:
    x = np.clip(x, 0.0, 1.0)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * (x ** (1.0 / 2.4)) - 0.055)


def mitchell_kernel_1d(x: np.ndarray, b: float = 1.0 / 3.0, c: float = 1.0 / 3.0) -> np.ndarray:
    ax = np.abs(x)
    ax2 = ax * ax
    ax3 = ax2 * ax
    k = np.zeros_like(ax)
    m1 = ax < 1.0
    m2 = (ax >= 1.0) & (ax < 2.0)
    k[m1] = ((12 - 9 * b - 6 * c) * ax3[m1] + (-18 + 12 * b + 6 * c) * ax2[m1] + (6 - 2 * b)) / 6.0
    k[m2] = (
        (-b - 6 * c) * ax3[m2]
        + (6 * b + 30 * c) * ax2[m2]
        + (-12 * b - 48 * c) * ax[m2]
        + (8 * b + 24 * c)
    ) / 6.0
    return k


def resample_mitchell(arr: np.ndarray, target_h: int, target_w: int) -> np.ndarray:
    """Separable Mitchell-Netravali (B=1/3, C=1/3) resampler on H x W x C float32."""
    if arr.shape[0] == target_h and arr.shape[1] == target_w:
        return arr

    def resample_axis0(img: np.ndarray, out_n: int) -> np.ndarray:
        in_n = img.shape[0]
        scale = in_n / float(out_n)
        support = 2.0 * max(1.0, scale)
        centers = (np.arange(out_n, dtype=np.float32) + 0.5) * scale - 0.5
        left = np.floor(centers - support).astype(np.int32)
        k_len = int(np.ceil(2.0 * support)) + 2
        offsets = np.arange(k_len, dtype=np.int32)[None, :] + left[:, None]
        dist = (offsets - centers[:, None]) / max(1.0, scale)
        w = mitchell_kernel_1d(dist)
        w = w / np.maximum(np.sum(w, axis=1, keepdims=True), 1e-8)
        idx = np.clip(offsets, 0, in_n - 1)
        out = np.zeros((out_n, img.shape[1], img.shape[2]), dtype=np.float32)
        for j in range(k_len):
            out += img[idx[:, j]] * w[:, j, None, None]
        return out

    tmp = resample_axis0(arr, target_h)
    tmp_t = np.transpose(tmp, (1, 0, 2))
    out_t = resample_axis0(tmp_t, target_w)
    return np.transpose(out_t, (1, 0, 2))


def morphological_edge_bleed(rgb: np.ndarray, alpha: np.ndarray, radius: int = 6) -> np.ndarray:
    """Dilate valid RGB pixels into transparent alpha == 0 neighbors."""
    valid = alpha > (1.0 / 255.0)
    out = rgb.copy()
    mask = valid.copy()
    for _ in range(radius):
        pad_rgb = np.pad(out, ((1, 1), (1, 1), (0, 0)), mode="edge")
        pad_m = np.pad(mask.astype(np.float32), ((1, 1), (1, 1)), mode="constant", constant_values=0.0)
        acc = np.zeros_like(out)
        wsum = np.zeros(alpha.shape, dtype=np.float32)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy == 0 and dx == 0:
                    continue
                sl_y = slice(1 + dy, 1 + dy + out.shape[0])
                sl_x = slice(1 + dx, 1 + dx + out.shape[1])
                wm = pad_m[sl_y, sl_x]
                acc += pad_rgb[sl_y, sl_x] * wm[..., None]
                wsum += wm
        fill_here = (~mask) & (wsum > 0.0)
        if not np.any(fill_here):
            break
        out[fill_here] = acc[fill_here] / wsum[fill_here, None]
        mask[fill_here] = True
    return out


def finish_rgba_frame(
    src_png: Path,
    out_webp: Path,
    target_w: int = 1024,
    target_h: int = 1536,
    webp_quality: int = 94,
) -> None:
    with Image.open(src_png) as img_info:
        w_in, h_in = img_info.size
        src_icc = img_info.info.get("icc_profile")
    if not src_icc and DEFAULT_DISPLAY_P3_ICC.exists():
        src_icc = DEFAULT_DISPLAY_P3_ICC.read_bytes()

    raw = subprocess.check_output(["magick", str(src_png), "-depth", "16", "rgba:-"])
    arr16 = np.frombuffer(raw, dtype=np.uint16).reshape((h_in, w_in, 4)).astype(np.float32) / 65535.0
    rgb_enc = arr16[..., :3]
    alpha = arr16[..., 3]

    # 1. Decode Display-P3/sRGB transfer -> linear premultiply
    rgb_lin = srgb_to_linear(rgb_enc)
    premul = np.concatenate([rgb_lin * alpha[..., None], alpha[..., None]], axis=-1)

    # 2. Separable Mitchell-Netravali downscale
    down = resample_mitchell(premul, target_h, target_w)
    a_out = np.clip(down[..., 3], 0.0, 1.0)
    rgb_lin_out = np.zeros_like(down[..., :3])
    nz = a_out > (0.5 / 255.0)
    rgb_lin_out[nz] = np.clip(down[nz, :3] / np.maximum(a_out[nz, None], 1.0 / 255.0), 0.0, 1.0)
    rgb_out = linear_to_srgb(rgb_lin_out)

    # 3. Alpha-eroded luminance-only USM (sigma=0.82, amount=0.24)
    luma = 0.22897 * rgb_out[..., 0] + 0.69174 * rgb_out[..., 1] + 0.07929 * rgb_out[..., 2]
    luma_pil = Image.fromarray(np.clip(luma * 255.0, 0, 255).astype(np.uint8), mode="L")
    luma_blur = np.asarray(luma_pil.filter(ImageFilter.GaussianBlur(radius=0.82)), dtype=np.float32) / 255.0
    hp = luma - luma_blur
    solid_pil = Image.fromarray((a_out > 0.96).astype(np.uint8) * 255, mode="L")
    eroded = np.asarray(solid_pil.filter(ImageFilter.MinFilter(size=3)), dtype=np.float32) / 255.0
    rgb_out = np.clip(rgb_out + (0.24 * hp * eroded)[..., None], 0.0, 1.0)

    # 4. Fixed-seed midtone-weighted monochrome CMOS grain strictly masked by alpha
    rng = np.random.default_rng(20260420)
    h1, w1 = a_out.shape
    noise = rng.normal(0.0, 0.0017, size=(h1, w1)).astype(np.float32)
    luma2 = 0.22897 * rgb_out[..., 0] + 0.69174 * rgb_out[..., 1] + 0.07929 * rgb_out[..., 2]
    mid_bell = np.clip(4.0 * luma2 * (1.0 - luma2), 0.0, 1.0)
    alpha_gate = np.clip((a_out - 0.04) / 0.16, 0.0, 1.0)
    rgb_out = np.clip(rgb_out + (noise * mid_bell * alpha_gate)[..., None], 0.0, 1.0)

    # 5. 6-px morphological RGB edge bleed into alpha == 0
    rgb_bled = morphological_edge_bleed(rgb_out, a_out, radius=6)

    # 6. Deterministic Bayer +/-0.5 LSB dither before 8-bit quantization
    bayer4 = (
        np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], dtype=np.float32)
        / 16.0
        - 0.5
    )
    dith = np.tile(bayer4, (h1 // 4 + 1, w1 // 4 + 1))[:h1, :w1] * (1.0 / 255.0)
    rgb_final = np.clip(rgb_bled + (dith * alpha_gate)[..., None], 0.0, 1.0)

    rgba8 = np.zeros((h1, w1, 4), dtype=np.uint8)
    rgba8[..., :3] = np.round(rgb_final * 255.0).astype(np.uint8)
    rgba8[..., 3] = np.round(a_out * 255.0).astype(np.uint8)

    out_webp.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".png", dir=out_webp.parent, delete=False) as tf:
        tmp_png = Path(tf.name)
    try:
        Image.fromarray(rgba8, mode="RGBA").save(tmp_png)
        subprocess.run(
            [
                "magick",
                str(tmp_png),
                "-define", "webp:use-sharp-yuv=true",
                "-define", "webp:exact=true",
                "-define", "webp:alpha-quality=100",
                "-quality", str(webp_quality),
                str(out_webp),
            ],
            check=True,
        )
        if src_icc:
            inject_webp_icc(out_webp, src_icc)
    finally:
        tmp_png.unlink(missing_ok=True)


def main() -> None:
    if len(sys.argv) < 3:
        raise SystemExit(
            "Usage: optical_finish_rgba.py <src_png> <out_webp> [target_w=1024] [target_h=1536] [quality=94]"
        )
    src = Path(sys.argv[1])
    dst = Path(sys.argv[2])
    tw = int(sys.argv[3]) if len(sys.argv) > 3 else 1024
    th = int(sys.argv[4]) if len(sys.argv) > 4 else 1536
    q = int(sys.argv[5]) if len(sys.argv) > 5 else 94
    finish_rgba_frame(src, dst, target_w=tw, target_h=th, webp_quality=q)


if __name__ == "__main__":
    main()
