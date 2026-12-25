import { expect, test } from "bun:test";
import { Group } from "three";
import { phaseTwo } from "../phase-two";

import { surface } from "../play";
import { elevation } from "../elevation";

test("phase two has four full courts, a half court and clear paths under hoops and goals",()=>{
  const group=new Group();
  phaseTwo(group);
  const h=surface(group);
  const base=elevation(-933,-349);
  for(const [x,z] of [[-918,-457],[-901,-457],[-884,-457],[-884,-489],[-901,-473]]){
    for(const s of z===-473?[-1]:[-1,1]){
      expect(h(x,z+s*12.425)!-base).toBeCloseTo(5.168,2);
      expect(h(x,z+s*15.14)!-base).toBeGreaterThan(8);
    }
  }
  for(const s of [-1,1]){
    expect(h(-933,-349+s*52.5)!-base).toBeLessThan(.3);
    expect(h(-933+3.72,-349+s*52.5)!-base).toBeCloseTo(2.65,2);
    expect(h(-933,-349+s*32.35)!-base).toBeCloseTo(.23,2);
  }
  for(const [x,z] of [[-926,-445],[-876,-471],[-959,-442],[-948,-443]]) {
    expect(h(x,z)!-base).toBeLessThan(5.2);
    expect(h(x,z)!-base).toBeGreaterThan(4.9);
  }
  for(let i=0;i<=8;i++){
    expect(h(-933+36.5+i*1.22,-349)!-base).toBeCloseTo(.17,2);
  }
});
