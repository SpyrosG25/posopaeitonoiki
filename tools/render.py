import sys
from model import scene
for a in sys.argv[1:]:
    v,l=int(a[0]),a[1]=='1';scene(v,l,f'./b{a}.png',900,1180,44)
