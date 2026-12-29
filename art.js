'use strict';
const ink='#502f29', milk='#fffdf1', pink='#ff6572', shade='#e9ded0';
const tau=Math.PI*2;
function group(c,x,y,s,angle,fn) {
  c.save(); c.translate(x,y); c.rotate(angle); c.scale(s,s); fn(); c.restore();
}
function paint(c,f,l,w) {
  if(f){c.fillStyle=f;c.fill()}
  if(l){c.lineJoin=c.lineCap='round';c.strokeStyle=l;c.lineWidth=w;c.stroke()}
}
function oval(c,x,y,a,b,f,l,w=3,r=0) {
  c.beginPath(); c.ellipse(x,y,a,b,r,0,tau); paint(c,f,l,w);
}
function path(c,d,f,l,w=3) {
  const p=new Path2D(d);
  if(f){c.fillStyle=f;c.fill(p)}
  if(l){c.lineJoin=c.lineCap='round';c.strokeStyle=l;c.lineWidth=w;c.stroke(p)}
}
function star(c,x,y,s,f=milk) {
  group(c,x,y,s,0,()=>path(c,'M0 -1 Q.12 -.15 .8 0 Q.12 .15 0 1 Q-.12 .15 -.8 0 Q-.12 -.15 0 -1',f));
}
function berry(c,x,y,s,a=0) {
  group(c,x,y,s,a,()=>{
    path(c,'M0 17 C-8 17 -24 -10 -10 -13 Q0 -17 10 -13 C24 -9 8 17 0 17Z','#f84e54',ink,2.6);
    path(c,'M-12 -10 Q-12 -16 -4 -15 Q-1 -25 3 -16 Q12 -18 13 -11 L4 -11 Q1 -5 -2 -10Z','#87c654',ink,2);
    for(const [u,v] of [[-7,-4],[2,-4],[8,0],[-4,3],[1,9]]) oval(c,u,v,1.3,1.9,'#ffe2a2');
  });
}
const fieldCakeScale = radius => .86*radius/23;
function topping(c,kind) {
  if(kind==='cherry') {
    path(c,'M-15 -22 Q-3 -29 -2 -43 Q10 -33 8 -21',null,ink,3);
    oval(c,6,-40,9,4,'#86bd48',ink,2,.4);
    for(const x of [-14,8]) {
      oval(c,x,-20,11,10,'#ca1844',ink,2.6);
      oval(c,x-3,-24,3,2,milk);
    }
  } else if(kind==='blueberry') {
    oval(c,10,-31,12,5,'#97ce62',ink,2,-.7);
    for(const [x,y] of [[-7,-30],[-16,-17],[3,-18]]) {
      oval(c,x,y,10,10,'#7172db',ink,2.6);
      star(c,x+2,y-3,5,'#372d74');
      oval(c,x-5,y-2,2,2,milk);
    }
  } else if(kind==='chocolate') {
    group(c,-6,-25,1,-.32,()=>{
      path(c,'M-15 -13 H14 V10 H-15Z','#743926','#391e1c',3);
      for (const x of [-11,1]) path(c,'M'+x+' 5 v-14 h8',null,'#bd7453',3);
      path(c,'M-1 -12 V8',null,'#3d211a',2);
    });
  } else if(kind==='hazelnut') {
    for(const side of [-1,1]) group(c,-4+side*11,-22,1,side*.43,()=>{
      path(c,'M0 -15 C-27 12 22 19 0 -15Z','#f3bd67',ink,2.6);
      path(c,'M-10 -1 Q0 4 10 -1 Q12 13 0 12 Q-12 12 -10 -1Z','#a8582a',ink,2);
      path(c,'M-4 -3 L0 -10',null,'#fff5b2',2);
    });
  } else if(kind==='matcha') {
    oval(c,-7,-21,14,10,'#ebf8bf',ink,2.5);
    path(c,'M-5 -20 Q-27 -21 -24 -35 Q-7 -37 -5 -20 Q-4 -41 15 -39 Q16 -24 -5 -20Z','#68b448','#344423',2.4);
    path(c,'M-17 -30 L-5 -20 L8 -33',null,'#d8ef80',2);
  } else if(kind==='strawberry') berry(c,-7,-23,.92,.26);
}
const cakeColors={
  strawberry:['#ffc966','#ff7882'],cherry:['#a75b40','#ef1746'],blueberry:['#b29aee','#6444bd'],
  chocolate:['#653322','#46231c','#854331'],hazelnut:['#b66936','#864021','#efb572'],
  matcha:['#86bc42','#548524','#b7de6d'],plain:['#ffcf75','#d99147']
};
function cake(c,x,y,s,a,kind) {
  const [base,jam,icing=milk]=cakeColors[kind];
  group(c,x,y,s,a,()=>{
    path(c,'M-32 -7 L31 -3 L31 23 Q5 34 -32 18Z',base,ink,4);
    path(c,'M-30 1 Q4 13 29 6 L29 16 Q6 24 -30 11Z',milk);
    path(c,'M-29 6 Q4 17 29 11',null,jam,4);
    path(c,'M-33 -9 Q-27 -23 -4 -22 L32 -7 Q37 -3 32 5 Q27 11 23 4 Q16 3 15 9 C12 17 4 13 4 6 L-21 2 Q-32 9 -34 -2Z',icing,ink,3.5);
    path(c,'M-29 -8 Q-5 1 28 -5',null,shade,3);
    topping(c,kind);
  });
}
const chefScale = .67;
function drawChef(c,d,t,cfg,clock,kind) {
  group(c,0,0,chefScale,0,()=>chefPose(c,d,t,cfg,clock,kind));
}
function chefPose(c,d,t,cfg,clock,kind) {
  const reach=cfg.reach/chefScale;
  const active=d && t<cfg.cakes[d.kind].cooldown && (d.kind===kind || t<cfg.release);
  const held = active ? d.kind : kind;
  const cakeScale = fieldCakeScale(cfg.cakes[held].radius);
  const dx=d?d.x:1, dy=d?d.y:0;
  const back=active && dy<-.65;
  const side=dx<0?-1:1;
  const p=Math.min(1,t/cfg.release);
  const thrust=Math.max(0,1-Math.abs(t-cfg.release)/.16);
  const pull=Math.sin(p*Math.PI);
  const bounce=active?0:2*Math.sin(clock*3);
  // Swing the held cake out from the shoulder. Only the wind-up follows this arc.
  const swing=active?p*p:0;
  const holdOffset=79+Math.max(0,cakeScale-.86)*43;
  const hx=side*(holdOffset*(1-swing)+33*pull)+dx*reach*swing;
  const hy=(28+bounce)*(1-swing)+dy*reach*swing;
  function arm() {
    const follow=active && p===1?Math.min(1,(t-cfg.release)/.17):0;
    const ax=side*40, ay=28+bounce;
    const gripX=back?side*Math.max(53,Math.abs(hx)):hx-side*9;
    const gripY=hy+32*cakeScale/.86;
    const ex=gripX+(side*48-gripX)*follow;
    const ey=gripY+(46-gripY)*follow;
    const angle=Math.atan2(ey-ay,ex-ax);
    oval(c,(ax+ex)/2,(ay+ey)/2,Math.hypot(ex-ax,ey-ay)/2+7,14,milk,ink,4,angle);
    oval(c,ex,ey,13,11,'#ffce9d',ink,4);
  }
  oval(c,0,72,72,16,'#48784442');
  group(c,0,bounce,1,0,()=>{
    c.scale(side,1);
    for(const i of [-1,1]) oval(c,i*22,64,18,12,'#764632',ink,5,-i*.15);
    path(c,'M-35 10 Q-55 34 -42 59 Q0 74 42 59 Q50 40 32 10Z',milk,ink,5);
    path(c,'M-26 21 L-17 18 L-15 35 L16 35 L18 18 L26 21 L30 60 Q0 68 -30 60Z','#ff7687',ink,3.5);
    path(c,'M-9 44 Q-7 37 0 43 Q7 37 9 44 Q10 49 0 55 Q-10 49 -9 44',milk);
    oval(c,-42,36,13,17,milk,ink,4,.45);
    oval(c,-46,47,11,10,'#ffd09c',ink,4);
    path(c,'M-19 21 L-44 15 L-59 26 L-42 27 L-51 41 L-26 35Z','#ed5251',ink,4);
    oval(c,0,21,34,11,'#f75255',ink,4);
    if(back) { c.save(); c.scale(side,1); arm(); c.restore(); }
    group(c,(thrust*9-pull*6)*Math.abs(dx),-7+dy*thrust*6,1,.09*thrust-.13*pull,()=>{
      // Braided pigtails and ribbon ties move with the head.
      for(const i of [-1,1]) group(c,50*i,-7,1,-i*(.23+thrust*.24),()=>{
        oval(c,0,16,14,21,'#884631',ink,4);
        oval(c,0,33,11,14,'#a25536',ink,4);
        oval(c,0,43,10,5,pink,ink,3);
      });
      oval(c,0,-12,54,46,'#854531',ink,5);
      oval(c,-48,1,12,12,'#ffc496',ink,4);
      if(!back) {
        const look=active?Math.abs(dx)*10:3;
        group(c,look,active?dy*6:0,1,0,()=>{
          path(c,'M-45 -18 Q-47 -47 0 -45 Q48 -46 46 -8 C58 44 -54 46 -45 -18Z','#ffdaaa',ink,4);
          path(c,'M-46 2 Q-35 -1 -32 -18 Q-26 -10 -16 -11 L-17 -20 Q-6 -8 9 -13 L7 -20 Q22 -9 31 -17 Q36 -3 45 1 L44 -41 L-45 -43Z','#80452e',ink,3);
          for(const i of [-1,1]) {
            oval(c,31*i,10,9,5,'#ff9982');
            oval(c,20*i,1,6,9,ink);
            path(c,'M'+(20*i)+' -6 l'+(8*i)+' -2',null,ink,3.4);
            oval(c,20*i-1,-3,2.3,2.6,milk);
          }
          path(c,'M-7 11 L7 11 Q0 25 -7 11Z',pink,ink,2.6);
        });
      } else path(c,'M-38 6 Q-22 24 -13 10 Q-5 28 12 13 Q25 23 38 5',null,'#633325',4);
      path(c,'M-48 -27 L-53 -52 C-85 -57 -73 -105 -39 -96 C-31 -126 17 -129 26 -101 C64 -117 83 -66 54 -54 L50 -27 Q0 -39 -48 -27Z',milk,ink,5);
      path(c,'M-47 -54 Q-5 -61 50 -54 L48 -32 Q-3 -42 -46 -31Z',shade);
      path(c,'M-47 -48 Q0 -56 49 -48 L48 -32 Q0 -42 -46 -30Z',milk);
      path(c,'M-39 -96 Q-44 -87 -39 -81 M26 -101 Q30 -95 29 -88 M-25 -55 L-28 -66 M7 -57 L9 -70 M34 -55 L39 -63',null,'#decebe',4);
      if(!back) {
        for(const i of [-1,1]) oval(c,-36+i*10,-40,12,10,pink,ink,3,i*-.35);
        oval(c,-36,-40,6,6,'#ffdf88',ink,3);
      }
    });
  });
  if(!back) arm();
  if(!active || t<cfg.release) cake(c,hx,hy,cakeScale/chefScale,side*(-.09+pull*.24),held);
}
function flyingCake(c,x,y,d,t,radius) {
  const cakeScale = fieldCakeScale(radius);
  group(c,x,y,cakeScale,Math.atan2(d.dy,d.dx),()=>{
    for(const i of [-1,0,1]) oval(c,-43,i*14,Math.min(t*190, i?9:17),2.8,'#fffcefcc');
  });
  cake(c,x,y,cakeScale,Math.sin(t*13)*.14,d.kind);
}
function drawSauce(c,pool,age) {
  group(c,pool.x,pool.y,pool.radius/50,0,()=>{
    const left=pool.sauce.ticks.at(-1)-age;
    c.globalAlpha=Math.min(1,.65+age*5,.5+left*5);
    oval(c,0,3,50,49,'#562719');
    oval(c,0,0,49,48,'#87442b','#612a20',3);
    for (let i=0;i<7;i++) {
      const a=i*tau/7;
      oval(c,42*Math.cos(a),42*Math.sin(a),10,11,'#87442b');
    }
    path(c,'M-35 -11 Q-30 -29 -13 -33 M-4 -35 L2 -35 M22 29 L30 22',null,'#d89162',5);
    oval(c,0,0,18+age*15,15+age*15,null,'#622a1e',3);
  });
}
function drawParticles(c,fx,t) {
  group(c,fx.x,fx.y,1,0,()=>{
    c.globalAlpha=Math.min(1,(1-t)*2.4);
    if(fx.kind==='sweat') {
      for(const side of [-1,1]) for(const i of [0,1]) {
        group(c,side*(42+t*35+i*12),-47+24*i-65*t+96*t*t,1-i*.22,-side*.7,()=>{
          path(c,'M0 -15 C-29 19 28 19 0 -15Z','#5cceff','#30577c',2.6);
          oval(c,-3,2,2,4,'white');
        });
      }
    } else {
      for(let i=0;i<10;i++) {
        const a=i*tau/10+t*.42;
        const r=30+48*(1-(1-t)**3);
        const x=r*Math.cos(a), y=r*Math.sin(a)-10*t;
        const size=(i%2?11:16)*(1-t*.6);
        star(c,x,y,size*1.3,i%2?'#e89e32':'#419ab0');
        star(c,x,y,size,i%2?'#fff9a0':'#f5ffff');
      }
    }
  });
}
function splash(c,x,y,t,radius) {
  group(c,x,y,radius/55,0,()=>{
    c.globalAlpha=Math.min(1,(1-t)*2);
    const r=1-(1-t)**4;
    for(let i=0;i<11;i++) {
      const a=i*2.4, k=r*(i%2?55:43);
      oval(c,Math.cos(a)*k,Math.sin(a)*k,10*(1-t),6*(1-t),i%4?milk:'#ff7a83',null,0,a);
    }
    group(c,0,0,(.58+.55*r)*(1-t*t),r*.4,()=>{
      path(c,'M-29 7 Q-43 -13 -21 -13 Q-15 -40 -1 -21 Q22 -39 19 -14 Q43 -9 23 6 Q35 32 6 20 Q-9 45 -15 20 Q-41 25 -29 7Z',milk,'#f5dab4',3);
    });
    for(let i=0;i<3;i++) star(c,Math.cos(i*2.1)*40*r,Math.sin(i*2.1)*40*r,11*(1-t),'#fff29b');
  });
}

