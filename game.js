'use strict';
const CONFIG = {
  // 射程从松手位置起算，时间用秒，调整后同步 CAKE_BALANCE.md。
  cakes: {
    strawberry: {range:275, cooldown:0.50, speed:720, radius:23, damage:1},
    cherry:     {range:235, cooldown:0.80, speed:510, radius:23, damage:2},
    blueberry:  {range:175, cooldown:0.32, speed:990, radius:16, damage:1}
  },
  splash: 0.36,
  release: 0.135,
  reach: 64,        // 松手时蛋糕中心离厨师中心的距离
  wolf: {
    interval: 3.5,
    minDistance: 1.08, // 生成距离以当前画面半高为单位
    maxDistance: 1.62,
    sequence: ['normal','normal','normal','yellow'],
    types: {
      normal: {speed:60, hp:3, move:runTowardChef},
      yellow: {
        speed:80, hp:5, move:alternateRunAndOrbit,
        runSeconds:1.2, orbitSeconds:1.8, orbitRatio:0.75
      }
    },
    smoke: .55
  },
  radius: { chef: 39, wolf: 36 }
};

const canvas = document.querySelector('main > canvas');
const ctx = canvas.getContext('2d');
const pauseButton = document.querySelector('#pause');
const choices = document.querySelectorAll('[data-cake]');
let activeButton = document.querySelector('[data-cake][aria-pressed=true]');
let selected = activeButton.dataset.cake;
let readyAt = 0;
const portrait = matchMedia('(orientation: portrait)');
const meadow = document.createElement('canvas');
let scale, width, height, safe, paused = false, shownHint = true;
let time = 0, last = performance.now(), current = null;
const shots = [], splashes = [];
const wolves = [], clouds = [];
let nextSpawn = CONFIG.wolf.interval;
let spawnIndex = 0;

function spawnWolf() {
  const cfg = CONFIG.wolf;
  const type = cfg.sequence[spawnIndex++ % cfg.sequence.length];
  const stats = cfg.types[type];
  const angle = Math.random()*tau;
  const distance = height/2*(cfg.minDistance + Math.random()*(cfg.maxDistance-cfg.minDistance));
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const x = dx*distance, y = dy*distance;
  wolves.push({
    type, angle, dx, dy, distance, x, y, hp:stats.hp, born:nextSpawn, hit:-Infinity,
    phase:'run', phaseTime:0, direction:0
  });
  clouds.push({x,y,start:nextSpawn,contact:false});
  nextSpawn += cfg.interval;
  shownHint = false;
}

function runTowardChef(w,dt,stats) {
  w.distance -= stats.speed*dt;
}

function alternateRunAndOrbit(w,dt,stats) {
  // 跨阶段的时间分开计算，直跑只改变半径，侧移只改变角度。
  while (dt > 0) {
    const running = w.phase === 'run';
    const duration = running ? stats.runSeconds : stats.orbitSeconds;
    const slice = Math.min(dt,duration-w.phaseTime);
    if (running) {
      runTowardChef(w,slice,stats);
    } else {
      w.angle += w.direction * stats.speed * stats.orbitRatio * slice / w.distance;
      w.dx = Math.cos(w.angle);
      w.dy = Math.sin(w.angle);
    }
    w.phaseTime += slice;
    dt -= slice;
    if (w.phaseTime >= duration) {
      w.phaseTime = 0;
      w.phase = running ? 'orbit' : 'run';
      if (running) w.direction = Math.random()<.5 ? -1 : 1;
    }
  }
}

function stepWorld(dt) {
  const {wolf,radius,release,reach} = CONFIG;
  time += dt;
  if (time >= nextSpawn) spawnWolf();
  for (let i=wolves.length-1; i>=0; i--) {
    const w = wolves[i];
    const stats = wolf.types[w.type];
    stats.move(w,Math.min(dt,time-w.born),stats);
    w.x = w.dx*w.distance;
    w.y = w.dy*w.distance;
    if (w.distance <= radius.chef+radius.wolf) {
      clouds.push({x:w.dx*radius.chef,y:w.dy*radius.chef,start:time,contact:true});
      wolves.splice(i,1);
    }
  }
  for (let i=shots.length-1; i>=0; i--) {
    const shot = shots[i];
    const {speed,range,radius:cakeRadius,damage} = CONFIG.cakes[shot.kind];
    const start = shot.start+release;
    if (time < start) continue;
    const end = start+range/speed;
    const distance = reach+Math.min(range,(time-start)*speed);
    const x = shot.x*distance, y = shot.y*distance;
    const target = wolves.findIndex(w=>Math.hypot(x-w.x,y-w.y)<=radius.wolf+cakeRadius);
    if (target < 0 && time < end) continue;
    if (target >= 0) {
      const w = wolves[target];
      w.hit = time;
      w.hp -= damage;
      if (w.hp <= 0) wolves.splice(target,1);
    }
    // 命中和到达射程终点共用一次飞溅，移除蛋糕后特效独立播放。
    splashes.push({x,y,start:Math.min(time,end)});
    shots.splice(i,1);
  }
  while (splashes.length && time-splashes[0].start >= CONFIG.splash) splashes.shift();
  while (clouds.length && time-clouds[0].start >= wolf.smoke) clouds.shift();
}

