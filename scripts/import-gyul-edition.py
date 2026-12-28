#!/usr/bin/env python3
"""
Import a verified 1-of-1 GYUL edition from ../gyul into minpeter.v2's static warranty archive.

Usage:
  python3 scripts/import-gyul-edition.py --edition 88 \
    --cards-dir ../gyul/out/release_088_hole7mm/cards \
    --status archived
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

REPO_ROOT = Path(__file__).resolve().parent.parent
EDITIONS_JSON = REPO_ROOT / "shared" / "gyul-editions.json"
ASSETS_ROOT = REPO_ROOT / "public" / "assets" / "gyul" / "editions"

# 70 x 70 mm trim + 2 mm bleed per side at 600 DPI = 1748 x 1748 px (47 px bleed per side).
DEFAULT_BLEED_MM = 2.0
DEFAULT_TRIM_MM = 70.0


def find_font(candidates: list[Path], size: int) -> ImageFont.FreeTypeFont:
    for path in candidates:
        if path.exists():
            return ImageFont.truetype(str(path), size)
    raise FileNotFoundError(f"None of the candidate fonts exist: {candidates}")


def crop_trim_box(img: Image.Image, trim_mm: float = DEFAULT_TRIM_MM, bleed_mm: float = DEFAULT_BLEED_MM) -> Image.Image:
    """Trim symmetric print bleed from a square card PNG so digital display matches finished 70x70mm trim."""
    w, h = img.size
    if w != h:
        raise ValueError(f"Expected square card image, got {w}x{h}")
    if bleed_mm <= 0:
        return img
    bleed_ratio = bleed_mm / (trim_mm + 2.0 * bleed_mm)
    pad = int(round(w * bleed_ratio))
    return img.crop((pad, pad, w - pad, h - pad))


def build_og_image(
    front_trimmed: Image.Image,
    back_trimmed: Image.Image,
    edition_id: str,
    code: str,
    seed: int,
    gyul_dir: Path,
) -> Image.Image:
    """Render a crisp 1200x630 pure-black editorial OpenGraph card showing both sides of the edition."""
    W, H = 1200, 630
    canvas = Image.new("RGB", (W, H), (0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    # Subtle museum hairline frame
    draw.rectangle([28, 28, W - 29, H - 29], outline=(38, 38, 40), width=1)

    mono_candidates = [
        gyul_dir / "assets" / "fonts" / "GeistMono-400.ttf",
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"),
    ]
    sans_bold_candidates = [
        gyul_dir / "assets" / "fonts" / "texgyreheros-bold.otf",
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    ]
    sans_reg_candidates = [
        gyul_dir / "assets" / "fonts" / "texgyreheros-regular.otf",
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
    ]
    ko_candidates = [
        Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"),
        Path("/usr/share/fonts/noto-cjk/NotoSansCJK-Bold.ttc"),
        Path("/usr/share/fonts/TTF/Pretendard-Bold.ttf"),
        REPO_ROOT / "shared" / "font.AritaBuri" / "AritaBuriKR-Medium.ttf",
    ]

    f_label = find_font(mono_candidates, 16)
    f_meta = find_font(mono_candidates, 18)
    f_url = find_font(mono_candidates, 15)
    f_title_ko = find_font(ko_candidates, 50)
    f_title_en = find_font(sans_bold_candidates, 50)
    f_ed = find_font(sans_bold_candidates, 68)
    f_sub = find_font(sans_reg_candidates, 20)

    # Left typography block
    lx = 68
    draw.text((lx, 76), "PETERMADE  /  SURFACE ARCHIVE", font=f_label, fill=(142, 144, 146))

    # "결 / GYUL" optically aligned on shared baseline
    baseline_y = 186
    draw.text((lx, baseline_y), "결", font=f_title_ko, fill=(244, 244, 242), anchor="ls")
    ko_w = int(round(f_title_ko.getlength("결")))
    draw.text((lx + ko_w + 14, baseline_y), "/ GYUL", font=f_title_en, fill=(244, 244, 242), anchor="ls")

    # Large edition number in Riso Mint
    draw.text((lx, 214), f"#{edition_id}", font=f_ed, fill=(32, 212, 155))

    # Double Acid-Yellow rule (echoing the 2A-2 Riso Dark card language)
    rule_y = 310
    draw.rectangle([lx, rule_y, lx + 310, rule_y + 2], fill=(223, 210, 34))
    draw.rectangle([lx, rule_y + 7, lx + 310, rule_y + 9], fill=(223, 210, 34))

    draw.text((lx, 344), "1-of-1 Digital Warranty", font=f_sub, fill=(228, 228, 224))
    draw.text((lx, 386), f"{code}  /  SEED {seed}", font=f_meta, fill=(168, 172, 168))
    draw.text((lx, 416), "ONE AND ONLY  /  SEOUL, KR", font=f_meta, fill=(118, 122, 120))

    draw.text((lx, 540), f"minpeter.com/store/gyul/{edition_id}", font=f_url, fill=(120, 122, 126))

    # Right card pair (Front + Back side-by-side, zero radius, crisp hairline)
    card_sz = 336
    gap = 20
    rx0 = W - 68 - (card_sz * 2 + gap)
    ry0 = (H - card_sz) // 2

    front_sq = front_trimmed.resize((card_sz, card_sz), Image.Resampling.LANCZOS)
    back_sq = back_trimmed.resize((card_sz, card_sz), Image.Resampling.LANCZOS)

    canvas.paste(front_sq, (rx0, ry0))
    canvas.paste(back_sq, (rx0 + card_sz + gap, ry0))

    draw.rectangle([rx0 - 1, ry0 - 1, rx0 + card_sz, ry0 + card_sz], outline=(58, 60, 58), width=1)
    draw.rectangle(
        [rx0 + card_sz + gap - 1, ry0 - 1, rx0 + card_sz * 2 + gap, ry0 + card_sz],
        outline=(58, 60, 58),
        width=1,
    )

    # Tiny front/back captions under cards
    draw.text((rx0, ry0 + card_sz + 14), "FRONT / ARCHIVE MARK", font=f_url, fill=(116, 120, 118))
    draw.text(
        (rx0 + card_sz + gap, ry0 + card_sz + 14),
        "BACK / 360° CONTOUR UNWRAP",
        font=f_url,
        fill=(116, 120, 118),
    )

    return canvas


def main() -> None:
    parser = argparse.ArgumentParser(description="Import a GYUL 1-of-1 edition into minpeter.v2")
    parser.add_argument("--edition", type=int, required=True, help="Edition number, e.g. 88")
    parser.add_argument(
        "--gyul-dir",
        type=Path,
        default=REPO_ROOT.parent / "gyul",
        help="Path to the minpeter/gyul repository",
    )
    parser.add_argument(
        "--cards-dir",
        type=Path,
        required=True,
        help="Directory containing GYUL_<ed>_s<seed>_card_{front,back}_600dpi.png",
    )
    parser.add_argument(
        "--status",
        choices=["archived", "issued"],
        default="issued",
        help="Archive status shown on the public warranty page",
    )
    parser.add_argument("--finish", default="Iron Gray Metallic", help="Customer-facing surface finish")
    parser.add_argument("--fit", default="BIC Slim (J23 / J3)", help="Compatible lighter fit")
    parser.add_argument(
        "--turntable-dir",
        type=Path,
        default=None,
        help="Optional directory with manifest.json and lighter/ & sleeve/ WebP frames",
    )
    parser.add_argument("--bleed-mm", type=float, default=DEFAULT_BLEED_MM, help="Print bleed in mm to trim")
    args = parser.parse_args()

    gyul_dir = args.gyul_dir.resolve()
    ledger_path = gyul_dir / "printed_editions.json"
    ledger = json.loads(ledger_path.read_text(encoding="utf-8"))
    record = next((r for r in ledger["records"] if int(r["edition_num"]) == args.edition), None)
    if record is None:
        raise SystemExit(f"Edition #{args.edition} not found in {ledger_path}")

    edition_id = f"{args.edition:03d}"
    seed = int(record["seed"])
    stem = record["stem"]
    code = f"GYL-{edition_id}"

    front_src = args.cards_dir.resolve() / f"{stem}_card_front_600dpi.png"
    back_src = args.cards_dir.resolve() / f"{stem}_card_back_600dpi.png"
    for p in (front_src, back_src):
        if not p.exists():
            raise SystemExit(f"Missing card image: {p}")

    out_dir = ASSETS_ROOT / edition_id
    out_dir.mkdir(parents=True, exist_ok=True)

    with Image.open(front_src) as f_im, Image.open(back_src) as b_im:
        front_trim = crop_trim_box(f_im.convert("RGB"), bleed_mm=args.bleed_mm)
        back_trim = crop_trim_box(b_im.convert("RGB"), bleed_mm=args.bleed_mm)

        # Web display (1000x1000 WebP — crisp on 2x/3x mobile Retina, ~100KB)
        front_trim.resize((1000, 1000), Image.Resampling.LANCZOS).save(
            out_dir / "front.webp", format="WEBP", quality=90, method=6
        )
        back_trim.resize((1000, 1000), Image.Resampling.LANCZOS).save(
            out_dir / "back.webp", format="WEBP", quality=90, method=6
        )

        # High-res downloadable PNGs (1200x1200 trimmed 70x70mm digital card)
        front_dl = f"GYUL-{edition_id}-front.png"
        back_dl = f"GYUL-{edition_id}-back.png"
        front_trim.resize((1200, 1200), Image.Resampling.LANCZOS).save(
            out_dir / front_dl, format="PNG", optimize=True
        )
        back_trim.resize((1200, 1200), Image.Resampling.LANCZOS).save(
            out_dir / back_dl, format="PNG", optimize=True
        )

        # OpenGraph 1200x630 preview card
        og = build_og_image(front_trim, back_trim, edition_id, code, seed, gyul_dir)
        og.save(out_dir / "og.png", format="PNG", optimize=True)

    turntable_entry = None
    turntable_dir = args.turntable_dir.resolve() if args.turntable_dir else (out_dir / "turntable")
    manifest_file = turntable_dir / "manifest.json"
    if manifest_file.exists():
        manifest = json.loads(manifest_file.read_text(encoding="utf-8"))
        views_out: dict[str, dict] = {}
        for view_name in ("lighter", "sleeve"):
            frames = manifest.get("views", {}).get(view_name)
            if not frames:
                continue
            base_path = f"/assets/gyul/editions/{edition_id}/turntable/{view_name}"
            views_out[view_name] = {
                "basePath": base_path,
                "frameCount": len(frames),
                "frameSources": [
                    f"{base_path}/{frame['file']}?v={frame['sha256'][:12]}"
                    for frame in frames
                ],
                "height": int(manifest["height"]),
                "width": int(manifest["width"]),
            }
        if "lighter" in views_out and "sleeve" in views_out:
            turntable_entry = views_out

    editions = json.loads(EDITIONS_JSON.read_text(encoding="utf-8")) if EDITIONS_JSON.exists() else []
    entry = {
        "assets": {
            "backDownload": f"/assets/gyul/editions/{edition_id}/{back_dl}",
            "backWebp": f"/assets/gyul/editions/{edition_id}/back.webp",
            "frontDownload": f"/assets/gyul/editions/{edition_id}/{front_dl}",
            "frontWebp": f"/assets/gyul/editions/{edition_id}/front.webp",
            "og": f"/assets/gyul/editions/{edition_id}/og.png",
        },
        "code": code,
        "edition": edition_id,
        "editionNumber": args.edition,
        "finish": args.finish,
        "fit": args.fit,
        "issuedAt": record["printed_at"],
        "seed": seed,
        "sha256": record["sha256"],
        "status": args.status,
    }
    if turntable_entry is not None:
        entry["turntable"] = turntable_entry
    editions = [e for e in editions if e["edition"] != edition_id]
    editions.append(entry)
    editions.sort(key=lambda e: int(e["editionNumber"]), reverse=True)
    EDITIONS_JSON.write_text(json.dumps(editions, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(f"Imported GYUL #{edition_id} ({code}, seed {seed}) -> {out_dir}")
    for f in sorted(out_dir.iterdir()):
        print(f"  {f.name}: {f.stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    main()
