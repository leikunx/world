"""Summarize UJS client, approach and browser evidence. Run after reality-report.mjs.
Outputs inspectable evidence, never production approval. No browser or user saves in the report.
"""
from collections import Counter
import gzip
import hashlib
import json
import math
from pathlib import Path
from statistics import median
import struct
import sys

base = Path(__file__).resolve().parents[3] / "test/dataset"
read = lambda p: json.loads(p.read_bytes())
digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()


def require(ok, message):
    if not ok:
        raise ValueError(message)


def manifest(client):
    result = {}
    for path in sorted(client.rglob("*")):
        if path.is_file():
            key = path.relative_to(client).as_posix()
            require(path.stat().st_size < 100000, key)
            require(key == "index.html" or key.startswith("assets/"), key)
            result[key] = digest(path)
    require("index.html" in result, "Missing HTML")
    return result


def performance(rows, client, atlas):
    result = []
    names = ("desktop", "touch", "first", "overview", "sandbox")
    require({x["mode"] for x in rows} == set(names), "Incomplete mode matrix")
    require(len({x["browser"] for x in rows}) == 1, "Mixed browser versions")
    for x in rows:
        require(x["pass"] and not x["refetched"] and not x["errors"], x["mode"])
        require(x["idle"]["draws"] == x["before"]["draws"] > 0, "Idle renderer")
        require(x["second"]["draws"] > x["idle"]["draws"], "No redraw on second input")
        require(x["repeat"]["cached"] > 0, "No cache hits")
        for stage in ("cold", "ready", "before", "idle", "second", "repeat"):
            v = x[stage]
            require(v["visibility"] == "visible" and not v["lost"], "Invalid renderer")
            if x["index"]:
                require(v["config"] == atlas, "Wrong atlas")
                require(all("assets/"+a in client for a, _ in v["downloads"]), "Wrong client")
        for stage in ("coldTiming", "warmTiming"):
            v = x[stage]
            require(0 < v["ready"] <= v["input"] <= v["changed"], stage)
        if x["mode"] in names[:3]:
            require(x["movement"]["length"] > 2 and x["movement"]["frames"] > 18, "Movement")
    for mode in names:
        groups = [[x for x in rows if x["mode"] == mode and x["index"] == i] for i in (0, 1)]
        require(len(groups[0]) == len(groups[1]) >= 3, "Incomplete pairs")
        for label, group in zip(("原版", "候选"), groups):
            def value(*keys):
                def field(x):
                    for k in keys:
                        x = x[k]
                    return x
                return round(median(map(field, group)), 3)
            times = {}
            for kind, field in (("冷", "coldTiming"), ("复访", "warmTiming")):
                times[kind] = {t:value(field, key) for t, key in (
                    ("就绪", "ready"), ("首个输入", "input"), ("姿态变化", "changed"), ("响应", "response"))}
            move = None
            if mode in names[:3]:
                move = {k:value("movement", k) for k in ("p50", "p95", "length")}
                move["最长帧"] = round(max(x["movement"]["max"] for x in group), 3)
                move["最差轮P95"] = round(max(x["movement"]["p95"] for x in group), 3)
            result.append(dict(模式=mode,版本=label,轮数=len(group),视口=group[0]["viewport"],
                启动毫秒=times,移动=move,传输字节=value("ready","bytes"),缓存命中=value("repeat","cached"),
                静置任务毫秒=value("idleTasksMs"),已用堆字节=value("heap","usedSize"),
                额外绘制=0,重复下载=0))
    return result


