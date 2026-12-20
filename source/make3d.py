# Builds ../index.html (3D) from game-2d.html + renderer3d.js + ../rust/tiger_ai.wasm.
# Run from the repo root:  python3 source/make3d.py
import os;os.chdir(os.path.dirname(os.path.abspath(__file__))+'/..')
src=open('source/game-2d.html').read();s=src
def rep(a,b):
    global s
    assert s.count(a)==1,a[:70]; s=s.replace(a,b)
r3=open('source/renderer3d.js').read()
assert r3.count("const R3 = (() => {")==1 and r3.rstrip().endswith("})();")
r3=r3.replace("const R3 = (() => {","try { R3 = (() => {",1).rstrip()[:-len("})();")]+"})(); } catch (e) { console.warn('3D view unavailable, using the 2D view', e); R3 = null; }\n"
rep("<title>Tiger Rush</title>","<title>Tiger Rush 3D</title>")
rep("#stage{position:relative;","#g3{position:absolute;left:0;top:9.639%;width:100%;height:90.361%;z-index:0;display:block}\n#c{position:relative;z-index:1}\n#ui{z-index:2}\n#stage{position:relative;")
rep("<script>\n// Coordinates:",'<script src="lib/three.min.js"></script><script src="lib/GLTFLoader.js"></script><script src="models/assets.js"></script>\n<script>\n// Coordinates:')
rep("let S=null,mode='title',endAt=0;","let S=null,mode='title',endAt=0,R3=null;")
rep("""  g.save();g.translate(0,HUD);
  g.drawImage(S.mapImg,0,0);""","""  g.save();g.translate(0,HUD);
  if(R3){   // 3D build: the world is drawn by the WebGL layer underneath; this canvas keeps only HUD and messages
    g.clearRect(0,0,MW,MH);
    if(S.msg){g.font='600 14px '+MONO;const w=g.measureText(S.msg.t).width+28;g.globalAlpha=Math.min(1,S.msg.life*2);
      g.fillStyle='rgba(20,24,27,.9)';g.fillRect(MW/2-w/2,12,w,30);g.fillStyle='#efe4cc';g.fillText(S.msg.t,MW/2-w/2+14,32);g.globalAlpha=1;}
    g.restore();hud();if(mode==='end')endScreen();return;}
  g.drawImage(S.mapImg,0,0);""")
rep("  if(my<0)return;act(mx/T,my/T,e.button===2||e.shiftKey);","  if(R3){const pk=R3.pick(e.clientX,e.clientY);if(pk)act(pk.x,pk.y,e.button===2||e.shiftKey);return;}\n  if(my<0)return;act(mx/T,my/T,e.button===2||e.shiftKey);")
rep("// ---------- loop + test hooks ----------",r3+"\n// ---------- loop + test hooks ----------")
rep("drawAll();syncUI();requestAnimationFrame(frame);}","drawAll();syncUI();if(R3)R3.render();requestAnimationFrame(frame);}")
rep("update(1/60);drawAll();syncUI();};","update(1/60);drawAll();syncUI();if(R3)R3.render();};")
rep("return JSON.stringify({mode,map:S.map,","return JSON.stringify({mode,view:R3&&R3.ready?'3d':'2d',map:S.map,")
s=s.replace('content="Tiger Rush is a three-minute top-down browser game','content="Tiger Rush 3D is a three-minute 3D browser game, with Blender-made models,')
# ---- 3D only: fullscreen = whole page (game + HUD + controls stay aligned); auto-enter on first click/key and on each match start ----
rep("#stage:fullscreen{background:#14181b;display:flex;align-items:center;justify-content:center}\n#stage:fullscreen canvas{width:auto;height:100vh;border-radius:0}\n","")
rep("  if(k==='f'){document.fullscreenElement?document.exitFullscreen():document.getElementById('stage').requestFullscreen?.().catch(()=>{});return;}",
    "  if(k==='f'){if(document.fullscreenElement){fsOptOut=true;document.exitFullscreen();}else{fsOptOut=false;goFull();}return;}")
