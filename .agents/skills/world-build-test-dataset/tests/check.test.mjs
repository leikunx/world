import { test, expect } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, unlinkSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { check } from "../scripts/check.mjs";

test("区分独立机位、重复方向、未知证据和缺图", () => {
  const service = mkdtempSync(join(tmpdir(), "world-place-"));
  try {
    const base = join(service, "test/dataset");
    const place = join(base, "001-示例楼");
    function put(path, data) {
      mkdirSync(dirname(path), {recursive:true});
      writeFileSync(path, JSON.stringify(data));
    }
    put(join(place,"README.md"),"合成测试");
    put(join(place,"地点.json"),{编号:"001",名称:"示例楼",位置:null,类型:"教学楼",坐标系:"局部"});
    const sources = join(place,"01-真实资料/资料来源.json");
    put(sources,[{编号:"原件",等级:"C",路径:"model.blend"}]);
    put(join(service,"model.blend"),"fixture");
    for (let i=0;i<3;i++) {
      const dir = join(place,"02-标准视图",["01-正面","02-背面","03-侧面"][i]);
      put(join(service,i+".webp"),"fixture");
      put(join(dir,"相机参数.json"),{位置:[[0,-1,0],[0,1,0],[1,0,0]][i],目标:[0,0,0],
        上方向:[0,0,1],投影:"透视",垂直视野度:60,分辨率:[800,600]});
      put(join(dir,"特征描述.json"),{观察点:["窗格"],参考图:[{来源:"原件",路径:i+".webp"}]});
      put(join(dir,"验收标准.json"),[{编号:String(i),维度:"结构",来源:"原件",预期:"两排窗"}]);
    }
    expect(check(base)[0].视角).toBe(3);
    const camera = join(place,"02-标准视图/03-侧面/相机参数.json");
    put(camera,{位置:[0,-1,0],目标:[0,2,0],上方向:[0,0,1],投影:"透视",垂直视野度:45,分辨率:[800,600]});
    expect(check(base)[0].缺口).toContain("不足");
    put(sources,[{编号:"原件",等级:"E"}]);
    expect(check(base)[0].缺口).toContain("01-正面");
    put(sources,[{编号:"原件",等级:"C",路径:"model.blend"}]);
    unlinkSync(join(service,"0.webp"));
    expect(check(base)[0].缺口).toContain("0.webp");
  } finally {
    rmSync(service,{recursive:true,force:true});
  }
});
