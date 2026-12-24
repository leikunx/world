import fs from "node:fs";
const source=fs.readFileSync(process.argv[2],"utf8");
const colors={glass:[.22,.34,.42],tile:[.68,.26,.15],stone:[.84,.8,.72],bronze:[.33,.29,.23],trim:[.96,.94,.89]};
let code=source;
const items={};
for(const [id,color] of Object.entries(colors)){
 code+=`\n_detail_${id} = box(1,1,1) | mat("${id}",color=(${color}),roughness=0.52)\n`;
 items[id]=[];
}
function list(line,key){
 const field=line.split(key+"=[")[1].split("]")[0];
 return [...field.matchAll(/\(([^)]+)\)/g)].map(m=>m[1].split(",").map(Number));
}
for(const line of source.split("\n")){
 if(!line.startsWith("inst("))continue;
 if(/name="(tile_slope|hip_|ridge_|flying_corner)/.test(line)){
 const m=line.match(/^inst\((_[^,]+)/)[1];
 const material=source.split("\n").find(l=>l.startsWith(m+" = "));
 if(material&&!code.includes(m+"_roof = "))code=code.replace(material,material+"\n"+material.replace(m+" = ",m+"_roof = ").replace(/mat\(.+$/, 'mat("terracotta",color=(0.68,0.26,0.15),roughness=0.72)'));
 code=code.replace(line,line.replace(m+",",m+"_roof,"));
 }
 if(!line.startsWith("inst(_m14,")||!line.includes('name="window_'))continue;
 const at=list(line,"at"),rot=list(line,"rot"),size=list(line,"scale");
 for(const [i,[x,y,z]] of at.entries()){
 const [w,d,h]=size[i],a=rot[i][2]*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 function part(id,u,v,r,b,t,l){
 items[id].push([[x+c*u+s*v,y+s*u-c*v,z+r],rot[i],[b,t,l]]);
 }
 part("glass",0,d/2+.009,0,w,.016,h);
 for(const k of [-1,1]){
 part("trim",k*(w/2+.045),.082,0,.11,.14,h+.18);
 part("stone",0,.105,k*(h/2+.065),w+.25,.22,.13);
 }
 part("bronze",0,.075,h*.19,w,.06,.066);
 const n=Math.max(2,Math.ceil(w/.95));
 for(let k=1;k<n;k++)part("bronze",w*(k/n-.5),.075,0,.049,.06,h);
 }
}
for(const [id,parts] of Object.entries(items)){
 if(!parts.length)continue;
 const tuples=i=>parts.map(p=>"("+p[i].map(n=>+n.toFixed(5)).join(",")+")").join(",");
 code+="inst(_detail_"+id+",at=["+tuples(0)+"],rot=["+tuples(1)+"],scale=["+tuples(2)+'],group="Dewang/Details",name="detail_'+id+'")\n';
}
fs.writeFileSync(process.argv[3],code);