def terrace(folder, atlas, client):
    """Replay stored inputs against the walkable height and water in this build."""
    result = read(folder/"summary.json")
    require(result["pass"] and result["config"] == atlas and not result["errors"], "Terrace build")
    frames = read(folder/"frames.json")
    require(len(frames) == result["sampleCount"] and len(frames)>1, "Terrace frame count")
    plan = read(base/"梅园圆台复测.json")
    stops = result["stops"]
    names = ["start","junction","terrace","edge","return-junction","return"]
    require([s["name"] for s in stops] == names, "Terrace stops")
    for s,k in zip(stops, ("起点","中点","终点",None,"中点","起点"), strict=True):
        require((folder/(s["name"]+".png")).is_file(), s["name"])
        if k:
            require(math.dist(s["pose"][:2], plan[k]) <= plan["允许偏差"], k)
    low,high = plan["边缘范围"]
    require(low <= min(f[2] for f in frames) <= high, "Terrace bank")
    require(low <= stops[3]["pose"][1] <= high, "Terrace edge")
    require(math.dist(frames[0][1:3], plan["起点"]) <= plan["允许偏差"] and
            math.dist(frames[-1][1:3], plan["起点"]) <= plan["允许偏差"], "Terrace return")
    assets = client/"assets"
    cfg = read(assets/atlas)
    def grid(key):
        return gzip.decompress(b"".join((assets/f).read_bytes() for f in cfg[key]))
    land,water = grid("surface"),grid("water")
    for frame in frames:
        x,y,z = frame[1:4]
        status = frame[-1]
        j = (math.floor(y+.5)+850)*1800+math.floor(x+.5)+900
        require(status == "步行" and land[j] and not water[j] and
                abs(z-1.7-(land[j]-30)/10) < .00001, "Terrace footing")
    require(max(math.dist(a[1:3],b[1:3]) for a,b in zip(frames,frames[1:])) <= .401,
            "Terrace discontinuity")
    return dict(记录=result,轨迹摘要=digest(folder/"frames.json"),
                画面摘要={name:digest(folder/(name+".png")) for name in names})


def library_walk(folder, atlas, client):
    """Check both ends, every footfall and the return from each library wing."""
    plan = read(base/"图书馆檐下复测.json")
    angle = math.radians(plan["旋转角度"])
    c, s = math.cos(angle), math.sin(angle)
    x0, y0 = plan["原点"]
    def world(point):
        x,y = point
        return x0+x*c-y*s, y0+x*s+y*c
    assets = client/"assets"
    cfg = read(assets/atlas)
    def grid(key):
        return gzip.decompress(b"".join((assets/f).read_bytes() for f in cfg[key]))
    land, water = grid("surface"), grid("water")
    results = []
    for rec,lane in zip(read(folder/"summary.json"),plan["通道"], strict=True):
        name = lane["名称"]
        require(rec["name"] == name and rec["config"] == atlas and rec["pass"] and not rec["errors"], name)
        frames = read(folder/(name+".json"))
        require(len(frames)==rec["samples"] and len(frames)>2, name)
        start, end = map(world,(lane["起步"],lane["终点"]))
        tolerance = plan["允许偏差"]
        checkpoints = ("start","end","return")
        targets = (start,end,start)
        for sample, key, target in zip(rec["stops"],checkpoints,targets,strict=True):
            require(sample["id"]==key and math.dist(sample["pose"][:2],target)<=tolerance, key)
        require(math.dist(frames[0][1:3],start)<=tolerance and
                math.dist(frames[-1][1:3],start)<=tolerance and
                min(math.dist(f[1:3],end) for f in frames)<=tolerance, name+" endpoints")
        require(max(math.dist(a[1:3],b[1:3]) for a,b in zip(frames,frames[1:]))<=.401, name+" jump")
        for f in frames:
            x,y,z = f[1:4]
            j = (math.floor(y+.5)+850)*1800+math.floor(x+.5)+900
            require(f[-2:]==["步行","visible"] and land[j] and not water[j] and
                    abs(z-1.7-plan["预期高度"])<.01 and abs(z-1.7-(land[j]-30)/10)<.00001 and
                    abs((y-start[1])*c-(x-start[0])*s)<tolerance, name+" footing")
        results.append(dict(记录=rec,轨迹摘要=digest(folder/(name+".json")),
            画面摘要={k:digest(folder/(name+"-"+k+".png")) for k in checkpoints}))
    return results


