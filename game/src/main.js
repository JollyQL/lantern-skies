// Lantern Skies — Mail Run. A dawn sky-mail flight game: pilot a lantern-lit
// plane between five floating-island post offices, threading each glowing
// delivery ring before fuel and daylight run out. Storm clouds batter the
// hull, wind gusts shove the plane sideways, and accuracy pays. Canvas only,
// no assets, no network. Keyboard, mouse and touch all fly.
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const statusEl = document.getElementById('status');
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize); resize();

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = (parseInt(params.get('seed') || '7', 10) >>> 0) || 7;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;

const STOPS = [
  { name: 'Emberwick', dist: 900, x: -14, alt: 52, hue: '#ffb35c' },
  { name: 'Gullspire', dist: 2100, x: 22, alt: 68, hue: '#ffd97a' },
  { name: 'Mistral Cay', dist: 3400, x: -26, alt: 40, hue: '#ff9d6b' },
  { name: 'Hallowmere', dist: 4800, x: 16, alt: 74, hue: '#ffe9a3' },
  { name: 'Dawnpost', dist: 6300, x: 0, alt: 56, hue: '#fff3c4' },
];
const DIFFS = [
  { name: 'Calm', wind: 4, time: 150, fuel: 100, storm: 14 },
  { name: 'Breezy', wind: 10, time: 125, fuel: 92, storm: 22 },
  { name: 'Storm', wind: 18, time: 105, fuel: 84, storm: 32 },
];

let clouds = [], birds = [], particles = [], stars = [];
for (let i = 0; i < 90; i++) stars.push({ x: rnd(), y: rnd() * 0.4, r: rnd() * 1.6 + 0.4, tw: rnd() * 6.28 });
function buildWorld(diff) {
  clouds = []; birds = [];
  for (let z = 350; z < 6600; z += 130 + rnd() * 220) {
    const storm = rnd() < diff.storm / 100 + 0.18;
    clouds.push({ z, x: (rnd() * 2 - 1) * 55, alt: 24 + rnd() * 62, r: 13 + rnd() * 15, storm, hit: false, drift: rnd() * 6.28 });
  }
  for (let i = 0; i < 9; i++) birds.push({ z: 500 + i * 700 + rnd() * 300, x: (rnd() * 2 - 1) * 40, alt: 55 + rnd() * 30, ph: rnd() * 6.28 });
}

const G = {
  state: 'title', diff: 1, t: 0, msg: '', msgT: 0, shake: 0, flash: 0,
  px: 0, palt: 52, vx: 0, valt: 0, roll: 0, pitch: 0, speed: 0, z: 0,
  fuel: 100, hull: 100, score: 0, delivered: 0, timeLeft: 125, wind: 0,
  best: +(localStorage.getItem('lantern-skies-best') || 0),
};
function reset(diffIdx) {
  G.diff = diffIdx; const d = DIFFS[diffIdx];
  Object.assign(G, { state: 'play', px: 0, palt: 52, vx: 0, valt: 0, roll: 0, pitch: 0,
    speed: 46, z: 0, fuel: d.fuel, hull: 100, score: 0, delivered: 0,
    timeLeft: d.time, msg: 'Deliver to ' + STOPS[0].name + '!', msgT: 3, shake: 0 });
  seed = 7; buildWorld(d);
  announce('Mail run started. Next stop ' + STOPS[0].name);
}
function announce(s) { if (statusEl) statusEl.textContent = s; }

// ---- input ----
const keys = {};
let mouse = null;
addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault();
  audio();
  if (G.state === 'title') {
    if (e.key === '1') G.diff = 0; if (e.key === '2') G.diff = 1; if (e.key === '3') G.diff = 2;
    if (e.key === 'Enter' || e.key === ' ') reset(G.diff);
  } else if ((G.state === 'win' || G.state === 'lose') && (e.key === 'Enter' || e.key === ' ' || e.key.toLowerCase() === 'r')) {
    G.state = 'title';
  }
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
cv.addEventListener('pointermove', e => { mouse = { x: e.clientX, y: e.clientY }; });
cv.addEventListener('pointerdown', e => {
  audio(); mouse = { x: e.clientX, y: e.clientY };
  if (G.state === 'title') {
    // difficulty cards sit in the lower third; anywhere else launches
    const cardY = H * 0.66;
    if (e.clientY > cardY && e.clientY < cardY + 74) {
      const i = clamp(Math.floor((e.clientX - W / 2 + 330) / 220), 0, 2);
      if (G.diff === i) reset(i); else G.diff = i;
    } else reset(G.diff);
  } else if (G.state === 'win' || G.state === 'lose') G.state = 'title';
});

// ---- tiny synth: engine hum, delivery chime, storm thud ----
let AC = null, hum = null;
function audio() {
  if (AC || SHOT) return;
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    hum = AC.createOscillator(); const g = AC.createGain();
    hum.type = 'sawtooth'; hum.frequency.value = 62; g.gain.value = 0.015;
    hum.connect(g).connect(AC.destination); hum.start();
  } catch (e) { /* silent is fine */ }
}
function tone(f, dur, type = 'sine', vol = 0.12, when = 0) {
  if (!AC) return;
  const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + when;
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur);
}

