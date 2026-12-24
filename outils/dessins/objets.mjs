// Murets, plantes, bêtes, objets, énigmes, pièges et ciels : `node outils/dessins/objets.mjs` refait la planche et ses repères.
// Essai : `node outils/dessins/objets.mjs <débuts de noms, séparés par des virgules> <dossier>`.
import fs from 'node:fs';import {Model,render,Img,M,INK,S2,hex,lerp,add,noise,BAYER,hash} from './px.mjs';
import {human} from './modeles.mjs';import {flame} from './creatures.mjs';
const {sqrt,sin,cos,PI,max,min,abs,floor,hypot,atan2,round}=Math,TAU=PI*2,out=[],only=process.argv[2]?.split(',');
const FACE={yaw:-45},wanted=key=>!only||only.some(k=>key.startsWith(k));
/** `x`, `y` : le point d'appui, en part de la largeur et de la hauteur de l'image du jeu. */
const put=(key,y,im,ox,oy,o={})=>out.push({key,x:o.x??.5,y,im,ox,oy,soft:o.soft});
const pic=(key,y,w,h,oy,f,o={})=>{if(!wanted(key))return;const m=new Model(),ox=(o.ox??w/2)+16;f(m);oy+=16;const im=render(m,w+32,h+32,ox,oy,o);o.after?.(im,ox,oy);put(key,y,im,ox,oy,o)};
const draw=(key,y,w,h,f,o={})=>{if(!wanted(key))return;const im=new Img(w,h);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const c=f(i,j,i+.5-w/2,j+.5-h/2);if(c)im.set(i,j,c[0],c[1]??255)}put(key,y,im,o.ox??w/2,round(h*y),{soft:true,...o})};
const ascii=(key,y,s,pal)=>{if(!wanted(key))return;const L=s.trim().split('\n').map(r=>r.trim()),im=new Img(L[0].length,L.length);L.forEach((r,j)=>[...r].forEach((c,i)=>{if(c!=='.')im.set(i,j,c==='k'?INK:hex(pal[c]))}));put(key,y,im,im.w/2,round(im.h*y),{soft:true})};
/** Tramage : 0 à 1 autour du pixel. */
const grain=(i,j)=>BAYER[(j&3)*4+(i&3)];
const beam=(m,a,b,r=1.6,mat='wood')=>{m.group();m.cone(a,b,r,r,mat,{tex:mat==='wood'?'wood':undefined})};
const path=(m,pts,r0,r1,mat,o)=>{for(let i=1;i<pts.length;i++){const u=(i-1)/(pts.length-1),v=i/(pts.length-1);m.cone(pts[i-1],pts[i],r0+(r1-r0)*u,r0+(r1-r0)*v,mat,o)}};
const claw=(m,a,b,r=1.2,mat='bone')=>m.cone(a,b,r,.25,mat);
const turf=(m,r,mat='moss',n=9)=>{m.group(2);for(let i=0;i<n;i++){const a=i/n*TAU;m.oval([cos(a)*r,sin(a)*r,-.3],[r*.4,r*.4,1.8],mat,{tex:'rough'})}};
const skull=(m,c,k=1,eye='pit')=>{const[x,y,z]=c;m.group(1);m.oval([x,y,z],[3.4*k,3*k,3*k],'bone');m.cone([x,y+k,z-k],[x,y+4*k,z-5*k],2.4*k,1.5*k,'bone');for(const s of[-1,1]){m.group();m.ball([x+s*1.7*k,y+2.4*k,z+.3*k],1.1*k,eye);m.group(.5);m.cone([x+s*2.6*k,y,z+2*k],[x+s*6.6*k,y-1,z+4*k],1.3*k,1*k,'bone');claw(m,[x+s*6.6*k,y-1,z+4*k],[x+s*6*k,y,z+9*k],k)}};
Object.assign(M,{b0:M.gold.map((c,i)=>i>1?lerp(c,hex('#ffe27a'),.55):c),b1:M.blue.map((c,i)=>i>1?lerp(c,hex('#86b9f5'),.6):c),b2:M.egg.map((c,i)=>i>1?lerp(c,hex('#f5a6d6'),.7):c),b3:M.green.map((c,i)=>i>1?lerp(c,hex('#93dc90'),.6):c),foam:['#4f8fc0','#8cc8e8','#c8f0ff','#f0fcff','#ffffff'].map(hex)});

// ---- Murets : pierre basse et plate, mille fois plus basse qu'une haie. Un tour de briques tombe juste sur la case.
const HALF=21.92,WALLS={potager:['stone','moss'],neiges:['bstone','white'],plage:['sand','coral']};
for(const[region,[mat,top]]of Object.entries(WALLS))for(const axis of['x','y'])for(const part of['a','b','c']){const key=`muret_${region}_${axis}${part}`;if(!wanted(key))continue;
 const m=new Model(),lo=part==='a'?-18.4:-34,hi=part==='c'?18.4:34,mid=(lo+hi)/2,half=(hi-lo)/2,p=(u,v,z)=>axis==='x'?[u,v,z]:[v,u,z],q=(u,v,z)=>axis==='x'?[u,v,z]:[v,u,z];
 m.group();m.box(p(mid,0,5),q(half,8.6,5),mat,{tex:'brick',bw:10.96});m.group();m.box(p(mid,0,11.4),q(half+.6,10,1.7),mat,{tex:'rough'});
 // Mousse, neige ou coraux, au même endroit sur chaque case.
 const keep=x=>x>lo+3&&x<hi-3;m.group(2);for(const c of[-1,0,1])for(const[u,v,r]of region==='neiges'?[[-15,-3,7],[-4,4,8],[7,-3,8],[17,3,7]]:[[-13,-6,4.6],[6,6,4]])if(keep(u+c*HALF*2))m.oval(p(u+c*HALF*2,v,12.6),q(r,min(r,6),region==='neiges'?2:1.4),top,{tex:'rough'});
 if(region==='neiges'){m.group(.5);for(const c of[-1,0,1])for(const[u,l]of[[-17,5],[-9,3],[-3,6],[5,4],[12,6],[19,3]])if(keep(u+c*HALF*2))m.cone(p(u+c*HALF*2,10,11),p(u+c*HALF*2,10,11-l),1.2,.3,'ice')}
 else{m.group(.6);for(const c of[-1,0,1])for(const[u,l]of[[-12,5],[-9.5,8],[7,6]])if(keep(u+c*HALF*2))m.cone(p(u+c*HALF*2,10,12),p(u+c*HALF*2,10.4,12-l),1.1,.4,region==='plage'?'coral':'moss')}
 // Bout du muret : une borne et ses deux griffes.
 for(const[on,e]of[[part==='a',-1],[part==='c',1]])if(on){m.group();m.box(p(e*15.6,0,8),q(5,11,8),mat,{tex:'brick',bw:10.96});m.group();m.box(p(e*15.6,0,16.4),q(6,12,1.4),mat,{tex:'rough'});for(const s of[-1,1]){m.group(.5);m.cone(p(e*15.6,s*7,17),p(e*15.6,s*10,21),1.7,1.2,'bone');claw(m,p(e*15.6,s*10,21),p(e*15.6,s*7.6,26),1.2)}}
 const W=76,H=62,ox=38,oy=40,im=render(m,W,H,ox,oy),far=220,F=[-.866*S2,-.866*S2,-.5],R=[S2,-S2],U=[-.5*S2,-.5*S2];
 // Coupé au ras de la case : le voisin reprend le dessin, sans trait entre deux pierres.
 const at=(x,y)=>{if(x<0||y<0||x>=W||y>=H)return null;const t=im.dep[y*W+x];if(t>1e8)return null;const X=x+.5-ox,Y=y+.5-oy,k=axis==='x'?0:1;return R[k]*X-U[k]*Y-F[k]*far+F[k]*t},cut=new Img(W,H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c=im.get(x,y);if(!c)continue;const u=at(x,y)??at(x,y+1)??at(x,y-1)??at(x-1,y)??at(x+1,y);if(u>=-HALF-.8&&u<=HALF+.8)cut.set(x,y,c)}
 put(key,.64,cut,ox,oy)}

