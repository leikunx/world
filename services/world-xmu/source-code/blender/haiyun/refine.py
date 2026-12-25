"""Detail the surveyed white file and emit the runtime and complete models."""

import hashlib
import json

import bpy
import numpy as np
from gables import firewall
from inscriptions import outline
from massing import Mesh, linear
from mathutils import Matrix, Vector


def validate(collection, layers):
    if set(collection.objects.keys()) != set(layers):
        raise ValueError("White collection has different parts")
    for label, layer in layers.items():
        obj = collection.objects[label]
        coords = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
        obj.data.vertices.foreach_get("co", coords)
        if (
            obj.matrix_world != Matrix.Identity(4)
            or len(obj.data.polygons) != len(layer.faces)
            or not np.allclose(
                coords.reshape(-1, 3), layer.points, atol=1e-5, rtol=1e-6
            )
        ):
            raise ValueError(f"White mesh changed: {label}")


def metalwork(collection, data, mats):
    # One datablock per prototype, even when there are hundreds of balcony
    # rails. Retain each handrail's local origin for manual adjustment.
    from build import template

    cache = {}
    for group, index, _, paint, matrix in data["parts"]:
        source = data["shapes"][index]
        if source["kind"] != "BufferGeometry":
            continue
        key = (index, paint)
        if key not in cache:
            vertices, faces = template(source)
            item = Mesh()
            item.points = vertices.tolist()
            item.faces = faces.tolist()
            item.colors = [paint] * len(item.points)
            item.count = 1
            obj = item.build(collection, group + " · Metal " + str(index), mats, False)
            cache[key] = obj
        else:
            obj = cache[key].copy()
            collection.objects.link(obj)
            obj.name = group + " · Metal " + str(index)
        obj.matrix_world = Matrix(np.array(matrix).reshape(4, 4).T)


def finish(collection, data, mats, folder):
    if data["key"] == "portal":
        proxy = collection.objects["Signboard datum"]
        bpy.data.objects.remove(proxy, do_unlink=True)
        obj = outline("HaiyunHall", 11.86, 2.07, 0.058)
        collection.objects.link(obj)
        bpy.context.scene.collection.objects.unlink(obj)
        obj.location = (0, -0.123, 21.68)
        color = "ae7042"
        paint = mats[color] = bpy.data.materials.new("Plenum lettering")
        paint.diffuse_color = linear(color)
        paint.metallic = 0.63
        paint.roughness = 0.35
        obj.data.materials.append(paint)
        attr = obj.data.color_attributes.new(
            name="Pigment", type="BYTE_COLOR", domain="POINT"
        )
        attr.data.foreach_set("color", list(linear(color)) * len(obj.data.vertices))
        obj.data.color_attributes.active_color = attr
    elif data["key"] == "gable":
        obj = firewall(16).build(collection, "Gable58", mats, False)
        obj.location = (29, 0, 19.32)
        west = obj.copy()
        collection.objects.link(west)
        west.name = "Gable58 West"
        west.location = (-29, 0, 19.32)
        west.rotation_euler.z = np.pi
    else:
        metalwork(collection, data, mats)
    for code, mat in mats.items():
        if code in (
            "28594d",
            "133931",
            "385769",
            "53686b",
            "404647",
            "1f252c",
            "2f4852",
        ):
            mat.roughness = 0.19
            mat.metallic = 0.17
        elif code in ("67655c", "2a313a", "414b56", "777875", "888e90", "535e5f"):
            mat.roughness = 0.44
            mat.metallic = 0.46
    bpy.context.view_layer.update()


def write_glb(objects, path):
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.update()
    for obj in objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        use_selection=True,
        export_format="GLB",
        export_materials="NONE",
        export_vertex_color="ACTIVE",
        export_normals=True,
        export_animations=False,
        export_extras=False,
        export_cameras=False,
        export_lights=False,
        export_texcoords=False,
        export_yup=True,
    )
    vertices = np.array(
        [list(o.matrix_world @ Vector(pt)) for o in objects for pt in o.bound_box]
    )
    return {
        "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "bytes": path.stat().st_size,
        "objects": len(objects),
        "names": sorted(o.name for o in objects),
        "bounds": [vertices.min(axis=0).tolist(), vertices.max(axis=0).tolist()],
        "triangles": sum(len(o.data.loop_triangles) for o in objects),
    }


def export(collection, folder, key):
    meta = {
        key + "-complete": write_glb(
            list(collection.objects), folder / (key + "-complete.glb")
        )
    }
    if key == "gable":
        # Ship only the mirrored end prototypes. The six roofs, toned
        # facades and arches already share the measured game schedule.
        source = collection.objects["Gable58"]
        source.name = "Original"
        source.data.name = "Original"
        models = [
            firewall(depth, compact=True).build(collection, label, {}, False)
            for depth, label in [(16, "Gable58"), (15, "Gable55")]
        ]
        meta["haiyun-gables"] = write_glb(models, folder / "haiyun-gables.glb")
        for model in models:
            bpy.data.objects.remove(model, do_unlink=True)
        source.name = "Gable58"
        source.data.name = "Gable58"
        if meta["haiyun-gables"]["bytes"] >= 100000:
            raise ValueError(meta["haiyun-gables"]["bytes"])
    for name, item in meta.items():
        print("Exported", name, item["bytes"], item["objects"], item["triangles"])
    (folder / "exports.json").write_text(
        json.dumps(meta, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
