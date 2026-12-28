#!/usr/bin/env python3
"""
PETERMADE 결 / GYUL — Blender 5.2.2 LTS Cycles 360° Photographic Turntable Renderer (Proto 4 Pipeline)

Renders transparent RGBA WebP turntables (1024 x 1536, 2:3 portrait) calibrated
for pure-black (#000000) `/store` & `/store/gyul/[edition]` stages:
  - Dark-field studio reflection rig: IsGlossyRay horizon dome, C1 zero-edge neutral
    Blackbody scrims, 26-deg raking texture strip, shadowed mica sparkle pins, and
    zero-bounce Cinefoil negative-fill flags (use_light_tree = False).
  - Physical Bambu PLA-Metal GFA02 (#43403D): 58 um circular-arc 0.14 mm FDM bead,
    45-deg ironed top lip, 4.8 mm correlated Z-spool breathing, analytic groove
    specular occlusion, OBJECT->WORLD 3D tilted mica platelets (Scale 12500) under a
    decoupled polymer Coat Normal, Iso-Z contour tangent, 3D Gabor, and Pointiness/Bevel
    convex ridge burnish.
  - Physical BIC Slim (J23/J3) shaders: Blender 5.2 native F82 Metallic cool brushed
    nickel with fixed vertical +Z deep-draw grain, Querry C36000 brass jet, zinc roller,
    and meter-exact 0.55 mm Random-Walk ruby POM SSS.
  - Anti-OIDN Pass-Split Compositor (58/42 Glossy Direct preservation using Blender 5.2
    Denoising Specular Albedo + follow_reflections) + Alpha-Safe Clamped Fog Glow.
  - 1.5x supersampling (1536 x 2304, 16-bit Display P3) -> optical_finish_rgba.py
    (premultiplied Mitchell-Netravali downscale, alpha-eroded luma USM, alpha-masked
    CMOS grain, 6-px RGB edge bleed, sharp-YUV exact-alpha WebP).

Usage (via Blender 5.2+):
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
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Vector

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent
DEFAULT_STUDIO_SCRIPT = (
    Path.home() / "github.com" / "minpeter" / "petermade" / "scripts" / "pm-obj-02" / "render_gyul_studio.py"
)
OPTICAL_FINISH_SCRIPT = SCRIPT_DIR / "optical_finish_rgba.py"


def parse_args() -> argparse.Namespace:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser(description="Render GYUL 360° photographic Cycles turntables (Proto 4)")
    ap.add_argument("--stl", required=True, type=Path, help="Path to edition STL mesh (mm units)")
    ap.add_argument("--out-dir", required=True, type=Path, help="Output directory (creates lighter/ & sleeve/)")
    ap.add_argument("--studio-script", type=Path, default=DEFAULT_STUDIO_SCRIPT)
    ap.add_argument("--views", default="lighter,sleeve", help="Comma-separated views: lighter,sleeve")
    ap.add_argument("--frames", type=int, default=24, help="Number of frames around 360° (default: 24)")
    ap.add_argument("--only-frame", type=int, default=None, help="Render only a single 0-based frame index")
    ap.add_argument("--width", type=int, default=1024, help="Final output WebP width (default: 1024)")
    ap.add_argument("--height", type=int, default=1536, help="Final output WebP height (default: 1536)")
    ap.add_argument("--supersample", type=float, default=1.5, help="Supersample scale (default: 1.5)")
    ap.add_argument("--samples", type=int, default=64, help="Cycles samples per pixel (default: 64)")
    ap.add_argument("--start-angle", type=float, default=-24.0, help="Hero start azimuth in degrees (default: -24)")
    ap.add_argument("--webp-quality", type=int, default=94, help="WebP quality (default: 94)")
    ap.add_argument("--resume", action="store_true", help="Skip frames whose WebP already exists on disk")
    return ap.parse_args(argv)


def load_studio_module(path: Path):
    spec = importlib.util.spec_from_file_location("render_gyul_studio", str(path))
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Unable to load studio module from {path}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


# ---------------------------------------------------------------------------
# Dark-Field Studio World, C1 Neutral Blackbody Scrims, Cinefoil Flags & Camera
# ---------------------------------------------------------------------------

def setup_darkfield_world(scene) -> None:
    """IsGlossyRay-only architectural horizon dome; diffuse world = 0.0 (deep obsidian shadows)."""
    world = bpy.data.worlds.new("GYUL_DarkFieldDome")
    scene.world = world
    nt = world.node_tree
    nodes, links = nt.nodes, nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputWorld")
    lp = nodes.new("ShaderNodeLightPath")
    tc = nodes.new("ShaderNodeTexCoord")
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(tc.outputs["Generated"], sep.inputs["Vector"])

    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "B_SPLINE"
    elems = ramp.color_ramp.elements
    elems[0].position, elems[0].color = 0.00, (0.0015, 0.0015, 0.0017, 1.0)
    elems[1].position, elems[1].color = 1.00, (0.0950, 0.0970, 0.1020, 1.0)
    for pos, col in [
        (0.41, (0.0012, 0.0012, 0.0014, 1.0)),
        (0.49, (0.0003, 0.0003, 0.0004, 1.0)),
        (0.57, (0.0420, 0.0425, 0.0440, 1.0)),
        (0.82, (0.0820, 0.0835, 0.0880, 1.0)),
    ]:
        e = elems.new(pos)
        e.color = col
    links.new(sep.outputs["Z"], ramp.inputs["Fac"])

    room_noise = nodes.new("ShaderNodeTexNoise")
    room_noise.inputs["Scale"].default_value = 2.6
    room_noise.inputs["Detail"].default_value = 1.5
    links.new(tc.outputs["Generated"], room_noise.inputs["Vector"])

    mod_map = nodes.new("ShaderNodeMapRange")
    mod_map.inputs["From Min"].default_value = 0.25
    mod_map.inputs["From Max"].default_value = 0.75
    mod_map.inputs["To Min"].default_value = 0.80
    mod_map.inputs["To Max"].default_value = 1.20
    links.new(room_noise.outputs["Fac"], mod_map.inputs["Value"])

    mul_g = nodes.new("ShaderNodeMix")
    mul_g.data_type = "RGBA"
    mul_g.blend_type = "MULTIPLY"
    mul_g.inputs[0].default_value = 1.0
    g_in = [s for s in mul_g.inputs if s.type == "RGBA"]
    g_out = [s for s in mul_g.outputs if s.type == "RGBA"][0]
    links.new(ramp.outputs["Color"], g_in[0])
    comb = nodes.new("ShaderNodeCombineColor")
    for ch in ("Red", "Green", "Blue"):
        links.new(mod_map.outputs["Result"], comb.inputs[ch])
    links.new(comb.outputs["Color"], g_in[1])

    bg_glossy = nodes.new("ShaderNodeBackground")
    bg_glossy.inputs["Strength"].default_value = 0.11
    links.new(g_out, bg_glossy.inputs["Color"])

    bg_diffuse = nodes.new("ShaderNodeBackground")
    bg_diffuse.inputs["Color"].default_value = (0.0, 0.0, 0.0, 1.0)
    bg_diffuse.inputs["Strength"].default_value = 0.0

    mix_sh = nodes.new("ShaderNodeMixShader")
    links.new(lp.outputs["Is Glossy Ray"], mix_sh.inputs["Fac"])
    links.new(bg_diffuse.outputs["Background"], mix_sh.inputs[1])
    links.new(bg_glossy.outputs["Background"], mix_sh.inputs[2])
    links.new(mix_sh.outputs["Shader"], out.inputs["Surface"])


def add_c1_scrim(
    name: str,
    location: tuple[float, float, float],
    target: tuple[float, float, float],
    energy: float,
    size_x: float,
    size_y: float,
    spread_deg: float = 55.0,
    cct_core: float = 5400.0,
    cct_edge: float = 6500.0,
    power_u: float = 2.0,
    power_v: float = 1.8,
    bias_u: float = 1.0,
    diffuse_factor: float = 1.0,
    specular_factor: float = 1.0,
    max_bounces: int = 8,
):
    """C1 zero-edge separable scrim: E(u,v) = sin(pi * u^bias)^pu * sin(pi * v)^pv + Blackbody."""
    ldata = bpy.data.lights.new(name=name, type="AREA")
    ldata.shape = "RECTANGLE"
    ldata.size = size_x
    ldata.size_y = size_y
    ldata.energy = energy
    ldata.spread = math.radians(spread_deg)
    ldata.diffuse_factor = diffuse_factor
    ldata.specular_factor = specular_factor
    ldata.cycles.max_bounces = max_bounces

    nt = ldata.node_tree
    nodes, links = nt.nodes, nt.links
    em = nodes.get("Emission")
    geom = nodes.new("ShaderNodeNewGeometry")
    sep = nodes.new("ShaderNodeSeparateXYZ")
    links.new(geom.outputs["Parametric"], sep.inputs["Vector"])

    u_bias = nodes.new("ShaderNodeMath")
    u_bias.operation = "POWER"
    u_bias.inputs[1].default_value = bias_u
    links.new(sep.outputs["X"], u_bias.inputs[0])

    def sin_pow(sock, pwr):
        m_pi = nodes.new("ShaderNodeMath")
        m_pi.operation = "MULTIPLY"
        m_pi.inputs[1].default_value = math.pi
        links.new(sock, m_pi.inputs[0])
        sn = nodes.new("ShaderNodeMath")
        sn.operation = "SINE"
        links.new(m_pi.outputs["Value"], sn.inputs[0])
        cl = nodes.new("ShaderNodeClamp")
        links.new(sn.outputs["Value"], cl.inputs["Value"])
        pw = nodes.new("ShaderNodeMath")
        pw.operation = "POWER"
        pw.inputs[1].default_value = pwr
        links.new(cl.outputs["Result"], pw.inputs[0])
        return pw.outputs["Value"]

    eu = sin_pow(u_bias.outputs["Value"], power_u)
    ev = sin_pow(sep.outputs["Y"], power_v)

    env = nodes.new("ShaderNodeMath")
    env.operation = "MULTIPLY"
    links.new(eu, env.inputs[0])
    links.new(ev, env.inputs[1])

    env_gain = nodes.new("ShaderNodeMath")
    env_gain.operation = "MULTIPLY"
    env_gain.inputs[1].default_value = 2.20
    links.new(env.outputs["Value"], env_gain.inputs[0])
    links.new(env_gain.outputs["Value"], em.inputs["Strength"])

    cct_map = nodes.new("ShaderNodeMapRange")
    cct_map.inputs["From Min"].default_value = 0.0
    cct_map.inputs["From Max"].default_value = 1.0
    cct_map.inputs["To Min"].default_value = cct_edge
    cct_map.inputs["To Max"].default_value = cct_core
    links.new(env.outputs["Value"], cct_map.inputs["Value"])

    bb = nodes.new("ShaderNodeBlackbody")
    links.new(cct_map.outputs["Result"], bb.inputs["Temperature"])
    links.new(bb.outputs["Color"], em.inputs["Color"])

    lobj = bpy.data.objects.new(name, ldata)
    bpy.context.scene.collection.objects.link(lobj)
    lobj.location = Vector(location)
    lobj.rotation_euler = (Vector(target) - lobj.location).to_track_quat("-Z", "Y").to_euler()
    return lobj


def add_cinefoil_flag(name: str, location, target, w: float, h: float):
    """True zero-specular black cinefoil reflection cutter (glossy-only, zero stray shadows)."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    bm = bmesh.new()
    verts = [bm.verts.new((sx * w * 0.5, sy * h * 0.5, 0.0)) for sx, sy in [(-1, -1), (1, -1), (1, 1), (-1, 1)]]
    bm.faces.new(verts)
    bm.to_mesh(mesh)
    bm.free()

    mat = bpy.data.materials.new(name + "_Mat")
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    diff.inputs["Color"].default_value = (0.0, 0.0, 0.0, 1.0)
    nt.links.new(diff.outputs["BSDF"], out.inputs["Surface"])
    obj.data.materials.append(mat)

    obj.location = Vector(location)
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()
    obj.visible_camera = False
    obj.visible_diffuse = False
    obj.visible_shadow = False
    obj.visible_transmission = False
    obj.visible_glossy = True
    return obj


