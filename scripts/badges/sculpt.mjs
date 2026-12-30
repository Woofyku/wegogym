// Tête de cheval et crinière sculptées par des formules (surfaces implicites) : écrit head.obj et mane.obj dans le dossier donné.
import { writeFileSync } from 'node:fs';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
const U=(a,b,k)=>{const h=clamp(.5+.5*(b-a)/k,0,1);return mix(b,a,h)-k*h*(1-h)};const cut=(a,b,k)=>-U(-a,b,k);
const ball=(x,y,z,c,r)=>{const p=[(x-c[0])/r[0],(y-c[1])/r[1],(z-c[2])/r[2]];const k0=Math.hypot(...p),k1=Math.hypot(p[0]/r[0],p[1]/r[1],p[2]/r[2]);return k1<1e-9?-Math.min(...r):k0*(k0-1)/k1};
const limb=(x,y,z,a,b,ra,rb,f=1)=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],p=[(x-a[0]*1),y-a[1],z-a[2]];p[0]=(x-a[0])/f;const t=clamp((p[0]*d[0]+p[1]*d[1]+p[2]*d[2])/(d[0]**2+d[1]**2+d[2]**2),0,1);return (Math.hypot(p[0]-d[0]*t,p[1]-d[1]*t,p[2]-d[2]*t)-mix(ra,rb,t))*Math.min(1,f)};
function head(px,y,z){const x=Math.abs(px);
 // crâne et chanfrein
 let d=limb(x,y,z,[0,.85,.03],[0,.53,.36],.18,.125,.8);
 d=U(d,limb(x,y,z,[0,.53,.36],[0,.33,.52],.122,.105,.86),.05);
 // joue (ganache) ronde et marquée
 d=U(d,ball(x,y,z,[.055,.6,.07],[.095,.2,.2]),.025);
 // mâchoire
 d=U(d,limb(x,y,z,[0,.45,.16],[0,.27,.4],.095,.062,.85),.04);
 // bout du nez, lèvres, menton
 d=U(d,ball(x,y,z,[0,.31,.545],[.1,.105,.095]),.04);
 d=U(d,ball(x,y,z,[.058,.365,.575],[.042,.055,.058]),.022);
 d=U(d,ball(x,y,z,[0,.205,.445],[.062,.052,.065]),.03);
 d=cut(d,limb(x,y,z,[0,.292,.36],[0,.222,.64],.004,.014,9),.014);
 d=cut(d,ball(x,y,z,[.09,.375,.612],[.028,.04,.032]),.01);
 // crête osseuse sous l'oeil, arcade, orbite
 d=U(d,limb(x,y,z,[.118,.67,.19],[.09,.52,.35],.022,.014),.02);
 d=cut(d,ball(x,y,z,[.17,.735,.2],[.06,.055,.075]),.025);
 d=U(d,ball(x,y,z,[.118,.742,.175],[.034,.036,.044]),.006);
 d=U(d,limb(x,y,z,[.112,.83,.11],[.132,.775,.235],.03,.02),.016);
 // cou droit, planté au milieu des épaules : il s'élargit vers les trapèzes, et la tête peut tourner autour de son axe (z = -.2)
 let n=limb(x,y,z,[0,.8,-.05],[0,.5,-.18],.175,.2,.82);
 n=U(n,limb(x,y,z,[0,.5,-.18],[0,.12,-.2],.2,.27,.95),.08);
 n=U(n,limb(x,y,z,[0,.12,-.2],[0,-.3,-.2],.27,.42,1),.1);
 d=U(d,n,.06);
 // sillon entre joue et cou
 d=cut(d,limb(x,y,z,[.17,.8,-.1],[.16,.4,-.05],.03,.04),.05);
 // oreilles
 let e=limb(x,y,z,[.085,.97,-.03],[.12,1.25,.03],.06,.004,.85);
 e=U(e,ball(x,y,z,[.1,1.07,-.01],[.05,.12,.052]),.02);
 e=cut(e,limb(x,y,z,[.112,1.02,.055],[.125,1.18,.055],.036,.006),.008);
 return U(d,e,.03)}
// crinière : grandes mèches en lames, couchées vers l'arrière
const crest=[[1.0,.05],[.97,-.1],[.89,-.2],[.77,-.28],[.63,-.33],[.49,-.37],[.35,-.41],[.2,-.45]];
const L=[];const N=15;for(let i=0;i<12;i++){const u=i/(N-1)*(crest.length-1),j=Math.min(crest.length-2,Math.floor(u)),f=u-j;const y=mix(crest[j][0],crest[j+1][0],f),z=mix(crest[j][1],crest[j+1][1],f);const s=i%2?1:-1;const len=.22+.06*Math.sin(i*2.1)+.05*(i/N);const a=mix(1.05,-.55,i/(N-1));// vers l'arrière, puis tombante
 const d=[-Math.cos(a)*0+Math.sin(a)*0,0];L.push({a:[s*.02,y-.03,z+.07],b:[s*.05,y+Math.sin(a)*len*.55,z-Math.cos(a)*len*.6],c:[s*.03,y+Math.sin(a-.5)*len*.9,z-Math.cos(a-.5)*len*1.15]})}
