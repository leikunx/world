import { expect, test } from "bun:test";
import { directions } from "../scripts/local-images.mjs";
import { applyReality, evaluateVersion } from "../scripts/reality.mjs";
import { compareGeometry, validRect } from "../../world-create-blender-model/scripts/match-geometry.mjs";

const each = fn => Object.fromEntries(directions.map((d,i) => [d,fn(d,i)]));
const rect = [0,0,140,140];
const hash = s => Bun.SHA256.hash(s,"hex");
const image = n => ({width:140,height:140,hash:hash("photo"+n), grade:"A",direction:directions[n] || "左前",
  view:"view"+n, kind:"地面实拍",origin:"sample",license:"test"});
function labels(x=0) {
  return { 标尺:[[10+x,5],[110+x,5]],
    外轮廓:[[10+x,10],[110+x,10],[110+x,85],[10+x,85]],
    关键点:{梁端:[20+x,25],门楣:[48+x,25],窗脚:[70+x,72]},
    构件:{门洞:[[40+x,35],[60+x,35],[60+x,65],[40+x,65]]} };
}
function sample() {
  const photos = Array.from({length:6},(_,i)=>image(i));
  const bases = each((d,i)=>({ 实拍:photos[i].hash,标尺依据:"校正后墙面两柱位置",标注:labels(),全貌可辨:true }));
  const place = { id:"001",photos,errors:[],_reality:{基准:bases,正面基准:"从路边看门洞"} };
  const board = {hash:hash("board"),width:700,height:140,angles:[...directions],prompt:"sample",origin:"sample",date:"2026-01-01",license:"test"};
  const white = each(d=>({hash:hash("render-"+d),width:140,height:140}));
  const sheet = each(()=>board);
  const item = isBoard => ({
    版本:"1",说明:"测试样本",逐向:each((d,i)=>({
      实拍:photos[i].hash,对照图:(isBoard?sheet:white)[d].hash,
      标定:"同向",无关键遮挡:true,结构正确:true,正交同向:true,核查:"site",
      ...(isBoard?{外观正确:true,标注正确:true,图格:[i*140,0,140,140]}:{}),
      标注:labels(isBoard?i*140:0),
    })),
  });
  return {place,white,sheet,board,model:item(false),panel:item(true)};
}
const assess = (x,kind="sheet",fit=[]) => evaluateVersion(kind,x.place,
  kind === "sheet" ? x.panel : x.model, x[kind],"",fit);

test("99 和 98 均按同版最差方向的未舍入值判断，两个门槛独立",()=>{
  const x = sample();
  x.model.逐向.右侧.标注.关键点.窗脚[0]+=1.25;
  x.panel.逐向.右侧.标注.关键点.窗脚[0]+=2.5;
  expect(assess(x,"white")).toMatchObject({status:"合格",score:99,worst:["右侧"],measured:5});
  expect(assess(x)).toMatchObject({status:"合格",score:98,worst:["右侧"],measured:5});
  x.model.逐向.右侧.标注.关键点.窗脚[0]+=.0001;
  x.panel.逐向.右侧.标注.关键点.窗脚[0]+=.0001;
  expect(assess(x,"white").status).toBe("判退");
  const r=assess(x);
  expect(r.status).toBe("判退");
  expect(r.score).toBeLessThan(98);
  expect(r.score).toBeGreaterThan(97.999);
});

test("缺证无总分，关键结构错误优先于待核，文字总分不能覆盖实测",()=>{
  const x = sample();
  delete x.panel.逐向.背面;
  x.panel.得分=100;
  expect(assess(x)).toMatchObject({status:"待核",score:null,measured:4});
  x.panel.逐向.左侧.结构错误="入口被封死";
  expect(assess(x)).toMatchObject({status:"判退",score:null});
  x.model.结构错误="少了一层";
  expect(assess(x,"white").status).toBe("判退");
  const y=sample();
  y.panel.逐向.正面.标注正确=false;
  expect(assess(y).status).toBe("判退");
});