def shore_walk(folder, atlas, client, *, inlet=False):
    """Check the saved shoreline traces against the exact shipped grids."""
    plan = read(base/("图书馆临水台地复测.json" if inlet else "图书馆水岸复测.json"))
    assets = client/"assets"
    cfg = read(assets/atlas)
    def grid(key):
        return gzip.decompress(b"".join((assets/f).read_bytes() for f in cfg[key]))
    land, water = grid("surface"), grid("water")
    def at(x,y):
        return (math.floor(y+.5)+850)*1800+math.floor(x+.5)+900
    if inlet:
        for point in plan["水面"]:
            require(not land[at(*point)] and water[at(*point)], "Missing inlet water")
        solid = plan["浅池"]
    else:
        solid = plan["树基"]+plan["灌丛"]
    for point in solid:
        require(not land[at(*point)] and not water[at(*point)], "Unblocked shore obstacle")
    results = []
    for rec,lane in zip(read(folder/"summary.json"),plan["通道"],strict=True):
        name = lane["名称"]
        require(rec["name"]==name and rec["config"]==atlas and rec["pass"] and not rec["errors"],name)
        start, end = lane["起步"], lane["终点"]
        tol = plan["允许偏差"]
        blocked = inlet and lane["阻挡"]
        limit = plan["停步上限"] if blocked else tol
        frames = read(folder/(name+".json"))
        require(len(frames)==rec["samples"] and len(frames)>2, name)
        labels = ("start","end","return")
        for stop,key,where in zip(rec["stops"],labels,(start,end,start),strict=True):
            gap = limit if key=="end" else tol
            require(stop["id"]==key and math.dist(stop["pose"][:2],where)<=gap,key)
        stop_xy = rec["stops"][1]["pose"][:2]
        if blocked:
            require(math.dist(start,stop_xy)>1 and not land[at(*end)] and not water[at(*end)],name+" wall")
        require(math.dist(frames[0][1:3],start)<=tol and math.dist(frames[-1][1:3],start)<=tol and
                min(math.dist(f[1:3],end) for f in frames)<=limit,name+" endpoints")
        direction = math.radians(lane["朝向"])
        states, pause, longest = [], 0, 0
        previous = frames[0]
        for f in frames:
            x,y,z = f[1:4]
            j = at(x,y)
            afloat = "水域" in lane and lane["水域"][0]<=math.floor(x+.5)<=lane["水域"][1]
            h = water[j] if afloat else land[j]
            status = "驾艇" if afloat else "步行"
            require(f[-2:]==[status,"visible"] and h and not (land[j] if afloat else water[j])
                    and abs(z-1.7-(h-30)/10)<.00001,name+" surface")
            if not states or states[-1]!=status:
                states.append(status)
            dx = math.dist(previous[1:3], f[1:3])
            bound = .701 if previous[-2]=="驾艇" else .401
            require(dx<=bound and abs((y-start[1])*math.sin(direction)
                     -(x-start[0])*math.cos(direction))<tol,name+" discontinuity")
            if "树心" in lane:
                require(math.dist(f[1:3],lane["树心"])>lane["半径"],name+" trunk")
            if blocked:
                require((end[0]-x)*math.sin(direction)+(end[1]-y)*math.cos(direction)>0,name+" crossed")
            at_stop = f[1:3]==stop_xy if blocked else math.dist(f[1:3],end)<tol
            pause = pause+1 if dx==0 and at_stop else 0
            longest = max(pause,longest)
            previous = f
        require(states==(["步行","驾艇","步行"] if "水域" in lane else ["步行"]),name+" boat")
        if lane["阻挡"]:
            require(longest>32,name+" stop")
        results.append(dict(记录=rec,状态顺序=states,端点最长静止帧=longest,
                       轨迹摘要=digest(folder/(name+".json")),
                       画面摘要={k:digest(folder/(name+"-"+k+".png")) for k in labels}))
    return results