// ---- Plantes. Le vent les couche : tout part du pied.
const blade=(m,x,y,dx,h,mat,r=1.3)=>{m.cone([x,y,0],[x+dx*.35,y,h*.55],r,r*.9,mat);m.cone([x+dx*.35,y,h*.55],[x+dx,y,h],r*.9,.3,mat)};
const tuft=(m,list,mats,r)=>list.forEach(([x,dx,h],i)=>{m.group();blade(m,x,(i%3)-1,dx,h,mats[i%mats.length],r)});
const bloom=(m,c,r,petal,heart,n=7)=>{m.group(.4);for(let i=0;i<n;i++){const a=i/n*TAU;m.oval([c[0]+cos(a)*r,c[1],c[2]+sin(a)*r],[r*.55,1,r*.55],petal)}m.group();m.oval([c[0],c[1]+1.2,c[2]],[r*.6,1,r*.6],heart)};
const stem=(m,x,dx,h,mat='green')=>{m.group();m.cone([x,0,0],[x+dx,0,h],.8,.6,mat)};
pic('pl_herbe',.95,40,40,36,m=>tuft(m,[[-3,-13,20],[-1.5,-7,29],[0,0,34],[1.5,7,27],[3,13,19],[1,3,20],[-2,-4,17]],['green','moss','green'],1.7),FACE);
pic('pl_touffe',.95,28,22,19,m=>tuft(m,[[-2,-9,10],[-.6,-3,16],[.8,3,14],[2,8,9]],['moss','green'],1.4),FACE);
pic('pl_tournesol',.95,40,62,58,m=>{stem(m,0,-1,36);for(const s of[-1,1]){m.group();m.cone([-.4,0,13+s*2],[s*7,1,18+s*2],.8,2.4,'green');m.cone([s*7,1,18+s*2],[s*12,1,15+s*2],2.4,.3,'green')}m.group(.5);for(let i=0;i<11;i++){const a=i/11*TAU;m.cone([-1+cos(a)*5,1,47+sin(a)*5],[-1+cos(a)*12,1,47+sin(a)*12],2.4,.5,'gold')}m.group();m.oval([-1,2.2,47],[6.4,1.6,6.4],'brown',{tex:'rough'});m.group();m.oval([-1,4,47],[4,1,2.4],'eGold',{lit:-1});m.group();m.oval([-1,5.4,47],[.9,.6,2.2],'pit')},FACE);
pic('pl_fanes',.95,36,38,33,m=>{m.group(1);m.oval([0,0,2],[6.4,5,4.4],'thorn',{tex:'rough'});for(const[dx,h]of[[-11,17],[-6,24],[0,28],[6,24],[11,17]]){m.group(.8);m.cone([dx*.15,0,5],[dx,0,h],1,.8,'thorn');m.oval([dx,1,h],[3.6,2,4.6],'green',{tex:'rough'});m.oval([dx*.7,1.4,h*.7],[2.6,2,3],'green',{tex:'rough'})}},FACE);
pic('pl_marguerites',.95,34,30,27,m=>{stem(m,-1,-7,12);stem(m,0,1,18);stem(m,1,8,10);tuft(m,[[-1,-9,6],[1,9,5]],['moss'],1.3);bloom(m,[-8,1,14],3.4,'white','gold');bloom(m,[1,1,21],3.8,'white','gold');bloom(m,[9,1,12],3,'egg','gold')},FACE);
pic('pl_sapin',.95,44,62,57,m=>{beam(m,[0,0,0],[0,0,12],2.6);for(const[z,r,h]of[[9,16,17],[20,12.5,16],[31,9,16]]){m.group(1);for(let i=0;i<9;i++){const a=i/9*TAU+z;m.cone([0,0,z+h],[cos(a)*r,sin(a)*r,z-2+hash(i,z)*3],2,2.4,'green',{tex:'fur'})}m.group(1);for(let i=0;i<5;i++){const a=i/5*TAU+z*.7;m.cone([0,0,z+h+1],[cos(a)*r*.66,sin(a)*r*.66,z+h*.36],1.6,1.8,'white')}}claw(m,[0,0,45],[0,0,54],2,'white')});
pic('pl_roseaux',.95,38,46,42,m=>{[[-3,-9,24],[-1,-3,33],[1,3,36],[2,9,27]].forEach(([x,dx,h])=>{stem(m,x,dx,h,'brown');m.group();m.cone([x+dx*.86,0,h*.86],[x+dx*1.05,0,h*1.08],1.9,1.7,'leather',{tex:'fur'});m.group();m.oval([x+dx*1.06,0,h*1.12],[2,1.6,1.5],'white')});tuft(m,[[-2,-11,13],[2,11,12]],['bstone'],1.3)},FACE);
pic('pl_houx',.95,46,38,32,m=>{m.group(2);for(const[x,y,z,r]of[[-9,0,6,7],[9,0,6,7],[0,2,8,8.6],[-4,-3,13,6],[5,-3,12,6]])m.oval([x,y,z],[r,r*.8,r*.8],'green',{tex:'rough'});m.group(.4);for(let i=0;i<9;i++){const a=PI*(i+.5)/9;claw(m,[cos(a)*12,2,8+sin(a)*8],[cos(a)*18,3,8+sin(a)*13],1.5,'green')}m.group(1.6);m.oval([-3,-2,18],[8,5,2.6],'white',{tex:'rough'});m.oval([7,-1,15],[5,4,2],'white');for(const[x,z]of[[-9,6],[-5,3.6],[1,8],[5,4],[10,8],[-2,12]]){m.group();m.ball([x,8,z],1.5,'red')}},FACE);
pic('pl_perce_neige',.95,28,26,23,m=>{for(const[x,dx,h]of[[-2,-7,12],[0,0,17],[2,7,11]]){stem(m,x,dx,h);m.group(.4);m.cone([x+dx,0,h],[x+dx+(dx||1)*.35,1,h-1],.7,.7,'green');for(const s of[-1,1])m.cone([x+dx*1.3,1,h-1],[x+dx*1.3+s*1.8,1,h-6],1.5,.9,'white')}m.group(1);m.oval([0,0,0],[8,4,2],'white',{tex:'rough'})},FACE);
pic('pl_brindilles',.95,28,26,23,m=>{m.group();for(const[a,b,r]of[[[0,0,0],[-1,0,8],1.2],[[-1,0,8],[-8,0,15],.9],[[-1,0,8],[4,0,14],.9],[[4,0,14],[10,0,17],.6],[[4,0,14],[3,0,20],.6],[[-5,0,12],[-6,0,19],.6]])m.cone(a,b,r,r*.7,'brown');for(const[x,z]of[[-8,15],[10,17],[3,20],[-6,19]]){m.group();m.ball([x,1,z],1.4,'thorn')}},FACE);
pic('pl_oyat',.95,44,44,40,m=>tuft(m,[[-3,-16,22],[-2,-10,31],[-.6,-3,38],[.6,4,36],[2,11,28],[3,16,20],[0,1,24],[-1,-6,20]],['sand','moss','sand'],1.6),FACE);
pic('pl_oyat_petit',.95,28,24,21,m=>tuft(m,[[-2,-10,11],[-.6,-4,17],[.8,3,16],[2,10,10]],['sand','moss'],1.3),FACE);
pic('pl_palme',.95,64,56,50,m=>{m.group(.5);path(m,[[0,0,0],[1,0,9],[0,0,18],[-2,0,26]],3.4,2.4,'wood',{tex:'rough'});for(const[x,y,z]of[[-27,0,17],[25,0,17],[-23,2,30],[20,2,31],[-7,8,15],[9,8,14],[-2,-4,38]]){m.group(.7);const a=[-2,0,27],b=[(x-2)*.55-1,y*.6,max(z,28)+7],c=[x,y,z];m.cone(a,b,1.3,3.2,'green',{tex:'fur'});m.cone(b,c,3.2,.4,'green',{tex:'fur'})}for(const s of[-1,1]){m.group();m.ball([-2+s*3,4,25],2.6,'brown')}},FACE);
pic('pl_fanion',.95,34,46,43,m=>{beam(m,[-8,0,0],[-8,0,38],1.2,'bone');m.group();m.tri([-7,.6,37],[-7,.6,24],[11,.6,31],.7,'teal',{tex:'cloth'});m.group();m.ball([-8,0,39],1.8,'gold')},FACE);
pic('pl_hibiscus',.95,36,30,26,m=>{m.group(1.6);for(const[x,z,r]of[[-8,5,5.4],[8,5,5.4],[0,6,6.4]])m.oval([x,0,z],[r,r*.8,r*.8],'green',{tex:'rough'});bloom(m,[-7,6,12],4,'egg','gold',5);bloom(m,[7,6,11],3.8,'thorn','gold',5);bloom(m,[0,7,16],4,'egg','gold',5)},FACE);
ascii('brin_potager',.5,`.....kkk.
..kkkgglk
.kglllgk.
.kkggkk..
...kk....`,{g:'#2b5636',l:'#90b768'});
ascii('brin_neiges',.5,`..k.k..
.kwkwk.
kwwwwwk
.kwiwk.
kwwwwwk
.kwkwk.
..k.k..`,{w:'#e0fbff',i:'#7fcbe2'});
ascii('brin_plage',.5,`...kkkkkk.
kkksslllsk
.ksllskkk.
..kkkk....`,{s:'#a98872',l:'#d6bd98'});
ascii('pollen',.5,`.aa.
abba
abba
.aa.`,{a:'#d9ae55',b:'#fff8c8'});
ascii('pas',.5,`.ddd..
ddddd.
.ddddd`,{d:'#ffffff'});

// ---- Bêtes du décor
const bird=(key,skin,belly,fly)=>pic(key,.95,fly?34:26,28,24,m=>{const z=fly?9:7;if(!fly)for(const s of[-1,1]){m.group();m.cone([s*1.6,0,5],[s*1.6,1,0],.6,.5,'gold')}m.group(1);m.oval([0,0,z],[6,4,4.6],skin,{tex:'fur'});m.oval([1.4,2.2,z-1.4],[3.6,2.4,3],belly);m.cone([-4,0,z],[-10,0,z+(fly?0:2)],2,1.2,skin);m.group(1);m.ball([5,1,z+4.4],3.4,skin);m.group();m.cone([7.4,1.6,z+4],[11,2,z+3.4],1.2,.3,'gold');m.group();m.ball([6.4,3.8,z+5.2],.9,'eWhite');
 for(const s of fly?[-1,1]:[0]){m.group();if(fly){const t=s<0?6:-9;m.tri([2,s*3,z+2],[-4,s*3,z+2],[t,s*4,z+15],.7,skin,{dim:s<0?1:0});m.tri([-4,s*3,z+2],[t,s*4,z+15],[t-7,s*4,z+7],.7,skin,{dim:s<0?1:0});m.cone([2,s*3,z+2],[t,s*4,z+15],.8,.4,'bone')}else m.oval([-1.4,3.6,z+.6],[4,1.2,2.6],skin,{dim:1})}m.group(.4);claw(m,[4,0,z+7],[1,0,z+10.4],1,'bone')},FACE);
for(const[r,a,b]of[['potager','leather','sand'],['neiges','bstone','white'],['plage','teal','bone']]){bird(`oiseau_${r}`,a,b);bird(`oiseau_${r}_vol`,a,b,true)}
pic('bete_potager',.95,28,24,20,m=>{m.group(1.6);m.oval([-1,0,5],[7,6,4.6],'green',{tex:'rough'});m.oval([4,1,7],[4.6,4.6,3.6],'green');m.oval([5,2.4,4.6],[3.6,3.6,2],'moss');for(const s of[-1,1]){m.group();m.ball([4.6+s*2.6,1.4,10.4],1.9,'eGold',{lit:-1});m.group();m.box([4.6+s*2.6,3.2,10.4],[.4,.5,1.3],'pit');m.group(.6);m.oval([-1+s*5,3,2],[3,2,1.8],'green')}},FACE);
pic('bete_neiges',.95,30,32,28,m=>{m.group(1.4);m.oval([-2,0,6],[7,5,5.6],'white',{tex:'fur'});m.ball([-8.6,0,6],2.4,'white');m.oval([4,1,11],[4,3.6,3.8],'white');for(const s of[-1,1]){m.group(.6);m.cone([3+s*1.6,0,14],[1.4+s*3,0,22],1.5,.9,'white');m.group();m.cone([5+s*1.6,1,14],[8+s*2.6,1,18],.8,.25,'bone')}m.group();m.ball([6.4,4,12],1,'eBlue');m.group();m.ball([7.8,3,10.4],.7,'egg')},FACE);
pic('bete_plage',.95,38,20,15,m=>{m.group(1);path(m,[[-15,-3,2],[-9,2,2],[-3,0,3],[4,0,3]],.6,2.6,'teal',{tex:'scale'});m.cone([4,0,3],[10,1,4.4],2.6,2.2,'teal',{tex:'scale'});m.cone([10,1,4.4],[14,1.4,3.6],2,1,'teal');for(const[x,s]of[[-2,-1],[-2,1],[6,-1],[6,1]])m.cone([x,s*2,2.4],[x+2,s*6,.6],1,.7,'teal');m.group();m.ball([11,3,5.6],.8,'eGold');m.group(.4);for(const x of[-3,1,5])claw(m,[x,0,5],[x-2,0,8],1,'gold')},FACE);
ascii('poisson_saut',.5,`....kkkkk......
k..kbbbbbkk....
bkkbbllbbbbkk..
kbbblllllbbwbk.
kbbkbllwwwwbbk.
bk.kkbwwwbbkk..
k....kkkkkk....`,{b:'#2f4486',l:'#4d77b8',w:'#c8dbe8'});

