// Refuge, villageois, animaux et portraits : `node outils/dessins/village.mjs` refait la planche et ses repères.
import fs from 'node:fs';import {Model,render,Img,M,INK,hex,lerp,add,noise,BAYER,hash} from './px.mjs';
import {human,dragon} from './modeles.mjs';import {flame,FOES} from './creatures.mjs';
const {sqrt,sin,cos,PI,max,min,abs,floor}=Math,TAU=PI*2,out=[],only=process.argv[2]?.split(',');
/** `at` : hauteur du point d'appui dans l'image du jeu. */
const put=(key,at,frames,ox,oy)=>out.push({key,at,frames,ox,oy});
const pic=(key,at,w,h,oy,f,o={})=>{if(only&&!only.some(k=>key.startsWith(k)))return;const m=new Model();f(m);put(key,at,[render(m,w,h,w/2,oy,o)],w/2,oy)};
/** Vue de face : x vers la droite de l'écran, y vers nous. */
const FACE={yaw:-45};
const rope=(m,a,b,sag,mat='bone',r=.6)=>{let p=a;for(let i=1;i<=10;i++){const u=i/10,n=add(lerp(a,b,u),[0,0,-sag*4*u*(1-u)]);m.cone(p,n,r,r,mat);p=n}};
const curve=(a,b,sag,u)=>add(lerp(a,b,u),[0,0,-sag*4*u*(1-u)]);