def add_sparkle_pin(
    name: str, location, target, energy: float, radius: float = 0.011, cct: float = 5600.0
):
    """Small specular-only shadowed pin emitter to trigger crisp view-dependent mica glints."""
    ldata = bpy.data.lights.new(name=name, type="AREA")
    ldata.shape = "DISK"
    ldata.size = radius * 2.0
    ldata.energy = energy
    ldata.spread = math.radians(60.0)
    ldata.diffuse_factor = 0.0
    ldata.specular_factor = 1.0
    ldata.use_shadow = True
    ldata.cycles.max_bounces = 1

    nt = ldata.node_tree
    em = nt.nodes.get("Emission")
    bb = nt.nodes.new("ShaderNodeBlackbody")
    bb.inputs["Temperature"].default_value = cct
    nt.links.new(bb.outputs["Color"], em.inputs["Color"])

    lobj = bpy.data.objects.new(name, ldata)
    bpy.context.scene.collection.objects.link(lobj)
    lobj.location = Vector(location)
    lobj.rotation_euler = (Vector(target) - lobj.location).to_track_quat("-Z", "Y").to_euler()
    return lobj


def setup_turntable_lighting(scene, sleeve_obj, bic_parts) -> None:
    setup_darkfield_world(scene)
    target = (0.0, 0.0, 0.041)

    sleeve_col = bpy.data.collections.new("DF_SleeveOnly")
    sleeve_col.objects.link(sleeve_obj)
    hood_col = bpy.data.collections.new("DF_HoodMetalOnly")
    for p in bic_parts:
        if p.name.startswith(("BIC_WindGuard", "BIC_CR_", "BIC_ThumbRoller", "BIC_Brass")):
            hood_col.objects.link(p)

    # 1. Calibrated Asymmetric C1 Key Scrim (front-left sculptural modelling)
    add_c1_scrim(
        "DF_KeyScrim_Left", (-0.34, 0.22, 0.145), target,
        energy=1.95, size_x=0.14, size_y=0.42, spread_deg=52.0,
        cct_core=5400.0, cct_edge=6500.0, power_u=2.0, power_v=1.8, bias_u=0.70,
        diffuse_factor=1.0, specular_factor=0.85,
    )

    # 2. Narrow 26-deg Raking Micro-Texture Strip (carves 0.14mm beads & excites mica glints)
    rake = add_c1_scrim(
        "DF_RakingStrip_Left", (-0.36, 0.04, 0.095), (0.0, 0.0, 0.038),
        energy=1.65, size_x=0.020, size_y=0.34, spread_deg=26.0,
        cct_core=5600.0, cct_edge=6500.0, power_u=1.6, power_v=1.6,
        diffuse_factor=0.12, specular_factor=1.10,
    )
    rake.light_linking.receiver_collection = sleeve_col

    # 3. Dominant Warm-Neutral Back-Right Rim Scrim
    add_c1_scrim(
        "DF_RimScrim_BackRight", (0.24, -0.21, 0.165), (0.0, 0.0, 0.044),
        energy=3.10, size_x=0.058, size_y=0.38, spread_deg=40.0,
        cct_core=5000.0, cct_edge=6100.0, power_u=2.2, power_v=1.6,
        diffuse_factor=0.25, specular_factor=1.35,
    )

    # 4. Asymmetric Low Cool Back-Left Counter-Kicker
    add_c1_scrim(
        "DF_RimScrim_BackLeft", (-0.27, -0.18, 0.095), (0.0, 0.0, 0.036),
        energy=1.75, size_x=0.052, size_y=0.30, spread_deg=42.0,
        cct_core=6300.0, cct_edge=7500.0, power_u=2.2, power_v=1.6,
        diffuse_factor=0.16, specular_factor=1.15,
    )

    # 5. Overhead Snoot Scrim (sculpts top 45-deg ironed chamfer, spark roller & brass jet)
    add_c1_scrim(
        "DF_TopSnoot", (0.015, 0.045, 0.34), (0.0, 0.0, 0.058),
        energy=1.25, size_x=0.16, size_y=0.14, spread_deg=46.0,
        cct_core=5650.0, cct_edge=6600.0, power_u=2.0, power_v=2.0,
    )

    # 6. Diffuse-Only Ultra-Low Right Fill (deep obsidian shadow core)
    add_c1_scrim(
        "DF_SoftFill_Right", (0.32, 0.28, 0.11), (0.0, 0.0, 0.036),
        energy=0.24, size_x=0.38, size_y=0.34, spread_deg=100.0,
        cct_core=5600.0, cct_edge=6500.0, power_u=1.6, power_v=1.6,
        diffuse_factor=1.0, specular_factor=0.0,
    )

    # 7. Hood-Only Liquid-Silver C1 Gradient Cards
    hf = add_c1_scrim(
        "DF_HoodCard_Front", (0.11, 0.18, 0.082), (0.0, 0.0, 0.075),
        energy=0.22, size_x=0.25, size_y=0.18, spread_deg=130.0,
        cct_core=5600.0, cct_edge=6700.0, power_u=2.2, power_v=2.0, bias_u=0.78,
    )
    hf.light_linking.receiver_collection = hood_col

    hs = add_c1_scrim(
        "DF_HoodCard_Side", (-0.17, 0.12, 0.080), (0.0, 0.0, 0.075),
        energy=0.15, size_x=0.22, size_y=0.18, spread_deg=130.0,
        cct_core=6100.0, cct_edge=7200.0, power_u=2.2, power_v=2.0,
    )
    hs.light_linking.receiver_collection = hood_col

    # 8. Sleeve-Only Shadowed Sparkle Pins
    pin1 = add_sparkle_pin("DF_GlintPin_FrontLeft", (-0.16, 0.24, 0.19), target, energy=0.68, radius=0.011, cct=5600.0)
    pin1.light_linking.receiver_collection = sleeve_col
    pin2 = add_sparkle_pin("DF_GlintPin_UpperRight", (0.20, 0.17, 0.21), target, energy=0.45, radius=0.010, cct=6200.0)
    pin2.light_linking.receiver_collection = sleeve_col

    # 9. Zero-Bounce Obsidian Cinefoil Negative-Fill Flags
    add_cinefoil_flag("DF_Cinefoil_FrontRight", (0.22, 0.14, 0.056), (0.0, 0.0, 0.050), w=0.13, h=0.34)
    add_cinefoil_flag("DF_Cinefoil_LeftBack", (-0.23, -0.04, 0.050), (0.0, 0.0, 0.044), w=0.10, h=0.30)


