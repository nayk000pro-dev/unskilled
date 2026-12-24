// Rendu pixel art isométrique 2:1 : volumes -> rampes de couleurs -> contour.
import zlib from 'node:zlib'; import fs from 'node:fs';
export const S2=Math.SQRT1_2, INK=[18,11,24];
const F=[-0.866*S2,-0.866*S2,-0.5], R=[S2,-S2,0], U=[-0.5*S2,-0.5*S2,0.866];
export const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const ramp=(...a)=>a.map(hex);
// Rampes, du plus sombre au plus clair. Le dernier ton sert au liseré de lune.
export const M={
 skin:ramp('#4a2536','#7d4147','#b56f5c','#dc9f7c','#f3cda4'),
 steel:ramp('#1c1b2e','#34384f','#59627c','#8b98ae','#c9d6df'),
 dsteel:ramp('#14121f','#262538','#3d3f57','#5f657f','#98a3b8'),
 gold:ramp('#3a2030','#6f4031','#a8733a','#d9ae55','#f8e6a0'),
 leather:ramp('#21141f','#3c2430','#5e3b3c','#865a4a','#b3856a'),
 brown:ramp('#1c1220','#33202c','#523538','#785346','#a07a5e'),
 red:ramp('#260a1e','#4d1029','#861c35','#bb3444','#e8716a'),
 blood:ramp('#1e0919','#3c0d25','#651630','#93263f','#c74f5c'),
 teal:ramp('#0d1c2b','#16384a','#22606a','#3f9288','#86cfae'),
 blue:ramp('#10122e','#1d2556','#2f4486','#4d77b8','#92c0e6'),
 violet:ramp('#160d2a','#2c1a4c','#4b2f78','#7650a8','#b390dc'),
 lilac:ramp('#2b1d4d','#523f86','#8a74c2','#bba9ea','#ebe0ff'),
 night:ramp('#0c0a18','#17142a','#262342','#3c395f','#666590'),
 bone:ramp('#33283a','#665560','#9f8e85','#d0c2a6','#f3ebcf'),
 white:ramp('#34395c','#5f6d94','#93a8c6','#c8dbe8','#f6fcff'),
 ice:ramp('#142a52','#23558a','#3f8fbd','#7fcbe2','#e0fbff'),
 green:ramp('#0e1a1e','#183329','#2b5636','#4d8148','#90b768'),
 moss:ramp('#12161c','#212b28','#374333','#566044','#828a5f'),
 thorn:ramp('#1d1026','#3d1a35','#6d2645','#a4405a','#dd7f83'),
 stone:ramp('#17131f','#2b2637','#454052','#686273','#9a939d'),
 bstone:ramp('#141a30','#26344f','#415877','#6d8ba5','#b4d0dc'),
 basalt:ramp('#110d18','#201a28','#352b3a','#514451','#7d6c74'),
 wood:ramp('#170f1a','#2c1c26','#482f32','#6a4a40','#927058'),
 sand:ramp('#2c1f30','#4f3841','#7d5d56','#a98872','#d6bd98'),
 coral:ramp('#1a1030','#3a1a4c','#6d2c68','#a94e86','#e594b2'),
 mole:ramp('#130e1c','#251c2e','#3d3042','#5d4c5a','#8d7a80'),
 egg:ramp('#231533','#45264f','#77426f','#ae6d90','#e5abb9'),
 // matières lumineuses
 eBlue:ramp('#2350c8','#3f9bf5','#74dcff','#c8faff','#ffffff'), eViolet:ramp('#6a2bd0','#a05af0','#cd96ff','#eed6ff','#ffffff'),
 eOrange:ramp('#a04414','#e07a2c','#ffb45c','#ffe6b0','#ffffff'), eGreen:ramp('#1f8a4a','#4ccf5a','#a2f268','#e4ffa8','#ffffff'), eRed:ramp('#a01040','#e0305a','#ff6d88','#ffc0c8','#ffffff'),
 eGold:ramp('#b87820','#f0c040','#ffe880','#fff8c8','#ffffff'), eWhite:ramp('#9fb0e0','#cfe0ff','#f0f8ff','#ffffff','#ffffff'), pit:ramp('#0a0612','#0a0612','#120a1e','#1c1029','#2a183a'),
};
const GLOW=new Set(['eBlue','eViolet','eGreen','eRed','eGold','eWhite','eOrange']);
export const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16-.5);
export const hash=(x,y,z=0)=>{let h=(x*374761393+y*668265263+z*1274126177)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296};
export const noise=(x,y,z=0)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),s=t=>t*t*(3-2*t),a=s(x-X),b=s(y-Y),c=s(z-Z),l=(p,q,t)=>p+(q-p)*t;const f=k=>l(l(hash(X,Y,k),hash(X+1,Y,k),a),l(hash(X,Y+1,k),hash(X+1,Y+1,k),a),b);return l(f(Z),f(Z+1),c)};
export const rng=s=>()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296};
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),norm=a=>mul(a,1/(len(a)||1)),lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
export {sub,add,mul,dot,cross,len,norm,lerp};
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
/** Un modèle : avant = +x, gauche = +y, haut = +z. Une unité = un pixel. */
export class Model{
 constructor(){this.p=[];this.g=0;this.k=0;this.xf=null}
 group(k=0){this.g++;this.k=k;return this}
 with(fn,body){const o=this.xf;this.xf=o?q=>o(fn(q)):fn;body();this.xf=o;return this}
 t(p){return this.xf?this.xf(p):p}
 cone(a,b,r1,r2,mat,o={}){a=this.t(a);b=this.t(b);this.p.push({y:0,a,b,r1,r2:r2??r1,mat,g:this.g,k:this.k,c:lerp(a,b,.5),R:len(sub(a,b))/2+Math.max(r1,r2??r1),...o});return this}
 ball(c,r,mat,o={}){return this.cone(c,add(c,[0,0,.01]),r,r,mat,o)}
 axes(ax){const O=this.t([0,0,0]);return ax.map(v=>norm(sub(this.t(v),O)))}
 oval(c,r,mat,o={}){this.p.push({y:1,ax:this.axes(o.ax??[[1,0,0],[0,1,0],[0,0,1]]),c:this.t(c),r,mat,g:this.g,k:this.k,R:Math.max(...r),...o,ax2:0});return this}
 box(c,h,mat,o={}){this.p.push({...o,y:2,ax:this.axes(o.ax??[[1,0,0],[0,1,0],[0,0,1]]),c:this.t(c),h,rd:o.rd??.6,mat,g:this.g,k:this.k,R:len(h)+1});return this}
 tri(a,b,c,th,mat,o={}){a=this.t(a);b=this.t(b);c=this.t(c);const m=mul(add(add(a,b),c),1/3);this.p.push({y:3,a,b,d:c,th,mat,g:this.g,k:this.k,c:m,R:Math.max(len(sub(a,m)),len(sub(b,m)),len(sub(c,m)))+th,n:cross(sub(b,a),sub(a,c)),...o});return this}
 cyl(a,b,r,mat,o={}){a=this.t(a);b=this.t(b);this.p.push({y:4,a,b,r,L:len(sub(b,a)),u:norm(sub(b,a)),mat,g:this.g,k:this.k,c:lerp(a,b,.5),R:len(sub(a,b))/2+r,...o});return this}
}
function sd(q,x,y,z){
 switch(q.y){
 case 0:{const a=q.a,b=q.b,X=x-a[0],Y=y-a[1],Z=z-a[2],bx=b[0]-a[0],by=b[1]-a[1],bz=b[2]-a[2],h=clamp((X*bx+Y*by+Z*bz)/(bx*bx+by*by+bz*bz),0,1);const dx=X-bx*h,dy=Y-by*h,dz=Z-bz*h;return Math.sqrt(dx*dx+dy*dy+dz*dz)-(q.r1+(q.r2-q.r1)*h)}
 case 1:{const X=x-q.c[0],Y=y-q.c[1],Z=z-q.c[2],A=q.ax,r=q.r;const u=(X*A[0][0]+Y*A[0][1]+Z*A[0][2])/r[0],v=(X*A[1][0]+Y*A[1][1]+Z*A[1][2])/r[1],w=(X*A[2][0]+Y*A[2][1]+Z*A[2][2])/r[2];const k0=Math.sqrt(u*u+v*v+w*w),k1=Math.sqrt(u*u/r[0]/r[0]+v*v/r[1]/r[1]+w*w/r[2]/r[2]);return k1<1e-6?-Math.min(...r):k0*(k0-1)/k1}
 case 2:{const X=x-q.c[0],Y=y-q.c[1],Z=z-q.c[2],A=q.ax,h=q.h,rd=q.rd;const u=Math.abs(X*A[0][0]+Y*A[0][1]+Z*A[0][2])-h[0]+rd,v=Math.abs(X*A[1][0]+Y*A[1][1]+Z*A[1][2])-h[1]+rd,w=Math.abs(X*A[2][0]+Y*A[2][1]+Z*A[2][2])-h[2]+rd;const U=Math.max(u,0),V=Math.max(v,0),W=Math.max(w,0);return Math.sqrt(U*U+V*V+W*W)+Math.min(Math.max(u,v,w),0)-rd}
 case 3:{const p=[x,y,z],ba=sub(q.b,q.a),pa=sub(p,q.a),cb=sub(q.d,q.b),pb=sub(p,q.b),ac=sub(q.a,q.d),pc=sub(p,q.d),n=q.n;const s=(e,pp)=>Math.sign(dot(cross(e,n),pp));const e=(ed,pp)=>{const v=sub(mul(ed,clamp(dot(ed,pp)/dot(ed,ed),0,1)),pp);return dot(v,v)};return Math.sqrt(s(ba,pa)+s(cb,pb)+s(ac,pc)<2?Math.min(e(ba,pa),e(cb,pb),e(ac,pc)):dot(n,pa)**2/dot(n,n))-q.th}
 case 4:{const X=x-q.a[0],Y=y-q.a[1],Z=z-q.a[2],u=q.u,h=X*u[0]+Y*u[1]+Z*u[2],r=Math.sqrt(Math.max(0,X*X+Y*Y+Z*Z-h*h)),a=r-q.r,b=Math.abs(h-q.L/2)-q.L/2;return Math.min(Math.max(a,b),0)+Math.hypot(Math.max(a,0),Math.max(b,0))}
 }}
