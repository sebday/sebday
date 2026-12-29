#!/usr/bin/env python3
"""Fetch CC0 Poly Haven assets (textures, models, HDRI) for the shed 3D scene."""
import json, os, sys, urllib.request, concurrent.futures as cf

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "3d", "shed", "assets")
API = "https://api.polyhaven.com/files/"

TEXTURES = {
    # id: resolution
    "painted_worn_brick": "2k",
    "laminate_floor_02": "2k",
    "white_plaster_02": "1k",
    "oak_veneer_01": "1k",
    "rough_linen": "1k",  # diffuse converted to diffuse_gray.jpg (see README)
    "velour_velvet": "1k",
}
MAPS = ["Diffuse", "nor_gl", "arm"]

MODELS = {
    "potted_plant_02": "1k",
    "potted_plant_04": "1k",
    "desk_lamp_arm_01": "1k",
    "throw_pillows_01": "1k",
    "book_encyclopedia_set_01": "1k",
    "metal_tool_chest": "1k",
    "bench_vice_01": "1k",
    "boombox": "1k",
    "ceramic_vase_01": "1k",
    "measuring_tape_01": "1k",
    "screwdrivers_02": "1k",
}

HDRIS = {"kloppenheim_02": "1k"}

jobs = []
UA = {"User-Agent": "sebday-shed-assets/1.0 (+https://sebday.dev)"}

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA))

def api(asset_id):
    with get(API + asset_id) as r:
        return json.load(r)

for tid, res in TEXTURES.items():
    files = api(tid)
    for m in MAPS:
        entry = files[m][res]["jpg"]
        ext = "jpg"
        jobs.append((entry["url"], os.path.join(ROOT, "textures", tid, f"{m.lower()}.{ext}"), entry.get("size", 0)))

for mid, res in MODELS.items():
    files = api(mid)
    g = files["gltf"][res]["gltf"]
    base = os.path.join(ROOT, "models", mid)
    jobs.append((g["url"], os.path.join(base, f"{mid}.gltf"), g.get("size", 0)))
    for rel, inc in g.get("include", {}).items():
        jobs.append((inc["url"], os.path.join(base, rel), inc.get("size", 0)))

for hid, res in HDRIS.items():
    files = api(hid)
    e = files["hdri"][res]["hdr"]
    jobs.append((e["url"], os.path.join(ROOT, "hdri", f"{hid}_{res}.hdr"), e.get("size", 0)))

def fetch(job):
    url, dest, size = job
    if os.path.exists(dest) and (not size or os.path.getsize(dest) == size):
        return dest, "cached"
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    tmp = dest + ".part"
    with get(url) as r, open(tmp, "wb") as f:
        while chunk := r.read(1 << 16):
            f.write(chunk)
    os.replace(tmp, dest)
    return dest, "ok"

with cf.ThreadPoolExecutor(8) as ex:
    for dest, st in ex.map(fetch, jobs):
        print(st, os.path.relpath(dest, ROOT))

total = sum(os.path.getsize(os.path.join(dp, f)) for dp, _, fs in os.walk(ROOT) for f in fs)
print(f"total {total/1e6:.1f} MB in {ROOT}")
