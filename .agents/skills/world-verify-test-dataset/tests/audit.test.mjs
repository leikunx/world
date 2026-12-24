import {test, expect} from "bun:test";
import {mkdtempSync, mkdirSync, writeFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join, dirname} from "node:path";
import {audit} from "../scripts/audit.mjs";

test("从文件线索渐进建库，识别断点和循环", () => {
  const root = mkdtempSync(join(tmpdir(),"world-audit-"));
  const base = join(root,"test/dataset");
  function put(path, data) {
    mkdirSync(dirname(path), {recursive:true});
    writeFileSync(path,JSON.stringify(data));
  }
  try {
    const image = "not-code/resources/02_三江楼.jpg";
    put(join(root,image),"fixture");
    expect(audit(root).候选线索).toEqual([{线索:"三江楼",来源:image}]);
    const run = args => Bun.spawnSync([process.execPath,join(import.meta.dir,"../scripts/audit.mjs"),root,...args]).exitCode;
    expect(run([])).toBe(0);
    expect(run(["--strict"])).toBe(1);
    const row = {路径:image,地点:["001"]};
    const index = {地点:[{编号:"001",目录:"001-三江楼"},{编号:"002",目录:"002-广场"}],资料清单:[row,row]};
    put(join(base,"索引.json"),index);
    for (const p of index.地点) put(join(base,p.目录,"地点.json"),{
      编号:p.编号,名称:p.目录.slice(4),类型:"地点",位置:null,坐标系:"局部",父地点:p.编号==="001"?"002":"001"
    });
    put(join(base,"坐标系统.json"),{版本:"v1"});
    put(join(base,"路线.json"),[{编号:"R1",地点:["001","003"],坐标版本:"v2"}]);
    const result = audit(root);
    expect(result.未登记原件).toEqual([]);
    for (const reason of ["父地点循环","路线断点","坐标版本不符","重复资料"]) {
      expect(result.错误.join()).toContain(reason);
    }
    expect(run([])).toBe(1);
    put(join(base,"索引.json"),{...index,资料清单:[row]});
    put(join(base,"001-三江楼","地点.json"),{编号:"001",名称:"三江楼",类型:"楼",位置:null,坐标系:"局部"});
    put(join(base,"路线.json"),[{编号:"R1",地点:["001","002"],坐标版本:"v1"}]);
    expect(audit(root).错误).toEqual([]);
  } finally {
    rmSync(root,{recursive:true,force:true});
  }
});
