"""Check the actual camera in each independent room frame. The estimated
registration is not an independent survey or a real-world accuracy metric.
Generate local full-frame photo pairs for review, never for distribution.
"""

from pathlib import Path
import argparse
import json

import numpy as np
from PIL import Image, ImageChops

from measure import DATA, ROOT, read, check, digest, matrix, perspective


def pose_test(m, estimate, floor_to_lens, pose):
    # The only free transform is the model's declared translation and yaw.
    # Pitch, focal length, target and clipping come from the frozen camera.
    angle = estimate['yaw'] + np.deg2rad(pose['朝右角度'])
    c, s = np.cos(angle), np.sin(angle)
    t = np.array([[c, 0, s, estimate['x']],
                  [0, 1, 0, estimate['floor'] + floor_to_lens],
                  [-s, 0, c, estimate['z']], [0, 0, 0, 1]])
    view = np.asarray(m['viewMatrix']).reshape(4, 4).T
    pr = m['projectionMatrix']
    close, far = pose['裁面']
    expected = [1 / np.tan(np.deg2rad(fov / 2)) for fov in (pose['水平视野度'], pose['垂直视野度'])]
    np.testing.assert_allclose(
        pr, [expected[0], 0, 0, 0, 0, expected[1], 0, 0, 0, 0,
             -(far + close) / (far - close), -1, 0, 0, -2 * far * close / (far - close), 0],
        rtol=2.e-6, atol=1.e-7)
    check(m['frames'] > 0 and m['dpr'] == 1, 'No submitted frame')
    check(pose['位置'] == [0, 0, 0] and pose['上方向'] == [0, 1, 0], 'Unexpected frame')
    check(pose['坐标系'] == "镜头-" + estimate['photo'], 'Wrong panorama')
    info = dict(dimensions=m['size'], clipping=pose['裁面'], ratio=m['dpr'],
                groundReady=True, minAlpha=255, fov=float(np.rad2deg(2*np.arctan(1/pr[5]))),
                viewMatrix=(view @ t).T.ravel(), projection=pr)
    return matrix(info, pose), t.tolist()