function flower(c,x,y,s,color=milk) {
  group(c,x,y,s,0,()=>{
    oval(c,1,5,13,10,'#497f4740');
    for(let i=0;i<5;i++) oval(c,8*Math.sin(i*tau/5),-8*Math.cos(i*tau/5),6,6,color);
    oval(c,0,0,5,5,'#ffbb36');
  });
}
function drawMeadow(c,w,h,safe,radius) {
  let seed=197;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const g=c.createRadialGradient(w/2,h*.44,30,w/2,h*.44,w*.62);
  g.addColorStop(0,'#cdeea0');g.addColorStop(.65,'#a8df8c');g.addColorStop(1,'#7aca87');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.fillStyle='#fffabc15';
  for(let i=0;i<w/94+1;i++) for(let j=0;j<h/94+1;j++)
    if((i+j)%2) c.fillRect(w/2%94+i*94-94,h/2%94+j*94-94,94,94);
  for(let i=0;i<w*h/3300;i++) {
    const x=rand()*w,y=rand()*h;
    if(rand()<.52) oval(c,x,y,2+rand()*4,2.5,'#fffaca85');
    else group(c,x,y,.5+rand()*.7,0,()=>path(c,'M-9 2 Q-16 -16 -4 -4 L0 2 Q5 -18 8 -11 L5 2Z','#79bf6c77'));
  }
  for(const side of [0,1]) group(c,side?w:0,0,1,0,()=>{
    if(side)c.scale(-1,1);
    const edge=Math.min(w*.29,(w-710)/2);
    for(let i=0;i<75;i++) {
      let x=rand()*edge+20,y=rand()*h;
      if(x<65 || y<100 || y>h-90) continue;
      if(i%8===0) {
        flower(c,x,y,.6+rand()*.38,i%3?milk:'#ff9c97');
        flower(c,x+19,y+14,.45,'#fff48f');
      }
    }
    for(let layer=0;layer<2;layer++) {
      for(let j=0;j<h+90;j+=43) {
        const x=(.5+.5*Math.cos(tau*j/h))**3*edge*.64+rand()*34-52-layer*33;
        const r=52+rand()*40;
        oval(c,x,j+9,r,r*.87,layer?'#388a64':'#64b97688');
        oval(c,x,j,r,r*.87,layer?'#49a86e':'#70c579');
        oval(c,x,j-10,r*.95,r*.73,layer?'#58b978':'#86d679');
        for(let k=0;k<6;k++) oval(c,x+rand()*r*.85,j-40+rand()*57,6,13,layer?'#86d479':'#ace887',null,0,rand()*3);
        if(j%3===0) flower(c,x+r*.68,j,.8+rand()*.42,layer?'#ff9690':milk);
      }
    }
  });
  if (radius) group(c,w/2,h/2,1,0,()=>{
    c.setLineDash([6,14]);
    oval(c,0,0,radius,radius,null,'#fffde4aa',3);
    c.setLineDash([]);
    for(let i=0;i<4;i++) star(c,radius*Math.cos(i*tau/4),radius*Math.sin(i*tau/4),11,'#ffffe7');
  });
  group(c,safe.x+42,safe.y+97,Math.min(1,(w-2*safe.x-270)/(radius?660:970)),-.052,()=>{
    c.font='1000 57px "PingFang SC","Microsoft YaHei",sans-serif';
    c.lineJoin='round';
    for(const [thick,dy,col] of [[16,6,ink],[15,0,ink],[8,0,milk],[2,0,null]]) {
      [...'奶油投手'].forEach((letter,i)=>{
        c.strokeStyle=c.fillStyle=col||(i<2?'#ff6876':'#75402c');
        c.lineWidth=thick;
        c.strokeText(letter,i*60,dy+(i%2)*3);
        c.fillText(letter,i*60,dy+(i%2)*3);
      });
    }
    berry(c,253,-47,1.18,.62);star(c,266,-12,12,'#fff698');
  });
}
function drawPrompt(c,paused,w,h,safe) {
  if(paused){c.fillStyle='#31513d66';c.fillRect(-w/2,-h/2,w,h)}
  group(c,0,paused?0:326,1,0,()=>{
    const text=paused?'已暂停': '点击任意位置投掷蛋糕';
    c.font='bold 25px "PingFang SC","Microsoft YaHei",sans-serif';
    const a=c.measureText(text).width/2+(paused?32:50);
    for(const [dy,f] of [[5,'#607d4855'],[0,'#fffbe6']]){
      c.beginPath();c.arc(-a+32,dy,32,Math.PI/2,Math.PI*1.5);c.arc(a-32,dy,32,-Math.PI/2,Math.PI/2);c.closePath();paint(c,f,dy?null:'#714932',3);
    }
    if(!paused) group(c,-a+38,0,1,-.22,()=>{
      path(c,'M-9 -12 L14 1 L5 4 L9 14 L2 17 L-3 6 L-10 11Z',pink,ink,2.6);
      path(c,'M-16 -8 L-21 -8 M-14 -17 L-18 -21 M-6 -18 L-4 -23',null,ink,2.6);
    });
    c.fillStyle=ink;c.textBaseline='middle';c.textAlign='center';c.fillText(text,paused?0:20,2);
  });
}


