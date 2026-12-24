import bpy,sys,pathlib
folder=pathlib.Path(sys.argv[-1]).resolve()
for venue in ("library","arena"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(folder/(venue+"-rooms.glb")))
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    meshes=[obj for obj in scene.objects if obj.type=="MESH"]
    assert len(meshes)>10
    for obj in meshes:
        obj.select_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=str(pathlib.Path("models").resolve()/(venue+"-rooms.blend")))
    for obj in meshes:
        obj.data.materials.clear()
    bpy.ops.wm.save_as_mainfile(filepath=str(pathlib.Path("models").resolve()/(venue+"-rooms-white.blend")))