let hit=null;
function field(ps,x,y,z){let best=1e9,g=-1,cur=1e9,cm=1e9,cp=null;hit=null;
 for(let i=0;i<ps.length;i++){const q=ps[i];if(q.g!==g){if(cur<best){best=cur;hit=cp}g=q.g;cur=1e9;cm=1e9}
  const d=sd(q,x,y,z);if(d<cm){cm=d;cp=q}
  if(q.k>0&&cur<1e8){const h=Math.max(q.k-Math.abs(cur-d),0)/q.k;cur=Math.min(cur,d)-h*h*q.k*.25}else if(d<cur)cur=d}
 if(cur<best){best=cur;hit=cp}return best}
const cam=(r,u,t)=>norm(add(add(mul(R,r),mul(U,u)),mul(F,-t)));
export class Img{constructor(w,h){this.w=w;this.h=h;this.d=new Uint8ClampedArray(w*h*4)}
 set(x,y,c,a=255){x|=0;y|=0;if(x<0||y<0||x>=this.w||y>=this.h)return;const i=(y*this.w+x)*4;this.d[i]=c[0];this.d[i+1]=c[1];this.d[i+2]=c[2];this.d[i+3]=a}
 get(x,y){if(x<0||y<0||x>=this.w||y>=this.h)return null;const i=(y*this.w+x)*4;return this.d[i+3]?[this.d[i],this.d[i+1],this.d[i+2],this.d[i+3]]:null}
 draw(o,X,Y,flip=false){X=Math.round(X);Y=Math.round(Y);for(let y=0;y<o.h;y++)for(let x=0;x<o.w;x++){const i=(y*o.w+(flip?o.w-1-x:x))*4,a=o.d[i+3];if(!a)continue;const tx=X+x,ty=Y+y;if(tx<0||ty<0||tx>=this.w||ty>=this.h)continue;const j=(ty*this.w+tx)*4;if(a===255){this.d[j]=o.d[i];this.d[j+1]=o.d[i+1];this.d[j+2]=o.d[i+2];this.d[j+3]=255}else{const k=a/255;for(let c=0;c<3;c++)this.d[j+c]=o.d[i+c]*k+this.d[j+c]*(1-k);this.d[j+3]=Math.max(this.d[j+3],a)}}return this}
 rect(x,y,w,h,c,a){for(let j=0;j<h;j++)for(let i=0;i<w;i++)this.set(x+i,y+j,c,a);return this}
 crop(x,y,w,h){const o=new Img(w,h);for(let j=0;j<h;j++)for(let i=0;i<w;i++){const c=this.get(x+i,y+j);if(c)o.set(i,j,c,c[3])}return o}
 up(k){const o=new Img(this.w*k,this.h*k);for(let y=0;y<o.h;y++)for(let x=0;x<o.w;x++){const c=this.get(x/k|0,y/k|0);if(c)o.set(x,y,c,c[3])}return o}
 png(){const raw=Buffer.alloc((this.w*4+1)*this.h);for(let y=0;y<this.h;y++)Buffer.from(this.d.buffer,y*this.w*4,this.w*4).copy(raw,y*(this.w*4+1)+1);const ch=(t,d)=>{const b=Buffer.concat([Buffer.from(t),d]),l=Buffer.alloc(4),c=Buffer.alloc(4);l.writeUInt32BE(d.length);c.writeUInt32BE(zlib.crc32(b)>>>0);return Buffer.concat([l,b,c])};const H=Buffer.alloc(13);H.writeUInt32BE(this.w);H.writeUInt32BE(this.h,4);H[8]=8;H[9]=6;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',H),ch('IDAT',zlib.deflateSync(raw,{level:9})),ch('IEND',Buffer.alloc(0))])}
 save(f){fs.writeFileSync(f,this.png());return this}}
/** Rend un modèle dans un cadre w×h, l'origine du sol au point (ox,oy). */
export function render(m,w,h,ox,oy,o={}){
 const yaw=(o.yaw??0)*Math.PI/180,c=Math.cos(yaw),s=Math.sin(yaw),sc=o.scale??1,rot=p=>[(p[0]*c-p[1]*s)*sc,(p[0]*s+p[1]*c)*sc,p[2]*sc],rv=p=>[p[0]*c-p[1]*s,p[0]*s+p[1]*c,p[2]];
 const ps=m.p.map(q=>{const r={...q,c:rot(q.c),R:q.R*sc,k:q.k*sc};for(const f of['a','b','d'])if(q[f])r[f]=rot(q[f]);if(q.ax)r.ax=q.ax.map(rv);if(q.u)r.u=rv(q.u);if(q.n)r.n=rv(q.n);for(const f of['r1','r2','th','L','rd'])if(q[f]!==undefined)r[f]=q[f]*sc;if(q.y===4)r.r=q.r*sc;else if(q.r)r.r=q.r.map(v=>v*sc);if(q.h)r.h=q.h.map(v=>v*sc);return r}).sort((a,b)=>a.g-b.g);
 const L=cam(...(o.light??[-.62,.62,.48])),B=cam(...(o.back??[.75,.45,-.5])),N=w*h,dep=new Float32Array(N).fill(1e9),idx=new Int8Array(N).fill(-1),mat=new Array(N),grp=new Int16Array(N).fill(-1);
 const far=o.far??220;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const X=x+.5-ox,Y=y+.5-oy,O=[R[0]*X-U[0]*Y-F[0]*far,R[1]*X-U[1]*Y-F[1]*far,-U[2]*Y-F[2]*far];
  const near=[];let t0=1e9,t1=-1e9;for(const q of ps){const v=sub(q.c,O),t=dot(v,F),d2=dot(v,v)-t*t,RR=q.R+q.k+1;if(d2<RR*RR){near.push(q);if(t-RR<t0)t0=t-RR;if(t+RR>t1)t1=t+RR}}
  if(!near.length)continue;let t=t0,ok=false;for(let i=0;i<90&&t<t1;i++){const d=field(near,O[0]+F[0]*t,O[1]+F[1]*t,O[2]+F[2]*t);if(d<.08){ok=true;break}t+=d*.85}
  if(!ok)continue;const P=[O[0]+F[0]*t,O[1]+F[1]*t,O[2]+F[2]*t];if(P[2]<-.6&&!o.under)continue;field(near,...P);const q=hit,i=y*w+x,e=.35;
  const n=norm([field(near,P[0]+e,P[1],P[2])-field(near,P[0]-e,P[1],P[2]),field(near,P[0],P[1]+e,P[2])-field(near,P[0],P[1]-e,P[2]),field(near,P[0],P[1],P[2]+e)-field(near,P[0],P[1],P[2]-e)]);
  dep[i]=t;mat[i]=q.mat;grp[i]=q.g;
  if(GLOW.has(q.mat)){idx[i]=clamp(Math.floor(-dot(n,F)*4.6+(q.lit??0)),0,4);continue}
  let v=dot(n,L)*.5+.5;v=v*v*.95+.1;
  let sh=1;const s0=add(P,mul(n,1.1));for(let j=1,st=1.5;j<14&&st<34*sc;j++){const d=field(ps,s0[0]+L[0]*st,s0[1]+L[1]*st,s0[2]+L[2]*st);if(d<.15){sh=.62;break}st+=Math.max(d,1)}
  const ao=clamp(field(ps,P[0]+n[0]*3,P[1]+n[1]*3,P[2]+n[2]*3)/3,0,1);v=v*sh*(.6+.4*ao);
  if(q.tex){const a=q.c,T=q.tex,l=[(P[0]-a[0])/sc,(P[1]-a[1])/sc,(P[2]-a[2])/sc];
   if(T==='scale'){const a1=Math.floor((l[0]*c+l[1]*s)/2.2+l[2]/2.4),b1=Math.floor((-l[0]*s+l[1]*c)/2.2-l[2]/2.4);v+=(hash(a1,b1)-.5)*.2}
   else if(T==='rough')v+=(noise(l[0]*.45+9,l[1]*.45,l[2]*.45)-.5)*.5;
   else if(T==='fur')v+=(noise((l[0]+l[1])*.9,(l[0]-l[1])*.9,l[2]*.25)-.5)*.5;
   else if(T==='wood')v+=(noise(l[0]*1.4,l[1]*1.4,l[2]*.16)-.5)*.55;
   else if(T==='cloth')v+=(noise(l[0]*.7,l[1]*.7,l[2]*.12)-.5)*.34;
   else if(T==='shingle'){const H=q.row??6.5,row=Math.floor(P[2]/H),u=(Math.abs(n[0])>Math.abs(n[1])?P[1]:P[0])/(H*1.25)+(row&1)*.5,fu=u-Math.floor(u),fz=P[2]/H-row,lip=.2+Math.abs(fu-.5)**2*2;v+=(hash(Math.floor(u),row,5)-.5)*.16;if(fz<lip-.02)v-=.34;else if(fz<lip+.2)v+=.13}
   else if(T==='brick'){const row=Math.floor(P[2]/6),u=(Math.abs(n[0])>Math.abs(n[1])?P[1]:P[0])/(q.bw??11)+(row&1)*.5;const fz=P[2]/6-row,fu=u-Math.floor(u);if(Math.abs(n[2])<.6){v+=(hash(q.bw?(Math.floor(u)%4+4)%4:Math.floor(u),row,3)-.5)*.24;if(fz<.17||fu<.1)v-=.26;else if(fz>.8)v+=.1}else v+=(noise(P[0]*.25,P[1]*.25)-.5)*.3}}
  const rim=dot(n,B);let k=Math.floor(v*4.6+BAYER[(y&3)*4+(x&3)]*(o.dither??.32));k=clamp(k,0,3);if(rim>.62&&sh===1||v>.93)k=4;else if(rim>.45&&k<2)k++;
  if(q.dim)k=Math.max(0,k-q.dim);idx[i]=k}
 // Pixels isolés effacés : la forme reste lisible.
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=y*w+x;if(idx[i]<0||GLOW.has(mat[i]))continue;const nb=[i-1,i+1,i-w,i+w].filter(j=>mat[j]===mat[i]);if(nb.length>2&&nb.every(j=>idx[j]!==idx[i])){const v=nb.map(j=>idx[j]).sort();idx[i]=v[1]}}
 const im=new Img(w,h);im.dep=dep;const tint=o.tint;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(idx[i]<0){if(o.line===false)continue;let near=null,gl=false;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const X=x+a,Y=y+b;if(X<0||Y<0||X>=w||Y>=h)continue;const j=Y*w+X;if(idx[j]>=0){near=mat[j];if(GLOW.has(near))gl=true}}if(near)im.set(x,y,gl?lerp(M[near][0],INK,.55):lerp(M[near][0],INK,.7));continue}
  let k=idx[i],col;if(!GLOW.has(mat[i])){for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const X=x+a,Y=y+b;if(X<0||Y<0||X>=w||Y>=h)continue;const j=Y*w+X;if(idx[j]>=0&&dep[i]-dep[j]>(o.edge??2.2)*sc&&grp[j]!==grp[i]){k=0;break}if(idx[j]>=0&&dep[i]-dep[j]>6*sc){k=0;break}}}
  col=M[mat[i]][k];if(tint&&!GLOW.has(mat[i]))col=tint(col,k,x,y);im.set(x,y,col)}
 return im}
export function sheet(list,cols,pad=4,bg=[52,46,66]){const w=Math.max(...list.map(i=>i.w))+pad,h=Math.max(...list.map(i=>i.h))+pad,o=new Img(w*cols+pad,h*Math.ceil(list.length/cols)+pad);if(bg)o.rect(0,0,o.w,o.h,bg);list.forEach((im,i)=>o.draw(im,pad+(i%cols)*w+((w-pad-im.w)>>1),pad+(i/cols|0)*h+(h-pad-im.h)));return o}
export function strip(list){const o=new Img(list[0].w*list.length,list[0].h);list.forEach((im,i)=>o.draw(im,i*list[0].w,0));return o}
