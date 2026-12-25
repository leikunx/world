"""Make editable, independent cutaway white studies with Blender 4.5 LTS.
Run with --factory-startup --disable-autoexec, then verify by reopening each study.
Each plan uses estimated local units only; this is not a source of survey evidence.
"""
from pathlib import Path
import json
import math
import sys
import importlib.util
import bpy
from mathutils import Matrix

args = sys.argv[sys.argv.index("--")+1:]
out = Path(args[0]).resolve()
contract = Path(__file__).resolve().parents[2] / "frontend-web-ux/tests/fidelity/contract.json"
survey = json.loads(contract.read_text(encoding="utf-8"))
yaw = math.pi / 2
convention = Matrix.Rotation(yaw, 4, 'X')
five = Path(__file__).resolve().parents[5] / ".agents/skills/world-create-blender-model/scripts/five_views.py"
spec = importlib.util.spec_from_file_location("orthographic", five)
views = importlib.util.module_from_spec(spec)
spec.loader.exec_module(views)


def primitive(form):
    if form == "drum":
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=.5, depth=1)
    elif form == "ball":
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=.5)
    else:
        bpy.ops.mesh.primitive_cube_add(size=1)
    obj = bpy.context.object
    data = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    return data


def enclosure(p, room):
    # A side or back wall fills the entire elevation in an orthographic
    # interior study. Keep that wall editable in the shell and show the
    # fittings behind it in the cutaway. Work in the *rotated* footprint.
    x, z = p["x"], p["z"]
    w, h, d = p["w"], p["h"], p["d"]
    c, s = abs(math.cos(p["yaw"])), abs(math.sin(p["yaw"]))
    dx, dz = w * c + d * s, w * s + d * c
    if p["y"] >= room["height"] - .18:
        return True
    if p["finish"] in {"glass", "day", "haze", "far", "atrium"}:
        return True
    if h < .17:
        return False
    if (abs(x) >= room["width"] / 2 - .26 and dx < .45 or
            abs(z) >= room["depth"] / 2 - .26 and dz < .45):
        return True
    # Also cover long outer walls on wings with an offset origin. Leave
    # internal partitions, benches and freestanding cases in the main group.
    for slab in room["levels"]:
        if abs(slab["yaw"]) > 1e-5:
            continue
        near_x = abs(abs(x - slab["x"]) - slab["w"] / 2) < .17
        near_z = abs(abs(z - slab["z"]) - slab["d"] / 2) < .17
        if h > 2.35 and ((near_x and dx < .25 and dz > 2.5)
                         or (near_z and dz < .25 and dx > 2.5)):
            return True
    return False


