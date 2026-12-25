"""Assemble in a separate staging directory. Never modify the source models."""
from pathlib import Path

from PIL import Image, ImageChops
import hashlib,json,math,sys,shutil

service=Path(__file__).resolve().parents[3]
scratch=Path(sys.argv[1]).resolve()
out=scratch/'dataset'
if out.exists(): raise FileExistsError('Use a fresh staging directory to avoid stale views')
base=service/'test/dataset'
res=service/'not-code/resources'
def read(p): return json.loads(p.read_text(encoding='utf8'))
def write(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text((data if isinstance(data,str) else json.dumps(data,ensure_ascii=False,indent=2))+'\n',encoding='utf8',newline='\n')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def vec(v):return [round(x,5) for x in v]
def key(i):return f'{i:03}'
def link(p):return p.relative_to(service).as_posix()
def path(p):return 'test/dataset/'+p.relative_to(out).as_posix()
plan=sorted(read(scratch/'plan.json'),key=lambda p:p['id'])
assert len({p['id'] for p in plan})==len(plan)
views=read(base/'候选地点.json')
mapping={1:[],2:[1],20:[1],6:[2],7:[3],29:[4,3],24:[5],21:[7,8,34],22:[8],23:[9],28:[10],25:[12,2],26:[11],27:[11,23],12:[13],14:[174,173],13:[14]}
routes=read(base/'候选路线.json')
for r,stops in zip(routes,[[3,4,15,1],[1,12,2],[9,34,7,8],[174,13],[2,23,11]],strict=True):
    r['预览线索']=r['地点']
    r.update(地点=list(map(key,stops)),坐标版本='blend-v1',动作=['按顺序步行经过各地点外围，记录实际轨迹','反向返回并记录转角、遮挡和台阶'],
             判据=['不得穿地或穿墙','逐段核对沿途待核项，未定位前不判通过'],状态='待核实路线，中心点不作步行落点')
write(out/'路线.json',routes)
coord=read(base/'坐标系统.json')
write(out/'坐标系统.json',dict(版本='blend-v1',原点='轻量浏览工程原点',轴向='右手 XYZ，Z 向上；南北等方向按模型 +Y 为北的局部约定，未核实真北',
 单位='Blender 单位，米制比例待实测',地理配准状态='未配准，不输出经纬度',游戏建议变换=['X','Z','-Y'],游戏逆变换=['X','-Z','Y'],
 预览坐标=coord.get('预览坐标',coord),独立入口='仅限各自立面工程取景，禁止参与校园距离计算'))
# Staging a new model pass must not discard public observations, licence
# metadata or prior references. Require explicit registration of changed files.
index=read(base/'索引.json')
registered={r['路径']:r for r in index['资料清单']}
folders={r['编号']:base/r['目录'] for r in index['地点']}
inventory={}
for f in sorted(res.rglob('*')):
    if not f.is_file():continue
    k=link(f)
    row=registered[k]
    data=f.read_bytes()
    if k in ('not-code/resources/打开说明.txt','not-code/resources/快速预览.html') and b'\r' not in data and len(data)!=row['字节']:
        data=data.replace(b'\n',b'\r\n')
    if len(data)!=row['字节'] or hashlib.sha256(data).hexdigest()!=row['摘要']:
        raise ValueError(f'原件发生变化，请先登记版本和受影响的机位 {k}')
    inventory[k]=row.copy()
if registered.keys()!=inventory.keys():
    raise ValueError(registered.keys()-inventory.keys())
def assign(file,ids,use):
    row=inventory[link(file)]
    row['地点']=list(map(key,ids))
    row['用途']=use
    if not ids:row['理由']=use
for v in views:
    i=int(v['编号'][1:])
    meta=v['版本'][-1]
    for file in [res/meta['原图'],res/f'viewer-data/{i}.webp',res/f'viewer-data/{i}s.webp']:
        assign(file,mapping[i],f'预览线索 {i} · {v["名称"]} · 第 {meta["帧"]} 帧，缩略图不另计；仅作区域上下文' if i!=1 else '校内总览，无单一地点')
        inventory[link(file)].update(等级='C',采集日期=meta['采集日期'])
for j in range(4):assign(res/f'viewer-data/入口{j}.jpg',[301+j],f'独立入口参考，第 {1+j*24} 帧')
campus=[p['id'] for p in plan if p['layer']=='campus']
sources={'campus':res/'江苏大学_轻量浏览.blend','local':res/'江苏大学_待定位立面.blend'}
assign(sources['campus'],campus,'取景源工程，使用场景网格和材质色')
assign(sources['local'],[301,302,303,304],'展示间距不可作为现实依据')
assign(res/'江苏大学_完整精修.blend',campus,'同名对象的精修复核来源，未作为本轮渲染输入')
assign(res/'快速预览.html',[],'预览机位目录及参数')
assign(res/'viewer-data/校园.js',[],'整校压缩网格，非独立地点')
assign(res/'打开说明.txt',[],'全校建模说明、时间线及道路署名')
assign(res/'江苏大学_轻量精修实录.mp4',[],'0–82.7 秒 Blender 建模录屏，非实拍')
assert all('用途' in x for x in inventory.values())
entries=[]
assert all((scratch/str(p['id'])/f'{j}.webp').exists() for p in plan for j in range(len(p['views']))), 'render incomplete'
for p in plan:
    i=p['id'];id=key(i);name=p['name'];local=p['layer']=='local'
    folder=out/f'{id}-{name}'
    src=link(sources[p['layer']])
    objs=p['objects']
    features=[o['name'].split('|')[-1].strip() for o in objs if not o['name'].startswith(('标识','字标'))]
    label='入口立面' if local else next((t for t in ['运动场','篮球场','车棚','停车区','景观字','中轴','桥','花台','广场','水塘','湖','水系','河','梅园','荷塘','门','宿舍'] if t in name),'建筑')
    assoc=[r for r in routes if id in r['地点']]
    priority=min([r['等级'] for r in assoc]+['P1' if i<=15 or local else 'P2'])
    nearby=[] if local else sorted([x for x in plan if x['id']!=i and x['layer']=='campus'],key=lambda q:math.dist(p['center'][:2],q['center'][:2]))[:3]
    entries.append(dict(编号=id,名称=name,目录=folder.name,状态='待验收',优先级=priority,视角=len(p['views'])))
    write(folder/'地点.json',dict(编号=id,名称=name,类型=label,父地点={4:'003',12:'002',15:'001',42:'041'}.get(i),
        坐标系='独立立面局部展示' if local else 'blend-v1',位置=None if local else vec(p['center']),位置定义='包围盒中心，非可行走点',
        经纬度=None,优先级=priority,路线=[r['编号'] for r in assoc],等级='C',建模状态='已有模型，待游戏验证'))
    evidence=[dict(编号='模型',等级='C',路径=src,摘要=inventory[src]['摘要'],集合=sorted(set(o['group'] for o in objs)),
        对象=[o['name'] for o in objs],授权=inventory[src]['授权'],渲染='Blender 5.3.1 静态几何，面法线与材质漫反射色，WebGL2 正交投影，非照片')]
    related=[k for k,v in inventory.items() if id in v['地点'] and k.endswith('.jpg')]
    for j,k in enumerate(related):evidence.append(dict(编号=f'上下文{j+1}',等级='C',路径=k,说明=inventory[k]['用途']))
    original=folders.get(id)
    if original:
        for item in read(original/'01-真实资料/资料来源.json'):
            if item['编号']=='模型' or item['编号'].startswith('上下文'):continue
            if item.get('摘要') and item['摘要']!=inventory[item['路径']]['摘要']:
                raise ValueError(item['编号'])
            evidence.append(item)
    write(folder/'01-真实资料/资料来源.json',evidence)
    write(folder/'03-建筑结构/模型几何.json',dict(来源='模型',等级='C',下界=vec(p['low']),上界=vec(p['high']),包围尺寸=vec(p['size']),三角面=sum(o['count'] for o in objs)//3,观察项=features,现实尺寸=None))
    write(folder/'04-周边环境/相邻地点.json',dict(依据='模型中心平面距离，不代表路径可达' if not local else '待定位，不能推算相邻建筑',
        相邻=[dict(编号=key(x['id']),名称=x['name'],距离=round(math.dist(x['center'][:2],p['center'][:2]),2)) for x in nearby]))
    markdown=[f'# {id} · {name}',f'{priority} · {label} · C 级模型 · 尚未核实现实位置及游戏表现',
        '、'.join(features),'入口展示坐标不能用于校园定位。' if local else f'模型中心 {vec(p["center"])}。原模型编号仅用于消歧。',
        '路线规划：'+('、'.join(r['名称'] for r in assoc) or '暂无')+'。请勿将模型中心当作导航落点。',
        ' '.join(f'[原始参考 {j+1}](../../../{k})' for j,k in enumerate(related)),
        '## 机位复测','按相机参数复现正交画面。方位沿模型局部轴定义，需实测确认真北。核对主体轮廓和区域覆盖，独立图隐藏其他对象。']
    cases=[]
    for j,v in enumerate(p['views']):
        view=f'{j+1:02}-{v["title"]}'
        dest=folder/'02-标准视图'/view
        camera=dict(位置=vec(v['eye']),目标=vec(p['center']),上方向=vec(v['up']),投影='正交',正交高度=round(v['height'],6),分辨率=[1920,1080],
            近裁面=round(p['span'],6),远裁面=round(3*p['span'],6),坐标系='独立立面展示' if local else 'blend-v1')
        write(dest/'相机参数.json',camera)
        refs=[]
        for suffix,title in [('','独立视图'),('-env','环境参考图')]:
            image=scratch/str(i)/f'{j}{suffix}.webp'
            if suffix and (local or not (j==4 or i<=15 and j>=5)):continue
            target=dest/(title+'.webp')
            shutil.copyfile(image,target)
            refs.append(dict(来源='模型',路径=path(target),摘要=sha(target),显示='仅来源对象' if not suffix else '轻量工程网格，按相机裁面截取'))
        im=Image.open(dest/'独立视图.webp').convert('RGB')
        assert im.size==(1920,1080)
        delta=ImageChops.difference(im,Image.new('RGB',im.size,(224,235,242))).convert('L')
        bounds=delta.point(lambda x:255 if x>18 else 0).getbbox()
        assert bounds and bounds[2]-bounds[0]>10 and bounds[3]-bounds[1]>10,(i,j,bounds)
        write(dest/'特征描述.json',dict(观察点=features+[v['title']+'投影外轮廓'],参考图=refs,主体像素范围=bounds))
        code=id+'-'+str(j+1)
        write(dest/'验收标准.json',[dict(编号=code,维度='结构',来源='模型',预期=f'{name} {v["title"]}独立投影范围与基准 {bounds} 对齐，复核主体外轮廓',单位='像素',测量='背景 RGB 224/235/242 绝对差转灰度大于 18 的外包矩形，右下界不含',容差=3,依据='同渲染器复测抗锯齿余量，仅适用于隔离几何')])
        cases.append(dict(机位=view,断言=code,状态='未验证'))
        markdown.append(f'[{view}](02-标准视图/{view}/独立视图.webp)'+(f' · [环境](02-标准视图/{view}/环境参考图.webp)' if len(refs)>1 else ''))
    write(folder/'05-交互场景/01-机位巡检/场景.json',dict(编号=id+'-巡检',动作=['隔离来源对象','按顺序切换机位','返回首机位'],起点=cases[0]['机位'],终点=cases[0]['机位'],关联路线=[r['编号'] for r in assoc],超时秒=30,状态='未验证'))
    write(folder/'06-验收标准/空间精度.json',[dict(编号=id+'-尺寸',来源='模型',等级='C',维度='空间',预期='统一至源模型坐标后对比三轴包围尺寸',基准=vec(p['size']),单位='模型单位',容差=0.01,依据='用于检测导出缩放误差，不代表测绘精度')])
    write(folder/'07-测试用例/多视角检查.json',dict(场景=id+'-巡检',用例=cases,空间断言=id+'-尺寸',失败证据=['实测图','相机矩阵','边界差值']))
    write(folder/'README.md','\n\n'.join(markdown+['## 待补证','实拍、地理配准、材质细节、玩家通行与碰撞均待核实。模型渲染只用于几何回归。']))
if set(folders)!={r['编号'] for r in entries}:
    raise ValueError('地点清单变化，须单独复核新增和删除项')
for source in base.glob('*.json'):
    if source.name not in ('索引.json','路线.json','坐标系统.json'):
        shutil.copyfile(source,out/source.name)
write(out/'索引.json',dict(index,地点=entries,资料清单=[inventory[k] for k in registered]))
print(len(entries),sum(x['视角'] for x in entries))