// ---- Villageois
const brow=(m,z,mat,tilt=0)=>{m.group();for(const s of[-1,1])m.cone([4.6,s*.9,z+1.9-tilt],[4.2,s*3,z+2+tilt],.55,.4,mat)};
const nose=(m,z,mat='skin')=>{m.group();m.oval([5,0,z-1.1],[1,.8,.9],mat)};
const stache=(m,z,mat)=>{m.group(1);for(const s of[-1,1])m.cone([5,s*.6,z-2.3],[4,s*3.4,z-3],1,.4,mat)};
const beard=(m,z,mat,l=8)=>{m.group(1.4);for(const s of[-1,0,1])m.cone([3.4,s*2,z-2.6],[4.4,s*1.4,z-2.6-l+abs(s)*2],2.1,.6,mat,{tex:'fur'})};
const locks=(m,z,mat,n=9,r=5)=>{m.group(1.3);m.oval([-1.4,0,z+2],[4.7,5,4.4],mat,{tex:'fur'});for(let i=0;i<n;i++){const a=.8+i/(n-1)*(TAU-1.6);m.cone([cos(a)*3.4-.6,sin(a)*3.8,z+3],[cos(a)*r-1,sin(a)*(r+.6),z-1+sin(i*3)*1.6],2,.8,mat)}};
const brim=(m,z,mat,r=8,top=4.4,h=4,band)=>{m.group();m.cyl([0,0,z+2.6],[-.2,0,z+3.6],r,mat);m.group();m.cyl([0,0,z+3],[-.4,0,z+3+h],top,mat);if(band){m.group();m.cyl([0,0,z+3.6],[0,0,z+4.8],top+.4,band)}};
const horns=(m,z,k=1)=>{for(const s of[-1,1]){m.group(.5);m.cone([.5,s*3,z+3.4],[-1.5,s*5.4*k,z+6.5*k],1.2,.8,'bone');m.cone([-1.5,s*5.4*k,z+6.5*k],[.6,s*5.6*k,z+9.6*k],.8,.25,'bone')}};
const apron=(mat,k=1)=>m=>{m.group(.6);m.box([4.7,0,4.5],[.8,3.4*k,4.6],mat,{tex:'cloth'});m.box([4.9,0,-3],[.8,3.9*k,4],mat,{tex:'cloth'})};
const calm={r:[3.2,-7,1.5],l:[3.2,7,1.5]},still=o=>o.walk==null?()=>calm:undefined;
const FOLK={
 npc_forge:o=>human({...o,cloth:'violet',arm:'skin',leg:'dsteel',boot:'leather',glove:'leather',hand:'skin',belt:'leather',plate:null,big:1.02,face:(m,z)=>{brow(m,z,'brown',.8);nose(m,z);m.group();m.oval([4.4,2.9,z-1.4],[.5,1,.6],'brown')},hat:(m,z)=>{m.group(1);m.oval([-.6,0,z+2.4],[5.3,5.2,4],'blue',{tex:'cloth'});m.cone([-4,1,z+1.6],[-8,3,z-1],1.6,.6,'blue');m.cone([-4,-1,z+1.6],[-8,-1,z],1.5,.5,'blue');m.group();m.cone([-3.6,0,z],[-5.6,0,z-7],2.2,1,'brown',{tex:'fur'});horns(m,z,.8)},pose:()=>({r:[5.6,-6.6,4.4],l:[4.6,7.4,2]}),gear:m=>{apron('leather',1.1)(m);m.group();for(const s of[-1,1])m.oval([0,s*6.6,11.4],[3,2.8,2.4],'dsteel')}}),
 npc_jardin:o=>human({...o,robe:true,cloth:'green',arm:'green',leg:'brown',boot:'leather',belt:'wood',antlers:true,face:(m,z)=>{brow(m,z,'white',-.5);nose(m,z)},hat:(m,z)=>{locks(m,z,'white',10,5.8);m.group();m.oval([1,0,z+7.4],[2.6,1.6,1],'green');m.cone([1,0,z+6.6],[0,2,z+8.6],.9,.3,'green')},pose:()=>({r:[4.4,-7,2],l:[7,5.6,6]}),gear:(m,r,l)=>{m.group();m.ball(add(l,[1.4,0,2.6]),2.7,'eViolet',{lit:-.8});m.cyl(add(l,[1.4,0,4.6]),add(l,[1.4,0,7.4]),1,'bone');beard(m,17,'white',3)}}),
 npc_tour:o=>human({...o,cloth:'teal',arm:'teal',leg:'brown',boot:'leather',cape:'dsteel',face:(m,z)=>{for(const s of[-1,1]){m.group();m.oval([4.9,s*2.2,z+.3],[.9,2,2],'white');m.group();m.cyl([4.6,s*2.2,z+.3],[5.2,s*2.2,z+.3],2.4,'gold');m.group();m.cyl([5.1,s*2.2,z+.3],[5.8,s*2.2,z+.3],1.7,'white');m.group();m.ball([6,s*1.9,z+.2],.75,'pit')}nose(m,z);stache(m,z,'brown')},hat:(m,z)=>brim(m,z,'leather',7.6,4.7,3.4,'gold'),pose:()=>({r:[5.4,-4.4,5.6],l:[5.4,4.4,5]}),gear:(m,r,l)=>{m.group();m.cyl([6.8,-6.5,5.5],[6.8,6.5,6.5],1.8,'bone');m.group();m.cyl([6.8,-1,5.9],[6.8,.6,6.1],2.1,'blood')}}),
 folk_margote:o=>human({...o,robe:true,cloth:'brown',arm:'leather',leg:'brown',boot:'leather',face:(m,z)=>{brow(m,z,'violet');nose(m,z)},hat:(m,z)=>{m.group(1);m.oval([-1.6,0,z+1.6],[4.6,4.9,4.4],'violet',{tex:'fur'});m.ball([-1.8,0,z+7],2.7,'violet',{tex:'fur'});m.group();m.cone([-1.4,-4,z+7.4],[-2,4,z+8],.5,.4,'bone')},pose:still(o),gear:apron('white')}),
 folk_anselme:o=>human({...o,beast:'moss',eye:'eGold',tail:'moss',cloth:'teal',arm:'bone',leg:'brown',boot:'leather',hand:'moss',hat:(m,z)=>brim(m,z+.6,'sand',8.6,4.3,3.6,'thorn'),pose:still(o)}),
 folk_prune:o=>human({...o,big:.78,robe:true,cloth:'egg',arm:'egg',leg:'white',boot:'leather',face:(m,z)=>nose(m,z),hat:(m,z)=>{m.group(1);m.oval([-1.2,0,z+2],[4.7,4.9,4],'gold',{tex:'fur'});for(const s of[-1,1]){m.group(1);m.oval([-1,s*6,z],[2.2,2.3,3.4],'gold',{tex:'fur'});m.group();m.ball([-.6,s*5,z+2.4],1.2,'violet')}},pose:still(o),gear:m=>{m.group();m.ball([5.2,0,6],1.3,'eGold')}}),
 folk_gedeon:o=>human({...o,cloth:'stone',arm:'moss',leg:'brown',boot:'leather',face:(m,z)=>{brow(m,z,'white');nose(m,z)},hat:(m,z)=>{beard(m,z,'white',9);m.group(1);m.oval([-2.4,0,z],[3.4,4.8,3.6],'white',{tex:'fur'});m.group(1);m.oval([-.3,0,z+3.6],[5.2,5.2,2.8],'moss',{tex:'cloth'});m.box([4.4,0,z+2.8],[1.8,3.4,.7],'moss')},pose:o.walk==null?()=>({r:[6,-6.4,4],l:[3,7,1.5]}):undefined,gear:(m,r)=>{m.group();m.cone(add(r,[.4,0,5]),add(r,[.4,-.4,-15]),.9,.8,'wood');m.cone(add(r,[.4,0,5]),add(r,[3.4,0,6]),1,.7,'bone')}}),
 folk_celeste:o=>human({...o,robe:true,cloth:'blue',arm:'blue',leg:'night',boot:'night',belt:'lilac',hood:'blue',cape:'blue',face:Object.assign((m,z)=>{nose(m,z)},{}),hat:(m,z)=>{m.group();m.ball([3.4,0,z+5.6],1.3,'eGold');m.group(1);for(const s of[-1,1])m.cone([3.2,s*2.4,z+3.4],[3,s*3.8,z-4],1.2,.7,'lilac')},pose:o.walk==null?()=>({r:[5,-6.6,5],l:[4,6.4,2]}):undefined,gear:(m,r)=>{m.group();m.cyl(add(r,[1,0,-4.4]),add(r,[1,0,-1]),1.9,'eGold',{lit:-.6});m.group();m.cyl(add(r,[1,0,-1]),add(r,[1,0,0]),2.4,'dsteel');m.cyl(add(r,[1,0,-5.4]),add(r,[1,0,-4.4]),2.4,'dsteel')}}),
 folk_barnabe:o=>human({...o,cloth:'bone',arm:'bone',leg:'dsteel',boot:'leather',belt:'thorn',face:(m,z)=>{nose(m,z);stache(m,z,'brown')},hat:(m,z)=>{m.group();m.cyl([-.4,0,z+2.4],[-.4,0,z+5.6],4.9,'white');m.group(1.2);for(let i=0;i<6;i++){const a=i/6*TAU;m.ball([cos(a)*2.9-.6,sin(a)*3.2,z+7.6],2.8,'white')}m.ball([-.6,0,z+9],3,'white')},pose:still(o),gear:m=>{m.group(1);m.oval([1.8,0,4],[4.6,5.4,5],'bone',{tex:'cloth'});m.group();m.cyl([0,0,11.6],[0,0,13.4],4.2,'thorn')}}),
 folk_josephine:o=>human({...o,cloth:'blood',arm:'blood',leg:'brown',boot:'leather',glove:'blue',hand:'blue',belt:'leather',face:(m,z)=>{m.group();m.oval([5.1,0,z-1],[1,1,1],'thorn')},hat:(m,z)=>{m.group(1.2);for(let i=0;i<11;i++){const a=i/11*TAU;m.ball([1.4,cos(a)*4.9,z+sin(a)*5.1],1.9,'white',{tex:'fur'})}m.oval([-2.2,0,z],[4.4,5.3,5.4],'blood');m.group(1);m.oval([-.6,0,z+4.4],[4.4,4.6,3.2],'blue');m.ball([-1.4,0,z+8.4],2,'white',{tex:'fur'});m.group(1);m.cyl([0,0,z-6.4],[.4,0,z-3.6],4.9,'gold');m.cone([4,2.6,z-5],[5,3.4,z-12],1.7,1.4,'gold')},pose:o.walk==null?()=>({r:[5.6,-3.4,6],l:[5.8,3.4,5]}):undefined}),
 folk_marcel:o=>human({...o,cloth:'teal',arm:'teal',leg:'sand',boot:'skin',glove:'skin',hand:'skin',face:(m,z)=>{m.group();m.oval([5.1,0,z-1],[1,1,.9],'thorn');for(const s of[-1,1])m.oval([4.2,s*3,z-1.6],[.6,.9,.6],'thorn')},hat:(m,z)=>{brim(m,z,'bone',6.9,4.7,3.2,'egg');for(const s of[-1,1]){m.group();m.oval([4.6,s*2,z+4.6],[.9,1.8,1.3],'night')}},pose:still(o),gear:m=>{m.group(1);for(let i=0;i<14;i++){const a=i/14*TAU,b=(i+1)/14*TAU;m.cone([cos(a)*7,sin(a)*8,-.6],[cos(b)*7,sin(b)*8,-.6],2.6,2.6,i%4<2?'gold':'bone')}m.group(1);m.cone([7,2,1],[9.4,2,6],1.7,1.5,'gold');m.oval([10.6,2,6.6],[2.6,1.8,1.7],'gold');for(const s of[-1,1])m.cone([9.4,2+s,7.6],[8,2+s*2,10],.6,.2,'bone')}}),
 folk_basile:o=>human({...o,cloth:'violet',arm:'bone',leg:'dsteel',boot:'leather',cape:'violet',belt:'gold',face:(m,z)=>{brow(m,z,'brown');nose(m,z);m.group();m.cone([5,0,z-3.4],[4.4,0,z-6],1.2,.3,'brown')},hat:(m,z)=>{m.group(1);m.oval([-1.8,0,z+.6],[4.2,4.9,4.4],'brown',{tex:'fur'});m.group(1);m.oval([-.6,.8,z+4.4],[5.6,5.9,2.4],'green',{tex:'cloth'});m.group();m.cone([-1,-4,z+5],[-7,-6,z+11],1.3,.4,'eGold',{lit:-1.6})},pose:still(o)}),
 folk_noisette:o=>human({...o,big:.76,robe:true,cloth:'blue',arm:'bone',leg:'white',boot:'leather',face:(m,z)=>nose(m,z),hat:(m,z)=>{m.group(1);m.oval([-1.2,0,z+2],[4.7,4.9,4],'brown',{tex:'fur'});for(const s of[-1,1]){m.group();m.ball([-1.4,s*4,z+6.4],2.4,'brown',{tex:'fur'})}},pose:still(o)}),
 folk_colin:o=>human({...o,big:.76,beast:'green',tail:'green',eye:'eGold',cloth:'leather',arm:'green',leg:'brown',boot:'green',hand:'green',scarf:'violet',pose:still(o)}),
};
const SOFT=[-.5,.42,.75],PORTRAIT=48,faces=[];
/** Visage en gros plan, avec un reflet dans l'œil. */
const bust=(id,m,big,oy)=>{const z=13*big+18.5;if(!/anselme|colin|npc_tour/.test(id))for(const s of[-1,1]){m.group();m.oval([4.75,s*2,z+.2],[.75,1.05,1.35],'white');m.group();m.oval([5.4,s*1.8,z+.1],[.5,.7,1.05],'pit');m.group();m.ball([5.95,s*1.8+.35,z+.65],.3,'eWhite')}if(!/anselme|colin|jardin|tour|gedeon|barnabe/.test(id)){m.group();const y=/forge/.test(id)?0:.45;m.cone([4.5,-1.3,z-3+y*.5],[4.8,0,z-3-y*.3],.4,.4,'brown');m.cone([4.8,0,z-3-y*.3],[4.5,1.3,z-3+y*.5],.4,.4,'brown')}const A=.36,c=cos(A),n=sin(A),v=p=>[p[0]*c-p[2]*n,p[1],p[0]*n+p[2]*c],P=p=>{const q=v([p[0],p[1],p[2]-z]);return[q[0],q[1],q[2]+z]};
 // Le menton se lève : on le regarde dans les yeux, pas de haut.
 for(const q of m.p){for(const f of['a','b','c','d'])if(q[f])q[f]=P(q[f]);if(q.ax)q.ax=q.ax.map(v);for(const f of['u','n'])if(q[f])q[f]=v(q[f])}
 return render(m,PORTRAIT,PORTRAIT,23,oy,{yaw:33,scale:2.35,under:true,light:[-.35,.3,.9]})};
for(const[id,f]of Object.entries(FOLK)){if(only&&!only.some(k=>id.startsWith(k)))continue;
 const kid=/prune|noisette|colin/.test(id),k=kid?.86:1,npc=id.startsWith('npc'),fr=[];
 for(let i=0;i<4;i++)fr.push(render(f({idle:i/4}),48,60,24,52,{yaw:14,scale:k,light:SOFT}));if(!npc)for(let i=0;i<6;i++)fr.push(render(f({walk:i/6}),48,60,24,52,{yaw:6,scale:k,light:SOFT}));
 put(id,.92,fr,24,52);
 const big=kid?.77:1,hz=(13*big+18.5+(kid?0:0))*.866*2.35;faces.push([id,bust(id,f({idle:0}),big,27+hz)])}

