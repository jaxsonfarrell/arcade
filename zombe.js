const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const input = {}; let touchMove = { x: 0, y: 0 }, aiming = { x: W / 2, y: H / 2 }, shooting = false, fireHeld = false, firePointer = null, started = false, paused = false, last = 0, messageTimer;
let audioContext;
const player = { x: W / 2, y: H / 2, r: 16, health: 100, gun: 1, shotCooldown: 0, invincible: 0 };
let wave = 1, zombies = [], bullets = [], sparks = [], drop = null, waveEnding = false;
const ui = { wave: document.querySelector('#wave'), health: document.querySelector('#healthText'), healthBar: document.querySelector('#healthBar'), gun: document.querySelector('#gun'), overlay: document.querySelector('#instructions'), message: document.querySelector('#waveMessage'), crosshair: document.querySelector('#crosshair') };
const fireButton = document.createElement('button');
fireButton.className = 'phone-fire'; fireButton.type = 'button'; fireButton.textContent = 'FIRE!';
document.querySelector('.game-shell').append(fireButton);
const phoneStyle = document.createElement('style');
phoneStyle.textContent = `.phone-fire{display:none;position:fixed;right:22px;bottom:28px;z-index:40;width:104px;height:104px;border:4px solid #fff7;border-radius:50%;background:#ff5f59;color:#fff;font:900 19px Nunito;box-shadow:0 8px 20px #0008;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}.phone-fire:active{scale:.92;background:#ffb057}@media(max-width:900px){.phone-fire{display:block}}`;
document.head.append(phoneStyle);
function aimNearest(){const target=zombies.slice().sort((a,b)=>Math.hypot(a.x-player.x,a.y-player.y)-Math.hypot(b.x-player.x,b.y-player.y))[0];if(target)aiming={x:target.x,y:target.y};}
fireButton.addEventListener('pointerdown', e => {
  if (firePointer !== null) return;
  e.preventDefault();
  firePointer = e.pointerId;
  fireHeld = true;
  aimNearest();
  if (fireButton.setPointerCapture) fireButton.setPointerCapture(e.pointerId);
});
fireButton.addEventListener('pointermove', e => {
  if (e.pointerId !== firePointer) return;
  e.preventDefault();
  aimNearest();
});
function releaseFire(e) {
  if (e.pointerId !== firePointer) return;
  firePointer = null;
  fireHeld = false;
}
for (const event of ['pointerup','pointercancel','lostpointercapture']) fireButton.addEventListener(event, releaseFire);
for (const event of ['contextmenu','selectstart']) fireButton.addEventListener(event, e => e.preventDefault());
window.addEventListener('blur', () => { firePointer = null; fireHeld = false; });

