import { test, expect, afterEach } from "bun:test";
import { join } from "node:path";
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { checkBatches, metrics, plan } from "../scripts/review-batches.mjs";

const cleanup = [];
afterEach(() => { for (const path of cleanup.splice(0)) rmSync(path, {recursive:true,force:true}); });

async function fixture(count=3) {
  const root = mkdtempSync(join(tmpdir(), "world-batch-"));
  cleanup.push(root);
  const rows = [];
  for (let n=1;n<=count;n++) {
    const path = n + ".png";
    writeFileSync(join(root,path), await new Bun.Image(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFAAH/2y+WAAAAAElFTkSuQmCC","base64")).resize(n,2).png().bytes());
    rows.push({键:"图"+n, 路径:path, 候选:["001"], 授权:"不随任务传递"});
  }
  const folder = join(root,"tasks");
  const read = path => JSON.parse(readFileSync(join(folder,path), "utf8"));
  const send = (name,data) => writeFileSync(join(folder,"结果",name+".json"),JSON.stringify(data));
  return {root, folder, rows, read, send, check:()=>checkBatches(root,folder)};
}

const photo = (键, 地点="001") => ({键, 地点, 影像类型:"地面实拍", 主体可辨:true,
  视角组:"门外", 方位:"正面", 取景:"主体",
  AI判读:{站位:"门外",朝向:"门厅",俯仰:"平视",可见内容:"门柱",遮挡:"无",可信度:"高"}});

test("按内容去重，独立保留出处与多主体，常规分派按批量及并发上限执行", async () => {
  const {root,folder,rows,read,send,check} = await fixture();
  writeFileSync(join(root,"转载.png"),readFileSync(join(root,"1.png")));
  rows.push({键:"转载",路径:"转载.png",候选:["002"]});
  expect(await plan(root,rows,folder,{size:2,limit:1})).toEqual({原始条目:4,独立图片:3,相同内容:1,批次:2,建议并发:1});
  expect(read("001.json")).toEqual([{键:"图1",路径:"1.png",候选:["001","002"]}]);
  expect(read("清单.json").分批["001.json"][0].来源).toHaveLength(2);
  send("001",[photo("图1"),photo("图1","002")]);
  send("002",[photo("图2"),photo("图3")]);
  expect(check().统计).toMatchObject({已判读:3,待复核:0,待补:0,错误:0});
  await expect(plan(root,rows,folder)).rejects.toThrow("新的任务目录");
  writeFileSync(join(root,"转载.png"),"已改变");
  expect(check().待补.map(r=>r.键)).toEqual(["图1"]);
});

test("只列出中断缺图及异常，拒绝跨批、漏字段、重复、无效结果", async () => {
  const {root,folder,rows,send,check} = await fixture(5);
  await plan(root,rows,folder,{size:3});
  send("001",[photo("图1"),photo("图3")]);
  send("002",[photo("图3","005"),photo("图4"),photo("图4"),{...photo("图5"),AI判读:{}}]);
  const report=check();
  expect(report.待补.map(r=>r.键)).toEqual(["图2","图4","图5"]);
  expect(report.错误).toHaveLength(3);
  expect(report.待复核.map(i=>i.键)).toEqual(["图3"]);
  send("001",[photo("图1"), {...photo("图2"),主体可辨:false,说明:"遮挡"}]);
  send("002",[photo("图3"),photo("图4"),{...photo("图5"),复核原因:"同名楼"}]);
  expect(check().待复核.map(i=>i.键)).toEqual(["图2","图5"]);
  send("002",{});
  expect(check().待补).toHaveLength(3);
});

test("最大并行不重复派工，不为小任务凑数。损坏、越界与摘要错误在派工前阻止", async () => {
  const {root,folder,rows} = await fixture();
  expect((await plan(root,rows,folder,{limit:32,maximize:true})).建议并发).toBe(3);
  const target = join(root,"new");
  writeFileSync(join(root,"bad.png"),"bad");
  symlinkSync(tmpdir(),join(root,"outside"));
  for (const row of [{路径:"bad.png"},{路径:"../bad.png"},{路径:"outside"},{SHA256:"wrong"},{候选:[1]}]) {
    await expect(plan(root,[{...rows[0],...row}],target)).rejects.toThrow();
  }
  await expect(plan(root,[rows[0],rows[0]],target)).rejects.toThrow("唯一键");
  await expect(plan(root,rows,target,{size:0})).rejects.toThrow("正整数");
});

test("采用数、返工与用量只用可核记录，没有用量或分母就留空", () => {
  const record={采用地点:["001","001","002"],返工图片:["图1","图1"]};
  const calc=delta=>metrics({...record,...delta},new Set(["001","002"]),new Set(["图1"]));
  expect(calc({})).toEqual({采用地点:2,返工图片:1,每个采用地点Token:null});
  expect(calc({总Token:9,用量来源:"测试样例"}).每个采用地点Token).toBe(4.5);
  expect(calc({总Token:9,用量来源:"测试样例",采用地点:[]}).每个采用地点Token).toBeNull();
  expect(()=>calc({总Token:9})).toThrow();
  expect(()=>calc({采用地点:["003"]})).toThrow();
});

test("无法定位的原图可以保留未知，不得用空编号漏掉已有候选", async () => {
  const {root,folder,rows,send,check} = await fixture(2);
  rows[0].候选 = [];
  await plan(root,rows,folder);
  send("001",rows.map(r=>({...photo(r.键,null),主体可辨:false,说明:"门额全遮"})));
  const result=check();
  expect(result.待补.map(r=>r.键)).toEqual(["图2"]);
  expect(result.待复核.map(r=>r.键)).toEqual(["图1"]);
});

test("复用只取同服务已核对的逐图结果，多主体不丢失，争议仍需复核", async () => {
  const {root,folder,rows,send,check} = await fixture(2);
  await plan(root,rows,folder);
  send("001",[photo("图1"),photo("图1","002"),photo("图2")]);
  const next = join(root,"next");
  await expect(plan(root,rows,next,{reuse:folder})).rejects.toThrow();
  check();
  expect(await plan(root,rows,next,{reuse:folder,maximize:true})).toMatchObject({
    批次:0,建议并发:0,复用判读:2,需分派:0,
  });
  expect(existsSync(join(next,"001.json"))).toBe(false);
  const result = checkBatches(root,next);
  expect(result.统计).toMatchObject({已判读:2,待补:0,待复核:1,错误:0});
  expect(result.待复核[0].原因).toEqual(["新增关联 002"]);
  const other = await fixture(2);
  await expect(plan(other.root,other.rows,other.folder,{reuse:next})).rejects.toThrow("同一服务");
});

test("改图、候选、判读版本、结果或缺行时只重派受影响的原图", async () => {
  const {root,folder,rows,send,check} = await fixture(6);
  await plan(root,rows,folder);
  const output = rows.slice(0,5).map(r=>photo(r.键));
  send("001",output);
  check();
  writeFileSync(join(root,rows[0].路径),await new Bun.Image(readFileSync(join(root,rows[0].路径))).resize(26,9).png().bytes());
  rows[1].候选 = ["002"];
  rows[2].判读版本 = "新定位依据";
  output[3].方位 = "右前";
  send("001",output);
  const next = join(root,"next");
  expect(await plan(root,rows,next,{reuse:folder})).toMatchObject({复用判读:1,需分派:5,批次:1});
  const result = checkBatches(root,next);
  expect(result.待补.map(row=>row.键)).toEqual(["图1","图2","图3","图4","图6"]);
  expect(Object.keys(result.已核摘要)).toEqual(["图5"]);
});

test("增量工作量只计新派图片，修改复用结果不能借再次核对沿用", async () => {
  const {root,folder,rows,send,check} = await fixture(3);
  rows[2].候选 = ["003"];
  await plan(root,rows.slice(0,2),folder);
  send("001",[photo("图1"),photo("图2")]);
  check();
  const next = join(root,"next");
  await plan(root,rows,next,{reuse:folder});
  const put = (file,data)=>writeFileSync(join(next,file),JSON.stringify(data));
  put("结果/001.json", [photo("图3","003")]);
  for (const sample of [{采用地点:["001"],返工图片:[]},{采用地点:["003"],返工图片:["图1"]}]) {
    put("采用.json", sample);
    expect(()=>checkBatches(root,next)).toThrow("未匹配");
  }
  put("采用.json", {采用地点:["003"],返工图片:[],总Token:20,用量来源:"测试样例"});
  expect(checkBatches(root,next).统计).toMatchObject({已判读:3,采用地点:1,每个采用地点Token:20});
  put("结果/000.json", [{...photo("图1"),方位:"右侧"},photo("图2")]);
  const altered = checkBatches(root,next);
  expect(altered.错误.join()).toContain("复用结果已变");
  expect(altered.待补.map(item=>item.键)).toEqual(["图1"]);
  const again = join(root,"again");
  expect(await plan(root,rows,again,{reuse:next})).toMatchObject({复用判读:2,需分派:1});
  expect(checkBatches(root,again).待补.map(item=>item.键)).toEqual(["图1"]);
});
