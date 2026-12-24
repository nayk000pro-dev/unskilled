// Sorts, tirs et effets : `node outils/dessins/sorts.mjs` refait la planche. Une image par chose, dessinée à la taille d'un pixel sur deux.
import fs from 'node:fs';import {Img,Model,render,M,BAYER,hash,noise,hex,INK} from './px.mjs';
const R=(...a)=>a.map(hex),T=Math.PI*2,{cos,sin,hypot,abs,floor,sqrt,min,max,round,atan2}=Math;
const C={ink:R('#12123a','#23265f','#3d4194','#7f84e6','#e6deff'),night:R('#0f0820','#1f1040','#3a2470','#7a5cc0','#e9dcff'),fire:R('#a04a18','#e8962c','#ffcf4a','#fff0a0','#ffffff'),wind:R('#17605c','#35a08c','#7fdcc0','#c8fff0','#ffffff'),
 danger:R('#5a0f08','#a82408','#ff5a1f','#ff9a4a','#ffd9a0'),ice:R('#1d4a86','#3f8fd0','#7fd6f7','#c8f5ff','#ffffff'),poison:R('#1c3a18','#3f7a26','#7cc23a','#bff070','#f2ffd0'),bolt:R('#3a2a90','#6a5ae0','#ffe27a','#fff6b8','#ffffff'),
 bone:R('#4a3a40','#8a7468','#c9b496','#efe2bf','#fffbe8'),steel:R('#23243a','#4b5472','#8494b0','#c4d2e2','#ffffff'),dust:R('#6b6070','#988c94','#c4b8b4','#e6dccc','#fffaf0'),grey:R('#5a5a66','#8e8e9a','#c0c0c8','#e8e8ee','#ffffff'),leaf:R('#15301f','#2b5c36','#5a9a48','#a4d468','#e8ffb0'),paper:R('#5a4a55','#a08a78','#dcc9a0','#f6ebcb','#fffdf0')};
