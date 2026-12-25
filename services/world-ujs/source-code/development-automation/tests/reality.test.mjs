import { test,expect } from "bun:test";
import { snapshot } from "../dataset.mjs";
import { aggregate,band,reconcile,report } from "./reality-report.mjs";
import { readFileSync } from "node:fs";
import { join,resolve } from "node:path";
const root=resolve(import.meta.dir,"../../..");
const folder=join(root,"test/dataset");
const read=(...paths)=>JSON.parse(readFileSync(join(...paths),"utf8"));
const dataset=name=>read(folder,name+".json");
const baseline=name=>read(root,"not-code/验收/558e9c8a",name+".json");

test("档位使用未舍入值，没有 75 分档",()=>{
 for(const [x,y] of [[null,null],[59.99999,null],[60,60],[73,70],[75,70],[85,85],[87,87],[90,90],
  [98.99999,98],[99.099999,99],[99.1,99.1],[99.89999,99.8],[99.9,99.9],[100,99.9]])expect(band(x)).toBe(y);
});

test("留在分母的漏测和重复、篡改、遗漏证据",()=>{
 const cases=dataset("断言清单").slice(0,2);
 const passed={...cases[0],状态:"通过",实测:"测试样本"};
 const result=aggregate(reconcile(cases,[passed]));
 expect(result.执行覆盖率).toBe(50);
 expect(result.样本分).toBe(null);
 for(const bad of [[passed,passed],[{...passed,等级:"C"}],[{...passed,实测:null}],[{...passed,阈值:"任意"}]]){
  expect(()=>reconcile(cases,bad)).toThrow();
 }
});

test("历史测评与冻结的全量断言一致，未测完不得用局部分放行",()=>{
 const old=baseline("汇总"),real=baseline("现实明细"),model=baseline("模型明细");
 const r=report(real,model,[],old.版本);
 // The evidence inventory grows independently of the frozen release.
 expect(old.登记证据).toEqual({S:0,A:12,B:68,C:197});
 const frozen=readFileSync(join(root,"not-code/验收/558e9c8a/汇总.json"),"utf8").replaceAll("\r\n","\n");
 expect(new Bun.CryptoHasher("sha256").update(frozen).digest("hex"))
  .toBe("a3b3642778062f079ae334beba3317a933fbc630e20a348f62040956ed3fb6dd");
 const scores=({证据,待核,...rest})=>rest;
 expect(r.地点.map(scores)).toEqual(old.地点.map(scores));
 for(const [i,p] of old.地点.entries()){
  for(const k of p.证据)expect(r.地点[i].证据).toContain(k);
  for(const gap of r.地点[i].待核)expect(p.待核).toContain(gap);
 }
 expect(r.现实样本).toEqual(old.现实样本);
 expect(r.模型).toEqual(old.模型);
 expect(r.模型.样本分).toBe(null);
 expect(r.全校现实分).toBe(null);
 expect(r.发布档).toBe(null);
 expect(Object.keys(dataset("复测机位").routes).sort()).toEqual(Object.keys(baseline("机位记录").机位).sort());
 const saved=baseline("机位记录").机位;
 for(const item of real.filter(r=>r.等级==="A")){
  expect(saved[item.机位].摘要).toMatch(/^[a-f0-9]{64}$/);
 }
 const {places,baseline:summary,report:issues}=snapshot();
 expect(summary.登记证据).toEqual(old.登记证据);
 expect(issues.登记证据).toEqual(r.登记证据);
 expect(places.filter(x=>x.sources.some(r=>r.等级==="A"))).toHaveLength(r.登记证据.A);
 expect(issues.补证明细.map(p=>p.待核)).toEqual(r.地点.map(p=>p.待核));
 expect(places.find(x=>x.编号==="012").baseline.待核).toContain("待补实拍");
 expect(issues.补证明细.find(x=>x.编号==="012").待核).not.toContain("待补实拍");
 expect(issues.补证明细).toHaveLength(places.length);
 expect(places.find(p=>p.编号==="004").failures.length).toBeGreaterThanOrEqual(2);
});