// ---- Animaux
const pet=(key,w,h,ox,oy,f,o={},n=4)=>{if(only&&!only.some(k=>key.startsWith(k)))return;const fr=[];for(let i=0;i<4;i++)fr.push(render(f({t:i/4,idle:i/4}),w,h,ox,oy,o));for(let i=0;i<6;i++)fr.push(render(f({t:i/6,walk:i/6}),w,h,ox,oy,o));put(key,.92,fr,ox,oy)};
const small=o=>({len:8.5,bulk:4.4,high:7.5,neck:7,tail:14,head:.85,horns:'none',legs:.44,claw:1.2,spine:null,...o});
/** Bête à quatre pattes, vue presque de profil. */
const beast=(o,q)=>{const m=new Model(),t=(o.t??0)*TAU,w=o.walk!=null,{L=9,B=4.4,Z=9,skin,hd=1,neck=5,belly=skin,tex='fur'}=q,b=w?0:sin(t)*.35;
 m.group(2.5);m.cone([-L*.5,0,Z],[L*.5,0,Z+.6+b*.4],B,B*1.06,skin,{tex});m.cone([L*.5,0,Z+1],[L*.5+neck*.55,0,Z+neck+b],B*.8,B*.62,skin,{tex});
 for(const[x,s,k]of[[-L*.5,-1,0],[-L*.5,1,PI],[L*.5,-1,PI],[L*.5,1,0]]){const f=w?sin(t+k)*3.4:0,u=w?max(0,cos(t+k))*1.6:0;m.group(1);m.cone([x,s*B*.62,Z-1],[x+f,s*B*.7,1.4+u],B*.44,B*.32,skin);m.oval([x+f+.9,s*B*.7,1.2+u],[1.9,1.4,1.2],belly)}
 const h=[L*.5+neck*.75,0,Z+neck+2+b];m.with(p=>add([p[0]*hd,p[1]*hd,p[2]*hd],h),()=>{m.group(1.4);m.oval([0,0,0],[4,3.8,3.7],skin,{tex});m.cone([2,0,-1],[5.6,0,-1.5],2.3,1.7,belly);m.group();m.ball([7,0,-.8],.9,'pit');for(const s of[-1,1]){m.group();m.oval([3.2,s*2.3,.9],[.9,.9,1.2],q.eye??'pit')}q.head?.(m,t)});q.body?.(m,{t,w,Z,L,B,h});return m};
const SIDE={yaw:-22,light:SOFT};
const wag=(m,L,Z,t,mat,n,up,r=1.5,amp=2)=>{m.group(1);let p=[-L*.5-3,0,Z+1];for(let i=1;i<=n;i++){const u=i/n,q=[-L*.5-3-u*up[0]+(up[2]??0)*u*u,sin(t+u*2)*amp*u,Z+1+u*up[1]];m.cone(p,q,r*(1.15-u*.6),r*(1.05-u*.7),mat,{tex:'fur'});p=q}};
pet('chien',54,50,25,39,o=>beast(o,{skin:'sand',belly:'bone',L:10,B:4.6,Z:9.5,neck:5,hd:1.12,head:m=>{for(const s of[-1,1]){m.group(.6);m.cone([-.6,s*3,2],[-1.6,s*4.6,-3.4],1.8,1.5,'brown',{tex:'fur'});m.group(.4);m.cone([-.4,s*1.8,3],[-2.4,s*2.6,6],.9,.25,'bone')}},body:(m,q)=>{wag(m,q.L,q.Z,q.t*2,'sand',5,[5,9]);m.group(1);m.oval([-1,0,q.Z+3],[5,4,2.2],'brown',{tex:'fur'});m.group();m.cyl([q.L*.5+1.4,0,q.Z+3.4],[q.L*.5+2.4,0,q.Z+5],4.1,'violet');m.ball([q.L*.5+5.4,0,q.Z+2.4],1.2,'gold')}}),SIDE);
pet('chat',50,46,24,36,o=>beast(o,{skin:'violet',belly:'lilac',L:8.5,B:3.5,Z:8.4,neck:4,hd:.98,eye:'eGreen',head:m=>{for(const s of[-1,1]){m.group(.4);m.cone([-.4,s*2.2,2.4],[-1,s*3.2,6.4],1.6,.3,'violet')}},body:(m,q)=>{wag(m,q.L,q.Z,q.t,'violet',7,[8,13,5],1.3,1.6);for(const s of[-1,1]){const a=[1,s*2.6,q.Z+3],b=[-3,s*6,q.Z+9+sin(q.t)];m.group();m.cone(a,b,.8,.5,'violet');m.group();m.tri(a,b,[-6,s*3.6,q.Z+3],.5,'night')}}}),SIDE);
/** Volaille : corps rond, cou dressé, crête. */
const bird=(o,q)=>{const m=new Model(),t=(o.t??0)*TAU,w=o.walk!=null,k=q.k??1,b=w?abs(sin(t))*.8:sin(t)*.3,z=8*k+b;for(const s of[-1,1]){const f=w?sin(t)*s*3*k:0;m.group();m.cone([0,s*2*k,5*k],[f,s*2.2*k,.9],.8,.7,'gold');m.cone([f,s*2.2*k,.8],[f+2.2,s*2.4*k,.8],.7,.4,'gold')}
 m.group(2);m.oval([0,0,z+1*k],[6.6*k,5*k,5*k],q.skin,{tex:'fur'});m.cone([3.4*k,0,z+2*k],[(q.chick?3.6:6)*k,0,z+(q.chick?6:9)*k],3.4*k,(q.chick?3.6:2.7)*k,q.skin,{tex:'fur'});
 if(!q.chick)for(let i=-1;i<2;i++){m.group(.8);m.cone([-5*k,i*1.4*k,z+2*k],[(-11+abs(i))*k,i*3*k,z+(9-abs(i)*2.4)*k],1.9*k,.9*k,i?'bone':q.skin)}
 for(const s of[-1,1]){m.group();m.oval([-1*k,s*4.6*k,z+1.4*k],[4*k,1.3*k,2.8*k],q.wing,{tex:'fur'})}
 const h=[(q.chick?4:6.4)*k,0,z+(q.chick?6.6:9.8)*k];m.group();m.cone(add(h,[2.2*k,0,-.2]),add(h,[(q.chick?5:5.6)*k,0,-1]),1.2*k,.3,'gold');for(const s of[-1,1]){m.group();m.ball(add(h,[1.8*k,s*2*k,.8*k]),.85*max(k,.8),'pit')}
 if(q.crest){m.group(.6);for(let i=0;i<3;i++)m.cone(add(h,[(1.6-i*1.7)*k,0,2*k]),add(h,[(1.4-i*2)*k,0,(5.6-abs(i-1))*k]),1.2*k,.6*k,q.crest);m.group();m.oval(add(h,[3*k,0,-2.6*k]),[.9*k,.8*k,1.4*k],q.crest)}return m};
pet('poule',38,38,18,30,o=>bird(o,{skin:'white',wing:'bone',crest:'thorn'}),SIDE);
pet('poussin',22,24,10,19,o=>bird(o,{skin:'gold',wing:'sand',chick:true,k:.62}),SIDE);
pet('glacon',48,56,24,46,o=>human({...o,big:.7,beast:'bstone',tail:'bstone',eye:'eBlue',cloth:'white',arm:'bstone',leg:'gold',boot:'gold',hand:'bstone',hat:(m,z)=>{m.group(1);m.oval([-1,0,z+3.6],[4.6,4.8,3.2],'egg');m.cone([-1,0,z+5],[-5,0,z+9.4],2.6,1,'egg');m.ball([-5.6,0,z+9.6],1.9,'white',{tex:'fur'});m.group();m.cyl([-.4,0,z+1.4],[-.6,0,z+3],5,'white')},pose:still(o)}),{yaw:12});
pet('pincette',60,44,30,33,o=>{const m=new Model(),t=(o.t??0)*TAU,w=o.walk!=null,z=7.5+(w?0:sin(t)*.4);for(const s of[-1,1])for(const x of[-5,0,5]){const u=w?max(0,sin(t+x+s*2))*2.4:0,a=[x,s*6,z-1],b=[x*1.5,s*11,z+2+u],c=[x*1.7,s*14,.8+u];m.group(.6);m.cone(a,b,1.6,1.3,'coral');m.cone(b,c,1.3,.5,'coral')}m.group(2);m.oval([0,0,z],[7.6,8.6,5],'coral',{tex:'scale'});m.group(1);for(let i=0;i<5;i++)m.cone([-2,(i-2)*3,z+3.6],[-4,(i-2)*3.8,z+8-abs(i-2)],1.3,.3,'bone');for(const s of[-1,1]){const e=[7,s*3,z+8];m.group();m.cone([5,s*2.6,z+3],e,.8,.8,'coral');m.group();m.ball(e,2.1,'white');m.group();m.ball(add(e,[1.7,s*-.2,0]),1,'pit');const c=[11,s*10,z+3+(w?0:sin(t+s)*1)];m.group(1);m.cone([4,s*7,z],c,1.8,1.8,'coral');m.oval(c,[3.6,2.6,3],'coral');m.cone(add(c,[1,0,1]),add(c,[5.6,0,3.6]),1.7,.4,'egg');m.cone(add(c,[1,0,-1]),add(c,[5.6,0,-.4]),1.5,.4,'egg')}const n=[8.4,0,z-1.6];for(const s of[-1,1]){m.group();m.cone(n,add(n,[.6,s*3.6,0]),.8,2,'blue')}m.group();m.ball(add(n,[1,0,0]),1.2,'gold');return m},{yaw:35,light:SOFT});