M.encre=C.ink;M.vent=C.wind;M.os=C.bone;M.nuit=C.night;
const LILAC=hex('#d8ccff'),GLOWN=hex('#d7c2ff');
const inside=(p,x,y)=>{let k=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[c,d]=p[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)k=!k}return k};
/** Masque : liste de polygones, disques [x,y,r] ou fonctions. */
const mask=(w,h,...s)=>{const m=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(const q of s)if(typeof q==='function'?q(x+.5,y+.5):Array.isArray(q[0])?inside(q,x+.5,y+.5):hypot(x+.5-q[0],y+.5-q[1])<q[2]){m[y*w+x]=1;break}return{m,w,h}};
const line=(pts,r0,r1=r0)=>(x,y)=>{for(let i=1;i<pts.length;i++){const[a,b]=pts[i-1],[c,d]=pts[i],u=max(0,min(1,((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2||1))),k=(i-1+u)/(pts.length-1);if(hypot(x-a-(c-a)*u,y-b-(d-b)*u)<r0+(r1-r0)*k)return true}return false};
/** Volume : le bord sombre, le côté de la lune clair. */
function relief(im,{m,w,h},ramp,o={}){const D=new Float32Array(w*h),far=o.deep??5;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(m[y*w+x]){let d=far;for(let j=-far;j<=far;j++)for(let i=-far;i<=far;i++){const X=x+i,Y=y+j;if(X<0||Y<0||X>=w||Y>=h||!m[Y*w+X])d=min(d,hypot(i,j))}D[y*w+x]=d}
 const g=(x,y)=>x<0||y<0||x>=w||y>=h?0:D[y*w+x];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(m[y*w+x]){const gx=g(x+1,y)-g(x-1,y)+(g(x+1,y+1)-g(x-1,y-1))*.5,gy=g(x,y+1)-g(x,y-1)+(g(x+1,y+1)-g(x-1,y-1))*.5,d=D[y*w+x]/far;
  let v=o.glow?d*3.6+(o.lift??.6):1.9+(o.lift??0)+(gx*.55+gy*.75)*.55+d*(o.body??.4);v+=BAYER[(y&3)*4+(x&3)]*(o.dither??.7);im.set(x,y,ramp[max(0,min(4,floor(v)))],o.alpha??255)}return im}
const rim=(im,c,a=255)=>{const add=[];for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++)if(!im.get(x,y)&&(im.get(x-1,y)||im.get(x+1,y)||im.get(x,y-1)||im.get(x,y+1)))add.push([x,y]);for(const[x,y]of add)im.set(x,y,c,a);return im};
const paint=(im,f)=>{for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){const c=f(x+.5,y+.5,x,y);if(c)im.set(x,y,c[0],c[1]??255)}return im};
const flat=(im,q,c,a)=>{for(let y=0;y<q.h;y++)for(let x=0;x<q.w;x++)if(q.m[y*q.w+x])im.set(x,y,c,a);return im};
const rot=(pts,a,cx,cy,sx=1,sy=1)=>pts.map(([x,y])=>[cx+(x*cos(a)*sx-y*sin(a)*sy),cy+(x*sin(a)*sx+y*cos(a)*sy)]);
/** Courbe lisse fermée par des points. */
const soft=(p,n=6)=>{const o=[];for(let i=0;i<p.length;i++){const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length],d=p[(i+2)%p.length];for(let k=0;k<n;k++){const t=k/n,f=j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t);o.push([f(0),f(1)])}}return o};
const out=[];
const whirl=(im,n)=>{const S=Math.ceil(hypot(im.w,im.h))|1;return Array.from({length:n},(_,i)=>{const a=i/n*T,o=new Img(S,S);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const X=x+.5-S/2,Y=y+.5-S/2,c=im.get(floor(X*cos(a)+Y*sin(a)+im.w/2),floor(-X*sin(a)+Y*cos(a)+im.h/2));if(c)o.set(x,y,c,c[3])}return o})};
const add=(key,frames,{spin,...o}={})=>out.push({key,frames:spin>1?whirl(frames,spin):[].concat(frames),...o,...(spin?{turn:'ecran'}:{})});
const turns=(n,f)=>Array.from({length:n},(_,i)=>f(i/n*T,i));
const N=32;
// ---- Tisse-Vent
const arrow=(big)=>turns(N,a=>{const m=new Model(),k=big?1.35:1;m.group().cyl([-12*k,0,0],[7*k,0,0],big?1.1:.75,'os');m.group();for(const s of[-1,1])m.tri([-13*k,0,0],[-6*k,0,0],[-14*k,s*3.4*k,2.2*k],.35,'vent');m.tri([-13*k,0,0],[-6*k,0,0],[-14*k,0,-3.4*k],.35,'vent');
 m.group().cone([7*k,0,0],[14*k,0,0],2.4*k,.2,big?'eGold':'steel');m.group();for(const s of[-1,1])m.tri([10*k,0,0],[6*k,0,0],[5*k,s*4*k,0],.4,'gold');
 const S=big?56:40,im=render(m,S,S,S/2,S/2,{yaw:a*180/Math.PI,under:true});
 if(big){const vx=cos(a)-sin(a),vy=(cos(a)+sin(a))/2,L=hypot(vx,vy),ux=vx/L,uy=vy/L;for(let i=0;i<46;i++){const q=i/46,al=(q-.62)*44*L,of=sin(q*15)*(6-q*3);const x=S/2+ux*al-uy*of,y=S/2+uy*al+ux*of;if(!im.get(x|0,y|0))im.set(x,y,C.wind[q>.5?3:2])}}
 return im});
