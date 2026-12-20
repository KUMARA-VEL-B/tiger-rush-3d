const pw=require(require('child_process').execSync('npm root -g').toString().trim()+'/playwright');
(async()=>{const b=await pw.chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:1280,height:860}});const errs=[];p.on('pageerror',e=>errs.push(String(e)));
await p.goto('http://localhost:8766/index.html');await p.waitForTimeout(1500);
const knobs=JSON.parse(process.argv[2]||'{}');
const r=await p.evaluate(async(k)=>{Object.assign(BAL,k);const sv=R3;R3=null;const out=[];
 for(let m=0;m<6;m++)for(let rep=0;rep<3;rep++){__game.start(m);const S=__game.S;let st=0;
  while(!S.out&&st<12000){const t=S.tiger,d=S.drone,c={x:S.crate.x+.5,y:S.crate.y+.5};
   if(st%10===0){const dx=c.x-t.px,dy=c.y-t.py,L=Math.hypot(dx,dy)||1,calm=t.stress<42;
    const tx=t.px-dx/L*(calm?1.7:3.2),ty=t.py-dy/L*(calm?1.7:3.2),mx=tx-d.x,my=ty-d.y,ml=Math.hypot(mx,my);
    if(!d.dock&&ml>.05){const q=Math.min(1,1/ml);d.x+=mx*q;d.y+=my*q;}
    d.loud=calm&&!d.dock&&d.batt>20;
    for(const r of S.res)if(r.state==='out'&&Math.hypot(r.x-t.px,r.y-t.py)<3.2)__game.act(r.x,r.y,false);}
   advanceTime(1000/60);st++;}
  out.push([S.map.split(' ')[0],S.out.win?Math.round(S.time):'L:'+S.out.reason]);}
 R3=sv;return {out,ai:RUST?"rust":"js"};},knobs);
console.log(JSON.stringify(knobs),r.ai);const g={};r.out.forEach(([m,v])=>(g[m]=g[m]||[]).push(v));for(const m in g)console.log(' ',m.padEnd(10),g[m].join(' '));
console.log(' errors',errs.length);await b.close();})();