// 狼身局部坐标的正 X 轴始终指向厨师，侧移时也保持这个朝向。
function drawOverheadHead(c,fur,dark,line) {
  group(c,14,0,1,0,()=>{
    path(c,'M-19 0 L-28 -31 Q-12 -30 -3 -23 L8 -28 L7 -23 Q22 -21 25 -11 L25 11 Q22 21 7 23 L8 28 L-3 23 Q-12 30 -28 31Z',fur,line,4);
    for(const side of [-1,1]) {
      c.save();
      c.scale(1,side);
      path(c,'M-21 -25 L-9 -21 L-17 -13Z','#ffa9a1',line,2);
      path(c,'M-7 -13 L2 -7 L-3 -2 L8 0 L-10 0Z',dark);
      oval(c,12,-12,5,4.4,line);
      oval(c,13,-13,1.7,1.6,milk);
      oval(c,7,-19,4,2.4,'#ffaea1');
      c.restore();
    }
    path(c,'M14 -7 Q20 -15 31 -9 Q41 0 31 9 Q20 15 14 7',milk,line,3);
    oval(c,32,0,5,7,line);
    oval(c,33,-2,1.5,2,milk);
  });
}
const wolfColors = {
  king: {fur:'#fffefd',dark:'#74c2e4',line:'#392858'},
  den: {line:'#593726'},
  normal: {fur:'#8699b6',dark:'#536281',line:'#393044'},
  banana: {fur:'#e8ac60',dark:'#9f5c32',line:'#573324'},
  yellow: {fur:'#ffcc55',dark:'#df812b',line:'#613823'},
  white: {fur:'#ffffff',dark:'#a6c3dd',line:'#303450'}
};
function frostCrown(c,x,y,size,angle=0) {
  group(c,x,y,size,angle,()=>{
    path(c,'M-23 11 L-30 -15 L-12 -5 L0 -25 L12 -5 L30 -15 L23 11Z','#ffdb54','#452655',3.8);
    path(c,'M-23 5 H23',null,'#ed8729',4);
    path(c,'M0 -13 L8 -2 L0 8 L-8 -2Z','#66ecff','#473365',3);
    for(const i of [-1,1]) oval(c,i*18,0,3,3,'#fb6066');
  });
}
function bananaPeel(c,x,y,angle) {
  group(c,x,y,1,angle,()=>{
    path(c,'M-3 -6 L-6 -18 L1 -20 L5 -6 Q19 -6 26 10 Q13 4 6 6 Q7 15 0 20 Q-7 14 -6 5 Q-15 4 -26 12 Q-21 -4 -3 -6Z','#ffdc27','#60351c',3);
    path(c,'M-5 -18 L1 -20',null,'#70402d',5);
    path(c,'M-14 1 Q-6 -4 0 0 L0 11',null,'#fff797',3);
  });
}
function drawDen(c) {
  const rim='#593726';
  oval(c,0,39,60,13,'#3a693958');
  path(c,'M-55 31 Q-56 -13 -34 -28 Q-7 -52 29 -32 Q52 -17 55 32 Q0 54 -55 31Z','#bc7541',rim,5);
  path(c,'M-31 37 C-31 -20 31 -20 31 37 Q0 43 -31 37Z','#432b29',rim,5);
  path(c,'M-46 27 Q-41 6 -32 3 M42 25 L37 11',null,'#efaa58',6);
  path(c,'M-54 -8 Q-46 -43 -12 -44 L-19 -55 Q-5 -54 1 -44 Q10 -59 22 -54 L16 -44 Q48 -39 55 -8 Q42 1 32 -10 Q22 2 10 -12 Q-5 -2 -13 -11 Q-25 3 -36 -10 Q-44 1 -54 -8Z','#78bd56',rim,4);
  path(c,'M-38 -23 Q-21 -39 0 -34 M16 -33 L29 -28',null,'#bfe873',6);
  for (const i of [-1,1]) {
    oval(c,i*11,19,4,5,'#ffe876');
    oval(c,i*40,36,13,9,'#b2ad9c',rim,4);
  }
  group(c,0,-22,.85,-.12,()=>{
    oval(c,0,5,10,7,rim);
    for(const i of [-1,0,1]) oval(c,i*10,-8+Math.abs(i)*4,4,5,rim);
  });
  flower(c,-37,-28,.66);
}
function drawWolf(c,w,time,{hp:maxHp,radius}) {
  const king=w.type==='king';
  const waiting=w.phase==='summon' || w.phase==='rest' || w.phase==='wait';
  const stride = waiting ? 0 : Math.sin((time-w.born)*(w.tired?9:17));
  const banana=w.type==='banana';
  const {fur,dark,line} = wolfColors[w.type==='bigWhite'?'white':w.type];
  const size = radius/36;
  if (w.type==='den') {
    group(c,w.x,w.y,radius/54,0,()=>{
      drawDen(c);
      if(time-w.hit<.16) star(c,33,-24,17,'#fff69b');
    });
  } else group(c,w.x,w.y,size,0,()=>{
    oval(c,0,30,42,10,'#43714e52');
    // Flip the profile on the leftward run. Keep the health bar upright.
    group(c,0,-3*Math.abs(stride),1,Math.atan2(-w.dy,-w.dx),()=>{
      if(w.dx>0) c.scale(1,-1);
      group(c,-22,1,1,.18*stride,()=>{
        path(c,'M3 4 Q-23 23 -43 -19 Q-24 -12 -18 -16 Q-3 -20 3 4Z',fur,line,4);
        path(c,'M-39 -16 Q-29 -13 -23 -13 L-26 -7 L-21 -5 L-25 1 Q-34 -5 -39 -16',milk);
      });
      for(const side of [-1,1]) {
        for(const leg of [-1,1]) {
          const x=leg*14+stride*leg*side*10;
          oval(c,x,side*20,9,11,side===1?milk:dark,line,3,leg*stride*.6);
        }
      }
      oval(c,-8,1,banana?34:28,banana?30:24,fur,line,4);
      path(c,'M-29 10 Q-14 16 6 5 L13 17 Q-13 32 -29 10',milk);
      if (king) {
        path(c,'M-7 -23 Q-28 -31 -46 -15 L-40 -6 L-47 5 L-38 10 L-41 21 Q-26 31 -5 22Z','#9854d9',line,3.5);
        path(c,'M-33 -18 Q-40 2 -30 20',null,'#ffdf6e',4);
        star(c,-24,0,11);
      }
      if (Math.abs(w.dy)>Math.abs(w.dx)+1e-12) {
        drawOverheadHead(c,fur,dark,line);
        if (banana) bananaPeel(c,0,0,Math.PI/2);
        if (king) frostCrown(c,2,0,.66,-Math.PI/2);
        return;
      }
      // Pointed ears, cheek tufts and a projecting white muzzle.
      group(c,11,-6,1,.035*stride,()=>{
        path(c,'M-25 -7 Q-32 -26 -28 -39 Q-16 -36 -5 -24 L8 -24 Q16 -36 25 -38 Q29 -24 23 -9 L32 8 L26 8 L30 15 Q10 34 -15 22 L-31 15 L-26 10 L-33 9Z',fur,line,4);
        path(c,'M-24 -31 L-13 -22 L-23 -17Z M21 -30 L14 -22 L22 -17Z','#ffb5ae');
        path(c,'M-27 11 Q-10 14 -5 4 Q2 -4 11 6 Q16 1 28 4 Q45 5 34 16 Q12 32 -12 21Z',milk);
        path(c,'M26 4 Q45 4 34 16 Q26 24 12 24',null,line,3);
        for(const x of [-3,20]) {
          oval(c,x,-4,4.2,5.8,line);
          oval(c,x+1,-6,1.5,1.6,milk);
        }
        oval(c,-11,6,6,3.5,'#ffa6a0');
        oval(c,33,6,7,5.5,line);
        path(c,'M27 15 Q19 20 15 13',null,line,2.7);
        path(c,'M-9 -20 L-2 -14 L2 -21 L7 -15 L9 -21Z',dark);
        if (banana) bananaPeel(c,-2,-32,-.16);
        if (king) frostCrown(c,-2,-34,.84,-.12);
      });
    });
    if(time-w.hit<.16) {
      star(c,-28,-21,14,'#fff59f');
      star(c,27,-28,9);
    }
  });
  if (king) return;
  const barY=w.type==='den' ? Math.max(w.y-69,-height/2+safe.y+14) : w.y-68*size;
  group(c,w.x,barY,Math.max(.8,size),0,()=>{
    path(c,'M-28 0 H28',null,line,14);
    path(c,'M-28 0 H28',null,'#68566b',8);
    const segment=62/maxHp;
    for(let i=0;i<w.hp;i++) {
      c.fillStyle=w.hp===1?'#ff7279':'#7aec99';
      c.fillRect(-31+i*segment+1,-4,segment-2,8);
    }
  });
}
function drawSmoke(c,cloud,t) {
  const impact=cloud.contact;
  const spread=1-(1-t)**3;
  group(c,cloud.x,cloud.y,1,0,()=>{
    c.globalAlpha=Math.min(1,(1-t)*1.6);
    for(let i=0;i<9;i++) {
      const angle=i*tau/9+.22*spread;
      const r=(impact?62:47)*spread*(i%2?.78:1);
      const size=(impact?24:20)*(1-t*.75);
      const x=r*Math.cos(angle), y=r*Math.sin(angle)-t*(impact?14:38);
      oval(c,x,y,size,size*.91,impact?'#ffbe89':'#d9ebff',impact?'#c37353':'#8499bf',2);
      oval(c,x-size*.16,y-size*.25,size*.7,size*.53,impact?'#ffe5b5':'#f6fcff');
    }
    if(impact) {
      for(let i=0;i<5;i++) star(c,Math.cos(i*tau/5)*spread*76,Math.sin(i*tau/5)*spread*76,14*(1-t),'#fff488');
    }
  });
}