add('fleche',arrow(false),{turn:'sol'});add('fleche_forte',arrow(true),{turn:'sol'});
add('fleche_plantee',turns(N,a=>{const m=new Model();m.group().cyl([-9,0,0],[3,0,0],.75,'os');m.group();for(const s of[-1,1])m.tri([-10,0,0],[-4,0,0],[-11,s*3.2,2],.35,'vent');m.tri([-10,0,0],[-4,0,0],[-11,0,-3.2],.35,'vent');return render(m,28,28,14,14,{yaw:a*180/Math.PI,under:true})}),{turn:'sol'});
const beam=(S,L,W)=>(a)=>{const im=new Img(S,S);return paint(im,(x,y)=>{const X=(x-S/2)*cos(a)+(y-S/2)*sin(a),Y=abs(-(x-S/2)*sin(a)+(y-S/2)*cos(a)),k=(X+L)/L/2;if(k<0||k>1)return null;const w=W*sin(Math.PI*k)**1.5;return Y<w*.42?[C.fire[4]]:Y<w*.75?[C.fire[3]]:Y<w?[C.fire[2]]:null})};
const half=(n,f)=>Array.from({length:n},(_,i)=>f(i/n*Math.PI));
add('trait',half(20,beam(66,31,2.6)),{turn:'ecran',half:1,big:['trait_long',2.2]});add('trait_long',half(28,beam(136,66,3.4)),{turn:'ecran',half:1});
{const im=new Img(38,24),rx=15.5,ry=7,cx=19,cy=14;// Piège : une mâchoire de dragon ouverte.
 const teeth=(front)=>{for(let i=0;i<14;i++){const a=i/14*T+.2,y=sin(a);if((y>0)!==front)continue;const x0=cx+cos(a)*rx,y0=cy+y*ry,lean=-cos(a)*2.2;relief(im,mask(38,24,[[x0-1.7,y0+.5],[x0+1.7,y0+.5],[x0+lean,y0-6.5]]),C.bone,{lift:.6});}};
 teeth(false);relief(im,mask(38,24,(x,y)=>{const d=hypot((x-cx)/rx,(y-cy)/ry);return d>.86&&d<1.12}),M.wood,{lift:.5,deep:2});relief(im,mask(38,24,[cx,cy,3.4]),C.wind,{glow:1,lift:1});teeth(true);rim(im,INK);add('piege',im)}
{const im=new Img(9,42);flat(im,mask(9,42,line([[4.5,8],[4.5,32]],.8)),C.bone[3]);relief(im,mask(9,42,[[4.5,41],[2,33],[7,33]]),C.fire,{glow:1,lift:2,deep:2});for(const s of[-1,1])flat(im,mask(9,42,[[4.5,12],[4.5+s*3.6,4],[4.5+s*3.6,1],[4.5,7]]),C.wind[s<0?3:2]);add('fleche_chute',rim(im,INK))}
// ---- Encrière
const comet=(a)=>{const S=30,im=new Img(S,S),c=S/2;const p=rot(soft([[-13,0],[-6,-2.6],[-9,-4.6],[0,-4.4],[6,-4.6],[10,-1.6],[10,1.8],[5,4.8],[-2,3.8],[-7,5],[-5,2]]),a,c,c);relief(im,mask(S,S,p),C.ink,{lift:-.3});rim(im,LILAC);
 const e=rot([[5,-1.4],[7,1]],a,c,c);im.set(e[0][0],e[0][1],[255,255,255]);im.set(e[1][0],e[1][1],[255,255,255]);im.set(e[0][0]-cos(a),e[0][1]-sin(a),[255,255,255]);return im};
add('goutte',turns(N,comet),{turn:'ecran'});
const P=(x,y,z=0)=>[(x-y)/2,(x+y)/4-z/2];
/** Lame courbe posée au sol, haute de `z`, dans la direction a. */
const crest=(a,ramp,edge,o)=>{const W=60,H=54,im=new Img(W,H),cx=30,cy=31;const w=(f,s,z)=>{const[X,Y]=P(f*cos(a)-s*sin(a),f*sin(a)+s*cos(a),z);return[cx+X,cy+Y]};const n=40,cells=[];
 for(const[off,len,hi]of o.rows)for(let i=0;i<=n*2;i++){const t=i/n-1,s=t*len,f=off-t*t*len*.55,h=hi*(1-t*t)**.6*(.75+.45*noise(i*.35,off*.3+7));cells.push([f,s,h,1-abs(t)])}
 cells.map(q=>({q,y:w(q[0],q[1],0)[1]})).sort((p,q)=>p.y-q.y).forEach(({q:[f,s,h,k]})=>{const b=w(f,s,0),t=w(f-h*.25,s,h),L=max(1,round(b[1]-t[1]));for(let i=0;i<=L;i++){const u=i/L,v=(o.glow?4.6-u*4.2:3-u*2.6)+BAYER[((b[1]-i)&3)*4+(b[0]&3)]*.8+(k-.5)*.6;im.set(b[0]+(t[0]-b[0])*u,b[1]-i,ramp[max(0,min(4,floor(v)))])}});
 return rim(im,edge)};
