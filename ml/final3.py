import numpy as np, json, re, pickle
from sklearn.linear_model import LogisticRegression
from sklearn.neural_network import MLPClassifier
from scipy.optimize import minimize_scalar
from scipy.special import softmax
exec(open('final2.py').read().split("\npd=json.load")[0])
pd=json.load(open('pd.json')); D=np.load('d_pd.npy')
ypd=np.array([I(pdm[o['label']]) if o['label'] in pdm else -1 for o in pd]); spd=np.array([o['split'] for o in pd])
pv=json.load(open('pv.json')); PV=np.load('d_pv.npy'); ypv=np.array([pvm[o['pvlabel']] for o in pv]); spv=np.array([o['split'] for o in pv])
pw=json.load(open('pw.json'))+json.load(open('pw_b.json')); P0=np.concatenate([np.load('pw_f0.npy'),np.load('pw_b_f0.npy')])
ypw=np.array([I(pwmap[c]) if c in pwmap else OTH for c,f in pw])
neg=np.load('d_neg_tr.npy'); nte=np.load('d_neg_te.npy')
rng=np.random.RandomState(0)
pdkeep=[i for i in range(len(pd)) if ypd[i]>=0]
pdtr=[i for i in pdkeep if spd[i]=='train']; pdte=[i for i in pdkeep if spd[i]=='test']; rng.shuffle(pdtr)
pdva=pdtr[:len(pdtr)//5]; pdfit=pdtr[len(pdtr)//5:]
r=rng.rand(len(pw)); pwte=np.where(r<0.2)[0]; pwva=np.where((r>=0.2)&(r<0.3))[0]; pwfit=np.where(r>=0.3)[0]
pvtr=np.where(spv=='train')[0]; pvte=np.where(spv=='test')[0]
nva=neg[:240]; nfit=neg[240:]
X=np.concatenate([D[pdfit],P0[pwfit],PV[pvtr],nfit]); y=np.concatenate([ypd[pdfit],ypw[pwfit],ypv[pvtr],np.full(len(nfit),NPL)])
w=np.concatenate([np.full(len(pdfit),2.),np.full(len(pwfit),2.),np.ones(len(pvtr)),np.ones(len(nfit))])
Xv=np.concatenate([D[pdva],P0[pwva],nva]); yv=np.concatenate([ypd[pdva],ypw[pwva],np.full(len(nva),NPL)])
mu=X.mean(0); sd=X.std(0)+1e-6; z=lambda A:(A-mu)/sd
print('train',len(X),'val',len(Xv))
def fitT(lg):
    return minimize_scalar(lambda t:-np.log(softmax(lg(Xv)/t,1)[np.arange(len(yv)),yv]+1e-9).mean(),bounds=(.3,6),method='bounded').x
res={}
for C in [0.003,0.01,0.03]:
    m=LogisticRegression(C=C,max_iter=3000).fit(z(X),y,sample_weight=w)
    lg=lambda A,m=m: z(A)@m.coef_.T+m.intercept_
    res[f'LR C={C}']=(lg,None)
# MLP: field data duplicated instead of weights
dup=np.repeat(np.arange(len(X)),w.astype(int))
mlp=MLPClassifier((512,),alpha=1e-2,early_stopping=True,validation_fraction=0.1,max_iter=60,random_state=0).fit(z(X[dup]),y[dup])
def mlp_lg(A): 
    p=mlp.predict_proba(z(A)); return np.log(p+1e-9)
res['MLP512']=(mlp_lg,mlp)
sets=[('PlantDoc FIELD test',D[pdte],ypd[pdte]),('PlantWild held-out',P0[pwte][ypw[pwte]<38],ypw[pwte][ypw[pwte]<38]),('PlantVillage LAB',PV[pvte],ypv[pvte])]
best=None
for name,(lg,_) in res.items():
    T=fitT(lg); P=lambda A:softmax(lg(A)/T,1)
    p=P(Xv); cf=p.max(1); pr=p.argmax(1); thr=0.8
    print(name,'T',round(T,2))
    for nm,A,yy in sets:
        q=P(A); pr=q.argmax(1); cf=q.max(1); ok=pr==yy; a=(cf>=thr)&(pr<38)
        print(f'   {nm:22s} top1={ok.mean():.3f} answered={a.mean():.3f} right_when_answered={ok[a].mean() if a.any() else 0:.3f} conf_wrong={((~ok)&a).mean():.3f}')
    q=P(nte); print('   non-plant rejected',((q.argmax(1)>=38)|(q.max(1)<thr)).mean().round(3))
    pickle.dump(None,open('/dev/null','wb'))
m=LogisticRegression(C=0.01,max_iter=3000).fit(z(X),y,sample_weight=w); assert m.classes_.tolist()==list(range(40))
lg=lambda A: z(A)@m.coef_.T+m.intercept_; T=fitT(lg)
rr=lambda a,n=5: np.round(a,n).tolist()
json.dump(dict(classes=ids+['__not_plant__','__other_plant__'],mean=rr(mu),std=rr(sd),W=rr(m.coef_,4),b=rr(m.intercept_,4),temperature=float(T),threshold=0.8),open('head_v3.json','w'),separators=(',',':'))
print('saved head_v3 T',T)