test("未经配准的斜拍、无标尺、非实景、建模同机位和已替换的对照图均待核",()=>{
  for(const mutate of [
    x=>{x.place.photos[0].direction="左前";},
    x=>{delete x.place._reality.基准.正面.标尺依据;},
    x=>{x.place.photos[0].kind="卫星图";},
    x=>{x.place.photos[0].grade="D";},
    x=>{x.place.photos[0].license="";},
    x=>{x.place.photos[0].origin="";},
    x=>{x.place.photos[0].view=x.place.photos[5].view;},
    x=>{x.place.photos[0].view=x.place.photos[1].view;},
    x=>{x.panel.逐向.正面.对照图=hash("replaced");},
    x=>{x.place._reality.基准.正面.实拍=x.place.photos[5].hash;},
    x=>{x.panel.逐向.正面.无关键遮挡=false;},
    x=>{x.panel.逐向.正面.图格=[1,0,140,140];},
    x=>{x.panel.逐向.俯视.图格=[557,0,155,140];},
    x=>{x.panel.逐向.正面.标注.关键点.窗脚[0]=144;},
  ]) {
    const x=sample();
    mutate(x);
    expect(assess(x,"sheet",[x.place.photos[5].hash])).toMatchObject({status:"待核",score:null});
  }
  const x=sample();
  expect(assess(x,"white",[x.place.photos[0].hash]).status).toBe("待核");
});

test("整体轮廓相同也检查单个构件，配准允许等比平移，禁止镜像或任意拉伸",()=>{
  const a=labels(),b=labels(4);
  expect(compareGeometry(a,b,rect,rect).score).toBe(100);
  b.构件.门洞=b.构件.门洞.map(([x,y])=>[x+2,y]);
  expect(compareGeometry(a,b,rect,rect).score).toBeCloseTo(100*18/22,6);
  const c=labels();
  c.标尺.reverse();
  expect(compareGeometry(a,c,rect,rect).score).toBeLessThan(1);
  const d=labels();
  d.外轮廓[1][0]+=20; d.外轮廓[2][0]+=20;
  expect(compareGeometry(a,d,rect,rect).score).toBeCloseTo(100*100/120,6);
  expect(validRect([0,0,100,50],100,50)).toBe(true);
  expect(validRect([0,0,-1,50],100,50)).toBe(false);
  delete a.关键点.梁端;
  expect(()=>compareGeometry(a,b,rect,rect)).toThrow();
});

// Test the catalog join without files or external services. Real files are also
// checked by the Sculta integration test and the owning service report.
function fixture() {
  const {place,model,panel,board,white}=sample();
  const ptr=路径=>({路径,SHA256:hash(路径)});
  const data={工具:"Sculta",版本:"0.4.7",源文件:ptr("models/study.sculta"),导出:ptr("out.glb"),
    严格检查:ptr("strict"),网格节点:1,投影:each(d=>ptr("render-"+d))};
  const checked={ok:true,strict:true,scene:true,boolean_approximate:false,
    parts:{one:{watertight:true,consistent_winding:true,boundary_edges:0,non_manifold_edges:0,degenerate_faces:0,nan_verts:0}},
    lint:{clean:true,findings:[],contacts:[]}};
  model.清单=ptr("manifest"); model.推理实拍=[place.photos[5].hash];
  panel.白模清单=model.清单.SHA256;panel.生成标识="page";panel.SHA256=board.hash;
  place.boards=[board];
  const row={...place._reality,编号:"001",白模:[model],图板:[panel]};
  const files={
    json:p=>({"test/实景验收.json":{版本:1,目标:95,地点:[row]},strict:checked,manifest:data})[p],
    matches:e=>e?.SHA256===hash(e.路径),
    image:async e=>Object.values(white).find(s=>s.hash===e.SHA256),
  };
  async function run(){await applyReality(files,[place],[]);return place.quality;}
  return {run,place,data,checked,model,panel,row};
}

