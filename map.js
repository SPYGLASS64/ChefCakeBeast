'use strict';

const TERRAINS = {grass:{name:'草地',draw:drawMeadow}};
const ENEMY_NAMES = {
  normal:'普通狼', yellow:'黄狼', white:'小白狼',
  banana:'香蕉狼', bigWhite:'大白狼', den:'狼窝', king:'白狼王'
};

// at 为开战后的游戏秒数。每个 white 表示一组小白狼。
const LEVELS = {
  meadow: {
    name:'草间足迹', terrain:'grass',
    warningSeconds: 3,
    waves: [
      {at:3, types:['normal']},
      {at:7, types:['normal']},
      {at:12, types:['yellow']},
      {at:18, types:['normal']},
      {at:24, types:['white']},
      {at:30, types:['normal']},
      {at:35, types:['yellow']},
      {at:40, types:['normal']},
      {at:45, types:['white']},
      {at:51, types:['normal']},
      {at:60, final:true, types:['yellow','white']}
    ]
  },
  hollow: {
    name:'双巢回声', terrain:'grass',
    warningSeconds:3,
    waves:[
      {at:0, types:['den']},
      {at:5, types:['normal']},
      {at:9, types:['normal']},
      {at:13, types:['banana']},
      {at:19, types:['normal','normal']},
      {at:24, types:['bigWhite']},
      {at:31, types:['normal']},
      {at:37, types:['normal']},
      {at:44, final:true, types:['den','normal']}
    ]
  },
  summit: {
    name:'霜冠长啸', terrain:'grass',
    warningSeconds:3, warning:'首领来袭！白狼王',
    waves:[
      {at:2, types:['normal']},
      {at:6, types:['yellow']},
      {at:11, types:['banana']},
      {at:16, types:['white']},
      {at:22, types:['bigWhite']},
      {at:32, final:true, types:['king']}
    ]
  }
};

function levelInfo(level) {
  const types=level.waves.flatMap(w=>w.types);
  const total=types.reduce((n,t)=>n+(t==='white'?CONFIG.wolf.packOffsets.length:1),0);
  return {total,types:[...new Set(types)]};
}

const main = document.querySelector('main');
const fight = document.querySelector('#fight');
const nodes = Array.from({length:9},(_,i)=>({
  kind:i===1?'normal':i===4?'elite':i===8?'boss':'empty',
  level:i===1?'meadow':i===4?'hollow':i===8?'summit':null, x:0, y:0
}));
let position = 0;
let mapMove = null;
const moveDuration = 520; // 毫秒
const testButton = document.querySelector('#test');

function advanceMap(now) {
  mapMove.progress=Math.max(0,Math.min(1,(now-mapMove.start)/moveDuration));
  if (mapMove.progress===1) {
    position=mapMove.to;
    mapMove=null;
    testButton.disabled=false;
  }
  render();
}
function neighbors(i) {
  return [i-3,i+3,i-1,i+1].filter(j=>nodes[j] &&
    Math.abs(j%3-i%3)+Math.abs(Math.floor(j/3)-Math.floor(i/3))===1);
}

function availableMoves() {
  const connected = new Set([0]);
  for (const i of connected) {
    for (const j of neighbors(i)) if (nodes[j].kind==='empty') connected.add(j);
  }
  // 未清理的节点只能作为终点，站在上面时只能退回连通的空地。
  return neighbors(position).filter(j=>connected.has(j) ||
    (connected.has(position) && nodes[j].kind!=='empty'));
}

const nodeButtons = nodes.map((node,i)=>{
  const button = document.createElement('button');
  button.onclick = ()=>{
    if (scene!=='map' || mapMove || !availableMoves().includes(i)) return;
    mapMove={to:i,start:performance.now(),progress:0};
    testButton.disabled=true;
    render();
  };
  document.querySelector('#nodes').append(button);
  return button;
});
function showMap() {
  const targets=mapMove?[]:availableMoves();
  const span=Math.min(330,(width-2*safe.x)*.205);
  const place=(el,x,y)=>{
    el.style.left=(50+100*x/width)+'%';
    el.style.top=(50+100*y/height)+'%';
  };
  nodes.forEach((node,i)=>{
    node.x=(i%3-1)*span;
    node.y=(Math.floor(i/3)-1)*232+32;
    const button=nodeButtons[i];
    place(button,node.x,node.y);
    button.style.width=(154*scale)+'px';
    button.disabled=!targets.includes(i);
    const name={empty:'空地',normal:'普通战斗',elite:'精英战斗',boss:'首领战斗'}[node.kind];
    button.setAttribute('aria-label', (i+1)+'号 '+name+(position===i?' 当前位置':''));
  });
  const here=nodes[position];
  fight.hidden=!!mapMove || here.kind==='empty';
  fight.textContent=here.kind==='boss'?'首领战斗':here.kind==='elite'?'精英战斗':'战斗';
  // 下两排将气泡放到网格间隙，给上方的退路留出点击空间。
  const offset=position<3 ? 0 : (position%3===2 ? -1 : 1)*span*.46;
  fight.classList.toggle('left',offset<0);
  fight.classList.toggle('right',offset>0);
  place(fight,here.x+offset,here.y-(offset?110:132));
  drawMap(ctx,nodes,position,targets,mapMove);
}
const preview=document.querySelector('#preview');
const closePanel=document.querySelector('#closePanel');
closePanel.onclick=()=>preview.close();
function openPanel(panel,title) {
  closePanel.setAttribute('aria-label',panel==='bag'?'关闭背包':'关闭关卡预览');
  document.querySelector('#levelName').textContent=title;
  document.querySelector('#levelPanel').hidden=panel!=='level';
  document.querySelector('#bagPanel').hidden=panel!=='bag';
  preview.classList.toggle('bagOpen',panel==='bag');
  preview.showModal();
}
document.querySelector('#bag').onclick=()=>{
  if (scene!=='map' || mapMove || preview.open) return;
  refreshBag();
  openPanel('bag','蛋糕背包');
};
fight.onclick=()=>{
  if (scene!=='map' || mapMove || preview.open || nodes[position].kind==='empty') return;
  const chosen=LEVELS[nodes[position].level];
  const {total,types}=levelInfo(chosen);
  document.querySelector('#terrain').textContent=TERRAINS[chosen.terrain].name;
  document.querySelector('#initialCount').textContent=total;
  document.querySelector('#enemies').replaceChildren(...types.map(type=>{
    const item=document.createElement('li');
    const icon=document.createElement('canvas');
    icon.width=icon.height=288;
    icon.setAttribute('aria-hidden','true');
    drawPortrait(icon.getContext('2d'),type);
    item.append(icon,ENEMY_NAMES[type]);
    return item;
  }));
  openPanel('level',chosen.name);
};
document.querySelector('#enter').onclick=()=>{
  preview.close();
  startBattle(LEVELS[nodes[position].level]);
};
testButton.onclick=()=>startBattle(null);
document.querySelector('#leave').onclick=()=>{
  if (paused && scene==='battle') returnToMap();
};
document.querySelector('#back').onclick=()=>{
  if (scene!=='success') return;
  nodes[position].kind='empty';
  returnToMap();
};