// ---- simulation ----
function step(dt) {
  G.t += dt;
  if (G.msgT > 0) G.msgT -= dt;
  G.shake = Math.max(0, G.shake - dt * 2.2);
  G.flash = Math.max(0, G.flash - dt * 2);
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  particles = particles.filter(p => p.life > 0);
  if (G.state !== 'play') { G.roll = Math.sin(G.t * 0.7) * 0.08; return; }
  const d = DIFFS[G.diff];
  G.wind = Math.sin(G.t * 0.45) * d.wind + Math.sin(G.t * 1.7) * d.wind * 0.35;
  let ax = 0, ay = 0;
  if (keys['arrowleft'] || keys['a']) ax -= 1;
  if (keys['arrowright'] || keys['d']) ax += 1;
  if (keys['arrowup'] || keys['w']) ay += 1;
  if (keys['arrowdown'] || keys['s']) ay -= 1;
  if (mouse && !ax && !ay) {
    ax = clamp((mouse.x - W / 2) / (W * 0.32), -1, 1);
    ay = clamp((H * 0.46 - mouse.y) / (H * 0.3), -1, 1);
    if (Math.abs(ax) < 0.08) ax = 0; if (Math.abs(ay) < 0.08) ay = 0;
  }
  const boost = keys['shift'] || keys[' '];
  const targetSpeed = boost ? 90 : (keys['control'] ? 34 : 59);
  G.speed = lerp(G.speed, targetSpeed, dt * 1.6);
  G.vx = lerp(G.vx, ax * 34 + G.wind, dt * 2.4);
  G.valt = lerp(G.valt, ay * 26, dt * 2.4);
  G.px = clamp(G.px + G.vx * dt, -58, 58);
  G.palt = clamp(G.palt + G.valt * dt, 12, 92);
  G.roll = lerp(G.roll, clamp(-ax * 0.65 - G.vx * 0.004, -0.9, 0.9), dt * 4);
  G.pitch = lerp(G.pitch, clamp(-ay * 0.22, -0.3, 0.3), dt * 4);
  const prevZ = G.z;
  G.z += G.speed * dt;
  G.fuel -= dt * (boost ? 1.5 : 0.62);
  G.timeLeft -= dt;
  if (hum) hum.frequency.value = 48 + G.speed * 0.55;
  // lantern sparkle trail
  if (rnd() < 0.7) particles.push({ x: W / 2 + (rnd() * 2 - 1) * 60, y: H * 0.68 + 26, vx: -G.vx * 2, vy: 46 + rnd() * 30, life: 0.9, r: 1.6 + rnd() * 2.4 });
  // delivery ring crossing
  const stop = STOPS[G.delivered];
  if (stop && prevZ < stop.dist && G.z >= stop.dist) {
    const err = Math.hypot(G.px - stop.x, (G.palt - stop.alt) * 1.15);
    if (err <= 17) {
      const pts = Math.round(400 + (17 - err) * 45 + G.speed * 2);
      G.score += pts; G.delivered++; G.fuel = Math.min(100, G.fuel + 9);
      tone(880, 0.35); tone(1318, 0.5, 'sine', 0.1, 0.12);
      burst(W / 2, H * 0.42, stop.hue);
      if (G.delivered >= STOPS.length) return finish(true);
      G.msg = 'Delivered to ' + stop.name + '! +' + pts + ' — next: ' + STOPS[G.delivered].name;
      announce(G.msg);
    } else {
      G.hull -= 7; G.shake = 0.7;
      G.msg = 'Missed the ' + stop.name + ' ring — circle back is impossible, mail lost!';
      G.delivered++; tone(196, 0.5, 'triangle', 0.14);
      if (G.delivered >= STOPS.length) return finish(G.score > 900);
      announce(G.msg);
    }
    G.msgT = 3.4;
  }
  // storm cloud collisions
  for (const c of clouds) {
    if (!c.hit && prevZ < c.z && G.z >= c.z) {
      c.hit = true;
      const err = Math.hypot(G.px - c.x, (G.palt - c.alt) * 1.1);
      if (err < c.r * 0.95) {
        if (c.storm) {
          G.hull -= 16; G.shake = 1; G.flash = 0.8; G.speed *= 0.72;
          G.msg = 'Storm cell! Hull battered.'; G.msgT = 2.2; tone(82, 0.6, 'sawtooth', 0.16);
        } else { G.score += 25; G.msg = 'Threaded a cloud wisp +25'; G.msgT = 1.6; }
      }
    }
  }
  if (G.hull <= 0) return finish(false, 'The hull gave out over the sea.');
  if (G.fuel <= 0) return finish(false, 'Out of fuel — the lanterns dim and you glide down.');
  if (G.timeLeft <= 0) return finish(false, 'Daylight ran out with mail still aboard.');
}
function burst(x, y, color) {
  for (let i = 0; i < 42; i++) {
    const a = rnd() * 6.28, s = 60 + rnd() * 260;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.7 + rnd() * 0.7, r: 2 + rnd() * 3, color });
  }
}
function finish(win, why) {
  G.state = win ? 'win' : 'lose';
  G.why = why || '';
  if (win) G.score += Math.round(G.timeLeft * 8 + G.hull * 6 + G.fuel * 4);
  if (G.score > G.best) { G.best = G.score; localStorage.setItem('lantern-skies-best', G.best); }
  if (win) { tone(659, 0.4); tone(880, 0.4, 'sine', 0.12, 0.16); tone(1174, 0.8, 'sine', 0.12, 0.34); }
  announce(win ? 'All mail delivered. Score ' + G.score : 'Run over. ' + G.why);
}

// ---- projection: chase camera behind and slightly above the plane ----
function project(ox, oalt, oz) {
  const dz = oz - G.z;
  if (dz < -40) return null;
  const s = 620 / (Math.max(dz, -30) + 130);
  return {
    x: W / 2 + (ox - G.px * 0.72) * s * 7.2,
    y: H * 0.44 + (G.palt - oalt) * s * 4.6 + dz * 0.012,
    s, dz,
  };
}

