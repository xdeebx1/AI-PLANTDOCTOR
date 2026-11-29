import numpy as np, json, re
from sklearn.linear_model import LogisticRegression
from scipy.optimize import minimize_scalar
from scipy.special import softmax, log_softmax
ids=re.findall(r"^\s*\['([^']+)'",open('/tmp/repo/src/data/diseases.ts').read(),re.M); NP=38
order=sorted(range(38),key=lambda i:ids[i].lower())   # PV label k -> repo idx order[k]
pvm={k:order[k] for k in range(38)}
I=lambda s:ids.index(s)
pdm={'Apple Scab Leaf':'Apple___Apple_scab','Apple leaf':'Apple___healthy','Apple rust leaf':'Apple___Cedar_apple_rust','Bell_pepper leaf spot':'Pepper,_bell___Bacterial_spot','Bell_pepper leaf':'Pepper,_bell___healthy','Blueberry leaf':'Blueberry___healthy','Cherry leaf':'Cherry_(including_sour)___healthy','Corn Gray leaf spot':'Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot','Corn leaf blight':'Corn_(maize)___Northern_Leaf_Blight','Corn rust leaf':'Corn_(maize)___Common_rust_','Peach leaf':'Peach___healthy','Potato leaf early blight':'Potato___Early_blight','Potato leaf late blight':'Potato___Late_blight','Raspberry leaf':'Raspberry___healthy','Soyabean leaf':'Soybean___healthy','Squash Powdery mildew leaf':'Squash___Powdery_mildew','Strawberry leaf':'Strawberry___healthy','Tomato Early blight leaf':'Tomato___Early_blight','Tomato Septoria leaf spot':'Tomato___Septoria_leaf_spot','Tomato leaf':'Tomato___healthy','Tomato leaf bacterial spot':'Tomato___Bacterial_spot','Tomato leaf late blight':'Tomato___Late_blight','Tomato leaf mosaic virus':'Tomato___Tomato_mosaic_virus','Tomato leaf yellow virus':'Tomato___Tomato_Yellow_Leaf_Curl_Virus','Tomato mold leaf':'Tomato___Leaf_Mold','grape leaf':'Grape___healthy','grape leaf black rot':'Grape___Black_rot'}
pd=json.load(open('pd.json')); D=np.load('d_pd.npy')
keep=[i for i,o in enumerate(pd) if o['label'] in pdm]
ypd=np.array([I(pdm[o['label']]) if o['label'] in pdm else -1 for o in pd])
spd=np.array([o['split'] for o in pd])
rng=np.random.RandomState(0)
tr=[i for i in keep if spd[i]=='train']; te=[i for i in keep if spd[i]=='test']; rng.shuffle(tr)
nv=int(.2*len(tr)); va=tr[:nv]; fit=tr[nv:]
pv=json.load(open('pv.json')); PV=np.load('d_pv.npy'); ypv=np.array([pvm[o['pvlabel']] for o in pv]); spv=np.array([o['split'] for o in pv])
ntr=np.load('d_neg_tr.npy'); nte=np.load('d_neg_te.npy'); nva=ntr[:240]; nfit=ntr[240:]
pvtr=np.where(spv=='train')[0]; pvva=pvtr[::6]; pvfit=np.setdiff1d(pvtr,pvva); pvte=np.where(spv=='test')[0]
def stack(pdi,pvi,neg): return np.concatenate([D[pdi],PV[pvi],neg]),np.concatenate([ypd[pdi],ypv[pvi],np.full(len(neg),NP)])
Xf,yf=stack(fit,pvfit,nfit); Xv,yv=stack(va,pvva,nva)
wf=np.concatenate([np.full(len(fit),2.0),np.ones(len(pvfit)),np.ones(len(nfit))])
mu=Xf.mean(0); sd=Xf.std(0)+1e-6; z=lambda X:(X-mu)/sd
best=None
for C in [0.003,0.01,0.03]:
    clf=LogisticRegression(C=C,max_iter=3000).fit(z(Xf),yf,sample_weight=wf)
    a=(clf.predict(z(Xv))==yv).mean(); print('C',C,'val',round(a,3),flush=True)
    if best is None or a>best[0]: best=(a,C,clf)
_,C,clf=best
cls=list(clf.classes_); assert cls==list(range(39)),cls
W,b=clf.coef_,clf.intercept_; lg=lambda X:z(X)@W.T+b
# calibrate temperature on PlantDoc-val (field) part only
Xp=np.concatenate([D[va],nva]); yp=np.concatenate([ypd[va],np.full(len(nva),NP)])
T=minimize_scalar(lambda t:-log_softmax(lg(Xp)/t,1)[np.arange(len(yp)),yp].mean(),bounds=(.3,5),method='bounded').x
probs=lambda X:softmax(lg(X)/T,1)
p=probs(D[va]); cf=p.max(1); ok=p.argmax(1)==ypd[va]
thr=0.7
for t in np.arange(0.3,0.96,0.01):
    m=cf>=t
    if m.sum()>=0.1*len(m) and ok[m].mean()>=0.95: thr=round(float(t),2); break
print('C',C,'T',round(T,3),'thr',thr)
def rep(name,X,y):
    p=probs(X); pr=p.argmax(1); cf=p.max(1); ok=pr==y; acc_=(cf>=thr)&(pr!=NP)
    print(f'{name}: n={len(y)} top1={ok.mean():.3f} answered={acc_.mean():.3f} correct_when_answered={ok[acc_].mean() if acc_.any() else 0:.3f} confident_wrong={((~ok)&acc_).mean():.3f}')
rep('FIELD photos (PlantDoc official test, never used)',D[te],ypd[te])
rep('LAB photos (PlantVillage held-out)',PV[pvte],ypv[pvte])
pn=probs(nte); print('non-plant rejected (400 unseen):',((pn.argmax(1)==NP)|(pn.max(1)<thr)).mean().round(3))
p=probs(D[te]); pr=p.argmax(1); a=(p.max(1)>=thr)&(pr!=NP)
print('FIELD: right plant (any condition) top1:',np.mean([ids[x].split('___')[0]==ids[y].split('___')[0] if x!=NP else False for x,y in zip(pr,ypd[te])]).round(3))
for t in [0.5,0.7,0.8,0.9]:
    m=p.max(1)>=t; print('  thr',t,'answered',m.mean().round(3),'correct',(pr[m]==ypd[te][m]).mean().round(3))
np.savez('final_head.npz',W=W,b=b,mu=mu,sd=sd,T=T,thr=thr)
