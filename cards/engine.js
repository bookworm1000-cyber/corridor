// ルールとCPU(公開手札・強い)。RIM 標準ルール1.0
const RIM = (() => {
"use strict";
const N=32, SIZE=N*N, D=[-N,1,N,-1], B=[1,2,4,8], REV=[4,8,1,2],
 names=['移動','壁','ドロー','拡張','封鎖','疾走','壁抜け','解体','回転','パス','突風','折り返し'],
 dirs=['上','右','下','左'], X=q=>q%N,Y=q=>q>>5, P=(x,y)=>x+N*y;
function rng(seed){return ()=>{seed=(seed+0x6D2B79F5)|0; let t=seed;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
function game(seed,rule,swap=false){
 const r=rng(seed),deck=[];
 rule.counts.forEach((n,i)=>{for(let j=0;j<n;j++)deck.push(i+3)});
 for(let i=deck.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
 const hands=[[],[]];for(let i=0;i<4;i++)hands[(i%2)^Number(swap)].push(deck.pop());
 return {l:10,r:18,t:10,b:18,pos:[P(14,18),P(14,10)],side:0,ply:0,rule,hands,deck,
 didDraw:[false,false],walls:[],stock:[10,10],ban:[],g:new Uint8Array(SIZE),win:-1};
}
function inside(s,q){return X(q)>=s.l&&X(q)<=s.r&&Y(q)>=s.t&&Y(q)<=s.b}
function open(s,q,d){const z=q+D[d];return !(s.g[q]&B[d])&&inside(s,z)&&!(s.g[z]&128)}
function goal(s,i,q){return Y(q)===(i?s.b:s.t)}
// Bits 0..3: physical walls. bit 7: impassable square. Boundary is independent.
function wall(s,q,v){
 const d=v?1:2, u=q+(v?N:1);
 for(const p of [q,u]){s.g[p]^=B[d];s.g[p+D[d]]^=REV[d]}
}
function fits(s,q,v,skip=-1){
 if(X(q)<s.l||Y(q)<s.t||X(q)>=s.r||Y(q)>=s.b)return false;
 for(let j=0;j<s.walls.length;j++){
  if(j===skip)continue;
  const w=s.walls[j];if(w.q===q || (v===w.v&&Math.abs(w.q-q)===(v?N:1)))return false;
 }
 return true;
}
const queue=new Int32Array(SIZE),seen=new Int32Array(SIZE),prev=new Int32Array(SIZE),dist=new Int32Array(SIZE);
let tick=0;
function distance(s,i,path=null){
 const start=s.pos[i],end=i?s.b:s.t;
 let h=0,k=1;tick++;queue[0]=start;seen[start]=tick;dist[start]=0;
 while(h<k){
  const q=queue[h++];
  if(Y(q)===end){
   if(path)for(let z=q;z!==start;z=prev[z])path.push(z);
   return dist[q];
  }
  for(let j=0;j<4;j++){
   const d=i?(j+2)%4:j,z=q+D[d];
   if(seen[z]===tick||!open(s,q,d))continue;
   seen[z]=tick;prev[z]=q;dist[z]=dist[q]+1;queue[k++]=z;
  }
 }
 return -1;
}
function expand(s,d,n){if(!d)s.t-=n;else if(d===1)s.r+=n;else if(d===2)s.b+=n;else s.l-=n}
function toggle(s,a,undo){
 if(a.k===1)wall(s,a.q,a.v);
 if(a.k===3)expand(s,a.q,undo?-1:1);
 if(a.k===4)s.g[a.q]^=128;
 if(a.k===7)wall(s,a.q,a.v);
 if(a.k===8){wall(s,a.q,0);wall(s,a.q,1)}
}
function moves(s){
 const i=s.side,p=s.pos[i],o=s.pos[1-i],out=new Set();
 for(let d=0;d<4;d++)if(open(s,p,d)){
  const z=p+D[d];
  if(z!==o)out.add(z);
  else if(open(s,z,d))out.add(z+D[d]);
  else for(const e of [(d+1)%4,(d+3)%4])if(open(s,z,e))out.add(z+D[e]);
 }
 return [...out];
}
// For the AI, new obstacles only need to be tested on one shortest opponent path
// to find every placement that increases that distance. Humans have all placements.
function cost(s,i,q){return goal(s,i,q)?s.rule.goalFee:s.rule.fee}
function legal(s,ai=false,readHand=false){
 if(s.win!==-1)return [];
 const i=s.side,j=1-i,p=s.pos[i],o=s.pos[j],out=[],path=ai?[]:null;
 const my=distance(s,i),their=distance(s,j,path);
 const enemy=readHand?s.hands[j]:[],rush=enemy.includes(5),slip=enemy.includes(6)&&s.stock[j]>0;

 function add(k,q=0,v=0){
  const a={k,q,v},m=k===0||k===5||k===6||k===11;
  if(m)s.pos[i]=q;else if(k===10)s.pos[j]=q;else toggle(s,a,false);
  const x=distance(s,i),y=m?their:distance(s,j);
  if(x>=0&&y>=0){
   a.me=my-x;a.opp=y-their;a.finish=m&&goal(s,i,q);
   if(ai){
    s.side=j;
    a.threat=y<=2&&moves(s).some(z=>goal(s,j,z));
    if(rush&&!a.threat&&Math.abs(Y(s.pos[j])-(j?s.b:s.t))===2){
       const d=j?2:0,u=s.pos[j],z=u+D[d];
       a.threat=open(s,u,d)&&open(s,z,d)&&z!==s.pos[i]&&z+D[d]!==s.pos[i]
      }
      if(slip&&(k===1||k===8||k===4)&&a.opp>0){
       const u=s.pos[j];
       for(let d=0;d<4;d++){
        const z=u+D[d];
        if(!(s.g[u]&B[d])||!inside(s,z)||(s.g[z]&128)||s.pos[i]===z||goal(s,j,z))continue;
        s.pos[j]=z;
        const left=distance(s,j);
        s.pos[j]=u;
        if(left>=0)a.escape=Math.max(a.escape||0,y-1-left)
       }
      }
      a.jump=m&&Math.abs(X(q)-X(o))+Math.abs(Y(q)-Y(o))===1&&moves(s).some(z=>Math.abs(Y(z)-Y(o))===2);
    s.side=i;
   }
   out.push(a);
  }
  if(m)s.pos[i]=p;else if(k===10)s.pos[j]=o;else toggle(s,a,true);
 }
 for(const z of moves(s))add(0,z);
 if(s.stock[i]){
  const test=(q,v)=>{if(fits(s,q,v))add(1,q,v)};
  if(ai){
   let z=o;const tried=new Set();
   for(let k=path.length-1;k>=0;k--){
    const u=path[k],v=Number(Math.abs(u-z)===1),q=Math.min(z,u);
    for(const b of [q,q-(v?N:1)])if(!tried.has(2*b+v)){tried.add(2*b+v);test(b,v)}
    z=u;
   }
  }else for(let y=s.t;y<s.b;y++)for(let x=s.l;x<s.r;x++)for(let v=0;v<2;v++)test(P(x,y),v);
 }
 if(s.deck.length && s.hands[i].length<5 &&
    !(s.rule.rest && s.didDraw[i]) && s.hands[i].length<=s.rule.limit)add(2);
 for(const k of new Set(s.hands[i])){
  if(k===3)for(let d=0;d<4;d++)add(k,d);
  if(k===4){
   if(ai){for(const z of path)if(z!==p)add(k,z)}
   else for(let y=s.t;y<=s.b;y++)for(let x=s.l;x<=s.r;x++){
    const z=P(x,y);if(z!==p&&z!==o&&!(s.g[z]&128))add(k,z);
   }
  }
  if(k===8)s.walls.forEach((w,n)=>{if(fits(s,w.q,1-w.v,n))add(k,w.q,1-w.v)});
  if(k===5)for(let d=0;d<4;d++){
   let z=p;
   for(let h=1;h<=s.rule.dash&&open(s,z,d)&&z+D[d]!==o;h++){z+=D[d];add(k,z)}
  }
  if(k===6)for(let d=0;d<4;d++){
   const z=p+D[d];
   // Recompute the goal from the current board after any expansion.
   const remain=Math.abs(Y(z)-(i?s.b:s.t));
   if(remain<s.rule.clearance || (s.rule.lateral&&Y(z)!==Y(p)) || s.stock[i]<cost(s,i,z) || (s.rule.discard&&s.hands[i].length<2))continue;
   if((s.g[p]&B[d])&&inside(s,z)&&!(s.g[z]&128)&&z!==o)add(k,z);
  }
  if(k===7)for(const w of s.walls)add(k,w.q,w.v);
  if(k===10){
   const d=j===0?2:0;
   let z=o;
   for(let h=0;h<s.rule.wind&&open(s,z,d)&&z+D[d]!==p;h++){z+=D[d];add(k,z)}
  }
  if(k===11&&(X(p)===s.l||X(p)===s.r)){
   const z=P(X(p)===s.l?s.r:s.l,Y(p));
   if(z!==o&&!(s.g[z]&128))add(k,z);
  }
 }
 if(!out.length){if(ai)return legal(s);add(9)}
 return out;
}
function spareCards(s){
 const h=s.hands[s.side].slice();
 h.splice(h.indexOf(6),1);return h;
}
function planDiscard(s,w,a){
 const extra=spareCards(s);
 const score=k=>w[k<10?3+k:19+k-10]-(extra.indexOf(k)!==extra.lastIndexOf(k)?100:0);
 a.drop=extra.reduce((x,y)=>score(y)<score(x)?y:x);
}
function play(s,a){
 const i=s.side,{k,q,v}=a;
 if(k===6){
  if(s.stock[i]<cost(s,i,q))throw Error('insufficient walls');
  if(s.rule.discard){
   if(!spareCards(s).includes(a.drop))throw Error('invalid discard');
   s.hands[i].splice(s.hands[i].indexOf(a.drop),1);
  }
 }
 if(k===0||k===5||k===6||k===11)s.pos[i]=q;
 else if(k===10)s.pos[1-i]=q;
 else toggle(s,a,false);
 if(k===1){s.stock[i]--;s.walls.push({q,v})}
 s.didDraw[i]=(k===2);
 if(k===2)for(let n=0;n<s.rule.take&&s.deck.length&&s.hands[i].length<5;n++)s.hands[i].push(s.deck.pop());
 if(k===6)s.stock[i]-=cost(s,i,q);
 if(k===4)s.ban.push(q);
 if(k===7)s.walls.splice(s.walls.findIndex(w=>w.q===q),1);
 if(k===8)s.walls.find(w=>w.q===q).v=v;
 if(k>=3&&k!==9)s.hands[i].splice(s.hands[i].indexOf(k),1);
 if(goal(s,i,s.pos[i]))s.win=i;
 s.side=1-i;
 if(++s.ply>=160&&s.win===-1)s.win=2;
}


// One candidate per action family, selected by a one-ply shortest-path heuristic.
// A linear softmax policy learns when to choose each family.
const init=[2.2,1.95,-.85, 0,-.6,.85,-.3,-.15,-.65,-.25,-.25,-.35,-1, 0,0,0,0,0,0,-.4,-.4];
function decide(s,w,r,temp=1,grad=null,style=0,tune=null){
 const visible=w.length>21&&style!==3,hand=visible?s.hands[1-s.side]:[];
 const i=s.side,all=legal(s,true,visible),best=[],scores=[],mine=distance(s,i),other=distance(s,1-i);
 for(const a of all){
  if(a.k===6&&s.rule.discard)planDiscard(s,w,a);
  if(a.finish)return a;
  const v=a.me+.94*a.opp-.76*(a.escape||0)-(a.threat?20:0)-(a.jump?.8:0)+.01*r();
  if(!best[a.k]||v>scores[a.k]){best[a.k]=a;scores[a.k]=v}
 }
 const pool=best.filter(Boolean);
 if(style===1&&best[2]&&pool.length>1)pool.splice(pool.indexOf(best[2]),1);
 if(style===2&&best[2]&&!best[2].threat)return best[2];
 if(pool.length===1)return pool[0];
 let max=-Infinity,sum=0;
 for(const a of pool){
  const f=a.f=new Float64Array(w.length);
  f[0]=Math.min(4,a.me);f[1]=Math.min(4,a.opp);f[2]=+!!a.jump;
  f[a.k<10?3+a.k:19+a.k-10]=1;
  if(a.k===2){f[13]=s.hands[i].length;f[14]=Math.min(mine,other)/8;f[15]=+(mine>other)}
  if(a.k===1)f[16]=s.stock[i]/10;
  if(a.k>=3)f[17]=+(mine<4);
  if(a.k===0)f[18]=+(mine<=3);
  if(visible){
   const wall=a.k===1,block=a.opp>0,run=a.me>0,near=other<=4;
   const draw=a.k===2,phase=hand.includes(6)&&s.stock[1-i]>0,dash=hand.includes(5),rot=hand.includes(8),cut=hand.includes(7);
   f[21]=Math.min(4,a.escape||0);
   f[22]=+(wall&&phase);f[23]=+(wall&&rot);f[24]=+(wall&&cut);
   f[25]=+(block&&near&&dash);f[26]=+(draw&&dash);f[27]=+(run&&near&&dash);
   f[28]=+(run&&hand.includes(10));f[29]=+(run&&hand.includes(4));
   f[30]=+(a.k===4&&(phase||rot||cut));f[31]=+(a.k===3&&dash);
   f[32]=+(wall&&hand.includes(3));f[33]=+(draw&&hand.includes(4));
   f[34]=+(run&&hand.includes(3));f[35]=+(a.k===5&&hand.includes(10));
   f[36]=+(block&&hand.length===0);f[37]=draw?hand.length/5:0;
  }
  let v=a.threat?-30:0;
  for(let j=0;j<w.length;j++)v+=w[j]*f[j];
  if(tune){
   const [wallBias,drawCost,tempo,deny,ban,finish]=tune;
   const danger=other<=4;
   if(a.k===1 && a.opp>0 && a.me+a.opp>0)v+=wallBias+(danger?deny:0);
   if(a.k===2)v-=drawCost*Math.max(0,s.hands[i].length-1)+(danger?tempo:0);
   if(a.k===4||a.k===8||a.k===3)v+=ban*(a.opp>0);
   if(a.k===5&&a.me>=2&&mine<=4)v+=finish;
  }
  a.logit=v/temp;max=Math.max(max,a.logit);
 }
 for(const a of pool){a.prob=Math.exp(a.logit-max);sum+=a.prob}
 let t=r()*sum,choice=pool[pool.length-1];
 for(const a of pool)if((t-=a.prob)<=0){choice=a;break}
 if(grad)for(const a of pool){
  const d=((a===choice?1:0)-a.prob/sum)/temp;
  for(let j=0;j<w.length;j++)grad[j]+=d*a.f[j];
 }
 return choice;
}


const expert={"weights": [[1.6205313517583562, 1.56086987990286, -1.3277295707840266, 2.192466673048312, -0.5360898120052359, 2.312577607249602, -2.6609227546251586, -0.4582905022587256, -2.6140698263793194, -0.7285679985228192, -0.6796839977346131, -2.381616963979563, -1, 1.5884014629102348, 1.1660613595528313, 0.7669579980191972, 1.619354763294575, -1.694092204459888, 0.5313214165076674, 0.2864562750060773, -0.4]], "temp": 0.48, "label": "mean", "old": [[2.214429234997193, 1.4502070608645006, -0.7465380939598707, -0.1218403644428942, -0.8239919184275389, 1.5024183743727406, -0.6248927997330402, -0.39384976723720944, -0.573127034817128, -0.34699652298202865, -0.2849716100800373, -0.42643356509388197, -1, 0.8048807176527905, 0.5310725998409251, 0.575013012269267, -0.18521647265804445, -0.16316485389398525, 0.21070656897610263, -0.5266073063946557, -0.4], [2.103112374910686, 1.5656014007560155, -0.9340092393936804, 0.24759577356878734, -0.9736984480493495, 1.4542155970979547, -0.7300317664792629, -0.281815118399882, -0.7932249768778552, -0.3221429556775961, -0.3683315441718553, -0.626722901069869, -1, 0.44450195384241553, 0.5806984544481362, 0.38316666363365565, -0.2627314595256982, -0.27678889339910306, 0.07930299155539453, -0.4532401814712612, -0.4], [2.239804725050523, 1.3519272157575848, -0.8049114226600957, 0.37112069001024045, -1.0208956424107787, 1.4243450388138066, -0.6841368881176604, -0.2388999106190779, -1.0276193475800255, -0.21937213605083442, -0.2726794773014777, -0.7385326777933707, -1, 0.4685086871665272, 0.49789729128080645, 0.4512628857736658, -0.2626749285058021, -0.42830744883543803, 0.26120771483770083, -0.44750149597676636, -0.4]], "rule": {"counts": [3, 3, 3, 2, 1, 3, 0, 1, 0], "rest": true, "limit": 4, "take": 1, "dash": 2, "wind": 2, "clearance": 1, "lateral": false, "fee": 1, "goalFee": 1, "discard": false}};
function pickCPU(s,r,tune,idx=0){
 if(tune==='old')return decide(s,expert.old[idx],r,.77);
 return decide(s,expert.weights[0],r,tune?tune[6]:expert.temp,null,0,tune);
}

const publicWeights=[1.7195910183502447, 1.4518301650651197, -1.3261586135892125, 2.3161340603166765, -0.631178735611418, 2.326586343286093, -2.6064609814498754, -0.5457562894113509, -2.545177103584441, -0.8205173000133216, -0.6693104999679106, -2.4179443170704857, -1, 1.6044331951164144, 1.1812925921476576, 0.7741224814694702, 1.5676694304375425, -1.6925069692447268, 0.6323928427676552, 0.30856520317179054, -0.4, -0.6309104746751413, -0.48902295661448336, -0.9093253139164852, -0.5421993322507153, -0.11002440199770001, -0.0037087161978942, 0.24146185924340902, 0.2246634407490674, 0.6137986040599583, -0.6276048956205551, 0.3505466442706543, -0.44018917213935543, 0.09978712445220539, 0.7023360136488503, 0.050673325691104575, -0.024863561247210054, 0.1435460152672329];
const TUNE=[0,0,0,.90,0,0,.48];
return {X,Y,P,rng,game,legal,play,goal,distance,rule:expert.rule,cpu:(s,r)=>decide(s,publicWeights,r,TUNE[6],null,0,TUNE)};
})();
