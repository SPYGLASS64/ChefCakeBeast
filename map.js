'use strict';

// at 为开战后的游戏秒数。每个 white 表示一组小白狼。
const LEVELS = {
  meadow: {
    warningSeconds: 3,
    waves: [
      {at:2, types:['normal']},
      {at:5, types:['normal']},
      {at:8, types:['yellow']},
      {at:12, types:['normal','normal']},
      {at:16, types:['white']},
      {at:20, types:['normal']},
      {at:23, types:['yellow','normal']},
      {at:27, types:['normal']},
      {at:30, types:['white']},
      {at:34, types:['normal','normal']},
      {at:41, final:true, types:['normal','normal','yellow','white']}
    ]
  }
};

const main = document.querySelector('main');
const fight = document.querySelector('#fight');
const nodes = Array.from({length:9},(_,i)=>({
  kind:i===0?'empty':i===8?'elite':'normal',
  level:'meadow', x:0, y:0
}));
let position = 0;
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
    if (scene!=='map' || !availableMoves().includes(i)) return;
    position=i;
    render();
  };
  document.querySelector('#nodes').append(button);
  return button;
});
function showMap() {
  const targets=availableMoves();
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
    const name={empty:'空地',normal:'普通战斗',elite:'精英战斗'}[node.kind];
    button.setAttribute('aria-label', (i+1)+'号 '+name+(position===i?' 当前位置':''));
  });
  const here=nodes[position];
  fight.hidden=here.kind==='empty';
  fight.textContent=here.kind==='elite'?'精英战斗':'战斗';
  // 下两排将气泡放到网格间隙，给上方的退路留出点击空间。
  const offset=position<3 ? 0 : (position%3===2 ? -1 : 1)*span*.46;
  fight.classList.toggle('left',offset<0);
  fight.classList.toggle('right',offset>0);
  place(fight,here.x+offset,here.y-(offset?110:132));
  drawMap(ctx,nodes,position,targets);
}
fight.onclick=()=>{
  if (scene==='map' && nodes[position].kind!=='empty') startBattle(LEVELS[nodes[position].level]);
};
document.querySelector('#test').onclick=()=>startBattle(null);
document.querySelector('#leave').onclick=()=>{
  if (paused && scene==='battle') returnToMap();
};
document.querySelector('#back').onclick=()=>{
  if (scene!=='success') return;
  nodes[position].kind='empty';
  returnToMap();
};
