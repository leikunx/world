"""Offline integrity check for generated UJS reference imagery. Requires Pillow."""
from pathlib import Path
import json, hashlib
from PIL import Image
from concurrent.futures import ThreadPoolExecutor

service = Path(__file__).resolve().parents[3]
base = service / "test/dataset"
def read(path):
    return json.loads(path.read_bytes())

def check(record):
    file = service / record["路径"]
    data = file.read_bytes()
    # Two original text digests predate Git's LF normalization. Reconstruct the
    # exact recorded CRLF bytes only for the registered text sources.
    if record["路径"] in ("not-code/resources/打开说明.txt", "not-code/resources/快速预览.html"):
        if b"\r" not in data and record["字节"] != len(data):
            data = data.replace(b"\n", b"\r\n")
    assert hashlib.sha256(data).hexdigest() == record["摘要"], file
    if file.is_relative_to(base):
        with Image.open(file) as image:
            image.load()
            assert image.size == (1920,1080) and image.format == "WEBP", file
            assert max(b-a for a,b in image.getextrema()) > 18, file
    return file.stat().st_size

idx = read(base / "索引.json")
images = []
count = 0
for place in idx["地点"]:
    folder = base / place["目录"]
    views = list((folder/"02-标准视图").iterdir())
    assert len(views) == place["视角"] >= 5
    ids = set()
    for view in views:
        count += 1
        refs = read(view/"特征描述.json")["参考图"]
        images.extend(refs)
        for assertion in read(view/"验收标准.json"):
            assert assertion["编号"] not in ids
            ids.add(assertion["编号"])
    assert len(ids) == len(views)
assert len(set(i["路径"] for i in images)) == len(images)
with ThreadPoolExecutor(max_workers=4) as workers:
    size = sum(workers.map(check,images))
    list(workers.map(check,idx["资料清单"]))
print(len(idx["地点"]), count, len(images), size, "bytes", len(idx["资料清单"]), "sources")
