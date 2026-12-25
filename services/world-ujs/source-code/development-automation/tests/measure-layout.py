"""Measure relative orientation in decoded game geometry, without applying a fitted map transform."""
from pathlib import Path
import argparse
import json
import math

import numpy as np

DATA = Path(__file__).resolve().parents[3] / 'test/dataset'


def read(path):
    return json.loads(path.read_bytes())


def bearing(x, y):
    if not (x or y):
        raise ValueError('No measurable direction')
    return math.degrees(math.atan2(x, y))


def measure(row, centers, tracks):
    pid = row['地点']
    check = row['阈值']
    if pid not in centers or row.get('对照', pid) not in centers:
        return dict(row, 状态='未验证', 理由='分片无地点')
    if '方向' in row:
        dx, dy = centers[pid] - centers[row['对照']]
        signs = {'东': dx > 0, '西': dx < 0, '南': dy < 0, '北': dy > 0}
        passed = all(signs[s] for s in row['方向'])
        actual = f'ΔX={dx:.3f} ΔY={dy:.3f}'
    elif '方位角' in row:
        angle = bearing(*(centers[pid] - centers[row['对照']])) % 360
        diff = abs((angle - row['方位角'] + 180) % 360 - 180)
        passed = diff <= check
        actual = f'{angle:.3f}°，最小夹角 {diff:.3f}°'
    else:
        # Boundary points can be highly non-uniform. Fit an oriented bounding
        # rectangle and inspect its long axis, independent of vertex density.
        from scipy.spatial import ConvexHull
        points = tracks[pid]
        hull = points[ConvexHull(points).vertices]
        sides = np.roll(hull, 1, axis=0) - hull
        xy = sides / np.linalg.norm(sides, axis=1)[:, None]
        uv = np.stack((xy, xy[:, ::-1] * [-1, 1]), axis=1)
        spans = np.ptp(uv @ hull.T, axis=2)
        i = np.argmin(spans.prod(axis=1))
        dx, dy = uv[i, spans[i].argmax()]
        angle = (bearing(dx, dy) + 90) % 180 - 90
        passed = check[0] <= angle <= check[1]
        actual = f'{angle:.3f}°'
    return dict(row, 实测=actual, 状态='通过' if passed else '失败')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('decoded', type=Path)
    folder = parser.parse_args().decoded
    vertices = np.memmap(folder/'campus.bin', dtype='<f4', mode='r').reshape(-1, 4)
    if len(vertices) != read(folder/'decoded.json')['triangles'] * 3:
        raise ValueError('Decoded vertex count changed')
    centers, tracks = {}, {}
    for p in read(folder/'plan.json'):
        pid = f"{p['id']:03d}"
        parts = []
        for obj in p['objects']:
            start = obj['start']
            part = vertices[start:start+obj['count'], :2].astype('f8')
            parts.append(part)
            if '跑道、草坪' in obj['name']:
                tracks[pid] = part
        xy = np.concatenate(parts)
        centers[pid] = (xy.max(axis=0) + xy.min(axis=0)) / 2
    results = [measure(row, centers, tracks) for row in read(DATA/'方位断言.json')]
    (folder/'spatial.json').write_text(json.dumps(results, indent=2, ensure_ascii=False)+'\n', encoding='utf8', newline='\n')
    print(len(results), 'tests')
    for result in results:
        if result['状态'] != '通过':
            print(result['编号'], result.get('实测'), result['预期'], result['阈值'])


if __name__ == '__main__':
    main()
