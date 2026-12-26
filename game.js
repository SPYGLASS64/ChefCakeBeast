'use strict';
const CONFIG = {
  // 射程从松手位置起算，时间用秒，调整后同步 CAKE_BALANCE.md。
  cakes: {
    strawberry: {range:275, cooldown:0.50, speed:720, radius:23, splashRadius:28, damage:1},
    cherry:     {range:235, cooldown:0.80, speed:510, radius:23, splashRadius:42, damage:2},
    blueberry:  {range:175, cooldown:0.32, speed:990, radius:16, splashRadius:20, damage:1}
  },
  splash: 0.36,
  release: 0.135,
  reach: 64,        // 松手时蛋糕中心离厨师中心的距离
  wolf: {
    interval: 3.5,
    minDistance: 1.08, // 生成距离以当前画面半高为单位
    maxDistance: 1.62,
    sequence: ['normal','normal','yellow','normal','normal','white'],
    // 小白狼相对锚点的偏移，依次为径向（向外为正）和切向。
    packOffsets: [[-44,0],[22,-56],[22,56]],
    types: {
      normal: {speed:60, hp:3, radius:36, move:runTowardChef},
      white: {speed:50, hp:2, radius:24, move:runTowardChef},
      yellow: {
        speed:80, hp:5, radius:36, move:alternateRunAndOrbit,
        runSeconds:1.2, orbitSeconds:1.8, orbitRatio:0.75
      }
    },
    smoke: .55
  },
  radius: { chef: 39 }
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
let scene = 'map', level = null, remainingWolves = 0;
let nextSpawn = Infinity;
let spawnIndex = 0;
const warning = document.querySelector('#warning');
const count = document.querySelector('#count');
const leave = document.querySelector('#leave');
let finalAt = Infinity;

function setScene(name) {
  scene = main.dataset.scene = name;
  canvas.setAttribute('aria-label',name==='map'?'草地地图，选择相邻的高亮节点':'点击草地投掷蛋糕');
}

function setPaused(value) {
  paused = value;
  leave.hidden = !paused;
  pauseButton.classList.toggle('play',paused);
  pauseButton.setAttribute('aria-label',paused?'继续游戏':'暂停游戏');
}

function resetBattle() {
  setPaused(false);
  time = readyAt = spawnIndex = 0;
  last = performance.now();
  current = null;
  shots.length = splashes.length = wolves.length = clouds.length = 0;
  shownHint = true;
  warning.hidden = true;
  activeButton.style.removeProperty('--cooldown');
}

function startBattle(chosen) {
  resetBattle();
  level = chosen;
  nextSpawn = level ? level.waves[0].at : CONFIG.wolf.interval;
  finalAt = level ? level.waves.find(w=>w.final).at : Infinity;
  remainingWolves = level ? level.waves.flatMap(w=>w.types).reduce(
    (n,type)=>n+(type==='white'?CONFIG.wolf.packOffsets.length:1),0) : Infinity;
  count.textContent = level ? remainingWolves : '∞';
  setScene('battle');
  resize();
}

function returnToMap() {
  resetBattle();
  setScene('map');
  resize();
}

function removeWolf(index) {
  wolves.splice(index,1);
  if (!level) return;
  count.textContent = --remainingWolves;
  if (!remainingWolves) setScene('success');
}

function spawnWave() {
  if (level) {
    for (const type of level.waves[spawnIndex++].types) spawnGroup(type);
    nextSpawn = level.waves[spawnIndex]?.at ?? Infinity;
  } else {
    const {sequence,interval} = CONFIG.wolf;
    spawnGroup(sequence[spawnIndex++ % sequence.length]);
    nextSpawn += interval;
  }
  shownHint = false;
}

function spawnGroup(type) {
  const cfg = CONFIG.wolf;
  const angle = Math.random()*tau;
  const distance = height/2*(cfg.minDistance + Math.random()*(cfg.maxDistance-cfg.minDistance));
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const offsets = type === 'white' ? cfg.packOffsets : [[0,0]];
  for (const [radial,lateral] of offsets) {
    spawnWolf(type,dx*(distance+radial)-dy*lateral,dy*(distance+radial)+dx*lateral);
  }
}

function spawnWolf(type,x,y) {
  const stats = CONFIG.wolf.types[type];
  const distance = Math.hypot(x,y);
  const angle = Math.atan2(y,x);
  const dx = x/distance, dy = y/distance;
  wolves.push({
    type, angle, dx, dy, distance, x, y, hp:stats.hp, born:nextSpawn, hit:-Infinity,
    phase:'run', phaseTime:0, direction:0
  });
  clouds.push({x,y,start:nextSpawn,contact:false});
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

function intersectsWolf(w,x,y,radius) {
  return Math.hypot(x-w.x,y-w.y) <= radius+CONFIG.wolf.types[w.type].radius;
}

function explodeCake(x,y,start,{splashRadius,damage}) {
  splashes.push({x,y,start,radius:splashRadius});
  // 直击只触发爆开，所有伤害在此统一结算一次。
  for (let i=wolves.length-1; i>=0; i--) {
    const w = wolves[i];
    if (!intersectsWolf(w,x,y,splashRadius)) continue;
    w.hit = time;
    w.hp -= damage;
    if (w.hp <= 0) removeWolf(i);
  }
}

function stepWorld(dt) {
  const {wolf,radius,release,reach} = CONFIG;
  time += dt;
  if (time >= nextSpawn) spawnWave();
  for (let i=wolves.length-1; i>=0; i--) {
    const w = wolves[i];
    const stats = wolf.types[w.type];
    stats.move(w,Math.min(dt,time-w.born),stats);
    w.x = w.dx*w.distance;
    w.y = w.dy*w.distance;
    if (w.distance <= radius.chef+stats.radius) {
      clouds.push({x:w.dx*radius.chef,y:w.dy*radius.chef,start:time,contact:true});
      removeWolf(i);
    }
  }
  for (let i=shots.length-1; i>=0; i--) {
    const shot = shots[i];
    const cakeStats = CONFIG.cakes[shot.kind];
    const {speed,range} = cakeStats;
    const start = shot.start+release;
    if (time < start) continue;
    const end = start+range/speed;
    const distance = reach+Math.min(range,(time-start)*speed);
    const x = shot.x*distance, y = shot.y*distance;
    if (time < end && !wolves.some(w=>intersectsWolf(w,x,y,cakeStats.radius))) continue;
    explodeCake(x,y,Math.min(time,end),cakeStats);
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
  drawMeadow(bg,width,height,safe,scene==='map'?0:CONFIG.cakes[selected].range+CONFIG.reach);
  render();
}
function advance(now) {
  if (scene==='battle' && !paused && !portrait.matches && !document.hidden) {
    // 分段检测，避免低帧率时蛋糕一步跨过整只狼。
    let remaining = (now-last)/1000;
    while (remaining > 0 && scene==='battle') {
      const dt = Math.min(remaining,1/120);
      stepWorld(dt);
      remaining -= dt;
    }
  }
  last = now;
}
function fire(e) {
  if (scene!=='battle' || !e.isPrimary || e.button !== 0 || paused || portrait.matches) return;
  advance(performance.now());
  if (scene!=='battle' || time < readyAt) return;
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
  ctx.resetTransform();
  ctx.drawImage(meadow,0,0);
  ctx.scale(canvas.width/width,canvas.height/height);
  ctx.translate(width/2,height/2);
  if (scene==='map') return showMap();
  updateCooldown();
  warning.hidden = !level || time<finalAt-level.warningSeconds || time>=finalAt;
  const age = current ? time-current.start : Infinity;
  for (const w of wolves) drawWolf(ctx,w,time,CONFIG.wolf.types[w.type]);
  drawChef(ctx,current,age,CONFIG,time,selected);
  for (const cloud of clouds) drawSmoke(ctx,cloud,(time-cloud.start)/CONFIG.wolf.smoke);
  for (const shot of shots) {
    const elapsed = time-shot.start-CONFIG.release;
    if (elapsed < 0) continue;
    const distance = CONFIG.reach + elapsed*CONFIG.cakes[shot.kind].speed;
    flyingCake(ctx,shot.x*distance,shot.y*distance,shot,elapsed,CONFIG.cakes[shot.kind].radius);
  }
  for (const fx of splashes) splash(ctx,fx.x,fx.y,(time-fx.start)/CONFIG.splash,fx.radius);
  if (shownHint || paused) drawPrompt(ctx,paused,width,height,safe);
}
function frame(now) {
  if (scene==='battle') {
    advance(Math.max(now,last));
    render();
  }
  requestAnimationFrame(frame);
}
for (const button of choices) {
  const icon = document.createElement('canvas');
  icon.width = icon.height = 320;
  icon.setAttribute('aria-hidden','true');
  cake(icon.getContext('2d'),160,178,3.35,-.1,button.dataset.cake);
  button.append(icon);
  button.onclick = () => {
    if (scene!=='battle' || button === activeButton) return;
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
  if (scene==='battle') setPaused(!paused);
};
document.addEventListener('visibilitychange',()=>{ last=performance.now(); });
window.addEventListener('resize',resize);
window.visualViewport?.addEventListener('resize',resize);
new ResizeObserver(resize).observe(canvas);
setScene('map');
resize();
requestAnimationFrame(frame);
