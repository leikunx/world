import {test,expect} from "bun:test";
import {discover,snapshot,serve} from "../dataset.mjs";
test("重复发现不重建，原图变化保留旧版",()=>{
 const v=[{id:1,title:"测试",view:[0,0,0,1,0,0],hi:"1.jpg"}];
 const a=discover([],v,()=>"a","2026-01-01");
 expect(discover(a,v,()=>"a","2026-02-01")).toEqual(a);
 const b=discover(a,v,()=>"b","2026-02-01");
 expect(b[0].版本[1].替代版本).toBe(a[0].版本[0].版本号);
 expect(a[0].版本.length).toBe(1);
});
test("规划路线引用可用、沿途设施提级、只提供登记图像",async()=>{
 const data=snapshot();
 expect(data.scenes.length).toBeGreaterThanOrEqual(10);
 expect(data.routes.length).toBeGreaterThanOrEqual(5);
 expect(data.rows.find(x=>x.编号==="V29").等级).toBe("P0");
 const server=serve(0);
 try {
  for(const x of data.rows)for(const kind of ["preview","original"]){
   const res=await fetch(new URL(kind+"/"+x.编号,server.url));
   expect(res.status).toBe(200);
   expect(res.headers.get("Content-Type")).toStartWith("image/");
   await res.arrayBuffer();
  }
  expect((await fetch(new URL("package.json",server.url))).status).toBe(404);
 }finally{server.stop(true)}
});

test("地点清单、相机和本地管理页引用相符",async()=>{
  const {places,report}=snapshot();
  expect(report.错误).toEqual([]);
  expect(report.未登记原件).toEqual([]);
  expect(places.length).toBeGreaterThan(0);
  expect(places.every(p=>p.images.length>=p.视角 && p.视角>=3)).toBe(true);
  const server=serve(0);
  try {
    for(const p of [places[0],places.at(-1)]){
      const res=await fetch(new URL(p.images[0].url,server.url));
      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Type")).toStartWith("image/webp");
      await res.arrayBuffer();
    }
    expect((await fetch(new URL("place/001/9999",server.url))).status).toBe(404);
  }finally{server.stop(true)}
});
