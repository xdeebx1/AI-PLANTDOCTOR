import torch, json, numpy as np, time
from PIL import Image
from transformers import AutoModel
torch.set_num_threads(1)
m=AutoModel.from_pretrained('facebook/dinov2-small').eval()
mean=torch.tensor([0.485,0.456,0.406]).view(3,1,1); std=torch.tensor([0.229,0.224,0.225]).view(3,1,1)
def prep(p):
    im=Image.open(p).convert('RGB').resize((224,224),Image.BILINEAR)
    return (torch.from_numpy(np.asarray(im).copy()).permute(2,0,1).float()/255-mean)/std
def emb(paths):
    out=[]
    for i in range(0,len(paths),16):
        x=torch.stack([prep(p) for p in paths[i:i+16]])
        with torch.no_grad(): h=m(pixel_values=x).last_hidden_state
        out.append(torch.cat([h[:,0],h[:,1:].mean(1)],1).numpy())
        if i%320==0: print(i,time.time(),flush=True)
    return np.concatenate(out)

import glob
pv=json.load(open('pv.json')); np.save('d_pv.npy',emb([o['path'] for o in pv])); print('pv done',flush=True)
ref=sorted(glob.glob('/tmp/repo/public/images/classes/*.jpg')); json.dump(ref,open('ref.json','w')); np.save('d_ref.npy',emb(ref)); print('ref done',flush=True)