function drawSky(stormy) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (stormy) { g.addColorStop(0, '#232c47'); g.addColorStop(0.42, '#4a4a63'); g.addColorStop(0.62, '#7a6a72'); g.addColorStop(1, '#2c3a55'); }
  else { g.addColorStop(0, '#1d2a5e'); g.addColorStop(0.34, '#5a4a8f'); g.addColorStop(0.52, '#e8836b'); g.addColorStop(0.6, '#ffb35c'); g.addColorStop(1, '#274b73'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // stars fading near dawn
  for (const st of stars) {
    ctx.globalAlpha = (stormy ? 0.25 : 0.75) * (0.5 + 0.5 * Math.sin(G.t * 2 + st.tw)) * (1 - st.y * 2);
    ctx.fillStyle = '#fff6dd';
    ctx.beginPath(); ctx.arc(st.x * W, st.y * H, st.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // rising sun with glow, low on the horizon
  const sunX = W * 0.72 - G.px * 1.6, sunY = H * 0.545;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, H * 0.42);
  glow.addColorStop(0, stormy ? 'rgba(255,190,130,0.35)' : 'rgba(255,205,120,0.85)');
  glow.addColorStop(0.25, 'rgba(255,150,90,0.32)'); glow.addColorStop(1, 'rgba(255,140,80,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = stormy ? '#e8b48c' : '#ffe3a1';
  ctx.beginPath(); ctx.arc(sunX, sunY, H * 0.045, 0, 6.29); ctx.fill();
  // sea: banded dawn water with moving sparkle lanes
  const seaY = H * 0.575;
  const sg = ctx.createLinearGradient(0, seaY, 0, H);
  sg.addColorStop(0, stormy ? '#33415e' : '#7a5a78'); sg.addColorStop(0.25, '#2e4a72'); sg.addColorStop(1, '#16283f');
  ctx.fillStyle = sg; ctx.fillRect(0, seaY, W, H - seaY);
  ctx.strokeStyle = 'rgba(255,205,140,0.35)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) {
    const p = ((i * 173 + G.z * 2.2) % 900) / 900;
    const y = seaY + Math.pow(p, 1.7) * (H - seaY);
    const wHalf = 20 + p * W * 0.34;
    const cx = sunX + Math.sin(i * 7.3 + G.t) * 26 * p - G.px * p * 4;
    ctx.globalAlpha = 0.12 + p * 0.4;
    ctx.beginPath(); ctx.moveTo(cx - wHalf * (0.4 + ((i * 37) % 10) / 14), y); ctx.lineTo(cx + wHalf * 0.7, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // distant island silhouettes on the horizon
  ctx.fillStyle = 'rgba(43,42,84,0.75)';
  for (let i = 0; i < 7; i++) {
    const ix = ((i * 311 - G.z * 0.05 - G.px * 3) % (W + 420) + W + 420) % (W + 420) - 210;
    const iw = 90 + (i * 53) % 130, ih = 16 + (i * 29) % 30;
    ctx.beginPath();
    ctx.moveTo(ix - iw, seaY); ctx.quadraticCurveTo(ix, seaY - ih * 2.1, ix + iw, seaY);
    ctx.quadraticCurveTo(ix, seaY + ih * 0.5, ix - iw, seaY); ctx.fill();
  }
}

function drawIsland(stop, isNext) {
  const p = project(stop.x, stop.alt - 26, stop.dist);
  if (!p || p.dz > 2600) return;
  const u = p.s; // unit scale
  const iw = 300 * u, ih = 150 * u;
  if (iw < 6) return;
  ctx.save(); ctx.translate(p.x, p.y);
  // rocky underside cone with warm rim light
  const rock = ctx.createLinearGradient(-iw, 0, iw, ih * 1.5);
  rock.addColorStop(0, '#4a3a63'); rock.addColorStop(0.6, '#6b4a5e'); rock.addColorStop(1, '#33294f');
  ctx.fillStyle = rock;
  ctx.beginPath();
  ctx.moveTo(-iw, 0); ctx.quadraticCurveTo(-iw * 0.55, ih * 0.9, -iw * 0.08, ih * 1.55);
  ctx.quadraticCurveTo(iw * 0.3, ih * 0.85, iw, 0); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,170,100,0.5)'; ctx.lineWidth = Math.max(1, 3 * u);
  ctx.beginPath(); ctx.moveTo(-iw, 0); ctx.quadraticCurveTo(0, -ih * 0.16, iw, 0); ctx.stroke();
  // grassy plateau
  const grass = ctx.createLinearGradient(0, -ih * 0.3, 0, ih * 0.25);
  grass.addColorStop(0, '#7fae6d'); grass.addColorStop(1, '#46684f');
  ctx.fillStyle = grass;
  ctx.beginPath(); ctx.ellipse(0, 0, iw, ih * 0.3, 0, 0, 6.29); ctx.fill();
  // post-office tower with lit windows and a beacon
  const tw = 34 * u, th = 120 * u;
  ctx.fillStyle = '#8a5a4e'; ctx.fillRect(-tw / 2, -th, tw, th);
  ctx.fillStyle = '#5e3a4a';
  ctx.beginPath(); ctx.moveTo(-tw * 0.85, -th); ctx.lineTo(0, -th - 44 * u); ctx.lineTo(tw * 0.85, -th); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd97a';
  for (let r = 0; r < 4; r++) for (let c = -1; c <= 1; c += 2)
    ctx.fillRect(c * tw * 0.24 - 3.4 * u, -th + 16 * u + r * 26 * u, 6.8 * u, 10 * u);
  const beacon = 0.6 + 0.4 * Math.sin(G.t * 3.2);
  const bg = ctx.createRadialGradient(0, -th - 48 * u, 1, 0, -th - 48 * u, 60 * u);
  bg.addColorStop(0, `rgba(255,220,140,${0.85 * beacon})`); bg.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, -th - 48 * u, 60 * u, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff0bb'; ctx.beginPath(); ctx.arc(0, -th - 48 * u, 6 * u, 0, 6.29); ctx.fill();
  // cottages with lit windows, pine trees, lantern string
  const houses = [[-0.58, 0.9], [-0.34, 0.7], [0.4, 0.8], [0.64, 0.62]];
  for (const [hx, hs] of houses) {
    const x = hx * iw, w2 = 46 * u * hs, h2 = 36 * u * hs, y0 = -4 * u;
    ctx.fillStyle = '#a8765e'; ctx.fillRect(x - w2 / 2, y0 - h2, w2, h2);
    ctx.fillStyle = '#6e4258';
    ctx.beginPath(); ctx.moveTo(x - w2 * 0.65, y0 - h2); ctx.lineTo(x, y0 - h2 - 24 * u * hs); ctx.lineTo(x + w2 * 0.65, y0 - h2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffdf8f'; ctx.fillRect(x - 5 * u * hs, y0 - h2 * 0.68, 10 * u * hs, 12 * u * hs);
  }
  ctx.fillStyle = '#2f5747';
  for (const tx of [-0.82, -0.18, 0.22, 0.86]) {
    const x = tx * iw, s2 = (0.8 + Math.abs(tx)) * u;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.moveTo(x - (20 - k * 5) * s2, -k * 20 * s2);
      ctx.lineTo(x, -(34 + k * 18) * s2);
      ctx.lineTo(x + (20 - k * 5) * s2, -k * 20 * s2);
      ctx.closePath(); ctx.fill();
    }
  }
  // delivery ring hovering above the island
  const rp = project(stop.x, stop.alt, stop.dist);
  const ry = rp.y - p.y, rr = Math.max(8, 17 * 7.2 * u * 0.62);
  const pulse = 1 + Math.sin(G.t * 4) * 0.045;
  ctx.save(); ctx.translate(0, ry);
  ctx.shadowColor = stop.hue; ctx.shadowBlur = isNext ? 26 : 8;
  ctx.strokeStyle = isNext ? stop.hue : 'rgba(255,220,170,0.4)';
  ctx.lineWidth = Math.max(2, 9 * u);
  ctx.beginPath(); ctx.ellipse(0, 0, rr * pulse, rr * 0.92 * pulse, 0, 0, 6.29); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,250,230,0.9)'; ctx.lineWidth = Math.max(1, 2.6 * u);
  ctx.beginPath(); ctx.ellipse(0, 0, rr * pulse, rr * 0.92 * pulse, 0, 0, 6.29); ctx.stroke();
  // ring lanterns
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * 6.283 + G.t * 0.5;
    ctx.fillStyle = '#ffe9a3';
    ctx.beginPath(); ctx.arc(Math.cos(a) * rr * pulse, Math.sin(a) * rr * 0.92 * pulse, Math.max(1.6, 5 * u), 0, 6.29); ctx.fill();
  }
  ctx.restore();
  if (isNext && p.dz < 1900) {
    ctx.font = `700 ${Math.max(13, 30 * u)}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff3d6';
    ctx.shadowColor = 'rgba(30,20,60,0.8)'; ctx.shadowBlur = 6;
    ctx.fillText(stop.name + ' Post Office', 0, ry - rr - 18 * u);
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

function drawCloud(c) {
  const p = project(c.x + Math.sin(G.t * 0.3 + c.drift) * 3, c.alt, c.z);
  if (!p || p.dz > 2400 || p.dz < 90) return;
  const r = Math.min(c.r * 7.2 * p.s * 0.62, H * 0.21);
  if (r < 4) return;
  const puffs = [[0, 0, 1], [-0.75, 0.18, 0.68], [0.75, 0.15, 0.72], [-0.35, -0.3, 0.6], [0.4, -0.32, 0.62]];
  for (const [ox, oy, os] of puffs) {
    const g = ctx.createRadialGradient(p.x + ox * r, p.y + oy * r - r * 0.25, r * 0.1, p.x + ox * r, p.y + oy * r, r * os);
    if (c.storm) { g.addColorStop(0, 'rgba(96,96,128,0.92)'); g.addColorStop(0.7, 'rgba(58,58,88,0.9)'); g.addColorStop(1, 'rgba(44,44,72,0)'); }
    else { g.addColorStop(0, 'rgba(255,226,205,0.9)'); g.addColorStop(0.7, 'rgba(240,190,190,0.55)'); g.addColorStop(1, 'rgba(240,190,190,0)'); }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(p.x + ox * r, p.y + oy * r, r * os, 0, 6.29); ctx.fill();
  }
  if (c.storm && p.dz < 900) {
    // rain streaks + occasional lightning fork
    ctx.strokeStyle = 'rgba(180,200,255,0.4)'; ctx.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) {
      const rx = p.x + (i - 4) * r * 0.2, ry = p.y + r * 0.5 + ((G.t * 260 + i * 47) % (r * 0.9));
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + r * 0.24); ctx.stroke();
    }
    if (Math.sin(G.t * 7 + c.drift * 9) > 0.93) {
      ctx.strokeStyle = 'rgba(255,240,170,0.95)'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      let lx = p.x, ly = p.y + r * 0.4; ctx.moveTo(lx, ly);
      for (let k = 0; k < 4; k++) { lx += (k % 2 ? -1 : 1) * r * 0.14; ly += r * 0.34; ctx.lineTo(lx, ly); }
      ctx.stroke();
    }
  }
}

function drawBirds() {
  ctx.strokeStyle = 'rgba(40,36,70,0.85)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  for (const b of birds) {
    const p = project(b.x + Math.sin(G.t * 0.6 + b.ph) * 8, b.alt, b.z + Math.sin(G.t * 0.2 + b.ph) * 60);
    if (!p || p.dz > 1600 || p.dz < 0) continue;
    const s = clamp(26 * p.s, 3, 26), flap = Math.sin(G.t * 9 + b.ph) * s * 0.55;
    for (let k = 0; k < 3; k++) {
      const bx = p.x + (k - 1) * s * 2.4, by = p.y + Math.abs(k - 1) * s * 0.9;
      ctx.beginPath();
      ctx.moveTo(bx - s, by - flap); ctx.quadraticCurveTo(bx - s * 0.3, by + s * 0.25, bx, by);
      ctx.quadraticCurveTo(bx + s * 0.3, by + s * 0.25, bx + s, by - flap);
      ctx.stroke();
    }
  }
}

function drawPlane() {
  const cx = W / 2 + G.vx * 1.1, cy = H * 0.68 + Math.sin(G.t * 2.1) * 4 + G.pitch * 60;
  const s = clamp(Math.min(W, H) / 760, 0.62, 1.25);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(G.roll); ctx.scale(s, s);
  // lantern glow halo
  const halo = ctx.createRadialGradient(0, 0, 10, 0, 0, 230);
  halo.addColorStop(0, 'rgba(255,190,110,0.4)'); halo.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, 230, 0, 6.29); ctx.fill();
  // wings (behind fuselage), warm cream with red tips and struts
  const wing = (dir) => {
    const g = ctx.createLinearGradient(0, 0, dir * 210, 0);
    g.addColorStop(0, '#f3d9ae'); g.addColorStop(0.8, '#e8b47e'); g.addColorStop(1, '#c65b4e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(dir * 14, -6);
    ctx.quadraticCurveTo(dir * 130, -34, dir * 208, -22);
    ctx.quadraticCurveTo(dir * 222, -8, dir * 204, 4);
    ctx.quadraticCurveTo(dir * 110, 14, dir * 16, 12);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,50,0.55)'; ctx.lineWidth = 2;
    for (const fx of [60, 105, 150, 188]) {
      ctx.beginPath(); ctx.moveTo(dir * fx, -20 + fx * 0.03); ctx.lineTo(dir * fx, 8); ctx.stroke();
    }
    // wingtip lantern
    const lg = ctx.createRadialGradient(dir * 206, -10, 1, dir * 206, -10, 30);
    lg.addColorStop(0, 'rgba(255,230,160,0.95)'); lg.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(dir * 206, -10, 30, 0, 6.29); ctx.fill();
    ctx.fillStyle = dir < 0 ? '#ff7a6b' : '#8fe3a8';
    ctx.beginPath(); ctx.arc(dir * 206, -10, 5.5, 0, 6.29); ctx.fill();
  };
  wing(-1); wing(1);
  // tail fin + horizontal stabiliser
  ctx.fillStyle = '#c65b4e';
  ctx.beginPath(); ctx.moveTo(-7, 34); ctx.quadraticCurveTo(0, -6, 9, 30); ctx.quadraticCurveTo(0, 44, -7, 34); ctx.fill();
  ctx.fillStyle = '#e8b47e';
  ctx.beginPath(); ctx.ellipse(0, 42, 58, 10, 0, 0, 6.29); ctx.fill();
  // fuselage: rounded body tapering to the tail, mail-red stripe
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#b5533f'); body.addColorStop(0.35, '#e0704f'); body.addColorStop(0.55, '#f0906a'); body.addColorStop(1, '#a34a38');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.bezierCurveTo(30, -52, 36, -16, 30, 16);
  ctx.bezierCurveTo(24, 44, 10, 56, 0, 58);
  ctx.bezierCurveTo(-10, 56, -24, 44, -30, 16);
  ctx.bezierCurveTo(-36, -16, -30, -52, 0, -58);
  ctx.fill();
  ctx.fillStyle = '#f7e3bc'; ctx.fillRect(-31, 8, 62, 9);
  // cockpit canopy with pilot silhouette and scarf
  const can = ctx.createLinearGradient(0, -44, 0, 4);
  can.addColorStop(0, 'rgba(190,230,255,0.95)'); can.addColorStop(1, 'rgba(90,130,190,0.9)');
  ctx.fillStyle = can;
  ctx.beginPath(); ctx.ellipse(0, -20, 19, 27, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#3a2c4a';
  ctx.beginPath(); ctx.arc(0, -26, 9.5, 0, 6.29); ctx.fill(); // head
  ctx.fillStyle = '#7a4a3a'; ctx.beginPath(); ctx.ellipse(0, -33, 11, 5.5, 0, 3.14, 6.29); ctx.fill(); // cap
  ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(6, -18);
  ctx.quadraticCurveTo(26 + Math.sin(G.t * 9) * 7, -8, 40 + Math.sin(G.t * 9 + 1) * 10, 6 + Math.cos(G.t * 7) * 6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(-6, -28, 7, 14, -0.4, 3.4, 5.4); ctx.stroke();
  // nose spinner + propeller blur disc
  ctx.fillStyle = 'rgba(60,40,50,0.28)';
  ctx.beginPath(); ctx.ellipse(0, -60, 66, 13, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(0, -60, 66, 13, 0, 0, 6.29); ctx.stroke();
  const pa = G.t * 46;
  ctx.strokeStyle = 'rgba(70,45,40,0.75)'; ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(Math.cos(pa) * 62, -60 + Math.sin(pa) * 12);
  ctx.lineTo(-Math.cos(pa) * 62, -60 - Math.sin(pa) * 12);
  ctx.stroke();
  ctx.fillStyle = '#f7e3bc'; ctx.beginPath(); ctx.arc(0, -60, 9, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#c65b4e'; ctx.beginPath(); ctx.arc(0, -60, 4.5, 0, 6.29); ctx.fill();
  // mail sacks slung under the wings
  for (const dir of [-1, 1]) {
    ctx.fillStyle = '#8a6a4a';
    ctx.beginPath(); ctx.ellipse(dir * 92, 22, 17, 13, dir * 0.2, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f7e3bc'; ctx.fillRect(dir * 92 - 8, 16, 16, 10);
    ctx.strokeStyle = '#c65b4e'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(dir * 92 - 8, 16); ctx.lineTo(dir * 92, 22); ctx.lineTo(dir * 92 + 8, 16); ctx.stroke();
  }
  ctx.restore();
  // sparkle particles
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.color || '#ffd97a';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- HUD ----
function panel(x, y, w, h, r = 12) {
  ctx.fillStyle = 'rgba(24,26,54,0.62)';
  ctx.strokeStyle = 'rgba(255,205,140,0.45)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
function gauge(x, y, r, frac, label, value, color) {
  panel(x - r - 10, y - r - 8, (r + 10) * 2, (r + 10) * 2 + 26);
  ctx.strokeStyle = 'rgba(255,240,210,0.28)'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 0.78, Math.PI * 2.22); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * clamp(frac, 0, 1))); ctx.stroke();
  ctx.fillStyle = '#fff3d6'; ctx.textAlign = 'center';
  ctx.font = '700 21px Georgia, serif'; ctx.fillText(value, x, y + 7);
  ctx.font = '600 10.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,230,190,0.85)';
  ctx.fillText(label, x, y + r + 22);
}
function bar(x, y, w, frac, label, color, warn) {
  ctx.textAlign = 'left'; ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,235,200,0.9)'; ctx.fillText(label, x, y - 5);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 11, 5); ctx.fill();
  ctx.fillStyle = warn && Math.sin(G.t * 8) > 0 ? '#ff6b5e' : color;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(8, w * clamp(frac, 0, 1)), 11, 5); ctx.fill();
}
function drawHUD() {
  const stop = STOPS[Math.min(G.delivered, STOPS.length - 1)];
  // top-left: score + mail
  panel(16, 14, 216, 74);
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff3d6';
  ctx.font = '700 26px Georgia, serif'; ctx.fillText(String(G.score).padStart(5, '0'), 30, 48);
  ctx.font = '600 11px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,230,190,0.85)';
  ctx.fillText('SCORE', 30, 68);
  for (let i = 0; i < STOPS.length; i++) {
    const x = 128 + i * 20, y = 36;
    ctx.fillStyle = i < G.delivered ? '#8fe3a8' : 'rgba(255,240,210,0.85)';
    ctx.fillRect(x, y, 15, 10);
    ctx.strokeStyle = 'rgba(90,50,60,0.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 7.5, y + 6); ctx.lineTo(x + 15, y); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,230,190,0.85)'; ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('MAIL ' + G.delivered + '/' + STOPS.length, 128, 68);
  // top-center: compass strip with heading + next-stop marker
  const cw = Math.min(430, W * 0.42), cx0 = W / 2 - cw / 2;
  panel(cx0, 14, cw, 52);
  const heading = ((Math.round(G.px * 1.4 + G.z * 0.004) % 360) + 360) % 360;
  ctx.save(); ctx.beginPath(); ctx.roundRect(cx0 + 6, 18, cw - 12, 30, 8); ctx.clip();
  ctx.textAlign = 'center'; ctx.font = '700 14px system-ui, sans-serif';
  for (let dgr = -60; dgr <= 60; dgr += 15) {
    const hd = ((Math.round(heading / 15) * 15 + dgr) % 360 + 360) % 360;
    const x = W / 2 + dgr * (cw / 130);
    const label = dgr % 30 !== 0 ? '' : hd === 0 ? 'N' : hd === 90 ? 'E' : hd === 180 ? 'S' : hd === 270 ? 'W' : String(hd / 10);
    ctx.fillStyle = 'rgba(255,240,210,0.9)';
    ctx.fillText(label, x, 38);
    ctx.fillRect(x - 0.7, 42, 1.4, 6);
  }
  // next-stop bearing diamond
  const bearing = clamp((stop.x - G.px) * 1.5, -58, 58);
  ctx.fillStyle = '#ffd97a';
  ctx.save(); ctx.translate(W / 2 + bearing * (cw / 130), 26); ctx.rotate(Math.PI / 4);
  ctx.fillRect(-5, -5, 10, 10); ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#ffb35c'; ctx.beginPath();
  ctx.moveTo(W / 2 - 7, 50); ctx.lineTo(W / 2 + 7, 50); ctx.lineTo(W / 2, 58); ctx.closePath(); ctx.fill();
  ctx.font = '600 11px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,230,190,0.9)'; ctx.textAlign = 'center';
  ctx.fillText('HDG ' + String(heading).padStart(3, '0') + '°', W / 2, 80);
  // top-right: daylight timer
  panel(W - 176, 14, 160, 74);
  const mm = Math.max(0, Math.floor(G.timeLeft / 60)), ss = Math.max(0, Math.floor(G.timeLeft % 60));
  ctx.textAlign = 'center'; ctx.fillStyle = G.timeLeft < 20 ? '#ff9d8a' : '#fff3d6';
  ctx.font = '700 28px Georgia, serif';
  ctx.fillText(mm + ':' + String(ss).padStart(2, '0'), W - 96, 50);
  ctx.font = '600 11px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,230,190,0.85)';
  ctx.fillText('DAYLIGHT LEFT', W - 96, 70);
  // left gauges: airspeed + altitude; right: fuel + hull + wind
  gauge(72, H - 218, 40, G.speed / 90, 'AIRSPEED KT', String(Math.round(G.speed * 1.9)), '#ffd97a');
  gauge(72, H - 82, 40, G.palt / 100, 'ALTITUDE FT', String(Math.round(G.palt * 42)), '#8fd8e3');
  panel(W - 216, H - 196, 200, 182);
  bar(W - 196, H - 158, 160, G.fuel / 100, 'FUEL  ' + Math.max(0, Math.round(G.fuel)) + '%', '#ffb35c', G.fuel < 22);
  bar(W - 196, H - 112, 160, G.hull / 100, 'HULL  ' + Math.max(0, Math.round(G.hull)) + '%', '#8fe3a8', G.hull < 30);
  ctx.textAlign = 'left'; ctx.font = '600 11px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,235,200,0.9)';
  ctx.fillText('WIND', W - 196, H - 72);
  const windArrow = G.wind >= 0 ? '→' : '←';
  ctx.font = '700 19px system-ui, sans-serif'; ctx.fillStyle = '#fff3d6';
  ctx.fillText(windArrow + ' ' + Math.abs(Math.round(G.wind)) + ' kt', W - 196, H - 46);
  ctx.font = '600 11px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,230,190,0.8)';
  ctx.fillText(DIFFS[G.diff].name.toUpperCase() + ' ROUTE', W - 118, H - 46);
  // bottom-center route strip
  const rw = Math.min(560, W * 0.52), rx = W / 2 - rw / 2, ry = H - 58;
  panel(rx - 14, ry - 26, rw + 28, 62);
  ctx.strokeStyle = 'rgba(255,220,170,0.5)'; ctx.lineWidth = 2.4; ctx.setLineDash([5, 6]);
  ctx.beginPath(); ctx.moveTo(rx, ry + 4); ctx.lineTo(rx + rw, ry + 4); ctx.stroke(); ctx.setLineDash([]);
  STOPS.forEach((s, i) => {
    const x = rx + (s.dist / 6600) * rw;
    ctx.fillStyle = i < G.delivered ? '#8fe3a8' : i === G.delivered ? '#ffd97a' : 'rgba(255,240,210,0.55)';
    ctx.beginPath(); ctx.arc(x, ry + 4, i === G.delivered ? 8 : 6, 0, 6.29); ctx.fill();
    ctx.font = '600 10.5px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,240,215,0.92)';
    ctx.fillText(s.name, x, ry + 26);
  });
  const planeX = rx + clamp(G.z / 6600, 0, 1) * rw;
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.moveTo(planeX + 9, ry + 4); ctx.lineTo(planeX - 7, ry - 3); ctx.lineTo(planeX - 7, ry + 11); ctx.closePath(); ctx.fill();
  // next-stop callout with arrow + distance
  if (G.state === 'play') {
    const dist = Math.max(0, Math.round(stop.dist - G.z));
    const dx = clamp((stop.x - G.px) / 30, -1, 1), dy = clamp((stop.alt - G.palt) / 30, -1, 1);
    const axp = W / 2 + dx * W * 0.3, ayp = H * 0.3 - dy * H * 0.14;
    ctx.save(); ctx.translate(axp, ayp); ctx.rotate(Math.atan2(-dy, dx || 0.001));
    ctx.fillStyle = 'rgba(255,217,122,0.95)';
    ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-12, -11); ctx.lineTo(-5, 0); ctx.lineTo(-12, 11); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.font = '700 16px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff3d6';
    ctx.shadowColor = 'rgba(30,20,60,0.85)'; ctx.shadowBlur = 7;
    ctx.fillText(stop.name + '  ·  ' + dist + ' m', axp, ayp - 26);
    ctx.shadowBlur = 0;
  }
  if (G.msgT > 0 && G.msg) {
    ctx.font = '700 21px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3d6'; ctx.shadowColor = 'rgba(30,20,60,0.9)'; ctx.shadowBlur = 9;
    ctx.fillText(G.msg, W / 2, 122); ctx.shadowBlur = 0;
  }
  if (G.flash > 0) { ctx.fillStyle = `rgba(230,235,255,${G.flash * 0.4})`; ctx.fillRect(0, 0, W, H); }
}

function drawTitle() {
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(20,16,50,0.9)'; ctx.shadowBlur = 16;
  ctx.fillStyle = '#fff3d6';
  ctx.font = `700 ${clamp(W * 0.062, 44, 84)}px Georgia, serif`;
  ctx.fillText('Lantern Skies', W / 2, H * 0.2);
  ctx.font = `italic 600 ${clamp(W * 0.024, 19, 30)}px Georgia, serif`;
  ctx.fillStyle = '#ffd97a';
  ctx.fillText('—  M A I L   R U N  —', W / 2, H * 0.2 + 46);
  ctx.shadowBlur = 8; ctx.fillStyle = 'rgba(255,243,214,0.95)';
  ctx.font = '500 17.5px system-ui, sans-serif';
  ctx.fillText('Thread the glowing ring at all five island post offices before fuel and daylight run out.', W / 2, H * 0.2 + 84);
  ctx.font = '500 15.5px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,235,205,0.88)';
  ctx.fillText('← → / A D bank   ·   ↑ ↓ / W S climb & dive   ·   SHIFT boost   ·   CTRL slow   ·   or steer with the mouse', W / 2, H * 0.2 + 112);
  ctx.shadowBlur = 0;
  // difficulty cards
  DIFFS.forEach((d, i) => {
    const x = W / 2 - 330 + i * 220, y = H * 0.66;
    ctx.fillStyle = i === G.diff ? 'rgba(255,179,92,0.9)' : 'rgba(24,26,54,0.66)';
    ctx.strokeStyle = i === G.diff ? '#fff3d6' : 'rgba(255,205,140,0.5)'; ctx.lineWidth = i === G.diff ? 2.6 : 1.4;
    ctx.beginPath(); ctx.roundRect(x, y, 200, 74, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = i === G.diff ? '#3a2440' : '#fff3d6';
    ctx.font = '700 22px Georgia, serif'; ctx.fillText((i + 1) + ' · ' + d.name, x + 100, y + 32);
    ctx.font = '500 13px system-ui, sans-serif';
    ctx.fillText(d.time + 's daylight · wind ' + d.wind + 'kt', x + 100, y + 56);
  });
  ctx.fillStyle = '#fff3d6'; ctx.font = '700 19px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(20,16,50,0.9)'; ctx.shadowBlur = 8;
  ctx.fillText('Press ENTER to take off' + (G.best ? '    ·    Best score ' + G.best : ''), W / 2, H * 0.66 + 118);
  ctx.shadowBlur = 0;
}

function drawEnd() {
  ctx.fillStyle = 'rgba(18,18,44,0.55)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(20,16,50,0.95)'; ctx.shadowBlur = 16;
  ctx.fillStyle = G.state === 'win' ? '#ffe9a3' : '#ffb3a0';
  ctx.font = `700 ${clamp(W * 0.05, 38, 68)}px Georgia, serif`;
  ctx.fillText(G.state === 'win' ? 'All Mail Delivered!' : 'The Run Ends Early', W / 2, H * 0.3);
  ctx.font = 'italic 600 21px Georgia, serif'; ctx.fillStyle = '#fff3d6';
  ctx.fillText(G.state === 'win'
    ? 'Five post offices lit, five sacks delivered — Dawnpost rings its bell for you.'
    : (G.why || 'The lanterns fade over the sea.'), W / 2, H * 0.3 + 44);
  ctx.shadowBlur = 0;
  const rows = [
    ['Deliveries', G.delivered + ' / ' + STOPS.length],
    ['Daylight left', Math.max(0, Math.round(G.timeLeft)) + ' s'],
    ['Hull remaining', Math.max(0, Math.round(G.hull)) + '%'],
    ['Final score', String(G.score)],
    ['Best score', String(G.best)],
  ];
  panel(W / 2 - 190, H * 0.42, 380, rows.length * 38 + 30, 16);
  rows.forEach(([k, v], i) => {
    const y = H * 0.42 + 46 + i * 38;
    ctx.textAlign = 'left'; ctx.font = '500 17px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,235,205,0.9)';
    ctx.fillText(k, W / 2 - 150, y);
    ctx.textAlign = 'right'; ctx.font = '700 19px Georgia, serif'; ctx.fillStyle = '#fff3d6';
    ctx.fillText(v, W / 2 + 150, y);
  });
  ctx.textAlign = 'center'; ctx.font = '700 18px system-ui, sans-serif'; ctx.fillStyle = '#ffd97a';
  ctx.fillText('Press ENTER to fly again', W / 2, H * 0.42 + rows.length * 38 + 74);
}

function draw() {
  const stormy = G.state === 'play' && clouds.some(c => c.storm && c.z - G.z > 0 && c.z - G.z < 700 && Math.abs(c.x - G.px) < 46);
  ctx.save();
  if (G.shake > 0) ctx.translate((rnd() * 2 - 1) * G.shake * 9, (rnd() * 2 - 1) * G.shake * 7);
  drawSky(stormy || SHOT === 'storm');
  // far-to-near: islands, clouds, birds
  const next = G.delivered;
  [...STOPS].map((s, i) => [s, i]).sort((a, b) => b[0].dist - a[0].dist)
    .forEach(([s, i]) => { if (s.dist - G.z > -300) drawIsland(s, i === next && G.state === 'play'); });
  [...clouds].sort((a, b) => b.z - a.z).forEach(drawCloud);
  drawBirds();
  drawPlane();
  ctx.restore();
  if (G.state === 'title') { drawHUD(); drawTitle(); }
  else if (G.state === 'play') drawHUD();
  else { drawHUD(); drawEnd(); }
}

// ---- staged screenshot scenes (deterministic, full HUD in frame) ----
function stageShot() {
  seed = 7; buildWorld(DIFFS[1]);
  if (SHOT === 'start') {
    Object.assign(G, { state: 'title', diff: 1, z: 120, px: -6, palt: 54, speed: 50, fuel: 92, hull: 100, score: 0, delivered: 0, timeLeft: 125, t: 2.4 });
  } else if (SHOT === 'play') {
    Object.assign(G, { state: 'play', diff: 1, z: 1620, px: 8, palt: 61, vx: 9, speed: 58, fuel: 74, hull: 92, score: 1180, delivered: 1, timeLeft: 96, wind: 7, roll: -0.34, t: 5.1, msg: 'Delivered to Emberwick! +612 — next: Gullspire', msgT: 3 });
  } else if (SHOT === 'storm') {
    Object.assign(G, { state: 'play', diff: 2, z: 2960, px: -16, palt: 47, vx: -12, speed: 44, fuel: 51, hull: 58, score: 2340, delivered: 2, timeLeft: 63, wind: -15, roll: 0.42, flash: 0.35, t: 8.7, msg: 'Storm cell! Hull battered.', msgT: 3 });
    clouds.unshift({ z: 3320, x: -20, alt: 50, r: 26, storm: true, hit: false, drift: 1.2 });
    clouds.unshift({ z: 3560, x: 18, alt: 64, r: 22, storm: true, hit: false, drift: 3.9 });
  } else if (SHOT === 'end') {
    Object.assign(G, { state: 'win', diff: 1, z: 6480, px: 2, palt: 57, speed: 52, fuel: 38, hull: 76, score: 4210, delivered: 5, timeLeft: 41, wind: 4, t: 11.3 });
    G.best = Math.max(G.best, G.score);
    burst(W / 2 - 180, H * 0.34, '#ffd97a'); burst(W / 2 + 210, H * 0.28, '#ffb35c');
  }
}
if (SHOT) { stageShot(); draw(); }
else {
  seed = 7; buildWorld(DIFFS[1]);
  Object.assign(G, { z: 120, speed: 50, timeLeft: 125, fuel: 92 });
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    step(dt); draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
// expose a tiny handle for headless play-tests
window.__lantern = { G, reset, step, STOPS };