function sound(type) {
  // Browsers allow this only after the player presses Start, which keeps the game quiet until it is played.
  if (!audioContext) return;
  const now = audioContext.currentTime;
  const tone = (frequency, endFrequency, length, volume, wave = 'square', delay = 0) => {
    const oscillator = audioContext.createOscillator(), gain = audioContext.createGain();
    oscillator.type = wave; oscillator.frequency.setValueAtTime(frequency, now + delay); oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), now + delay + length);
    gain.gain.setValueAtTime(volume, now + delay); gain.gain.exponentialRampToValueAtTime(.001, now + delay + length);
    oscillator.connect(gain).connect(audioContext.destination); oscillator.start(now + delay); oscillator.stop(now + delay + length);
  };
  if (type === 'shoot') tone(520, 150, .09, .035, 'square');
  if (type === 'hit') tone(160, 75, .08, .035, 'sawtooth');
  if (type === 'zombie') tone(130, 55, .18, .045, 'sawtooth');
  if (type === 'power') { tone(260, 650, .18, .055, 'triangle'); tone(420, 900, .22, .04, 'triangle', .1); }
  if (type === 'wave') { tone(330, 510, .14, .055, 'square'); tone(510, 760, .19, .05, 'square', .12); }
  if (type === 'gameover') { tone(170, 45, .55, .06, 'sawtooth'); }
}
function showMessage(html, duration = 1200) { ui.message.innerHTML = html; ui.message.classList.add('show'); clearTimeout(messageTimer); messageTimer = setTimeout(() => ui.message.classList.remove('show'), duration); }
function updateHUD() { ui.wave.innerHTML = `${wave} <i>/ 20</i>`; ui.health.textContent = `${Math.max(0, Math.ceil(player.health))} / 100`; ui.healthBar.style.width = `${Math.max(0, player.health)}%`; ui.gun.textContent = `LV. ${player.gun}`; }
function spawnWave() { zombies = []; bullets = []; drop = null; waveEnding = false; const count = Math.min(4 + wave * 2, 28); for (let i = 0; i < count; i++) spawnZombie(i === count - 1); showMessage(`WAVE ${wave}<br><small>${count} ZOMBES INCOMING</small>`, 1500); sound('wave'); updateHUD(); window.ZombeScoreboard?.record(wave); }
function spawnZombie(golden) { const edge = Math.floor(Math.random() * 4); const pad = 35; let x, y; if(edge === 0){x=-pad;y=Math.random()*H}else if(edge===1){x=W+pad;y=Math.random()*H}else if(edge===2){x=Math.random()*W;y=-pad}else{x=Math.random()*W;y=H+pad} const hp = 2 + Math.floor(wave * .7); zombies.push({x,y,r: golden ? 22 : 17 + Math.random()*5,hp: golden ? hp * 1.35 : hp,speed: 25 + wave * 3 + Math.random()*16,golden,hit:0}); }
function shoot() { if (!(shooting || fireHeld || input[' ']) || player.shotCooldown > 0 || !started || paused || waveEnding) return; const dx=aiming.x-player.x, dy=aiming.y-player.y, len=Math.hypot(dx,dy)||1; player.shotCooldown=Math.max(.10,.29-player.gun*.008); bullets.push({x:player.x,y:player.y,vx:dx/len*(420+player.gun*9),vy:dy/len*(420+player.gun*9),damage:1+Math.floor(player.gun/3),life:1}); sound('shoot'); }
function burst(x,y,color,count=8){for(let i=0;i<count;i++){const a=Math.random()*Math.PI*2,s=35+Math.random()*110;sparks.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.35+Math.random()*.25,color})}}
function finishWave() { if(waveEnding) return; waveEnding=true; sound('wave'); if(wave===20){showMessage('YOU SURVIVED!<br><small>ZOMBE MASTER</small>',5000); started=false; setTimeout(()=>{ui.overlay.classList.remove('hidden'); document.querySelector('#start').textContent='Play again →';},2000); return;} wave++; setTimeout(spawnWave,1000); }
function update(dt) { if(!started||paused)return; const speed=175; let dx=(input.d||input.arrowright?1:0)-(input.a||input.arrowleft?1:0)+touchMove.x,dy=(input.s||input.arrowdown?1:0)-(input.w||input.arrowup?1:0)+touchMove.y; const l=Math.hypot(dx,dy)||1; player.x=Math.max(player.r,Math.min(W-player.r,player.x+dx/l*speed*dt));player.y=Math.max(player.r,Math.min(H-player.r,player.y+dy/l*speed*dt));player.shotCooldown-=dt;player.invincible-=dt;shoot();
 bullets.forEach(b=>{b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt});bullets=bullets.filter(b=>b.life>0&&b.x>-5&&b.x<W+5&&b.y>-5&&b.y<H+5);
 zombies.forEach((z,zi)=>{const dx=player.x-z.x,dy=player.y-z.y,l=Math.hypot(dx,dy)||1;z.x+=dx/l*z.speed*dt;z.y+=dy/l*z.speed*dt;z.hit-=dt;if(l<z.r+player.r&&player.invincible<=0){player.health-=7+wave*.35;player.invincible=.38;sound('zombie');burst(player.x,player.y,'#ff6565',5);if(player.health<=0){started=false;sound('gameover');showMessage('YOU GOT ZOMBED!',3000);setTimeout(()=>{ui.overlay.classList.remove('hidden');document.querySelector('#start').textContent='Try again →';},1000)}}});
 bullets.forEach(b=>zombies.forEach(z=>{if(z.hp>0&&Math.hypot(b.x-z.x,b.y-z.y)<z.r+4){z.hp-=b.damage;z.hit=.1;b.life=0;sound('hit');burst(b.x,b.y,z.golden?'#ffe36d':'#8dff8b',3)}}));
 const fallen=zombies.filter(z=>z.hp<=0); fallen.forEach(z=>{sound('zombie');burst(z.x,z.y,z.golden?'#ffe36d':'#70e982',z.golden?18:7);if(z.golden)drop={x:z.x,y:z.y,r:20};}); zombies=zombies.filter(z=>z.hp>0);
 if(drop&&Math.hypot(player.x-drop.x,player.y-drop.y)<player.r+drop.r){player.gun=Math.min(20,player.gun+1);drop=null;sound('power');showMessage(`BLASTER LEVEL ${player.gun}!<br><small>POWER UP</small>`,1400);burst(player.x,player.y,'#a7eaff',20);}
 sparks.forEach(s=>{s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt});sparks=sparks.filter(s=>s.life>0);if(zombies.length===0&&!drop&&!waveEnding)finishWave();updateHUD(); }