rep("function start(force){","""let fsOptOut=false;   // the player pressed F to leave fullscreen: respect that until they press F again
function goFull(){if(!fsOptOut&&!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>{});}
addEventListener('pointerdown',goFull,{capture:true,once:true});addEventListener('keydown',e=>{if(e.key.toLowerCase()!=='f')goFull();},{capture:true,once:true});
function start(force){goFull();""")
# ---- 3D only: tiger decisions in Rust (WebAssembly), panic leap over barricades ----
import base64 as _b64
WASM=_b64.b64encode(open('rust/tiger_ai.wasm','rb').read()).decode()
rep("function tigerChoose(){","""// Rust tiger AI (rust/tiger_ai.rs -> WebAssembly). Loads async; until then, and if it ever fails, the JS version below runs.
let RUST=null,rustMap=null;
try{WebAssembly.instantiate(Uint8Array.from(atob('"""+WASM+"""'),c=>c.charCodeAt(0))).then(r=>{RUST=r.instance.exports;}).catch(e=>console.warn('Rust AI unavailable, using JS',e));}catch(e){}
function tigerChooseRust(){
  const R=RUST,t=S.tiger,mem=R.memory.buffer,tl=new Uint8Array(mem,R.tiles_ptr(),W*H);
  if(rustMap!==S){new Float32Array(mem,R.parkd_ptr(),W*H).set(S.parkD);rustMap=S;}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=y*W+x;tl[k]=S.bars.has(k)?2:walkP(x,y)?1:0;}
  const src=sources().slice(0,8),sa=new Float32Array(mem,R.src_ptr(),32),ppl=S.res.slice(0,32),pa=new Float32Array(mem,R.people_ptr(),64);
  src.forEach((q,i)=>sa.set([q.x,q.y,q.str,q.r],i*4));ppl.forEach((r,i)=>{pa[i*2]=r.x;pa[i*2+1]=r.y;});
  const v=R.choose(t.x,t.y,t.prev?t.prev.x:-99,t.prev?t.prev.y:-99,t.stress,t.bolt>0?1:0,S.crate.x,S.crate.y,S.fin30?8:6,src.length,ppl.length,(Math.random()*4294967295)>>>0||1);
  return [v&255,(v>>8)&255,(v>>16)&1];
}
function tigerChoose(){if(RUST)return tigerChooseRust();""")
rep("    t.prog+=sp*dt;\n","    t.prog+=(t.jump?2.4:sp)*dt;\n")
rep("    if(t.prog>=1){t.prev={x:t.x,y:t.y};t.x=t.to.x;t.y=t.to.y;t.to=null;t.prog=0;","    if(t.prog>=1){t.prev={x:t.x,y:t.y};t.x=t.to.x;t.y=t.to.y;t.to=null;t.prog=0;t.jump=false;")
rep("    const[nx,ny]=tigerChoose();\n    if(nx===t.x&&ny===t.y)t.wait=.7;else{t.to={x:nx,y:ny};t.dir=Math.atan2(ny-t.y,nx-t.x);}",
    "    const[nx,ny,jump]=tigerChoose();\n    if(nx===t.x&&ny===t.y)t.wait=.7;else{t.to={x:nx,y:ny};t.dir=Math.atan2(ny-t.y,nx-t.x);t.jump=!!jump;\n      if(jump){flash('The panicked tiger LEAPT over the barricade!');tone(500,900,.25,'triangle',.05);}}")
rep("tiger:{x:+t.px.toFixed(2),y:+t.py.toFixed(2),stress:t.stress|0,","tiger:{x:+t.px.toFixed(2),y:+t.py.toFixed(2),stress:t.stress|0,jumping:!!t.jump,ai:RUST?'rust':'js',")
# 3D: arc over the barricade, legs tucked
rep("P.tiger.visible = vis; P.tiger.position.set(t.px, 0, t.py); P.tiger.rotation.y = face;",
    "P.tiger.visible = vis; P.tiger.position.set(t.px, t.jump ? Math.sin(Math.min(1, t.prog) * Math.PI) * 1.1 : 0, t.py); P.tiger.rotation.y = face; P.tiger.rotation.z = t.jump ? (.5 - Math.min(1, t.prog)) * .6 : 0;")
rep("P.tiger.getObjectByName(n).rotation.z = moving ? Math.sin(gait) * .6 * k : 0;","P.tiger.getObjectByName(n).rotation.z = t.jump ? (n[4] === 'F' ? 1 : -1) * .9 : moving ? Math.sin(gait) * .6 * k : 0;")
# ---- 3D only: balance (weaker bait, slower calm-down), 3rd Rail Colony crossing, bait ring clipped to the city ----
rep("let S=null,mode='title',endAt=0,R3=null;","let S=null,mode='title',endAt=0,R3=null;\nconst BAL={baitK:.25,baitR:3.5,baitR30:5,decay:2.5,decayPark:4};   // balance knobs (tuned with the win-seeking bot)\nconst baitR=()=>S.fin30?BAL.baitR30:BAL.baitR;")
rep("S.crate.x,S.crate.y,S.fin30?8:6,src.length,ppl.length,","S.crate.x,S.crate.y,baitR(),BAL.baitK,src.length,ppl.length,")
rep("const t=S.tiger,src=sources(),baitR=S.fin30?8:6;","const t=S.tiger,src=sources(),bR=baitR();")
rep("if(t.stress<50&&dc<baitR)c-=(baitR-dc)*.85;","if(t.stress<50&&dc<bR)c-=(bR-dc)*BAL.baitK;")
rep("if(n>.05)t.stress+=n*14*dt;else t.stress-=(S.gr[t.y][t.x]===PARK?10:6)*dt;","if(n>.05)t.stress+=n*14*dt;else t.stress-=(S.gr[t.y][t.x]===PARK?BAL.decayPark:BAL.decay)*dt;")
rep("ops:[[RAIL,1,7,22,1],[ROAD,8,7,1,1],[ROAD,16,7,1,1],","ops:[[RAIL,1,7,22,1],[ROAD,8,7,1,1],[ROAD,12,7,1,1],[ROAD,16,7,1,1],")
rep("baitRing = ring(6, .06, 0x3aa6a0, .55)","baitRing = ring(1, .06 / 4.5, 0x3aa6a0, .55)")
rep("baitRing.scale.setScalar(S.fin30 ? 8 / 6 : 1);","baitRing.scale.setScalar(baitR());")
rep("renderer.outputEncoding = THREE.sRGBEncoding;","renderer.outputEncoding = THREE.sRGBEncoding; renderer.localClippingEnabled = true;")
rep("  dyn.add(stressRing, baitRing, loudRing, seen);","""  // keep ground rings inside the city: clip at the map edges
  baitRing.material.clippingPlanes = loudRing.material.clippingPlanes = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 0), new THREE.Plane(new THREE.Vector3(-1, 0, 0), W), new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Plane(new THREE.Vector3(0, 0, -1), H)];
  dyn.add(stressRing, baitRing, loudRing, seen);""")
open('index.html','w').write(s);print('built',len(s))
