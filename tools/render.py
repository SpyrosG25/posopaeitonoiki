import sys
from model import scene
for a in sys.argv[1:]:
    v,m=a.split('-');scene(int(v),m,f'{v}-{m}.png',780,1022,40)
