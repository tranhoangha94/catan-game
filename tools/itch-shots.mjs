// Captures the itch.io cover and screenshots from the running dev server into marketing/.
// Usage: npm run dev, then: node tools/itch-shots.mjs [name...]
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_ = 'http://127.0.0.1:5188/?lang=en', PORT = 9333;
const out = fileURLToPath(new URL('../marketing/', import.meta.url)); mkdirSync(out, { recursive: true });
const exe = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].find(existsSync);
const profile = mkdtempSync(join(tmpdir(), 'hextide-shots-'));
const wait = ms => new Promise(r => setTimeout(r, ms));

// runs in the page: play an all-AI game up to `turn` with drawing off, then hand the frozen position to the player
const midGame = (turn, map = 'medium') => `(async()=>{ const w=ms=>new Promise(r=>setTimeout(r,ms)), up=Board3D.update, fl=Board3D.flash, rs=renderSide;
  TUT.on=false; SETUP.n=4; SETUP.map='${map}'; SETUP.win=10;
  for(let tries=0;tries<20;tries++){ Board3D.update=Board3D.flash=()=>{}; renderSide=()=>{}; SPEED=0; newGame(); G.players[0].ai=true;
    while(G.turn<${turn}&&!G.over){ if(pending) onBoardPick(pending.kind,[...pending.valid][0]); await w(0); }
    if(!G.over&&G.players.every(p=>vp(p)>=3)&&vp(G.players[0])>=5) break; }
  G.gen++; Board3D.update=up; Board3D.flash=fl; renderSide=rs; await w(50); closeModal(); SPEED=1;
  Object.assign(G,{last:null,cur:0,phase:'main',busy:false,rolling:false,over:false,devPlayed:false}); pending=null; G.players[0].ai=false;
  Object.assign(me().res,{wood:3,brick:2,wool:2,grain:2,ore:1}); me().dev=['road','knight']; me().newDev=[]; render(); await w(3200); })()`;
const cam = (x, y, z) => `Board3D.controls.maxPolarAngle=1.4; Board3D.controls.minDistance=3; Board3D.camera.position.set(${x},${y},${z});`;

const cover = `(async()=>{ await ${midGame(56)};
  const c=Board3D.camera; document.querySelectorAll('header,aside,#banner,#coach,#toast,#vignette').forEach(e=>e.style.display='none');
  c.clearViewOffset(); Board3D.controls.target.set(0,0,-1.45); Board3D.scene.traverse(o=>{ if(o.isSprite&&o.renderOrder===5) o.visible=false; }); ${cam(1.2, 6.7, 8.6)}
  const d=document.createElement('div'); d.innerHTML=\`<style>
   .cv{position:fixed;inset:0;z-index:50;pointer-events:none;background:linear-gradient(180deg,rgba(6,24,40,.82) 0,rgba(6,24,40,.35) 26%,transparent 42%,transparent 72%,rgba(6,24,40,.6) 100%)}
   .cv h1{position:absolute;top:20px;left:0;right:0;margin:0;text-align:center;font:700 96px/1 "Palatino Linotype",Palatino,serif;letter-spacing:2px;color:#ffe3a0;-webkit-text-stroke:2px #5a2f0a;paint-order:stroke fill;text-shadow:0 5px 0 #7a430f,0 10px 26px rgba(0,0,0,.65)}
   .cv p{position:absolute;top:122px;left:0;right:0;margin:0;text-align:center;font:600 25px/1 "Palatino Linotype",Palatino,serif;letter-spacing:1.5px;color:#fff;text-shadow:0 2px 8px #04121f,0 0 3px #04121f}
   .cv div{position:absolute;bottom:14px;left:0;right:0;display:flex;justify-content:center;gap:20px}
   .cv .av{width:104px;height:104px;filter:drop-shadow(0 6px 10px rgba(0,0,0,.55));animation:none}</style>
   <div class="cv"><h1>Hextide</h1><p>Isles of the Trade Guild</p><div>\${[1,0,2,3].map(avatar).join('')}</div></div>\`;
  document.body.append(d); await new Promise(r=>setTimeout(r,900)); })()`;

const SHOTS = {
  cover: { w: 630, h: 500, dpr: 2, js: cover },
  '1-board': { js: `(async()=>{ await ${midGame(56)} })()` },
  '2-best-spots': { js: `(async()=>{ const w=ms=>new Promise(r=>setTimeout(r,ms)); TUT.on=true; TUT.seen.clear(); TUT.seen.add('welcome'); SETUP.map='medium'; startFromSetup(); while(!(pending&&pending.kind==='vertex')) await w(50); await w(2800); })()` },
  '3-dice': { js: `(async()=>{ await ${midGame(40)}; G.phase='roll'; render(); act('roll'); await new Promise(r=>setTimeout(r,430)); })()` },
  '4-islands': { js: `(async()=>{ await ${midGame(60, 'large')}; document.querySelectorAll('header,aside,#banner').forEach(e=>e.style.display='none'); Board3D.camera.clearViewOffset(); ${cam(3.6, 2.7, 6.4)} await new Promise(r=>setTimeout(r,700)); })()` },
  '5-trade': { js: `(async()=>{ await ${midGame(44)}; G.players.slice(1).forEach(p=>p.res.grain=3); openPlayerTrade(); T.give.wood=2; T.want.grain=1; tPropose(); await new Promise(r=>setTimeout(r,300)); })()` },
};

const chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--mute-audio', '--hide-scrollbars', '--no-first-run', '--enable-gpu', '--use-angle=d3d11', 'about:blank'], { stdio: 'ignore' });
try {
  let target;
  for (let i = 0; i < 60 && !target; i++) { await wait(250); try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t => t.type === 'page'); } catch { /* not up yet */ } }
  const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
  let id = 0; const calls = new Map();
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { calls.get(d.id)(d); calls.delete(d.id); } };
  const send = (method, params = {}) => new Promise((res, rej) => { calls.set(++id, d => d.error ? rej(new Error(d.error.message)) : res(d.result)); ws.send(JSON.stringify({ id, method, params })); });
  const run = async js => { const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  const only = process.argv.slice(2);
  for (const [name, s] of Object.entries(SHOTS)) {
    if (only.length && !only.includes(name)) continue;
    await send('Emulation.setDeviceMetricsOverride', { width: s.w || 1280, height: s.h || 720, deviceScaleFactor: s.dpr || 1.5, mobile: false });
    await send('Page.navigate', { url: URL_ }); await wait(800);
    for (let i = 0; i < 80 && !(await run(`!!document.querySelector('.setup')`)); i++) await wait(250);
    await run(s.js);
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(out, `${name}.png`), Buffer.from(data, 'base64')); console.log(name, (data.length * .75 / 1024 | 0) + ' KB');
  }
  await send('Browser.close').catch(() => {});
} finally { await wait(500); chrome.kill(); await wait(500); try { rmSync(profile, { recursive: true, force: true }); } catch { /* still locked */ } }