add('sillon',turns(N,a=>crest(a,C.fire,hex('#6a2a12'),{glow:1,rows:[[8,32,26],[-6,22,16]]})),{turn:'sol'});
add('rature',turns(N,a=>crest(a,C.ink,LILAC,{rows:[[10,34,18],[-3,30,15],[-16,24,11]]})),{turn:'sol'});
{const W=66,H=35,im=paint(new Img(W,H),(x,y,X,Y)=>{const u=(x-W/2)/29,v=(y-H/2)/14.6,r=hypot(u,v),a=atan2(v,u);if(r>1.04)return null;const L=C.ink[4],l=C.ink[3];
  if(r>.94)return[L];if(r>.7&&r<.77)return[l];if(r>.8&&r<.91&&abs(((a/T*12+12)%1)-.5)<.16)return[L];
  const eye=abs(v)*1.25+u*u*1.9;if(eye<.62&&eye>.47)return[L];if(eye<=.47&&abs(u)<.09+.02*(1-abs(v)))return[[255,255,255]];if(eye<=.47&&r<.33)return[C.ink[3]];
  return[C.ink[(X+Y)%2&&r<.7?1:0],r<.7?205:225]});add('rune',im)}
{const m=new Model();// Gribouillis : un dragonnet d'encre.
 m.group(1.5).oval([-1,0,6],[5.4,4,4.4],'encre').cone([3,0,8],[6,0,12],2.6,2.6,'encre').oval([7.4,0,13],[4,3.4,3.2],'encre').cone([9.5,0,12.2],[12.4,0,11.6],1.9,1.2,'encre').cone([-5,0,5.5],[-10,0,4],2.2,1.2,'encre').cone([-10,0,4],[-13,0,8],1.2,.3,'encre');
 for(const s of[-1,1]){m.group().cone([6,s*2.2,15.4],[3.6,s*3.6,19.5],1,.2,'lilac').cone([2,s*2.6,3],[2.8,s*2.8,.6],1.4,1.4,'encre').cone([-4,s*2.8,3],[-4,s*3,.6],1.5,1.4,'encre');m.group().tri([-1,s*2,9.5],[-6,s*9,17],[-7,s*3,9],.5,'violet').tri([-1,s*2,9.5],[-6,s*9,17],[1,s*8,13.5],.5,'violet');m.group().ball([9.6,s*2.1,14],1.25,'eWhite')}
 const im=render(m,29,29,14.5,26,{yaw:-20});paint(im,(x,y,X,Y)=>{const c=im.get(X,Y);return c&&c[0]===INK[0]&&c[1]===INK[1]?[LILAC]:null});add('gribouillis',im)}
{const W=65,H=115,im=new Img(W,H),mid=y=>32+sin(y*.075+.6)*4*(1-y/H),wid=y=>y>84?8+(y-84)**1.55*.11:9-(84-y)*.028;// Geyser : un dragon d'encre jaillit du sol.
 const body=mask(W,H,(x,y)=>y>30&&y<111&&abs(x-mid(y))<wid(y)+1.3*sin(y*.55),soft([[24,38],[20,27],[24,17],[33,13],[41,17],[52,20],[60,26],[50,27],[43,28],[52,33],[57,37],[46,38],[40,42],[32,44]]),[[27,18],[17,4],[33,14]],[[33,15],[31,2],[39,17]],[[23,28],[10,22],[23,34]],[[23,40],[8,38],[24,48]],[[24,54],[10,55],[25,62]],[[25,68],[12,72],[26,78]],[10,100,3],[56,98,2.6],[5,92,1.8],[60,88,1.7],(x,y)=>hypot((x-32)/27,(y-108)/6)<1);
 relief(im,body,C.ink,{deep:6,lift:-.35,body:.6});flat(im,mask(W,H,(x,y)=>y>46&&y<106&&abs(x-mid(y)+2.5)<1.6+1.2*sin(y*.3)),C.ink[3]);flat(im,mask(W,H,(x,y)=>y>50&&y<100&&abs(x-mid(y)+3)<.8),C.ink[4]);flat(im,mask(W,H,[[37,22],[43,23],[39,25]]),[255,255,255]);
 for(const x of[47,51,55])flat(im,mask(W,H,[[x,27],[x+2.2,27],[x+1,31]]),[255,255,255]);rim(im,LILAC);add('geyser',im)}
{const W=90,H=48,im=new Img(W,H);relief(im,mask(W,H,(x,y)=>{const u=(x-45)/37,v=(y-24)/18.5,a=atan2(v,u);return hypot(u,v)<.72+.2*noise(cos(a)*3+5,sin(a)*3+5)+.16*max(0,sin(a*7+1))**3},[9,33,2],[80,15,2.4],[73,40,1.8],[14,12,1.6]),C.ink.map((c,i)=>i>2?C.ink[2]:c),{lift:-.7,body:.2,deep:4});add('tache',im)}
{const G=[[[8,15],[8,2],[8,8],[3,2],[8,8],[13,2]],[[4,15],[12,8],[8,2],[4,8],[12,15]],[[5,15],[5,2],[5,5],[12,8],[5,12]],[[11,2],[5,6],[11,10],[5,15]]];
 G.forEach((g,i)=>{const im=new Img(17,17);flat(im,mask(17,17,line(g.map(([x,y])=>[x+.5,y+.5]),1.05)),C.ink[4]);rim(im,C.ink[2]);add('glyphe'+i,im,{spin:1})})}
{const im=new Img(15,18);relief(im,mask(15,18,[[1.5,3],[12,1],[13.6,15],[10,16],[8,17.2],[3,16.6]]),C.paper,{lift:.9});for(const y of[5,8,11,14])for(let x=4;x<11;x++)if(hash(x,y)<.75)im.set(x,y,C.ink[2]);rim(im,INK);add('page',im,{spin:16})}
{const im=new Img(10,13);relief(im,mask(10,13,soft([[5,1.4],[8.6,7],[7.6,11],[5,12],[2.2,11],[1.4,7]])),C.ink,{lift:.2,deep:3});rim(im,C.ink[0]);im.set(3,7,[255,255,255]);add('encre_fx',im,{spin:16})}
// ---- Faucheuse
const blade=(c,a,S)=>{const h=rot([[-6,15],[7,-12]],a,S/2,S/2),b=rot(soft([[8,-13],[-2,-15],[-10,-10],[-15,1],[-9,-5],[-1,-8],[8,-8]],5),a,S/2,S/2),im=new Img(S,S);relief(im,mask(S,S,line(h,1.3)),c.map((_,i)=>C.night[min(3,i)]),{lift:.6,deep:2});relief(im,mask(S,S,b),c,{lift:-.2,deep:3});const e=rot([[5,-14],[-3,-14],[-9.5,-9],[-13.4,-3]],a,S/2,S/2);flat(im,mask(S,S,line(e,.65)),[255,255,255]);return rim(im,GLOWN)};
add('faux_ombre',turns(24,a=>blade(C.night,a,40)),{turn:'ecran'});
{const im=new Img(14,17);relief(im,mask(14,17,soft([[7.6,.8],[9.4,5],[12.4,8],[12,14],[7,16],[2,14],[1.8,8],[5,6]])),C.night,{lift:-.2,deep:4});rim(im,GLOWN);for(const x of[4,8]){im.set(x,10,[255,255,255]);im.set(x,11,[255,255,255]);im.set(x+1,10,[255,255,255])}add('ombre',im)}
add('main_noire',turns(N,a=>{const S=44,im=new Img(S,S),q=p=>rot(p,a,S/2,S/2);// Une serre de dragon.
 relief(im,mask(S,S,q(soft([[-16,-5],[-8,-7],[1,-7],[5,-2],[5,3],[0,7],[-8,6],[-16,5]],4)),line(q([[2,-6],[10,-11],[17,-8]]),2.4,1.1),line(q([[4,-1],[13,-2],[19,2]]),2.4,1.1),line(q([[3,4],[11,7],[16,12]]),2.4,1.1),line(q([[-3,6],[1,12],[7,14]]),2.2,1)),C.night,{lift:-.1,deep:4});
 for(const g of[[[14,-10],[20,-5]],[[16,0],[21,5]],[[14,9],[17,15]],[[4,13],[10,15]]])flat(im,mask(S,S,line(q(g),1,.5)),[255,255,255]);return rim(im,GLOWN)}),{turn:'ecran'});
{const im=new Img(13,10);relief(im,mask(13,10,[[1,6],[4,2],[8,1.5],[12,2.6],[8.6,4.6],[10.6,8],[6,6.8]]),C.night,{lift:.3,deep:3});rim(im,C.night[3]);add('lambeau',im,{spin:16})}
{const W=45,H=28,im=paint(new Img(W,H),(x,y,X,Y)=>{let v=0;for(const[a,b,r]of[[14,16,11],[25,12,12],[33,17,10]])v=max(v,1-hypot(x-a,(y-b)*1.15)/r);if(v<=0||v+BAYER[(Y&3)*4+(X&3)]*.9<.22)return null;return[v>.55?C.night[2]:C.night[1],190]});add('brume',im)}
// ---- Briselame et communs
for(const[S,key]of[[48,'eclat'],[88,'eclat_grand']]){const z=S/48,im=paint(new Img(S,S),(x,y)=>{const X=(x-S/2)/z,Y=(y-S/2)/z,r=hypot(X,Y),a=atan2(Y,X);const s=a/T*16+16,i=floor(s+.5)%16,d=abs(s-floor(s+.5)),L=i%2?8:i%4?16:23,w=(i%4?1.9:2.6)*(1-r/L)**.8,side=d*T/16*r;if(r<L&&side<w*.5)return[C.fire[4]];if(r<L&&side<w)return[C.fire[r<L*.6?3:2]];if(r<6.5)return[C.fire[r<5?4:3]];return null});add(key,im,{spin:1,...(z===1?{small:['brillant',.45],big:['eclat_grand',1.83]}:{})})}
{const im=new Img(20,20);relief(im,mask(20,20,[8,11,6.6],[13,8.6,5.4],[13,13.5,4]),C.dust,{lift:.2,deep:5});add('poussiere',im)}
{const W=75,H=38,im=new Img(W,H);const arms=[[.2,31],[1.15,24],[2.1,32],[3,27],[3.9,33],[4.75,23],[5.55,31]].map(([a,r],i)=>{const p=[[W/2,H/2]];for(let k=1;k<=5;k++){const q=a+(hash(i,k)-.5)*.75;p.push([W/2+cos(q)*r*k/5,H/2+sin(q)*r*k/5*.5])}return p});
 for(const[w,c]of[[2.6,hex('#1a0f18')],[1.5,C.fire[0]],[1,C.fire[1]],[.6,C.fire[3]]])flat(im,mask(W,H,...arms.map(p=>line(p,w,w*.35))),c);flat(im,mask(W,H,(x,y)=>hypot((x-W/2)/6,(y-H/2)/3)<1),C.fire[3]);add('fissure',im)}
{const S=13,im=paint(new Img(S,S),(x,y)=>{const X=abs(x-6.5),Y=abs(y-6.5);return X*Y<1.1&&X+Y<6?[X+Y<2.2?[255,255,255]:C.fire[3]]:null});add('brillant',rim(im,C.fire[0]))}
{const im=new Img(13,7);relief(im,mask(13,7,[[1.5,4.6],[4.4,1.4],[11.6,2.6],[8.4,5.8]]),C.bone,{lift:.4,deep:2});rim(im,INK);add('copeau',im,{spin:16})}
{const im=new Img(14,9);relief(im,mask(14,9,soft([[1.6,4.6],[6,1.4],[12.4,4],[7,7.6]])),C.leaf,{lift:.3,deep:3});for(let x=3;x<11;x++)im.set(x,4,C.leaf[4]);rim(im,INK);add('feuille_fx',im,{spin:16})}
{const im=new Img(18,9);relief(im,mask(18,9,soft([[1.5,5.6],[7,1.6],[16.4,2.4],[12.6,6.6],[7,7.4]])),[C.wind[1],C.wind[2],C.wind[3],hex('#f4fff9'),[255,255,255]],{lift:.9,deep:3});for(let x=2;x<14;x++)im.set(x,round(5.6-x*.17),C.wind[1]);rim(im,C.wind[0]);add('plume_claire',im,{spin:16})}
{const im=new Img(6,6);relief(im,mask(6,6,[[1,2],[3.6,1],[5.2,3],[4,5.2],[1.4,4.6]]),C.grey,{lift:1,deep:2});add('chunk',rim(im,INK))}
add('bolt',rim(relief(new Img(10,10),mask(10,10,[5,5,3.2]),C.fire,{glow:1,lift:1,deep:3}),C.fire[0]));
{const W=48,H=46,im=new Img(W,H);// Pouvoir de Bernard : une carapace d'écailles de dragon.
 const q=mask(W,H,soft([[3,43],[2,26],[9,11],[24,3],[39,11],[46,26],[45,43],[24,45]]));relief(im,q,M.coral,{deep:9,body:1,lift:.1});for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(q.m[y*W+x]){const r=floor(y/6),u=((x+(r&1)*4)%8)-4,v=y%6;const e=v-(5.2-u*u*.24);if(abs(e)<.7){const c=im.get(x,y);im.set(x,y,c.slice(0,3).map(z=>z*.55))}}
 for(const[x,y,s]of[[24,4,1],[14,8,-1],[34,8,1]])relief(im,mask(W,H,[[x-3,y+3],[x+3,y+3],[x+s*2,y-4]]),C.bone,{lift:.6});add('coquille_heros',rim(im,INK))}
