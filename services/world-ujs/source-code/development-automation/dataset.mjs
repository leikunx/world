import { readdirSync, readFileSync, existsSync, writeFileSync, renameSync, realpathSync } from "node:fs";
import { resolve, join, sep } from "node:path";
import { createHash } from "node:crypto";


const service = resolve(import.meta.dir, "../..");
const base = join(service, "test/dataset");
const resources = join(service, "not-code/resources");
const read = name => JSON.parse(readFileSync(join(base, name + ".json"), "utf8"));
const optional = (name, fallback) => existsSync(join(base, name + ".json")) ? read(name) : fallback;
const digest = data => createHash("sha256").update(data).digest("hex");

export function discover(old, views, load, date) {
  const rows = structuredClone(old);
  const ids = new Set();
  for (const v of views) {
    if (!Number.isInteger(v.id) || ids.has(v.id) || !/^[^/\\]+\.jpg$/i.test(v.hi) ||
        !v.title || v.view?.length !== 6 || !v.view.every(Number.isFinite)) throw Error("无效机位");
    ids.add(v.id);
    const key = "V" + String(v.id).padStart(2,"0");
    let row = rows.find(r => r.编号 === key);
    if (!row) {
      row = {编号:key,名称:v.title,状态:"待复核",等级:"P2",版本:[]};
      rows.push(row);
    }
    const data = {原图:v.hi,标题:v.title,特征:v.detail,预览参数:v.view,帧:v.frame,摘要:digest(load(v.hi))};
    const hash = digest(JSON.stringify(data));
    const prev = row.版本.at(-1);
    if (prev?.版本号 !== hash) row.版本.push({...data,版本号:hash,替代版本:prev?.版本号 ?? null,
      证据等级:"C",拍摄日期:null,适用起止:[null,null],采集日期:date,最后核实日期:null});
  }
  return rows;
}

function sync() {
  const html = readFileSync(join(resources,"快速预览.html"),"utf8");
  const views = JSON.parse(html.match(/^const data=(\[.*\]);?\r?$/m)?.[1] ?? "null");
  const rows = discover(optional("候选地点",[]),views,name => readFileSync(join(resources,name)),new Date().toISOString().slice(0,10));
  const path = join(base,"候选地点.json");
  const json = JSON.stringify(rows,null,2)+"\n";
  if (!existsSync(path) || readFileSync(path,"utf8") !== json) {
    writeFileSync(path+".tmp",json,{flag:"wx"});
    renameSync(path+".tmp",path);
  }
  console.log(rows.length+" 条机位线索，未改动正式索引");
}