// ---- Embuscades, pièges et cachettes
const EARTH={potager:'mole',neiges:'white',plage:'sand'};
pic('motte',.92,76,48,38,m=>{m.group(3);m.oval([0,0,-1],[27,20,13],'mole',{tex:'rough'});for(const[x,y,r]of[[-19,6,7],[18,8,8],[2,14,8],[-6,-10,9]])m.oval([x,y,1],[r,r*.9,r*.8],'brown',{tex:'rough'});for(const[x,y,z]of[[-9,3,12],[0,5,13],[9,3,12]]){m.group(.4);m.cone([x,y,z-3],[x-2,y,z+4],2.6,1.4,'bone');claw(m,[x-2,y,z+4],[x+1,y,z+10],1.4)}},FACE);
for(const[r,mat]of Object.entries(EARTH))for(const eyes of[1,0])pic(`cachette_${r}${eyes?'':'_vide'}`,.92,46,32,25,m=>{m.group(2.4);m.oval([0,0,0],[16,11,11],mat,{tex:'rough'});for(const[x,y,k]of[[-13,3,5],[13,3,5],[3,8,6]])m.oval([x,y,0],[k,k,k*.9],mat,{tex:'rough'});if(r==='potager'){m.group(.8);for(const s of[-1,1])m.oval([s*6,2,9],[4,3,1.6],'moss',{tex:'rough'})}else if(r==='plage'){m.group();m.cone([-6,6,8],[-8,8,10],2,.6,'coral')}
 if(eyes)for(const s of[-1,1]){m.group();m.oval([s*4.6,9.4,6],[3,1,2.4],'pit');m.group();m.ball([s*4.4,10.4,6],1.5,'eGold');}else{m.group(.4);claw(m,[5,2,9],[8,2,15],1.2)}},FACE);
pic('barrage_potager',.8,70,74,58,m=>{m.group(.8);for(const[a,b,c,d]of[[[-26,-4,0],[-17,0,28],[2,2,34],[14,0,14]],[[25,-2,0],[20,3,24],[0,4,22],[-14,4,6]],[[-8,6,0],[-14,6,18],[8,6,30],[25,2,38]],[[8,6,0],[4,8,14],[-14,4,30],[-24,0,40]]]){const pts=[];for(let i=0;i<=8;i++){const u=i/8,v=1-u;pts.push(a.map((_,k)=>v*v*v*a[k]+3*v*v*u*b[k]+3*v*u*u*c[k]+u*u*u*d[k]))}path(m,pts,3,1.7,'green',{tex:'scale'});for(let i=1;i<8;i+=1){const p=pts[i],s=i%2?1:-1;claw(m,p,add(p,[s*5,2,4]),1.4)}}for(const[x,y,z]of[[26,3,40],[-25,1,42]])bloom(m,[x,y,z],3.6,'thorn','eViolet',6)},FACE);
pic('barrage_neiges',.8,70,78,62,m=>{for(const[x,y,h,r,l]of[[-20,-3,30,6,-5],[-9,2,44,7,-2],[3,0,58,8,2],[14,3,40,6.6,4],[23,-2,26,5,6],[-14,8,18,4.6,-4],[8,9,22,5,3]]){m.group();m.cone([x,y,0],[x+l,y,h],r,.5,'ice',{tex:'scale'})}m.group(2);for(const x of[-20,-7,7,20])m.oval([x,5,0],[9,6,4],'white',{tex:'rough'})},FACE);
pic('barrage_plage',.8,74,72,57,m=>{for(const[x,h,l]of[[-22,30,-4],[-7,42,-3],[8,44,3],[22,31,5]]){m.group(1);m.cone([x,0,0],[x+l,0,h*.6],4.4,3.4,'coral',{tex:'rough'});m.cone([x+l,0,h*.6],[x+l*1.6,0,h],3.2,.6,'coral');for(const s of[-1,1]){m.cone([x+l*.6,0,h*.35],[x+s*9,1,h*.55],2.4,1.8,'coral');m.cone([x+s*9,1,h*.55],[x+s*11,1,h*.86],1.8,.5,'coral')}}skull(m,[0,9,11],1.5,'eBlue');m.group(2);for(const x of[-18,0,18])m.oval([x,6,0],[10,7,3.4],'sand',{tex:'rough'})},FACE);
// Le piège à claque pivote autour de son pied.
pic('claque_potager',.94,38,72,67,m=>{beam(m,[0,0,8],[0,0,62],1.6);m.group();m.box([0,0,8],[13,1.6,2.2],'dsteel');m.group();m.ball([0,0,63],2.6,'bone');for(let i=-3;i<=3;i++){m.group(.3);m.cone([i*4,1,6],[i*4,3,-1],1.3,.4,'bone')}m.group();m.box([0,1.8,14],[2.4,.8,2.4],'gold')},{...FACE,under:true});
pic('claque_neiges',.94,28,72,67,m=>{m.group(1);m.box([0,0,30],[5,1.4,29],'red',{rd:1.2});m.cone([0,0,58],[0,-2,66],4.6,1.6,'red');for(const[z,h,c]of[[46,2,'bone'],[38,2,'bone'],[24,4,'dsteel']]){m.group();m.box([0,1.4,z],[5.2,.8,h],c)}m.group();m.box([0,2.6,24],[3,1,2],'gold');m.group(.3);for(const s of[-1,1])claw(m,[s*4,1,57],[s*8,1,64],1.6)},{...FACE,under:true});
pic('claque_plage',.94,34,74,69,m=>{m.group(1);m.oval([0,0,32],[10.6,1.8,33],'blue',{tex:'scale'});m.group();m.box([0,1.6,32],[10,.6,4.4],'sand');m.group();m.box([0,2,32],[.7,.5,30],'bone');m.group();m.tri([-6,2,46],[6,2,46],[0,2,56],.6,'bone');m.group(.3);claw(m,[0,1,62],[0,1,70],2)},{...FACE,under:true});
for(const[r,mat]of[['potager','stone'],['neiges','ice'],['plage','sand']])pic(`jets_${r}`,.5,50,30,15,m=>{m.group(1);for(let i=0;i<9;i++){const a=i/9*TAU;m.oval([cos(a)*17,sin(a)*17,.6],[6,6,2.6],mat,{tex:'rough',ax:[[cos(a),sin(a),0],[-sin(a),cos(a),0],[0,0,1]]})}m.group();m.cyl([0,0,-1],[0,0,.6],14,'pit');m.group();m.cyl([0,0,.4],[0,0,1],8,'ice');for(let i=0;i<5;i++){const a=i/5*TAU+.3;m.group(.3);m.cone([cos(a)*17,sin(a)*17,2],[cos(a)*12,sin(a)*12,6],1.5,.3,'bone')}},{});
/** Boule peinte : `f` donne la matière et un écart de ton selon le point de la surface. */
const globe=(key,r,f,o={})=>{const s=2*r+4;if(!wanted(key))return;const im=new Img(s,s);for(let j=0;j<s;j++)for(let i=0;i<s;i++){const x=(i+.5-s/2)/r,y=(j+.5-s/2)/r,d=x*x+y*y;if(d>1){if(d<(1+1.5/r)**2)im.set(i,j,INK);continue}const z=sqrt(1-d),[mat,dv=0]=f(x,y,z),v=(-.42*x-.6*y+.68*z)*.5+.42+dv+(d>.86?-.14:0)+grain(i,j)*(o.grain??.1),k=floor(v*4.7);im.set(i,j,M[mat][max(0,min(4,k))])}o.after?.(im,s);put(key,.5,im,s/2,s/2,{soft:o.soft})};
/** Méridiens d'une courge : l'axe penche vers nous. */
const melon=(x,y,z,t=.75)=>{const Y=y*cos(t)-z*sin(t),Z=y*sin(t)+z*cos(t);return[atan2(x,Z),Y]};
globe('rouleau_potager',30,(x,y,z)=>{const[a,h]=melon(x,y,z),u=a/TAU*9,f=abs(u-floor(u)-.5);if(h<-.93)return['green',.05];return[h<-.86?'brown':'gold',f>.43?-.36:-(f*f)*.7-.1+(noise(x*7+9,y*7+9)-.5)*.2]},{after:(im,s)=>{for(const[x,y]of[[-9,3],[9,3]])for(let j=-4;j<5;j++)for(let i=-4;i<5;i++)if(abs(i)+max(0,-j)*1.2<4.4-max(0,j)*.6)im.set(s/2+x+i,s/2+y+j,abs(i)<2&&abs(j)<2?hex('#fff8c8'):INK);for(let i=-11;i<12;i++)for(let j=0;j<4;j++)if(j<3-abs((i+20)%4-2)+1)im.set(s/2+i,s/2+13+j-round(abs(i)*.25),INK)}});
globe('rouleau_neiges',30,(x,y,z)=>['white',(noise(x*4+9,y*4+9,z*4)-.5)*.5],{after:(im,s)=>{for(const[x,y,a]of[[-10,12,.6],[13,6,2.4]])for(let t=-7;t<8;t++)for(let w=-1;w<2;w++)im.set(s/2+x+cos(a)*t-sin(a)*w,s/2+y+sin(a)*t+cos(a)*w,w===1?hex('#665560'):hex('#d0c2a6'));for(let j=-4;j<5;j++)for(let i=-5;i<6;i++)if(hypot(i/1.2,j)<4.4)im.set(s/2+10+i,s/2-13+j,hypot(i/1.2+1,j+1)<1.6?hex('#e8716a'):hex('#861c35'))}});
globe('rouleau_plage',30,(x,y,z)=>{const[a,h]=melon(x,y,z),u=a/TAU*10+sin(h*9)*.09,f=abs(u-floor(u)-.5);return['green',(f<.2?.16:-.2)+(noise(x*6+9,y*6+9)-.5)*.16]});
globe('boule_geante',37,(x,y,z)=>['white',(noise(x*3.4+9,y*3.4+9,z*3)-.5)*.42+.12],{after:(im,s)=>{const stick=(x,y,a,l,c,d)=>{for(let t=0;t<l;t+=.5)for(let w=-2;w<3;w++)im.set(s/2+x+cos(a)*t-sin(a)*w,s/2+y+sin(a)*t+cos(a)*w,abs(w)===2?INK:w>0?hex(d):hex(c))};stick(18,-24,-.9,14,'#785346','#33202c');stick(-34,14,2.7,6,'#d0c2a6','#665560');stick(24,24,.6,12,'#d0c2a6','#665560');for(const[x,y]of[[-14,-12],[6,-20],[20,8],[-20,18]])for(let j=-2;j<3;j++)for(let i=-3;i<4;i++)if(abs(i+j)<3&&abs(j)<2)im.set(s/2+x+i,s/2+y+j,j?hex('#2b5636'):hex('#4d8148'))}});
draw('boule_ombre',.5,78,78,(i,j,x,y)=>{const d=hypot(x,y),k=(x*.55+y*.8)/37;return d<37&&k+grain(i,j)*.24>.5?[hex('#26344f'),k>.74?130:90]:null},{soft:false});
for(const n of[1,2])draw(`boule_fente${n}`,.5,78,78,(i,j,x,y)=>{const Z=(x,y,k,a)=>{const u=x*cos(a)+y*sin(a),v=-x*sin(a)+y*cos(a),z=(abs(((u+60)%12)-6)-3)*1.1;return u>0&&u<k&&abs(v-z)<1.6-(u/k)*.9};return [[28,-1.3],[24,.9],[22,2.4],...(n>1?[[30,-.1],[28,3.2],[20,1.7]]:[])].some(([k,a])=>Z(x+4,y+4,k,a))?[hex('#173b6e')]:[[28,-1.3],[24,.9],[22,2.4],...(n>1?[[30,-.1],[28,3.2],[20,1.7]]:[])].some(([k,a])=>Z(x+3,y+3,k,a))?[hex('#f6fcff')]:null},{soft:false});
for(const[k,r]of[['bernard_roule',33],['bernard2_roule',35]])globe(k,r,(x,y,z)=>['basalt',(noise(x*4+9,y*4+9,z*4)-.5)*.6+.12],{after:(im,s)=>{for(const[a,q,l]of[[.4,.5,9],[1.7,.7,8],[2.9,.45,10],[4.1,.7,9],[5.3,.5,8]]){const X=s/2+cos(a)*r*q,Y=s/2+sin(a)*r*q;for(let j=-l;j<=l;j++)for(let i=-3;i<4;i++){const w=2.6*(1-abs(j)/l);if(abs(i)<w+1)im.set(X+i+j*cos(a)*.3,Y+j,abs(i)>=w?hex('#23558a'):i<0?hex('#e0fbff'):hex('#7fcbe2'))}}if(k==='bernard2_roule')for(let i=0;i<12;i++){const a=i/12*TAU;for(let t=0;t<7;t++)for(let w=-2;w<3;w++)if(abs(w)<2.4-t*.3)im.set(s/2+cos(a)*(r-6+t)-sin(a)*w,s/2+sin(a)*(r-6+t)+cos(a)*w,w<0?hex('#f3ebcf'):hex('#9f8e85'))}}});
globe('ballon_plage',14,(x,y,z)=>{const[a,h]=melon(x,y,z,.6),k=((floor(a/TAU*6)%6)+6)%6;return h<-.9?['gold',.1]:[['white','thorn','white','gold','white','blue'][k],.08]},{soft:true});
pic('escargot_coquille',.92,38,34,28,m=>{m.group();m.cyl([-9,0,8],[9,2,8],7.4,'dsteel');for(const x of[-9,9]){m.group();m.cyl([x-1.6,x>0?2:0,8],[x+1.6,x>0?2:0,8],8.4,'gold')}m.group();m.cyl([10,2,8],[11.6,2,8],5.6,'pit');m.group(1);m.oval([-2,3,1.6],[12,6,2.6],'moss',{tex:'scale'});m.group(.4);for(const x of[-5,1])claw(m,[x,0,15],[x-3,0,20],1.8)},FACE);
pic('panier',.92,56,52,42,m=>{m.group();for(let i=0;i<5;i++)m.cyl([0,0,i*2.6],[0,0,i*2.6+2.8],11+i*.9,'wood',{tex:'brick',bw:6});m.group();m.cyl([0,0,13],[0,0,15],16,'brown');m.group();m.cyl([0,0,14],[0,0,15.4],13.6,'pit');m.group(.6);path(m,Array.from({length:9},(_,i)=>{const a=i/8*PI;return[cos(a)*14.4,0,14+sin(a)*17]}),1.3,1.3,'wood');m.group(1);m.oval([-6,3,16],[5,4,4],'thorn');m.oval([5,5,16],[4,4,4],'gold');m.group();m.cone([2,-3,14],[14,-5,31],3,2.4,'sand',{tex:'rough'});m.group(.6);for(const[x,z]of[[-12,14],[-6,11],[0,14],[6,11],[12,14]])m.oval([x,11,z],[4.4,2,3],'blood',{tex:'cloth'})},FACE);
pic('gateau',.92,52,54,43,m=>{m.group();m.cyl([0,0,0],[0,0,1.4],20,'dsteel');m.group();m.cyl([0,0,1],[0,0,11],16,'sand');m.group();m.cyl([0,0,9],[0,0,13],16.6,'egg');m.group(.8);for(let i=0;i<10;i++){const a=i/10*TAU;m.cone([cos(a)*16,sin(a)*16,11],[cos(a)*16.4,sin(a)*16.4,6-hash(i,2)*4],2,1.4,'egg')}m.group();m.cyl([0,0,13],[0,0,21],10,'sand');m.group();m.cyl([0,0,20],[0,0,23],10.5,'white');for(const[x,y,c]of[[-6,1,'blue'],[0,5,'thorn'],[6,1,'teal']]){m.group();m.cyl([x,y,23],[x,y,31],1.2,c);m.group();m.cone([x,y,32],[x,y,37],1.7,.3,'eGold')}},FACE);

