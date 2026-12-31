"""Dessine à plat les silhouettes des filtres (src/ui/body-parts*.webp) à partir des photos du corps.
Usage : node scripts/build-body-parts.mjs <dossier> puis python3 scripts/build-body-parts.py <dossier>
"""
import os, sys
from PIL import Image, ImageFilter
import numpy as np
S=os.path.join(sys.argv[1],'')
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../src/ui/')
M=['chest','lats','upper_back','traps','front_delts','side_delts','rear_delts','biceps','triceps','forearms','quads','hamstrings','glutes','adductors','abductors','calves','abs','lower_back']
rd=lambda i: np.asarray(Image.open(S+f'{i}.png').convert('RGBA')).astype(float)
base=rd(-1); al=base[...,3]/255
def blur(a,r):
  n=int(3*r)+1; k=np.exp(-np.arange(-n,n+1)**2/(2*r*r)); k/=k.sum()
  for ax in (0,1): a=sum(kk*np.roll(a,o,axis=ax) for o,kk in zip(range(-n,n+1),k))
  return a
lum=base[...,:3].mean(2)
body=np.where(base[...,3]>200,1.0,0); body[1168:]*=al[1168:]>.98   # sans l'ombre au sol
w=blur(body,9)+1e-6; ratio=lum*body/(blur(lum*body,9)/w+1e-6)
line=np.clip((0.955-blur(ratio,1.2))/0.10,0,1)*body
inner=blur(body,3); line=np.maximum(line,np.clip((0.93-inner)/0.35,0,1)*body*.8)
mask={}
for i,m in enumerate(M):
  d=rd(i); red=(d[...,0]-d[...,1])-(base[...,0]-base[...,1])
  mask[m]=np.clip((blur(red,2.5)-48)/22,0,1)*body
G={'back':['lats','upper_back','traps','lower_back'],'chest':['chest'],'shoulders':['front_delts','side_delts','rear_delts'],'arms':['biceps','triceps','forearms'],'legs':M[10:16],'core':['abs']}
F,B=300,900
up=lambda c:(c,430,480); leg=lambda c:(c,840,520)
view={'all':(F,645,1100),'back':up(B),'chest':up(F),'shoulders':(F,400,480),'arms':(F,470,560),'legs':(F,850,620),'core':(F,480,480),
 'lats':up(B),'upper_back':up(B),'traps':(B,360,440),'lower_back':(B,520,440),'front_delts':(F,380,440),'side_delts':(F,380,440),'rear_delts':(B,380,440),'biceps':(F,430,520),'triceps':(B,430,520),'forearms':(F,490,570),
 'quads':leg(F),'hamstrings':(B,790,480),'glutes':(B,640,460),'adductors':(F,760,460),'abductors':(F,690,480),'calves':(B,950,480)}
keys=list(view); T=192; C=6; R=-(-len(keys)//C)
fig=Image.new('RGBA',(T*C,T*R)); on=Image.new('RGBA',(T*C,T*R))
fill,ink=np.array([206,199,186]),np.array([112,104,92])
rgb=fill*(1-line[...,None]*.85)+ink*line[...,None]*.85
FI=Image.fromarray(np.dstack([rgb,blur(body,.8)*255]).clip(0,255).astype('uint8'),'RGBA')
for k,n in enumerate(keys):
  c,y,s=view[n]; box=(c-s//2,y-s//2,c+s//2,y+s//2); at=(k%C*T,k//C*T)
  half=np.zeros_like(body); (half.__setitem__((slice(None),slice(0,600)),1) if c==F else half.__setitem__((slice(None),slice(600,1200)),1))
  a=np.max([mask[m] for m in (M if n=='all' else G.get(n,[n]))],axis=0)*half*(1-.55*line)
  f=np.asarray(FI).copy(); f[...,3]=(f[...,3]*half).astype('uint8')
  fig.paste(Image.fromarray(f,'RGBA').crop(box).resize((T,T),Image.LANCZOS),at)
  z=np.zeros(a.shape+(4,),'uint8'); z[...,3]=(a*255).astype('uint8'); on.paste(Image.fromarray(z,'RGBA').crop(box).resize((T,T),Image.LANCZOS),at)
fig.save(OUT+'body-parts.webp',quality=55,method=6); on.save(OUT+'body-parts-on.webp',quality=50,method=6)