def setup_turntable_camera() -> bpy.types.Object:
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
    cam_obj.location = Vector((0.0, dist * math.cos(elev_rad), target.z + dist * math.sin(elev_rad)))
    direction = target - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    cam_data.dof.use_dof = True
    cam_data.dof.focus_distance = direction.length - 0.0125  # Locked on front relief crest
    cam_data.dof.aperture_fstop = 14.0
    cam_data.dof.aperture_blades = 9
    cam_data.dof.aperture_ratio = 0.95

    bpy.context.scene.camera = cam_obj
    return cam_obj


# ---------------------------------------------------------------------------
# Physical Materials & Mesh Hygiene
# ---------------------------------------------------------------------------

def upgrade_sleeve_mesh(sleeve_obj: bpy.types.Object) -> None:
    for mod in list(sleeve_obj.modifiers):
        if mod.type == "EDGE_SPLIT":
            sleeve_obj.modifiers.remove(mod)
    mesh = sleeve_obj.data
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()
    sleeve_obj.cycles.shadow_terminator_offset = 0.22
    sleeve_obj.shadow_terminator_geometry_offset = 0.18


def make_physical_gfa02_material(name: str = "IronGrayMetallic_GFA02_V4") -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    nodes, links = nt.nodes, nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.distribution = "MULTI_GGX"
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tc = nodes.new("ShaderNodeTexCoord")
    geom = nodes.new("ShaderNodeNewGeometry")
    lp = nodes.new("ShaderNodeLightPath")

    sep_obj = nodes.new("ShaderNodeSeparateXYZ")
    links.new(tc.outputs["Object"], sep_obj.inputs["Vector"])

    n_obj = nodes.new("ShaderNodeVectorTransform")
    n_obj.vector_type = "NORMAL"
    n_obj.convert_from = "WORLD"
    n_obj.convert_to = "OBJECT"
    links.new(geom.outputs["True Normal"], n_obj.inputs["Vector"])
    sep_tn = nodes.new("ShaderNodeSeparateXYZ")
    links.new(n_obj.outputs["Vector"], sep_tn.inputs["Vector"])

    def mix_vec(fac_s, va, vb):
        m = nodes.new("ShaderNodeMix")
        m.data_type = "VECTOR"
        vi = [s for s in m.inputs if s.type == "VECTOR" and s.name in ("A", "B")]
        vo = [s for s in m.outputs if s.type == "VECTOR"][0]
        links.new(fac_s, m.inputs[0])
        links.new(va, vi[0])
        links.new(vb, vi[1])
        return vo

    # 1. Dual-Scale Ungated Bevel (Camera + Glossy) & Convex Ridge Curvature Mask
    bevel_micro = nodes.new("ShaderNodeBevel")
    bevel_micro.samples = 4
    bevel_micro.inputs["Radius"].default_value = 0.00016

    bevel_macro = nodes.new("ShaderNodeBevel")
    bevel_macro.samples = 4
    bevel_macro.inputs["Radius"].default_value = 0.00080

    cam_or_gloss = nodes.new("ShaderNodeMath")
    cam_or_gloss.operation = "MAXIMUM"
    links.new(lp.outputs["Is Camera Ray"], cam_or_gloss.inputs[0])
    links.new(lp.outputs["Is Glossy Ray"], cam_or_gloss.inputs[1])

    n_base = mix_vec(cam_or_gloss.outputs["Value"], geom.outputs["Normal"], bevel_micro.outputs["Normal"])

    curv_dot = nodes.new("ShaderNodeVectorMath")
    curv_dot.operation = "DOT_PRODUCT"
    links.new(bevel_macro.outputs["Normal"], curv_dot.inputs[0])
    links.new(bevel_micro.outputs["Normal"], curv_dot.inputs[1])

    curv_sub = nodes.new("ShaderNodeMath")
    curv_sub.operation = "SUBTRACT"
    curv_sub.inputs[0].default_value = 1.0
    links.new(curv_dot.outputs["Value"], curv_sub.inputs[1])

    curv_mul2 = nodes.new("ShaderNodeMath")
    curv_mul2.operation = "MULTIPLY"
    curv_mul2.inputs[1].default_value = 2.0
    curv_mul2.use_clamp = True
    links.new(curv_sub.outputs["Value"], curv_mul2.inputs[0])

    curv_sqrt = nodes.new("ShaderNodeMath")
    curv_sqrt.operation = "SQRT"
    links.new(curv_mul2.outputs["Value"], curv_sqrt.inputs[0])

    curv_edge = nodes.new("ShaderNodeMapRange")
    curv_edge.clamp = True
    curv_edge.inputs["From Min"].default_value = 0.07
    curv_edge.inputs["From Max"].default_value = 0.36
    links.new(curv_sqrt.outputs["Value"], curv_edge.inputs["Value"])

    convex_gate = nodes.new("ShaderNodeMapRange")
    convex_gate.clamp = True
    convex_gate.interpolation_type = "SMOOTHSTEP"
    convex_gate.inputs["From Min"].default_value = 0.496
    convex_gate.inputs["From Max"].default_value = 0.525
    links.new(geom.outputs["Pointiness"], convex_gate.inputs["Value"])

    curv_mask = nodes.new("ShaderNodeMath")
    curv_mask.operation = "MAXIMUM"
    curv_mask.use_clamp = True
    links.new(curv_edge.outputs["Result"], curv_mask.inputs[0])
    convex_soft = nodes.new("ShaderNodeMath")
    convex_soft.operation = "MULTIPLY"
    convex_soft.inputs[1].default_value = 0.55
    links.new(convex_gate.outputs["Result"], convex_soft.inputs[0])
    links.new(convex_soft.outputs["Value"], curv_mask.inputs[1])

    # 2. True Iso-Z Extrusion Contour Tangent + 45-deg Ironed Top-Lip Guard
    abs_nz = nodes.new("ShaderNodeMath")
    abs_nz.operation = "ABSOLUTE"
    links.new(sep_tn.outputs["Z"], abs_nz.inputs[0])

    top_mask = nodes.new("ShaderNodeMapRange")
    top_mask.clamp = True
    top_mask.interpolation_type = "SMOOTHSTEP"
    top_mask.inputs["From Min"].default_value = 0.76
    top_mask.inputs["From Max"].default_value = 0.94
    links.new(abs_nz.outputs["Value"], top_mask.inputs["Value"])

    z_axis_world = nodes.new("ShaderNodeVectorTransform")
    z_axis_world.vector_type = "VECTOR"
    z_axis_world.convert_from = "OBJECT"
    z_axis_world.convert_to = "WORLD"
    z_axis_world.inputs["Vector"].default_value = (0.0, 0.0, 1.0)

    t_cross = nodes.new("ShaderNodeVectorMath")
    t_cross.operation = "CROSS_PRODUCT"
    links.new(n_base, t_cross.inputs[0])
    links.new(z_axis_world.outputs["Vector"], t_cross.inputs[1])

    t_norm = nodes.new("ShaderNodeVectorMath")
    t_norm.operation = "NORMALIZE"
    links.new(t_cross.outputs["Vector"], t_norm.inputs[0])

    t_top_world = nodes.new("ShaderNodeVectorTransform")
    t_top_world.vector_type = "VECTOR"
    t_top_world.convert_from = "OBJECT"
    t_top_world.convert_to = "WORLD"
    t_top_world.inputs["Vector"].default_value = (0.70710678, 0.70710678, 0.0)

    t_blend = mix_vec(top_mask.outputs["Result"], t_norm.outputs["Vector"], t_top_world.outputs["Vector"])
    t_final = nodes.new("ShaderNodeVectorMath")
    t_final.operation = "NORMALIZE"
    links.new(t_blend, t_final.inputs[0])
    links.new(t_final.outputs["Vector"], bsdf.inputs["Tangent"])

    gabor = nodes.new("ShaderNodeTexGabor")
    gabor.gabor_type = "3D"
    gabor.inputs["Scale"].default_value = 460.0
    gabor.inputs["Frequency"].default_value = 2.4
    gabor.inputs["Anisotropy"].default_value = 0.78
    links.new(tc.outputs["Object"], gabor.inputs["Vector"])
    gabor_orient_vec = [s for s in gabor.inputs if s.name == "Orientation" and s.type == "VECTOR"][0]
    links.new(t_final.outputs["Vector"], gabor_orient_vec)

    # 3. Circular-Arc Stadium 0.14 mm FDM Bead (58 um) + 4.8 mm Correlated Z-Spool Breathing
    flow_drift = nodes.new("ShaderNodeTexNoise")
    flow_drift.inputs["Scale"].default_value = 48.0
    flow_drift.inputs["Detail"].default_value = 2.0
    links.new(tc.outputs["Object"], flow_drift.inputs["Vector"])

    z_drift = nodes.new("ShaderNodeMapRange")
    z_drift.inputs["From Min"].default_value = 0.25
    z_drift.inputs["From Max"].default_value = 0.75
    z_drift.inputs["To Min"].default_value = -0.000008
    z_drift.inputs["To Max"].default_value = 0.000008
    links.new(flow_drift.outputs["Fac"], z_drift.inputs["Value"])

    z_eff = nodes.new("ShaderNodeMath")
    z_eff.operation = "ADD"
    links.new(sep_obj.outputs["Z"], z_eff.inputs[0])
    links.new(z_drift.outputs["Result"], z_eff.inputs[1])

    z_div = nodes.new("ShaderNodeMath")
    z_div.operation = "DIVIDE"
    z_div.inputs[1].default_value = 0.00014
    links.new(z_eff.outputs["Value"], z_div.inputs[0])

    spool_n = nodes.new("ShaderNodeTexNoise")
    spool_n.noise_dimensions = "1D"
    spool_n.inputs["Scale"].default_value = 210.0
    spool_n.inputs["Detail"].default_value = 2.2
    spool_n.inputs["Roughness"].default_value = 0.45
    links.new(sep_obj.outputs["Z"], spool_n.inputs["W"])

    z_fract = nodes.new("ShaderNodeMath")
    z_fract.operation = "FRACT"
    links.new(z_div.outputs["Value"], z_fract.inputs[0])

    t_val = nodes.new("ShaderNodeMath")
    t_val.operation = "MULTIPLY_ADD"
    t_val.inputs[1].default_value = 2.0
    t_val.inputs[2].default_value = -1.0
    links.new(z_fract.outputs["Value"], t_val.inputs[0])

    t_sq = nodes.new("ShaderNodeMath")
    t_sq.operation = "MULTIPLY"
    links.new(t_val.outputs["Value"], t_sq.inputs[0])
    links.new(t_val.outputs["Value"], t_sq.inputs[1])

    arc_in = nodes.new("ShaderNodeMath")
    arc_in.operation = "MULTIPLY_ADD"
    arc_in.inputs[1].default_value = -0.97
    arc_in.inputs[2].default_value = 1.0
    links.new(t_sq.outputs["Value"], arc_in.inputs[0])

    arc_safe = nodes.new("ShaderNodeMath")
    arc_safe.operation = "MAXIMUM"
    arc_safe.inputs[1].default_value = 0.002
    links.new(arc_in.outputs["Value"], arc_safe.inputs[0])

    bead_arc = nodes.new("ShaderNodeMath")
    bead_arc.operation = "SQRT"
    links.new(arc_safe.outputs["Value"], bead_arc.inputs[0])

    diag = nodes.new("ShaderNodeVectorMath")
    diag.operation = "DOT_PRODUCT"
    links.new(tc.outputs["Object"], diag.inputs[0])
    diag.inputs[1].default_value = (0.70710678, 0.70710678, 0.0)

    r_div = nodes.new("ShaderNodeMath")
    r_div.operation = "DIVIDE"
    r_div.inputs[1].default_value = 0.00028
    links.new(diag.outputs["Value"], r_div.inputs[0])

    r_fr = nodes.new("ShaderNodeMath")
    r_fr.operation = "FRACT"
    links.new(r_div.outputs["Value"], r_fr.inputs[0])

    r_t = nodes.new("ShaderNodeMath")
    r_t.operation = "MULTIPLY_ADD"
    r_t.inputs[1].default_value = 2.0
    r_t.inputs[2].default_value = -1.0
    links.new(r_fr.outputs["Value"], r_t.inputs[0])

    r_sq = nodes.new("ShaderNodeMath")
    r_sq.operation = "MULTIPLY"
    links.new(r_t.outputs["Value"], r_sq.inputs[0])
    links.new(r_t.outputs["Value"], r_sq.inputs[1])

    top_raster = nodes.new("ShaderNodeMath")
    top_raster.operation = "SUBTRACT"
    top_raster.inputs[0].default_value = 1.0
    links.new(r_sq.outputs["Value"], top_raster.inputs[1])

    top_scaled = nodes.new("ShaderNodeMath")
    top_scaled.operation = "MULTIPLY"
    top_scaled.inputs[1].default_value = 0.28
    links.new(top_raster.outputs["Value"], top_scaled.inputs[0])

    h_mix = nodes.new("ShaderNodeMix")
    h_mix.data_type = "FLOAT"
    links.new(top_mask.outputs["Result"], h_mix.inputs[0])
    links.new(bead_arc.outputs["Value"], h_mix.inputs[2])
    links.new(top_scaled.outputs["Value"], h_mix.inputs[3])

    slope_boost = nodes.new("ShaderNodeMapRange")
    slope_boost.clamp = True
    slope_boost.inputs["From Min"].default_value = 0.0
    slope_boost.inputs["From Max"].default_value = 0.65
    slope_boost.inputs["To Min"].default_value = 1.0
    slope_boost.inputs["To Max"].default_value = 1.35
    links.new(abs_nz.outputs["Value"], slope_boost.inputs["Value"])

    bump_base_str = nodes.new("ShaderNodeMapRange")
    bump_base_str.clamp = True
    bump_base_str.inputs["From Min"].default_value = 0.0
    bump_base_str.inputs["From Max"].default_value = 1.0
    bump_base_str.inputs["To Min"].default_value = 0.85
    bump_base_str.inputs["To Max"].default_value = 0.45
    links.new(curv_mask.outputs["Value"], bump_base_str.inputs["Value"])

    bump_str = nodes.new("ShaderNodeMath")
    bump_str.operation = "MULTIPLY"
    bump_str.use_clamp = True
    links.new(bump_base_str.outputs["Result"], bump_str.inputs[0])
    links.new(slope_boost.outputs["Result"], bump_str.inputs[1])

    bead_distance = 0.000058
    bump_layer = nodes.new("ShaderNodeBump")
    bump_layer.inputs["Distance"].default_value = bead_distance
    bump_layer.inputs["Filter Width"].default_value = 0.12
    links.new(bump_str.outputs["Value"], bump_layer.inputs["Strength"])
    links.new(h_mix.outputs[0], bump_layer.inputs["Height"])
    links.new(n_base, bump_layer.inputs["Normal"])

    coat_bump = nodes.new("ShaderNodeBump")
    coat_bump.inputs["Distance"].default_value = bead_distance
    coat_bump.inputs["Strength"].default_value = 0.68
    coat_bump.inputs["Filter Width"].default_value = 0.14
    links.new(h_mix.outputs[0], coat_bump.inputs["Height"])
    links.new(n_base, coat_bump.inputs["Normal"])
    links.new(coat_bump.outputs["Normal"], bsdf.inputs["Coat Normal"])

    # 4. Fine Crisp 3D World-Transformed Shear-Aligned Mica Platelets (Scale 12500)
    vor_p = nodes.new("ShaderNodeTexVoronoi")
    vor_p.feature = "F1"
    vor_p.inputs["Scale"].default_value = 12500.0
    vor_p.inputs["Randomness"].default_value = 1.0
    links.new(tc.outputs["Object"], vor_p.inputs["Vector"])

    disc_falloff = nodes.new("ShaderNodeMapRange")
    disc_falloff.clamp = True
    disc_falloff.interpolation_type = "SMOOTHSTEP"
    disc_falloff.inputs["From Min"].default_value = 0.34
    disc_falloff.inputs["From Max"].default_value = 0.46
    disc_falloff.inputs["To Min"].default_value = 1.0
    disc_falloff.inputs["To Max"].default_value = 0.0
    links.new(vor_p.outputs["Distance"], disc_falloff.inputs["Value"])

    sep_vp = nodes.new("ShaderNodeSeparateColor")
    links.new(vor_p.outputs["Color"], sep_vp.inputs["Color"])

    cell_gate = nodes.new("ShaderNodeMapRange")
    cell_gate.clamp = True
    cell_gate.interpolation_type = "SMOOTHSTEP"
    cell_gate.inputs["From Min"].default_value = 0.72
    cell_gate.inputs["From Max"].default_value = 0.84
    links.new(sep_vp.outputs["Red"], cell_gate.inputs["Value"])

    mica_mask = nodes.new("ShaderNodeMath")
    mica_mask.operation = "MULTIPLY"
    links.new(disc_falloff.outputs["Result"], mica_mask.inputs[0])
    links.new(cell_gate.outputs["Result"], mica_mask.inputs[1])

    vor_s = nodes.new("ShaderNodeTexVoronoi")
    vor_s.feature = "F1"
    vor_s.inputs["Scale"].default_value = 18000.0
    links.new(tc.outputs["Object"], vor_s.inputs["Vector"])
    sep_vs = nodes.new("ShaderNodeSeparateColor")
    links.new(vor_s.outputs["Color"], sep_vs.inputs["Color"])

    rand_dir = nodes.new("ShaderNodeVectorMath")
    rand_dir.operation = "MULTIPLY_ADD"
    links.new(vor_p.outputs["Color"], rand_dir.inputs[0])
    rand_dir.inputs[1].default_value = (2.0, 2.0, 2.0)
    rand_dir.inputs[2].default_value = (-1.0, -1.0, -1.0)

    tilt_obj = nodes.new("ShaderNodeVectorMath")
    tilt_obj.operation = "MULTIPLY"
    tilt_obj.inputs[1].default_value = (0.28, 0.28, 0.10)
    links.new(rand_dir.outputs["Vector"], tilt_obj.inputs[0])

    tilt_world = nodes.new("ShaderNodeVectorTransform")
    tilt_world.vector_type = "VECTOR"
    tilt_world.convert_from = "OBJECT"
    tilt_world.convert_to = "WORLD"
    links.new(tilt_obj.outputs["Vector"], tilt_world.inputs["Vector"])

    r_dot_n = nodes.new("ShaderNodeVectorMath")
    r_dot_n.operation = "DOT_PRODUCT"
    links.new(tilt_world.outputs["Vector"], r_dot_n.inputs[0])
    links.new(bump_layer.outputs["Normal"], r_dot_n.inputs[1])

    n_proj = nodes.new("ShaderNodeVectorMath")
    n_proj.operation = "SCALE"
    links.new(bump_layer.outputs["Normal"], n_proj.inputs[0])
    links.new(r_dot_n.outputs["Value"], n_proj.inputs["Scale"])

    v_perp = nodes.new("ShaderNodeVectorMath")
    v_perp.operation = "SUBTRACT"
    links.new(tilt_world.outputs["Vector"], v_perp.inputs[0])
    links.new(n_proj.outputs["Vector"], v_perp.inputs[1])

    tilt_masked = nodes.new("ShaderNodeVectorMath")
    tilt_masked.operation = "SCALE"
    links.new(v_perp.outputs["Vector"], tilt_masked.inputs[0])
    links.new(mica_mask.outputs["Value"], tilt_masked.inputs["Scale"])

    n_tilted_raw = nodes.new("ShaderNodeVectorMath")
    n_tilted_raw.operation = "ADD"
    links.new(bump_layer.outputs["Normal"], n_tilted_raw.inputs[0])
    links.new(tilt_masked.outputs["Vector"], n_tilted_raw.inputs[1])

    n_tilted = nodes.new("ShaderNodeVectorMath")
    n_tilted.operation = "NORMALIZE"
    links.new(n_tilted_raw.outputs["Vector"], n_tilted.inputs[0])
    links.new(n_tilted.outputs["Vector"], bsdf.inputs["Normal"])

    # 5. Calibrated Deep Iron Graphite Albedo + Groove Cavity Attenuation
    col_mix = nodes.new("ShaderNodeMix")
    col_mix.data_type = "RGBA"
    c_in = [s for s in col_mix.inputs if s.type == "RGBA"]
    c_out = [s for s in col_mix.outputs if s.type == "RGBA"][0]
    c_in[0].default_value = (0.0122, 0.0115, 0.0108, 1.0)
    c_in[1].default_value = (0.0440, 0.0410, 0.0380, 1.0)
    links.new(mica_mask.outputs["Value"], col_mix.inputs[0])

    seam_inv = nodes.new("ShaderNodeMath")
    seam_inv.operation = "SUBTRACT"
    seam_inv.inputs[0].default_value = 1.0
    links.new(bead_arc.outputs["Value"], seam_inv.inputs[1])

    valley_pow = nodes.new("ShaderNodeMath")
    valley_pow.operation = "POWER"
    valley_pow.inputs[1].default_value = 1.4
    links.new(seam_inv.outputs["Value"], valley_pow.inputs[0])

    not_mica = nodes.new("ShaderNodeMath")
    not_mica.operation = "SUBTRACT"
    not_mica.inputs[0].default_value = 1.0
    links.new(mica_mask.outputs["Value"], not_mica.inputs[1])

    not_top = nodes.new("ShaderNodeMath")
    not_top.operation = "SUBTRACT"
    not_top.inputs[0].default_value = 1.0
    links.new(top_mask.outputs["Result"], not_top.inputs[1])

    valley_wall = nodes.new("ShaderNodeMath")
    valley_wall.operation = "MULTIPLY"
    links.new(valley_pow.outputs["Value"], valley_wall.inputs[0])
    links.new(not_top.outputs["Value"], valley_wall.inputs[1])

    valley_occ = nodes.new("ShaderNodeMath")
    valley_occ.operation = "MULTIPLY"
    links.new(valley_wall.outputs["Value"], valley_occ.inputs[0])
    links.new(not_mica.outputs["Value"], valley_occ.inputs[1])

    seam_col = nodes.new("ShaderNodeMapRange")
    seam_col.clamp = True
    seam_col.inputs["From Min"].default_value = 0.0
    seam_col.inputs["From Max"].default_value = 1.0
    seam_col.inputs["To Min"].default_value = 1.0
    seam_col.inputs["To Max"].default_value = 0.62
    links.new(valley_wall.outputs["Value"], seam_col.inputs["Value"])

    col_mul = nodes.new("ShaderNodeMix")
    col_mul.data_type = "RGBA"
    col_mul.blend_type = "MULTIPLY"
    col_mul.inputs[0].default_value = 1.0
    cm_in = [s for s in col_mul.inputs if s.type == "RGBA"]
    cm_out = [s for s in col_mul.outputs if s.type == "RGBA"][0]
    links.new(c_out, cm_in[0])
    sc_rgb = nodes.new("ShaderNodeCombineColor")
    for ch in ("Red", "Green", "Blue"):
        links.new(seam_col.outputs["Result"], sc_rgb.inputs[ch])
    links.new(sc_rgb.outputs["Color"], cm_in[1])
    links.new(cm_out, bsdf.inputs["Base Color"])

    # 6. Metallic, Roughness, Specular Occlusion, Anisotropy, Coat & Thin Film
    met = nodes.new("ShaderNodeMapRange")
    met.clamp = True
    met.inputs["To Min"].default_value = 0.08
    met.inputs["To Max"].default_value = 0.82
    links.new(mica_mask.outputs["Value"], met.inputs["Value"])
    links.new(met.outputs["Result"], bsdf.inputs["Metallic"])

    r_base = nodes.new("ShaderNodeMapRange")
    r_base.clamp = True
    r_base.inputs["To Min"].default_value = 0.35
    r_base.inputs["To Max"].default_value = 0.075
    links.new(mica_mask.outputs["Value"], r_base.inputs["Value"])

    r_spool = nodes.new("ShaderNodeMapRange")
    r_spool.inputs["To Min"].default_value = -0.018
    r_spool.inputs["To Max"].default_value = 0.018
    links.new(spool_n.outputs["Fac"], r_spool.inputs["Value"])

    r_shimmer = nodes.new("ShaderNodeMapRange")
    r_shimmer.inputs["To Min"].default_value = -0.025
    r_shimmer.inputs["To Max"].default_value = 0.020
    links.new(sep_vs.outputs["Green"], r_shimmer.inputs["Value"])

    r_gabor = nodes.new("ShaderNodeMapRange")
    r_gabor.inputs["From Min"].default_value = 0.2
    r_gabor.inputs["From Max"].default_value = 0.8
    r_gabor.inputs["To Min"].default_value = -0.012
    r_gabor.inputs["To Max"].default_value = 0.012
    links.new(gabor.outputs["Value"], r_gabor.inputs["Value"])

    r_curv = nodes.new("ShaderNodeMath")
    r_curv.operation = "MULTIPLY"
    r_curv.inputs[1].default_value = -0.045
    links.new(curv_mask.outputs["Value"], r_curv.inputs[0])

    r_seam = nodes.new("ShaderNodeMath")
    r_seam.operation = "MULTIPLY"
    r_seam.inputs[1].default_value = 0.16
    links.new(valley_occ.outputs["Value"], r_seam.inputs[0])

    r_top = nodes.new("ShaderNodeMath")
    r_top.operation = "MULTIPLY"
    r_top.inputs[1].default_value = -0.05
    links.new(top_mask.outputs["Result"], r_top.inputs[0])

    acc = r_base.outputs["Result"]
    for sock in (
        r_spool.outputs["Result"],
        r_shimmer.outputs["Result"],
        r_gabor.outputs["Result"],
        r_curv.outputs["Value"],
        r_seam.outputs["Value"],
        r_top.outputs["Value"],
    ):
        m = nodes.new("ShaderNodeMath")
        m.operation = "ADD"
        links.new(acc, m.inputs[0])
        links.new(sock, m.inputs[1])
        acc = m.outputs["Value"]

    r_clamp = nodes.new("ShaderNodeClamp")
    r_clamp.inputs["Min"].default_value = 0.06
    r_clamp.inputs["Max"].default_value = 0.62
    links.new(acc, r_clamp.inputs["Value"])
    links.new(r_clamp.outputs["Result"], bsdf.inputs["Roughness"])

    spec_lvl = nodes.new("ShaderNodeMapRange")
    spec_lvl.clamp = True
    spec_lvl.inputs["From Min"].default_value = 0.0
    spec_lvl.inputs["From Max"].default_value = 1.0
    spec_lvl.inputs["To Min"].default_value = 0.45
    spec_lvl.inputs["To Max"].default_value = 0.18
    links.new(valley_occ.outputs["Value"], spec_lvl.inputs["Value"])
    links.new(spec_lvl.outputs["Result"], bsdf.inputs["Specular IOR Level"])

    bsdf.inputs["IOR"].default_value = 1.49
    bsdf.inputs["Diffuse Roughness"].default_value = 0.30
    bsdf.inputs["Specular Tint"].default_value = (0.98, 0.965, 0.945, 1.0)
    bsdf.inputs["Anisotropic"].default_value = 0.24
    bsdf.inputs["Anisotropic Rotation"].default_value = 0.25

    coat_w = nodes.new("ShaderNodeMapRange")
    coat_w.clamp = True
    coat_w.inputs["From Min"].default_value = 0.0
    coat_w.inputs["From Max"].default_value = 1.0
    coat_w.inputs["To Min"].default_value = 0.12
    coat_w.inputs["To Max"].default_value = 0.18
    links.new(curv_mask.outputs["Value"], coat_w.inputs["Value"])
    links.new(coat_w.outputs["Result"], bsdf.inputs["Coat Weight"])

    coat_r = nodes.new("ShaderNodeMapRange")
    coat_r.clamp = True
    coat_r.inputs["From Min"].default_value = 0.0
    coat_r.inputs["From Max"].default_value = 1.0
    coat_r.inputs["To Min"].default_value = 0.14
    coat_r.inputs["To Max"].default_value = 0.22
    links.new(valley_wall.outputs["Value"], coat_r.inputs["Value"])
    links.new(coat_r.outputs["Result"], bsdf.inputs["Coat Roughness"])
    bsdf.inputs["Coat IOR"].default_value = 1.49
    bsdf.inputs["Coat Tint"].default_value = (0.985, 0.98, 0.975, 1.0)

    tf_val = nodes.new("ShaderNodeMapRange")
    tf_val.inputs["From Min"].default_value = 0.0
    tf_val.inputs["From Max"].default_value = 1.0
    tf_val.inputs["To Min"].default_value = 75.0
    tf_val.inputs["To Max"].default_value = 115.0
    links.new(sep_vp.outputs["Blue"], tf_val.inputs["Value"])

    tf_mul = nodes.new("ShaderNodeMath")
    tf_mul.operation = "MULTIPLY"
    links.new(tf_val.outputs["Result"], tf_mul.inputs[0])
    links.new(mica_mask.outputs["Value"], tf_mul.inputs[1])
    links.new(tf_mul.outputs["Value"], bsdf.inputs["Thin Film Thickness"])
    bsdf.inputs["Thin Film IOR"].default_value = 1.56

    return mat


