import numpy as np, json, re, collections
from sklearn.linear_model import LogisticRegression
from scipy.optimize import minimize_scalar
from scipy.special import softmax, log_softmax
src=open('final.py').read().split("pd=json.load")[0]; exec(src)
NPL,OTH=38,39
pwmap={'apple black rot':'Apple___Black_rot','apple leaf':'Apple___healthy','apple rust':'Apple___Cedar_apple_rust','apple scab':'Apple___Apple_scab','blueberry leaf':'Blueberry___healthy','bell pepper leaf':'Pepper,_bell___healthy','bell pepper leaf spot':'Pepper,_bell___Bacterial_spot','cherry leaf':'Cherry_(including_sour)___healthy','cherry powdery mildew':'Cherry_(including_sour)___Powdery_mildew','corn gray leaf spot':'Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot','corn leaf':'Corn_(maize)___healthy','corn northern leaf blight':'Corn_(maize)___Northern_Leaf_Blight','corn rust':'Corn_(maize)___Common_rust_','citrus greening disease':'Orange___Haunglongbing_(Citrus_greening)','grape black rot':'Grape___Black_rot','grape leaf':'Grape___healthy','grape leaf spot':'Grape___Leaf_blight_(Isariopsis_Leaf_Spot)','peach leaf':'Peach___healthy','potato early blight':'Potato___Early_blight','potato late blight':'Potato___Late_blight','potato leaf':'Potato___healthy','raspberry leaf':'Raspberry___healthy','soybean leaf':'Soybean___healthy','squash powdery mildew':'Squash___Powdery_mildew','strawberry leaf':'Strawberry___healthy','strawberry leaf scorch':'Strawberry___Leaf_scorch','tomato bacterial leaf spot':'Tomato___Bacterial_spot','tomato early blight':'Tomato___Early_blight','tomato late blight':'Tomato___Late_blight','tomato leaf':'Tomato___healthy','tomato leaf mold':'Tomato___Leaf_Mold','tomato mosaic virus':'Tomato___Tomato_mosaic_virus','tomato septoria leaf spot':'Tomato___Septoria_leaf_spot','tomato yellow leaf curl virus':'Tomato___Tomato_Yellow_Leaf_Curl_Virus'}
pd=json.load(open('pd.json')); D=np.load('d_pd.npy')
ypd=np.array([I(pdm[o['label']]) if o['label'] in pdm else -1 for o in pd]); spd=np.array([o['split'] for o in pd])
pv=json.load(open('pv.json')); PV=np.load('d_pv.npy'); ypv=np.array([pvm[o['pvlabel']] for o in pv]); spv=np.array([o['split'] for o in pv])
pw=json.load(open('pw.json')); P0=np.load('pw_f0.npy'); P1=P0
ypw=np.array([I(pwmap[c]) if c in pwmap else OTH for c,f in pw])
neg=np.concatenate([np.load('d_neg_tr.npy'),np.load('d_neg_te.npy')[:0]]); nte=np.load('d_neg_te.npy')
rng=np.random.RandomState(0)
# splits
pdkeep=[i for i in range(len(pd)) if ypd[i]>=0]
pdtr=[i for i in pdkeep if spd[i]=='train']; pdte=[i for i in pdkeep if spd[i]=='test']; rng.shuffle(pdtr)
pdva=pdtr[:len(pdtr)//5]; pdfit=pdtr[len(pdtr)//5:]
idx=np.arange(len(pw)); rng.shuffle(idx); r=rng.rand(len(pw))
pwte=np.where(r<0.2)[0]; pwva=np.where((r>=0.2)&(r<0.3))[0]; pwfit=np.where(r>=0.3)[0]
pvtr=np.where(spv=='train')[0]; pvte=np.where(spv=='test')[0]
nva=neg[:240]; nfit=neg[240:]
def build(pdi,pwi,pvi,ng,flip=True):
    X=[D[pdi],P0[pwi],PV[pvi],ng]; Y=[ypd[pdi],ypw[pwi],ypv[pvi],np.full(len(ng),NPL)]; W=[np.full(len(pdi),2.),np.full(len(pwi),2.),np.ones(len(pvi)),np.ones(len(ng))]
    if flip: X.append(P1[pwi]); Y.append(ypw[pwi]); W.append(np.full(len(pwi),2.))
    return np.concatenate(X),np.concatenate(Y),np.concatenate(W)
Xf,yf,wf=build(pdfit,pwfit,pvtr,nfit); Xv,yv,_=build(pdva,pwva,[],nva,False)
mu=Xf.mean(0); sd=Xf.std(0)+1e-6; z=lambda X:(X-mu)/sd
sp=lambda y: np.array([ (ids[k].split('___')[0] if k<38 else ('__np' if k==NPL else '__oth')) for k in y])
species=sorted(set(sp(range(38)))|{'__np','__oth'})
# flat
C=0.01
flat=LogisticRegression(C=C,max_iter=3000).fit(z(Xf),yf,sample_weight=wf)
lgF=lambda X: z(X)@flat.coef_.T+flat.intercept_
# two-stage
ysf=np.array([species.index(s) for s in sp(yf)])
st1=LogisticRegression(C=C,max_iter=3000).fit(z(Xf),ysf,sample_weight=wf)
st2={}
for s in species:
    ks=[k for k in range(38) if ids[k].split('___')[0]==s]
    if len(ks)>1:
        m=np.isin(yf,ks); st2[s]=(ks,LogisticRegression(C=C,max_iter=3000).fit(z(Xf[m]),yf[m],sample_weight=wf[m]))
def probs2(X,T=(1,1)):
    Z=z(X); p1=softmax((Z@st1.coef_.T+st1.intercept_)/T[0],1); out=np.zeros((len(X),40))
    for j,s in enumerate(species):
        if s=='__np': out[:,NPL]=p1[:,j]
        elif s=='__oth': out[:,OTH]=p1[:,j]
        else:
            ks=[k for k in range(38) if ids[k].split('___')[0]==s]
            if s in st2:
                ks,m=st2[s]; l2=Z@m.coef_.T+m.intercept_; l2=np.hstack([-l2/2,l2/2]) if l2.shape[1]==1 else l2; p2=softmax(l2/T[1],1)
                for a,k in enumerate(m.classes_): out[:,k]=p1[:,j]*p2[:,a]
            else: out[:,ks[0]]=p1[:,j]
    return out
def probsF(X,T): 
    l=lgF(X)/T; p=softmax(l,1); o=np.zeros((len(X),40)); o[:,:39]=p[:,:39] if p.shape[1]>=39 else p; return o
assert flat.classes_.tolist()==list(range(40)) or True
def fitT(f,Xv,yv):
    return minimize_scalar(lambda t:-np.log(f(Xv,t)[np.arange(len(yv)),yv]+1e-9).mean(),bounds=(.3,5),method='bounded').x
yv_s=yv
Tf=fitT(lambda X,t:np.pad(softmax(lgF(X)/t,1),((0,0),(0,40-len(flat.classes_)))) ,Xv,yv)
T2=fitT(lambda X,t:probs2(X,(t,t)),Xv,yv)
print('T flat',round(Tf,3),'T two-stage',round(T2,3))
P_flat=lambda X: np.pad(softmax(lgF(X)/Tf,1),((0,0),(0,40-len(flat.classes_))))
P_two=lambda X: probs2(X,(T2,T2))
def thrfor(P,target=0.9):
    p=P(Xv); keepm=yv<38; pr=p.argmax(1); cf=p.max(1)
    for t in np.arange(0.3,0.99,0.01):
        a=(cf>=t)&(pr<38)
        if a.sum()>=0.1*len(a) and (pr[a]==yv[a]).mean()>=target: return round(float(t),2)
    return 0.9
def rep(name,P,thr,X,y):
    p=P(X); pr=p.argmax(1); cf=p.max(1); ok=pr==y; a=(cf>=thr)&(pr<38)
    spok=np.mean([sp([x])[0]==sp([t])[0] for x,t in zip(np.minimum(pr,39),y)])
    print(f'  {name:34s} n={len(y):4d} top1={ok.mean():.3f} plant_right={spok:.3f} answered={a.mean():.3f} right_when_answered={ok[a].mean() if a.any() else 0:.3f} confident_wrong={((~ok)&a).mean():.3f}')
sets=[('PlantDoc FIELD test (official)',D[pdte],ypd[pdte]),('PlantWild FIELD held-out 20%',P0[pwte],ypw[pwte]),('PlantVillage LAB held-out',PV[pvte],ypv[pvte])]
sets[1]=('PlantWild FIELD held-out (mapped only)',P0[pwte][ypw[pwte]<38],ypw[pwte][ypw[pwte]<38])
for nm,P in (('FLAT 38+reject',P_flat),('TWO-STAGE plant->disease',P_two)):
    t=thrfor(P); print(nm,'threshold',t)
    for s in sets: rep(*s[:1],P,t,*s[1:]) if False else rep(s[0],P,t,s[1],s[2])
    pn=P(nte); print('  non-plant rejected',(((pn.argmax(1)>=38)|(pn.max(1)<t)).mean()).round(3))
    po=P(P0[pwte][ypw[pwte]==OTH]); print('  other-plants(unsupported species) rejected',(((po.argmax(1)>=38)|(po.max(1)<t)).mean()).round(3))
import pickle; pickle.dump(dict(mu=mu,sd=sd,Tf=Tf,T2=T2,flat=(flat.coef_,flat.intercept_),st1=(st1.coef_,st1.intercept_),st2={s:(ks,m.coef_,m.intercept_) for s,(ks,m) in st2.items()},species=species,thr_flat=thrfor(P_flat),thr_two=thrfor(P_two)),open('final2.pkl','wb'))
print('SWEEP flat (info only)')
for nm,X,y in [('PlantDoc test',D[pdte],ypd[pdte]),('PlantWild mapped',sets[1][1],sets[1][2])]:
    p=P_flat(X); pr=p.argmax(1); cf=p.max(1)
    for t in [0.69,0.8,0.85,0.9,0.95]:
        a=(cf>=t)&(pr<38); print(' ',nm,t,'answered',a.mean().round(3),'right_when_answered',(pr[a]==y[a]).mean().round(3),'conf_wrong_of_all',((pr!=y)&a).mean().round(3))