def walking_surface(client, atlas):
    assets = client/"assets"
    cfg = read(assets/atlas)

    def grid(key):
        return gzip.decompress(b"".join((assets/f).read_bytes() for f in cfg[key]))

    land, water = grid("surface"), grid("water")

    def check(frame, label):
        x, y, z = frame[1:4]
        i, j = math.floor(x+.5)+900, math.floor(y+.5)+850
        k = j*1800+i
        require(0 <= i < 1800 and 0 <= k < len(land) and land[k] and not water[k]
                and abs(z-1.7-(land[k]-30)/10)<.0001 and frame[-1]=="visible", label+" surface")

    return check


def gym_door(model, mesh):
    """Measure the reassembled, quantized handles as well as the glass."""
    decoded = read(model/"decoded.json")
    require(decoded["refinements"]["020"] == mesh["stream"], "Wrong gym geometry")
    door, = (p for p in mesh["parts"] if p["name"].startswith("020-07 "))
    host, = (p for p in mesh["cut"] if p["slot"] == door["slot"])
    hall, = (p for p in read(model/"plan.json") if int(p["id"]) == 20)
    group, = (o for o in hall["objects"] if o["name"] == host["name"])
    parts = [p for p in mesh["parts"] if p["slot"] == door["slot"]]
    # decode-release orders the replacement pieces by Blender group. This
    # group must have been replaced in full, without residual source faces.
    require(group["count"] == 3*sum(p["count"] for p in parts), "Unexpected gym faces")
    first = group["start"] + 3*sum(p["count"] for p in parts[:parts.index(door)])
    vertex = struct.Struct("<fff4x")
    with (model/"campus.bin").open("rb") as stream:
        stream.seek(first*vertex.size)
        raw = stream.read(3*door["count"]*vertex.size)
    require(len(raw) == 3*door["count"]*vertex.size > 0, "Truncated gym doors")
    x0, y0 = mesh["anchor"]
    c, s = math.cos(mesh["yaw"]), math.sin(mesh["yaw"])

    def depth(x, y):
        return (y-y0)*c - (x-x0)*s

    front = min(depth(x, y) for x, y, z in vertex.iter_unpack(raw))
    return lambda x, y: front - depth(x, y)


def gym_steps(folder, atlas, surface, clearance):
    """Check the whole ascent, descent and vehicle stops against the shipped grid."""
    plan = read(base/"体育馆楼梯复测.json")
    rows = read(folder/"summary.json")
    epsilon = plan["允许误差"]
    results = []
    for lane in plan["通道"]:
        x, y = lane["起步"]
        dx, dy = math.sin(lane["朝向"]), math.cos(lane["朝向"])
        for mode, label in (("walk", "步行"), ("car", "驾驶"), ("moto", "骑行")):
            name = lane["名称"] + "-" + mode
            row = rows[len(results)]
            require(row["name"] == name and row["mode"] == label and row["pass"]
                    and not row["errors"] and row["config"] == atlas, name)
            raw = folder/(name+".json")
            frames = read(raw)
            require(len(frames) == row["frames"] and len(frames) > 20, name+" samples")
            travel = []
            for f in frames:
                surface(f, name)
                a, b = f[1]-x, f[2]-y
                require(abs(a*dy - b*dx) <= epsilon, name+" lateral drift")
                travel.append(a*dx + b*dy)
            step = max(abs(a[3]-b[3]) for a,b in zip(frames, frames[1:]))
            stride = max(math.dist(a[1:3], b[1:3]) for a,b in zip(frames, frames[1:]))
            far = max(travel)
            require(math.dist(row["start"][:2], [x,y]) < .001 and abs(travel[0]) <= .401
                    and step <= plan["最大高差"] and stride <= .401 and min(travel) >= -.6
                    and abs(row["progress"] - far) < .001, name+" continuity")
            extra = {}
            if mode == "walk":
                peak = travel.index(far)
                gap = min(clearance(f[1], f[2]) for f in frames)
                require(gap > .1, name+" camera intersects door")
                extra["最小门前净距"] = round(gap, 5)
                extra["画面摘要"] = {k: digest(folder/(name+"-"+k+".png"))
                                    for k in ("approach", "landing")}
                require(lane["平台下限"] <= far <= lane["闭门上限"]+epsilon
                        and abs(frames[peak][3]-1.7-lane["平台高度"]) <= epsilon
                        and frames[peak][3]-row["start"][2] >= lane["上阶高差下限"], name+" landing")
                require(abs(travel[-1]) <= .6 and abs(frames[-1][3]-row["start"][2]) <= .15
                        and all(a <= b for a,b in zip(travel[:peak],travel[1:peak+1]))
                        and all(a >= b for a,b in zip(travel[peak:],travel[peak+1:])), name+" return")
            else:
                require(1.4 <= far <= lane["距首阶"]+epsilon
                        and max(f[3] for f in frames)-row["start"][2] <= .45
                        and all(abs(v-far) < .001 for v in travel[-20:]), name+" stop")
            results.append(dict(通道=name, 采样数=len(frames), 最大高差=round(step, 5),
                                最大步距=round(stride, 5), 最远进度=round(far, 5), 轨迹摘要=digest(raw), **extra))
    require(len(results) == len(rows) == 12, "Gym approaches")
    return results