// ---- Chez les souverains
draw('verglas',.5,152,82,(i,j,X,Y)=>{const x=X/69,y=Y/35,d=hypot(x,y)+(noise(i*.07+5,j*.13+5)-.5)*.2;if(d>1)return null;const n=noise(i*.05+3,j*.1+3,4)+grain(i,j)*.2,g=(i-j*1.7+400)%46<4&&noise(i*.06,j*.12,8)>.5;return[hex(d>.955?'#e0fbff':d>.92?'#7fcbe2':g?'#e0fbff':n>.66?'#5fa8d2':n>.42?'#3f7fb4':'#2b5c94')]});
const glyph={0:'###,#.#,#.#,#.#,###',1:'.#.,##.,.#.,.#.,###',2:'###,..#,###,#..,###',3:'###,..#,.##,..#,###',5:'###,#..,###,..#,###',',':'.,.,.,#,#'};
/** Écrit en pixels, sans police. */
const text=(im,s,x,y,k=1,c=INK)=>{for(const q of s){const g=glyph[q].split(',').map(String);const rows=q===','?['.','.','.','#','#']:g;rows.forEach((r,j)=>[...r].forEach((v,i)=>{if(v==='#')for(let b=0;b<k;b++)for(let a=0;a<k;a++)im.set(x+i*k+a,y+j*k+b,c)}));x+=(rows[0].length+1)*k}};
['2,1','0,5','3'].forEach((s,i)=>pic(`juge${i}`,.95,54,78,72,m=>{const h=human({big:.8,beast:'bstone',tail:'bstone',eye:'eBlue',cloth:'night',arm:'bstone',leg:'gold',boot:'gold',hand:'bstone',scarf:i===1?'violet':'thorn',pose:()=>({r:[3,-7,3],l:[6,7,9]})});m.p=h.p;m.g=h.g+1;beam(m,[9,1,14],[9,1,44],1,'bone')},{yaw:10,ox:24,x:.45,after:(im,ox,oy)=>{const X=ox-4,Y=oy-70,W=30,H=17;im.rect(X,Y,W,H,INK);im.rect(X+1,Y+1,W-2,H-2,hex('#d0c2a6'));im.rect(X+2,Y+2,W-4,H-4,hex('#f3ebcf'));const w=s.length===1?8:22;text(im,s,X+round((W-w)/2),Y+4,2)}}));
['b3','b0','red'].forEach((c,i)=>pic(`drapeau${i}`,.96,60,88,84,m=>{beam(m,[0,0,0],[0,0,88],1.4,'bone');m.group();m.ball([0,0,90],2.4,'gold');m.group(1);let p=null;for(let k=0;k<=8;k++){const x=1+k*4.6,y=sin(k*.9)*2.4,z=78+sin(k*.8+1)*1.6;for(let j=0;j<5;j++)m.oval([x,y,z-j*4],[3,1,2.9],c);p=z}},{...FACE,ox:10,x:.14}));
pic('chaise_mns',.96,76,112,104,m=>{for(const s of[-1,1])for(const y of[-7,7])beam(m,[s*17,y,0],[s*11,y*.7,58],1.7);for(const z of[10,24,38])beam(m,[-16+z*.1,8,z],[16-z*.1,8,z],1.3,'bone');m.group();m.box([0,0,59],[14,9,1.8],'wood',{tex:'wood'});m.group();m.box([0,-8,76],[14,1.4,15],'bone',{tex:'wood'});m.group();m.box([0,-6,77],[8.6,.8,2.6],'thorn');m.box([0,-6,77],[2.6,.8,8.6],'thorn');for(const s of[-1,1]){m.group(.5);m.cone([s*13,-8,88],[s*18,-8,94],2,1.4,'bone');claw(m,[s*18,-8,94],[s*15,-8,102],1.4)}},FACE);
const ring=(key,w,h)=>pic(key,.5,w,h,h/2+2,m=>{for(let i=0;i<16;i++){const a=i/16*TAU,b=(i+1)/16*TAU;if(i%4===0)m.group();m.cone([cos(a)*21,sin(a)*21,3],[cos(b)*21,sin(b)*21,3],6,6,i%8<4?'bone':'thorn')}for(let i=0;i<4;i++){const a=(i+.5)/4*TAU;m.group(.4);claw(m,[cos(a)*25,sin(a)*25,6],[cos(a)*31,sin(a)*31,10],1.8)}},FACE);
ring('bouee_maurice',74,46);
ascii('plume_noire',.5,`..............kkkk..
..........kkkkvvvkk.
......kkkkvvvvllkkkk
...kkkvvvvlllkkvvvk.
kkkvvvllllkkvvvkkk..
wllllkkkkvvvkkk.....
.kkkkvvvkkkk........
....kkkk............`,{v:'#2c1a4c',l:'#7650a8',w:'#ebe0ff'});
globe('gros_flocon',7,(x,y,z)=>['white',(noise(x*3+9,y*3+9)-.5)*.3+.1],{soft:true});
draw('souffle',.5,46,34,(i,j,x,y)=>{const f=(x,y)=>[[-12,3,9],[-3,-4,11],[8,-1,10],[14,5,7],[1,6,10]].some(([a,b,r])=>hypot(x-a,y-b)<r);return f(x,y)?[hex(f(x+3,y+4)&&f(x-1,y+3)?'#ffffff':f(x,y+3)?'#dfeaf6':'#b4c6e2')]:null});
pic('jet_mer',.96,58,100,92,m=>{m.group(1);m.cone([0,0,0],[0,0,52],7,5,'ice',{tex:'cloth'});m.group(1);m.cone([-4,3,0],[-2,3,46],2.4,2,'foam');m.cone([5,2,0],[3,2,50],1.8,1.6,'foam');m.group(2);for(const[x,z,r]of[[-13,58,8],[-3,70,9],[9,66,9],[16,54,6.6],[2,56,9]])m.ball([x,0,z],r,'foam');for(const[x,z,r]of[[-21,70,2],[20,76,2.2],[-10,84,1.8],[8,86,1.6]]){m.group();m.ball([x,0,z],r,'foam')}m.group(2);for(let i=0;i<9;i++){const a=i/9*TAU;m.oval([cos(a)*13,sin(a)*13,1],[6,6,4],'foam')}},{...FACE,soft:true});
pic('poulpe',.5,52,48,30,m=>{for(let i=0;i<8;i++){const a=i/8*TAU+.2,x=cos(a),y=sin(a);m.group(.8);path(m,[[x*6,y*6,3],[x*13,y*13,0],[x*18,y*18,4],[x*17+y*3,y*17-x*3,8]],3.4,.8,'violet',{tex:'scale'})}m.group(2);m.oval([0,0,14],[11,10,11.6],'violet',{tex:'scale'});m.oval([0,3,7],[10,9,6],'violet');for(const s of[-1,1]){m.group();m.oval([s*4.6,10,10],[2.7,1.4,3],'eViolet');m.group();m.box([s*4.6,12,10],[.6,.6,2.2],'pit');m.group(.4);m.cone([s*6,0,23],[s*10,0,29],1.8,.3,'bone')}},{...FACE,soft:true,under:true});
pic('tong',.5,38,54,27,m=>{m.group(1);m.oval([0,0,9],[10,1.8,13],'teal');m.oval([0,0,-11],[8,1.8,12],'teal');m.group();m.oval([0,1.6,0],[6.4,.8,20],'teal',{dim:1,tex:'cloth'});m.group(.6);for(const s of[-1,1])path(m,[[0,2.4,15],[s*5,4,7],[s*8.6,2,-3]],1.7,1.5,'gold');m.group();m.ball([0,3,15],2.2,'bone')},{...FACE,soft:true,under:true});
ascii('colere',.5,`...kkk......kkk...
...krrk....krrk...
...krrk....krrk...
kkkkrrk....krrkkkk
krrrrkk....kkrrrrk
krrrkk......kkrrrk
.kkkk........kkkk.
..................
..................
..................
..................
.kkkk........kkkk.
krrrkk......kkrrrk
krrrrkk....kkrrrrk
kkkkrrk....krrkkkk
...krrk....krrk...
...krrk....krrk...
...kkk......kkk...`,{r:'#e8407c'});

