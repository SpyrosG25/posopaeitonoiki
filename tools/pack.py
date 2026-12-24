from PIL import Image
import numpy as np, os
D='../src/buildings/' if os.path.isdir('../src/buildings') else '/home/claude/posopaeitonoiki/src/buildings/'
for v in range(3):
  for m in ('day','dark','lit'):
    a=np.array(Image.open(f'{v}-{m}.png').convert('RGBA')).astype(np.float32)[:960]   # 780x960
    if m=='day':a[...,:3]=255*(a[...,:3]/255)**.80*np.array([1.04,1.02,1.0])   # λίγο πιο φωτεινό απόγευμα
    h,w=a.shape[:2];al=a[...,3];al=np.where(al<20,al*(al/20)**1.5,al)
    x=np.linspace(0,1,w)[None];y=np.linspace(0,1,h)[:,None]
    fade=np.clip((1-x)/.16,0,1)*np.clip(x/.03,0,1)*np.clip((1-y)/.04,0,1)   # η σκιά σβήνει στις άκρες
    a[...,3]=np.where(al>235,al,al*fade)
    Image.fromarray(a.clip(0,255).astype(np.uint8)).save(f'{D}{v}-{m}.webp',quality=84,method=6)