test("每版独立机位排除推理图、同机位、无方位或许可和重复图",()=>{
  const x = sample();
  const photos = x.place.photos;
  photos.push({...image(6),view:photos[5].view}, {...image(7),view:photos[1].view},
    {...image(8),direction:""}, {...image(9),license:""}, {...image(10),grade:"C"},
    {...image(11),kind:"卫星图"}, {...image(12),origin:""}, {...image(13),hash:photos[0].hash},
    {...image(14),hash:x.board.hash});
  const result = assess(x,"sheet",[photos[5].hash]);
  expect(result.cameras).toEqual({candidates:photos.slice(0,5).map(p=>p.hash),shortfall:0});
  expect(result.status).toBe("合格");
  const repeated = assess(x,"sheet",[photos[5].hash,photos[7].hash]);
  expect(repeated.cameras.shortfall).toBe(1);
  expect(repeated.status).toBe("待核");
});

test("图板独立核对还要排除提示词用图，来源不清不推算剩余机位",async()=>{
  const x=fixture();
  x.panel.推理实拍=[x.place.photos[0].hash];
  const q=await x.run();
  expect(q.white[0].cameras.shortfall).toBe(0);
  expect(q.sheet[0].cameras.shortfall).toBe(1);
  expect(q.sheet[0].cameras.candidates).not.toContain(x.place.photos[0].hash);
  expect(q.sheet[0].cameras.candidates).not.toContain(x.place.photos[5].hash);
  expect(q.sheetStatus).toBe("待核");
  for (const input of [[hash("missing")], "不是照片列表"]) {
    const y=fixture();
    y.panel.推理实拍=input;
    const r=await y.run();
    expect(r.sheet[0].cameras).toBeNull();
    expect(r.sheetStatus).toBe("待核");
  }
  const y=fixture();
  y.model.推理实拍=[];
  const r=await y.run();
  expect(r.white[0].cameras).toBeNull();
  expect(r.sheet[0].cameras).toBeNull();
});

test("五个同向独立候选不能获得五向分数，结构错误仍优先判退",()=>{
  const x=sample();
  x.place.photos.forEach(p=>p.direction="左前");
  const q=assess(x,"sheet",[x.place.photos[5].hash]);
  expect(q.cameras.shortfall).toBe(0);
  expect(q.score).toBeNull();
  expect(q.status).toBe("待核");
  x.panel.逐向.右侧.结构正确=false;
  expect(assess(x).status).toBe("判退");
});

test("完整记录可通过。仅局部、无生成标识、旧清单、推理材料不足和几何检查失败不能签收",async()=>{
  expect(await fixture().run()).toMatchObject({sheetStatus:"合格",whiteStatus:"合格"});
  for(const change of [
    x=>{x.place.boards[0].partial=true;}, x=>{x.place.boards[0].angles.pop();},
    x=>{delete x.panel.生成标识;},x=>{x.panel.白模清单=hash("old");},
    x=>{x.checked.parts.one.degenerate_faces=1;},x=>{x.checked.lint.clean=false;},
    x=>{x.checked.boolean_approximate=true;},x=>{x.data.源文件.SHA256=hash("old");},
    x=>{x.model.推理实拍=[];},x=>{x.panel.推理实拍=[x.place.photos[1].hash];}
  ]) {
    const f=fixture();change(f);expect((await f.run()).sheetStatus).toBe("待核");
  }
});

test("室内剖视要保留同版完整投影，隐藏构件名称和保留数量须可复核",async()=>{
  const x=fixture();
  x.checked.parts.wall={...x.checked.parts.one};
  const full={路径:"render-背面",SHA256:hash("render-背面")};
  const cut={隐藏构件:["wall"],完整投影:full,保留构件数:1};
  x.data.投影.正面.室内剖视=cut;
  const q=await x.run();
  expect(q.whiteStatus).toBe("合格");
  expect(q.white[0].images[0].title).toBe("正面室内剖视图");
  for (const bad of [null, {...cut,隐藏构件:["absent"]}, {...cut,保留构件数:2},
    {...cut,完整投影:{...full,SHA256:"old"}}, {...cut,完整投影:x.data.投影.正面}]) {
    x.data.投影.正面.室内剖视=bad;
    expect((await x.run()).whiteStatus).toBe("待核");
  }
});

