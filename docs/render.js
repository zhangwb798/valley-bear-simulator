/* Original low-poly meshes. Static scenery is uploaded once; moving animals share a draw call. */
"use strict";
const Valley = (() => {
  const canvas=document.querySelector("#world");
  const gl=canvas.getContext("webgl",{alpha:true,antialias:true,premultipliedAlpha:false});
  if (!gl) return null;
  const TAU=Math.PI*2, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  let seed=9041;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const shader=(type,source)=>{
    const sh=gl.createShader(type); gl.shaderSource(sh,source);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));return sh;
  };
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,`attribute vec3 pos,col; uniform mat4 vp;varying vec3 tint;varying float depth;void main(){gl_Position=vp*vec4(pos,1.0);tint=col;depth=gl_Position.w;}`));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`precision mediump float; varying vec3 tint;varying float depth;uniform float dusk;void main(){vec3 c=mix(tint,tint*vec3(.86,.74,.74),dusk);gl_FragColor=vec4(mix(c,vec3(.74,.81,.75),smoothstep(32.,130.,depth)*.84),1.);}`));
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error("3D program unavailable");
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
  const ap=gl.getAttribLocation(program,"pos"),ac=gl.getAttribLocation(program,"col"),vpLoc=gl.getUniformLocation(program,"vp"),duskLoc=gl.getUniformLocation(program,"dusk");
  gl.enableVertexAttribArray(ap);gl.enableVertexAttribArray(ac);
  let verts=[], transform=null, vp=null;
  const rgbCache=new Map();
  function rgb(hex){if(!rgbCache.has(hex)){let n=parseInt(hex.slice(1),16);rgbCache.set(hex,[n>>16,(n>>8)&255,n&255].map(x=>x/255))}return rgbCache.get(hex)}
  function world(a){if(!transform)return a;const [x,y,z,c,s,k]=transform;return [x+(a[0]*c+a[2]*s)*k,y+a[1]*k,z+(a[2]*c-a[0]*s)*k]}
  function tri(a,b,c,color,variation=1){
    a=world(a);b=world(b);c=world(c);
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    const length=Math.hypot(nx,ny,nz)||1;
    const light=(.83+.22*(-nx*.48+ny*.78+nz*.39)/length)*variation, col=rgb(color);
    for(const p of [a,b,c])verts.push(...p,col[0]*light,col[1]*light,col[2]*light);
  }
  function ball(x,y,z,rx,ry,rz,color,segments=9,bands=5,tilt=0){
    const rows=[],ct=Math.cos(tilt),st=Math.sin(tilt);
    for(let j=0;j<=bands;j++){
      const row=[],lat=(j/bands-.5)*Math.PI;
      for(let i=0;i<segments;i++){const a=TAU*i/segments+(j%2)*.14,dx=rx*Math.cos(lat)*Math.cos(a),dy=ry*Math.sin(lat),dz=rz*Math.cos(lat)*Math.sin(a);row.push([x+dx,y+dy*ct-dz*st,z+dy*st+dz*ct])}rows.push(row)
    }
    for(let j=0;j<bands;j++)for(let i=0;i<segments;i++){const k=(i+1)%segments,a=rows[j][i],b=rows[j+1][i],c=rows[j+1][k],d=rows[j][k];if(j<bands-1)tri(a,b,c,color);if(j>0)tri(a,c,d,color)}
  }
  function cone(x,y,z,r,h,color,n=7,lean=0){for(let i=0;i<n;i++){const a=i*TAU/n,b=(i+1)*TAU/n;tri([x+r*Math.cos(a),y,z+r*Math.sin(a)],[x+lean,y+h,z],[x+r*Math.cos(b),y,z+r*Math.sin(b)],color)}}
  const river=z=>7+2.8*Math.sin(z*.115)+1.1*Math.sin(z*.24);
  const height=(x,z)=>{const bank=Math.abs(x-river(z));return -.62+clamp((bank-1.9)/3,0,1)*(.99+.28*Math.sin(x*.23)+.24*Math.cos(z*.22))};
  const berry=[-3,1],fish=[river(-5),-5],home=[-8,8],mate=[3,-11],boss=[-20,-19],pig=[-10,-5];
  const spots={berry,fish,home,mate,boss,pig},trunks=[];
  function blocked(x,z){
    if(Math.hypot((x-home[0])/2.5,(z-home[1]-2.45)/1.75)<1)return true;
    return trunks.some(([a,b,r])=>Math.abs(x-a)<r&&Math.abs(z-b)<r&&Math.hypot(x-a,z-b)<r);
  }
  function land(){
    const palettes=["#a6b47a","#a6b57d","#a7b47a","#a9b67d","#a5b47b"];
    for(let z=-47;z<43;z+=1.8)for(let x=-47;x<47;x+=1.8){
      const d=1.8, a=[x,height(x,z),z],b=[x,height(x,z+d),z+d],c=[x+d,height(x+d,z+d),z+d],e=[x+d,height(x+d,z),z];
      const bank=Math.abs(x+.9-river(z+.9)),path=Math.abs(x+6+.28*z);
      const col=bank<3.9?"#cab98b":path<1.6?"#b6ac7c":palettes[Math.floor(rand()*5)];
      tri(a,b,c,col);tri(a,c,e,col);
    }
    for(let z=-48;z<44;z+=1){
      const a=river(z),b=river(z+1),w=3;
      tri([a-w,-.25,z],[b-w,-.25,z+1],[b+w,-.25,z+1],"#60a49d");tri([a-w,-.25,z],[b+w,-.25,z+1],[a+w,-.25,z],"#66aaa1");
      if(rand()<.7){let x=a+(rand()-.5)*4;tri([x-.5,-.23,z],[x+.5,-.23,z+.05],[x+.24,-.23,z+.12],"#b2d5bc")}
    }
  }
  function pine(x,z,size){
    const y=height(x,z);cone(x,y,z,.22*size,3.9*size,"#705f47");
    const shades=rand()<.5?["#48694d","#587b57","#72936b"]:["#35594a","#4b7058","#678866"];
    for(let j=0;j<3;j++)cone(x,y+(1.1+j*1.18)*size,z,(1.52-j*.30)*size,(2.8-j*.28)*size,shades[j],8,.09*size);
  }
  function birch(x,z,s){
    const y=height(x,z);cone(x,y,z,.23*s,4.7*s,"#d8cab0");
    for(let i=0;i<3;i++)ball(x+(i-1)*.68*s,y+(3.1+(i%2)*.9)*s,z+Math.cos(i)*.42*s,1.05*s,1.44*s,1.07*s,i===1?"#d9ad5e":"#c89952",7,3)
  }
  function stone(x,z,s){ball(x,height(x,z)+.27*s,z,s,.72*s,.82*s,"#96998a",7,3)}
  function scene(){
    land();
    for(let i=0;i<58;i++){
      const angle=i*TAU/58,dist=54+rand()*34,x=Math.sin(angle)*dist,z=Math.cos(angle)*dist,h=8+rand()*20,r=10+rand()*15;
      const shade=["#738b83","#6c837b","#8d9c8c","#86978c"][i%4];cone(x,-3,z,r,h,shade,7,r*.12);
      if(h>20)cone(x+r*.12*.77,h*.77-2.91,z,r*.236,h*.23,"#dce1ca",7,r*.12*.23);
    }
    for(let i=0;i<460;i++){
      const x=(rand()-.5)*86,z=(rand()-.5)*80;
      if(Math.abs(x-river(z))<4|| (x>-16&&x<13&&z>-16&&z<21)||Object.values(spots).some(([a,b])=>Math.hypot(x-a,z-b)<4))continue;
      trunks.push([x,z,.78]);if(rand()<.22)birch(x,z,.65+rand()*.6);else pine(x,z,.62+rand()*.94);
    }
    for(let i=0;i<420;i++){const x=(rand()-.5)*65,z=(rand()-.5)*54;if(Math.abs(x-river(z))<3.8)continue;const y=height(x,z);for(let j=0;j<3;j++){const a=x+j*.1;tri([a-.05,y,z],[a+.06,y+.20+rand()*.22,z+.08],[a+.08,y,z],"#849450")}}
    for(let i=0;i<90;i++){const z=(rand()-.5)*54,x=river(z)+(rand()<.5?-1:1)*(3+rand()*1.6);stone(x,z,.18+rand()*.56)}
    // Cave opens toward the clearing.
    const [cx,cz]=home,y=height(cx,cz);
    ball(cx,y+.9,cz+2.4,3,2.25,2.2,"#868577",10,4);
    ball(cx,y+.71,cz+.9,1.54,1.37,.65,"#393c32",9,5);
    for(let j=0;j<=8;j++){const a=j*Math.PI/8;ball(cx+1.56*Math.cos(a),y+.12+1.47*Math.sin(a),cz+.62,.54,.59,.7,"#a29d86",7,3)}
    for(let j=0;j<5;j++){const x=berry[0]+Math.sin(j*2)*.75,z=berry[1]+Math.cos(j*2)*.6;ball(x,height(x,z)+.48,z,.71,.6,.66,"#647e48",7,4)}
    for(let j=0;j<8;j++){const a=j*TAU/8;stone(boss[0]+Math.cos(a)*4,boss[1]+Math.sin(a)*3,1.0+rand())}
  }
  scene();
  const staticBuffer=gl.createBuffer(),staticCount=verts.length/6;
  gl.bindBuffer(gl.ARRAY_BUFFER,staticBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
  verts=[];const movingBuffer=gl.createBuffer();
  function animal(x,z,yaw,size,walk,time,type,action=0){
    const boar=type==="boar"||type==="boss",cub=type==="cub",female=type==="mate";
    const coat=boar?(type==="boss"?"#4d4745":"#715c4d"):female?"#a17a4f":cub?"#ac7f53":"#845a3f";
    const dark=boar?"#534941":"#624734",snout=boar?"#956e5b":"#bd9063";
    const ground=height(x,z),step=Math.sin(time*9)*walk;
    transform=[x,ground+.035+Math.abs(step)*.047,z,Math.cos(yaw),Math.sin(yaw),size];
    ball(0,.055,0,.74,.055,1.20,"#777d55",10,3);
    for(const side of [-1,1])for(const end of [-1,1]){
      const stride=step*side*end;
      ball(side*.44,.48,.64*end+stride*.11,.239,.48,.25,dark,7,4,stride*.26);
      ball(side*.44,.14,.64*end+stride*.23+.09,.245,.16,.31,dark,7,3);
    }
    ball(0,.99,-.27,.69,.7,1.04,coat,11,6);
    ball(0,1.19,.42,.73,boar?.66:.82,.78,coat,11,6);
    const reach=Math.sin(action*Math.PI)*.30,hy=(boar?1.16:1.54)-reach*.28;
    ball(0,hy,1.02+reach,boar?.45:.57,boar?.43:.55,.61,coat,10,5);
    for(const side of [-1,1]){
      if(boar)cone(side*.31,hy+.26,1,.19,.35,dark,5,side*.08);
      else {ball(side*.37,hy+.41,1.03+reach,.188,.214,.145,dark,8,5);ball(side*.37,hy+.42,1.12+reach,.113,.13,.067,coat,7,4)}
      ball(side*.33,hy+.08,1.45+reach,.069,.072,.058,"#2b2822",7,4);
      if(boar)cone(side*.22,hy-.15,1.65+reach,.085,.25,"#e2d2a9",6,side*.08);
    }
    ball(0,hy-.12,1.52+reach,boar?.26:.315,.23,.32,snout,9,4);
    ball(0,hy-.07,1.78+reach,.2,.13,.13,boar?"#78574c":"#332e28",8,4);
    ball(0,1,-1.23,.19,.21,.23,dark,7,4);
    transform=null;
  }
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),norm=a=>{const n=Math.hypot(...a)||1;return a.map(i=>i/n)};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function camera(eye,target,aspect){
    const back=norm(eye.map((n,i)=>n-target[i])),right=norm(cross([0,1,0],back)),up=cross(back,right);
    const u=1/Math.tan(.49),m=new Float32Array(16);
    const rows=[[...right,-dot(right,eye)].map(v=>v*u/aspect),[...up,-dot(up,eye)].map(v=>v*u),[...back,-dot(back,eye)].map(v=>v*-1.001),[...back,-dot(back,eye)].map(v=>-v)];rows[2][3]-=.20;
    for(let j=0;j<4;j++)for(let i=0;i<4;i++)m[i*4+j]=rows[j][i];return m;
  }
  function project(x,y,z){const p=[x,y,z,1],v=[0,0,0,0];for(let i=0;i<4;i++)for(let j=0;j<4;j++)v[i]+=vp[j*4+i]*p[j];return [v[0]/v[3],v[1]/v[3],v[3]]}
  function draw(buf,count){gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.vertexAttribPointer(ap,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(ac,3,gl.FLOAT,false,24,12);gl.drawArrays(gl.TRIANGLES,0,count)}
  function frame(s,v,t,menu){
    const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(window.devicePixelRatio||1,1.5,1500/w);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);gl.viewport(0,0,canvas.width,canvas.height)}
    const ax=menu?.9:s.x,az=menu?2.3:s.z;
    const growth=1+(v.level-1)*.04, y=height(ax,az);
    if(menu){
      const a=.29+Math.sin(t*.1)*.05,lookX=ax-(w/h>1?1.85:0),lookZ=az;
      vp=camera([ax+Math.sin(a)*5.8,y+2.45,az+Math.cos(a)*5.8],[lookX,y+1.35,lookZ],w/h);
    }else{
      let dist=Math.max(6.6,8.4*growth),a=v.camera;
      let fraction=1;
      for(let k=.10;k<=1;k+=.05){
        const x=s.x+Math.sin(a)*dist*k,z=s.z+Math.cos(a)*dist*k;
        const cameraHeight=y+(1.27+(v.lift-1.27)*k)*growth;
        const roof=1-((x-home[0])/3.2)**2-((z-home[1]-2.4)/2.45)**2;
        if(roof>0&&cameraHeight<height(...home)+1.1+2.25*Math.sqrt(roof)){fraction=Math.max(.14,k-.07);break}
      }
      vp=camera([s.x+Math.sin(a)*dist*fraction,y+(1.27+(v.lift-1.27)*fraction)*growth,s.z+Math.cos(a)*dist*fraction],[s.x,y+1.27*growth,s.z],w/h);
    }
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniformMatrix4fv(vpLoc,false,vp);gl.uniform1f(duskLoc,clamp((s.elapsed-65)/45,0,1));draw(staticBuffer,staticCount);
    verts=[];animal(ax,az,menu?-.75:s.yaw,growth,v.walk,t,"bear",v.action);
    if(s.pigHP>0)animal(s.px,s.pz,s.pyaw,.77,v.pigWalk,t,"boar");
    if(v.level>=4&&!s.bossWon)animal(s.bx,s.bz,s.byaw,1.22,v.bossWalk,t,"boss");
    if(v.level>=3){const at=s.partner?[home[0]+2.7,home[1]-.4]:(s.trust===2?[s.mx,s.mz]:mate);animal(at[0],at[1],s.trust===2?Math.atan2(s.x-at[0],s.z-at[1]):1,.94,s.trust===2&&!s.partner?.65:0,t,"mate")}
    if(s.cub)animal(home[0]+1.3,home[1]-1.4,.5,.47,0,t,"cub");
    if(s.berries>0)for(let i=0;i<18;i++){let x=berry[0]+Math.sin(i*1.73)*.93,z=berry[1]+Math.cos(i*2.89)*.85;ball(x,height(x,z)+.72+.17*Math.sin(i),z,.095,.10,.095,"#a34438",5,3)}
    const fx=fish[0]+Math.sin(t*1.3)*.86,fz=fish[1]+Math.cos(t*.9)*.55;
    ball(fx,-.18,fz,.15,.08,.42,"#546f6b",7,3);
    for(let j=0;j<2;j++){let r=.35+((t*.45+j*.5)%1);for(let i=0;i<14;i++){const a=i*TAU/14,b=(i+1)*TAU/14;tri([fx+Math.sin(a)*r,-.21,fz+Math.cos(a)*r*.6],[fx+Math.sin(b)*r,-.21,fz+Math.cos(b)*r*.6],[fx+Math.sin(a)*(r+.045),-.21,fz+Math.cos(a)*(r+.045)*.6],"#d0e2c4")}}
    if(s.carry){const q=s.carry==="鱼";ball(s.x+Math.sin(s.yaw)*1.75*growth,y+1.28*growth,s.z+Math.cos(s.yaw)*1.75*growth,q?.38:.18,.14,.19,q?"#9ec1ad":"#a54638",7,4)}
    if(v.scent>0&&v.target){const [tx,tz]=v.target;for(let i=1;i<=12;i++){const k=((i/12+t*.32)%1),x=s.x+(tx-s.x)*k,z=s.z+(tz-s.z)*k;ball(x,height(x,z)+.45+Math.sin(k*11+t)*.16,z,.11,.07,.11,"#f6d572",5,3)}}
    gl.bindBuffer(gl.ARRAY_BUFFER,movingBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);draw(movingBuffer,verts.length/6);
  }
  return {frame,project,height,spots,clamp,blocked};
})();