// ---- Bâtiments : 150 × 190, sol du centre à 161.
const W=150,H=190,OY=161,house=(id,f)=>{for(let l=0;l<4;l++){const n=out.length;pic(`${id}_${l}`,322/380,W,H,OY,m=>f(m,l));if(out.length>n&&id==='jardin'&&l>1)glaze(out[n].frames[0])}};
/** Toit à pans autour d'un faîte. */
const roof=(m,c,r,ridge,z0,z1,mat,spikes='bone')=>{const[x,y]=c,A=[x-r,y-r,z0],B=[x+r,y-r,z0],C=[x+r,y+r,z0],D=[x-r,y+r,z0],P=[x-ridge,y,z1],Q=[x+ridge,y,z1],o={tex:'shingle'};m.group();m.tri(D,C,Q,1.3,mat,o);m.tri(D,Q,P,1.3,mat,o);m.tri(C,B,Q,1.3,mat,o);m.tri(A,D,P,1.3,mat,o);m.tri(B,A,P,1.3,mat,o);m.tri(B,P,Q,1.3,mat,o);
 m.group();for(const[a,b]of[[D,C],[C,B]])m.cone(a,b,1.5,1.5,'wood');for(const[a,b]of[[C,Q],[D,P],[B,Q]])m.cone(a,b,1.2,1.4,spikes);if(ridge)m.cone(P,Q,1.6,1.6,spikes);for(let i=0;i<=(ridge?4:0);i++){const X=x-ridge+(ridge?i*ridge/2:0);m.cone([X,y,z1],[X-3,y,z1+7-abs(i-2)],1.7,.3,spikes)}};
const spire=(m,c,r,z0,z1,mat,n=10)=>{m.group();for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU;m.tri([c[0]+cos(a)*r,c[1]+sin(a)*r,z0],[c[0]+cos(b)*r,c[1]+sin(b)*r,z0],[c[0],c[1],z1],1.2,mat,{tex:'shingle'})}m.group();m.ball([c[0],c[1],z1+1],2,'gold');m.cone([c[0],c[1],z1],[c[0],c[1],z1+9],1,.3,'gold')};
/** Porte ou ouverture en ogive sur le mur de droite (`x`) ou de gauche (`y`). */
const arch=(m,wall,d,u,z,w,h,mat,o={})=>{const p=(a,b,c)=>wall==='x'?[d+a,u+b,z+c]:[u+b,d+a,z+c],hh=wall==='x'?[.9,w,h/2]:[w,.9,h/2];m.group();m.box(p(0,0,h/2),wall==='x'?[.7,w+1.8,h/2+.6]:[w+1.8,.7,h/2+.6],o.frame??'dsteel');m.cyl(p(-.7,0,h),p(.7,0,h),w+1.8,o.frame??'dsteel');m.group();m.box(p(.8,0,h/2),hh,mat,{tex:o.tex,lit:o.lit});m.cyl(p(-.1,0,h),p(1.7,0,h),w,mat,{tex:o.tex,lit:o.lit})};
const doorAt=(m,wall,d,u,w=6.4,h=14)=>{arch(m,wall,d,u,0,w,h,'wood',{tex:'wood'});const p=(a,b,c)=>wall==='x'?[d+a,u+b,c]:[u+b,d+a,c];m.group();for(const z of[5,12])m.box(p(2,0,z),wall==='x'?[.4,w-.6,.8]:[w-.6,.4,.8],'dsteel');m.group();m.ball(p(2.6,-w*.55,9),1.1,'gold')};
const lit=(m,wall,d,u,z,w=3.6,h=6)=>{arch(m,wall,d,u,z,w,h,'eGold',{lit:-.9,frame:'wood'});const p=(a,b,c)=>wall==='x'?[d+a,u+b,z+c]:[u+b,d+a,z+c];m.group();m.box(p(2,0,h/2+1),wall==='x'?[.3,.5,h/2+2]:[.5,.3,h/2+2],'wood');m.box(p(2,0,h/2+1),wall==='x'?[.3,w,.5]:[w,.3,.5],'wood')};
const rubble=(m,list,mat)=>{for(const[x,y,r]of list){m.group(1);m.box([x,y,r*.6],[r,r*.9,r*.7],mat,{tex:'rough',rd:1.4,ax:[[cos(x),sin(x),0],[-sin(x),cos(x),0],[0,0,1]]})}};
const beam=(m,a,b,r=1.6)=>{m.group();m.cone(a,b,r,r,'wood',{tex:'wood'})};
const skull=(m,c,k=1)=>{const[x,y,z]=c;m.group(1);m.oval([x,y,z],[3*k,3.4*k,3*k],'bone');m.cone([x+1*k,y,z-1*k],[x+4*k,y,z-5*k],2.4*k,1.5*k,'bone');for(const s of[-1,1]){m.group();m.ball([x+2.4*k,y+s*1.9*k,z+.3*k],1.1*k,'pit');m.group(.5);m.cone([x-.5,y+s*2.6*k,z+2*k],[x-1,y+s*7*k,z+5*k],1.4*k,1*k,'bone');m.cone([x-1,y+s*7*k,z+5*k],[x,y+s*8*k,z+10*k],1*k,.3,'bone')}};
const turf=(m,r,mat='moss')=>{m.group(3);for(let i=0;i<12;i++){const a=i/12*TAU;m.oval([cos(a)*r,sin(a)*r,-.4],[r*.34,r*.34,2.2],mat,{tex:'rough'})}};
/** Verre : un voile clair et deux reflets, par-dessus la serre déjà dessinée. */
function glaze(im){const X=34,Y=-20,m=new Model();m.group();m.box([X+13,Y,14.5],[.5,12.5,9],'ice');m.box([X,Y+13,14.5],[12.5,.5,9],'white');m.tri([X+13,Y-13,25],[X+13,Y+13,25],[X,Y,38],.4,'ice');m.tri([X-13,Y+13,25],[X+13,Y+13,25],[X,Y,38],.4,'white');const g=render(m,W,H,W/2,OY,{line:false,light:[0,.3,.9]});for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c=g.get(x,y);if(!c)continue;const b=im.get(x,y),shine=((x+y)%19)<3,k=shine?.6:.3;im.set(x,y,b?lerp(b,c,k):c,b?255:shine?190:110)}}
house('forge',(m,l)=>{turf(m,33,'stone');
 if(!l){m.group();m.box([-26,0,14],[3,28,14],'stone',{tex:'brick'});m.box([0,-26,10],[28,3,10],'stone',{tex:'brick'});m.box([-26,-20,32],[3,8,6],'stone',{tex:'brick'});m.box([26,14,4],[3,14,4],'stone',{tex:'brick'});m.box([-8,26,5],[18,3,5],'stone',{tex:'brick'});m.box([18,-18,18],[7,7,18],'stone',{tex:'brick'});beam(m,[-24,8,27],[14,18,2],2);beam(m,[-10,-24,24],[10,20,2],2);beam(m,[10,-10,2],[28,24,3],2);rubble(m,[[4,4,5],[14,8,4],[-8,12,4],[34,28,4],[8,34,5],[-18,34,3]],'stone');return}
 m.group();m.box([0,0,2],[31,31,2],'dsteel',{tex:'rough'});m.group();m.box([0,0,21],[28,28,20],'stone',{tex:'brick'});for(const[x,y]of[[28,28],[-28,28],[28,-28]])beam(m,[x,y,0],[x,y,40],2.4);beam(m,[-28,28.6,39],[28,28.6,39],1.8);beam(m,[28.6,-28,39],[28.6,28,39],1.8);
 const top=l===3?122:104;m.group();m.box([19,-19,top/2],[7,7,top/2],'stone',{tex:'brick'});m.group();m.box([19,-19,top],[8.6,8.6,2],'dsteel');for(const[a,b]of[[1,1],[1,-1],[-1,1]])m.cone([19+a*7,-19+b*7,top+1],[19+a*9,-19+b*9,top+8],1.7,.3,'bone');
 if(l===3){m.group();m.box([-6,-22,50],[5.4,5.4,50],'stone',{tex:'brick'});m.group();m.box([-6,-22,100],[7,7,2],'dsteel')}
 roof(m,[0,0],34,13,40,82,'dsteel');doorAt(m,'x',28.6,2);
 // Le four : jaune et blanc, jamais orangé comme un danger.
 arch(m,'y',28.6,2,1,9,11,'pit',{frame:'stone'});m.group();m.p.length;for(let i=-2;i<=2;i++)m.cone([2+i*2.6,30.6,3],[2+i*2.2,30.6,13-abs(i)*2.4],2.6,.6,'eGold',{lit:-1+(i===0?1:0)});
 skull(m,[36,0,41],l===3?1.35:1);lit(m,'x',28.6,-16,16);
 if(l>1){for(const y of[-10,-34])beam(m,[50,y,0],[50,y,27],1.4);m.group();m.tri([29,-8,35],[29,-37,35],[52,-8,27],1,'violet',{tex:'cloth'});m.tri([29,-37,35],[52,-37,27],[52,-8,27],1,'violet',{tex:'cloth'});beam(m,[46,-35,11],[46,-9,11],1.1);for(let i=0;i<4;i++){const y=-32+i*6.4;m.group();m.cone([45,y,2],[46,y,19],1.3,.6,'steel');m.cone([44.6,y-2,16],[44.6,y+2,16],.7,.7,'gold')}}
 if(l===3){beam(m,[0,0,82],[0,0,108],1.1);m.group();m.tri([0,0,107],[0,0,94],[-14,14,101],.8,'violet');m.group();m.ball([0,0,109],2,'gold');for(const y of[-14,16]){m.group();m.box([30,y,30],[.7,3.4,8],'violet',{tex:'cloth'});m.group();m.ball([31,y,31],1.4,'gold')}}});
