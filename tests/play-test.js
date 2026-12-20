const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{const b=await pw.chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const p=await b.newPage({viewport:{width:1280,height:860}});const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
const st=async()=>JSON.parse(await p.evaluate(()=>render_game_to_text()));
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);
// ---- 1. hands-on: real inputs in the 3D view ----
await p.locator('#ui button',{hasText:'SKIP'}).click({force:true});await p.waitForTimeout(300);
await p.locator('#ui button',{hasText:'START'}).click({force:true});await p.waitForTimeout(500);
const scr=(x,y,h=0)=>p.evaluate(([x,y,h])=>{const v=new THREE.Vector3(x,h,y).project(R3.camera),r=document.getElementById('g3').getBoundingClientRect();return [r.left+(v.x+1)/2*r.width,r.top+(1-v.y)/2*r.height];},[x,y,h]);
let s=await st();console.log('hands-on map',s.map,'ai',s.tiger.ai);
for(const k of ['d','d','s','s']){await p.keyboard.down(k);await p.evaluate(()=>advanceTime(400));await p.keyboard.up(k);}
await p.keyboard.press(' ');await p.evaluate(()=>advanceTime(2000));
s=await st();const rd=await p.evaluate(()=>{const S=__game.S;for(let y=2;y<13;y++)for(let x=2;x<22;x++)if(S.gr[y][x]===0&&!(x===S.crate.x&&y===S.crate.y)&&Math.hypot(x-S.tiger.x,y-S.tiger.y)>3)return [x,y];});
let [cx,cy]=await scr(rd[0]+.5,rd[1]+.5);await p.mouse.click(cx,cy);await p.evaluate(()=>advanceTime(500));
[cx,cy]=await scr(rd[0]+.5,rd[1]+.5);await p.mouse.click(cx,cy,{button:'right'});await p.evaluate(()=>advanceTime(3000));
await p.waitForTimeout(500);await p.screenshot({path:'tests/shots/play-day.png'});
await p.evaluate(()=>{__game.S.time=75;advanceTime(4000);});await p.waitForTimeout(500);await p.screenshot({path:'tests/shots/play-dusk.png'});
await p.evaluate(()=>{__game.S.time=135;advanceTime(5000);});await p.waitForTimeout(500);await p.screenshot({path:'tests/shots/play-night.png'});
s=await st();console.log('after hands-on: mode',s.mode,'time_left',s.time_left,'stress',s.tiger.stress,'bars',s.barricades.length);
// ---- 2 + 3 run with the 3D drawing paused (same game logic, much faster) ----
const res=await p.evaluate(()=>{R3_saved=R3;R3=null;const out={bot:[],monkey:[],viol:[]};
  const check=(tag)=>{const S=__game.S,t=S.tiger,d=S.drone,g=S.gr[t.y]&&S.gr[t.y][t.x];
    if(!(g===0||g===2))out.viol.push(tag+' tiger on blocked tile '+t.x+','+t.y+' g='+g);
    if(t.stress<0||t.stress>100||isNaN(t.stress))out.viol.push(tag+' stress '+t.stress);
    if(d.batt<0||d.batt>100.01)out.viol.push(tag+' battery '+d.batt);if(d.x<0||d.x>24||d.y<0||d.y>15)out.viol.push(tag+' drone out of map');
    if(S.bars.size>6)out.viol.push(tag+' too many barricades');if(S.cc>3)out.viol.push(tag+' cc>3');
    for(const r of S.res)if(r.x<0||r.x>24||r.y<0||r.y>15||isNaN(r.x))out.viol.push(tag+' resident off map');};
  // bot: push the calm tiger towards the crate, back off when stressed, send nearby residents home
  for(let m=0;m<6;m++)for(let rep=0;rep<2;rep++){__game.start(m);const S=__game.S;let steps=0;
    while(!S.out&&steps<12000){const t=S.tiger,d=S.drone,c={x:S.crate.x+.5,y:S.crate.y+.5};
      if(steps%10===0){const dx=c.x-t.px,dy=c.y-t.py,L=Math.hypot(dx,dy)||1,calm=t.stress<42;
        const tx=t.px-dx/L*(calm?1.7:3.2),ty=t.py-dy/L*(calm?1.7:3.2);
        const mx=tx-d.x,my=ty-d.y,ml=Math.hypot(mx,my);if(!d.dock&&ml>.05){const k=Math.min(1,6*10/60/ml);d.x+=mx*k;d.y+=my*k;}
        d.loud=calm&&!d.dock&&d.batt>20;if(d.batt<18&&!d.dock){d.loud=false;}
        for(const r of S.res)if(r.state==='out'&&Math.hypot(r.x-t.px,r.y-t.py)<3.2)__game.act(r.x,r.y,false);}
      advanceTime(1000/60);steps++;if(steps%30===0)check('bot');}
    out.bot.push({map:S.map,win:S.out&&S.out.win,reason:S.out&&S.out.reason,t:Math.round(S.time),cc:S.cc,peak:S.tiger.peak|0});}
  // monkey: random clicks/sirens/barricades/drone keys for full matches
  for(let m=0;m<6;m++){__game.start(m);const S=__game.S;let steps=0;
    while(!S.out&&steps<12000){if(steps%20===0){const x=Math.random()*24,y=Math.random()*15,r=Math.random();
        if(r<.15)__game.act(x,y,true);else if(r<.5)__game.act(x,y,false);
        const d=S.drone;d.x=Math.min(23.5,Math.max(.5,d.x+(Math.random()-.5)*2));d.y=Math.min(14.5,Math.max(.5,d.y+(Math.random()-.5)*2));if(Math.random()<.2&&!d.dock)d.loud=!d.loud;}
      advanceTime(1000/60);steps++;if(steps%15===0)check('monkey');}
    out.monkey.push({map:S.map,ended:!!S.out,reason:S.out&&S.out.reason,t:Math.round(S.time)});}
  R3=R3_saved;return out;});
console.log('BOT',JSON.stringify(res.bot));console.log('MONKEY',JSON.stringify(res.monkey));console.log('VIOLATIONS',res.viol.length,JSON.stringify(res.viol.slice(0,6)));
console.log('errors',errs);await b.close();})();