def verify_routes(folder, filename, atlas, surface):
    trips = read(folder/"results.json")
    plan = read(base/filename)
    routes = plan["路线"]
    require([r["route"] for r in trips] == [r["编号"] for r in routes], "Routes")
    details = []
    for r, scheduled in zip(trips, routes):
        rid = r["route"]
        require(r["config"]==atlas and r["pass"] and not r["errors"], rid)
        parts = [x["路点"] for x in scheduled["分段"]]
        sequence = [p for path in parts for p in path[1:]]+[p for path in parts[::-1] for p in path[-2::-1]]
        require([s["to"] for s in r["traffic"]] == sequence, rid+" waypoints")
        peak = max(math.dist(s["to"], s["actual"][:2]) for s in r["traffic"])
        require(peak <= min(1.3, plan["终点半径"]), rid+" deviation")
        points = [x["起点"] for x in scheduled["分段"]]+[scheduled["分段"][-1]["终点"]]
        checks = ["start-"+points[0]]+["out-"+p for p in points[1:]]+["return-"+p for p in points[-2::-1]]
        require([x["name"] for x in r["checkpoints"]] == checks, rid+" stops")
        for step in r["checkpoints"]:
            file = folder/(rid+"-"+step["name"]+".png")
            require(step["hash"] == digest(file) and not step["lost"] and step["visible"]=="visible", file)
            require(step["name"].split("-")[-1] in step["visited"], "Missing trigger "+step["name"])
        raw = folder/(rid+"-samples.json")
        frames = read(raw)
        require(math.dist(frames[0][1:3], parts[0][0]) <= plan["终点半径"] and
                math.dist(frames[-1][1:3], parts[0][0]) <= plan["终点半径"], rid+" start and end")
        for frame in frames:
            surface(frame, rid)
        require(all(abs(a[3]-b[3])<=.66 for a,b in zip(frames,frames[1:])), rid+" height")
        distances = [math.dist(a[1:3],b[1:3]) for a,b in zip(frames,frames[1:])]
        require(max(distances)<=.401 and all(x[-1]=="visible" for x in frames), rid+" travel")
        require(sum(s[-2] and d>0 for s,d in zip(frames[1:],distances)) == r["frames"], rid+" samples")
        require(math.isclose(sum(distances),r["length"],abs_tol=.00001), rid+" distance")
        details.append(dict(路线=rid,双向路点数=len(sequence),最大路点偏差=round(peak,5),
            最大单帧平移=round(max(distances),6),移动帧=r["frames"],轨迹摘要=digest(raw),
            距离=round(sum(distances), 5), 停点摘要=[x["hash"] for x in r["checkpoints"]]))
    return details