test("局部特征可判退，不能给缺证方向补分或在缺原图、越界时通过",async()=>{
  const x=fixture();
  const item={地点:"001",方向:"背面",实拍:x.place.photos[1].hash,范围:[15,10,75,120],
    实景:"门洞可见",白模:"连续实墙",关键错误:true};
  x.model.局部核对=[item];
  const q=await x.run();
  expect(q.whiteStatus).toBe("判退");
  expect(q.white[0].checks[0]).toMatchObject({role:"留出实拍",critical:true,region:item.范围});
  expect(q.white[0].faces.find(d=>d.direction==="背面").reason).toBe("连续实墙");
  item.关键错误=false;
  delete x.model.逐向.背面;
  expect((await x.run()).white[0]).toMatchObject({status:"待核",measured:4,score:null});
  for(const bad of [{范围:[10,12,150,80]},{实拍:hash("foreign")},{地点:"002"},{关键错误:"否"}]){
    const c=fixture();
    c.model.局部核对=[{...item,...bad}];
    expect((await c.run()).whiteStatus).toBe("待核");
    expect(c.place.errors.join("")).toContain("局部核对");
  }
});

test("即梦局部实拍对照可推翻整板，保留原格和实拍框，不给缺面加分",async()=>{
  const x=fixture();
  const check={方向:"俯视",实拍:x.place.photos[5].hash,范围:[4,5,60,60],
    实景:"两段长屋面",图板:"误画成一片",关键错误:true};
  x.panel.局部核对=[check];
  x.panel.复核说明="屋顶构造有实拍依据，角度未知";
  const r=(await x.run()).sheet[0];
  expect(r).toMatchObject({status:"判退",measured:4,score:null,clarification:x.panel.复核说明});
  expect(r.checks[0]).toMatchObject({role:"推理实拍",critical:true,region:check.范围});
  expect(r.faces.at(-1)).toMatchObject({reason:"误画成一片",region:[560,0,140,140]});
  check.关键错误=false;
  delete x.panel.逐向.俯视.标注;
  expect((await x.run()).sheet[0]).toMatchObject({status:"待核",score:null,measured:4});
  const y=fixture();
  y.panel.局部核对=[{...check,图板:"",白模:"错误字段"}];
  expect((await y.run()).sheetStatus).toBe("待核");
  expect(y.place.errors.join("")).toContain("局部核对");
  const z=fixture();
  z.row.图板=[];
  expect((await z.run()).sheet[0]).toMatchObject({status:"待核",checks:[]});
});

test("重新生成保留旧版，不能把两版不同的合格方向拼成一次通过",async()=>{
  const x=fixture(),newHash=hash("second");
  const b=structuredClone(x.panel);
  b.版本="2";b.上版="1";b.SHA256=newHash;
  x.place.boards.push({...x.place.boards[0],hash:newHash});
  for(const v of Object.values(b.逐向))v.对照图=newHash;
  x.row.图板.push(b);
  delete b.逐向.左侧;
  const first=await x.run();
  expect(first.sheetHash).toBe(x.panel.SHA256);
  expect(first.sheetStatus).toBe("合格");
  delete x.panel.逐向.右侧;
  const next=await x.run();
  expect(next.sheetHash).toBe(newHash);
  expect(next.sheetStatus).toBe("待核");
  expect(next.sheet).toHaveLength(2);
});

test("换片后仍追溯建模原图，未选片及其同机位均不能用于验收",async()=>{
  for (const target of ["model","panel"]) {
    const x=fixture();
    const held={...image(9), view:x.place.photos[1].view};
    x.place._sourcePhotos=[...x.place.photos,held,image(10)];
    (x[target].推理实拍 ??= []).push(held.hash);
    const q=await x.run();
    const result=target==="model"?q.white[0]:q.sheet[0];
    expect(q.white[0].anchored).toBe(true);
    expect(result.cameras.shortfall).toBe(1);
    expect(result.cameras.candidates).not.toContain(x.place.photos[1].hash);
    expect(result.cameras.candidates).not.toContain(held.hash);
    expect(result.cameras.candidates).not.toContain(image(10).hash);
    expect(q.sheetStatus).toBe("待核");
  }
});
