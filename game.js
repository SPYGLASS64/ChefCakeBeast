'use strict';
const CONFIG = {
  // 射程从松手位置起算，时间用秒，调整后同步 CAKE_BALANCE.md。
  cakes: {
    strawberry: {range:290, cooldown:0.50, speed:720, radius:23, splashRadius:28, damage:1},
    cherry:     {range:240, cooldown:0.85, speed:510, radius:30, splashRadius:55, damage:2},
    blueberry:  {range:190, cooldown:0.30, speed:990, radius:20, splashRadius:25, damage:1},
    chocolate:  {range:250, cooldown:1.35, speed:470, radius:23, splashRadius:52, damage:1,
      sauce:{ticks:[0.5,1],damage:1}},
    hazelnut:   {range:260, cooldown:0.80, speed:620, radius:16, splashRadius:20, damage:1,
      spreadDegrees:15},
    matcha:     {range:230, cooldown:0.50, speed:320, radius:40, splashRadius:40, damage:1, pierce:true},
    plain:      {range:200, cooldown:0.60, speed:540, radius:23, splashRadius:28, damage:1}
  },
  particleSeconds:0.62,
  splash: 0.36,
  release: 0.135,
  reach: 64,        // 松手时蛋糕中心离厨师中心的距离
  wolf: {
    interval: 3.5,
    minDistance: 1.08, // 生成距离以当前画面半高为单位
    maxDistance: 1.62,
    sequence: [
      'normal','normal','normal','den',
      'normal','normal','normal','banana',
      'normal','normal','normal','bigWhite'
    ],
    // 小白狼相对锚点的偏移，依次为径向（向外为正）和切向。
    packOffsets: [[-44,0],[22,-56],[22,56]],
    types: {
      king: {
        speed:120, hp:30, radius:54, move:moveKing, spawnRange:[360,360],
        orbitSeconds:2, waitSeconds:6.5, radialSeconds:1.5,
        phases:['orbit','wait','orbit','advance','orbit','wait','orbit','retreat'],
        summonTimes:[0.5,3.5,6.5]
      },
      den: {
        speed:0, hp:8, radius:54, move:updateDen,
        spawnRange:[320,360], summonInterval:3.5
      },
      normal: {speed:60, hp:3, radius:36, move:runTowardChef},
      white: {speed:50, hp:1, radius:24, move:runTowardChef},
      banana: {
        speed:60, hp:6, radius:48, move:runUntilTired,
        fatigueDistance:240, tiredRatio:0.5
      },
      bigWhite: {
        speed:80, hp:5, radius:42, move:moveInPhases,
        runSeconds:1.2, orbitSeconds:1.8, orbitRatio:0.75,
        summonSeconds:1.8, restSeconds:1.2, summonOffsets:[-86,86]
      },
      yellow: {
        speed:80, hp:5, radius:36, move:moveInPhases,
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
const cakeNames = {strawberry:'草莓',cherry:'樱桃',blueberry:'蓝莓',chocolate:'巧克力',hazelnut:'榛子',matcha:'抹茶',plain:'普通'};
const loadout = new Set(['strawberry','cherry','blueberry']);
let activeButton, selected;
let readyAt = 0;
const portrait = matchMedia('(orientation: portrait)');
const meadow = document.createElement('canvas');
let scale, width, height, safe, paused = false, shownHint = true;
let time = 0, last = performance.now(), current = null;
const shots = [], splashes = [];
const pools = [], particles = [];
const wolves = [], clouds = [];
let scene = 'map', level = null, remainingWolves = 0;
let nextSpawn = Infinity;
let spawnIndex = 0;
const warning = document.querySelector('#warning');
const count = document.querySelector('#count');
const counter = document.querySelector('#counter');
const bossPanel = document.querySelector('#bossPanel');
const bossHealth = document.querySelector('#bossHealth');
drawPortrait(bossPanel.querySelector('canvas').getContext('2d'),'king');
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
  pools.length = particles.length = 0;
  shownHint = true;
  warning.hidden = true;
  activeButton?.style.removeProperty('--cooldown');
}

function startBattle(chosen) {
  resetBattle();
  equipCakes();
  level = chosen;
  nextSpawn = level ? level.waves[0].at : CONFIG.wolf.interval;
  finalAt = level ? level.waves.find(w=>w.final).at : Infinity;
  warning.textContent=level?.warning ?? '最后一波狼群来袭！';
  remainingWolves = level ? levelInfo(level).total : Infinity;
  count.textContent = level ? remainingWolves : '∞';
  setScene('battle');
  if (nextSpawn===0) spawnWave();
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

function randomSpawn(type) {
  const cfg = CONFIG.wolf;
  const angle = Math.random()*tau;
  const [min,max] = cfg.types[type].spawnRange ?? [height/2*cfg.minDistance,height/2*cfg.maxDistance];
  const distance = min + Math.random()*(max-min);
  return {distance,dx:Math.cos(angle),dy:Math.sin(angle)};
}

function spawnGroup(type) {
  const {distance,dx,dy}=randomSpawn(type);
  const offsets = type === 'white' ? CONFIG.wolf.packOffsets : [[0,0]];
  for (const [radial,lateral] of offsets) {
    spawnWolf(type,dx*(distance+radial)-dy*lateral,dy*(distance+radial)+dx*lateral,nextSpawn);
  }
}

function spawnWolf(type,x,y,born=time) {
  const stats = CONFIG.wolf.types[type];
  const distance = Math.hypot(x,y);
  const angle = Math.atan2(y,x);
  const dx = x/distance, dy = y/distance;
  const enemy = {
    type, angle, dx, dy, distance, x, y, hp:stats.hp, born, hit:-Infinity,
    tired:false,
    phase:'run', phaseTime:0, direction:0
  };
  wolves.push(enemy);
  if (type==='king') beginKingPhase(enemy,stats,0,born);
  if (type==='banana' && distance<=stats.fatigueDistance) tireWolf(enemy);
  clouds.push({x,y,start:born,contact:false});
}

function runTowardChef(w,dt,stats) {
  w.distance -= stats.speed*dt;
}

function tireWolf(w) {
  w.tired=true;
  particles.push({kind:'sweat',x:w.dx*w.distance,y:w.dy*w.distance,start:time});
}

function runUntilTired(w,dt,stats) {
  if (!w.tired) {
    const fastTime = Math.min(dt,(w.distance-stats.fatigueDistance)/stats.speed);
    runTowardChef(w,fastTime,stats);
    dt -= fastTime;
    if (w.distance<=stats.fatigueDistance) tireWolf(w);
  }
  w.distance -= stats.speed*stats.tiredRatio*dt;
}

function summonWolf(type,x,y,born=time) {
  spawnWolf(type,x,y,born);
  if (level) count.textContent=++remainingWolves;
}

function beginKingPhase(w,stats,index,start) {
  w.phaseIndex=index;
  w.phase=stats.phases[index];
  w.phaseStart=start;
  w.phaseAngle=w.angle;
  w.nextSummon=0;
  if (w.phase==='orbit') w.direction=Math.random()<.5 ? -1 : 1;
}

function moveKing(w,dt,stats) {
  const outer=stats.spawnRange[0];
  const inner=outer-stats.speed*stats.radialSeconds;
  // 用阶段起点和游戏时钟求位置，跨过边界时先完成上一阶段的动作。
  while (true) {
    const duration=w.phase==='orbit'?stats.orbitSeconds:
      w.phase==='wait'?stats.waitSeconds:stats.radialSeconds;
    const elapsed=time-w.phaseStart;
    const finished=elapsed+1e-9>=duration;
    const t=finished?duration:Math.max(0,elapsed);
    if (w.phase==='orbit') {
      w.angle=w.phaseAngle+w.direction*stats.speed*t/w.distance;
      w.dx=Math.cos(w.angle);
      w.dy=Math.sin(w.angle);
    } else if (w.phase==='wait') {
      while (w.nextSummon<stats.summonTimes.length && stats.summonTimes[w.nextSummon]<=t+1e-9) {
        const {dx,dy,distance}=randomSpawn('bigWhite');
        const born=w.phaseStart+stats.summonTimes[w.nextSummon++];
        summonWolf('bigWhite',dx*distance,dy*distance,born);
      }
    } else {
      w.distance=w.phase==='advance'?outer-stats.speed*t:inner+stats.speed*t;
    }
    if (!finished) break;
    beginKingPhase(w,stats,(w.phaseIndex+1)%stats.phases.length,w.phaseStart+duration);
  }
}

function updateDen(w,dt,stats) {
  w.phaseTime += dt;
  if (w.phaseTime+1e-9 < stats.summonInterval) return;
  w.phaseTime -= stats.summonInterval;
  // 先登记新狼，再扣狼窝的血，最后一次召唤也不会提前触发结算。
  summonWolf('normal',w.x,w.y);
  w.hp--;
}

function summonPups(w,stats) {
  // 沿圆周切线分居两侧，各自从落点朝厨师直跑。
  for (const offset of stats.summonOffsets) {
    const x=w.x-w.dy*offset, y=w.y+w.dx*offset;
    summonWolf('white',x,y);
    particles.push({kind:'summon',x,y,start:time});
  }
}

function moveInPhases(w,dt,stats) {
  while (dt > 0) {
    const duration = stats[w.phase+'Seconds'];
    const slice = Math.min(dt,duration-w.phaseTime);
    if (w.phase==='run') {
      runTowardChef(w,slice,stats);
    } else if (w.phase==='orbit') {
      w.angle += w.direction * stats.speed * stats.orbitRatio * slice / w.distance;
      w.dx = Math.cos(w.angle);
      w.dy = Math.sin(w.angle);
    }
    w.phaseTime += slice;
    dt -= slice;
    if (w.phaseTime >= duration) {
      w.phaseTime = 0;
      switch (w.phase) {
        case 'run':
          w.phase='orbit';
          w.direction=Math.random()<.5 ? -1 : 1;
          break;
        case 'orbit':
          w.phase=stats.summonOffsets ? 'summon' : 'run';
          break;
        case 'summon':
          summonPups(w,stats);
          w.phase='rest';
          break;
        case 'rest':
          w.phase='run';
          break;
      }
    }
  }
}

function intersectsWolf(w,x,y,radius) {
  return Math.hypot(x-w.x,y-w.y) <= radius+CONFIG.wolf.types[w.type].radius;
}

function damageArea(x,y,radius,damage,hitSet) {
  for (let i=wolves.length-1; i>=0; i--) {
    const w = wolves[i];
    if (hitSet?.has(w) || !intersectsWolf(w,x,y,radius)) continue;
    hitSet?.add(w);
    w.hit = time;
    w.hp -= damage;
    if (w.hp <= 0) removeWolf(i);
  }
}

function updateShots() {
  for (let i=shots.length-1; i>=0; i--) {
    const shot=shots[i];
    const stats=CONFIG.cakes[shot.kind];
    const elapsed=time-shot.start-CONFIG.release;
    if (elapsed<0) continue;
    const distance=Math.min(stats.range,elapsed*stats.speed);
    shot.x=shot.originX+shot.dx*distance;
    shot.y=shot.originY+shot.dy*distance;
    const {x,y,hitSet}=shot;
    if (stats.pierce) damageArea(x,y,stats.radius,stats.damage,hitSet);
    const impact=!stats.pierce && wolves.some(w=>intersectsWolf(w,x,y,stats.radius));
    if (!impact && distance<stats.range) continue;
    const radius=stats.splashRadius;
    damageArea(x,y,radius,stats.damage,hitSet);
    splashes.push({x,y,radius,start:time});
    if (impact && stats.sauce) {
      pools.push({x,y,radius,start:time,next:0,sauce:stats.sauce});
    }
    shots.splice(i,1);
  }
}

function updatePools() {
  for (let i=pools.length-1;i>=0;i--) {
    const pool=pools[i];
    const {ticks,damage}=pool.sauce;
    while (pool.next<ticks.length && time-pool.start+1e-9>=ticks[pool.next]) {
      damageArea(pool.x,pool.y,pool.radius,damage);
      pool.next++;
    }
    if (pool.next===ticks.length) pools.splice(i,1);
  }
}

function stepWorld(dt) {
  const {wolf,radius} = CONFIG;
  time += dt;
  if (time >= nextSpawn) spawnWave();
  for (let i=wolves.length-1; i>=0; i--) {
    const w = wolves[i];
    const stats = wolf.types[w.type];
    stats.move(w,Math.min(dt,time-w.born),stats);
    if (w.hp<=0) {
      removeWolf(i);
      continue;
    }
    w.x = w.dx*w.distance;
    w.y = w.dy*w.distance;
    if (w.distance <= radius.chef+stats.radius) {
      clouds.push({x:w.dx*radius.chef,y:w.dy*radius.chef,start:time,contact:true});
      removeWolf(i);
    }
  }
  updateShots();
  updatePools();
  while (particles.length && time-particles[0].start>=CONFIG.particleSeconds) particles.shift();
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
  const terrain = scene==='map' ? 'grass' : level?.terrain ?? 'grass';
  TERRAINS[terrain].draw(bg,width,height,safe,scene==='map'?0:CONFIG.cakes[selected].range+CONFIG.reach);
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
  const stats=CONFIG.cakes[selected];
  const spread=(stats.spreadDegrees||0)*Math.PI/180;
  const originX=current.x*CONFIG.reach, originY=current.y*CONFIG.reach;
  for (const angle of spread ? [0,-spread,spread] : [0]) {
    const dx=current.x*Math.cos(angle)-current.y*Math.sin(angle);
    const dy=current.y*Math.cos(angle)+current.x*Math.sin(angle);
    shots.push({kind:selected,start:time,originX,originY,x:originX,y:originY,dx,dy,
      hitSet:stats.pierce ? new Set() : null});
  }
  readyAt = time + stats.cooldown;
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
  const boss=wolves.find(w=>w.type==='king');
  counter.hidden=!!boss;
  bossPanel.hidden=!boss;
  if (boss && bossHealth.value!==boss.hp) {
    bossHealth.max=CONFIG.wolf.types.king.hp;
    bossHealth.value=boss.hp;
    bossPanel.querySelector('strong').textContent=boss.hp+'/'+bossHealth.max;
  }
  updateCooldown();
  warning.hidden = !level || time<finalAt-level.warningSeconds || time>=finalAt;
  const age = current ? time-current.start : Infinity;
  for (const pool of pools) drawSauce(ctx,pool,time-pool.start);
  for (const w of wolves) drawWolf(ctx,w,time,CONFIG.wolf.types[w.type]);
  drawChef(ctx,current,age,CONFIG,time,selected);
  for (const cloud of clouds) drawSmoke(ctx,cloud,(time-cloud.start)/CONFIG.wolf.smoke);
  for (const shot of shots) {
    const elapsed = time-shot.start-CONFIG.release;
    if (elapsed < 0) continue;
    flyingCake(ctx,shot.x,shot.y,shot,elapsed,CONFIG.cakes[shot.kind].radius);
  }
  for (const fx of splashes) splash(ctx,fx.x,fx.y,(time-fx.start)/CONFIG.splash,fx.radius);
  for (const fx of particles) drawParticles(ctx,fx,(time-fx.start)/CONFIG.particleSeconds);
  if (shownHint || paused) drawPrompt(ctx,paused,width,height,safe);
}
function frame(now) {
  if (scene==='map' && mapMove) advanceMap(now);
  if (scene==='battle') {
    advance(Math.max(now,last));
    render();
  }
  requestAnimationFrame(frame);
}
function cakeButton(kind) {
  const button=document.createElement('button');
  button.dataset.cake=kind;
  button.setAttribute('aria-label',cakeNames[kind]+'蛋糕');
  const icon = document.createElement('canvas');
  icon.width = icon.height = 320;
  icon.setAttribute('aria-hidden','true');
  cake(icon.getContext('2d'),160,178,3.35,-.1,kind);
  button.append(icon);
  return button;
}

const bagItems=document.querySelector('#bagItems');
for (const kind of Object.keys(CONFIG.cakes)) {
  if (kind==='plain') continue;
  const button=cakeButton(kind);
  button.append(cakeNames[kind]+'蛋糕');
  button.onclick=()=>{
    if (loadout.has(kind)) loadout.delete(kind);
    else if (loadout.size<3) loadout.add(kind);
    refreshBag();
  };
  bagItems.append(button);
}
function refreshBag() {
  const ordered=[...loadout];
  for (const button of bagItems.children) {
    const index=ordered.indexOf(button.dataset.cake);
    button.setAttribute('aria-pressed',String(index!==-1));
    button.dataset.order=index+1;
    button.disabled=index===-1 && loadout.size===3;
  }
  const hint=['空背包将使用普通蛋糕','最多携带 3 款','最多携带 3 款','换款请先取消一款'];
  document.querySelector('#bagStatus').textContent='已选 '+loadout.size+'/3 · '+hint[loadout.size];
}

function equipCakes() {
  const bar=document.querySelector('.cakes');
  const buttons=(loadout.size?[...loadout]:['plain']).map(cakeButton);
  bar.replaceChildren(...buttons);
  function select(button) {
    activeButton=button;
    selected=button.dataset.cake;
    for (const item of buttons) item.setAttribute('aria-pressed',String(item===button));
  }
  select(buttons[0]);
  for (const button of buttons) {
    button.onclick=()=>{
      if (scene!=='battle' || button===activeButton) return;
      advance(performance.now());
      activeButton.style.removeProperty('--cooldown');
      select(button);
      readyAt=time+CONFIG.cakes[selected].cooldown;
      resize();
    };
  }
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