def verify_obstacles(folder, atlas, surface, filename="京江碰撞复测.json"):
    plan = read(base/filename)
    results = []
    for rec, lane in zip(read(folder/"summary.json"), plan["通道"], strict=True):
        name = lane["名称"]
        require(rec["name"]==name and rec["pass"] and not rec["errors"] and rec["config"]==atlas, name)
        raw = folder/(name+".json")
        frames = read(raw)
        require(len(frames)==rec["samples"] and len(frames)>2, name)
        start, end = lane["起步"], lane["终点"]
        dx, dy = math.sin(math.radians(lane["朝向"])), math.cos(math.radians(lane["朝向"]))
        limit, tol = plan["停步上限"], plan["允许偏差"]
        images = {}
        for s, key in zip(rec["stops"], ("start","end","return"), strict=True):
            p = s["pose"][:2]
            require(s["id"]==key and (math.dist(p,end)<=limit and math.dist(p,start)>1
                    if key=="end" else math.dist(p,start)<=tol), name+" "+key)
            images[key] = digest(folder/(name+"-"+key+".png"))
        stop = rec["stops"][1]["pose"][:2]
        require(math.dist(frames[0][1:3],start)<=tol and math.dist(frames[-1][1:3],start)<=tol, name)
        pause = longest = 0
        previous = frames[0][1:3]
        for frame in frames:
            surface(frame, name)
            x,y = pos = frame[1:3]
            require(frame[-2]=="步行" and math.dist(pos,previous)<=.401 and
                    (end[0]-x)*dx+(end[1]-y)*dy > 0 and
                    abs((y-start[1])*dx-(x-start[0])*dy)<tol, name+" collision")
            pause = pause+1 if pos==stop else 0
            longest = max(longest, pause)
            previous = pos
        require(longest>=33, name+" stop duration")
        results.append(dict(名称=name, 采样数=len(frames), 最长停稳帧=longest,
                            停步坐标=stop, 中线距离=round(math.dist(stop,end),5),
                            轨迹摘要=digest(raw), 画面摘要=images))
    return results


def verify_crossings(folder, atlas, surface, filename="东山过水复测.json"):
    plan = read(base/filename)
    cases = [(lane, mode["id"]) for lane in plan["通道"] for mode in lane["方式"]]
    results = []
    for rec, (lane, mode) in zip(read(folder/"summary.json"), cases, strict=True):
        name = lane["名称"]+"-"+mode
        label = {"walk":"步行","car":"驾驶","motorcycle":"骑行"}[mode]
        require(rec["name"]==name and rec["mode"]==label and rec["config"]==atlas and
                rec["pass"] and not rec["errors"], name)
        raw = folder/(name+".json")
        frames = read(raw)
        turn = rec["turn"]
        require(len(frames)==rec["sampleCount"] and 1<turn<len(frames)-1, name+" samples")
        a, b = lane["南端"], lane["北端"]
        tol = plan["允许偏差"]
        require(math.dist(rec["initial"][:2],a)<.01 and math.dist(rec["north"][:2],b)<=tol
                and math.dist(rec["south"][:2],a)<=tol, name+" endpoints")
        heights = []
        for leg, p, q in ((frames[:turn],a,b),(frames[turn:],b,a)):
            require(math.dist(leg[0][1:3],p)<=tol and math.dist(leg[-1][1:3],q)<=tol, name+" entry")
            require(min(math.dist(f[1:3],lane["中线"]) for f in leg)<=tol, name+" midpoint")
            for f in leg:
                surface(f,name)
                require(f[-2]==label or (mode!="walk" and f[-2].endswith(" km/h")),name+" transport")
            delta = max(abs(i[3]-j[3]) for i,j in zip(leg,leg[1:]))
            limit = .401 if mode=="walk" else 1.4
            require(delta<=plan["最大格间高差"]+1e-6 and
                    all(math.dist(i[1:3],j[1:3])<=limit for i,j in zip(leg,leg[1:])),name+" continuity")
            rise = max(f[3] for f in leg)-min(f[3] for f in leg)
            if "台阶" in lane:
                require(rise>=lane["台阶"]["最少落差"], name+" rise")
            heights.append([round(rise,4),round(delta,4)])
        images = {k:digest(folder/(name+"-"+k+".png")) for k in
                  ("approach","north-center","north-end","south-center","south-end")}
        results.append(dict(组别=name,采样数=len(frames),双向总高差及最大单步高差=heights,
                            轨迹摘要=digest(raw),画面摘要=images))
    return results


