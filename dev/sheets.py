import sys,glob
from PIL import Image
pre=sys.argv[1]; f=sorted(glob.glob(pre+'*.png')); W,H=900,562
for k in range(0,len(f),4):
    s=Image.new('RGB',(W*2,H*2))
    for i,x in enumerate(f[k:k+4]): s.paste(Image.open(x).convert('RGB').resize((W,H),Image.LANCZOS),((i%2)*W,(i//2)*H))
    s.save(f'{pre}_sheet{k//4}.jpg',quality=88)
print(len(f))