// ---- Plage
const gore=(m,a,b,c,mat)=>m.tri(a,b,c,.7,mat,{tex:'cloth'});
[['bone','blue'],['bone','egg'],['bone','teal']].forEach((c,i)=>pic(`parasol${i}`,.95,140,126,116,m=>{beam(m,[0,0,0],[0,0,86],1.9,'bone');const n=12,top=[0,0,96],r=60,p=(k,u,dz=0)=>{const a=k/n*TAU;return[cos(a)*r*u,sin(a)*r*u,96-27*u*u+dz]};
 // Une aile de dragon tendue sur ses os.
 m.group();for(let k=0;k<n;k++){const mat=c[k%2],A=p(k,.55),B=p(k+1,.55),C=p(k,1),D=p(k+1,1),E=p(k+.5,.9,2);gore(m,top,A,B,mat);gore(m,A,B,E,mat);gore(m,A,C,E,mat);gore(m,B,D,E,mat)}m.group();for(let k=0;k<n;k++){m.cone(top,p(k,.55,.8),1,.9,'bone');m.cone(p(k,.55,.8),p(k,1,.4),.9,.7,'bone');claw(m,p(k,1,.4),p(k,1.07,-5),1.3)}m.group();m.ball([0,0,98],3.2,'gold');claw(m,[0,0,99],[0,0,107],1.8)}));
draw('ombre_parasol',.5,142,74,(i,j,x,y)=>{const d=hypot(x/69,y/35);if(d>1)return null;const a=atan2(y*2,x)/TAU*28;return d>.955?(a-floor(a)<.62?[hex('#c8faff'),230]:null):[hex('#16204a'),d+grain(i,j)*.1>.86?110:150]},{soft:false});
pic('serviette',.5,80,48,24,m=>{for(let i=0;i<7;i++){m.group();m.box([-24+i*8,0,.6],[4,13,.6],i%2?'bone':'teal',{tex:'cloth'})}m.group();for(const s of[-1,1])for(let i=0;i<7;i++)m.cone([s*28,-12+i*4,.6],[s*31,-12+i*4,.4],.8,.5,'bone')});
draw('flaque_glace',.5,96,50,(i,j,x,y)=>{const d=hypot(x/45,y/22)+(noise(i*.09+3,j*.17+3)-.5)*.34;if(d>1)return null;const n=noise(i*.06+20,j*.13+20);return[hex(d>.93?'#7a3a68':d>.84?'#ffd9ea':n>.62?'#a8e6d2':n>.36?'#f2a6cc':'#dd84b4')]},{soft:false});
const cart=n=>pic(`chariot${n}`,.92,122,136,124,m=>{
 // Le petit dragon qui pousse, puis la charrette sous son aile de toile.
 const h=human({big:.72,beast:'bstone',tail:'bstone',eye:'eBlue',cloth:'teal',arm:'bstone',leg:'gold',boot:'gold',hand:'bstone',hat:(q,z)=>{q.group();q.cyl([-.4,0,z+3],[-.4,0,z+7],4.6,'egg');q.cyl([-.4,0,z+3],[-.4,0,z+4],6.4,'white')},pose:()=>({r:[8,-5,4],l:[8,5,4]})});
 for(const q of h.p){const r={...q};for(const f of['a','b','c','d'])if(q[f])r[f]=[q[f][0]-42,q[f][1]+2,q[f][2]];m.p.push(r)}m.g=h.g+1;
 m.group();m.box([10,0,22],[27,13,11],'egg',{tex:'wood'});for(let i=-3;i<=3;i++){m.group();m.box([10+i*8,13.4,22],[1.6,.5,10],'bone')}m.group();m.box([10,0,33.6],[29,15,1.6],'wood',{tex:'wood'});m.group();m.box([10,14.4,23],[6,.8,7],'bone');m.group();m.cone([10,16,17],[10,16,23],.6,2.6,'gold');m.ball([10,16,25.6],3,'thorn');
 for(const x of[-8,28]){for(let i=0;i<12;i++){if(!i)m.group();const a=i/12*TAU,b=(i+1)/12*TAU;m.cone([x+cos(a)*8,16,9+sin(a)*8],[x+cos(b)*8,16,9+sin(b)*8],1.4,1.4,'bone')}m.group();for(let i=0;i<3;i++){const a=i/3*PI;m.cone([x-cos(a)*8,16,9-sin(a)*8],[x+cos(a)*8,16,9+sin(a)*8],.8,.8,'bone')}m.group();m.ball([x,17,9],2,'gold')}
 beam(m,[-17,0,28],[-31,0,20],1.2);[[-4,'egg'],[11,'white'],[25,'gold']].slice(0,n).forEach(([x,q])=>{m.group();m.ball([x,3,40],7.6,q,{tex:'rough'})});
 beam(m,[8,-8,34],[8,-8,82],1.5,'bone');const top=[8,-8,92],K=10,p=(k,u,dz=0)=>{const a=k/K*TAU;return[8+cos(a)*36*u,-8+sin(a)*36*u,92-17*u*u+dz]};m.group();for(let k=0;k<K;k++){const mat=k%2?'teal':'bone',A=p(k,.6),B=p(k+1,.6),C=p(k,1),D=p(k+1,1),E=p(k+.5,.9,1);gore(m,top,A,B,mat);gore(m,A,B,E,mat);gore(m,A,C,E,mat);gore(m,B,D,E,mat)}m.group();for(let k=0;k<K;k++){m.cone(top,p(k,.6,.7),.8,.7,'bone');m.cone(p(k,.6,.7),p(k,1.06,-2),.7,.4,'bone')}m.group();m.ball([8,-8,94],2.6,'gold')},FACE);
for(let n=0;n<4;n++)cart(n);
pic('fanion',.94,60,78,71,m=>{turf(m,8,'sand',7);beam(m,[0,0,0],[0,0,72],1.5,'bone');m.group();m.ball([0,0,74],2.6,'gold');m.group();m.box([18,.6,58],[17,.7,11],'teal',{tex:'cloth'});m.group();m.tri([35,.6,69],[35,.6,58],[42,.6,69],.7,'teal');m.tri([35,.6,58],[35,.6,47],[42,.6,47],.7,'teal');m.group();m.cone([18,2,50],[18,2,57],.6,3.6,'gold');m.group();m.ball([18,2.4,61],4.4,'egg')},{...FACE,ox:12,x:.24});
pic('otarie',.92,78,76,64,m=>{m.group(3);path(m,[[-24,0,5],[-14,0,8],[-2,0,11],[8,0,18],[12,0,30],[13,0,38]],4,7.4,'bstone',{tex:'scale'});m.oval([-2,0,10],[13,9,10],'bstone',{tex:'scale'});m.group(2);m.oval([10,5,20],[5,5,11],'white');for(const s of[-1,1]){m.group(.8);m.cone([5,s*7,10],[10,s*15,1.6],3.4,2,'bstone');m.tri([4,s*7,8],[14,s*17,1],[3,s*17,1],1,'bstone')}m.group();m.tri([-22,0,5],[-34,-7,3],[-32,3,12],1.2,'bstone');m.tri([-22,0,5],[-32,8,2],[-32,3,12],1.2,'bstone');
 m.group(1.6);m.oval([14,1,44],[7.4,6.8,6.8],'bstone',{tex:'scale'});m.cone([18,3,42],[25,6,40],4,2.4,'bstone');m.group();m.ball([27,7,41],1.4,'pit');m.group();m.ball([18.6,6.8,46],1.4,'eBlue');for(const s of[-1,1]){m.group(.4);m.cone([12,s*5,48],[6,s*8,55],1.7,.3,'bone')}m.group();m.cyl([14,1,47.6],[14,1,50],7.6,'thorn');m.group();m.cyl([10,13,20],[10,14.6,20],3.6,'gold');m.group(.4);for(const s of[-1,1])m.cone([10+s*5,5,31],[10,13,23],.8,.8,'thorn')},FACE);
pic('filet',147/214,132,118,59,m=>{const L=54.6,p=(u,z)=>[0,u,z];
 // Le long d'un côté de la case, d'un poteau d'os à l'autre.
 for(const s of[-1,1]){beam(m,p(s*L,-20+20),p(s*L,46),2.6,'bone');m.group();m.ball(p(s*L,48),3.2,'gold');m.group(.4);claw(m,p(s*L,46),p(s*(L+7),54),1.8)}m.group();m.cone(p(-L,42),p(L,42),1.6,1.6,'wood');m.group();for(const z of[20,27,34])m.cone(p(-L,z),p(L,z),.55,.55,'bone');for(let i=-9;i<=9;i++)m.cone(p(i*L/10,19),p(i*L/10,41),.55,.55,'bone')});