def upgrade_bic_materials(bic_parts) -> None:
    for part in bic_parts:
        for slot in part.material_slots:
            m = slot.material
            if m is None:
                continue

            if m.name == "BIC_StampedNickel":
                nt = m.node_tree
                nodes, links = nt.nodes, nt.links
                nodes.clear()
                out = nodes.new("ShaderNodeOutputMaterial")
                met = nodes.new("ShaderNodeBsdfMetallic")
                met.fresnel_type = "F82"
                met.distribution = "MULTI_GGX"
                met.inputs["Base Color"].default_value = (0.725, 0.720, 0.710, 1.0)
                met.inputs["Edge Tint"].default_value = (0.875, 0.882, 0.892, 1.0)
                met.inputs["Anisotropy"].default_value = 0.34
                met.inputs["Rotation"].default_value = 0.0
                links.new(met.outputs["BSDF"], out.inputs["Surface"])

                tan = nodes.new("ShaderNodeTangent")
                tan.direction_type = "RADIAL"
                tan.axis = "Z"
                links.new(tan.outputs["Tangent"], met.inputs["Tangent"])

                tc = nodes.new("ShaderNodeTexCoord")
                mp = nodes.new("ShaderNodeMapping")
                mp.inputs["Scale"].default_value = (2400.0, 2400.0, 48.0)
                links.new(tc.outputs["Object"], mp.inputs["Vector"])
                draw_n = nodes.new("ShaderNodeTexNoise")
                draw_n.inputs["Scale"].default_value = 1.0
                draw_n.inputs["Detail"].default_value = 4.5
                draw_n.inputs["Roughness"].default_value = 0.55
                links.new(mp.outputs["Vector"], draw_n.inputs["Vector"])

                haze = nodes.new("ShaderNodeTexNoise")
                haze.inputs["Scale"].default_value = 460.0
                haze.inputs["Detail"].default_value = 3.0
                links.new(tc.outputs["Object"], haze.inputs["Vector"])

                r1 = nodes.new("ShaderNodeMapRange")
                r1.inputs["From Min"].default_value, r1.inputs["From Max"].default_value = 0.30, 0.70
                r1.inputs["To Min"].default_value, r1.inputs["To Max"].default_value = 0.118, 0.155
                links.new(haze.outputs["Fac"], r1.inputs["Value"])

                r2 = nodes.new("ShaderNodeMapRange")
                r2.inputs["From Min"].default_value, r2.inputs["From Max"].default_value = 0.25, 0.75
                r2.inputs["To Min"].default_value, r2.inputs["To Max"].default_value = -0.024, 0.028
                links.new(draw_n.outputs["Fac"], r2.inputs["Value"])

                r_add = nodes.new("ShaderNodeMath")
                r_add.operation = "ADD"
                links.new(r1.outputs["Result"], r_add.inputs[0])
                links.new(r2.outputs["Result"], r_add.inputs[1])
                links.new(r_add.outputs["Value"], met.inputs["Roughness"])

                wavy = nodes.new("ShaderNodeTexNoise")
                wavy.inputs["Scale"].default_value = 580.0
                wavy.inputs["Detail"].default_value = 1.4
                links.new(tc.outputs["Object"], wavy.inputs["Vector"])

                bv = nodes.new("ShaderNodeBevel")
                bv.samples = 4
                bv.inputs["Radius"].default_value = 0.00008
                bp = nodes.new("ShaderNodeBump")
                bp.inputs["Strength"].default_value = 0.15
                bp.inputs["Distance"].default_value = 0.000004
                links.new(wavy.outputs["Fac"], bp.inputs["Height"])
                links.new(bv.outputs["Normal"], bp.inputs["Normal"])
                links.new(bp.outputs["Normal"], met.inputs["Normal"])

                ox = nodes.new("ShaderNodeTexNoise")
                ox.inputs["Scale"].default_value = 85.0
                links.new(tc.outputs["Object"], ox.inputs["Vector"])
                ox_m = nodes.new("ShaderNodeMapRange")
                ox_m.inputs["To Min"].default_value = 8.0
                ox_m.inputs["To Max"].default_value = 16.0
                links.new(ox.outputs["Fac"], ox_m.inputs["Value"])
                links.new(ox_m.outputs["Result"], met.inputs["Thin Film Thickness"])
                met.inputs["Thin Film IOR"].default_value = 2.0

            elif m.name == "BIC_BrassJet":
                nt = m.node_tree
                nodes, links = nt.nodes, nt.links
                nodes.clear()
                out = nodes.new("ShaderNodeOutputMaterial")
                met = nodes.new("ShaderNodeBsdfMetallic")
                met.fresnel_type = "F82"
                met.distribution = "MULTI_GGX"
                met.inputs["Base Color"].default_value = (0.885, 0.745, 0.432, 1.0)
                met.inputs["Edge Tint"].default_value = (0.945, 0.855, 0.575, 1.0)
                met.inputs["Roughness"].default_value = 0.20
                met.inputs["Anisotropy"].default_value = 0.42
                met.inputs["Thin Film Thickness"].default_value = 14.0
                met.inputs["Thin Film IOR"].default_value = 2.50
                tan = nodes.new("ShaderNodeTangent")
                tan.direction_type = "RADIAL"
                tan.axis = "Z"
                links.new(tan.outputs["Tangent"], met.inputs["Tangent"])
                bv = nodes.new("ShaderNodeBevel")
                bv.samples = 4
                bv.inputs["Radius"].default_value = 0.00005
                links.new(bv.outputs["Normal"], met.inputs["Normal"])
                links.new(met.outputs["BSDF"], out.inputs["Surface"])

            elif m.name == "BIC_WheelZinc":
                nt = m.node_tree
                nodes, links = nt.nodes, nt.links
                nodes.clear()
                out = nodes.new("ShaderNodeOutputMaterial")
                met = nodes.new("ShaderNodeBsdfMetallic")
                met.fresnel_type = "F82"
                met.distribution = "MULTI_GGX"
                met.inputs["Base Color"].default_value = (0.67, 0.69, 0.72, 1.0)
                met.inputs["Edge Tint"].default_value = (0.80, 0.82, 0.84, 1.0)
                met.inputs["Roughness"].default_value = 0.22
                bv = nodes.new("ShaderNodeBevel")
                bv.samples = 4
                bv.inputs["Radius"].default_value = 0.00005
                links.new(bv.outputs["Normal"], met.inputs["Normal"])
                links.new(met.outputs["BSDF"], out.inputs["Surface"])

            elif m.name == "BIC_RedAcetal":
                nt = m.node_tree
                nodes, links = nt.nodes, nt.links
                nodes.clear()
                out = nodes.new("ShaderNodeOutputMaterial")
                b = nodes.new("ShaderNodeBsdfPrincipled")
                b.inputs["Base Color"].default_value = (0.145, 0.0012, 0.0018, 1.0)
                b.inputs["IOR"].default_value = 1.48
                b.inputs["Specular IOR Level"].default_value = 0.48
                b.inputs["Coat Weight"].default_value = 0.12
                b.inputs["Coat Roughness"].default_value = 0.08
                b.subsurface_method = "RANDOM_WALK"
                b.inputs["Subsurface Weight"].default_value = 0.20
                b.inputs["Subsurface Scale"].default_value = 0.00055
                b.inputs["Subsurface Radius"].default_value = (1.00, 0.025, 0.015)
                if "Subsurface IOR" in b.inputs:
                    b.inputs["Subsurface IOR"].default_value = 1.48
                b.inputs["Subsurface Anisotropy"].default_value = 0.40

                tc = nodes.new("ShaderNodeTexCoord")
                n = nodes.new("ShaderNodeTexNoise")
                n.inputs["Scale"].default_value = 2400.0
                n.inputs["Detail"].default_value = 3.0
                links.new(tc.outputs["Object"], n.inputs["Vector"])
                rm = nodes.new("ShaderNodeMapRange")
                rm.inputs["From Min"].default_value, rm.inputs["From Max"].default_value = 0.30, 0.70
                rm.inputs["To Min"].default_value, rm.inputs["To Max"].default_value = 0.22, 0.28
                links.new(n.outputs["Fac"], rm.inputs["Value"])
                links.new(rm.outputs["Result"], b.inputs["Roughness"])

                bv = nodes.new("ShaderNodeBevel")
                bv.samples = 4
                bv.inputs["Radius"].default_value = 0.00010
                links.new(bv.outputs["Normal"], b.inputs["Normal"])
                links.new(b.outputs["BSDF"], out.inputs["Surface"])


