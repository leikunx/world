import {test,expect} from "bun:test";
import {TrialRun, trialRecords} from "@libraries/world-actors/trials";

const course={id:"track",origin:{x:0,z:0},width:4,gates:[{x:0,z:10},{x:0,z:20}]};

test("计时从移动开始，跨帧穿门，碰撞罚时，计分不串校",()=>{
 const trial=new TrialRun(course);
 trial.step(1,course.origin,0,0);
 expect(trial.elapsed).toBe(0);
 trial.step(1,{x:0,z:11},0,11,1);
 trial.step(1,{x:0,z:21},0,10);
 expect(trial.result().time).toBe(3900);
 expect(trial.result().centers).toBe(2);
 const desc=Object.getOwnPropertyDescriptor(globalThis,"localStorage");
 const storage=new Map();
 try{
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}});
  const records=trialRecords("world-ujs");
  expect(records.recordRun(course,trial.result())).toBe("record");
  expect(records.personalBest(course)).toEqual(trial.result());
  expect(trialRecords("world-xmu").personalBest(course)).toBeUndefined();
 }finally{
  if(desc)Object.defineProperty(globalThis,"localStorage",desc);else delete globalThis.localStorage;
 }
});

test("泊车必须停稳，飞行高度偏差超限不计入过门",()=>{
 const drive=new TrialRun({...course,id:"drive",gates:[course.gates[0]]});
 drive.step(.5,{x:0,z:10},0,4);
 expect(drive.finished).toBe(false);
 drive.step(.33,{x:0,z:10},0,0);
 expect(drive.finished).toBe(true);
 const fly=new TrialRun({...course,id:"flight",gates:[{x:0,z:10,altitude:48}]});
 fly.step(.5,{x:0,z:12},12,24);
 expect(fly.missed).toBe(true);
 expect(fly.finished).toBe(false);
});