def check_saved_positions(folder, atlas):
    """Recheck the migration and band-loading traces from surface.mjs."""
    result = read(folder/"surface.json")
    require(result["pass"] and not result["errors"] and result["atlas"]==atlas, "Surface build")
    cases = {c["name"]: c for c in result["cases"]}
    require(len(cases)==len(result["cases"]) and len(cases)>=11, "Surface cases")
    for ride in (1,2):
        record = cases[f"vehicle save on water {ride}"]
        require(record["requests"]==[4] and record["initial"][:2]==[-365,-299] and
                record["end"][0]<-370 and record["end"][1]==-299, "Vehicle disembarkation")
    found = cases["blocked library save"]["initial"]
    loaded = cases["import obstructed library position"]["end"]
    require(found[:3]==loaded[:3] and math.dist(found[:2],[-361,-281])==8, "Restored footing")
    require(cases["blocked library save"]["end"][1]>found[1]+.55, "Restored movement")
    require(cases["overview"]["requests"]==[], "Overview loaded land")
    return result


def verify(root, tag, timings):
    folder = lambda kind: root / (kind+"-"+tag)
    client = manifest(folder("candidate"))
    summary = read(folder("report")/"汇总.json")
    photos = read(folder("game")/"manifest.json")
    plan = read(base/"复测机位.json")["routes"]
    decoded = read(folder("model")/"decoded.json")
    atlas = decoded["atlas"]
    require(set(plan)==set(photos), "Camera list")
    for name, scene in photos.items():
        require(scene["path"] == plan[name] and scene["visibility"]=="visible" and not scene["lost"], name)
        require(scene["sha256"] == digest(folder("game")/(name+".png")), name)
        require(atlas in dict(scene["downloads"]), name)
        require(all("assets/"+a in client for a, _ in scene["downloads"]), name)
    surface = walking_surface(folder("candidate"), atlas)
    details = verify_routes(folder("trips"), "室外到达复测.json", atlas, surface)
    stairs = read(folder("stairs")/"summary.json")
    names = [v["名称"]+"-"+m for v in read(base/"室外楼梯复测.json")["通道"] for m in ("walk","car","moto")]
    require(Counter(s["name"] for s in stairs)==Counter(names), "Stair cases")
    for s in stairs:
        require(s["pass"] and not s["errors"] and s["config"]==atlas and s["frames"]>0, s["name"])
        require(len(read(folder("stairs")/(s["name"]+".json")))==s["frames"], s["name"])
    lanes = {}
    for place,prefixes in (("005",("west-","east-")), ("006",("",))):
        path = root/("lanes-"+tag+"-"+place)
        records = read(path/"summary.json")
        names = [p+m for p in prefixes for m in ("walk","car","motorcycle")]
        require(Counter(r["name"] for r in records)==Counter(names), "Crossing cases")
        for r in records:
            require(r["pass"] and not r["errors"] and r["sampleCount"]>0, r["name"])
            require(r["south"] and r["north"],r["name"])
            if "011" in decoded.get("refinements", {}):
                require(r.get("config")==atlas, "Wrong crossing build")
            require(len(read(path/(r["name"]+".json")))==r["sampleCount"], r["name"])
        lanes[place]=records
    pairs = []
    for name in timings:
        data = read(root/name/"results.json")
        for i in range(0,len(data),2):
            a,b=data[i:i+2]
            require(a["round"]==b["round"] and a["mode"]==b["mode"] and
                    a["viewport"]==b["viewport"] and {a["index"],b["index"]}=={0,1}, "Unpaired timing")
        pairs.extend(data)
    bg = read(root/("life"+tag.upper()+".json"))
    require(bg["pass"] and bg["end"]["visibility"]=="hidden" and bg["after"]["visibility"]=="visible", "Lifecycle")
    ext = read(root/("extension-"+tag+".json"))
    require(not ext["issues"] and ext["white"]["pose"]==ext["color"]["pose"] and
            ext["white"]["mode"]!=ext["color"]["mode"] and ext["init"]["pose"]!=ext["movement"]["pose"]
            and ext["revisit"]["hits"]>0 and ext["init"]["config"]==atlas, "Extension")
    size = [p.stat().st_size for p in folder("candidate").rglob("*") if p.is_file()]
    extra = {}
    if "011" in decoded.get("refinements", {}):
        extra["梅园圆台"] = terrace(folder("plum"),atlas,folder("candidate"))
    if "002" in decoded.get("refinements", {}):
        extra["图书馆檐下"] = library_walk(folder("library"),atlas,folder("candidate"))
    if "017" in decoded.get("refinements", {}):
        extra["图书馆水岸"] = shore_walk(folder("shore"),atlas,folder("candidate"))
        # Only the original nine-part shore predates these tests. Identify
        # it by the shipped stream so later edits cannot bypass archived runs.
        old_shore = "4377121b561edf5a4235016a2fd1ec828b9f57fd36fd7a57257d1390b81f6ba1"
        if decoded["refinements"]["017"] != old_shore:
            extra["图书馆临水台地"] = shore_walk(folder("inlet"),atlas,folder("candidate"),inlet=True)
            extra["地面与存档"] = check_saved_positions(folder("surface"),atlas)
    if "018" in decoded.get("refinements", {}):
        extra["京江通行"] = verify_routes(folder("jj"), "京江通行复测.json", atlas, surface)
        extra["京江碰撞"] = verify_obstacles(folder("block"), atlas, surface)
    if "015" in decoded.get("refinements", {}):
        extra["三江楼前场通行"] = verify_crossings(folder("sjdrive"), atlas, surface, "三江楼前场通行复测.json")
        extra["三江楼前场碰撞"] = verify_obstacles(folder("sjblock"), atlas, surface, "三江楼前场碰撞复测.json")
    if "026" in decoded.get("refinements", {}):
        extra["西坪与平台通行"] = verify_crossings(folder("westwalk"), atlas, surface, "西坪与平台通行复测.json")
    if "028" in decoded.get("refinements", {}):
        extra["东山连通"] = verify_routes(folder("eastwalk"), "东山连通复测.json", atlas, surface)
        extra["东山过水"] = verify_crossings(folder("cross"), atlas, surface)
    if "020" in decoded.get("refinements", {}):
        mesh = read(base.parents[1]/"models/refinements/020/020.json")
        extra["体育馆西门"] = gym_steps(root/("stairs-gym-"+tag), atlas, surface,
                                     gym_door(folder("model"), mesh))
    return dict(版本=summary["版本"],约定=summary["约定"],资产图谱=atlas,客户端文件数=len(size),
        客户端字节=sum(size),最大文件字节=max(size),三角面=decoded["triangles"],复测机位=len(photos),
        路线复核=details,楼梯=stairs,通道=lanes,浏览器=pairs[0]["browser"],性能=performance(pairs, client, atlas),
        后台={k:v for k,v in bg.items() if k not in ("url","changes")},扩展实玩=ext,客户端摘要=client,**extra)


if __name__ == "__main__":
    root, tag, *timings = sys.argv[1:]
    results = verify(Path(root), tag, timings)
    print(json.dumps(results, indent=2, ensure_ascii=False))
