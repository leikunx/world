import {readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const scratch=process.argv[2];
const read=k=>JSON.parse(readFileSync(join(scratch,k+".json")));
const campus=read("campus"),local=read("local");
const groups=new Map();
const push=(key,o)=>{if(!groups.has(key))groups.set(key,[]);groups.get(key).push(o)};
for(const o of campus){
 const n=o.name, prefix=n.split("|")[0].trim();
 if(/^\d{3} /.test(n)){push(n.slice(3).trim()+"-模型"+n.slice(0,3),o);continue}
 if(!n.includes("|")||["地形","边界","路网","慢行","沿街","西山","水岸"].includes(prefix))continue;
 let k=prefix.replace("田径场","运动场");
 if(n.includes("图书馆中轴"))k="一号门中轴";
 if(n.includes("玉带河桥"))k="玉带河桥与引道";
 if(n.includes("停车区"))k="三江楼停车区";
 if(n.includes("花圃"))k="静湖花台";
 if(n.includes("三山楼与讲堂群"))k="讲堂群广场";
 if(k==="中心景观区")k="荷塘栈桥";
 if(k==="图书馆草坪")k+="景观字";
 push(k.replaceAll(" ",""),o)
}
for(const o of campus.filter(o=>/^(字标|标识)/.test(o.name))){
 const center=o.low.map((x,i)=>(x+o.high[i])/2);
 const dist=k=>Math.min(...groups.get(k).map(b=>Math.hypot(...center.map((x,i)=>Math.max(0,b.low[i]-x,x-b.high[i])))));
 const nearest=["一号门","二号门","三江楼","图书馆","体育馆","大礼堂","三山楼","讲堂群","机械工程学院"].sort((a,b)=>dist(a)-dist(b))[0];
 if(dist(nearest)<3)push(nearest,o);
}
const order=["三江楼","图书馆","一号门","一号门中轴","二号门","玉带河桥与引道","三山楼","讲堂群","大礼堂","机械工程学院","梅园","图书馆草坪景观字","西山运动场","东山运动场","三江楼停车区"];
const entries=[...order,...[...groups.keys()].filter(k=>!order.includes(k)).sort()];
const plan=[];
let seq=0;
for(const [i,name] of entries.entries()){
 const objects=groups.get(name);
 if(!objects)throw Error(name);
 const numbered=name.match(/模型(\d+)$/);
 const id=numbered?100+Number(numbered[1]):++seq;
 plan.push({id,name,objects,layer:"campus"});
}
for(let i=1;i<=4;i++){
 const objects=local.filter(o=>o.group.startsWith("0"+i));
 plan.push({id:300+i,name:objects[0].name.replaceAll(" ","")+"入口立面",objects,layer:"local"});
}
for(const p of plan){
 const low=[0,1,2].map(i=>Math.min(...p.objects.map(o=>o.low[i])));
 const high=[0,1,2].map(i=>Math.max(...p.objects.map(o=>o.high[i])));
 const size=low.map((x,i)=>high[i]-x);
 const center=low.map((x,i)=>(high[i]+x)/2);
 const span=Math.hypot(...size);
 const flat=size[2]<.15*Math.max(...size.slice(0,2));
 const poses=[["南向北",0,-1],["北向南",0,1],["西向东",-1,0],["东向西",1,0],["俯视",0,0]];
 if(p.id===6)poses.splice(0,2,["南端斜视",.65,-1,.65],["北端斜视",-.65,1,.65]);
 if(p.layer==="local") poses.splice(0,5,["正向",0,-1],["左斜",-1,-1],["右斜",1,-1],["左高位",-1,-1,1],["右高位",1,-1,1]);
 if(p.id<=15)poses.push(["西南斜视",-1,-1],["东南斜视",1,-1],["东北斜视",1,1]);
 const views=poses.map(([title,x,y,h],j)=>{
   const z=h??(!x&&!y?1:flat?1.25:j>=5?.8:.24);
   const norm=Math.hypot(x,y,z), dir=[x/norm,y/norm,z/norm];
   const right=x||y?[-y/Math.hypot(x,y),x/Math.hypot(x,y),0]:[1,0,0];
   const up=[dir[1]*right[2]-dir[2]*right[1],dir[2]*right[0]-dir[0]*right[2],dir[0]*right[1]-dir[1]*right[0]];
   const extent=v=>v.reduce((sum,n,k)=>sum+Math.abs(n)*size[k],0);
   const height=Math.max(extent(right)*9/16,extent(up))*1.17;
   return {title,dir,right,up,height,eye:center.map((x,k)=>x+dir[k]*span*2)};
 });
 Object.assign(p,{low,high,size,center,span,views});
}
if(new Set(plan.map(p=>p.id)).size!==plan.length)throw Error("duplicate ID");
writeFileSync(join(scratch,"plan.json"),JSON.stringify(plan));
console.log(plan.length,plan.filter(p=>p.id<100).map(p=>[p.id,p.name]));
