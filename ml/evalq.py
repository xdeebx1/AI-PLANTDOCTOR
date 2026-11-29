import onnxruntime as ort, numpy as np, json, glob
from PIL import Image
from scipy.special import softmax
exec(open('final.py').read().split("pd=json.load")[0])  # ids, maps
H=np.load('final_head.npz'); W,b,mu,sd,T,thr=H['W'],H['b'],H['mu'],H['sd'],float(H['T']),float(H['thr'])
s=ort.InferenceSession('dino_q.onnx',providers=['CPUExecutionProvider'])
mean=np.array([0.485,0.456,0.406],'f').reshape(3,1,1); std=np.array([0.229,0.224,0.225],'f').reshape(3,1,1)
def f(p):
    im=Image.open(p).convert('RGB').resize((224,224),Image.BILINEAR)
    x=((np.asarray(im,'f')/255).transpose(2,0,1)-mean)/std; return s.run(None,{'x':x[None]})[0][0]
def pred(F): 
    pr=softmax((((F-mu)/sd)@W.T+b)/T,-1); return pr.argmax(),pr.max()
pdj=json.load(open('pd.json')); te=[o for o in pdj if o['split']=='test' and o['label'] in pdm]
ok=ans=cw=0
for o in te:
    k,c=pred(f(o['path'])); y=ids.index(pdm[o['label']]); a=(c>=thr and k!=38)
    ok+=k==y; ans+=a; cw+=(a and k!=y)
print('INT8 FIELD test n',len(te),'top1',round(ok/len(te),3),'answered',round(ans/len(te),3),'confident_wrong',round(cw/len(te),3))
neg=json.load(open('neg.json'))['test'][:100]; r=sum((lambda kc:(kc[0]==38 or kc[1]<thr))(pred(f(p))) for p in neg); print('INT8 non-plant rejected',r,'/100')
ref=sorted(glob.glob('/tmp/repo/public/images/classes/*.jpg'))
ok2=sum(1 for p in ref if (lambda kc: kc[0]!=38 and p.split('/')[-1][:-4]==re.sub(r'^-|-$','',re.sub(r'[^a-z0-9]+','-',ids[kc[0]].lower())))(pred(f(p))))
print('encyclopedia reference images (these are PlantVillage-style, seen in lab data style) correct:',ok2,'/',len(ref))