function circle(x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
function draw(){ctx.clearRect(0,0,W,H);ctx.fillStyle='#1c3340';ctx.fillRect(0,0,W,H);ctx.strokeStyle='#284959';ctx.lineWidth=2;for(let x=-100;x<W+100;x+=80){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x-120,H);ctx.stroke()}for(let y=0;y<H;y+=75){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
 zombies.forEach(z=>{circle(z.x+4,z.y+7,z.r,'#0a1820aa');circle(z.x,z.y,z.r,z.golden?'#e7b93f':'#6eb85e');circle(z.x-z.r*.31,z.y-z.r*.13,3,'#17232c');circle(z.x+z.r*.31,z.y-z.r*.13,3,'#17232c');ctx.fillStyle='#375e39';ctx.fillRect(z.x-z.r*.32,z.y+z.r*.28,z.r*.65,3);if(z.golden){ctx.strokeStyle='#fff0a4';ctx.lineWidth=2;ctx.beginPath();ctx.arc(z.x,z.y,z.r+5,0,Math.PI*2);ctx.stroke()}});
 if(drop){circle(drop.x,drop.y,27,'#f5db5c55');circle(drop.x,drop.y,19,'#6acff2');ctx.fillStyle='#eaffff';ctx.fillRect(drop.x-11,drop.y-4,24,8);ctx.fillRect(drop.x+7,drop.y-10,7,18)}
 sparks.forEach(s=>circle(s.x,s.y,2+s.life*3,s.color));bullets.forEach(b=>circle(b.x,b.y,4,'#ebff91'));
 const a=Math.atan2(aiming.y-player.y,aiming.x-player.x);ctx.save();ctx.translate(player.x,player.y);ctx.rotate(a);ctx.fillStyle='#a8e5ff';ctx.fillRect(0,-5,27,10);ctx.fillStyle=player.invincible>0?'#ff9a9a':'#7cceec';circle(0,0,player.r,'#7cceec');ctx.restore();requestAnimationFrame(draw)}
function canvasPoint(e){const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}}
canvas.addEventListener('mousemove',e=>{aiming=canvasPoint(e);const r=canvas.getBoundingClientRect();ui.crosshair.style.display='block';ui.crosshair.style.left=`${e.clientX-r.left}px`;ui.crosshair.style.top=`${e.clientY-r.top}px`});canvas.addEventListener('mouseleave',()=>ui.crosshair.style.display='none');canvas.addEventListener('mousedown',()=>shooting=true);window.addEventListener('mouseup',()=>shooting=false);canvas.addEventListener('touchstart',e=>{e.preventDefault();for(const touch of e.touches){const p=canvasPoint(touch);if(p.x<W*.47){touchMove={x:(p.x-W*.23)/(W*.23),y:(p.y-H*.5)/(H*.5)}}else{aiming=p;shooting=true}}},{passive:false});canvas.addEventListener('touchmove',e=>{e.preventDefault();for(const touch of e.touches){const p=canvasPoint(touch);if(p.x<W*.47){touchMove={x:(p.x-W*.23)/(W*.23),y:(p.y-H*.5)/(H*.5)}}else{aiming=p;shooting=true}}},{passive:false});canvas.addEventListener('touchend',e=>{shooting=false;touchMove={x:0,y:0};for(const touch of e.touches){const p=canvasPoint(touch);if(p.x<W*.47){touchMove={x:(p.x-W*.23)/(W*.23),y:(p.y-H*.5)/(H*.5)}}else{shooting=true}}},{passive:false});
window.addEventListener('keydown',e=>{input[e.key.toLowerCase()]=true;if(e.key.startsWith('Arrow')||e.code==='Space')e.preventDefault()});window.addEventListener('keyup',e=>input[e.key.toLowerCase()]=false);document.querySelector('#start').addEventListener('click',()=>{audioContext ||= new (window.AudioContext || window.webkitAudioContext)();audioContext.resume();player.x=W/2;player.y=H/2;player.health=100;player.gun=1;wave=1;started=true;ui.overlay.classList.add('hidden');spawnWave()});document.querySelector('#pause').addEventListener('click',()=>{if(!started)return;paused=!paused;document.querySelector('#pause').textContent=paused?'▶':'Ⅱ';if(paused)showMessage('PAUSED',999999);else ui.message.classList.remove('show')});
function loop(t){const dt=Math.min(.04,(t-last)/1000||0);last=t;update(dt);requestAnimationFrame(loop)}requestAnimationFrame(loop);draw();updateHUD();