# ---------------------------------------------------------------------------
# Pass-Split Anti-OIDN + Alpha-Safe Veiling Glare Compositor
# ---------------------------------------------------------------------------

def setup_pass_split_compositor(
    scene,
    glossy_direct_denoise_mix: float = 0.58,
    glare_threshold: float = 1.35,
    glare_strength: float = 0.050,
    glare_max: float = 8.0,
) -> None:
    ng = bpy.data.node_groups.new("GYUL_PassSplitComp", "CompositorNodeTree")
    scene.compositing_node_group = ng
    ng.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    nodes, links = ng.nodes, ng.links

    rl = nodes.new("CompositorNodeRLayers")
    out = nodes.new("NodeGroupOutput")

    def rgba_op(blend_type: str, sock_a, sock_b, fac: float = 1.0):
        m = nodes.new("ShaderNodeMix")
        m.data_type = "RGBA"
        m.blend_type = blend_type
        m.inputs[0].default_value = fac
        ins = [s for s in m.inputs if s.type == "RGBA"]
        o = [s for s in m.outputs if s.type == "RGBA"][0]
        links.new(sock_a, ins[0])
        links.new(sock_b, ins[1])
        return o

    def denoise_pass(img_sock, albedo_sock):
        dn = nodes.new("CompositorNodeDenoise")
        dn.inputs["HDR"].default_value = True
        dn.inputs["Prefilter"].default_value = "Accurate"
        dn.inputs["Quality"].default_value = "Balanced"
        links.new(img_sock, dn.inputs["Image"])
        links.new(albedo_sock, dn.inputs["Albedo"])
        links.new(rl.outputs["Denoising Normal"], dn.inputs["Normal"])
        return dn.outputs["Image"]

    d_dir = denoise_pass(rl.outputs["Diffuse Direct"], rl.outputs["Denoising Albedo"])
    d_ind = denoise_pass(rl.outputs["Diffuse Indirect"], rl.outputs["Denoising Albedo"])
    g_ind = denoise_pass(rl.outputs["Glossy Indirect"], rl.outputs["Denoising Specular Albedo"])
    g_dir_den = denoise_pass(rl.outputs["Glossy Direct"], rl.outputs["Denoising Specular Albedo"])

    g_dir = rgba_op("MIX", rl.outputs["Glossy Direct"], g_dir_den, fac=glossy_direct_denoise_mix)

    diff_total = rgba_op("MULTIPLY", rgba_op("ADD", d_dir, d_ind), rl.outputs["Diffuse Color"])
    gloss_total = rgba_op("MULTIPLY", rgba_op("ADD", g_dir, g_ind), rl.outputs["Glossy Color"])
    beauty_rgb = rgba_op("ADD", rgba_op("ADD", diff_total, gloss_total), rl.outputs["Emission"])

    beauty = nodes.new("CompositorNodeSetAlpha")
    beauty.inputs["Type"].default_value = "Replace Alpha"
    links.new(beauty_rgb, beauty.inputs["Image"])
    links.new(rl.outputs["Alpha"], beauty.inputs["Alpha"])

    glare = nodes.new("CompositorNodeGlare")
    glare.inputs["Type"].default_value = "Fog Glow"
    glare.inputs["Quality"].default_value = "High"
    glare.inputs["Threshold"].default_value = glare_threshold
    glare.inputs["Smoothness"].default_value = 0.25
    glare.inputs["Clamp"].default_value = True
    glare.inputs["Maximum"].default_value = glare_max
    glare.inputs["Strength"].default_value = glare_strength
    glare.inputs["Size"].default_value = 0.55
    links.new(beauty.outputs["Image"], glare.inputs["Image"])

    sep_g = nodes.new("CompositorNodeSeparateColor")
    links.new(glare.outputs["Glare"], sep_g.inputs["Image"])

    max_rg = nodes.new("ShaderNodeMath")
    max_rg.operation = "MAXIMUM"
    links.new(sep_g.outputs["Red"], max_rg.inputs[0])
    links.new(sep_g.outputs["Green"], max_rg.inputs[1])

    max_rgb = nodes.new("ShaderNodeMath")
    max_rgb.operation = "MAXIMUM"
    links.new(max_rg.outputs["Value"], max_rgb.inputs[0])
    links.new(sep_g.outputs["Blue"], max_rgb.inputs[1])

    bloom_alpha = nodes.new("ShaderNodeMath")
    bloom_alpha.operation = "MULTIPLY"
    bloom_alpha.inputs[1].default_value = 2.0
    bloom_alpha.use_clamp = True
    links.new(max_rgb.outputs["Value"], bloom_alpha.inputs[0])

    repaired_alpha = nodes.new("ShaderNodeMath")
    repaired_alpha.operation = "MAXIMUM"
    repaired_alpha.use_clamp = True
    links.new(rl.outputs["Alpha"], repaired_alpha.inputs[0])
    links.new(bloom_alpha.outputs["Value"], repaired_alpha.inputs[1])

    final_rgba = nodes.new("CompositorNodeSetAlpha")
    final_rgba.inputs["Type"].default_value = "Replace Alpha"
    links.new(glare.outputs["Image"], final_rgba.inputs["Image"])
    links.new(repaired_alpha.outputs["Value"], final_rgba.inputs["Alpha"])
    links.new(final_rgba.outputs["Image"], out.inputs["Image"])