def still_frame(key, view, photo, shot, actual, out):
    """Compare only the recorded photograph's field. Keep the uncut game
    frame for context. No ambiguity about regions outside a printed crop."""
    pose = view['相机']
    registration = view['定点实拍']
    check(shot['key'] == key and shot['id'] == view['场景'] and
          shot['photo'] == view['实拍'] and digest(photo) == view['原图SHA256'] and
          digest(actual) == shot['sha256'] and registration == pose['局部配准'], key)
    position = dict(**registration['站位'], photo=view['实拍'])
    e, t = pose_test(shot['measurement'], position, shot['height'], pose)
    source = Image.open(photo).convert('RGB')
    check(list(source.size) == pose['原始宽高'], key)
    if registration['取图像素'] is not None:
        x0, y0, x1, y1 = registration['取图像素']
        check(0 <= x0 < x1 <= source.width and 0 <= y0 < y1 <= source.height, key)
        source = source.crop((x0, y0, x1, y1))
    game = Image.open(actual)
    check(game.size == (960, 540) and game.convert("RGBA").getextrema()[-1] == (255,255), key)
    game = game.convert('RGB')
    check(np.asarray(game).std() > 3, key)
    # Project the game onto the intact photographed rectangle. The optional
    # roll is fixed from the real horizon before either build is replayed.
    angle = np.deg2rad(registration['地平线倾角估计度'])
    extent = 960 * np.tan(np.deg2rad(registration['水平视野估计度']/2)) / np.tan(np.deg2rad(56))
    w, h = source.size
    scale = extent / w
    c, s = np.cos(angle)*scale, np.sin(angle)*scale
    matrix = (c,s,480 - (w*c+h*s)/2, -s,c,270 - (h*c-w*s)/2)
    for u in (-w/2, w/2):
        for v in (-h/2, h/2):
            check(abs(c*u + s*v) <= 480 and abs(c*v - s*u) <= 270,key+" fov")
    field = game.transform((w,h), Image.Transform.AFFINE, matrix, Image.Resampling.BICUBIC)
    pair = Image.new('RGB', (1920,540), '#112230')
    for j, im in enumerate([source,field]):
        thumb = im.copy()
        thumb.thumbnail((960,540),Image.Resampling.LANCZOS)
        pair.paste(thumb,(960*j+(960-thumb.width)//2,(540-thumb.height)//2))
    pair.save(out / (key+'-pair.png'))
    diff = ImageChops.difference(source, field)
    diff.thumbnail((480,480),Image.Resampling.LANCZOS)
    diff.save(out / (key+'-diff.png'))
    return dict(key=key, room=view['场景'], photo=view['实拍'], image=shot['sha256'],
                centreErrorPx=e, MAE=float(np.asarray(diff).mean()), transform=t,
                angles=pose['取景方向'], source=digest(photo), still=registration, height=shot['height'])


def examine(folder, out):
    check(not out.resolve().is_relative_to(ROOT), 'Use private output outside service')
    out.mkdir()
    results = []
    supplementary = []
    contract = read(Path(__file__).with_name('contract.json'))
    records = [read(DATA / path) for path in contract['history']]
    check(records[-1]['版本'] == contract['version'], 'Dataset version')
    extra_views = {}
    for location in (p for r in records for p in r['补证'].values()):
        for k, view in location['取景'].items():
            if k in extra_views:
                for field in ('实拍', '场景', '方位', '俯角', '原图SHA256', '原取景'):
                    check(view[field] == extra_views[k][field], k)
            extra_views[k] = view
    index = {p['编号']: p for p in read(DATA / '索引.json')['地点']}
    for summary in read(folder / 'rooms.json')['results']:
        name = summary['id']
        file = folder / ('walk-' + name + '.json')
        check(summary['sha256'] == digest(file) and summary['ok'], name)
        run = read(file)
        check(run['ok'] and not run['errors'] and name == run['id'], name)
        plan = run['task']
        place = index[name]
        base = DATA / place['目录']
        sources = {r['编号']: r for r in read(base / '01-真实资料/资料来源.json')}
        stills = {shot['key']: shot for shot in summary.get('stills', [])}
        expected = {key for key, v in extra_views.items()
                    if '定点实拍' in v and v['场景'] == name}
        check(set(stills) == expected and len(expected) == len(summary.get('stills', [])), name)
        for key, shot in stills.items():
            v = extra_views[key]
            photo = ROOT / sources[v['实拍']]['路径']
            check(shot['height'] == plan.get('walkingEyeHeight', plan['eyeHeight']), key)
            supplementary.append(still_frame(key, v, photo, shot, folder / (key + '.png'), out))
        captures = {s['key']: s for s in run['shots']}
        declared = {v['photo']: v for v in plan['stations']}
        tasks = []
        for path in place['机位']:
            if path in place.get('实景补证', []):
                continue
            pose = read(base / '02-标准视图' / path / '相机参数.json')
            ref = pose['来源']
            if ref not in declared:
                continue
            key = name + '-' + ref
            config = declared.pop(ref)
            tasks.append((key, pose, config, False))
            for k, view in extra_views.items():
                if view['场景'] != name or view['实拍'] != ref:
                    continue
                check(view['原图SHA256'] == sources[ref]['版本'] and
                      view['原取景'] == pose['全景方向'], k)
                # Re-express the rotation relative to the parent panorama.
                # Its position, estimated eye level and original yaw are fixed.
                turn = np.deg2rad(pose['朝右角度'] - view['方位'])
                rotated = dict(config, yaw=config['yaw'] + turn,
                               pitch=-np.deg2rad(view['俯角']))
                tasks.append((k, view['相机'], rotated, True))
        for key, pose, config, added in tasks:
            ref = pose['来源']
            source = sources[ref]
            photo = ROOT / source['路径']
            actual = folder / (key + '.png')
            check(source['等级'] == 'A' and digest(photo) == source['版本'], key)
            captured = captures[key]
            check(digest(actual) == captured['sha256'], key)
            a = Image.open(actual)
            check(a.size == (960, 540) and a.convert('RGBA').getextrema()[-1] == (255, 255), key)
            a = a.convert('RGB')
            check(np.asarray(a).std() > 3, key + ' empty image')
            e, t = pose_test(captured['measurement'], config, plan['eyeHeight'], pose)
            b = perspective(Image.open(photo).convert('RGB'), pose)
            def reduced(im):
                return im.resize((240, 135), Image.Resampling.LANCZOS)
            diff = ImageChops.difference(reduced(a), reduced(b))
            thumb = Image.new('RGB', (1920, 540))
            thumb.paste(b)
            thumb.paste(a, (960, 0))
            thumb.save(out / (key + '-pair.png'))
            diff.save(out / (key + '-diff.png'))
            pair = dict(key=key, image=captured['sha256'], source=source['版本'],
                        centreErrorPx=e, MAE=float(np.asarray(diff).mean()), transform=t)
            if added:
                pair.update(photo=ref, room=name, angles=pose['全景方向'])
                supplementary.append(pair)
            else:
                results.append(pair)
        check(not declared, name+' unregistered station')
    (out / 'supplement.json').write_text(json.dumps(supplementary, indent=2) + '\n')
    print(len(supplementary), 'supplemental views, max centre error in pixels',
          max([d['centreErrorPx'] for d in supplementary], default=None))
    (out / 'local.json').write_text(json.dumps(results, indent=2) + '\n')
    print(len(results), 'registered local pairs, max centre error in pixels',
          max([d['centreErrorPx'] for d in results], default=None))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('room_directory', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    examine(args.room_directory, args.output)