const plant=(m,x,y,z,h,bloom)=>{m.group();m.cone([x,y,z],[x,y,z+h],.7,.6,'green');for(const s of[-1,1]){m.group();m.oval([x+s*1.6,y-s*1.6,z+h*.55],[2,2,.8],'green')}if(bloom){m.group();m.ball([x,y,z+h+1],1.9,bloom,{lit:-.8})}};
house('jardin',(m,l)=>{turf(m,l?31:28);
 if(!l){for(const s of[-1,1])for(const x of[-18,0,18]){let p=[x,s*20,0];m.group(.6);const n=s>0&&x===18?3:6;for(let i=1;i<=n;i++){const u=i/6,q=[x,s*20*cos(u*PI/2),34*sin(u*PI/2)];m.cone(p,q,1.7,1.5,'bone');p=q}}beam(m,[-20,0,34],[4,0,34],1.4);beam(m,[2,14,2],[26,28,2],1.6);m.group();m.tri([-18,18,6],[-2,19,4],[-10,14,22],.5,'ice');for(const[x,y,h]of[[-6,4,14],[8,-4,18],[16,12,10],[-14,-8,12],[2,22,8],[24,0,12]])plant(m,x,y,0,h);return}
 m.group();m.box([-6,-6,17],[21,21,17],'wood',{tex:'wood'});for(const[x,y]of[[15,15],[-27,15],[15,-27]])beam(m,[x,y,0],[x,y,34],2.2);m.group();m.box([-6,-6,2],[22.6,22.6,2.4],'stone',{tex:'brick'});
 roof(m,[-6,-6],27,8,33,72,'green');m.group(2);for(const[x,y,z]of[[-14,14,42],[0,12,45],[12,-2,45],[10,-14,46],[-4,6,55]])m.oval([x,y,z],[5,5,2.6],'moss',{tex:'rough'});for(const[x,y,z]of[[-14,15,45],[2,14,47],[14,-4,46],[-2,8,58]]){m.group();m.ball([x,y,z],1.6,'egg')}
 m.group(1);for(let i=0;i<5;i++)m.cone([21,-28+i*8,33],[21.6,-27+i*8,33-6-hash(i,3)*12],1.4,.4,'green');doorAt(m,'x',15.6,-6,5.6,13);lit(m,'y',15.6,-8,12);
 // Rangs de légumes sages.
 m.group(1);for(let i=0;i<3;i++)m.oval([-34+i*9,34,0],[3.6,13,2.4],'brown',{tex:'rough'});for(let i=0;i<3;i++)for(let j=0;j<3;j++)plant(m,-34+i*9,26+j*8,1,4+hash(i,j)*3,l>1&&(i+j)%2?'eWhite':null);
 if(l>1){const X=34,Y=-20;m.group();m.box([X,Y,3],[14,14,3],'stone',{tex:'brick'});for(const[x,y,b]of[[-6,6,'eViolet'],[6,-6,'eGold'],[6,6,'eGreen'],[-2,0,'eViolet']])plant(m,X+x,Y+y,6,10,b);m.group();for(const[a,b]of[[1,1],[1,-1],[-1,1]])m.cone([X+a*13,Y+b*13,5],[X+a*13,Y+b*13,24],1.1,1.1,'ice');for(const[a,b]of[[[13,-13],[13,13]],[[13,13],[-13,13]],[[-13,13],[-13,-13]],[[-13,-13],[13,-13]]])m.cone([X+a[0],Y+a[1],24],[X+b[0],Y+b[1],24],1.1,1.1,'ice');for(const[a,b]of[[1,1],[1,-1],[-1,1]])m.cone([X+a*13,Y+b*13,24],[X,Y,38],1,1,'ice');m.cone([X+13,Y,5],[X+13,Y,24],.8,.8,'ice');m.cone([X,Y+13,5],[X,Y+13,24],.8,.8,'ice');m.group();m.ball([X,Y,39],1.8,'gold');
  for(const[x,y,c]of[[24,22,'eGreen'],[28,17,'eViolet'],[21,28,'eGold']]){m.group();m.ball([x,y,2.6],2.7,c,{lit:-1});m.cyl([x,y,5],[x,y,8],1,'bone')}}
 if(l===3){m.group(1);let p=[-34,6,0];for(let i=1;i<=9;i++){const u=i/9,q=[-34-8*sin(u*PI),6+8*sin(u*PI),u*88];m.cone(p,q,2.6-u,2.5-u,'green');p=q;if(i%3===1)for(const s of[-1,1])m.cone(q,add(q,[s*3+2,-s*3+2,3]),1,.2,'thorn')}m.group(1);for(let i=0;i<8;i++){const a=i/8*TAU;m.oval([p[0]+cos(a)*8*.7+2,p[1]-cos(a)*8*.7+2,p[2]+sin(a)*8],[4.4,4.4,4.4],i%2?'egg':'white')}m.group();m.ball([p[0]+5,p[1]+5,p[2]],5,'eGold',{lit:-.6})}});
house('tour',(m,l)=>{turf(m,25,'stone');
 if(!l){m.group();for(let i=0;i<16;i++){const a=i/16*TAU,h=10+hash(i,2)*16+(cos(a)+sin(a)<0?16:0);m.box([cos(a)*20,sin(a)*20,h/2],[4.4,4.4,h/2],'bstone',{tex:'brick'})}beam(m,[-6,10,14],[24,28,2],1.8);beam(m,[10,-10,16],[34,4,2],1.8);rubble(m,[[4,30,5],[30,10,4],[-14,32,4],[30,26,3]],'bstone');return}
 const h=[0,56,84,100][l],R=20;m.group();m.cyl([0,0,0],[0,0,4],R+3,'stone',{tex:'brick'});m.group();m.cyl([0,0,2],[0,0,h],R,'bstone',{tex:'brick'});for(const z of[h*.5,h-3]){m.group();m.cyl([0,0,z],[0,0,z+2.4],R+1.2,'stone')}
 // Une vraie queue de dragon, en pierre, grimpe autour de la tour.
 if(l>1){let p=null;m.group(.8);const n=l===3?34:20;for(let i=0;i<=n;i++){const a=-1.3+i*.27,q=[cos(a)*(R+1.6),sin(a)*(R+1.6),6+i*(l===3?2.5:2.9)],r=.8+i/n*2.4;if(p){m.cone(p,q,r,r,'violet',{tex:'scale'});if(i%3===0)m.cone(q,add(q,[cos(a)*3,sin(a)*3,3.4]),1.2,.2,'bone')}p=q}}
 doorAt(m,'x',R-.6,2,5.4,12);lit(m,'y',R-.4,-1,22,3.2,5);if(l>1)lit(m,'x',R-.2,1,52,3.2,6);
 if(l>1){m.group();m.cyl([0,0,h],[0,0,h+3],R+5,'wood',{tex:'wood'});for(let i=0;i<14;i++){const a=i/14*TAU;m.cone([cos(a)*(R+4),sin(a)*(R+4),h+2],[cos(a)*(R+4),sin(a)*(R+4),h+9],.8,.8,'bone')}m.group();m.cyl([0,0,h+2],[0,0,h+22],R-6,'bstone',{tex:'brick'});lit(m,'x',R-6.3,1,h+8,3,5);lit(m,'y',R-6.3,1,h+8,3,5);spire(m,[0,0],R,h+20,h+(l===3?50:54),'violet');
  // Cartes qui sèchent.
  const a=[17,-17,h],b=[44,-34,4];rope(m,a,b,3);for(const u of[.4,.65]){const q=curve(a,b,3,u);m.group();m.box(add(q,[0,0,-7]),[.4,4.4,6.4],'bone',{ax:[[.7,.7,0],[-.7,.7,0],[0,0,1]]});m.group();m.box(add(q,[.6,.6,-7]),[.3,2.4,.7],'thorn',{ax:[[.7,.7,0],[-.6,.6,.5],[0,0,1]]})}}
 else spire(m,[0,0],R+5,h-1,h+44,'violet');
 if(l===3){m.group();m.cone([-12,25,h+4],[-12,25,h+12],1.2,1.2,'wood');m.group();m.cyl([-8,20,h+11],[-20,33,h+19],2.8,'gold');m.group();m.cyl([-20,33,h+19],[-23,36,h+21],3.8,'dsteel')}});

