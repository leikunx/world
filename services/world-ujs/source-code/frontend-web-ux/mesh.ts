// UJS3 stores the last occurrence of a position as a backwards distance.
// New positions use signed 24-bit deltas separated into byte planes.
// The reserved link 0xffffff introduces three unquantized coordinates.
export const xyScale=210;
export const zScale=252;
export function decodeMesh(a:Uint8Array){
  if(a.byteLength<16)throw Error("Truncated mesh");
  const view=new DataView(a.buffer,a.byteOffset,a.byteLength);
  if(view.getUint32(0,true)!==0x33534a55)throw Error("Unknown mesh");
  const triangles=view.getUint32(4,true),vertices=triangles*3,unique=view.getUint32(8,true);
  const exact=view.getUint32(12,true);
  if(!triangles||!(unique+exact)||unique+exact>vertices||vertices>0xffffff||
     a.length!==16+9*unique+4*vertices+12*exact)
    throw Error("Invalid mesh counts");
  const pos=new Float32Array(3*vertices),colors=new Uint8Array(3*vertices);
  const next=new Int32Array(3);
  const bits=new Uint32Array(3),floats=new Float32Array(bits.buffer);
  const start=16+vertices*3,precise=start+unique*9,palette=precise+12*exact;
  let index=0,sign=0;
  for(let i=0;i<vertices;i++){
    const prev=a[16+i]+(a[16+vertices+i]<<8)+(a[16+2*vertices+i]<<16);
    const full=prev===0xffffff;
    if((full?sign>=exact:prev>i)||(!prev&&index>=unique))throw Error("Invalid vertex reference");
    const offset=3*i;
    if(full){
      for(let k=0;k<3;k++){
        const j=precise+4*k*exact+sign;
        bits[k]+=a[j]|a[j+exact]<<8|a[j+2*exact]<<16|a[j+3*exact]<<24;
        const value=floats[k];
        if(!Number.isFinite(value)||value< -8388608||value>=8388608)
          throw Error("Invalid exact position");
        pos[offset+k]=value;
      }
      sign++;
    }else if(prev){
      const from=3*(i-prev);
      pos[offset]=pos[from];
      pos[offset+1]=pos[from+1];
      pos[offset+2]=pos[from+2];
    }else{
      for(let k=0;k<3;k++){
        const j=start+3*k*unique+index;
        const diff=(a[j]+(a[j+unique]<<8)+(a[j+unique*2]<<16))<<8>>8;
        const value=next[k]+diff;
        if(value< -8388608||value>=8388608)throw Error("Invalid coordinate");
        next[k]=value;
        pos[offset+k]=value/(k===2?zScale:xyScale);
      }
      index++;
    }
  }
  for(let i=0;i<triangles;i++){
    const p=9*i,c=palette+i;
    colors[p]=colors[p+3]=colors[p+6]=a[c];
    colors[p+1]=colors[p+4]=colors[p+7]=a[c+triangles];
    colors[p+2]=colors[p+5]=colors[p+8]=a[c+2*triangles];
  }
  if(index!==unique||sign!==exact)throw Error("Unused mesh vertices");
  return {pos,colors};
}
