"""Import the Sculta assembly and budget triangles for each visible component."""

from dataclasses import dataclass
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector


@dataclass
class Part:
    object: bpy.types.Object
    section: tuple[str, ...]
    minimum: Vector
    maximum: Vector
    triangles: int

    @classmethod
    def from_object(cls, obj, section=()):
        obj.data.calc_loop_triangles()
        bounds = tuple(obj.bound_box)
        return cls(
            obj,
            section,
            Vector(min(x[axis] for x in bounds) for axis in range(3)),
            Vector(max(x[axis] for x in bounds) for axis in range(3)),
            len(obj.data.loop_triangles),
        )

    @property
    def center(self):
        return (self.minimum + self.maximum) * .5

    @property
    def name(self):
        return self.object.name.lower()


def mesh_part(section, name, vertices, faces, finish):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    folder = " / ".join(section[1:])
    collection = bpy.data.collections.get(folder)
    if collection is None:
        collection = bpy.data.collections.new(folder)
        bpy.context.scene.collection.children.link(collection)
    collection.objects.link(obj)
    obj["sculta_section"] = "/".join(section)
    obj["roster_material"] = finish
    return Part.from_object(obj, section)


def import_parts(path: Path):
    """Apply each instance transform in Blender XYZ without rescaling the GLB."""
    bpy.ops.import_scene.gltf(filepath=str(path), merge_vertices=True, import_shading="NORMALS")
    scene = bpy.context.scene
    bpy.context.view_layer.update()
    objects = tuple(scene.objects)
    parts = []
    collections = {}
    for obj in sorted(objects, key=lambda item: item.name):
        if obj.type != "MESH":
            continue
        lineage = []
        parent = obj.parent
        while parent is not None:
            lineage.append(parent.name)
            parent = parent.parent
        section = tuple(reversed(lineage))
        if "Sword" in section:
            bpy.data.objects.remove(obj, do_unlink=True)
            continue

        world = obj.matrix_world.copy()
        obj.parent = None
        if obj.data.users > 1:
            obj.data = obj.data.copy()
        obj.data.transform(world)
        obj.matrix_world = Matrix.Identity(4)
        obj.data.update()
        part = Part.from_object(obj, section)
        if not part.triangles:
            raise ValueError(f"{path.name} contains an empty part {obj.name}")
        parts.append(part)

        # Keep the design sections in the editable file without adding GLB nodes.
        folder = " / ".join(section[1:]) if len(section) > 1 else "Details"
        if folder not in collections:
            collections[folder] = bpy.data.collections.new(folder)
            scene.collection.children.link(collections[folder])
        collections[folder].objects.link(obj)
        for col in tuple(obj.users_collection):
            if col != collections[folder]:
                col.objects.unlink(obj)
        obj["sculta_section"] = "/".join(section)

    for obj in tuple(scene.objects):
        if obj.type == "EMPTY":
            bpy.data.objects.remove(obj, do_unlink=True)
    bpy.context.view_layer.update()
    return parts


def triangle_profile(part):
    """Return a protected floor and allocation weight for a named component."""
    name = part.name
    sections = {section.lower() for section in part.section}
    size = max(part.maximum - part.minimum)
    if name.startswith(("pilot_turbine_", "pilot_fastening_")):
        return min(345, part.triangles), 1.65
    if name == "zhiqing_neck":
        return 1350, 2.3
    if name == "pilot_neck_lining":
        return part.triangles, 1.6
    if name == "pilot_rolled_leather_collar":
        return 650, 1.6
    if name in {"mouth_gap", "smile_teeth"}:
        return min(part.triangles, 236), 1.35
    if "_hair_wisp_" in name:
        return min(part.triangles, 159), 1.7
    if name == "facial_planes":
        return 4600, 4
    if name.endswith("_skin") and ("hands" in sections or "hand" in name or "glove" in name):
        return 2000, 2
    if name == "pilot_flight_suit":
        return 4200, 3
    if "face" in sections or "eyes" in sections:
        return 60, 1.65
    if "head" in sections or "hair" in name:
        return 32, 1.45
    if size > .15 and part.triangles > 1100:
        return 115, 1.1
    return 22, .65


def allocate_triangles(parts, budget):
    """Reserve facial and joint detail before distributing the outfit budget."""
    floors = []
    ranks = []
    for part in parts:
        floor, priority = triangle_profile(part)
        floors.append(min(floor, part.triangles))
        ranks.append(priority * part.triangles ** .55)
    if sum(floors) > budget:
        raise ValueError(f"Triangle limit {budget} is below the protected detail floor of {sum(floors)}")
    remaining = budget - sum(floors)
    targets = floors.copy()
    active = {i for i, part in enumerate(parts) if part.triangles > targets[i]}
    while remaining and active:
        weight = sum(ranks[i] for i in sorted(active))
        level = remaining / weight
        grants = {
            i: min(parts[i].triangles - targets[i], int(level * ranks[i]))
            for i in sorted(active)
        }
        if not any(grants.values()):
            for i in sorted(active, key=lambda index: (-ranks[index], index))[:remaining]:
                targets[i] += 1
            break
        for i, grant in grants.items():
            targets[i] += grant
            if targets[i] == parts[i].triangles:
                active.remove(i)
        remaining -= sum(grants.values())
    return targets


def optimize_parts(parts, budget):
    targets = allocate_triangles(parts, budget)
    bpy.ops.object.select_all(action="DESELECT")
    for part, target in zip(parts, targets):
        if part.triangles <= target:
            continue
        obj = part.object
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        modifier = obj.modifiers.new("Silhouette-preserving reduction", "DECIMATE")
        modifier.ratio = target / part.triangles
        modifier.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=modifier.name)
        obj.select_set(False)

        # Tiny mounting tabs and open vents may resist the last few collapses.
        # Count actual export triangles, rather than trusting the ratio.
        obj.data.calc_loop_triangles()
        if not obj.data.loop_triangles:
            raise ValueError(f"Triangle reduction erased {obj.name}")
    return sum(len(part.object.data.loop_triangles) for part in parts)
