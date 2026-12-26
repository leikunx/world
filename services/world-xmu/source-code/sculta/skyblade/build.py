"""Author the Siming roster white models and evaluate the resulting native Sculta scenes.

From services/world-xmu run python3 -B source-code/sculta/skyblade/build.py.
The output stays in models/, separate from runtime characters and builds.
"""

import argparse
import collections
import json
import importlib
from pathlib import Path
import subprocess
import tempfile

from forms import MODEL_DIR, SERVICE, Sculpture
from hair import hair
from lingchuan import dress as swordsman
from pilot import pilot
from portrait import Portrait
from sword import sword
from tingxue import dress as swordswoman

STUDIES = {'lingchuan': swordsman, 'tingxue': swordswoman, 'lanyu': pilot}
COSTUMES = {
    'qingxian': 'jet', 'linling': 'mech',
    'yanfei': 'fox', 'qitang': 'fox',
    'chenzhou': 'night', 'yelan': 'night',
    'linyu': 'sea', 'zhiqing': 'sea',
}
WOMEN = {'tingxue', 'qingxian', 'linling', 'qitang', 'yelan', 'zhiqing'}
ROSTER = [*STUDIES, *COSTUMES]
SCULTA = SERVICE / 'node_modules' / '.bin' / 'sculta'


def character(name):
    s = Sculpture(name in WOMEN, pilot=name == 'lanyu')
    if name in COSTUMES:
        s.name = name
        s.lines[0] = '# WORLD / XMU    Sea wind studies    ' + name.title()
    Portrait(s).model()
    if name in STUDIES:
        hair(s)
        STUDIES[name](s)
    else:
        importlib.import_module(COSTUMES[name]).dress(s)
    if name in ('lingchuan', 'tingxue'):
        sword(s)
    return s


def run(scene, action, *extra):
    result = subprocess.run(
        [SCULTA, action, '--scene', '--strict', '--json', *extra, scene.name],
        cwd=scene.parent, capture_output=True, text=True,
    )
    if not result.stdout.strip():
        raise RuntimeError(f'{action} failed: {result.stderr}')
    report = json.loads(result.stdout)
    # A lint with warnings returns nonzero. Keep its findings for inspection.
    if result.returncode and not (action == 'lint' and report.get('findings')):
        raise RuntimeError(f'{action} failed: {result.stderr} {result.stdout[:1500]}')
    return report


def evaluate(name, staging, inspect=False, reports=None):
    model = character(name)
    scene = staging / (name + '.sculta')
    glb = scene.with_suffix('.glb')
    model.write(scene)
    report = run(scene, 'eval', '--out', glb.name)
    if not report['ok'] or report['boolean_approximate']:
        raise ValueError('Unexpected modelling error in ' + name)
    if reports:
        (reports / f'{name}.json').write_text(json.dumps(report))
    parts = report['parts']
    # Sculta excludes underscore-prefixed operands after a boolean operation.
    expected = {part for part in model.names if not part.startswith('_')}
    if set(parts) != expected:
        raise ValueError(f'Unexpected part list in {name}: {expected ^ set(parts)}')
    for part, item in parts.items():
        if not (item['watertight'] and item['consistent_winding'] and
                item['components'] == 1 and item['signed_volume'] > 0 and
                item['non_manifold_edges'] == item['non_manifold_verts'] ==
                item['degenerate_faces'] == item['boundary_edges'] == item['nan_verts'] == 0):
            raise ValueError(f'Invalid solid {name}/{part}')
    total = sum(mesh['tris'] for mesh in parts.values())
    print(f'{name}: {len(parts)} solids, {total:,} triangles, {glb.stat().st_size:,} bytes', flush=True)
    if inspect:
        lint = run(scene, 'lint')
        if reports:
            (reports / f'{name}.lint.json').write_text(json.dumps(lint))
        counts = collections.Counter(f['code'] for f in lint['findings'])
        print(f'  lint: {dict(counts)}', flush=True)
        for finding in lint['findings']:
            if finding['code'] == 'SELF_INTERSECTION' or finding['severity'] == 'error':
                raise ValueError(f'{name}: {finding}')
        # Individually valid solids can nevertheless float outside a model.
        # Require a connected assembly, including metalwork, fingers and inlays.
        connected = {'facial_planes'}
        edges = [(row['a'], row['b']) for row in lint['contacts']
                 if row['kind'] in ('FlushContact', 'Intersecting')]
        while True:
            before = len(connected)
            for a, b in edges:
                if a in connected or b in connected:
                    connected.update((a, b))
            if len(connected) == before:
                break
        if set(parts) - connected:
            raise ValueError(f'Detached solids in {name}: {sorted(set(parts) - connected)}')
        if name in ('lingchuan', 'tingxue'):
            seats = [item for item in lint['contacts'] if item['kind'] == 'FlushContact'
                     and 'blade' in {item['a'], item['b']} and 'sole' in item['a'] + item['b']]
            if len(seats) != 2:
                raise ValueError(f'Expected both boots to rest on the sword in {name}')
    return scene, glb


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('characters', nargs='*', help='Character IDs. Omit for all.')
    parser.add_argument('--out', type=Path, default=MODEL_DIR)
    parser.add_argument('--check', action='store_true', help='Verify the checked-in models without rewriting.')
    parser.add_argument('--lint', action='store_true', help='Inspect intersections and both boot contacts.')
    parser.add_argument('--reports', type=Path, help='Optional folder for verbose local JSON.')
    opts = parser.parse_args()
    names = opts.characters or list(ROSTER)
    if not set(names).issubset(ROSTER) or len(names) != len(set(names)):
        parser.error('Use each character name at most once. Available: ' + ', '.join(ROSTER))
    if opts.reports:
        opts.reports.mkdir(parents=True, exist_ok=True)
    if not opts.check:
        opts.out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='skyblade-',dir=opts.out.parent) as work:
        staged = []
        for name in names:
            staged.extend(evaluate(name, Path(work), opts.lint, opts.reports))
        for file in staged:
            target = opts.out / file.name
            if opts.check:
                if not target.exists() or target.read_bytes() != file.read_bytes():
                    raise ValueError(f'{target.name} is out of date')
            else:
                file.replace(target)


if __name__ == '__main__':
    main()