pic('detecteur',.92,56,70,60,m=>{m.group();m.cyl([-8,0,1],[-8,0,3.4],13,'dsteel');m.group();m.cyl([-8,0,3],[-8,0,4.4],9,'gold');m.group();m.cyl([-8,0,4],[-8,0,5],5.6,'eBlue',{lit:-2.4});beam(m,[-8,0,4],[9,0,46],1.6,'steel');beam(m,[9,0,46],[17,0,49],2,'leather');m.group();m.box([3,1.6,31],[5,3,4.6],'gold');m.group();m.ball([3,5,32],1.9,'eGreen');for(const s of[0,1]){m.group();m.oval([9+s*12,4,37-s*2],[3,3,4],'thorn')}},FACE);
pic('croix_sable',.5,54,34,17,m=>{for(const s of[-1,1]){m.group(.8);m.cone([-17,s*-17*.55*1.6,1],[17,s*17*.55*1.6,1],2.6,2.6,'bone',{tex:'rough'});for(const e of[-1,1])for(const k of[-1,1])m.ball([e*18,s*e*16+k*2.4,1.4],2.9,'bone')}},FACE);
pic('trou_sable',.5,64,40,20,m=>{m.group(2);for(let i=0;i<14;i++){const a=i/14*TAU;m.oval([cos(a)*21,sin(a)*21,.4],[7,7,3.6],'sand',{tex:'rough'})}m.oval([22,18,2],[8,7,5],'sand',{tex:'rough'});m.group();m.cyl([0,0,-1],[0,0,1],17,'pit');m.group(.4);claw(m,[-6,-4,1],[-3,-3,7],1.6)},FACE);
// ---- Neiges
pic('feu_eteint',.92,54,42,31,m=>{for(let i=0;i<8;i++){const a=i/8*TAU;m.group(.6);m.oval([cos(a)*12,sin(a)*12,2],[3.8,3.8,3],'stone',{tex:'rough'});if(i%2)m.oval([cos(a)*12,sin(a)*12,4.6],[3,3,1.2],'white')}m.group();m.cyl([0,0,0],[0,0,1],9,'pit');for(const a of[.4,1.9,3.4])beam(m,[cos(a)*9,sin(a)*9,2],[-cos(a)*7,-sin(a)*7,5],1.9,'basalt');m.group();m.oval([0,0,6.4],[4,3,1.4],'white')},FACE);
pic('coureur',.92,66,66,54,m=>{const h=human({big:.74,beast:'bstone',tail:'bstone',eye:'eBlue',cloth:'bone',arm:'bstone',leg:'gold',boot:'dsteel',hand:'bstone',scarf:'thorn',pose:()=>({r:[5,-9,4],l:[6,9,5]})});m.p=h.p.map(q=>{const r={...q};for(const f of['a','b','c','d'])if(q[f])r[f]=add(q[f],[0,0,2]);return r});m.g=h.g+1;for(const s of[-1,1]){m.group(.6);m.box([1,s*4,.9],[15,1.7,.7],'violet');m.cone([15,s*4,1],[20,s*4,5],1.6,.8,'violet')}m.group();m.ball([5.6,0,14],2.4,'eGold')},{yaw:-14});
pic('arrivee',.94,78,96,88,m=>{turf(m,8,'white',7);beam(m,[0,0,0],[0,0,86],1.8,'bone');m.group();m.ball([0,0,89],3,'gold');for(let i=0;i<8;i++)for(let j=0;j<5;j++){m.group();m.box([4.4+i*6,sin(i*.8)*2.4,81-j*6+sin(i*.8)*1.4],[3.1,.8,3.1],(i+j)%2?'night':'bone')}},{...FACE,ox:14,x:.25});
pic('piquet',.92,26,38,33,m=>{m.group(1);m.oval([-4,0,0],[5,3.6,2.4],'white',{tex:'rough'});beam(m,[-4,0,0],[-4,0,30],1.1,'bone');m.group();m.tri([-3,.6,30],[-3,.6,20],[9,.6,25],.7,'blue')},FACE);

// ---- Butin et autel
const altar=lit=>m=>{turf(m,21,'stone',12);m.group();m.cyl([0,0,0],[0,0,5],19,'dsteel',{tex:'brick'});m.group();m.cyl([0,0,5],[0,0,19],13,'stone',{tex:'brick'});m.group();m.cyl([0,0,18],[0,0,21],17,'dsteel');skull(m,[0,-1,36],2.5,lit?'eGold':'pit');for(const s of[-1,1]){m.group();m.box([s*7,11,24],[3,3,3],'bone',{ax:[[cos(s),sin(s),0],[-sin(s),cos(s),0],[0,0,1]]});if(lit)flame(m,[s*15,0,21],.62,.2,'eGold')}};
pic('autel',.88,70,92,76,altar(true),FACE);pic('autel_eteint',.88,70,92,76,altar(false),FACE);
ascii('piece',.5,`...kkkkk...
.kkdgggdkk.
.kgllgggdk.
kdlgkkkggdk
kglgkekgggk
kgggkekggdk
kgggkekggdk
kdggkkkgddk
.kdggggddk.
.kkdddddkk.
...kkkkk...`,{d:'#a8733a',g:'#d9ae55',l:'#f8e6a0',e:'#fff8c8'});
ascii('gemme',.5,`...kkkkkkk...
..kwwiiiibk..
.kwwiiiiibbk.
kwwkkkkkkkbbk
kwiiiibbbbbdk
.kiiiibbbbdk.
..kiiibbbdk..
...kiibbdk...
....kibdk....
.....kbk.....
......k......`,{w:'#ffffff',i:'#9ff0ff',b:'#3f8fbd',d:'#23558a'});
pic('fleur',.5,24,24,12,m=>bloom(m,[0,0,0],6,'lilac','eGold',6),{...FACE,under:true});
pic('source',.86,74,74,60,m=>{m.group();m.cyl([0,0,0],[0,0,7],27,'bstone',{tex:'brick'});m.group();m.cyl([0,0,6],[0,0,9],29,'stone');m.group();m.cyl([0,0,8],[0,0,9.8],24,'ice',{tex:'rough'});m.group();m.cyl([0,0,8],[0,0,24],5,'bstone',{tex:'brick'});m.group();for(let i=0;i<4;i++)m.cyl([0,0,23+i*1.4],[0,0,24.6+i*1.4],7+i*1.9,'stone');m.group();m.cyl([0,0,28],[0,0,29.8],11,'ice');for(let i=0;i<6;i++){const a=i/6*TAU+.3;m.group(.4);path(m,[[cos(a)*10,sin(a)*10,29],[cos(a)*15,sin(a)*15,26],[cos(a)*17,sin(a)*17,10]],1.6,1.3,'eBlue',{lit:-.6})}m.group(1);m.cone([0,0,29],[0,0,42],2.6,1.6,'eBlue');m.ball([0,0,43],3,'eWhite')},FACE);
pic('source_vide',.86,74,58,44,m=>{m.group();m.cyl([0,0,0],[0,0,7],27,'bstone',{tex:'brick'});m.group();m.cyl([0,0,6],[0,0,9],29,'stone');m.group();m.cyl([0,0,8],[0,0,9.8],24,'night');m.group();m.cyl([0,0,8],[0,0,24],5,'bstone',{tex:'brick'});m.group();for(let i=0;i<4;i++)m.cyl([0,0,23+i*1.4],[0,0,24.6+i*1.4],7+i*1.9,'stone');m.group();m.cyl([0,0,28],[0,0,29.8],11,'night')},FACE);
pic('tas_or',.86,58,38,28,m=>{m.group(1.4);m.oval([0,0,0],[19,14,10],'gold',{tex:'scale'});m.oval([-11,4,0],[10,8,5],'gold',{tex:'scale'});m.oval([12,4,0],[10,8,6],'gold',{tex:'scale'});for(let i=0;i<13;i++){const x=(hash(i,1)-.5)*34,y=4+hash(i,2)*9,z=max(1,10-abs(x)*.42)-y*.3+2;m.group();m.cyl([x,y,z],[x+.4,y+.8,z+1.3],2.6,'gold')}m.group();m.ball([-4,8,9],2.4,'eViolet',{lit:-1});m.group();m.ball([9,9,5],2,'eBlue',{lit:-1});m.group(.4);m.cone([4,2,9],[9,0,17],2,1.6,'steel')},FACE);
pic('table_gouter',.62,82,66,44,m=>{m.group();m.cyl([0,0,2],[0,0,17],25,'blood',{tex:'cloth'});m.group(1);for(let i=0;i<16;i++){const a=i/16*TAU;m.cone([cos(a)*25,sin(a)*25,17],[cos(a)*27,sin(a)*27,2],3,3.6,'blood',{tex:'cloth'})}m.group();m.cyl([0,0,17],[0,0,19],27,'bone',{tex:'cloth'});m.group();m.cyl([-12,-5,19],[-12,-5,26],6.4,'sand');m.group();m.cyl([-12,-5,25],[-12,-5,28],6.8,'egg');m.group();m.ball([-12,-5,30],1.8,'thorn');m.group(1);m.oval([9,-5,26],[7,6,6.4],'dsteel');m.cone([14,-5,26],[20,-5,31],2,1,'dsteel');m.ball([9,-5,33],1.6,'gold');for(const[x,y]of[[-16,9],[-2,14],[13,10]]){m.group();m.cyl([x,y,19],[x,y,20],4.4,'white');m.group();m.cone([x,y,20],[x,y,24],2,3,'white')}},FACE);
pic('pupitre',.86,50,62,50,m=>{m.group();m.cyl([0,0,0],[0,0,3],11,'stone');beam(m,[0,0,2],[0,0,25],2.4);m.group();m.box([0,1,34],[16,1.4,9],'wood',{tex:'wood',ax:[[1,0,0],[0,.9,.42],[0,-.42,.9]]});for(const s of[-1,1]){m.group();m.box([s*7,3.4,34],[6.4,.6,7.4],'bone',{ax:[[1,0,0],[0,.9,.42],[0,-.42,.9]]});for(const z of[30.5,34,37.5]){m.group();m.box([s*7,4.6+(34-z)*.4,z],[4.6,.3,.4],'leather')}m.group(.4);claw(m,[s*15,0,41],[s*20,0,49],1.8)}},FACE);
pic('socle',.72,54,48,36,m=>{m.group();m.cyl([0,0,0],[0,0,3],17,'dsteel');m.group();m.cyl([0,0,3],[0,0,14],12,'stone',{tex:'brick'});m.group();m.cyl([0,0,14],[0,0,17],19,'stone');m.group();m.cyl([0,0,16],[0,0,18],14,'violet',{tex:'cloth'});for(let i=0;i<6;i++){const a=i/6*TAU+.5;m.group(.4);claw(m,[cos(a)*18,sin(a)*18,16],[cos(a)*21,sin(a)*21,22],1.8)}},FACE);
pic('rayons',.86,86,96,78,m=>{m.group();m.box([0,-2,38],[33,6,38],'wood',{tex:'wood'});for(const z of[14,37,60]){m.group();m.box([0,4,z+3],[29,1.4,10],'pit');let x=-27;for(let i=0;x<25;i++){const w=1.8+hash(i,z)*1.7,h=6.4+hash(i,z,2)*3;if(hash(i,z,5)>.12){m.group();m.box([x+w,5.4,z-7+h],[w,2,h],['thorn','teal','violet','gold','blue','moss'][floor(hash(i,z,3)*6)])}x+=w*2+.5}m.group();m.box([0,5,z-8.4],[31,4,1.5],'wood',{tex:'wood'})}m.group();m.box([0,2,75],[35,7,2],'wood',{tex:'wood'});skull(m,[0,4,82],1.5,'eViolet');for(const s of[-1,1]){m.group(.5);claw(m,[s*32,0,76],[s*38,0,86],2.4)}},FACE);
const tome=lit=>m=>{m.group();m.cyl([0,0,0],[0,0,3],12,'dsteel');beam(m,[0,0,2],[0,0,25],2.6,'bone');m.group(.5);for(const s of[-1,1])m.cone([0,0,20],[s*11,0,28],2,1.4,'bone');for(const s of[-1,1]){m.group();m.box([s*9.6,1,31+1],[10,9,1.2],'violet',{ax:[[.97,0,s*.24],[0,1,0],[-s*.24,0,.97]]});m.group();m.box([s*9,1.4,33.6],[8.6,8,1],'bone',{ax:[[.97,0,s*.24],[0,1,0],[-s*.24,0,.97]]});for(let i=-2;i<=2;i++){m.group();m.box([s*9,1.4+i*2.6,35],[5.6,.4,.4],lit?'eViolet':'leather',{ax:[[.97,0,s*.24],[0,1,0],[-s*.24,0,.97]]})}}if(lit)for(const[x,z]of[[-7,46],[4,51],[10,43]]){m.group();m.ball([x,0,z],1.4,'eViolet')}};
pic('grimoire',.86,54,70,56,tome(true),FACE);pic('grimoire_lu',.86,54,70,56,tome(false),FACE);
pic('potence',.95,70,108,100,m=>{turf(m,9,'stone',7);beam(m,[0,0,0],[0,0,97],2.4);beam(m,[-3,0,95],[44,0,95],2);beam(m,[1,0,78],[17,0,94],1.4);m.group();m.cone([42,0,94],[42,0,89],.8,.8,'bone');m.group(.5);claw(m,[0,0,97],[-6,0,107],2.2)},{...FACE,ox:16,x:.22});
pic('pinata',0,70,84,1,m=>{const Z=-46;m.group();m.cone([0,0,0],[0,0,Z+12],.8,.8,'bone');['egg','gold','teal','blue'].forEach((c,i)=>{for(const x of[-13+i*7])m.group(),m.cyl([x-3.6,0,Z],[x+3.8,0,Z],9.4-abs(i-1.5)*.6,c,{tex:'fur'})});for(const[x,s,c]of[[-11,1,'teal'],[-11,-1,'gold'],[9,1,'egg'],[9,-1,'blue']]){m.group();m.cone([x,s*4,Z-6],[x,s*5,Z-23],3.4,3,c,{tex:'fur'})}m.group(1);m.cone([11,0,Z+4],[17,0,Z+15],5,4.2,'blue',{tex:'fur'});m.oval([19,0,Z+18],[6,4.6,5],'egg',{tex:'fur'});m.cone([20,0,Z+17],[28,0,Z+13],4,2.6,'gold');m.group();m.ball([21,4.4,Z+19.6],1.5,'pit');for(const s of[-1,1]){m.group(.5);m.cone([16,s*3,Z+22],[10,s*5,Z+28],1.8,.3,'bone')}m.group(.6);path(m,[[-16,0,Z+3],[-24,0,Z+8],[-29,0,Z+2]],3,.8,'thorn')},{...FACE,under:true});