test("所有公开资料双向登记，五条路线的分段方向、端点和优先级一致",()=>{
 const index=dataset("索引");
 const places=new Map(index.地点.map(p=>[p.编号,p.目录]));
 const registry=new Map(index.资料清单.map(v=>[v.路径,v]));
 const actual=new Map();
 for(const [pid,path] of places){
  const list=read(folder,path,"01-真实资料/资料来源.json");
  expect(new Set(list.map(x=>x.编号)).size).toBe(list.length);
  for(const r of list.filter(r=>r.路径?.includes("校方公开资料/"))){
   const entry=registry.get(r.路径);
   expect(entry.摘要).toBe(r.摘要);
   expect(entry.等级).toBe(r.等级);
   if(!actual.has(r.路径))actual.set(r.路径,[]);
   actual.get(r.路径).push(pid);
  }
 }
 for(const r of registry.values()){
  expect(r.分类).toBeTruthy();
  if(!r.路径.includes("校方公开资料/"))continue;
  expect(actual.get(r.路径)?.sort()).toEqual(r.地点);
  const bytes=readFileSync(join(root,r.路径));
  expect(bytes.length).toBe(r.字节);
  expect(new Bun.CryptoHasher("sha256").update(bytes).digest("hex")).toBe(r.摘要);
 }
 const plan=dataset("步行复测");
 const routes=dataset("路线");
 expect(plan.路线.length).toBe(routes.length);
 for(const r of routes){
  const path=plan.路线.find(p=>r.编号===p.编号).分段;
  expect(path.map(s=>s.起点).concat(path.at(-1).终点)).toEqual(r.地点);
  for(const [i,v] of path.entries()){
   expect(v.终点).toBe(r.地点[i+1]);
   if(i)expect(v.路点[0]).toEqual(path[i-1].路点.at(-1));
  }
  expect(r.沿途待核.every(x=>x.等级<=r.等级)).toBe(true);
 }
});

test("到达补测保留初版 96 个分段路点顺序，实走延伸至外门和实际停车带",()=>{
 const before=dataset("步行复测"),after=dataset("室外到达复测");
 expect(after.终点半径).toBe(before.终点半径);
 const original=dataset("路线");
 expect(after.路线.map(r=>r.编号)).toEqual(original.map(r=>r.编号));
 const points=r=>r.分段.flatMap(s=>s.路点.slice(1));
 for(const [i,route] of after.路线.entries()){
  const parts=route.分段;
  expect(parts.map(s=>s.起点).concat(parts.at(-1).终点)).toEqual(original[i].地点);
  expect(parts[0].路点[0]).toEqual(before.路线[i].分段[0].路点[0]);
  for(const [j,s] of parts.entries()){
   if(j)expect(s.路点[0]).toEqual(parts[j-1].路点.at(-1));
   expect(s.终点).toBe(original[i].地点[j+1]);
  }
  for(const id of original[i].地点)expect(after.观察点[id]).toHaveLength(3);
  const expected=points(before.路线[i]);
  let cursor=0;
  for(const [x,y] of points(route)){
   const p=expected[cursor];
   if(p&&x===p[0]&&y===p[1])cursor++;
  }
  expect(cursor).toBe(expected.length);
 }
 expect(before.路线.flatMap(points)).toHaveLength(96);
});

test("验收报告可复算并与当前历史目录及独立通行记录一致",()=>{
 const {history,places}=snapshot();
 const entries=history.map(r=>r.版本.slice(0,8));
 expect(entries[0]).toBe("558e9c8a");
 expect(entries).toContain("a96503c1");
 for(const [i,id] of entries.entries()){
  const get=name=>read(root,"not-code/验收",id,name+".json");
  const result=get("汇总"),real=get("现实明细"),model=get("模型明细");
  expect(history[i].现实样本).toEqual(aggregate(reconcile(dataset("评分约定").现实清单.flatMap(dataset),real)));
  expect(history[i].实拍子集).toEqual(aggregate(real.filter(v=>v.等级==="A")));
  expect(result.模型).toEqual(aggregate(model,"模型"));
  expect(result.全校现实分).toBe(null);
  expect(result.发布档).toBe(null);
  expect(places.flatMap(p=>p.history[i].failures)).toHaveLength(real.filter(x=>x.状态==="失败").length);
  if(i===0)continue;
  const check=get("通行与性能");
  expect(check.版本).toBe(result.版本);
  expect(check.最大文件字节).toBeLessThan(100000);
  expect(Object.keys(check.客户端摘要)).toHaveLength(check.客户端文件数);
  expect(check.路线复核.map(x=>x.移动帧)).toEqual(result.路线.map(r=>r.移动帧));
  expect(result.路线.every(r=>r.双向连续)).toBe(true);
  expect(check.楼梯).toHaveLength(12);
  expect(check.通道["005"].concat(check.通道["006"])).toHaveLength(9);
  expect([...check.楼梯,...Object.values(check.通道).flat()].every(v=>v.pass&&!v.errors.length)).toBe(true);
  const supplement=get("补照复查");
  const cases=dataset("优先路线补照");
  expect(supplement.约定).toBe(cases.版本);
  expect(supplement.记录.map(r=>r.版本)).toEqual([history[0].版本,result.版本]);
  for(const [j,obs] of supplement.记录.entries()){
   const views=(j?get:baseline)("机位记录").机位;
   const details=reconcile(cases.断言,obs.明细);
   expect(aggregate(details).通过).toBe(obs.通过);
   expect(aggregate(details).已测).toBe(cases.断言.length);
   for(const r of details)expect(r.游戏画面).toBe(views[r.机位].摘要);
  }
 }
});