// ---- Tirs ennemis et éléments
for(const[t,c]of[['',C.danger],['_cold',C.ice],['_lightning',C.bolt],['_poison',C.poison]])add('boulet'+t,turns(8,a=>{const S=20,im=new Img(S,S),q=mask(S,S,[10,10,7]);relief(im,q,C.danger,{lift:.2,deep:6,body:.8});
 for(let y=0;y<S;y++)for(let x=0;x<S;x++)if(q.m[y*S+x]){const u=(x-9.5)*cos(a+.8)+(y-9.5)*sin(a+.8);if(((u+20)%5)<1.7)im.set(x,y,C.danger[1])}
 if(t)relief(im,mask(S,S,[10,10,3.6]),c,{glow:1,lift:1.6,deep:4});rim(im,C.danger[0]);for(let i=0;i<5;i++){const b=a+i/5*T;im.set(10+cos(b)*8.6,10+sin(b)*8.6,C.danger[3])}return im}),{turn:'ecran'});
{const sg=(k,c,q,W=28,H=20)=>{const im=new Img(W,H);flat(im,q,c[3]);for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(im.get(x,y)&&!im.get(x,y-1))im.set(x,y,c[4]);rim(im,INK);add(k,im)};
 sg('signe_cold',C.ice,mask(28,20,...[0,1,2].flatMap(i=>{const a=i*Math.PI/3,x=cos(a)*10,y=sin(a)*6.6,o=[line([[14-x,10-y],[14+x,10+y]],.95)];for(const s of[-1,1])for(const t of[-.7,.7])o.push(line([[14+s*x*.58,10+s*y*.58],[14+s*x*.58+s*cos(a+t)*3.4,10+s*y*.58+s*sin(a+t)*2.4]],.7));return o})));
 sg('signe_lightning',C.bolt,mask(28,20,[[18,1.5],[9,11],[13.6,11],[10,18.5],[19.4,8.4],[14.6,8.4]]));
 sg('signe_poison',C.poison,mask(28,20,(x,y)=>hypot(x-14,(y-8.5)*1.1)<6.6&&!(hypot(x-11.4,y-8.6)<1.7||hypot(x-16.6,y-8.6)<1.7),(x,y)=>y>=13&&y<18&&x>10.6&&x<17.4&&!(x>12.4&&x<13.4&&y>15)&&!(x>14.8&&x<15.8&&y>15)))}
{const W=45,H=50,im=new Img(W,H),q=mask(W,H,[[6,46],[2.5,23],[12,7],[25,2.5],[38,10],[43,27],[38,46.5],[22,48]]);paint(im,(x,y,X,Y)=>{if(!q.m[Y*W+X])return null;const f=x<17-(y-7)*.08?1:x-17>(y-20)*.9&&y<20?3:2;return[C.ice[f],(X+Y)%2?120:150]});for(const p of[[[12,7],[17,20],[2.5,23]],[[17,20],[38,10]],[[17,20],[14,47]],[[31,24],[34,34]],[[25,30],[27,37]]])flat(im,mask(W,H,line(p,.75)),C.ice[4]);add('glace',rim(im,C.ice[4]))}
{const W=23,H=45,im=new Img(W,H);relief(im,mask(W,H,[[3,42],[2,30],[6,24],[11,2],[16,19],[21,31],[19.5,43]]),C.ice,{deep:6});flat(im,mask(W,H,[[11,6],[8,26],[10,40],[12.5,24]]),C.ice[4]);add('pic_glace',rim(im,INK))}
{const W=100,H=55,im=paint(new Img(W,H),(x,y,X,Y)=>{const u=(x-50)/47,v=(y-27.5)/24.5,r=hypot(u,v),a=atan2(v,u),s=a/T*14+14,d=abs(s-floor(s)-.5)*2,L=.62+.38*(1-d)*(floor(s)%2?.7:1);if(r>L)return null;const branch=abs(((a/T*8+8.5)%1)-.5)*r*6;return r>L-.06?[C.ice[4],230]:branch<.13?[C.ice[4],210]:[C.ice[(X+Y)%2?3:2],r>.5?110:150]});add('givre_sol',im)}
{const W=85,H=50,im=new Img(W,H),q=mask(W,H,(x,y)=>{const u=(x-42.5)/39,v=(y-25)/22,a=atan2(v,u);return hypot(u,v)<.86+sin(a*5)*.09+sin(a*3+1)*.05});relief(im,q,C.poison,{alpha:190,lift:-.6,deep:4,body:.5});for(const[x,y,r]of[[30,20,3.4],[52,29,4.2],[46,16,2.2],[25,31,1.8]]){flat(im,mask(W,H,(X,Y)=>{const d=hypot(X-x,Y-y);return d<r&&d>r-1.1}),C.poison[3]);im.set(x-1,y-1,[255,255,255])}add('flaque_poison',rim(im,C.poison[0],220))}
{const im=new Img(17,17);flat(im,mask(17,17,line([[11,2],[5.5,8.5],[10.5,8.5],[6,15]],1.05)),C.bolt[3]);add('etincelle',rim(im,C.bolt[0]),{spin:8})}
{const im=new Img(45,45);relief(im,mask(45,45,[22,23,12],[13,20,8],[31,17,8.5],[30,29,9],[17,31,8],[22,12,7]),C.poison,{deep:7,body:.8,lift:-.2});add('nuage',rim(im,C.poison[0]))}
{const im=new Img(9,17);relief(im,mask(9,17,[[4.5,.8],[8,6.5],[4.5,16],[1,6.5]]),C.ice,{lift:.8,deep:3});add('cristal',rim(im,C.ice[0]))}
{const im=new Img(11,11);relief(im,mask(11,11,[5.5,5.5,4]),C.poison,{lift:.2,deep:4});rim(im,C.poison[0]);im.set(4,3,[255,255,255]);im.set(3,4,[255,255,255]);add('bulle',im)}
{const W=24,H=29,im=new Img(W,H);// Bombe d'élite : un œuf de dragon prêt à éclore.
 const q=mask(W,H,soft([[12,6],[18,11],[21,19],[18,26],[12,28],[6,26],[3,19],[6,11]]));relief(im,q,[hex('#2a1020'),hex('#5c1a22'),hex('#96301f'),hex('#cf5a2a'),hex('#ffa85a')],{deep:7,body:.7,lift:-.1});for(const p of[[[12,8],[9,13],[14,17],[10,22],[13,27]],[[14,17],[19,15]],[[9,13],[5,15]],[[10,22],[5,23]]])flat(im,mask(W,H,line(p,.8,.5)),C.fire[3]);rim(im,INK);relief(im,mask(W,H,soft([[12,.6],[14.4,3.6],[13.4,6.6],[10.6,6.6],[9.6,3.8]])),C.fire,{glow:1,lift:1,deep:3});add('bombe',im)}