def make(code):
    room = json.loads((out / (code+".json")).read_text())
    path = out / (code+"-white.blend")
    if path.exists():
        raise FileExistsError(path)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1
    group = bpy.data.collections.new(code)
    shell = bpy.data.collections.new(code + " 围护与上盖")
    scene.collection.children.link(group)
    scene.collection.children.link(shell)
    group["名称"] = room["name"]
    group["地点与机位"] = json.dumps(room["members"], separators=(",",":"),ensure_ascii=False)
    group["几何摘要"] = room["hash"]
    group["参照"] = "、".join(s["photo"] for s in room["stations"])
    group["坐标"] = "估算 D 级独立局部米制，游戏 (x,y,z) 对应 Blender (x,-z,y)。Z 向上，正向 -Y。"
    group["说明"] = "室内剖视。上盖、外围墙板和玻璃另存于围护组。五向核对只看室内组并暂隐支撑片。"
    group["位置"] = room["section"]
    group["来源版本"] = survey["version"]
    group["清单摘要"] = survey["sha256"]
    group["取景眼高米"] = room["eyeHeight"]
    group["步行眼高米"] = room.get("walkingEyeHeight", room["eyeHeight"])
    group["碰撞"] = json.dumps(room["stops"], separators=(",",":"))
    group["支撑"] = json.dumps(room["levels"], separators=(",",":"))
    meshes = {key: primitive(key) for key in ["box", "drum", "ball", "panel"]}
    for i, p in enumerate(room["pieces"]):
        x, y, z = (p[k] for k in "xyz")
        w, h, d = (p[k] for k in "whd")
        part = bpy.data.objects.new(f"{code}-{i:04d}-{p['finish']}", meshes[p["form"]])
        (shell if enclosure(p, room) else group).objects.link(part)
        rot = Matrix.Rotation(p["yaw"],4,'Y') @ Matrix.Rotation(p["pitch"],4,'X') @ Matrix.Rotation(p["roll"],4,'Z')
        part.matrix_world = Matrix.Translation((x,-z,y)) @ convention @ rot @ convention.transposed() @ Matrix.Diagonal((w,d,h,1))
        part["表面"] = p["finish"]
        if p.get("text"):
            part["标记"] = p["text"]
    # Keep uncalibrated local entrances distinct from source-linked cameras.
    room_cameras = room["stations"] + [
        dict(m["walkStart"], photo="入口-" + m["id"],
             walking=True)
        for m in room["members"] if m.get("walkStart")
    ]
    for member in room["members"]:
        for n, entry in enumerate(member.get("alternateEntries", []), start=1):
            label = "入口-" + member["id"] + "-" + str(n) + "-" + entry["name"]
            room_cameras.append(dict(entry, photo=label, walking=True))
    assert len({cam["photo"] for cam in room_cameras}) == len(room_cameras)

    def lens(stand):
        # A seated source photo must keep its surveyed view. The player
        # entering the room may be standing at a different eye height.
        if stand.get("walking"):
            return room.get("walkingEyeHeight", room["eyeHeight"])
        return room["eyeHeight"]

    for stand in room_cameras:
        camera = bpy.data.cameras.new(stand["photo"])
        camera.angle = math.radians(112)
        camera.clip_start = .085
        camera.clip_end = 2500
        pose = bpy.data.objects.new(stand["photo"],camera)
        shell.objects.link(pose)
        pose.location = (stand['x'],-stand['z'],stand["floor"]+lens(stand))
        pose.rotation_euler = (yaw+stand['pitch'],0,stand['yaw'])
        if scene.camera is None:
            scene.camera = pose
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    s = bpy.context.scene
    assert s.unit_settings.scale_length == 1 and s.camera
    saved = bpy.data.collections[code]
    assert saved["几何摘要"] == room["hash"]
    assert saved["来源版本"] == survey["version"] and saved["清单摘要"] == survey["sha256"]
    for stand in room_cameras:
        key = "步行眼高米" if stand.get("walking") else "取景眼高米"
        assert abs(saved[key] - lens(stand)) < .0001
    assert sum(p.type == "CAMERA" for p in s.objects) == len(room_cameras)
    count = sum(p.type == 'MESH' for p in s.objects)
    assert count == len(room['pieces'])
    for stand in room_cameras:
        cam=bpy.data.objects[stand['photo']]
        assert cam.type=='CAMERA'
        assert abs(cam.data.angle-math.radians(112))<.0001
        assert abs(cam.location.x-stand["x"])<.0001 and abs(cam.location.y+stand["z"])<.0001
        assert abs(cam.location.z-lens(stand)-stand["floor"])<.0001
        assert abs(cam.rotation_euler.z-stand["yaw"])<.0001
        assert abs(cam.rotation_euler.x-yaw-stand["pitch"])<.0001
    for i, p in enumerate(room["pieces"]):
        part = bpy.data.objects[f"{code}-{i:04d}-{p['finish']}"]
        assert (part.location - Matrix.Translation((p['x'],-p['z'],p['y'])).translation).length < .0001
        for measured,designed in zip(part.scale, (p["w"],p["d"],p["h"])):
            assert abs(measured-designed)<.0001
    print("REOPEN",code,count,"OK")
    # The floor remains editable in the source. Excluding just the supporting
    # slabs from the projection reveals the clear route in the cutaway view.
    for i,p in enumerate(room["pieces"]):
        # Save all objects above, then crop only the orthographic study.
        # Trees and exterior silhouettes must not set the scale of the room.
        if ((code == "158" and p["z"] < -4.6)
                or (code == "219" and (abs(p["x"]) > 4 or p["z"] > 4.5 or p["w"] > 8))
                or (code == "211" and (abs(p["x"]) > 6.65 or p["z"] < -13.5
                    or p["z"] > 8.2 or p["w"] > 13 or p["y"] > 3.39
                    or (p["y"] < 0 and p["h"] < .2)))):
            bpy.data.objects[f"{code}-{i:04d}-{p['finish']}"].hide_render = True
        # The lake and distant tree/building silhouettes are editable in
        # the file but would reduce the deck to a speck on the room sheet.
        if code in {"165", "166", "167"} and (
                p["finish"] == "laneWater" or abs(p["x"]) > 19 or abs(p["z"]) > 18):
            bpy.data.objects[f"{code}-{i:04d}-{p['finish']}"].hide_render = True
        if abs(p["h"]-.11)<1e-5 and any(abs(p["y"]+.055-l["y"])<1e-5 and p["w"]==l["w"] and p["d"]==l["d"] for l in room["levels"]):
            bpy.data.objects[f"{code}-{i:04d}-{p['finish']}"].hide_render = True
    sys.argv = ["blender","--","--collection",code,"--size","480","--yaw","0","--out",str(out / (code+"-views"))]
    views.main()


groups=json.loads((out/"groups.json").read_text())
ids=[item["id"] for group in groups for item in group["members"]]
assert sorted(ids)==sorted(args[1:]) and len(ids)==len(set(ids))
for entry in groups:
    make(entry["master"])
