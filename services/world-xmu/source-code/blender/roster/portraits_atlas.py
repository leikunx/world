"""Pack the 12 transparent portrait PNGs into the wardrobe WebP texture.

python portraits_atlas.py --portraits /path/to/art/portraits
"""

import argparse
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image

from portraits_roster import ATLAS, character_ids

COLUMNS, ROWS = 4, 3
TILE = 144
MAX_BYTES = 80_000


def cell(png, expected_digest):
    data = png.read_bytes()
    if sha256(data).hexdigest() != expected_digest:
        raise ValueError(f'Portrait does not match the render manifest: {png}')
    with Image.open(BytesIO(data)) as source:
        if source.size != (640, 800) or source.mode != 'RGBA':
            raise ValueError(f'Expected a transparent 640 by 800 portrait: {png}')
        bounds = source.getchannel('A').point(lambda x: 255 if x > 32 else 0).getbbox()
        if not bounds or bounds[1] < 12:
            raise ValueError(f'Empty portrait or crown against frame: {png}')
        square = source.crop((42, 12, 598, 568))
        return square.resize((TILE, TILE), Image.Resampling.LANCZOS)


def encode(sheet):
    for quality in (95, 92, 89, 85, 80, 75):
        data = BytesIO()
        sheet.save(data, format='WEBP', quality=quality, method=6, alpha_quality=100)
        if data.tell() < MAX_BYTES:
            return data.getvalue(), quality
    raise ValueError('Portrait atlas exceeds 80,000 bytes')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--portraits', type=Path, required=True)
    parser.add_argument('--out', type=Path, default=ATLAS)
    args = parser.parse_args()
    order = character_ids()
    report = json.loads((args.portraits / 'sources.json').read_text(encoding='utf-8'))
    if report.get('order') != order or set(report['models']) != set(order):
        raise ValueError('Portrait manifest does not contain the current roster')
    sheet = Image.new('RGBA', (TILE * COLUMNS, TILE * ROWS))
    for i, name in enumerate(order):
        tile = cell(args.portraits / f'{name}.png', report['models'][name].get('pngSha256'))
        sheet.paste(tile, (TILE * (i % COLUMNS), TILE * (i // COLUMNS)))
    data, quality = encode(sheet)
    output = args.out.resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix='.portrait-atlas-', dir=output.parent) as tmp:
        staged = Path(tmp) / output.name
        staged.write_bytes(data)
        staged.replace(output)
    print(f'{output} · {sheet.width}×{sheet.height}, {len(data):,} bytes, WebP quality {quality}')


if __name__ == '__main__':
    main()