function drawPortrait(c,type) {
  group(c,144,148,2,0,()=>{
    oval(c,0,3,58,58,'#e4bc88');
    oval(c,0,0,58,58,'#ffedc6','#71452f',4);
    oval(c,0,0,51,51,type==='king'?'#aa84df':'#bbe1a2',milk,5);
    if (type==='den') return group(c,0,3,.9,0,()=>drawDen(c));
    const size=type==='white'?.73:type==='bigWhite'?1.12:.98;
    group(c,0,3,size,0,()=>mapWolf(c,false,type));
    if (type==='banana') bananaPeel(c,0,-34,-.12);
  });
}
function mapWolf(c,elite,type=elite?'yellow':'normal') {
  const {fur,dark,line}=wolfColors[type==='bigWhite'?'white':type];
  group(c,0,elite || type==='king'?9:3,1,0,()=>{
    path(c,'M-43 -3 Q-53 -24 -47 -50 Q-28 -46 -18 -30 Q0 -36 18 -30 Q28 -46 47 -50 Q53 -24 43 -3 L52 11 L42 11 L48 20 Q0 58 -48 20 L-42 11 L-52 11Z',fur,line,5);
    for(const sign of [-1,1]) {
      c.save(); c.scale(sign,1);
      path(c,'M29 -25 L42 -40 L40 -16Z','#ffaca6',line,2);
      path(c,'M0 -29 L16 -29 L8 -15 L4 -20 L0 -11Z',dark);
      path(c,'M0 8 Q16 19 40 14 Q30 34 0 37Z',milk);
      oval(c,20,1,5.5,7,line);
      oval(c,18,-1,1.8,2,milk);
      oval(c,31,10,7,4,'#ff9b8c');
      c.restore();
    }
    oval(c,0,20,20,16,milk);
    path(c,'M-11 20 Q-6 27 0 20 Q6 27 11 20 M0 20 V13',null,line,3);
    oval(c,0,11,9,6,line);
    if (type==='king') {
      frostCrown(c,0,-41,1.14);
      for(const i of [-1,1]) star(c,i*46,22,12,'#ffd841');
    } else if (elite) {
      path(c,'M-23 -31 L-31 -57 L-12 -49 L0 -68 L12 -49 L31 -57 L23 -31Z','#ffdf58',line,4);
      oval(c,0,-45,5,6,'#ff5b67',line,2);
    }
  });
}
function drawMapEnemy(c,kind) {
  if (kind==='boss') {
    oval(c,0,0,65,65,'#ab85dd','#543469',4);
    mapWolf(c,false,'king');
  } else mapWolf(c,kind==='elite');
}
function drawMap(c,nodes,position,targets,move) {
  c.lineCap='round';
  for (const i of [0,1,2,3,6]) {
    const start=nodes[i];
    for(const step of [1,3]) {
      if ((step===1 && i%3!==0) || (step===3 && i>=3)) continue;
      const end=nodes[i+step*2];
      c.beginPath(); c.moveTo(start.x,start.y); c.lineTo(end.x,end.y);
      paint(c,null,'#95b469',32);
      paint(c,null,'#ffe3a0',25);
      c.setLineDash([7,14]); paint(c,null,'#d69c62',5); c.setLineDash([]);
    }
  }
  const here=nodes[position];
  for(const i of targets) {
    const dx=nodes[i].x-here.x,dy=nodes[i].y-here.y;
    group(c,here.x+dx/2,here.y+dy/2,1,Math.atan2(dy,dx),()=>{
      path(c,'M-10 -14 L10 0 L-10 14',null,milk,17);
      path(c,'M-10 -14 L10 0 L-10 14',null,'#19876c',9);
    });
  }
  nodes.forEach(({x,y,kind},i)=>group(c,x,y,1,0,()=>{
    const current=!move && i===position, target=targets.includes(i);
    oval(c,0,8,81,79,'#52784050');
    if (current || target) {
      oval(c,0,0,86,86,current?'#ff5966':'#1bae89',milk,6);
    }
    oval(c,0,0,73,73,'#cc884c','#87532e',4);
    oval(c,0,-4,70,66,'#efb971');
    oval(c,0,-7,64,60,'#f7ca87');
    for(let j=0;j<9;j++) {
      const a=j*tau/9;
      oval(c,59*Math.cos(a),56*Math.sin(a)-3,4,2.8,j%2?'#cb884e':'#ffe7ab');
    }
    if(current) {
      star(c,-65,-45,14,'#fff9ae');
      star(c,64,44,12,'#fff9ae');
    } else if(move && (i===position || i===move.to)) {
      const alpha=i===position?move.progress:1-move.progress;
      c.globalAlpha=Math.max(0,2*alpha-1);
      if(kind!=='empty') drawMapEnemy(c,kind);
    } else if(kind!=='empty') drawMapEnemy(c,kind);
    else {
      path(c,'M-18 0 L-4 14 L21 -13',null,'#b07b45',10);
      path(c,'M-18 -2 L-4 12 L21 -15',null,'#fff5cd',8);
    }
  }));
  const dest=move?nodes[move.to]:here;
  const t=move?move.progress:0;
  const ease=t*t*(3-2*t);
  const x=here.x+(dest.x-here.x)*ease;
  const y=here.y+(dest.y-here.y)*ease;
  const hop=16*Math.sin(2*Math.PI*t)**2;
  group(c,x-9,y+9-hop,.87,0,()=>drawChef(c,null,Infinity,CONFIG,0,'strawberry'));
}
