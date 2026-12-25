// The campus height grid is shared by the three views. Keep the two
// triangles of a cell independent, including cells at the edge of a void.
export function terrainMesh(grid:Int16Array){
  const side=180,missing=-32000;
  if(grid.length!==side*side)throw Error("Invalid terrain grid");
  const pos=new Float32Array(3*grid.length),colors=new Uint8Array(3*grid.length);
  const indices=new Uint16Array(6*(side-1)**2);
  let used=0;
  for(let i=0;i<grid.length;i++){
    if(grid[i]===missing)continue;
    const x=i%side,y=Math.floor(i/side),j=3*i;
    pos[j]=(x-90)*10;
    pos[j+1]=(y-85)*10;
    pos[j+2]=(grid[i]-240)/252;
    colors[j]=132;colors[j+1]=157;colors[j+2]=94;
  }
  for(let y=0;y<side-1;y++)for(let x=0;x<side-1;x++){
    const a=y*side+x,b=a+1,c=a+side,d=c+1;
    if(grid[b]===missing||grid[c]===missing)continue;
    if(grid[a]!==missing){
      indices[used++]=a;indices[used++]=b;indices[used++]=c;
    }
    if(grid[d]!==missing){
      indices[used++]=b;indices[used++]=d;indices[used++]=c;
    }
  }
  return {pos,colors,indices:indices.subarray(0,used)};
}
