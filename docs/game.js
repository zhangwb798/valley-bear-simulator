"use strict";
(() => {
  const $=id=>document.getElementById(id);
  const icons={
    paw:'<g fill="currentColor" stroke="none"><ellipse cx="5" cy="9" rx="2.4" ry="3.2" transform="rotate(-22 5 9)"/><ellipse cx="10" cy="5.5" rx="2.3" ry="3.3"/><ellipse cx="16" cy="6" rx="2.3" ry="3.2"/><ellipse cx="20" cy="10" rx="2.2" ry="3"/><path d="M5 17q1-3 4-6 3-3 6 1l4 5q2 6-4 4-3-1-6 0-6 1-4-4z"/></g>',
    arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',pause:'<path d="M8 5v14m8-14v14" stroke-width="3.5"/>',
    scent:'<path d="M3 8h11q6 0 5-4m-15 8h14q6 0 4 4M5 16h6q5 0 4 4"/>',
    claw:'<path d="M7 4q1 8-4 14M13 3q1 10-5 16M19 4q1 8-6 15"/>'
  };
  document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24">'+icons[el.dataset.icon]+'</svg>');
  if(!Valley){$("error").hidden=false;$("error").textContent="当前浏览器没有开启 WebGL。请在支持硬件加速的 Chrome、Edge 或 Safari 中打开。";$("menu").hidden=true;return}
  const {spots,clamp}=Valley, prefix="valley-bear-demo-v1-", keys=new Set(), memory={};
  const near=(x,z,at,r)=>Math.hypot(x-at[0],z-at[1])<=r;
  const sizeOf=what=>what==="鱼"?2:1;
  function initial(){return {day:1,x:-4.7,z:6,yaw:.6,elapsed:0,hp:100,food:68,xp:0,store:0,carry:"",berries:4,worked:false,deposited:false,
    pigHP:32,px:spots.pig[0],pz:spots.pig[1],pyaw:1,bx:spots.boss[0],bz:spots.boss[1],byaw:.5,bossHP:85,bossWon:false,trust:0,meetDay:0,mx:spots.mate[0],mz:spots.mate[1],partner:false,care:0,careDay:0,cub:false}}
  let slot=1,s=initial(),mode="menu",last=performance.now(),simTime=0,clock=0,toastUntil=0,autoSave=0,storageOK=true;
  let cam=0,lift=5,walk=0,scent=0,attackAnim=0,hitDelay=0,biteDelay=0,dashDelay=0,dashTime=0,joyX=0,joyY=0,drag=null,stickId=null;
  const foes={pig:{},boss:{}};
  const level=()=>Math.min(8,1+Math.floor(s.xp/12));
  function read(n){try{const raw=localStorage.getItem(prefix+n);return raw?JSON.parse(raw):(memory[n]||null)}catch{return memory[n]||null}}
  function save(){memory[slot]={...s};try{localStorage.setItem(prefix+slot,JSON.stringify(s));localStorage.setItem(prefix+"last",String(slot));storageOK=true}catch{storageOK=false}}
  try{slot=clamp(Number(localStorage.getItem(prefix+"last"))||1,1,3)}catch{}
  function tell(msg,seconds=3){$("message").textContent=msg;toastUntil=clock+seconds}
  function clearInput(){keys.clear();joyX=joyY=0;stickId=null;drag=null;walk=0;$("stick").firstElementChild.style.transform=""}
  function resetFoes(){for(const f of Object.values(foes))Object.assign(f,{phase:"idle",timer:0,dx:0,dz:0,walk:0,hit:false})}
  function start(n,fresh=false){
    slot=n;s=Object.assign(initial(),fresh?{}:read(n)||{});resetFoes();clearInput();cam=0;lift=5;scent=4;attackAnim=hitDelay=biteDelay=dashDelay=dashTime=0;autoSave=0;
    mode="play";$("dialog").hidden=$("menu").hidden=true;$("hud").hidden=false;save();refresh();
    tell(storageOK?"朝菱形标记走近，按互动键。":"此浏览器无法持久存档，本次进度仅在当前页面保留。",4)
  }
  function closeSheet(){clearInput();$("dialog").hidden=true;mode=$("menu").hidden?"play":"menu";if(mode==="play")refresh()}
  function sheet(title,desc,buttons){
    clearInput();mode="dialog";$("dialogTitle").textContent=title;const node=$("dialogBody");node.replaceChildren();
    if(desc){const p=document.createElement("p");p.textContent=desc;node.append(p)}
    buttons.forEach(([name,fn,main,sub])=>{const b=document.createElement("button");b.className="row"+(main?" main":"");b.textContent=name;if(sub){const n=document.createElement("small");n.textContent=sub;b.append(n)}b.onclick=fn;node.append(b)});
    $("dialog").hidden=false;node.querySelector("button")?.focus()
  }
  function listSlots(){
    if(mode==="play")save();
    const rows=[1,2,3].map(n=>{const data=read(n);return ["存档 "+n+"　"+(data?"继续生活":"开始新生活"),()=>start(n),false,data?"第 "+data.day+" 天　成长 "+data.xp+"　"+(data.cub?"一家三口":data.partner?"结伴生活":"独自探索"):"空档位"]});
    sheet("山谷存档","进度保存在当前浏览器和设备。", [...rows,["返回",closeSheet]])
  }
  function pause(){save();sheet("山谷小憩","第 "+s.day+" 天　｜　成长 "+s.xp+"　｜　冬储 "+s.store+"　｜　"+(storageOK?"进度已保存":"当前页面临时存档"),[
    ["回到山谷",closeSheet,true],["操作与成长",guide],["选择其他存档",listSlots],["重开当前档",()=>sheet("重新开始这一档？","存档 "+slot+" 的熊、家庭和生活记录会被新进度替换。",[["保留原档",pause,true],["确认重新开始",()=>start(slot,true)]])],
    ["返回标题",()=>{closeSheet();mode="menu";$("hud").hidden=true;$("menu").hidden=false;$("play").firstChild.textContent="继续生活 ";s=initial()}]
  ])}
  function guide(){sheet("在山谷里生活","WASD 或摇杆移动，拖动场景环顾。E 互动，Q 嗅闻，空格掌击，R 撕咬，F 突进。手机使用屏幕按钮。",[
    ["生存与成长",()=>sheet("生存与成长","浆果和鱼都可以吃或带回洞。每天至少觅食一次，回洞休息得 12 成长，存过粮再加 3 点。每 12 点升一级，提升体型和伤害。受伤倒下会掉落嘴里的食物并回巢。",[["返回操作说明",guide,true]])],
    ["技能与家庭",()=>sheet("技能与家庭","2 级学会撕咬，3 级学会突进并可遇见母熊。嗅闻能指路。分两天送鱼，再带她归巢。结伴后连续或分开两天各分出 2 点冬储育幼。4 级后北坡会出现断牙的踪迹。",[["返回操作说明",guide,true]])],
    ["返回暂停菜单",pause,true]])}
  function goal(){
    if(s.trust===2&&!s.partner)return ["领母熊回洞",spots.home,"石洞"];
    if(s.carry){if(level()>=3&&!s.partner&&s.carry==="鱼"&&s.meetDay!==s.day)return ["把鱼送给上游的母熊",spots.mate,"母熊"];return ["叼着"+s.carry+"回巢储粮",spots.home,"石洞"]}
    if(s.partner&&!s.cub&&s.careDay!==s.day&&s.store>=2)return ["回巢分粮，照料家庭",spots.home,"石洞"];
    if(s.deposited)return ["回洞休息，迎接新一天",spots.home,"石洞"];
    if(level()>=3&&!s.partner&&s.meetDay!==s.day)return ["捕一条鱼，去上游结识母熊",spots.fish,"月牙滩"];
    if(s.meetDay===s.day&&!s.partner)return ["回巢休息，明天再见母熊",spots.home,"石洞"];
    if(level()>=4&&s.cub&&!s.bossWon)return ["循迹前往北坡，寻找断牙",spots.boss,"碎石洼"];
    return s.berries?["在白桦坡采一枝浆果",spots.berry,"浆果丛"]:["在月牙滩捕一条鱼",spots.fish,"月牙滩"];
  }
  function context(){if(near(s.x,s.z,spots.home,3.1))return "巢穴";if(level()>=3&&!s.partner&&s.trust<2&&near(s.x,s.z,spots.mate,3))return "结识";if(!s.carry&&s.berries&&near(s.x,s.z,spots.berry,2.6))return "摘取";if(!s.carry&&near(s.x,s.z,spots.fish,3.4))return "扑鱼";if(s.carry)return "食物";return "互动"}
  function refresh(){
    const lv=level();$("day").textContent="第 "+s.day+" 天　·　Lv."+lv;
    $("health").style.width=s.hp+"%";$("food").style.width=s.food+"%";$("goal").textContent=goal()[0];$("info").textContent=(s.carry?"衔着"+s.carry:"空口")+"　冬储 "+s.store+"　成长 "+s.xp;
    $("use").textContent=context();$("bite").hidden=lv<2;$("dash").hidden=lv<3;$("use").disabled=context()==="互动";$("attack").disabled=hitDelay>0;$("bite").disabled=biteDelay>0;$("dash").disabled=dashDelay>0
  }
  function foodChoice(){
    const item=s.carry;if(!item)return;
    sheet("衔着"+item,"吃掉可恢复饱食与少量生命，也可以继续叼回石洞。",[
      ["吃掉"+item,()=>{s.food=Math.min(100,s.food+(item==="鱼"?35:22));s.hp=Math.min(100,s.hp+12);s.carry="";save();closeSheet();tell("饱食与生命已恢复")},true],["继续携带",closeSheet]])
  }
  function rest(){
    if(!s.worked){closeSheet();tell("先出洞觅一次食，再回家休息。");return}
    const prev=level(),gain=12+(s.deposited?3:0);s.xp+=gain;s.day++;s.elapsed=0;s.worked=s.deposited=false;s.berries=4;s.food=Math.max(48,s.food-10);s.hp=100;
    s.pigHP=32;[s.px,s.pz]=spots.pig;resetFoes();save();closeSheet();scent=3;
    const unlock=["","","学会撕咬","学会突进，上游出现母熊","北坡发现首领的蹄印"];
    tell("天亮了，成长 +"+gain+(level()>prev?"　Lv."+level()+" "+(unlock[level()]||"体型与力量提升"):""),5)
  }
  function den(){
    if(s.trust===2&&!s.partner&&near(s.mx,s.mz,spots.home,5)){s.partner=true;save();tell("母熊已在石洞定居",4)}
    const rows=[];
    if(s.carry)rows.push(["存下"+s.carry+"　+"+sizeOf(s.carry)+" 冬储",()=>{s.store+=sizeOf(s.carry);s.carry="";s.deposited=true;s.worked=true;save();closeSheet();tell("食物已放进洞穴，可再次互动休息")},true]);
    if(s.partner&&!s.cub&&s.careDay!==s.day&&s.store>=2)rows.push(["给家庭分粮　−2 冬储",()=>{s.store-=2;s.care++;s.careDay=s.day;s.worked=true;if(s.care>=2)s.cub=true;save();closeSheet();tell(s.cub?"洞里传来细小的叫声，你们有幼崽了！":"母熊收下了食物，明天还可以来照料它。",5)},true]);
    rows.push(["休息到明天",rest,!rows.length],["离开洞口",closeSheet]);
    sheet("白桦石洞","冬储 "+s.store+"　｜　"+(s.cub?"幼崽在洞口等你":s.partner?"与母熊一起生活，育幼 "+s.care+"/2":s.trust===2?"等母熊跟到洞口后再一同入巢":"独居")+"　｜　"+(s.worked?"今晚可获得成长":"今日尚未觅食"),rows)
  }
  function interact(){
    if(mode!=="play")return;
    switch(context()){
      case "巢穴":den();break;
      case "结识":
        if(s.meetDay===s.day){tell("母熊记住了你的气味。明天再来。");break}
        if(s.carry!=="鱼"){tell("母熊嗅了嗅溪流。可以带一条鱼给她。");break}
        s.carry="";s.trust++;s.meetDay=s.day;s.worked=true;save();tell(s.trust===2?"母熊愿意跟随你。慢慢带她回洞。":"母熊收下了鱼。另一天再来看看她。",4);break;
      case "摘取":s.berries--;s.carry="浆果";s.worked=true;save();tell("衔起了浆果，回洞存粮或再次互动吃掉。");break;
      case "扑鱼":
        if(!fishWindow()){tell("扑空了！等按钮显示「扑鱼！」再试。");break}
        s.carry="鱼";s.worked=true;save();tell("抓到鱼了！");break;
      case "食物":foodChoice();break;
    }
    refresh()
  }
  const fishWindow=()=>Math.sin(simTime*2.4)>.02;
  function strike(kind){
    if(mode!=="play")return;
    if(kind==="dash"){if(level()<3||dashDelay>0)return;dashDelay=3;dashTime=.28;attackAnim=.28;return}
    const bite=kind==="bite";if(hitDelay>0||(bite&&(level()<2||biteDelay>0)))return;
    attackAnim=.38;hitDelay=bite?.7:.43;if(bite)biteDelay=1.8;
    const targets=[["pig","px","pz","pigHP"],["boss","bx","bz","bossHP"]]
      .filter(([name,x,z,hp])=>s[hp]>0&&(name==="pig"||level()>=4)&&near(s.x,s.z,[s[x],s[z]],bite?2.6:3.1))
      .sort((a,b)=>Math.hypot(s[a[1]]-s.x,s[a[2]]-s.z)-Math.hypot(s[b[1]]-s.x,s[b[2]]-s.z));
    if(!targets.length){tell(bite?"向前撕咬":"挥出熊掌",.6);return}
    const [name,x,z,hp]=targets[0];s.yaw=Math.atan2(s[x]-s.x,s[z]-s.z);
    const dmg=Math.round((10+2*(level()-1))*(bite?1.6:1));s[hp]=Math.max(0,s[hp]-dmg);
    if(!s[hp]){const boss=name==="boss";if(boss)s.bossWon=true;s.store+=boss?4:2;s.worked=true;tell((boss?"击退了断牙！":"野猪逃走了。")+" 带回补给 +"+(boss?4:2),4);save()}
    else tell((name==="boss"?"断牙":"野猪")+"　生命 "+s[hp],1.1);
  }
  function sniff(){if(mode==="play"){scent=6;tell("跟随金色气味，前往"+goal()[2],2.2)}}
  function hurt(n){
    s.hp=Math.max(0,s.hp-n);if(s.hp){tell("受到冲撞　生命 −"+n,1);return}
    s.x=spots.home[0];s.z=spots.home[1]-1.5;s.hp=65;s.food=52;s.carry="";
    [s.px,s.pz]=spots.pig;[s.bx,s.bz]=spots.boss;resetFoes();save();tell("受伤回巢。已入洞的食物仍在。",4)
  }
  function enemy(dt,name,x,z,yaw,spawn){
    const f=foes[name],boss=name==="boss", dx=s.x-s[x],dz=s.z-s[z],dist=Math.hypot(dx,dz),range=boss?9:6.2;
    f.walk=0;f.timer-=dt;
    if(f.phase==="charge"){
      s[x]+=f.dx*dt*(boss?9:7);s[z]+=f.dz*dt*(boss?9:7);f.walk=1;
      if(dist<1.8&&!f.hit&&dashTime<=0){f.hit=true;hurt(boss?28:16)}
      if(f.timer<=0){f.phase="recover";f.timer=boss?1.35:2}return
    }
    if(f.phase==="warn"){if(f.timer<=0){f.phase="charge";f.timer=.68;f.hit=false}return}
    if(f.phase==="recover"&&f.timer>0)return;f.phase="idle";
    if(dist<range&&!near(s.x,s.z,spots.home,3.4)){
      s[yaw]=Math.atan2(dx,dz);if(dist<4.6){f.dx=dx/(dist||1);f.dz=dz/(dist||1);f.phase="warn";f.timer=.95;tell((boss?"断牙":"野猪")+"刨起泥土，快侧移！",.95)}
      else{s[x]+=dx/dist*dt*2;s[z]+=dz/dist*dt*2;f.walk=.75}
    }else{const a=spawn[0]-s[x],b=spawn[1]-s[z],n=Math.hypot(a,b);if(n>.15){s[x]+=a/n*dt*1.35;s[z]+=b/n*dt*1.35;s[yaw]=Math.atan2(a,b);f.walk=.6}}
  }
  function update(dt){
    simTime+=dt;s.elapsed+=dt;s.food=Math.max(0,s.food-dt*.13);if(!s.food){s.hp-=dt*2;if(s.hp<1)hurt(2)}
    for(const [code,delta] of [["ArrowLeft",-.025],["ArrowRight",.025]])if(keys.has(code))cam+=delta*dt*60;
    let x=joyX+Number(keys.has("KeyD"))-Number(keys.has("KeyA")),z=joyY+Number(keys.has("KeyS")||keys.has("ArrowDown"))-Number(keys.has("KeyW")||keys.has("ArrowUp"));
    const n=Math.hypot(x,z);if(n>1){x/=n;z/=n}walk=Math.min(1,n);
    const dx=x*Math.cos(cam)+z*Math.sin(cam),dz=z*Math.cos(cam)-x*Math.sin(cam);
    if(walk>.06&&dashTime<=0)s.yaw=Math.atan2(dx,dz);
    const speed=keys.has("ShiftLeft")?5.8:4.4;
    const nx=clamp(s.x+(dashTime>0?Math.sin(s.yaw)*14:dx*speed)*dt,-25,23),nz=clamp(s.z+(dashTime>0?Math.cos(s.yaw)*14:dz*speed)*dt,-24,20);
    if(!Valley.blocked(nx,s.z))s.x=nx;if(!Valley.blocked(s.x,nz))s.z=nz;
    if(s.pigHP>0)enemy(dt,"pig","px","pz","pyaw",spots.pig);
    if(level()>=4&&!s.bossWon)enemy(dt,"boss","bx","bz","byaw",spots.boss);
    if(s.trust===2&&!s.partner){const a=s.x-s.mx,b=s.z-s.mz,d=Math.hypot(a,b);if(d>1.9){s.mx+=a/d*Math.min(d,4.1*dt);s.mz+=b/d*Math.min(d,4.1*dt)}}
    attackAnim=Math.max(0,attackAnim-dt);hitDelay=Math.max(0,hitDelay-dt);biteDelay=Math.max(0,biteDelay-dt);dashDelay=Math.max(0,dashDelay-dt);dashTime=Math.max(0,dashTime-dt);scent=Math.max(0,scent-dt);
    if(clock>toastUntil)$("message").textContent="";autoSave+=dt;if(autoSave>=4){save();autoSave=0}
  }
  function marker(){
    const [,at,label]=goal(),p=Valley.project(at[0],Valley.height(...at)+1.8,at[1]),m=$("marker"),dist=Math.hypot(s.x-at[0],s.z-at[1]);
    const behind=p[2]<.15;let hx=behind?(p[0]>0?-.8:.8):clamp(p[0],-.8,.8);let hy=behind?-.10:clamp(p[1],-.55,.61);
    m.style.left=(50+hx*50)+"%";m.style.top=(50-hy*50)+"%";m.querySelector("b").textContent=label+" "+Math.round(dist)+"m";m.hidden=dist<2.5;
  }
  function frame(now){
    const dt=Math.min(.05,(now-last)/1000);last=now;clock+=dt;
    if(mode==="play")update(dt);
    const title=!$("menu").hidden;
    Valley.frame(s,{level:level(),walk,action:attackAnim/.38,camera:cam,lift, pigWalk:foes.pig.walk||0,bossWalk:foes.boss.walk||0,scent,target:goal()[1]},title?now/1000:simTime,title);
    if(mode==="play"){refresh();marker();if(context()==="扑鱼")$("use").textContent=fishWindow()?"扑鱼！":"等鱼"}
    requestAnimationFrame(frame)
  }
  $("play").onclick=()=>start(slot);if(read(slot))$("play").firstChild.textContent="继续生活 ";
  $("slots").onclick=listSlots;$("pause").onclick=pause;$("use").onclick=interact;$("sniff").onclick=sniff;
  for(const id of ["attack","bite","dash"])$(id).onclick=()=>strike(id);
  window.addEventListener("keydown",e=>{
    if(e.code==="Escape"){if(mode==="play"){e.preventDefault();pause()}else if(mode==="dialog"){e.preventDefault();closeSheet()}return}
    if(mode!=="play")return;
    if(["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code))e.preventDefault();
    keys.add(e.code);if(e.repeat)return;
    const actions={KeyE:interact,KeyQ:sniff,Space:()=>strike("attack"),KeyR:()=>strike("bite"),KeyF:()=>strike("dash")};actions[e.code]?.()
  });
  window.addEventListener("keyup",e=>keys.delete(e.code));
  const stick=$("stick");function stickMove(e){const r=stick.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/32,y=(e.clientY-r.top-r.height/2)/32,n=Math.max(1,Math.hypot(x,y));joyX=x/n;joyY=y/n;stick.firstElementChild.style.transform="translate("+joyX*29+"px,"+joyY*29+"px)"}
  stick.onpointerdown=e=>{if(stickId!==null)return;stickId=e.pointerId;stick.setPointerCapture(e.pointerId);stickMove(e)};
  stick.onpointermove=e=>{if(stickId===e.pointerId)stickMove(e)};
  stick.onlostpointercapture=()=>{stickId=null;joyX=joyY=0;stick.firstElementChild.style.transform=""};
  const canvas=$("world");
  canvas.onpointerdown=e=>{if(mode==="play"&&!drag){drag=[e.pointerId,e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)}};
  canvas.onpointermove=e=>{if(!drag||drag[0]!==e.pointerId)return;cam-=(e.clientX-drag[1])*.008;lift=clamp(lift+(e.clientY-drag[2])*.028,2.4,8);drag=[e.pointerId,e.clientX,e.clientY]};
  canvas.onlostpointercapture=()=>drag=null;
  window.addEventListener("blur",()=>{if(mode==="play")pause()});
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&mode==="play")pause()});
  window.addEventListener("pagehide",()=>{if($("menu").hidden)save()});
  resetFoes();requestAnimationFrame(frame)
})();