function resize() {
  const box = canvas.getBoundingClientRect();
  const ratio = Math.min(3, devicePixelRatio || 1);
  canvas.width = Math.round(box.width * ratio);
  canvas.height = Math.round(box.height * ratio);
  // Keep the center fixed and reserve equal space on both sides of each axis.
  const inset = getComputedStyle(document.body);
  const pad = side => parseFloat(inset.getPropertyValue('--' + side)) || 0;
  const mx = Math.max(pad('left'),pad('right'));
  const my = Math.max(pad('top'),pad('bottom'));
  scale = Math.min(box.width-2*mx,box.height-2*my) / 800;
  if (scale <= 0) scale = 1;
  width = box.width/scale;
  height = box.height/scale;
  safe = {x:mx/scale,y:my/scale};
  meadow.width = canvas.width;
  meadow.height = canvas.height;
  const bg = meadow.getContext('2d');
  bg.scale(canvas.width/width,canvas.height/height);
  drawMeadow(bg,width,height,safe,CONFIG.cakes[selected].range+CONFIG.reach);
  render();
}
function advance(now) {
  if (!paused && !portrait.matches && !document.hidden) {
    // 分段检测，避免低帧率时蛋糕一步跨过整只狼。
    let remaining = (now-last)/1000;
    while (remaining > 0) {
      const dt = Math.min(remaining,1/120);
      stepWorld(dt);
      remaining -= dt;
    }
  }
  last = now;
}
function fire(e) {
  if (!e.isPrimary || e.button !== 0 || paused || portrait.matches) return;
  advance(performance.now());
  if (time < readyAt) return;
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX-rect.left-rect.width/2;
  const y = e.clientY-rect.top-rect.height/2;
  const length = Math.hypot(x,y);
  current = {start:time, x:length ? x/length : 1, y:length ? y/length : 0, kind:selected};
  shots.push(current);
  readyAt = time + CONFIG.cakes[selected].cooldown;
  shownHint = false;
}
function updateCooldown() {
  if (time >= readyAt) {
    activeButton.style.removeProperty('--cooldown');
    return;
  }
  const fraction = Math.min(1,(readyAt-time)/CONFIG.cakes[selected].cooldown);
  activeButton.style.setProperty('--cooldown',360*fraction+'deg');
}
function render() {
  updateCooldown();
  ctx.resetTransform();
  ctx.drawImage(meadow,0,0);
  ctx.scale(canvas.width/width,canvas.height/height);
  ctx.translate(width/2,height/2);
  const age = current ? time-current.start : Infinity;
  for (const w of wolves) drawWolf(ctx,w,time,CONFIG.wolf.types[w.type].hp);
  drawChef(ctx,current,age,CONFIG,time,selected);
  for (const cloud of clouds) drawSmoke(ctx,cloud,(time-cloud.start)/CONFIG.wolf.smoke);
  for (const shot of shots) {
    const elapsed = time-shot.start-CONFIG.release;
    if (elapsed < 0) continue;
    const distance = CONFIG.reach + elapsed*CONFIG.cakes[shot.kind].speed;
    flyingCake(ctx,shot.x*distance,shot.y*distance,shot,elapsed);
  }
  for (const fx of splashes) splash(ctx,fx.x,fx.y,(time-fx.start)/CONFIG.splash);
  if (shownHint || paused) drawPrompt(ctx,paused,width,height,safe);
}
function frame(now) {
  advance(Math.max(now,last));
  render();
  requestAnimationFrame(frame);
}
for (const button of choices) {
  const icon = document.createElement('canvas');
  icon.width = icon.height = 320;
  icon.setAttribute('aria-hidden','true');
  cake(icon.getContext('2d'),160,178,3.35,-.1,button.dataset.cake);
  button.append(icon);
  button.onclick = () => {
    if (button === activeButton) return;
    advance(performance.now());
    activeButton.style.removeProperty('--cooldown');
    activeButton = button;
    selected = button.dataset.cake;
    readyAt = time + CONFIG.cakes[selected].cooldown;
    for (const item of choices) item.setAttribute('aria-pressed',String(item===button));
    resize(); // 按新射程重绘草地上的虚线圈。
  };
}
canvas.addEventListener('pointerdown',fire);
canvas.addEventListener('contextmenu',e=>e.preventDefault());
pauseButton.onclick = () => {
  advance(performance.now());
  paused = !paused;
  pauseButton.classList.toggle('play',paused);
  pauseButton.setAttribute('aria-label', paused?'继续游戏':'暂停游戏');
};
document.addEventListener('visibilitychange',()=>{ last=performance.now(); });
window.addEventListener('resize',resize);
window.visualViewport?.addEventListener('resize',resize);
new ResizeObserver(resize).observe(canvas);
resize();
requestAnimationFrame(frame);
