// 江苏大学校园交通管理规定第十七条。计时模式保留原有的固定赛道速度。
export const campusKmh=25;
export function vehicleSpeed(ride,trial,reverse,braking){
 if(braking||!ride)return 0;
 const nominal=ride===2?12:7;
 const speed=trial?nominal:Math.min(nominal,campusKmh/3.6);
 return reverse?speed*.45:speed;
}
