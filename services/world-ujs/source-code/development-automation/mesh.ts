import { decodeMesh, xyScale, zScale } from "../frontend-web-ux/mesh";
import { gunzipSync } from "node:zlib";

const digest=(data:Uint8Array)=>new Bun.CryptoHasher("sha256").update(data).digest("hex");

export async function sourceGeometry(bytes:Uint8Array,n:number){
  const meta=await Bun.file("models/campus-geometry.json").json();
  const offsets=gunzipSync(await Bun.file("models/campus-details.bin.gz").bytes());
  if(meta.version!==2||meta.xyScale!==xyScale||meta.zScale!==zScale||meta.triangles!==n||
     offsets.length<6*n||digest(bytes)!==meta.viewer||digest(offsets)!==meta.residuals)
    throw Error("Regenerate mesh precision from Blender before building");
  const xyz=new Int32Array(9*n);
  const temp=new Int16Array(9);
  for(let i=0;i<n;i++)for(let k=0;k<9;k++){
    const j=2*k*n+i;
    temp[k]=bytes[j]+256*bytes[j+n]+(k>=3?temp[k%3]:0);
    const offset=offsets[3*i+Math.floor(k/3)];
    if(offset>48)throw Error("Invalid XY residual");
    xyz[9*i+k]=k%3===2 ? temp[k] : (temp[k]*7+(k%3===0?Math.floor(offset/7):offset%7)-3);
  }
  const colors=offsets.subarray(3*n,6*n);
  const exact=new Map<number,Float32Array>();
  const floats=offsets.subarray(6*n);
  const coords=new Float32Array(floats.buffer.slice(floats.byteOffset,floats.byteOffset+floats.length));
  const sorted=meta.groups.toSorted((a:{start:number},b:{start:number})=>a.start-b.start);
  let end=0;
  for(const {name,start,count,floatStart} of sorted){
    if(start!==end||!Number.isSafeInteger(count)||count<=0)throw Error("Invalid object "+name);
    end+=count;
    if(floatStart===undefined)continue;
    if(!Number.isSafeInteger(floatStart)||floatStart<0||floatStart+9*count>coords.length)
      throw Error("Invalid lettering "+name);
    for(let i=0;i<count;i++)exact.set(start+i,coords.subarray(floatStart+9*i,floatStart+9*i+9));
  }
  if(end!==n||exact.size*9!==coords.length)throw Error("Incomplete object map");
  return {xyz,colors,exact,groups:meta.groups};
}

function planar(out:Uint8Array,offset:number,index:number,size:number,value:number){
  out[offset+index]=value;
  out[offset+size+index]=value>>8;
  out[offset+2*size+index]=value>>16;
}

export function encodeMesh(ids:number[],xyz:Int32Array,colors:Uint8Array,exact?:Map<number,Float32Array>){
  const n=ids.length,vertices=n*3,all=xyz.length/9;
  if(!n||!Number.isInteger(all)||vertices>0xffffff||colors.length!==all*3||
      ids.some(id=>!Number.isInteger(id)||id<0||id>=all))throw Error("Invalid mesh input");
  // Avoid aliasing coordinates that exceed the 53-bit range when packed together.
  const seen=new Map<string,number>();
  const back=new Uint32Array(vertices),values=new Int32Array(vertices*3);
  const floats:number[]=[];
  let unique=0;
  for(let i=0;i<n;i++)for(let j=0;j<3;j++){
    const v=3*i+j,offset=9*ids[i]+3*j;
    const sign=exact?.get(ids[i]),base=j*3;
    const x=sign?sign[base]:xyz[offset],y=sign?sign[base+1]:xyz[offset+1],z=sign?sign[base+2]:xyz[offset+2];
    if(x< -8388608||x>=8388608||y< -8388608||y>=8388608||z< -8388608||z>=8388608)
      throw Error("Coordinate out of range");
    const key=(sign?"f":"")+x+","+y+","+z;
    const previous=seen.get(key);
    if(previous!==undefined)back[v]=v-previous;
    else if(sign){
      if(!Number.isFinite(x+y+z))throw Error("Invalid float vertex");
      back[v]=0xffffff;floats.push(x,y,z);
    }
    else{
      values[unique*3]=x;values[unique*3+1]=y;values[unique*3+2]=z;
      unique++;
    }
    seen.set(key,v);
  }
  // Nearby faces share many of their shaded RGB values. Preserve their
  // original draw order, assigning each color a code on its first use.
  const palette=new Map<number,number>();
  const codes=new Uint16Array(n);
  for(let i=0;i<n;i++){
    const id=ids[i],rgb=colors[id]<<16 | colors[all+id]<<8 | colors[2*all+id];
    let code=palette.get(rgb);
    if(code===undefined){
      code=palette.size;
      if(code>=65536||3*(code+1)>=n){palette.clear();break}
      palette.set(rgb,code);
    }
    codes[i]=code;
  }
  const countRGB=palette.size;
  const colorSize=countRGB ? 2*n+3*countRGB : 3*n;
  const out=Buffer.alloc(16+3*vertices+9*unique+4*floats.length+4+colorSize);
  out.write("UJS4");
  out.writeUInt32LE(n,4);
  out.writeUInt32LE(unique,8);
  out.writeUInt32LE(floats.length/3,12);
  const start=16+3*vertices,precise=start+unique*9,header=precise+4*floats.length;
  // The curved roofs, lettering and railings contain repeated offsets. Take
  // differences of the IEEE 754 bit patterns, never of the positions.
  // Arithmetic modulo 2^32 is reversible even across changes of exponent.
  const bits=new Uint32Array(Float32Array.from(floats).buffer);
  const count=bits.length/3;
  for(let i=0;i<count;i++)for(let axis=0;axis<3;axis++){
    const j=3*i+axis;
    const delta=bits[j]-(i?bits[j-3]:0);
    for(let byte=0;byte<4;byte++)
      out[precise+(4*axis+byte)*count+i]=delta>>>(byte*8);
  }
  for(let i=0;i<vertices;i++)planar(out,16,i,vertices,back[i]);
  for(let i=0;i<unique;i++)for(let k=0;k<3;k++){
    const at=i*3+k;
    const delta=values[at]-(i?values[at-3]:0);
    if(delta< -8388608||delta>=8388608)throw Error("Coordinate out of range");
    planar(out,start+3*k*unique,i,unique,delta);
  }
  out.writeUInt32LE(countRGB,header);
  const first=header+4;
  if(countRGB){
    const table=first+2*n;
    for(let i=0;i<n;i++){
      out[first+i]=codes[i];
      out[first+n+i]=codes[i]>>>8;
    }
    for(const [rgb,i] of palette){
      out[table+i]=rgb>>>16;
      out[table+countRGB+i]=rgb>>>8;
      out[table+2*countRGB+i]=rgb;
    }
  }else{
    for(let i=0;i<n;i++)for(let k=0;k<3;k++)out[first+n*k+i]=colors[k*all+ids[i]];
  }
  const decoded=decodeMesh(out);
  for(let i=0;i<n;i++)for(let j=0;j<9;j++){
    const scale=j%3===2?zScale:xyScale;
    const sign=exact?.get(ids[i]);
    if((sign?decoded.pos[i*9+j]!==sign[j]:Math.round(decoded.pos[i*9+j]*scale)!==xyz[ids[i]*9+j])||
       decoded.colors[i*9+j]!==colors[(j%3)*all+ids[i]])throw Error("Mesh round trip failed");
  }
  return out;
}
