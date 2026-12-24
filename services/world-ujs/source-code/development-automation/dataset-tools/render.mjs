import {join,resolve} from "node:path";
import {mkdirSync,writeFileSync} from "node:fs";
import {createRequire} from "node:module";
const [folder,manifest,limit]=process.argv.slice(2);
const {chromium}=createRequire(resolve(manifest))("playwright");
const plan=await Bun.file(join(folder,"plan.json")).json();
const server=Bun.serve({hostname:"127.0.0.1",port:0,fetch(req){
 const path=new URL(req.url).pathname;
 return ["/campus","/local"].includes(path)?new Response(Bun.file(join(folder,path.slice(1)+".bin"))):new Response("<!doctype html><canvas></canvas>",{headers:{"Content-Type":"text/html"}});
}});
const browser=await chromium.launch({channel:process.env.CHANNEL||"msedge",headless:true});
try{
 const page=await browser.newPage();await page.goto(server.url.href);
 for(const layer of ["campus","local"]){
  const subset=plan.slice(0,limit?Number(limit):plan.length).filter(p=>p.layer===layer);
  if(!subset.length)continue;
  await page.evaluate(async layer=>{
    const canvas=document.querySelector("canvas");
    canvas.width=1920;canvas.height=1080;
    const gl=canvas.getContext("webgl2",{antialias:true,preserveDrawingBuffer:true});
    const program=gl.createProgram();
    function shader(type,src){
      const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s);
    }
    shader(gl.VERTEX_SHADER,`#version 300 es
    layout(location=0) in vec3 pos;layout(location=1) in vec3 col;
    uniform vec3 center,ax,ay,az;
    out vec3 color;
    void main(){vec3 v=pos-center;gl_Position=vec4(dot(v,ax),dot(v,ay),dot(v,az),1.);color=col;}`);
    shader(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;in vec3 color;out vec4 frag;
    void main(){frag=vec4(color,1.);}`);
    gl.linkProgram(program);gl.useProgram(program);
    gl.viewport(0,0,1920,1080);
    gl.enable(gl.DEPTH_TEST);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    const bytes=await (await fetch("/"+layer)).arrayBuffer();
    gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.STATIC_DRAW);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);
    gl.vertexAttribPointer(1,3,gl.UNSIGNED_BYTE,true,16,12);
    gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);
    const set=(key,v,k=1)=>gl.uniform3fv(gl.getUniformLocation(program,key),v.map(t=>t*k));
    window.draw=(p,v,env)=>{
     gl.clearColor(.88,.92,.95,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
     set("center",p.center);set("ax",v.right,2*9/16/v.height);set("ay",v.up,2/v.height);set("az",v.dir,-1/p.span);
     if(env)gl.drawArrays(gl.TRIANGLES,0,bytes.byteLength/16);
     else for(const o of p.objects)gl.drawArrays(gl.TRIANGLES,o.start,o.count);
     if(gl.isContextLost()||gl.getError())throw Error("WebGL failure");
     return canvas.toDataURL("image/webp",.87).split(",")[1];
    };
  },layer);
  for(const p of subset){
    const dir=join(folder,String(p.id));mkdirSync(dir,{recursive:true});
    for(const [i,v] of p.views.entries()){
      for(const env of layer==="campus" && (i===4||p.id<=15&&i>=5)?[false,true]:[false]){
        const path=join(dir,i+(env?"-env":"")+".webp");
        if(await Bun.file(path).exists())continue;
        const data=await page.evaluate(([p,v,e])=>window.draw(p,v,e),[p,v,env]);
        writeFileSync(path,Buffer.from(data,"base64"));
      }
    }
    console.log(p.id,p.name);
  }
 }
}finally{await browser.close();server.stop(true)}
