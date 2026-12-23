/* The mesh and skinning palettes are exported from art/Brown Bear.blend. */
"use strict";
function makeBrownBearRenderer(gl,asset) {
  function program(vertex,fragment){
    const p=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    return p;
  }
  const skin=program(`
    attribute vec3 pos,normal,coat,joints,weights;
    attribute float surface;
    uniform vec4 palette[${asset.bones*3}];
    uniform mat4 vp;
    uniform vec4 placement;
    uniform vec2 heading,slope;
    varying vec3 localPos,localNormal,worldNormal,tint;
    varying float distanceToEye,kind;
    vec3 yaw(vec3 v){return vec3(v.x*heading.x+v.z*heading.y,v.y,v.z*heading.x-v.x*heading.y);}
    void main(){
      vec4 a=vec4(0.),b=vec4(0.),c=vec4(0.);
      for(int k=0;k<3;k++){
        int i=int(joints[k])*3;float w=weights[k];
        a+=palette[i]*w;b+=palette[i+1]*w;c+=palette[i+2]*w;
      }
      localPos=pos/8192.;localNormal=normal;tint=coat;kind=surface;
      vec4 p=vec4(localPos,1.);
      vec3 posed=vec3(dot(a,p),dot(b,p),dot(c,p));
      worldNormal=yaw(vec3(dot(a.xyz,normal),dot(b.xyz,normal),dot(c.xyz,normal)));
      vec3 offset=yaw(posed)*placement.w;
      offset.y+=dot(offset.xz,slope);
      gl_Position=vp*vec4(placement.xyz+offset,1.);
      distanceToEye=gl_Position.w;
    }`,
    `precision mediump float;
    uniform sampler2D hair;
    uniform vec3 colorShift;
    uniform float dusk;
    varying vec3 localPos,localNormal,worldNormal,tint;
    varying float distanceToEye,kind;
    void main(){
      vec3 n=normalize(worldNormal);
      vec3 light=normalize(vec3(-.48,.87,.46));
      float sun=dot(n,light);
      float lighting=.76+.26*sun+.13*max(0.,n.y);
      vec3 c=tint*colorShift*lighting;
      if(kind<.5){
        vec3 blend=pow(abs(normalize(localNormal)),vec3(3.));
        blend/=max(.001,blend.x+blend.y+blend.z);
        vec3 p=localPos;
        float side=texture2D(hair,vec2(p.z*.93-p.y*.39,p.y*.65+p.z*.39)*3.1).r;
        float top=texture2D(hair,vec2(p.x,p.z*.80)*3.1).r;
        float front=texture2D(hair,vec2(p.x,p.y*.79)*3.1).r;
        float detail=dot(blend,vec3(side,top,front));
        c*=.77+.48*detail;
      }
      c*=mix(vec3(1.),vec3(.89,.80,.77),dusk);
      gl_FragColor=vec4(mix(c,vec3(.74,.81,.75),smoothstep(32.,130.,distanceToEye)*.84),1.);
    }`);
  function decode(text,Type){
    const binary=atob(text),bytes=new Uint8Array(binary.length);
    for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i);
    return new Type(bytes.buffer);
  }
  function buffer(type,data){
    const b=gl.createBuffer();gl.bindBuffer(type,b);gl.bufferData(type,data,gl.STATIC_DRAW);return b;
  }
  const attributes=[
    ['pos','p',Int16Array,3,gl.SHORT,false],['normal','n',Int8Array,3,gl.BYTE,true],
    ['coat','c',Uint8Array,3,gl.UNSIGNED_BYTE,true],['joints','j',Uint8Array,3,gl.UNSIGNED_BYTE,false],
    ['weights','w',Uint8Array,3,gl.UNSIGNED_BYTE,true],['surface','k',Uint8Array,1,gl.UNSIGNED_BYTE,false]
  ].map(([name,key,Type,count,type,normalized])=>({key,Type,count,type,normalized,loc:gl.getAttribLocation(skin,name)}));
  const chunks=asset.chunks.map(chunk=>{
    const index=decode(chunk.i,Uint16Array);
    return {index:buffer(gl.ELEMENT_ARRAY_BUFFER,index),count:index.length,solid:chunk.solid,
      arrays:attributes.map(a=>buffer(gl.ARRAY_BUFFER,decode(chunk[a.key],a.Type)))};
  });
  const locations=Object.fromEntries(['vp','palette[0]','placement','heading','slope','colorShift','dusk','hair'].map(n=>[n,gl.getUniformLocation(skin,n)]));
  const stride=asset.bones*12,pose=new Float32Array(stride);
  const clips=Object.fromEntries(Object.entries(asset.clips).map(([k,v])=>[k,Float32Array.from(decode(v,Int16Array),n=>n/8192)]));
  function sample(clip,phase){
    const frame=Math.max(0,Math.min(1,phase))*(clip.length/stride-1),i=Math.floor(frame);
    return {clip,a:i*stride,b:Math.min((i+1)*stride,clip.length-stride),t:frame-i};
  }
  function at(s,i){return s.clip[s.a+i]+(s.clip[s.b+i]-s.clip[s.a+i])*s.t}
  const textureCanvas=document.createElement('canvas');textureCanvas.width=textureCanvas.height=256;
  const ctx=textureCanvas.getContext('2d');ctx.fillStyle='#808080';ctx.fillRect(0,0,256,256);
  let state=781;function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  for(let i=0;i<3600;i++){
    const x=random()*256,y=random()*256,len=3+random()*20,bend=(random()-.5)*6,gray=Math.floor(30+random()*198);
    ctx.strokeStyle='rgb('+gray+','+gray+','+gray+')';ctx.lineWidth=.5+random();ctx.beginPath();
    for(const tx of (x<6?[0,256]:x>250?[0,-256]:[0]))for(const ty of (y+len>256?[0,-256]:[0])){
      ctx.moveTo(x+tx,y+ty);ctx.quadraticCurveTo(x+tx+bend*.2,y+ty+len*.65,x+tx+bend,y+ty+len);
    }ctx.stroke();
  }
  const hair=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,hair);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,textureCanvas);
  gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const shadow=program(`attribute vec4 point;uniform mat4 vp;varying float alpha;void main(){alpha=point.w;gl_Position=vp*vec4(point.xyz,1.);}`,
    `precision mediump float;varying float alpha;void main(){gl_FragColor=vec4(.17,.135,.085,alpha);}`);
  const shadowLoc=gl.getAttribLocation(shadow,'point'),shadowVp=gl.getUniformLocation(shadow,'vp'),shadowBuffer=gl.createBuffer();
  function shadows(actors,vp,height){
    const all=[];
    for(const a of actors){
      const c=Math.cos(a.yaw),s=Math.sin(a.yaw);
      function point(angle,r,alpha){const x=Math.cos(angle)*r*.91,z=Math.sin(angle)*r*1.8;
        const px=a.x+(x*c+z*s+.12)*a.size,pz=a.z+(z*c-x*s-.10)*a.size;
        all.push(px,height(px,pz)+.028,pz,alpha)}
      for(let i=0;i<22;i++){
        const u=i*Math.PI/11,v=(i+1)*Math.PI/11;
        point(0,0,.36);point(u,.63,.26);point(v,.63,.26);
        point(u,.63,.26);point(u,1,0);point(v,1,0);
        point(u,.63,.26);point(v,1,0);point(v,.63,.26);
      }
    }
    gl.useProgram(shadow);gl.uniformMatrix4fv(shadowVp,false,vp);gl.bindBuffer(gl.ARRAY_BUFFER,shadowBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(all),gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(shadowLoc);gl.vertexAttribPointer(shadowLoc,4,gl.FLOAT,false,0,0);
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES,0,all.length/4);gl.depthMask(true);gl.disable(gl.BLEND);gl.disableVertexAttribArray(shadowLoc);
  }
  return function drawBears(actors,vp,time,dusk,height){
    shadows(actors,vp,height);
    gl.useProgram(skin);gl.uniformMatrix4fv(locations.vp,false,vp);gl.uniform1f(locations.dusk,dusk);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,hair);gl.uniform1i(locations.hair,0);
    for(const a of actors){
      const baseY=height(a.x,a.z),midY=baseY+a.size;
      const depth=vp[3]*a.x+vp[7]*midY+vp[11]*a.z+vp[15];
      const clipX=vp[0]*a.x+vp[4]*midY+vp[8]*a.z+vp[12];
      if(depth< -2.3*a.size||Math.abs(clipX)>depth+5*a.size)continue;
      const offset=a.role==='cub'?.37:a.role==='mate'?.66:0;
      const idle=sample(clips.Idle,(time*.38+offset)%1),walk=sample(clips.Walk,(time*1.59+offset)%1),strike=sample(clips.Strike,1-a.action);
      const blend=Math.min(1,a.walk);
      for(let i=0;i<stride;i++){
        const base=at(idle,i)*(1-blend)+at(walk,i)*blend;
        pose[i]=a.action>0?at(strike,i):base;
      }
      gl.uniform4fv(locations['palette[0]'],pose);
      gl.uniform4f(locations.placement,a.x,baseY,a.z,a.size);
      gl.uniform2f(locations.heading,Math.cos(a.yaw),Math.sin(a.yaw));
      gl.uniform2f(locations.slope,(height(a.x+.5,a.z)-height(a.x-.5,a.z)),(height(a.x,a.z+.5)-height(a.x,a.z-.5)));
      const cub=a.role==='cub',female=a.role==='mate';gl.uniform3f(locations.colorShift,cub?1.09:1,female?1.06:1,female?1.07:1);
      for(const chunk of chunks){
        const count=depth>15*a.size?chunk.solid:chunk.count;
        if(!count)continue;
        attributes.forEach((v,i)=>{gl.bindBuffer(gl.ARRAY_BUFFER,chunk.arrays[i]);gl.enableVertexAttribArray(v.loc);gl.vertexAttribPointer(v.loc,v.count,v.type,v.normalized,0,0)});
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,chunk.index);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
      }
    }
    for(const v of attributes)gl.disableVertexAttribArray(v.loc);
  };
}
