"""Cross-check the original v11 GLB exports against the Blender extraction.

Run with the private RAW directory and the upstream build/v11.0.0 directory.
These exports share a source with Minhang.blend. They are model evidence only.
"""

from collections import Counter
import hashlib
import json
from pathlib import Path
import struct
import sys
from zipfile import ZipFile

import numpy as np


service = Path(__file__).resolve().parents[4]
raw, originals = map(Path, sys.argv[1:])
mesh = json.loads((raw / "meshes.json").read_bytes())
places = json.loads((service / "data/places.json").read_bytes())
checksums = {
    name: digest
    for digest, name in (
        row.split()
        for row in (service / "not-code/resources/SHA256SUMS.txt").read_text().splitlines()
    )
}


def archive(name):
    path = originals / name
    with path.open("rb") as stream:
        assert hashlib.file_digest(stream, "sha256").hexdigest() == checksums[name]
    return ZipFile(path)


def parse(data):
    magic, version, size, length, kind = struct.unpack_from("<4s3I4s", data)
    assert (magic, version, size, kind) == (b"glTF", 2, len(data), b"JSON")
    doc = json.loads(data[20 : 20 + length])
    assert len(doc["buffers"]) == 1 and "uri" not in doc["buffers"][0]
    assert data[24 + length : 28 + length] == b"BIN\0"
    return doc, memoryview(data)[28 + length :]


def geometry(doc, buffer, model):
    vertices = []
    for part in model["primitives"]:
        assert part.get("mode", 4) == 4 and "indices" not in part
        item = doc["accessors"][part["attributes"]["POSITION"]]
        view = doc["bufferViews"][item["bufferView"]]
        assert item["type"] == "VEC3" and item["componentType"] == 5126
        vertices.append(
            np.ndarray(
                (item["count"], 3),
                dtype="<f4",
                buffer=buffer,
                offset=view.get("byteOffset", 0) + item.get("byteOffset", 0),
                strides=(view.get("byteStride", 12), 4),
            )
        )
    points = np.concatenate(vertices)[:, [0, 2, 1]]
    points[:, 1] *= -1  # east, up, south → east, north, up
    assert np.isfinite(points).all()
    bounds = np.stack((points.min(0), points.max(0))).astype("f8")
    return points.reshape(-1, 3, 3), bounds


def box_error(keys, actual):
    boxes = np.array([mesh[k]["box"] for k in keys])
    expected = np.stack((boxes[:, 0].min(0), boxes[:, 1].max(0)))
    error = np.max(np.abs(actual - expected))
    assert error < 0.0001, (keys, error)
    return error


def verify_skipped(key, exported):
    with np.load(raw / mesh[key]["file"], allow_pickle=False) as data:
        points = data["vertices"][data["faces"]].astype("f8")
    cross = np.cross(points[:, 1] - points[:, 0], points[:, 2] - points[:, 0])
    magnitude = np.linalg.norm(cross, axis=1)
    assert (magnitude < 1e-8).sum() == 2
    # GLB groups the primitives by material. Compare complete triangles
    # independent of winding and face order, preserving duplicate counts.
    def canonical(faces):
        return np.asarray(sorted(tuple(sorted(map(tuple, face))) for face in faces.tolist()))

    error = np.max(np.abs(canonical(points[magnitude >= 1e-8]) - canonical(exported)))
    assert error < 0.00001, (key, error)
    print(key, "two tiny triangles in Blender, areas (m²)", magnitude[magnitude < 1e-8] / 2)


with archive("SJTU-Landmarks.zip") as package:
    info = json.loads(package.read("landmarks/index.json"))
    items = info["objects"]
    assert len(items) == 368
    assert {p[1] for p in places[:368]} == {obj["id"] for obj in items}
    offsets = []
    for obj in items:
        binary = package.read("landmarks/" + obj["file"])
        assert hashlib.sha256(binary).hexdigest() == obj["sha256"]
        gltf, buf = parse(binary)
        assert len(gltf["nodes"]) == len(gltf["meshes"]) == 1
        node = gltf["meshes"][0]
        assert node["name"] == obj["id"]
        faces, limits = geometry(gltf, buf, node)
        east, up, south = obj["translation"]
        assert [east, -south, up] == obj["blenderXYZ"]
        offsets.append(box_error(obj["parts"], limits + obj["blenderXYZ"]))
        expected = sum(mesh[k]["faces"] for k in obj["parts"])
        assert obj["triangles"] == expected
        if obj["id"] == "w157184431":
            verify_skipped(obj["id"], faces.astype("f8") + obj["blenderXYZ"])
            expected -= 2
        assert len(faces) == expected
    print(len(items), "landmarks, max bounds difference (m)", max(offsets))

with archive("SJTU-Campus-GLB.zip") as package:
    files = [f for f in package.namelist() if f.startswith("glb/") and f.endswith(".glb")]
    assert len(files) == 23
    counts = Counter()
    offsets = []
    for file in files:
        gltf, buf = parse(package.read(file))
        models = gltf["meshes"]
        counts.update(models[n["mesh"]]["name"] for n in gltf["nodes"] if "mesh" in n)
        for model in models:
            key = model["name"]
            faces, limits = geometry(gltf, buf, model)
            if key == "terrain":
                # The GLBs use one 500 m ground plane per tile. The blend
                # uses a single plane under the whole campus.
                assert len(faces) == 2 and np.all(limits[1] - limits[0] == (500, 500, 0))
                assert np.allclose(limits[:, 2], mesh["Ground"]["box"][0][2], atol=1e-6)
                continue
            offsets.append(box_error([key], limits))
            expected = mesh[key]["faces"]
            if key == "third-waterfront":
                verify_skipped(key, faces)
                expected -= 2
            assert len(faces) == expected
    assert counts.pop("terrain") == len(files)
    assert counts == {
        key: max(1, len(meta["instances"])) for key, meta in mesh.items() if key != "Ground"
    }
    print(len(files), "tiles,", len(counts), "non-ground meshes, max bounds difference (m)", max(offsets))
