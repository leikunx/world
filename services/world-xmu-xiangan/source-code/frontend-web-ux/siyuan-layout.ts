import sites from "./sites.json";

const site=sites.find(s=>s.id===-1)!;
// map2409 shows a landscaped island opposite the crescent planting.
export const circle={x:site.x+4,z:site.z+72,radius:12,width:10};
export const circleRoute=Array.from({length:65},(_,i)=>{
  const a=i*Math.PI/32;
  return [circle.x+circle.radius*Math.cos(a),circle.z+circle.radius*Math.sin(a)];
});
export const diningHall={x:site.x+15,z:site.z-4,yaw:.38,baseX:site.x,baseZ:site.z};
export function diningApproach(distance:number){
  return {
    x:diningHall.x+distance*Math.sin(diningHall.yaw),
    z:diningHall.z+distance*Math.cos(diningHall.yaw),
  };
}
