import {Model,lerp,add,mul,sub,norm} from './px.mjs';
const sin=Math.sin,cos=Math.cos,TAU=Math.PI*2;
const rotX=a=>p=>[p[0],p[1]*cos(a)-p[2]*sin(a),p[1]*sin(a)+p[2]*cos(a)],rotY=a=>p=>[p[0]*cos(a)+p[2]*sin(a),p[1],-p[0]*sin(a)+p[2]*cos(a)],rotZ=a=>p=>[p[0]*cos(a)-p[1]*sin(a),p[0]*sin(a)+p[1]*cos(a),p[2]],mv=(x,y,z)=>p=>[p[0]+x,p[1]+y,p[2]+z];
const chain=(...f)=>p=>f.reduceRight((q,g)=>g(q),p);
export {rotX,rotY,rotZ,mv,chain};
/** Une silhouette humaine. `walk` : phase 0..1, `hit` : avancement d'un coup 0..1. */
export function human(o){
 const m=new Model(),w=o.walk,st=w==null?0:sin(w*TAU),bob=w==null?(o.idle?sin(o.idle*TAU)*.5:0):Math.abs(cos(w*TAU))*1.3-.4,H=o.big??1,h=o.hit;
 const lean=h!=null?.05+.3*sin(Math.min(1,h)*Math.PI):w!=null?.12:0,tw=h!=null?(-.9+1.9*Math.min(1,h*1.5)):st*.2;
 const hip=13*H,cloth=o.cloth,arm=o.arm??cloth;
 if(o.ride)for(const s of[-1,1]){m.group(1.5);const k=[4.2,s*7.2,hip-3.4],f=[2.6,s*8,hip-10.5];m.cone([0,s*2.6,hip],k,2.9,2.4,o.leg);m.cone(k,f,2.3,2,o.boot);m.oval(add(f,[1.4,0,-.6]),[3.4,2,1.7],o.boot)}else for(const s of[-1,1]){const f=st*s*5,up=w!=null?Math.max(0,cos(w*TAU)*s)*2.6:0;m.group(1.5);m.cone([0,s*2.6,hip],[f*.55+1,s*3.1,hip*.52+up],2.7,2.2,o.leg);m.cone([f*.55+1,s*3.1,hip*.52+up],[f,s*3.2,2.2+up],2.2,1.9,o.boot);m.oval([f+1.2,s*3.2,1.7+up],[3.4,2,1.7],o.boot)}
 m.with(chain(mv(0,0,bob+hip),rotY(lean),rotZ(tw*.5)),()=>{
  m.group(2);m.cone([0,0,0],[0,0,9.5],4.1,4.9,cloth,{tex:o.plate?null:'cloth'});m.oval([0,0,10],[3.8,6.2,3.2],cloth);
  if(o.robe){m.group(1);for(let i=0;i<8;i++){const a=i/8*TAU,sw=sin((w??o.idle??0)*TAU+a)*.7;m.cone([cos(a)*2,sin(a)*2.4,3],[cos(a)*(5.4+sw),sin(a)*5.6,-hip+3],2.4,2.2,cloth,{tex:'cloth'})}}
  m.group();m.cyl([0,0,.4],[0,0,2.3],4.9,o.belt??'leather');m.box([4.6,0,1.3],[.7,1.3,1.3],'gold');
  if(o.plate){m.group(1);m.oval([1.4,0,7.6],[4.3,5.4,4.6],o.plate);m.box([5.2,0,7],[.6,.7,3],o.trim??'gold');for(const s of[-1,1]){m.group();m.oval([0,s*7.2,11.6],[3.9,3.5,3],o.plate);m.cone([0,s*8.4,13.6],[-.5,s*11,17],1.3,.3,o.horn??'bone')}}
  if(o.scarf){m.group(1);m.cyl([0,0,12],[0,0,14],3.9,o.scarf);const q=(w??o.idle??0)*TAU;m.cone([-3,1,13],[-8,2+sin(q),10+sin(q)],1.7,1.4,o.scarf);m.cone([-8,2+sin(q),10+sin(q)],[-13,2+sin(q+1.4)*2,9+sin(q+1)*1.6],1.4,.8,o.scarf)}
  if(o.cape){m.group(1.4);const q=(w??o.idle??0)*TAU,b=w!=null?4:1;for(let i=-2;i<=2;i++){const y=i*2.6;m.cone([-3.4,y*.8,11],[-5.6-b*.5,y*1.15,3],1.7,1.7,o.cape,{tex:'cloth'});m.cone([-5.6-b*.5,y*1.15,3],[-7-b-sin(q+i)*.9,y*1.35,-hip+4],1.7,1.5,o.cape,{tex:'cloth'})}}
  if(o.quiver){m.group();m.cyl([-4,-2,2],[-6.5,3,14],2.2,'leather');for(const d of[-1,0,1])m.cone([-6.5+d*.6,3+d,14],[-7+d*.6,4+d,17.5],.8,.8,d?'teal':'bone')}
  // Tête
  m.with(mv(0,0,o.neck??0),()=>{const z=18.5;
   if(o.beast){m.group(1.5);m.oval([.5,0,z],[4.6,4.2,4.3],o.beast,{tex:'scale'});m.cone([3,0,z-1],[8.6,0,z-2],2.7,1.7,o.beast);m.cone([3,0,z-3.4],[7.4,0,z-4.6],1.5,1,o.beast,{dim:1});for(const s of[-1,1]){m.group();m.cone([-1,s*2.8,z+2.8],[-6,s*4.6,z+7],1.4,.3,'bone');m.ball([3.9,s*2.8,z+1],1.05,o.eye??'eGreen')}}
   else if(o.skull){m.group(1);m.oval([0,0,z+.6],[4.7,4.3,4.6],'bone');m.box([3,0,z-3.4],[1.9,2.3,1.4],'bone');for(const s of[-1,1]){m.group();m.ball([3.9,s*1.8,z+.3],1.45,'pit');m.ball([4.9,s*1.8,z+.3],.75,o.eye??'eBlue')}}
   else{m.group();m.oval([.4,0,z],[4.5,4.3,4.8],'skin');if(!o.helm)for(const s of[-1,1])m.oval([4.7,s*1.9,z+.2],[.8,.8,1.2],'pit')}
   if(o.hair){m.group(1.2);m.oval([-1.9,0,z+2.2],[4.4,4.9,4.1],o.hair,{tex:'fur'});for(let i=0;i<5;i++){const a=-1+i*.5;m.cone([1,a*3,z+4.6],[3.6,a*4.4,z+3.4-(i&1)*.8],1.4,.6,o.hair)}m.cone([-2,0,z+4.6],[-5.5,1,z+7],1.6,.4,o.hair);if(o.braid){m.cone([-4,0,z],[-6.5,-1,z-7],2,1.7,o.hair);m.cone([-6.5,-1,z-7],[-6,-1,z-13],1.7,.8,o.hair)}}
   if(o.hood){m.group(1.4);m.oval([-1.9,0,z+1],[5,5.4,5.6],o.hood);m.cone([-3,0,z+4],[-8,0,z+5.5],2.7,.6,o.hood);m.cone([-2,0,z-4],[-1,0,z-6],5,5.4,o.hood);if(!o.face){m.group();m.oval([2.9,0,z-.3],[2.7,3.1,3.5],'pit');for(const s of[-1,1])m.ball([5.2,s*1.4,z],.85,o.eye??'eViolet')}}
   if(o.helm){m.group(1);m.oval([0,0,z+.5],[5.1,5,5.3],o.helm);m.box([3.3,0,z-2.6],[2.1,3.3,2],o.helm);m.group();m.box([4.9,0,z+.1],[.8,3.5,.75],'pit');for(const s of[-1,1]){m.ball([5.5,s*1.6,z+.1],.7,o.eye??'eBlue');m.group(.6);m.cone([-.5,s*4.4,z+2.5],[-3,s*8.4,z+6],1.8,1.2,o.horn??'bone');m.cone([-3,s*8.4,z+6],[-.5,s*9.6,z+11],1.2,.3,o.horn??'bone')}if(o.crest){m.group(1);for(let i=0;i<5;i++)m.cone([2.4-i*1.6,0,z+5],[.4-i*2.2,0,z+8.6-i*.6],1.2,.6,o.crest)}}
   o.face?.call?.(null,m,z);o.hat?.(m,z);
   if(o.antlers)for(const s of[-1,1]){m.group();m.cone([-1,s*3,z+4],[-2.6,s*6.4,z+9],1,.7,'bone');m.cone([-2.6,s*6.4,z+9],[-1,s*7,z+14],.7,.3,'bone');m.cone([-2.4,s*6,z+8],[1.8,s*8,z+10],.6,.3,'bone')}});
  // Bras
  const pose=o.pose?.(h,w,st)??{},A=(s,hand,el)=>{const sh=[0,s*6.4,10.8],e=el??lerp(sh,hand,.5).map((v,i)=>v+[-1.6,s*1.6,-1][i]);m.group(1);m.cone(sh,e,2.2,1.9,arm);m.cone(e,hand,1.9,1.6,o.glove??arm);m.ball(hand,1.8,o.hand??'skin')};
  const rh=pose.r??[3.4-st*3,-8,2.6],lh=pose.l??[3.4+st*3,8,2.6];A(-1,rh,pose.re);A(1,lh,pose.le);o.gear?.(m,rh,lh,pose,h);
 });
 if(o.tail){m.group(1.5);const q=(w??o.idle??0)*TAU;let p=[-3,0,hip];for(let i=1;i<=6;i++){const n=[-3-i*3,sin(q+i*.7)*i*.6,hip-i*2.1+(i>4?(i-4)*1.6:0)];m.cone(p,n,2.6-i*.33,2.3-i*.33,o.tail);p=n}}
 return m}
