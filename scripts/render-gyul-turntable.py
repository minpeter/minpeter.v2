#!/usr/bin/env python3
"""
PETERMADE 결 / GYUL — Blender Cycles 360° Transparent Turntable Renderer

Renders transparent RGBA WebP turntables (1024 x 1536, 2:3 portrait) calibrated
for pure-black (#000000) `/store` & `/store/gyul/[edition]` stages, matching the
exact ProductSpin spec used by MARU60 and Skateboard Stand.

Reuses the calibrated Iron Gray Metallic (GFA02) shader and mechanically faithful
BIC Slim (J23/J3) geometry from `petermade/scripts/pm-obj-02/render_gyul_studio.py`.

Usage (via Blender):
  blender --background --python scripts/render-gyul-turntable.py -- \
    --stl /path/to/GYUL_088_s1130_body.stl \
    --out-dir public/assets/gyul/editions/088/turntable \
    --views lighter,sleeve \
    --frames 24 \
    --samples 64
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import math
import os
import sys
import tempfile
import time
from pathlib import Path

import bpy
from mathutils import Euler, Matrix, Vector

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_STUDIO_SCRIPT = (
    REPO_ROOT.parent / "petermade" / "scripts" / "pm-obj-02" / "render_gyul_studio.py"
)


def parse_args() -> argparse.Namespace:
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []

    ap = argparse.ArgumentParser(description="Render GYUL 360° transparent Cycles turntables")
    ap.add_argument("--stl", required=True, type=Path, help="Path to edition STL mesh (mm units)")
    ap.add_argument("--out-dir", required=True, type=Path, help="Output directory (creates lighter/ & sleeve/)")
    ap.add_argument(
        "--studio-script",
        type=Path,
        default=DEFAULT_STUDIO_SCRIPT,
        help="Path to petermade render_gyul_studio.py for GFA02 shader & BIC Slim geometry",
    )
    ap.add_argument("--views", default="lighter,sleeve", help="Comma-separated views: lighter,sleeve")
    ap.add_argument("--frames", type=int, default=12, help="Number of frames around 360° (default: 12)")
    ap.add_argument("--only-frame", type=int, default=None, help="Render only a single 0-based frame index (for preview)")
    ap.add_argument("--width", type=int, default=1024, help="Output WebP width (default: 1024)")
    ap.add_argument("--height", type=int, default=1536, help="Output WebP height (default: 1536)")
    ap.add_argument("--samples", type=int, default=48, help="Cycles samples per pixel (default: 48)")
    ap.add_argument("--start-angle", type=float, default=-24.0, help="Hero start azimuth in degrees (default: -24)")
    ap.add_argument("--webp-quality", type=int, default=90, help="WebP quality (default: 90)")
    return ap.parse_args(argv)


def load_studio_module(path: Path):
    spec = importlib.util.spec_from_file_location("render_gyul_studio", str(path))
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Unable to load studio module from {path}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def configure_cycles_transparent(scene, width: int, height: int, samples: int) -> None:
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.018
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    scene.cycles.denoising_prefilter = "ACCURATE"
    scene.cycles.pixel_filter_type = "BLACKMAN_HARRIS"
    scene.cycles.filter_width = 1.15
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 5
    scene.cycles.transmission_bounces = 4
    scene.cycles.transparent_max_bounces = 4
    scene.cycles.sample_clamp_indirect = 10.0

    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.quality = 90

    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Punchy"
    except Exception:
        scene.view_settings.look = "None"
    scene.view_settings.exposure = -0.06
    scene.view_settings.gamma = 1.0

    # Subtle neutral studio reflection environment (invisible to camera due to film_transparent)
    world = bpy.data.worlds.new("TurntableWorld")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.14, 0.145, 0.155, 1.0)
        bg.inputs["Strength"].default_value = 0.045


def add_strip_light(
    name: str,
    location: tuple[float, float, float],
    target: tuple[float, float, float],
    energy: float,
    size_x: float,
    size_y: float,
    color: tuple[float, float, float] = (1.0, 1.0, 1.0),
    spread_deg: float = 95.0,
):
    ldata = bpy.data.lights.new(name=name, type="AREA")
    ldata.shape = "RECTANGLE"
    ldata.size = size_x
    ldata.size_y = size_y
    ldata.energy = energy
    ldata.color = color
    if hasattr(ldata, "spread"):
        ldata.spread = math.radians(spread_deg)

    lobj = bpy.data.objects.new(name, ldata)
    bpy.context.scene.collection.objects.link(lobj)
    lobj.location = Vector(location)
    direction = Vector(target) - lobj.location
    lobj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return lobj


def setup_turntable_lighting(studio, bic_parts) -> None:
    """
    Calibrated Noir-Studio lighting matching PETERMADE 04/05 gallery photography:
      - Camera sits at +Y looking toward -Y (so screen-left is +X, screen-right is -X)
      - Deep warm Iron Gray Metallic (#43403D) with pinpoint mica glints & crisp 0.14mm layer relief
      - Dual rear-side rim strips outline BOTH silhouettes cleanly off pure #000000 black
      - Deep crimson BIC lever stays richly saturated under AgX - Punchy
      - Light-linked gradient reflectors keep the stamped nickel wind guard silky smooth at every angle
    """
    target = (0.0, 0.0, 0.040)

    # 1. Sculptural key strip (front-left of camera = -X, +Y)
    studio.add_area_light(
        "NoirKeyStrip_Left",
        location=(-0.34, 0.20, 0.14),
        target=target,
        energy=4.8,
        size_x=0.11,
        size_y=0.40,
        color=(1.0, 0.985, 0.965),
        spread_deg=52.0,
    )

    # 2. Warm back-right rim strip (separates silhouette from #000000 + catches ridge edges)
    studio.add_area_light(
        "NoirRim_BackRight",
        location=(0.25, -0.20, 0.15),
        target=(0.0, 0.0, 0.042),
        energy=5.6,
        size_x=0.075,
        size_y=0.36,
        color=(1.0, 0.95, 0.89),
        spread_deg=48.0,
    )

    # 3. Cool-silver back-left rim strip (guarantees clean separation on opposite silhouette)
    studio.add_area_light(
        "NoirRim_BackLeft",
        location=(-0.26, -0.19, 0.14),
        target=(0.0, 0.0, 0.040),
        energy=3.6,
        size_x=0.070,
        size_y=0.34,
        color=(0.94, 0.965, 1.0),
        spread_deg=50.0,
    )

    # 4. Overhead snoot softbox (illuminates nickel hood deck, toothed roller & top 45° chamfer)
    studio.add_area_light(
        "NoirTopSnoot",
        location=(0.01, 0.04, 0.34),
        target=(0.0, 0.0, 0.056),
        energy=2.4,
        size_x=0.18,
        size_y=0.16,
        color=(0.99, 0.99, 1.0),
        spread_deg=54.0,
    )

    # 5. Soft front-right fill card (opens dark ridge shadows without lifting black level)
    studio.add_area_light(
        "NoirFill_SoftRight",
        location=(0.30, 0.26, 0.11),
        target=(0.0, 0.0, 0.036),
        energy=1.5,
        size_x=0.36,
        size_y=0.32,
        color=(0.97, 0.98, 1.0),
        spread_deg=95.0,
    )

    # 6. Light-linked studio reflectors strictly for the bare-metal BIC hood & spark roller
    hood_only = bpy.data.collections.new("TurntableHoodReceivers")
    for part in bic_parts:
        if part.name.startswith(("BIC_WindGuard", "BIC_CR_", "BIC_ThumbRoller")):
            hood_only.objects.link(part)

    card_f = studio.add_area_light(
        "HoodReflector_Front",
        location=(0.12, 0.17, 0.08),
        target=(0.0, 0.0, 0.075),
        energy=0.36,
        size_x=0.28,
        size_y=0.20,
        color=(1.0, 0.99, 0.975),
        spread_deg=145.0,
    )
    card_f.light_linking.receiver_collection = hood_only

    card_s = studio.add_area_light(
        "HoodReflector_Side",
        location=(-0.16, 0.12, 0.08),
        target=(0.0, 0.0, 0.075),
        energy=0.24,
        size_x=0.24,
        size_y=0.20,
        color=(0.98, 0.99, 1.0),
        spread_deg=145.0,
    )
    card_s.light_linking.receiver_collection = hood_only


def setup_turntable_camera() -> bpy.types.Object:
    """
    2:3 portrait macro framing (110 mm on 36 mm horizontal sensor -> 54 mm vertical sensor).
    Camera on +Y looking toward -Y matches 04-bic-slim-fit hero orientation.
    At distance 0.232 m, visible height is ~114 mm so the 80.9 mm GYUL + BIC assembly fills
    ~71% of frame height with balanced top/bottom margin matching Skateboard Stand & MARU60.
    """
    cam_data = bpy.data.cameras.new("TurntableCam")
    cam_data.lens = 110.0
    cam_data.sensor_width = 36.0
    cam_data.sensor_fit = "HORIZONTAL"
    cam_data.clip_start = 0.005
    cam_data.clip_end = 50.0

    cam_obj = bpy.data.objects.new("TurntableCam", cam_data)
    bpy.context.scene.collection.objects.link(cam_obj)

    target = Vector((0.0, 0.0, 0.041))
    dist = 0.232
    elev_rad = math.radians(11.0)
    cam_obj.location = Vector(
        (
            0.0,
            dist * math.cos(elev_rad),
            target.z + dist * math.sin(elev_rad),
        )
    )
    direction = target - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    cam_data.dof.use_dof = True
    cam_data.dof.focus_distance = direction.length - 0.006
    cam_data.dof.aperture_fstop = 11.0

    bpy.context.scene.camera = cam_obj
    return cam_obj


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    args = parse_args()
    studio = load_studio_module(args.studio_script.resolve())
    views = [v.strip() for v in args.views.split(",") if v.strip()]

    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    configure_cycles_transparent(scene, args.width, args.height, args.samples)

    # Materials & geometry (built once, reused across all frames & both views)
    iron_mat = studio.make_iron_gray_metallic_material("IronGrayMetallic_GFA02")
    sleeve_obj = studio.import_gyul_stl(str(args.stl.resolve()), "GYUL_Sleeve", iron_mat)
    bic_parts = studio.build_bic_slim_lighter()

    # Parent sleeve + lighter under a single turntable Empty at origin (Identity inverse)
    rig = studio.wrap_in_empty([sleeve_obj, *bic_parts], "GYUL_TurntableRig", location=(0.0, 0.0, 0.0))

    setup_turntable_lighting(studio, bic_parts)
    setup_turntable_camera()

    step_deg = 360.0 / args.frames
    frame_indices = [args.only_frame] if args.only_frame is not None else list(range(args.frames))

    manifests: dict[str, list[dict]] = {}
    args.out_dir.mkdir(parents=True, exist_ok=True)

    scene.render.image_settings.quality = args.webp_quality

    for view in views:
        show_bic = view == "lighter"
        for part in bic_parts:
            part.hide_render = not show_bic
            part.hide_viewport = not show_bic

        view_dir = args.out_dir / view
        view_dir.mkdir(parents=True, exist_ok=True)
        view_frames: list[dict] = []

        for idx in frame_indices:
            angle_deg = round(idx * step_deg)
            # Positive Z rotation turns the front (+X/-Y) naturally right-to-left under horizontal drag
            rig.rotation_euler = Euler((0.0, 0.0, math.radians(args.start_angle + angle_deg)), "XYZ")
            bpy.context.view_layer.update()

            out_webp = view_dir / f"frame_{angle_deg:03d}.webp"
            scene.render.filepath = str(out_webp)
            ft0 = time.time()
            bpy.ops.render.render(write_still=True)

            digest = sha256_file(out_webp)
            size_kb = out_webp.stat().st_size / 1024.0
            dt = time.time() - ft0
            print(
                f"[{view}] frame {idx + 1}/{args.frames} ({angle_deg:03d}°) -> {out_webp.name} "
                f"({size_kb:.1f} KB, {dt:.2f}s)"
            )
            view_frames.append(
                {
                    "angleDegrees": angle_deg,
                    "file": out_webp.name,
                    "height": args.height,
                    "sha256": digest,
                    "width": args.width,
                }
            )

        manifests[view] = view_frames

    if args.only_frame is None:
        manifest_path = args.out_dir / "manifest.json"
        manifest_path.write_text(
            json.dumps(
                {
                    "frameCount": args.frames,
                    "height": args.height,
                    "startAngleDegrees": args.start_angle,
                    "views": manifests,
                    "width": args.width,
                },
                indent=2,
            )
            + "\n",
            encoding="utf-8",
        )
        print(f"Wrote manifest: {manifest_path}")

    print(f"Done in {time.time() - t0:.1f}s")


if __name__ == "__main__":
    main()