// ---- Énigmes
const MARKS=['.###.,#####,#####,#####,.###.','..#..,..#..,.###.,.###.,#####','#####,#####,#####,#####,#####','..#..,..#..,#####,..#..,..#..'];
const stamp=(im,i,x,y,k)=>{x=round(x);y=round(y);for(let j=-9;j<9;j++)for(let a=-9;a<9;a++){const d=hypot(a+.5,j+.5);if(d<9)im.set(x+a,y+j,d>8?INK:hex(d>7&&j>0?'#d0c2a6':'#fffaf0'))}MARKS[i].split(',').forEach((r,j)=>[...r].forEach((c,a)=>{if(c==='#')for(let v=0;v<k;v++)for(let u=0;u<k;u++)im.set(x+(a-2.5)*k+u,y+(j-2.5)*k+v,INK)}))};
for(let i=0;i<4;i++){const c=`b${i}`;
 pic(`cloche_potager_${i}`,.94,50,72,66,m=>{m.group(.6);path(m,[[-12,0,0],[-14,0,20],[-12,0,42],[-4,0,55],[5,0,54]],1.8,1.2,'green');m.group();m.cone([-14,1,18],[-3,3,24],2.4,.4,'green');m.group(1);m.cone([5,0,52],[5,0,44],3.4,8.6,c);m.cone([5,0,44],[5,0,33],8.6,10.4,c);for(let k=0;k<7;k++){const a=k/7*TAU;m.cone([5+cos(a)*9.4,sin(a)*9.4,34],[5+cos(a)*13,sin(a)*13,29],3,.6,c)}m.group();m.ball([5,3,28],2.6,'bone')},{...FACE,after:(im,ox,oy)=>stamp(im,i,ox+5,oy-31,2)});
 pic(`cloche_neiges_${i}`,.94,52,74,68,m=>{m.group(2);for(let i=0;i<6;i++){const a=i/6*TAU;m.oval([-15+cos(a)*6,sin(a)*6,0],[4,4,2],'white')}beam(m,[-15,0,0],[-15,0,64],2);beam(m,[-17,0,62],[11,0,62],1.7);m.group();m.cone([6,0,61],[6,0,55],.8,.8,'bone');m.group(1.6);for(const[z,h,r]of[[49,5,6],[44,6,8.4],[37,8,9.8],[33,5,11]])m.cyl([6,0,z],[6,0,z+h],r,c);m.group();m.cyl([6,0,30.6],[6,0,33.4],13,c);m.group(1.4);m.oval([6,0,54],[7,6.4,3],'white',{tex:'rough'});m.group();m.ball([6,8,28],3,'dsteel')},{...FACE,after:(im,ox,oy)=>stamp(im,i,ox+6,oy-32,2)});
 pic(`cloche_plage_${i}`,.94,52,72,66,m=>{turf(m,9,'sand',7);beam(m,[0,0,0],[0,0,28],2.2,'bone');for(let k=-3;k<=3;k++){const a=k*.36;m.group(.7);m.cone([0,0,28],[sin(a)*22,0,30+cos(a)*30],2.4,5.4-abs(k)*.4,c,{tex:'scale'})}m.group();m.oval([0,4,30],[6,3,4],'bone')},{...FACE,after:(im,ox,oy)=>stamp(im,i,ox,oy-40,2)})}
const GNOMES={potager:'red',neiges:'blue',plage:'gold'};
for(const[r,c]of Object.entries(GNOMES))for(let l=0;l<5;l++)pic(`nain_${r}_${l}`,.94,44,66,60,m=>{for(const s of[-1,1]){m.group();m.oval([s*5,3,2],[4.6,5,3],'dsteel')}m.group(1.6);m.oval([0,0,12],[11,8.6,11],'stone',{tex:'rough'});m.group();m.cyl([0,0,9],[0,0,12],11.4,c==='gold'?'teal':c);m.group();m.box([0,10,10.5],[2.4,1.4,2.4],'gold');m.group(1);m.oval([0,0,27],[9.4,8,9],'sand');
 m.group(1.6);for(const[x,z,k]of[[-6,20,4],[0,17,5],[6,20,4],[0,12,3.4]])m.oval([x,7,z-1.6],[k,3,k*1.3],'white',{tex:'fur'});m.group();m.ball([0,9.6,21.6],2.1,'skin');
 
 if(r==='plage'){m.group();m.cyl([0,0,34],[0,0,35.6],15,'sand');m.group();m.cone([0,0,35],[0,0,42],9.4,7.4,'sand',{tex:'cloth'});m.group();m.cyl([0,0,36],[0,0,38],9.8,'teal')}else{m.group(1);m.cone([0,0,35],[0,0,43],10,7,c,{tex:'cloth'});m.cone([0,0,43],[r==='neiges'?3:-1,0,55],7,1,c,{tex:'cloth'});if(r==='neiges'){m.group();m.cyl([0,0,33.4],[0,0,36.4],10.6,'white');m.group();m.ball([3,0,56],3.4,'white',{tex:'fur'})}}},{...FACE,after:(im,ox,oy)=>{const X=round(ox),Y=round(oy)-19;for(const s of[-7,1])for(let j=-3;j<4;j++)for(let i=0;i<6;i++){if((i===0||i===5)&&abs(j)===3)continue;const edge=i===0||i===5||abs(j)===3;if(l===4){if(j===0||(j===1&&(i===0||i===5)))im.set(X+s+i,Y+j,INK);continue}const[a,b]=[[2,0],[1,0],[3,0],[2,-2]][l];im.set(X+s+i,Y+j,edge||(i>=a&&i<a+2&&j>=b&&j<b+(l===3?2:2))?INK:[255,255,255])}}});
pic('nain_debris',.94,56,34,27,m=>{for(const[x,y,k,c]of[[-14,2,6,'stone'],[-3,6,5,'stone'],[7,2,6.4,'stone'],[16,6,4,'stone'],[-8,-5,4.4,'bone'],[3,-4,4.6,'red'],[13,-4,3.6,'stone']]){m.group();m.box([x,y,k*.5],[k,k*.8,k*.6],c,{tex:'rough',rd:1,ax:[[cos(x),sin(x),0],[-sin(x),cos(x),0],[0,0,1]]})}},FACE);
pic('pot_retourne',.94,52,58,49,m=>{m.group();m.cone([0,0,8],[0,0,31],16,11.6,'brown',{tex:'rough'});m.group();m.cyl([0,0,0],[0,0,9],19,'brown');m.group();m.cyl([0,0,33],[0,0,42],11.4,'brown');m.group();m.cyl([0,0,41],[0,0,42.8],4,'pit');for(let i=0;i<14;i++){const a=i/14*TAU,b=(i+1)/14*TAU,z=k=>k%2?17:24;if(!i)m.group();m.cone([cos(a)*16.4,sin(a)*16.4,z(i)],[cos(b)*16.4,sin(b)*16.4,z(i+1)],1.2,1.2,'bone')}},FACE);
for(const on of[0,1])pic(`lanterne_${on}`,.94,46,74,67,m=>{turf(m,8,'white',7);beam(m,[0,0,0],[0,0,26],2.2,'dsteel');m.group();m.cyl([0,0,25],[0,0,28],11,'dsteel');m.group();if(on)m.cyl([0,0,28],[0,0,46],8,'eGold',{lit:-1});else m.cyl([0,0,28],[0,0,46],8,'night');for(const s of[-1,1])for(const y of[-6,6]){m.group();m.cone([s*8,y,28],[s*8,y,46],1.2,1.2,'dsteel')}if(on){m.group();m.cone([0,9,31],[0,9,42],2.8,.4,'eWhite')}m.group();m.cyl([0,0,46],[0,0,49],12,'dsteel');m.group();m.cone([0,0,49],[0,0,57],9,2,'dsteel');m.group(1.6);m.oval([0,0,53],[9,8,4],'white',{tex:'rough'});for(const s of[-1,1]){m.group(.4);claw(m,[s*11,0,47],[s*16,0,54],1.8)}},FACE);
pic('seau_retourne',.94,52,56,48,m=>{m.group();m.cone([0,0,4],[0,0,34],17,12,'blue',{tex:'wood'});m.group();m.cyl([0,0,0],[0,0,5],20,'dsteel');m.group();m.cyl([0,0,18],[0,0,22],15.6,'bone');m.group();m.cyl([0,0,37],[0,0,40],13,'blue');skull(m,[0,13,22],.95)},FACE);
pic('cache_0',.86,40,40,31,m=>{for(let i=0;i<5;i++){const a=PI/2+i/5*TAU;m.group(1);m.cone([0,0,14],[cos(a)*13,0,14+sin(a)*13],5,1.6,'gold',{tex:'rough'})}m.group();m.ball([0,4,14],2.2,'bone')},FACE);
pic('cache_1',.86,40,38,31,m=>{for(let k=-3;k<=3;k++){const a=k*.38;m.group(.6);m.cone([0,0,3],[sin(a)*14,0,6+cos(a)*17],1.6,3.6,'coral')}m.group();m.oval([0,2,3],[5,2.6,3],'bone')},FACE);
pic('cache_2',.86,44,32,26,m=>{m.group(1);m.oval([-2,0,11],[12,4,7.4],'blue',{tex:'scale'});m.group();m.tri([9,0,11],[18,0,19],[18,0,3],1.2,'blue');m.group();m.ball([-8,4,13],1.8,'eWhite');m.group();m.ball([-8.4,5.4,13],.9,'pit');m.group(.4);claw(m,[0,0,18],[5,0,23],2)},FACE);
// La lumière qui passe par la haie fendue : posée par-dessus la vraie haie.
draw('fente',.5,66,82,(i,j)=>{for(const[cx,cy,s]of[[17,50,1],[49,50,-1]]){const u=j-cy;if(abs(u)>17)continue;const mid=cx+round((abs(((u+40)%10)-5)-2.5)*.9)+s*round(u*.12),w=(1-abs(u)/18)*5.4,d=abs(i-mid);if(d<w*.45)return[hex('#fff8c8')];if(d<w*.8)return[hex('#ffd75e')];if(d<w+1.1)return[INK];const v=(u+34)%11;if(v<1.2&&d<w+7&&d>w&&hash(j,cx)>.3)return[INK]}return null},{soft:false});