const blade=(m,h,d,L,mat,o={})=>{const u=norm(d),e=add(h,mul(u,L)),s=norm(o.side??[u[2],0,-u[0]]);m.group();m.cone(add(h,mul(u,-3)),add(h,mul(u,2)),.8,.8,'leather');m.cone(add(add(h,mul(u,2)),mul(s,-3)),add(add(h,mul(u,2)),mul(s,3)),.9,.9,'gold');m.group();const w=o.w??1.5;m.box(add(h,mul(u,2+L*.5)),[L*.5,.7,w],mat,{ax:[u,[u[1]*s[2]-u[2]*s[1],u[2]*s[0]-u[0]*s[2],u[0]*s[1]-u[1]*s[0]],s],rd:.5});m.cone(e,add(e,mul(u,2.5)),w*.8,.3,mat);if(o.glow){m.group();m.cone(add(h,mul(u,4)),add(h,mul(u,L*.9)),.6,.4,o.glow)}};
const swing=h=>{if(h==null)return null;const a=-2.1+3.5*Math.min(1,h*1.35);return[cos(a),sin(a)]};
export const HEROES={
 aventurier:o=>human({...o,cloth:'leather',arm:'bone',leg:'brown',boot:'leather',scarf:'red',hair:'brown',cape:null,pose:h=>{const s=swing(h);return s?{r:[8*s[0]+1,8*s[1]-2,7],l:[3,7,4]}:{r:[5,-7.5,4]}},gear:(m,r,l,p,h)=>{const s=swing(h);blade(m,r,s?[s[0],s[1],.1]:[.75,-.12,.7],13,'steel',{w:1.3})}}),
 briselame:o=>human({...o,big:1.1,cloth:'dsteel',plate:'steel',leg:'dsteel',boot:'dsteel',helm:'steel',crest:'red',cape:'red',glove:'dsteel',hand:'steel',pose:h=>{const s=swing(h);return s?{r:[8*s[0]+1,8*s[1]-1,7],l:[7*s[0]+1,7*s[1]+2,6]}:{r:[5,-6.5,6],l:[4,8,3]}},gear:(m,r,l,p,h)=>{const s=swing(h);blade(m,r,s?[s[0],s[1],.12]:[.3,-.35,1],24,'steel',{w:2.6,glow:'eGold'})}}),
 tisse_vent:o=>human({...o,cloth:'teal',leg:'brown',boot:'leather',hood:'teal',face:true,cape:'teal',quiver:true,arm:'leather',pose:h=>h==null?{l:[6,7.5,5],r:[3,-7.5,3]}:{l:[10,3,10.5],r:[2-3*Math.min(1,h*1.6)*(h<.75?1:0),-5,10.5]},gear:(m,r,l,p,h)=>{const U=[.18,.12,1],pt=t=>add(l,add(mul(U,t*11),[(1-t*t)*3.4-1.4,0,0]));m.group(.6);for(let i=-3;i<3;i++)m.cone(pt(i/3),pt((i+1)/3),1.15-Math.abs(i+.5)*.12,1.15-Math.abs(i+.5)*.12,'wood');m.ball(pt(1),1.2,'gold');m.ball(pt(-1),1.2,'gold');if(h!=null&&h<.75){m.group();m.cone(pt(1),r,.3,.3,'bone');m.cone(pt(-1),r,.3,.3,'bone');m.cone(r,add(l,[6,0,0]),.6,.6,'bone');m.ball(add(l,[7,0,0]),1.2,'eGreen')}else{m.group();m.cone(pt(1),pt(-1),.3,.3,'bone')}}}),
 encriere:o=>human({...o,robe:true,cloth:'blue',arm:'blue',leg:'night',boot:'night',hair:'lilac',braid:true,trim:'lilac',belt:'lilac',pose:h=>h==null?{r:[4.5,-8,6],l:[6,6,6]}:{r:[7,-7,8+6*Math.min(1,h*1.6)],l:[9,5,9]},gear:(m,r,l,p,h)=>{m.group();m.cone(add(r,[-.5,0,-13]),add(r,[1,0,14]),.9,.9,'wood');m.group(.8);const t=add(r,[1,0,14]);m.cone(t,add(t,[3,0,3.5]),1.4,.6,'gold');m.cone(t,add(t,[-3,0,3.5]),1.4,.6,'gold');m.group();m.ball(add(t,[0,0,4]),h==null?2.4:2.4+2*sin(Math.min(1,h)*3.14),'eViolet');m.group();m.box(add(l,[1.5,0,1]),[2.8,3.2,.9],'violet');m.box(add(l,[1.5,0,1.7]),[2.4,2.8,.7],'bone')}}),
 faucheuse:o=>human({...o,robe:true,cloth:'night',arm:'night',leg:'night',boot:'night',hood:'violet',cape:'violet',belt:'lilac',eye:'eViolet',hand:'bone',pose:h=>{const s=swing(h);return s?{r:[7*s[0]+1,7*s[1]-1,6],l:[5*s[0]+1,5*s[1]+3,8]}:{r:[5,-7,5],l:[4,7,4]}},gear:(m,r,l,p,h)=>{const s=swing(h),u=s?norm([s[0],s[1],.05]):norm([.1,-.12,1]),a=add(r,mul(u,s?-9:-15)),b=add(r,mul(u,17)),side=s?[-s[1],s[0],0]:[.9,.35,0];m.group();m.cone(a,b,.95,.95,'wood');m.group(.6);let q=b;for(let i=1;i<=6;i++){const t=i/6,n=add(b,add(mul(side,t*17),mul(u,3*sin(t*2.6)-t*t*7)));m.cone(q,n,2.5*(1.12-t),2.5*(1-t)+.35,i>4?'eViolet':'steel');q=n}m.group();m.ball(b,1.7,'gold')}}),
};
/** Dragon à quatre pattes. Toutes les longueurs sont en pixels. */
export function dragon(o){
 const m=new Model(),t=(o.t??0)*TAU,skin=o.skin,belly=o.belly??'bone',L=o.len??20,B=o.bulk??8,Z=o.high??15,tx=o.tex??'scale',br=sin(t)*.5,w=o.walk==null?null:o.walk*TAU;
 const hipP=[-L*.5,0,Z],chest=[L*.5,0,Z+2+br*.6];
 // corps
 m.group(B*.55);m.cone(hipP,[0,0,Z+.5+br*.4],B*.86,B*(.98+br*.02),skin,{tex:tx});m.cone([0,0,Z+.5+br*.4],chest,B*.98,B*1.02,skin,{tex:tx});
 // cou en S
 const nk=o.neck??18,nr=B*.6,hz=o.lift??1,sway=sin(t+.6)*1.2;const N=[add(chest,[B*.4,0,B*.25])];const steps=6;for(let i=1;i<=steps;i++){const u=i/steps;N.push([chest[0]+B*.4+nk*(.55*u+.3*sin(u*3.1)*(hz>.6?-.45:.2))+nk*.25*u*u,sway*u*u+(o.turn??0)*u*u*8,chest[2]+B*.25+nk*hz*sin(u*1.5)*.95])}
 for(let i=0;i<steps;i++)m.cone(N[i],N[i+1],nr*(1.25-.75*i/steps),nr*(1.25-.75*(i+1)/steps),skin,{tex:tx});
 // queue
 let p=[-L*.5-B*.3,0,Z];const tl=o.tail??34,T=[p];for(let i=1;i<=8;i++){const u=i/8,n=[-L*.5-B*.3-tl*u*.88,sin(t+u*4)*tl*.09*u+(o.curl??.35)*tl*u*u,Math.max(2.4,Z*(1-u*1.25)+u*u*4.5)];m.cone(p,n,B*.72*(1.02-u+.125),B*.72*(1.02-u)+.5,skin,{tex:tx});p=n;T.push(n)}
 if(o.tailTip==='spade'){m.group();m.tri(add(p,[1,3.5,0]),add(p,[1,-3.5,0]),add(p,[-6,2,1]),.8,o.wing??skin)}
 if(o.tailTip==='club'){m.group(1);m.ball(p,B*.42,'stone');for(const a of[0,1,2,3])m.cone(p,add(p,[-3*cos(a*1.6),5*sin(a*1.6),3]),1.4,.3,'bone')}
 // ventre
 if(belly!=='none'){m.group(3);m.cone([-L*.35,0,Z-B*.42],[L*.5,0,Z-B*.32],B*.62,B*.7,belly);for(let i=0;i<steps-1;i++)m.cone(add(N[i],[nr*.55,0,-nr*.35]),add(N[i+1],[nr*.42,0,-nr*.25]),nr*(.9-.6*i/steps),nr*(.9-.6*(i+1)/steps),belly)}
 // pattes
 const leg=(x,s,k,f)=>{const ph=w==null?0:w+k,fx=w==null?0:sin(ph)*L*.17,up=w==null?0:Math.max(0,cos(ph))*3,y=s*B*.86,kn=[x+(f?-2:3)+fx*.4,s*(B*1.08),Z*.48+up*.6],ft=[x+(f?2:0)+fx,s*B*1.12,1.6+up],r=B*(o.legs??.4);m.group(2);m.cone([x,y*.8,Z-1],kn,r*1.35,r*.85,skin,{tex:tx});m.cone(kn,ft,r*.85,r*.68,skin);m.oval(add(ft,[1.6,0,0]),[r*1.25,r*.95,1.7],skin);m.group();for(const c of[-1,0,1])m.cone(add(ft,[r*1.1+1,c*r*.6,-.1]),add(ft,[r*1.1+(o.claw??3),c*r*.75,-1]),.9,.25,o.nail??'bone')};
 leg(-L*.45,-1,0,0);leg(-L*.45,1,Math.PI,0);if(!o.wyvern){leg(L*.45,-1,Math.PI,1);leg(L*.45,1,0,1)}
 // tête
 const h=N[steps],hs=o.head??1,jaw=o.jaw??0,dn=o.nod??.18;m.with(chain(mv(...h),rotZ((o.turn??0)*.5+sway*.03),rotY(dn),p=>mul(p,hs)),()=>{
  m.group(1.6);m.oval([1.5,0,.6],[5.6,4.6,4.3],skin,{tex:tx});m.cone([4,0,.3],[12,0,-1],3.4,2.3,skin,{tex:tx});m.oval([12.4,0,-.4],[2.2,2.5,1.8],skin);
  for(const s of[-1,1])m.cone([1,s*2.6,3.4],[6.6,s*2.5,2.6],1.5,.9,skin);
  m.group(1);m.with(chain(mv(2,0,-2),rotY(jaw)),()=>{m.cone([0,0,-1],[9,0,-1.6],2.6,1.5,belly==='none'?skin:belly);if(jaw>.2){m.group();for(const s of[-1,1])for(const x of[5,8])m.cone([x,s*1.5,-.6],[x,s*1.5,1.3],.6,.2,'bone')}});
  if(jaw>.2){m.group();m.cone([3,0,-1.6],[9,0,-2.2],1.9,1.2,o.fire??'eBlue')}
  for(const s of[-1,1]){m.group();m.oval([5.2,s*3.3,1.7],[1.25,.8,.95],o.eye??'eBlue');for(const x of[8,10.6])m.cone([x,s*2,-1.8],[x+.2,s*2.1,-3.7],.7,.2,'bone');
   const hm=o.horn??'bone';m.group(.6);
   if(o.horns==='ram'){let q=[-1,s*3.6,3.6];for(let i=1;i<=8;i++){const a=i*.72,n=[-3+5.6*cos(a+1.2)*(.98-i*.03),s*(4.6+i*.5),2+5.6*sin(a+1.2)*(.98-i*.03)];m.cone(q,n,2.5-i*.22,2.3-i*.22,hm);q=n}}
   else if(o.horns==='stag'){const a=[-2,s*3,3.8],b=[-8,s*6,10],c=[-9,s*7.4,18];m.cone(a,b,1.7,1.3,hm);m.cone(b,c,1.3,.4,hm);m.cone(b,[-2,s*9,14],1,.3,hm);m.cone(lerp(b,c,.45),[-14,s*8,15],.9,.3,hm)}
   else if(o.horns==='none'){}
   else{const k=o.hornLen??1;m.cone([-1.5,s*3,3.4],[-8*k,s*4.8,7.5*k],2,1.4,hm);m.cone([-8*k,s*4.8,7.5*k],[-14*k,s*4.4,8.6*k],1.4,.3,hm);m.group();m.cone([-1.5,s*4.4,0],[-6,s*7,-.4],1.3,.3,hm)}
   if(o.frill){m.group();for(let i=0;i<3;i++)m.tri([0,s*4,2-i*2.5],[-1,s*4,-.5-i*2.5],[-8,s*(10-i),6-i*5.5],.55,o.frill)}}
  if(o.crown){for(let i=0;i<5;i++){const a=(i-2)*.7;m.group();m.cone([.5-Math.abs(i-2)*1.4,sin(a)*4.2,4],[0-Math.abs(i-2)*2,sin(a)*5.6,10-Math.abs(i-2)*1.4],1.3,.3,o.crown)}}
  if(o.beard){m.group(1);for(const s of[-1,0,1])m.cone([4,s*1.6,-3.4],[2.4,s*2.6,-10+Math.abs(s)*2],1.7,.5,o.beard,{tex:'fur'})}});
 // crêtes
 if(o.spine){m.group();const pts=[...T.slice(1,7).reverse().map((q,i)=>[q,B*.72*(.2+i*.13)]),[[-L*.3,0,Z],B*.9],[[0,0,Z+.5],B],[[L*.3,0,Z+1.5],B],...N.slice(1,6).map((q,i)=>[q,nr*(1.1-.13*i)])];const g=o.spineLen??1;for(const[q,r]of pts){const k=(1.5+r*.55)*g;m.cone(add(q,[1,0,r*.75]),add(q,[-k*.55,0,r+k]),Math.min(2.2,r*.32+.4),.3,o.spine)}}
 // ailes
 if(o.wing){const sp=o.span??34,fl=(o.flap??.5)+(o.beat??.07)*sin(t),mem=o.wing,bone=o.wingBone??skin;for(const s of[-1,1]){const sh=[L*.28,s*B*.75,Z+B*.75],el=add(sh,[-sp*.02,s*sp*.3*cos(fl),sp*.34*sin(fl)+sp*.12]),wr=add(el,[sp*.12,s*sp*.26*cos(fl),sp*.4*sin(fl)+sp*.12]);
   m.group(.8);m.cone(sh,el,B*.27+.6,B*.18+.6,bone);m.cone(el,wr,B*.18+.6,B*.12+.5,bone);m.group();m.cone(wr,add(wr,[3.5,s*1,3]),1,.25,'bone');
   const up=sin(fl),tips=[[.08,.62,.36],[-.02,.74,-.06],[-.14,.56,-.44],[-.28,.24,-.66]].map(q=>add(wr,[q[0]*sp,s*q[1]*sp*(1.1-.35*up),(q[2]*(.55+.5*up)+(up-.6)*.25)*sp]));const root=[-L*.4,s*B*.7,Z+B*.45];const fan=[...tips,root];
   m.group(.5);tips.forEach(q=>m.cone(wr,q,B*.1+.45,.35,bone));
   m.group();for(let i=0;i<fan.length-1;i++){const a=fan[i],b=fan[i+1],mid=lerp(lerp(a,b,.5),wr,o.torn&&i%2?.45:.24);m.tri(wr,a,mid,.4,mem,{dim:i&1});m.tri(wr,mid,b,.4,mem,{dim:i&1})}m.tri(wr,el,root,.4,mem);m.tri(el,sh,root,.4,mem)}}
 o.extra?.(m,{N,T,h,L,B,Z,t});return m}
