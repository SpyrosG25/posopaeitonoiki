from PIL import Image
import numpy as np
D='../src/buildings/'
N={'0':'a','1':'b','2':'c'}
for v in '012':
  for l in '01':
    a=np.array(Image.open(f'b{v}{l}.png').convert('RGBA')).astype(np.float32)
    a=a[20:1110,100:900]                       # 800x1090
    h,w=a.shape[:2]
    # faint shadow-catcher haze out, and soft edges so no tile border shows
    if l=='1':
      c=a[...,:3];L=c.mean(2,keepdims=True);r,g,b=c[...,0],c[...,1],c[...,2]
      k=(np.clip((r-b-45)/25,0,1)*np.clip((g-140)/30,0,1))[...,None]
      a[...,:3]=c+k*((c-L)*.55+np.array([6,-6,-14]))
    al=a[...,3]; al=np.where(al<20,al*(al/20)**1.5,al)
    x=np.linspace(0,1,w)[None];y=np.linspace(0,1,h)[:,None]
    m=np.clip((1-x)/.2,0,1)*np.clip(x/.03,0,1)*np.clip((1-y)/.05,0,1)
    solid=np.clip((al-200)/40,0,1)             # never fade the building itself
    a[...,3]=al*np.maximum(m,solid*(al>235))
    Image.fromarray(a.clip(0,255).astype(np.uint8)).save(D+N[v]+('-lit' if l=='1' else '')+'.webp',quality=84,method=6)