// ---- Humeurs, éclats et chiffres
const bubble=(key,w,rows)=>{if(!wanted(key))return;const im=new Img(w,21),P=hex('#fffaf0'),S=hex('#d0c2a6');for(let y=0;y<16;y++)for(let x=0;x<w;x++){const e=(x<2||x>w-3)&&(y<2||y>13)&&(x===0||x===w-1||y===0||y===15||((x===1||x===w-2)&&(y===1||y===14))),b=x===0||x===w-1||y===0||y===15;if(e){if((x===1||x===w-2)&&(y===1||y===14))im.set(x,y,INK);continue}im.set(x,y,b?INK:y===14?S:P)}const c=w>>1;for(const[dx,y,k]of[[-2,15,1],[-1,15,0],[0,15,0],[1,15,0],[2,15,1],[-2,16,1],[-1,16,0],[0,16,0],[1,16,1],[-1,17,1],[0,17,0],[1,17,1],[0,18,1]])im.set(c+dx,y,k?INK:P);const W=rows[0].length;rows.forEach((r,j)=>[...r].forEach((q,i)=>{if(q==='#')im.set(i+((w-W)>>1),j+3,INK)}));put(key,.5,im,w/2,10.5)};
bubble('humeur_surprise',17,['.##.','.##.','.##.','.##.','.##.','....','.##.','.##.']);
bubble('humeur_rire',29,['#..........#.......','#.....##...#.....##.','#....#..#..#....#..#','###..####..###..####','#..#.#.....#..#.#...','#..#.#..#..#..#.#..#','#..#..##...#..#..##.']);
bubble('humeur_peur',21,['.............','..#...#...#..','.#.#.#.#.#.#.','#...#...#...#','.............','.#.#.#.#.#.#.','.............']);
ascii('fantome',.5,`......kkkkk......
....kkwwwwwkk....
...kwwwwwwwwwk...
..kwwwwwwwwwwwk..
..kwwwwwwwwwwwk..
.kwwkkwwwwkkwwwk.
.kwwkvkwwkvkwwwk.
.kwwkkwwwwkkwwwk.
.kwwwwwwwwwwwwwk.
.kwwwwwkkwwwwwlk.
.kwwwwwkkwwwwllk.
.kwwwwwwwwwwwllk.
.kwwwwwwwwwwlllk.
.kwwwwwwwwwwlllk.
.kwwwkwwwwkwwllk.
.kwwk.kwwk.kwlk..
..kk...kk...kk...`,{w:'#ebe0ff',l:'#8a74c2',v:'#cd96ff'});
ascii('bolt',.5,`...oooo...
..owwwwo..
.owwwwwwo.
owwwwwwwwo
owwwwwwwwo
owwwwwwwwo
owwwwwwwwo
.owwwwwwo.
..owwwwo..
...oooo...`,{o:'#d8d0e4',w:'#ffffff'});
ascii('chunk',.5,`.ooo..
owwwo.
owwwwo
owwwwo
.owwo.
..oo..`,{o:'#b8b0c4',w:'#ffffff'});
if(wanted('chiffres')){const S='abcdef bc abged abgcd fgbc afgcd afgedc abc abcdefg abcfgd'.split(' '),Z=15,H=23,im=new Img(Z*10,H),set=new Set();
 // Des traits de deux pixels aux coins cassés, comme sur les vieux compteurs.
 S.forEach((q,n)=>{const X=n*Z+4,Y=5,on=(x,y)=>set.add(`${X+x},${Y+y}`),bar=(x,y,w,h)=>{for(let j=0;j<h;j++)for(let i=0;i<w;i++)on(x+i,y+j)};if(n===1){bar(3,0,2,13);bar(2,1,1,2);bar(1,2,1,1);bar(1,11,6,2);return}for(const c of q)({a:()=>bar(1,0,5,2),b:()=>bar(5,1,2,5),c:()=>bar(5,7,2,5),d:()=>bar(1,11,5,2),e:()=>bar(0,7,2,5),f:()=>bar(0,1,2,5),g:()=>bar(1,5,5,2)})[c]();for(const[a,b,x,y]of[['b','c',5,6],['e','f',0,6]])if(q.includes(a)&&q.includes(b))bar(x,y,2,1)});
 for(const k of set){const[x,y]=k.split(',').map(Number);for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)if(!set.has(`${x+i},${y+j}`))im.set(x+i,y+j,INK)}for(const k of set){const[x,y]=k.split(',').map(Number);im.set(x,y,y>13?hex('#dcd4e4'):hex('#ffffff'))}put('chiffres',.5,im,im.w/2,H/2)}

// ---- Lumières et ciels : des paliers francs, jamais de fondu.
const W=[255,255,255],steps=(v,n)=>max(0,floor(v*n+.0001))/n;
draw('lueur_blanche',.5,64,64,(i,j,x,y)=>{const d=hypot(x,y)/32,a=steps((1-d)**1.5,6);return a>0?[W,round(a*225)]:null},{soft:false});
draw('halo',.5,110,110,(i,j,x,y)=>{const d=hypot(x,y)/55,a=steps((1-d)**1.4,6);return a>0?[hex('#ffe08a'),round(a*150)]:null},{soft:false});
draw('lueur',.5,56,28,(i,j,x,y)=>{const d=hypot(x/28,y/14),a=steps(1-d,5);return d<1?[a>.55?W:hex('#a8d8ff'),round(60+a*170)]:null},{soft:false});
draw('shadow',.5,24,12,(i,j,x,y)=>{const d=hypot(x/12,y/6);return d<1?[hex('#120b18'),d>.8?70:110]:null},{soft:false});
draw('ombre_nuage',.5,400,190,(i,j,X,Y)=>{const x=X/2.66,y=Y/2.66;const d=min(...[[-32,4,36],[4,-6,44],[40,6,30]].map(([a,b,r])=>hypot((x-a)/r,(y-b)/(r*.6))));return d<1?[hex('#1a1640'),d>.86?50:d>.7?80:110]:null},{soft:false});
draw('flaque_pluie',.5,56,30,(i,j,x,y)=>{const d=min(hypot((x+3)/23,y/10.5),hypot((x-12)/13,(y-3)/7));if(d>1)return null;return[hex(d>.86?'#6d8ba5':hypot((x+9)/8,(y+4)/2)<1?'#c8dbe8':abs(y-2+x*.1)<1&&abs(x+2)<7?'#93a8c6':'#2f4470'),d>.86?170:150]},{soft:false});
draw('rai',0,190,340,(i,j)=>{const u=(i-20-(340-j)*.36)/46,f=1-j/340;if(u<0||u>1)return null;const b=u<.16||u>.84?.3:u<.3||u>.7?.6:1,a=steps(b*f+grain(i,j)*.12,5);return a>0?[hex('#fff0b4'),round(a*190)]:null},{soft:false});
const puffs=(l,x,y)=>l.some(([a,b,r])=>hypot(x-a,(y-b)*1.15)<r);
draw('nuage_loin',.5,240,96,(i,j,x,y)=>{const A=[[-86,16,20],[-60,4,27],[-24,-8,33],[14,-12,35],[50,0,28],[84,14,20]],low=y>22+sin(i*.13)*3;if(!puffs(A,x,y)||(y>14&&y+grain(i,j)*26>30)||low&&y>34)return null;const hi=puffs(A.map(([a,b,r])=>[a-5,b-6,r*.8]),x,y),mid=puffs(A.map(([a,b,r])=>[a-1,b-3,r*.92]),x,y);return[hex(hi?'#ffffff':mid?'#cfcbe0':'#9f9abf')]},{soft:false});
ascii('etoile_loin',.5,`...w...
...w...
...w...
wwwwwww
...w...
...w...
...w...`,{w:'#ffffff'});
draw('rideau_aurore',.5,250,128,(i,j)=>{const c=i>>1,k=.45+.35*sin(c*.13)+.3*sin(c*.41+1)+(hash(c,3)-.5)*.35,top=22+12*sin(c*.09)+hash(c,7)*12,v=(j-top)/(122-top+6*sin(c*.2)),e=sin(i/249*PI);if(v<0||v>1||k<.1)return null;const a=steps((v<.8?v/.8:(1-v)*5)*k*e+grain(i,j)*.1,6);return a>0?[hex(v>.62?'#7cf5c4':v>.36?'#78b8f0':'#a47cf0'),round(a*215)]:null},{soft:false});
draw('banc_brume',.5,256,100,(i,j,x,y)=>{const n=noise(i*.03,j*.11,3)*.7+noise(i*.09,j*.24,5)*.3,d=hypot(x/128,y/50),a=steps((1-d)*1.3*(.35+n)+grain(i,j)*.08,5);return a>0?[W,round(a*140)]:null},{soft:false});

// ---- Planche
const D=only?new URL('file:///'+process.argv[3].replaceAll('\\','/')+'/'):new URL('../../src/dragon/',import.meta.url);
for(const q of out){if(q.key==='chiffres')continue;const{w,h}=q.im;let l=w,r=0,t=h,b=0,cut=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(q.im.d[(y*w+x)*4+3]){l=min(l,x);r=max(r,x);t=min(t,y);b=max(b,y);if((x===0||y===0||x===w-1||y===h-1)&&!q.soft&&q.im.dep)cut=1}if(cut)console.log('touche le bord :',q.key);q.im=q.im.crop(l,t,r-l+1,b-t+1);q.ox-=l;q.oy-=t}
out.sort((a,b)=>b.im.h-a.im.h);const WIDE=1024;let X=0,Y=0,row=0;const pos=out.map(({im})=>{if(X+im.w>WIDE){X=0;Y+=row;row=0}const p=[X,Y];X+=im.w+1;row=max(row,im.h+1);return p}),all=new Img(WIDE,Y+row),meta={};
out.forEach((q,i)=>{all.draw(q.im,...pos[i]);meta[q.key]=[...pos[i],q.im.w,q.im.h,q.ox,q.oy,+q.x.toFixed(4),+q.y.toFixed(4)]});
if(only){const bg=new Img(WIDE,all.h);bg.rect(0,0,WIDE,all.h,[58,52,80]);bg.draw(all,0,0);bg.save(new URL('essai.png',D))}else{all.save(new URL('images/objets.png',D));fs.writeFileSync(new URL('objets.json',D),JSON.stringify(meta))}
console.log(out.length,'dessins',all.w+'x'+all.h);
