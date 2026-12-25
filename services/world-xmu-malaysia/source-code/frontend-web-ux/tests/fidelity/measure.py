"""Check poses, compute model MAE & locked map scores, and make private photo pairs.

Run on a fresh output folder. A photo difference is a diagnostic, not a pass.
No registration adjustment, crops or exposure corrections are applied.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageChops

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
DATA = ROOT / "test/dataset"
sys.path.insert(0, str(HERE.parent))
from score import difference
from reference import CELLS, SIZE


def read(path):
    return json.loads(path.read_text())


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def check(condition, label):
    if not condition:
        raise ValueError(label)


def matrix(info, pose):
    size = pose['分辨率']
    check(info['dimensions'] == size == [960, 540], 'Resolution')
    check(info['clipping'] == pose['裁面'] and info['ratio'] == 1, 'Frustum')
    check(info['groundReady'] and info['minAlpha'] == 255, 'Not ready')
    np.testing.assert_allclose(info['fov'], pose['垂直视野度'], atol=1e-4)
    eye = np.asarray(pose['位置'])
    view = np.array(info['viewMatrix']).reshape(4, 4).T
    projection = np.array(info['projection']).reshape(4, 4).T
    np.testing.assert_allclose(np.linalg.inv(view)[:3, 3], eye, atol=1e-5)
    np.testing.assert_allclose(projection[0, 0], 1 / np.tan(np.deg2rad(pose['水平视野度']) / 2), atol=2e-6)
    # Reproject the registered target. This tests the game camera, not the
    # still-unknown surveyed location of its real-world counterpart.
    point = projection @ view @ np.r_[pose['目标'], 1]
    check(point[3] > 0, 'Target is behind camera')
    error = np.linalg.norm(point[:2] / point[3] * np.asarray(size) / 2)
    check(error < .02, f'Pose offset {error:.3f}px')
    return float(error)


def perspective(panorama, pose):
    """Reverse project the exact FOV from pixel centres, bilinear, wrap longitude."""
    w, h = pose['分辨率']
    azimuth, depression = np.deg2rad(pose['全景方向'])
    scale = np.tan(np.deg2rad(pose['水平视野度']) / 2) * 2 / w
    x = (np.arange(w) + .5 - w / 2) * scale
    y = (np.arange(h)[:, None] + .5 - h / 2) * scale
    z = np.cos(depression) - np.sin(depression) * y
    down = np.sin(depression) + np.cos(depression) * y
    pixels = np.asarray(panorama)
    cols, rows = panorama.size
    u = ((np.arctan2(x, z) + azimuth) / (2 * np.pi) + .5) * cols - .5
    v = np.clip((np.arctan2(down, np.hypot(x, z)) / np.pi + .5) * rows - .5, 0, rows-1)
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    a, b = (u-i)[:, :, None], (v-j)[:, :, None]
    def row(k):
        return pixels[k, i % cols] * (1-a) + pixels[k, (i+1) % cols] * a
    return Image.fromarray(np.rint(row(j) * (1-b) + row(np.minimum(j+1, rows-1)) * b).astype('uint8'))


def grid_cells(path):
    results = read(path / 'results.json')
    check(results['campus'] == 377510 and results['threshold'] == .9, 'Grid identity')
    grid = {c['cell']: c for c in results['cells']}
    check(len(results['cells']) == len(grid) == len(CELLS), 'Incomplete grid')
    truth, rendered = [np.asarray(Image.open(path / name).convert('RGB'))
                       for name in ('reference.png', 'render.png')]
    check(truth.shape == rendered.shape == (3072, 4864, 3), 'Grid shape')
    for x, y in CELLS:
        c = grid[f'{x}-{y}']
        i, j = x * SIZE - 1024, y * SIZE - 2048
        crop = np.s_[j:j+SIZE, i:i+SIZE]
        scores = difference(truth[crop], rendered[crop])
        check(c['u'] == i and c['v'] == j, 'Wrong grid offset')
        np.testing.assert_allclose(c['score'], sum(scores)/len(scores), atol=2e-7)
    return grid


def compare(run, destination):
    check(not destination.resolve().is_relative_to(ROOT), 'Use a private directory')
    index = read(DATA / '索引.json')
    directory = run / 'registered'
    capture = read(directory / 'frames.json')
    check(not capture['errors'], 'Capture errors')
    frames = {f['key']: f['sha256'] for f in capture['frames']}
    check(len(frames) == len(capture['frames']), 'Duplicate pose')
    grid = grid_cells(run / 'grid')
    destination.mkdir()
    observations, measurements = [], []
    Image.new('L', (960, 540), 255).save(destination / 'whole.png')
    for p in index['地点']:
        loc = DATA / p['目录']
        refs = {x['编号']: x for x in read(loc / '01-真实资料/资料来源.json')}
        for folder in p['机位']:
            d = loc / '02-标准视图' / folder
            pose = read(d / '相机参数.json')
            tests = read(d / '验收标准.json')
            if folder in p.get('实景补证', []):
                # One locally registered image may support several assertions.
                # room-measure and verify-supplement check those together.
                check(pose['坐标系'] != p['坐标版本'] and tests and
                      all(s['判法'] == '关联复核' and s['来源'] == pose['来源']
                          for s in tests), f'Invalid supplemental view {d}')
                continue
            spec, = tests
            code = p['编号']
            key = code + '-' + pose['来源']
            item = {'地点': code, '编号': spec['编号']}
            if spec['判法'] == '固定格':
                value = grid[spec['网格']]['score']
                observations.append({**item, '实测': value, '状态': '通过' if value >= spec['下限'] else '失败',
                                     '证据': 'grid/results.json#' + spec['网格'], '说明': '四尺度逐格复算，仅衡量沙盘空间。'})
                continue
            if pose['坐标系'] != p['坐标版本']:
                continue
            info = read(directory / (key + '.json'))
            path = directory / (key + '.png')
            check(frames.pop(key) == digest(path), 'Stale image ' + key)
            error = matrix(info, pose)
            source = refs[pose['来源']]
            reference = ROOT / source['路径']
            check(digest(reference) == source['版本'], 'Stale reference ' + key)
            actual = Image.open(path).convert('RGB')
            check(actual.size == (960, 540), key)
            expected = Image.open(reference).convert('RGB')
            model = spec['判法'] == '模型图'
            if not model:
                check(spec['判法'] == '同向图像', 'Unrecognized test')
                expected = perspective(expected, pose)
                expected.save(destination / (key + '-photo.png'))
            check(actual.size == expected.size, key)
            def reduced(frame):
                return frame.resize((240, 135), Image.Resampling.LANCZOS)
            delta = ImageChops.difference(reduced(actual), reduced(expected))
            value = float(np.asarray(delta).mean())
            delta.save(destination / (key + '-diff.png'))
            measurements.append({'key': key, 'model': model, 'centreErrorPx': error, 'MAE': value})
            if model:
                observations.append({**item, '实测': value, '状态': '通过' if value <= spec['上限'] else '失败',
                                     '证据': 'registered/' + key + '.png', '说明': '全图缩放至 240×135 后比较 sRGB 通道，仅用于模型回归。'})
    check(not frames, f'Unexpected frames {list(frames)[:5]}')
    for name, data in [('measurements', measurements), ('numeric', observations)]:
        (destination / (name + '.json')).write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    print('Frames', len(measurements), 'Max centre reprojection px', max(m['centreErrorPx'] for m in measurements))
    print('Numeric observations', len(observations), 'Passed', sum(o['状态'] == '通过' for o in observations))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('run', type=Path)
    parser.add_argument('destination', type=Path)
    args = parser.parse_args()
    compare(args.run, args.destination)
