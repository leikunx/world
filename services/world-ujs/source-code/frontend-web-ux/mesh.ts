// UJS2 stores the last occurrence of a position as a backwards distance.
// New positions use signed 24-bit deltas separated into byte planes.
// The reserved link 0xffffff introduces three unquantized sign coordinates.
export const xyScale=210;
export const zScale=252;
export function decodeMesh(a:Uint8Array){
  if(a.byteLength<16)throw Error("Truncated mesh");
  const view=new DataView(a.buffer,a.byteOffset,a.byteLength);
  if(view.getUint32(0,true)!==0x32534a55)throw Error("Unknown mesh");
  const triangles=view.getUint32(4,true),vertices=triangles*3,unique=view.getUint32(8,true);
  const exact=view.getUint32(12,true);
  if(!triangles||!(unique+exact)||unique+exact>vertices||vertices>0xffffff||
     a.length!==16+9*unique+4*vertices+12*exact)
    throw Error("Invalid mesh counts");
  const pos=new Float32Array(3*vertices),colors=new Uint8Array(3*vertices);
  const next=new Int32Array(3);
  const start=16+vertices*3,precise=start+unique*9,palette=precise+12*exact;
  let index=0,sign=0;
  for(let i=0;i<vertices;i++){
    const prev=a[16+i]+(a[16+vertices+i]<<8)+(a[16+2*vertices+i]<<16);
    const full=prev===0xffffff;
    if((full?sign>=exact:prev>i)||(!prev&&index>=unique))throw Error("Invalid vertex reference");
    for(let k=0;k<3;k++){
      if(full){
        const value=view.getFloat32(precise+sign*12+k*4,true);
        if(!Number.isFinite(value))throw Error("Invalid sign position");
        pos[3*i+k]=value;
      }else if(prev){
        pos[3*i+k]=pos[3*(i-prev)+k];
      }else{
        const j=start+3*k*unique+index;
        const diff=(a[j]+(a[j+unique]<<8)+(a[j+unique*2]<<16))<<8>>8;
        const value=next[k]+diff;
        if(value< -8388608||value>=8388608)throw Error("Invalid coordinate");
        next[k]=value;
        pos[3*i+k]=next[k]/(k===2?zScale:xyScale);
      }
      colors[3*i+k]=a[palette+k*triangles+Math.floor(i/3)];
    }
    if(full)sign++;
    else if(!prev)index++;
  }
  if(index!==unique||sign!==exact)throw Error("Unused mesh vertices");
  return {pos,colors};
}