// ---- Mobilier
pic('puits',.75,66,78,56,m=>{m.group();m.cyl([0,0,0],[0,0,13],17,'stone',{tex:'brick'});m.group();m.cyl([0,0,12],[0,0,15],18,'bstone');m.group();m.cyl([0,0,14],[0,0,15.4],13.6,'eBlue',{lit:-3.4});for(const s of[-1,1])beam(m,[s*15,-s*15,10],[s*15,-s*15,38],1.7);beam(m,[15,-15,30],[-15,15,30],1.2);rope(m,[0,0,30],[0,0,20],0);m.group();m.cyl([0,0,16],[0,0,21],3.4,'wood');roof(m,[0,0],19,0,36,54,'dsteel')});
pic('pot',.88,28,38,31,m=>{m.group();m.cone([0,0,4],[0,0,8],4.4,5.4,'brown');m.group();m.cyl([0,0,11],[0,0,13],7,'brown');for(const[x,y,h,c]of[[-3,3,11,'eViolet'],[4,-4,13,'eWhite'],[1,1,18,'eViolet']])plant(m,x*.8,y*.8,12,h,c)});
pic('banc',.92,54,36,28,m=>{for(const s of[-1,1]){m.group();m.box([s*15,3,4.4],[1.6,5,4.4],'stone',{tex:'rough'})}m.group();m.box([0,4,9.6],[21,5.4,1.2],'wood',{tex:'wood'});m.group();m.box([0,-3,18],[21,1,3.4],'wood',{tex:'wood'});for(const s of[-1,1]){m.group();m.cone([s*19,-3,8],[s*20,-4,25],1.4,.4,'bone')}},FACE);
const poles=(m,a,h)=>{for(const s of[-1,1]){beam(m,[s*a,0,0],[s*a,0,h],1.5);m.group();m.cone([s*a,0,h-1],[s*(a+3),0,h+5],1.4,.3,'bone')}};
const cloth=(m,x,z,w,h,mat)=>{m.group(.6);m.box([x,.5,z-h/2],[w/2,.6,h/2],mat,{tex:'cloth'})};
pic('linge',.92,104,74,66,m=>{poles(m,43,54);const a=[-43,0,51],b=[43,0,51];rope(m,a,b,9);cloth(m,-26,45,15,20,'bone');cloth(m,0,42.4,14,21,'blue');cloth(m,-9,41.6,6,7,'blue');cloth(m,9,41.6,6,7,'blue');cloth(m,27,45.4,13,8,'blood');cloth(m,23.6,38,5.4,9,'blood');cloth(m,30.4,38,5.4,9,'blood')},FACE);
pic('fanions',.92,140,86,78,m=>{poles(m,62,74);const a=[-62,0,72],b=[62,0,72];rope(m,a,b,14);for(let i=0;i<9;i++){const q=curve(a,b,14,(i+1)/10);m.group();m.tri(add(q,[-4.4,.4,0]),add(q,[4.4,.4,0]),add(q,[0,.4,-10]),.5,['violet','teal','blood','gold'][i%4],{tex:'cloth'})}},FACE);
const crate=(m,x,y,z,r)=>{m.group();m.box([x,y,z+r],[r,r,r],'wood',{tex:'wood'});m.group();for(const s of[-1,1]){m.box([x+r,y+s*(r-1),z+r],[.6,1,r],'brown');m.box([x+s*(r-1),y+r,z+r],[1,.6,r],'brown');m.box([x+r,y,z+r+s*(r-1)],[.6,r,1],'brown');m.box([x,y+r,z+r+s*(r-1)],[r,.6,1],'brown')}};
pic('caisses',.92,62,58,46,m=>{crate(m,-9,9,0,8);crate(m,11,-9,0,8);crate(m,-4,1,16,7);for(const[x,y,c]of[[-6,4,'eGreen'],[0,-2,'eViolet'],[0,4,'eGold']]){m.group();m.ball([x-1,y,31],2.4,c,{lit:-1})}});
pic('brouette',.92,60,46,36,m=>{m.group(1);m.box([-1,0,12],[11,8,5],'wood',{tex:'wood'});for(const s of[-1,1])beam(m,[8,s*6,10],[-22,s*7,13],1.2);for(const s of[-1,1])beam(m,[-8,s*6,8],[-9,s*6,0],1.2);m.group();m.cyl([14,-1.4,5.4],[14,1.4,5.4],5.6,'dsteel');m.group();m.cyl([14,-1.8,5.4],[14,1.8,5.4],2,'gold');for(const[x,y,c]of[[-6,-2,'moss'],[0,3,'egg'],[5,-2,'gold'],[-3,4,'green']]){m.group();m.ball([x,y,18],3.6,c)}});
pic('marmite',.92,50,52,42,m=>{for(const a of[0,2.1,4.2])beam(m,[cos(a)*11,sin(a)*11,1.5],[-cos(a)*6,-sin(a)*6,2.5],1.8);m.group();m.oval([0,0,14],[13,13,11],'dsteel',{tex:'rough'});m.group();m.cyl([0,0,21],[0,0,24],11.6,'dsteel');m.group();m.cyl([0,0,23],[0,0,24.6],9.6,'gold');for(const s of[-1,1]){m.group(.5);m.cone([s*11,-s*11,20],[s*14,-s*14,26],1.6,.4,'bone')}});
pic('chaudron',.92,40,42,32,m=>{for(const a of[.5,2.6,4.7])beam(m,[cos(a)*9,sin(a)*9,1.2],[-cos(a)*5,-sin(a)*5,2],1.5);m.group();m.oval([0,0,10],[9.6,9.6,8],'dsteel',{tex:'rough'});m.group();m.cyl([0,0,15],[0,0,17],8.6,'dsteel');m.group();m.cyl([0,0,16.4],[0,0,17.6],7,'eViolet',{lit:-1.6})});
pic('enclume',.92,38,32,26,m=>{m.group();m.cyl([0,0,0],[0,0,6],6.4,'wood',{tex:'wood'});m.group();m.box([0,0,8],[4,3,2.4],'dsteel');m.group();m.box([0,0,12.4],[8,4,2.6],'steel');m.cone([7,0,13],[15,0,13.6],2.6,.5,'steel')},{yaw:180});
pic('lampe',.92,30,72,63,m=>{m.group();m.cyl([0,0,0],[0,0,3],4,'stone');m.group(1);m.cone([0,0,2],[0,0,40],1.5,1.4,'dsteel');m.cone([0,0,40],[0,0,46],1.4,4,'dsteel');m.group();m.cyl([0,0,47],[0,0,57],4.4,'eGold',{lit:-.8});m.group();m.cyl([0,0,57],[0,0,59],5.8,'dsteel');for(let i=0;i<4;i++){const a=i/4*TAU+.78;m.cone([cos(a)*5,sin(a)*5,46],[cos(a)*5,sin(a)*5,58],.8,.8,'dsteel');m.cone([cos(a)*5,sin(a)*5,58],[cos(a)*7,sin(a)*7,63],1.1,.2,'bone')}m.cone([0,0,58],[0,0,66],2.4,.3,'dsteel')});
pic('potager',.5,80,54,27,m=>{m.group();m.box([0,0,.6],[24,24,1.6],'brown',{tex:'rough'});m.group();for(const s of[-1,1]){m.box([s*24,0,1.6],[1.2,25,2.4],'wood',{tex:'wood'});m.box([0,s*24,1.6],[25,1.2,2.4],'wood',{tex:'wood'})}for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){m.group(1);m.ball([i*14,j*14,3],3.2,(i+j)&1?'gold':'thorn');for(const a of[0,2,4])m.cone([i*14,j*14,5],[i*14+cos(a)*3,j*14+sin(a)*3,12],1,.4,'green')}});
pic('foyer',.92,50,48,38,m=>{for(let i=0;i<8;i++){const a=i/8*TAU;m.group(.6);m.oval([cos(a)*12,sin(a)*12,2],[3.6,3.6,3],'stone',{tex:'rough'})}for(const a of[.4,1.9,3.4])beam(m,[cos(a)*9,sin(a)*9,2],[-cos(a)*7,-sin(a)*7,5],1.9);flame(m,[0,0,4],1.35,.2,'eGold')});
{const S=(m,mat)=>{m.group();for(let i=0;i<5;i++){const a=PI/2+i/5*TAU,b=a+TAU/10,c=a-TAU/10,p=[cos(a)*10,0,sin(a)*10],q=[cos(b)*4.4,0,sin(b)*4.4],r=[cos(c)*4.4,0,sin(c)*4.4];m.tri(p,q,r,1.4,mat,{lit:-.8});m.tri([0,1,0],q,r,1.8,mat,{lit:-.3})}};pic('etoile',.5,26,26,13,m=>S(m,'eGold'),{...FACE,under:true})}
pic('ballon',.92,30,54,49,m=>{rope(m,[0,0,0],[0,0,20],0,'bone',.5);m.group(1);m.oval([0,0,36],[10.5,10.5,12.5],'egg',{tex:'scale'});m.cone([0,0,24.6],[0,0,22],1.4,2.2,'egg');for(const s of[-1,1]){m.group();m.oval([s*3.4,10,37],[1.1,1,2],'pit');m.group(1);m.cone([s*5,0,46],[s*7.6,0,51],1.8,.4,'bone')}m.group();m.cone([-2,10,32.6],[2,10,32.6],.6,.6,'pit')},FACE);
// Campement des Neiges
pic('igloo_refuge',.72,100,86,60,m=>{m.group();for(let i=0;i<9;i++){const u=i/9,r=30*cos(u*PI/2),z=u*36;m.cyl([-4,-4,z],[-4,-4,z+4.4],max(4,r),'ice',{tex:'brick'})}m.group(2);m.oval([-4,-4,36],[10,10,4],'white',{tex:'rough'});m.group(.6);for(const x of[-14,6]){let p=null;for(let i=0;i<=9;i++){const a=i/9*PI,q=[x,-4+cos(a)*31*sqrt(1-((x+4)/34)**2),sin(a)*39*sqrt(1-((x+4)/40)**2)];if(p)m.cone(p,q,1.8,1.8,'bone');p=q}}arch(m,'x',27,-3,0,8,8,'pit',{frame:'ice'});m.group();m.ball([31,-3,20],2.2,'eBlue');m.group();m.cone([-4,-4,38],[-4,-4,52],.9,.8,'wood');m.group();m.tri([-4,-4,52],[-4,-4,44],[-13,5,48],.7,'violet');m.group(2);for(let i=0;i<10;i++){const a=i/10*TAU;m.oval([-4+cos(a)*31,-4+sin(a)*31,0],[7,7,3],'white')}});
pic('luge',.92,62,38,28,m=>{for(const s of[-1,1]){m.group(.8);m.cone([-17,s*6,1.4],[13,s*6,1.4],1.2,1.2,'bone');m.cone([13,s*6,1.4],[19,s*6,6],1.2,1,'bone');m.cone([19,s*6,6],[16,s*6,10],1,.5,'bone');for(const x of[-10,6])beam(m,[x,s*6,2],[x,s*6,7],1)}for(const y of[-5,0,5]){m.group();m.box([-2,y,8],[15,2.1,1],'blood',{tex:'wood'})}});
const mitten=(m,x,z,mat)=>{m.group(.8);m.oval([x,1,z-6],[3.6,2,4.6],mat);m.oval([x+4,1,z-4.4],[1.6,1.5,2.2],mat);m.group();m.box([x,1,z-1],[3.8,2.2,1.4],'white')};
pic('moufle',.92,22,22,18,m=>mitten(m,-1,13,'blue'),FACE);pic('moufles',.92,72,54,46,m=>{poles(m,28,38);const a=[-28,0,36],b=[28,0,36];rope(m,a,b,6);mitten(m,-15,31.6,'blue');mitten(m,0,29.6,'blood');mitten(m,15,31.6,'green')},FACE);
pic('bonhomme_poli',.92,46,60,51,m=>{m.group(1.4);m.ball([0,0,9],10.5,'white',{tex:'rough'});m.ball([0,0,23],8,'white',{tex:'rough'});m.ball([0,0,35],6.4,'white',{tex:'rough'});for(const s of[-1,1]){m.group();m.ball([s*2.4,6,36.4],1.1,'pit');m.group(.5);m.cone([s*7,0,24],[s*14,0,24+s*6],.9,.6,'wood');m.group(.6);m.cone([s*3.6,0,39],[s*8,0,46],1.7,.3,'bone')}m.group();m.cone([0,6,34.4],[2,12,33.6],1.4,.3,'gold');m.group();m.cyl([0,0,28.4],[0,0,31],6.4,'green');m.cone([4,5,29],[5,6,21],1.8,1.4,'green');for(const z of[24,19]){m.group();m.ball([0,8.2,z],1,'pit')}},FACE);
// Campement de la Plage
pic('cabine',.8,66,92,70,m=>{for(let i=0;i<5;i++){const u=-12+i*6,c=i%2?'teal':'bone';m.group();m.box([15,u,19],[1,3,19],c,{tex:'wood'});m.box([u,15,19],[3,1,19],c,{tex:'wood'})}m.group();m.box([0,0,19],[14,14,19],'wood');doorAt(m,'y',15.6,0,5,15);m.group();m.tri([17,8,30],[17,-6,30],[17,1,18],.6,'gold',{tex:'cloth'});roof(m,[0,0],19.5,0,37,56,'coral');m.group();m.ball([0,0,58],2,'gold')});
pic('transat',.92,60,46,36,m=>{for(const s of[-1,1]){beam(m,[-14,s*6.5,0],[2,s*6.5,20],1.1);beam(m,[14,s*6.5,0],[-6,s*6.5,8],1.1)}for(let i=0;i<9;i++){const u=i/8,x=-15+u*29,z=7+(1-u)**2*17+u*2;m.group(1);m.box([x,0,z],[2.4,6,1.1],i%2?'teal':'bone',{tex:'cloth',ax:[[.86,0,-(1-u)*.8],[0,1,0],[(1-u)*.8,0,.86]]})}});
const shell=(m,c,k,mat)=>{m.group(.7);for(let i=-3;i<=3;i++){const a=PI/2+i*.36;m.cone(c,add(c,[cos(a)*9*k,0,sin(a)*(10-abs(i))*k]),1.2*k,2*k,mat)}m.group();m.box(add(c,[0,1,-.6]),[3*k,1.3,1.2],mat)};
pic('coquillage',.92,26,24,20,m=>shell(m,[0,0,2],1,'egg'),FACE);pic('coquillages',.92,72,54,46,m=>{poles(m,28,38);const a=[-28,0,36],b=[28,0,36];rope(m,a,b,6);for(const[x,c]of[[-15,'egg'],[0,'bone'],[15,'lilac']])shell(m,[x,0,18+abs(x)*.12],.85,c)},FACE);
pic('chateau_poli',.92,66,72,54,m=>{m.group();m.box([0,0,6],[14,14,6],'sand',{tex:'rough'});const T=(x,y,r,h)=>{m.group();m.cyl([x,y,0],[x,y,h],r,'sand',{tex:'rough'});for(let i=0;i<5;i++){const a=i/5*TAU+.6;m.box([x+cos(a)*(r-1),y+sin(a)*(r-1),h+1.4],[1.4,1.4,2],'sand')}};T(0,0,8,26);T(14,14,5.4,15);T(-14,14,5.4,16);T(14,-14,5.4,16);m.group();for(const s of[-1,1])m.oval([7+s*1.6,7-s*1.6,20],[1.2,1.2,1.8],'pit');arch(m,'x',14,0,0,3.6,5,'pit',{frame:'sand'});m.group();m.cone([0,0,27],[0,0,38],.7,.6,'wood');m.group();m.tri([0,0,38],[0,0,32],[8,-8,35],.6,'teal');for(const[x,y]of[[14.6,8],[6,14.6]]){m.group();m.ball([x,y,5],1.7,'egg')}});
pic('piscine',.92,100,64,38,m=>{m.group();for(let i=0;i<20;i++){const a=i/20*TAU,b=(i+1)/20*TAU;m.cone([cos(a)*27,sin(a)*27,5],[cos(b)*27,sin(b)*27,5],5,5,i%4<2?'egg':'bone')}m.group();m.cyl([0,0,0],[0,0,5.4],26,'eBlue',{lit:-2.6});m.group(1.4);m.oval([-1,1,8],[8,6,4.4],'gold');m.cone([4,-1,9],[6.5,-1,18],2.8,2.4,'gold');m.oval([7.4,-1,19.4],[3.6,3,2.9],'gold');m.cone([-7,2,9],[-12,3,15],2.4,.5,'gold');m.group();m.cone([10,-1,18.8],[13.4,-1,18.2],1.7,1.1,'egg');for(const s of[-1,1]){m.group();m.ball([9.2,-1+s*2,20.6],.9,'pit');m.group(.5);m.cone([6,-1+s*1.8,21.4],[4,-1+s*3,26],1.1,.3,'bone');m.cone([-1,1+s*4,11],[-5,1+s*8,16],1.6,.4,'egg')}});
// ---- Outils, tenus par le milieu
const tool=(key,w,h,f)=>pic(key,.5,w,h,h/2,f,{...FACE,under:true});
tool('balai',18,40,m=>{m.group();m.cone([0,0,19],[0,0,-8],.9,.9,'wood');m.group(1);for(const x of[-3,-1,1,3])m.cone([x*.4,0,-7],[x*1.4,0,-19],1.5,1.2,'sand',{tex:'fur'});m.group();m.box([0,.6,-8],[2.4,1.6,.9],'blood')});
tool('arrosoir',38,28,m=>{m.group();m.cyl([-3,0,-8],[-3,0,4],6,'dsteel');m.group();m.cone([2,0,-4],[11,0,4],1.5,1.1,'dsteel');m.cone([11,0,4],[13,0,5.6],1.2,2.6,'gold');m.group(.5);m.cone([-8,0,2],[-13,0,-1],1,1,'gold');m.cone([-13,0,-1],[-8,0,-6],1,1,'gold')});
tool('sac',20,22,m=>{m.group(1);m.oval([0,0,-3],[7,6,6.4],'sand',{tex:'cloth'});m.group();m.cyl([0,0,3],[0,0,5],3.6,'leather');m.group();for(const x of[-2,0,2])m.ball([x,1,6.4],1.7,'eGold',{lit:-1})});
tool('louche',18,30,m=>{m.group();m.cone([0,0,13],[0,0,-6],.9,.9,'wood');m.group();m.oval([0,0,-9],[4.6,4.4,3.6],'bone');m.group();m.oval([0,.6,-7.4],[3.4,3.4,1.6],'gold')});
tool('bol',20,20,m=>{m.group();m.oval([0,0,-1.4],[7,7,4.6],'blue');m.group();m.cyl([0,0,1],[0,0,2.8],6.6,'blue');m.group();m.cyl([0,0,2],[0,0,3.4],5.2,'gold')});
tool('luth',38,22,m=>{m.group(1);m.oval([-8,0,-2],[7.6,3.4,6.6],'wood',{tex:'wood'});m.group();m.oval([-7,3,-1.6],[2,1,2],'pit');m.group(.6);m.cone([-2,0,0],[12,0,4.6],1.4,1.1,'leather');m.cone([12,0,4.6],[15.6,0,3.6],1.4,.8,'bone');m.group();m.cone([-10,3.4,-2],[12,1.6,5],.35,.35,'bone')});
tool('coco',20,26,m=>{m.group();m.oval([0,0,-3],[6.6,6.6,6.4],'brown',{tex:'fur'});m.group();m.cyl([0,0,0],[0,0,2.4],5.8,'white');m.group();m.cone([1,0,2],[4,0,11],.7,.7,'bone');m.group();m.tri([-7,0,6],[-1,0,8],[-2,0,1],.6,'egg')});
pic('marteau',.95,22,38,33,m=>{m.group();m.cone([0,0,0],[0,0,24],1.1,1.1,'wood');m.group();m.box([0,0,26],[7,3,3.6],'steel');m.group();m.box([5,0,26],[1.4,3.4,4],'dsteel')},FACE);
// ---- Petites images posées pixel par pixel
const ascii=(key,at,frames,pal)=>{if(only&&!only.some(k=>key.startsWith(k)))return;const fr=frames.map(s=>{const L=s.trim().split('\n').map(r=>r.trim()),im=new Img(L[0].length,L.length);L.forEach((r,y)=>[...r].forEach((c,x)=>{if(c!=='.')im.set(x,y,c==='k'?INK:hex(pal[c]))}));return im});put(key,at,fr,fr[0].w/2,Math.round(fr[0].h*at))};
ascii('note',.5,[`....kkkkk
....kwwwk
....kwkwk
....kwkkk
....kwk..
....kwk..
.kkkkwk..
kwwwwwk..
kwwwwwk..
kwwwwk...
.kkkk....`],{w:'#ffffff'});
ascii('zzz',.5,[`kkkkkkkk.
kwwwwwwk.
kkkkwwkk.
..kwwkk..
.kwwkk...
kwwwwwwk.
kkkkkkkk.`],{w:'#e0fbff'});
ascii('coeur',.5,[`.kkk.kkk.
kppakpppk
kpaapappk
kpppppppk
kdppppppk
.kdpppdk.
..kdpdk..
...kdk...
....k....`],{p:'#f0709a',a:'#ffd0dc',d:'#b03868'});
ascii('moineau',.92,[`........kkk..
.......kbbbk.
.......kbwbkk
kk....kbbbkgk
kbkkkkbbbbkk.
.kbddddbbbk..
.kkdddbbssk..
...kkbbssk...
.....kkkk....
.....k.k.....`],{b:'#785346',d:'#523538',s:'#d0c2a6',w:'#ffffff',g:'#d9ae55'});
ascii('papillon',.5,[`.kkk...kkk.
klllk.klllk
klvllklluvk
klllvkvlllk
.klllklllk.
..kvvkvvk..
.kvlvkvlvk.
.kvvk.kvvk.
..kk...kk..`.replace(/u/g,'l')],{l:'#bba9ea',v:'#7650a8'});
// ---- Sols des deux campements
const patch=(key,w,h,ramp,seed)=>{if(only&&!only.includes(key))return;const im=new Img(w,h),P=ramp.map(hex);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const X=(x+.5-w/2)/(w/2-4),Y=(y+.5-h/2)/(h/2-4),d=Math.hypot(X,Y)+(noise(x*.09,y*.18,seed)-.5)*.34+BAYER[(y&3)*4+(x&3)]*.12;if(d>1)continue;const n=noise(x*.05,y*.11,seed+2)*.6+noise(x*.2,y*.4,seed+4)*.4;let k=floor(n*4.6+BAYER[(y&3)*4+(x&3)]*.6);if(d>.93)k=0;im.set(x,y,P[max(0,min(P.length-1,k))])}put(key,.5,[im],w/2,h/2)};
patch('neige_sol',190,105,['#4c6590','#7793b8','#93a8c6','#b4cadd','#d9e9f4'],3);patch('sable_sol',175,98,['#4f3841','#7d5d56','#94736a','#a98872','#c2a684'],8);