// toupet
const F=[{a:[0,.99,.02],b:[.02,.96,.17],c:[.035,.83,.23]},{a:[0,1,.0],b:[-.04,.98,.15],c:[-.05,.87,.2]}];
function mane(x,y,z){let d=1;for(const {a,b,c} of [...L,...F]){const m=U(limb(x,y,z,a,b,.095,.07,.62),limb(x,y,z,b,c,.07,.003,.62),.02);d=U(d,m,.008)}return d}
const EDGES=[];for(let a=0;a<8;a++)for(const b of [1,2,4])if(!(a&b))EDGES.push([a,a|b].map(c=>[c&1,(c>>1)&1,c>>2]));
function mesh(f,[x0,y0,z0],[x1,y1,z1],h,file){const P=[],I=[];const [nx,ny,nz]=[x1-x0,y1-y0,z1-z0].map(v=>Math.ceil(v/h)+1),at=(i,j,k)=>i+nx*(j+ny*k),v=new Float32Array(nx*ny*nz);
for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)v[at(i,j,k)]=f(x0+i*h,y0+j*h,z0+k*h);const id=new Int32Array(v.length).fill(-1);
for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){let n=0;const p=[0,0,0];for(const [a,b] of EDGES){const va=v[at(i+a[0],j+a[1],k+a[2])],vb=v[at(i+b[0],j+b[1],k+b[2])];if(va<0===vb<0)continue;const t=va/(va-vb);for(let c=0;c<3;c++)p[c]+=mix(a[c],b[c],t);n++}if(!n)continue;id[at(i,j,k)]=P.length;P.push([x0+(i+p[0]/n)*h,y0+(j+p[1]/n)*h,z0+(k+p[2]/n)*h])}
const q=(a,b,c,d,fl)=>I.push(fl?[a,d,c,b]:[a,b,c,d]);
for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const s=v[at(i,j,k)]<0;if(s!==v[at(i+1,j,k)]<0)q(id[at(i,j-1,k-1)],id[at(i,j,k-1)],id[at(i,j,k)],id[at(i,j-1,k)],!s);if(s!==v[at(i,j+1,k)]<0)q(id[at(i-1,j,k-1)],id[at(i-1,j,k)],id[at(i,j,k)],id[at(i,j,k-1)],!s);if(s!==v[at(i,j,k+1)]<0)q(id[at(i-1,j-1,k)],id[at(i,j-1,k)],id[at(i,j,k)],id[at(i-1,j,k)],!s)}
writeFileSync(file,P.map(p=>'v '+p.map(c=>c.toFixed(5)).join(' ')).join('\n')+'\n'+I.map(f=>'f '+f.map(i=>i+1).join(' ')).join('\n')+'\n');console.log(file,P.length)}
const out=process.argv[2]??'.';
// bride : des lanières posées sur la peau, là où un plan coupe la tête, près d'un point
const strap=(x,y,z,[py,pz],[ny,nz],w,reach)=>{const n=Math.hypot(ny,nz);const side=Math.abs((y-py)*ny+(z-pz)*nz)/n-w;const d=head(x,y,z);return Math.max(d-.02,-d-.02,side,Math.hypot(y-py,z-pz)-reach)};
const NOSE=[.5,.36],POLL=[.95,-.04],CHEEK=[.5,.24];
const bridle=(x,y,z)=>Math.min(strap(x,y,z,NOSE,[-.73,.69],.026,.24),strap(x,y,z,[(POLL[0]+CHEEK[0])/2,(POLL[1]+CHEEK[1])/2],[CHEEK[1]-POLL[1],POLL[0]-CHEEK[0]],.022,.275),strap(x,y,z,[.86,.13],[.5,.85],.022,.17));
// armure du chanfrein : une coque sur le devant de la tête, ouverte autour de l'œil
const armor=(x,y,z)=>{const front=(y-.62)*.7+(z-.2)*.72-.03;const eye=Math.hypot((y-.745)/1,(z-.185)/1.1)-.075;const low=y-.43+(z-.4)*.35;const top=.98-y;return Math.max(head(x,y,z)-.022,-(head(x,y,z)+.02),-front,-eye,-low,-top)};
mesh(head,[-.4,-.45,-.8],[.4,1.34,.76],.011,out+'/head.obj');mesh(mane,[-.18,-.6,-1.25],[.18,1.45,.4],.011,out+'/mane.obj');
mesh(bridle,[-.32,.2,-.3],[.32,1.12,.7],.008,out+'/bridle.obj');mesh(armor,[-.3,.38,-.1],[.3,1.02,.68],.009,out+'/armor.obj');
// anneaux de la bride : sur la joue, là où les lanières se croisent
const skin=(y,z)=>{let x=.4;while(x>0&&head(x,y,z)>.028)x-=.002;return x};
const rings=[[.5,.24],[.86,.016]].flatMap(([y,z])=>[1,-1].map(s=>[s*skin(y,z),y,z,s*Math.PI/2]));
writeFileSync(out+'/rings.json',JSON.stringify(rings));