export function snapshot() {
  const rows = read("候选地点"), routes = read("候选路线"), roles = read("用户角色"), scenes = read("日常场景");
  for (const group of [rows,routes,roles,scenes]) {
    if (new Set(group.map(x=>x.编号)).size !== group.length) throw Error("重复编号");
  }
  for (const s of scenes) {
    if (!roles.some(r=>r.编号===s.角色) || !routes.some(r=>r.编号===s.路线)) throw Error("场景断点 "+s.编号);
  }
  for (const r of routes) {
    if (r.地点.some(id=>!rows.some(x=>x.编号===id))) throw Error("路线断点 "+r.编号);
    for (const f of r.沿途待核) if (f.等级 > r.等级) throw Error("沿途设施等级不足 "+f.名称);
  }
  for (const x of rows) {
    x.等级 = [x.等级,...routes.filter(r=>r.地点.includes(x.编号)).map(r=>r.等级)].sort()[0];
  }
  const index = optional("索引",{地点:[]});
  const files = new Map();
  const sourceByPath = new Map((index.资料清单||[]).map(row=>[row.路径,row]));
  const reports=["558e9c8a","a96503c1","e6f93e46","8dae3989","5b174dfd","4008d8d9"].map(id=>{
    const dir=join(service,"not-code/验收",id);
    const report=name=>JSON.parse(readFileSync(join(dir,name+".json"),"utf8"));
    const {版本,约定,现实样本,实拍子集,登记证据,地点}=report("汇总");
    if(!版本.startsWith(id))throw Error("报告编号不符 "+id);
    const issues=report("现实明细").filter(r=>r.状态==="失败");
    const byId=new Map(地点.map(p=>[p.地点,{...p,failures:issues.filter(r=>r.地点===p.地点)
      .map(r=>[r.编号,r.预期,r.实测])}]));
    return {summary:{版本,约定,现实样本,实拍子集,登记证据},byId};
  });
  const baseline=reports[0].summary;

  const places = index.地点.map(p => {
    const folder = join(base,p.目录,"02-标准视图");
    const images = [];
    if (existsSync(folder) && folder.startsWith(base+sep)) {
      for (const dir of readdirSync(folder).sort()) {
        for (const kind of ["独立视图","环境参考图"]) {
          const file = join(folder,dir,kind+".webp");
          if (!existsSync(file)) continue;
          const url = "/place/"+p.编号+"/"+images.length;
          files.set(url,file);
          images.push({url,title:dir+" · "+kind});
        }
      }
    }
    const sources=JSON.parse(readFileSync(join(base,p.目录,"01-真实资料/资料来源.json"),"utf8"))
      .filter(x=>x.等级!=="C").map(r=>({...r,分类:sourceByPath.get(r.路径)?.分类}));
    const history=reports.map(r=>r.byId.get(p.编号));
    const original=history[0];
    const requirements={"待补实拍":"A","待补校方资料":"B","待实测尺寸与坐标":"S"};
    const gaps=(original?.待核??["无基线记录"]).filter(g=>!sources.some(r=>r.等级===requirements[g]));
    return {...p,images,sources,gaps,history,baseline:original,failures:original.failures};
  });
  const registered = new Set((index.资料清单 || []).map(row => row.路径));
  const unused = readdirSync(resources,{recursive:true,withFileTypes:true})
    .filter(f=>f.isFile()).map(f=>join(f.parentPath,f.name).slice(service.length+1).split(sep).join("/"))
    .filter(path=>!registered.has(path));
  const report = {
    资料总数:registered.size+unused.length,未登记原件:unused,
    机位检查:places.map(p=>({地点:p.目录,视角:p.视角})),
    错误:places.filter(p=>p.images.length<p.视角).map(p=>"图片不足 "+p.目录),
    待补:[...(index.待定位||[]).map(id=>"待定位 "+id),...unused.map(path=>"待登记 "+path)]
  };
  report.补证明细=places.map(p=>({编号:p.编号,名称:p.名称,待核:p.gaps}));
  report.登记证据=Object.fromEntries(["S","A","B","C"].map(k=>[k,
    places.filter(p=>k==="C"?p.images.length>0:p.sources.some(r=>r.等级===k)).length]));
  const data = {rows,routes,roles,scenes,report,index,places,baseline,history:reports.map(r=>r.summary)};
  Object.defineProperty(data,"files",{value:files});
  return data;
}

export function serve(port=3068) {
  const data = snapshot();
  return Bun.serve({hostname:"127.0.0.1",port,fetch(req) {
    const path = new URL(req.url).pathname;
    if (data.files.has(path)) {
      const file=realpathSync(data.files.get(path));
      if(file.startsWith(realpathSync(base)+sep)) return new Response(Bun.file(file));
    }
    if (path==="/") return new Response(Bun.file(join(import.meta.dir,"dataset.html")));
    if (path==="/data") return Response.json(data,{headers:{"Cache-Control":"no-store"}});
    const m = path.match(/^\/(preview|original)\/(V\d+)$/);
    const row = m && data.rows.find(x=>x.编号===m[2]);
    if (row) {
      const file = m[1]==="preview" ? "viewer-data/"+Number(m[2].slice(1))+".webp" : row.版本.at(-1).原图;
      const path = join(resources,file);
      if (/\.(jpg|webp)$/i.test(file) && existsSync(path) && realpathSync(path).startsWith(realpathSync(resources)+sep))
        return new Response(Bun.file(path));
    }
    return new Response("未找到",{status:404});
  }});
}

if (import.meta.main) {
  sync();
  if (!process.argv.includes("--discover")) console.log(serve().url.href);
}