// ---- Planches
const pack=(list,W)=>{let x=0,y=0,row=0;const pos=[];for(const f of list){if(x+f.w>W){x=0;y+=row;row=0}pos.push([x,y]);x+=f.w+1;row=max(row,f.h+1)}const im=new Img(W,y+row);list.forEach((f,i)=>im.draw(f,...pos[i]));return[im,pos]};
/** Bords vides ôtés, les mêmes pour toutes les images d'une chose. */
for(const q of out){const{w,h}=q.frames[0];let l=w,r=0,t=h,b=0;for(const f of q.frames)for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(f.d[(y*w+x)*4+3]){l=min(l,x);r=max(r,x);t=min(t,y);b=max(b,y);if((x===0||y===0||x===w-1||y===h-1)&&!/_sol$/.test(q.key)&&w>16)q.cut=1}if(q.cut)console.log('touche le bord :',q.key);q.frames=q.frames.map(f=>f.crop(l,t,r-l+1,b-t+1));q.ox-=l;q.oy-=t}
out.sort((a,b)=>b.frames[0].h-a.frames[0].h);
const[sheet,pos]=pack(out.flatMap(q=>q.frames),1024),meta={};let n=0;
for(const q of out)meta[q.key]={w:q.frames[0].w,h:q.frames[0].h,ox:q.ox,oy:q.oy,y:+q.at.toFixed(4),at:q.frames.flatMap(()=>pos[n++])};
const[head]=pack(faces.map(f=>f[1]),(PORTRAIT+1)*7);
const D=only?new URL('file:///'+process.argv[3].replaceAll('\\','/')+'/'):new URL('../../src/dragon/',import.meta.url);
if(only){sheet.up(3).save(new URL('essai.png',D));if(faces.length)head.up(3).save(new URL('visages.png',D))}
else{sheet.save(new URL('images/village.png',D));fs.writeFileSync(new URL('village.json',D),JSON.stringify({faces:faces.map(f=>f[0]),art:meta}));head.save(new URL('images/visages.png',D))}
console.log(out.length,'dessins',sheet.w+'x'+sheet.h);