for(const old of[0,1]){const W=22,H=27,im=new Img(W,H);relief(im,mask(W,H,soft([[3,4.4],[11,1.4],[19,4.4],[18.4,15],[11,25.4],[3.6,15]],5)),C.steel,{deep:5,lift:old?-.5:.1});for(let y=5;y<23;y++)im.set(11,y,C.steel[old?1:4]);for(const[x,y]of[[6,6],[15,6],[11,21]])im.set(x,y,hex('#d9ae55'));if(old)flat(im,mask(W,H,line([[15,3],[11,9],[15,12],[9.6,18],[11.6,24]],.9)),INK);add(old?'plaque_usee':'plaque',rim(im,INK))}
// ---- Planche
// Ces images montrent une vraie portée : leur taille ne s'arrondit pas.
const FREE=new Set(['givre_sol','flaque_poison','tache','fissure','rune','piege','glace','rature','sillon','boulet','boulet_cold','boulet_lightning','boulet_poison']);
const W=2048;let x=0,y=0,row=0;const meta={},put=[];for(const q of out.sort((a,b)=>b.frames[0].h-a.frames[0].h)){const{w,h}=q.frames[0],at=[];for(const f of q.frames){if(x+w>W){x=0;y+=row;row=0}at.push(x,y);put.push([f,x,y]);x+=w+1;row=max(row,h+1)}meta[q.key]={w,h,at,...(q.turn?{turn:q.turn}:{}),...(q.half?{half:1}:{}),...(q.small?{small:q.small}:{}),...(q.big?{big:q.big}:{}),...(FREE.has(q.key)?{free:1}:{})}}
const sheet=new Img(W,y+row);for(const[f,X,Y]of put)sheet.draw(f,X,Y);const D=new URL('../../src/dragon/',import.meta.url);sheet.save(new URL('images/sorts.png',D));fs.writeFileSync(new URL('sorts.json',D),JSON.stringify(meta));
console.log(out.length,'images',sheet.w+'x'+sheet.h);
