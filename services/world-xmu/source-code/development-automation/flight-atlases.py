"""Regenerate the two flight textures locally with Pillow 13 and WebP support."""

from io import BytesIO
from pathlib import Path

from PIL import Image


ASSETS = Path(__file__).resolve().parents[1] / "frontend-web-ux/public/assets/materials"


def flight_atlas(name):
    # Start two mip levels down. Filter the packed channels independently of
    # colour space and keep the Lanczos footprint inside each material cell.
    with Image.open(ASSETS / f"{name}-v1.webp") as source:
        if source.size != (3072, 1536) or source.mode != "RGB":
            raise ValueError(f"Check the atlas layout of {name}")
        output = Image.new("RGB", (768, 384))
        for y in range(2):
            for x in range(4):
                tile = source.crop((x * 768, y * 768, (x + 1) * 768, (y + 1) * 768))
                mip = tile.resize((192, 192), Image.Resampling.LANCZOS)
                output.paste(mip, (x * 192, y * 192))
        encoded = BytesIO()
        output.save(encoded, "WEBP", quality=86, method=6)
        return encoded.getvalue()


if __name__ == "__main__":
    maps = {name: flight_atlas(name) for name in ("surfaces", "relief")}
    sizes = [len(data) for data in maps.values()]
    if max(sizes) > 98_000 or sum(sizes) > 150_000:
        raise ValueError(f"Flight texture budget exceeded with {sizes}")
    for name, data in maps.items():
        path = ASSETS / f"{name}-v1-flight.webp"
        path.write_bytes(data)
        print(path.name, len(data))
