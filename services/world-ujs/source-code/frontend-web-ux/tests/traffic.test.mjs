import { test,expect } from "bun:test";
import { vehicleSpeed } from "../traffic.js";

test("日常校内驾驶和摩托限速，保留独立计时赛道和制动",()=>{
 for(const [ride,top] of [[1,7],[2,12]]){
  for(const trial of [true,false]){
   for(const reverse of [true,false]){
    const kmh=vehicleSpeed(ride,trial,reverse,false)*3.6;
    expect(kmh).toBeCloseTo((trial?top*3.6:25)*(reverse ? .45 : 1),10);
    expect(vehicleSpeed(ride,trial,reverse,true)).toBe(0);
   }
  }
 }
 expect(vehicleSpeed(0,false,false,false)).toBe(0);
});
