import zipfile, io, json, random, collections, numpy as np, torch, time
from PIL import Image
from transformers import AutoModel
torch.set_num_threads(1)
random.seed(5)
z=zipfile.ZipFile('plantwild.zip')
files=collections.defaultdict(list)
for n in z.namelist():
    if n.startswith('plantwild/images/') and not n.endswith('/'): files[n.split('/')[2]].append(n)
MAPPED={'apple black rot','apple leaf','apple rust','apple scab','blueberry leaf','bell pepper leaf','bell pepper leaf spot','cherry leaf','cherry powdery mildew','corn gray leaf spot','corn leaf','corn northern leaf blight','corn rust','citrus greening disease','grape black rot','grape leaf','grape leaf spot','peach leaf','potato early blight','potato late blight','potato leaf','raspberry leaf','soybean leaf','squash powdery mildew','strawberry leaf','strawberry leaf scorch','tomato bacterial leaf spot','tomato early blight','tomato late blight','tomato leaf','tomato leaf mold','tomato mosaic virus','tomato septoria leaf spot','tomato yellow leaf curl virus'}
old=set(f for c,f in json.load(open('pw.json')))
sel=[]
for c,fs in files.items():
    if c not in MAPPED: continue
    fs=sorted(fs); random.shuffle(fs)
    sel+= [(c,f) for f in fs if f not in old][:190]
print(len(sel),flush=True)
import os
m=AutoModel.from_pretrained('facebook/dinov2-small').eval()
mean=torch.tensor([0.485,0.456,0.406]).view(3,1,1); std=torch.tensor([0.229,0.224,0.225]).view(3,1,1)
def prep(im,flip):
    im=im.resize((224,224),Image.BILINEAR)
    if flip: im=im.transpose(Image.FLIP_LEFT_RIGHT)
    return (torch.from_numpy(np.asarray(im).copy()).permute(2,0,1).float()/255-mean)/std

import sys
CH=128; os.makedirs('pwd',exist_ok=True)
t0=time.time()
for i in range(0,len(sel),CH):
    fn=f'pwd/{i}.npy'
    if os.path.exists(fn): continue
    if time.time()-t0>95: print('pause at',i); sys.exit(0)
    ims=[Image.open(io.BytesIO(z.read(f))).convert('RGB') for c,f in sel[i:i+CH]]
    out=[]
    for j in range(0,len(ims),16):
        x=torch.stack([prep(im,False) for im in ims[j:j+16]])
        with torch.no_grad(): h=m(pixel_values=x).last_hidden_state
        out.append(torch.cat([h[:,0],h[:,1:].mean(1)],1).numpy())
    np.save(fn,np.concatenate(out))
json.dump(sel,open('pw_b.json','w'))
np.save('pw_b_f0.npy',np.concatenate([np.load(f'pwd/{i}.npy') for i in range(0,len(sel),CH)])); print('ALLDONE')