def configure_cycles_photographic(
    scene, width: int, height: int, supersample: float, samples: int
) -> None:
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.sampling_pattern = "BLUE_NOISE"
    scene.cycles.seed = 0
    scene.cycles.use_animated_seed = False
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.011
    scene.cycles.adaptive_min_samples = 28
    scene.cycles.use_denoising = False
    scene.cycles.use_light_tree = False
    scene.cycles.blur_glossy = 0.15
    scene.cycles.pixel_filter_type = "BLACKMAN_HARRIS"
    scene.cycles.filter_width = 1.38
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 8
    scene.cycles.transmission_bounces = 0
    scene.cycles.transparent_max_bounces = 4
    scene.cycles.sample_clamp_direct = 18.0
    scene.cycles.sample_clamp_indirect = 10.0

    scene.render.use_persistent_data = True
    scene.render.resolution_x = int(round(width * supersample))
    scene.render.resolution_y = int(round(height * supersample))
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.dither_intensity = 0.0
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "16"
    scene.render.image_settings.compression = 15

    scene.display_settings.display_device = "Display P3"
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Punchy"
    except Exception:
        scene.view_settings.look = "None"
    scene.view_settings.exposure = -0.05
    scene.view_settings.gamma = 1.0

    vl = bpy.context.view_layer
    for p in (
        "use_pass_diffuse_direct", "use_pass_diffuse_indirect", "use_pass_diffuse_color",
        "use_pass_glossy_direct", "use_pass_glossy_indirect", "use_pass_glossy_color",
        "use_pass_emit",
    ):
        setattr(vl, p, True)
    vl.cycles.denoising_store_passes = True
    vl.cycles.denoising_pass_follow_reflections = True
    vl.cycles.denoising_pass_use_albedo_roughness_weighting = True
    setup_pass_split_compositor(scene)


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
    configure_cycles_photographic(scene, args.width, args.height, args.supersample, args.samples)

    iron_mat = make_physical_gfa02_material("IronGrayMetallic_GFA02_V4")
    sleeve_obj = studio.import_gyul_stl(str(args.stl.resolve()), "GYUL_Sleeve", iron_mat)
    upgrade_sleeve_mesh(sleeve_obj)
    bic_parts = studio.build_bic_slim_lighter()
    upgrade_bic_materials(bic_parts)

    rig = studio.wrap_in_empty([sleeve_obj, *bic_parts], "GYUL_TurntableRig", location=(0.0, 0.0, 0.0))

    setup_turntable_lighting(scene, sleeve_obj, bic_parts)
    setup_turntable_camera()

    step_deg = 360.0 / args.frames
    frame_indices = [args.only_frame] if args.only_frame is not None else list(range(args.frames))

    manifests: dict[str, list[dict]] = {}
    args.out_dir.mkdir(parents=True, exist_ok=True)

    total_jobs = len(views) * len(frame_indices)
    completed = 0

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
            out_webp = view_dir / f"frame_{angle_deg:03d}.webp"
            if args.resume and out_webp.exists() and out_webp.stat().st_size > 10_000:
                completed += 1
                digest = sha256_file(out_webp)
                size_kb = out_webp.stat().st_size / 1024.0
                print(
                    f"[{view}] frame {idx + 1}/{args.frames} ({angle_deg:03d}°) SKIPPED ({size_kb:.1f} KB)",
                    flush=True,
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
                continue

            rig.rotation_euler = Euler((0.0, 0.0, math.radians(args.start_angle + angle_deg)), "XYZ")
            bpy.context.view_layer.update()

            with tempfile.NamedTemporaryFile(suffix=".png", dir=view_dir, delete=False) as tf:
                raw_png = Path(tf.name)
            try:
                scene.render.filepath = str(raw_png)
                ft0 = time.time()
                bpy.ops.render.render(write_still=True)
                subprocess.run(
                    [
                        "python3",
                        str(OPTICAL_FINISH_SCRIPT),
                        str(raw_png),
                        str(out_webp),
                        str(args.width),
                        str(args.height),
                        str(args.webp_quality),
                    ],
                    check=True,
                )
            finally:
                raw_png.unlink(missing_ok=True)

            completed += 1
            digest = sha256_file(out_webp)
            size_kb = out_webp.stat().st_size / 1024.0
            dt = time.time() - ft0
            elapsed = time.time() - t0
            eta_min = ((elapsed / max(completed, 1)) * (total_jobs - completed)) / 60.0
            print(
                f"[{view}] frame {idx + 1}/{args.frames} ({angle_deg:03d}°) -> {out_webp.name} "
                f"({size_kb:.1f} KB, {dt:.1f}s | {completed}/{total_jobs}, ETA ~{eta_min:.1f}m)",
                flush=True,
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
                    "colorSpace": "display-p3",
                    "frameCount": args.frames,
                    "height": args.height,
                    "pipeline": "proto4-pass-split-oidn-1.5x-mitchell",
                    "samples": args.samples,
                    "startAngleDegrees": args.start_angle,
                    "supersample": args.supersample,
                    "views": manifests,
                    "width": args.width,
                },
                indent=2,
            )
            + "\n",
            encoding="utf-8",
        )
        print(f"Wrote manifest: {manifest_path}", flush=True)

    print(f"Done in {(time.time() - t0) / 60.0:.1f}m", flush=True)


if __name__ == "__main__":
    main()
