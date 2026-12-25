import { strict as assert } from "node:assert";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { score } from "../../../../../.agents/skills/world-verify-and-refine/scripts/score.mjs";

const service=resolve(import.meta.dir,"../../..");
const data=join(service,"test/dataset");
const read=file=>JSON.parse(readFileSync(file,"utf8"));
const json=name=>read(join(data,name+".json"));
const index=json("索引"), spec=json("评分约定");
const tests=spec.现实清单.flatMap(json);
const key=r=>r.地点+"/"+r.编号;
const mean=xs=>xs.length ? xs.reduce((a,b)=>a+b,0)/xs.length : null;
const present=x=>x!==null;
const marked=x=>x.状态==="通过"||x.状态==="失败";

export function reconcile(checks,observed){
 const expected=new Map(checks.map(t=>[key(t),t]));
 assert.equal(expected.size,checks.length,"基准编号重复");
 const filled=new Map();
 for(const row of observed){
  const id=key(row), test=expected.get(id);
  assert(test&&!filled.has(id),"未登记或重复 "+id);
  for(const [k,v] of Object.entries(test))assert.deepEqual(row[k],v,"预期不一致 "+id+" "+k);
  if(marked(row))assert(row.实测&&String(row.实测).trim(),"缺实测 "+id);
  filled.set(id,row);
 }
 return checks.map(t=>filled.get(key(t))??{...t,状态:"未验证",理由:"缺实测记录"});
}

export function aggregate(rows,field="现实"){
 const groups=score(rows).map(r=>r[field]).filter(g=>g.适用>0);
 const valid=rows.filter(r=>r.状态!=="不适用");
 const measured=valid.filter(marked);
 const parts=Object.fromEntries(spec.维度.map(k=>{
  const points=groups.map(g=>g[k]).filter(present);
  const count=new Set(valid.filter(r=>r.维度===k).map(r=>r.地点)).size;
  return [k,{适用地点:count,已测地点:points.length,平均:mean(points)}];
 }));
 const values=Object.values(parts).map(x=>x.平均).filter(present);
 return {地点:groups.length,适用:valid.length,已测:measured.length,
  通过:measured.filter(r=>r.状态==="通过").length,
  执行覆盖率:valid.length?100*measured.length/valid.length:null,
  维度:parts,样本分:measured.length===valid.length?mean(values):null};
}

export function band(points){
 if(points===null)return null;
 assert(Number.isFinite(points)&&points>=0&&points<=100);
 const matched=spec.档位十分制整数.filter(t=>points>=t/10);
 return matched.length?matched.at(-1)/10:null;
}

export function report(real,model,walks,revision){
 assert.match(revision,/^[0-9a-f]{40}$/);
 real=reconcile(tests,real);
 const geometry=index.地点.flatMap(p=>[
  ...Array.from({length:p.视角},(_,i)=>({地点:p.编号,编号:p.编号+"-"+(i+1),维度:"结构",等级:"C",容差:3})),
  {地点:p.编号,编号:p.编号+"-尺寸",维度:"空间",等级:"C",容差:0.01}]);
 model=reconcile(geometry,model);
 const sites=score([...real,...model]);
 assert.equal(sites.length,index.地点.length);
 const results=index.地点.map(p=>{
  const docs=read(join(data,p.目录,"01-真实资料/资料来源.json"));
  const grades=[...new Set(docs.map(r=>r.等级))].sort();
  const result=sites.find(s=>s.地点===p.编号);
  const gaps=[];
  if(index.待定位.includes(p.编号))gaps.push("未定位至校园");
  if(!grades.includes("A"))gaps.push("待补实拍");
  if(!grades.includes("B"))gaps.push("待补校方资料");
  if(!grades.includes("S"))gaps.push("待实测尺寸与坐标");
  if(!result.现实.适用)gaps.push("暂无可独立打分的现实断言");
  if(!present(result.现实.交互))gaps.push("现实交互待核");
  return {...result,名称:p.名称,证据:grades,待核:gaps,
   失败:[...real,...model].filter(x=>x.地点===p.编号&&x.状态==="失败").map(x=>x.编号)};
 });
 const routes=json("路线").map(r=>{
  const w=walks.find(w=>w.route===r.编号);
  const done=w?.pass&&w.checkpoints.length===r.地点.length*2-1&&w.errors.length===0;
  return {编号:r.编号,名称:r.名称,等级:r.等级,双向连续:done??null,
   距离:w?.length??null,移动帧:w?.frames??null,P50毫秒:w?.msP50??null,P95毫秒:w?.msP95??null,
   经过:w?.checkpoints.map(c=>[c.name,c.hash])??[],异常:w?.errors??[],待核:r.沿途待核.map(f=>f.名称)};
 });
 return {
  版本:revision,约定:spec.版本,地点总数:results.length,
  登记证据:Object.fromEntries(["S","A","B","C"].map(k=>[k,results.filter(r=>r.证据.includes(k)).length])),
  现实样本:aggregate(real),实拍子集:aggregate(real.filter(r=>r.等级==="A")),
  模型:aggregate(model,"模型"),已定位模型均分:mean(results.map(r=>r.模型.综合分).filter(present)),
  全校现实分:null,发布档:null,说明:"本报告为样本测评。路线设施、证据缺口和性能须独立验收，禁止按样本分放行。",
  路线:routes,地点:results
 };
}

if(import.meta.main){
 const [revision,realPath,modelPath,walkPath,out]=process.argv.slice(2);
 if(!out)throw Error("Pass full revision, real.json, model.json, results.json and a fresh report folder");
 const real=read(realPath),model=read(modelPath),summary=report(real,model,read(walkPath),revision);
 mkdirSync(out);
 for(const [name,doc] of [["汇总",summary],["现实明细",reconcile(tests,real)],["模型明细",model]])
  writeFileSync(join(out,name+".json"),JSON.stringify(doc,null,2)+"\n",{flag:"wx"});
 console.log(summary.登记证据,summary.现实样本,summary.已定位模型均分);
}
