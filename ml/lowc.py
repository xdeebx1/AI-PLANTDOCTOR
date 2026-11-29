import numpy as np, json
from scipy.special import softmax
exec(open('final3.py').read().split("res={}")[0])
h=json.load(open('head_v3.json')); W=np.array(h['W']); b=np.array(h['b']); mu_=np.array(h['mean']); sd_=np.array(h['std']); T=h['temperature']; thr=h['threshold']
P=lambda A: softmax((((A-mu_)/sd_)@W.T+b)/T,1)
for nm,A,yy in [('PlantDoc FIELD test',D[pdte],ypd[pdte]),('PlantWild held-out',P0[pwte][ypw[pwte]<38],ypw[pwte][ypw[pwte]<38])]:
    p=P(A); sup=p[:,:38]; top=p.argmax(1); conf=(top<38)&(p.max(1)>=thr)
    r=np.argsort(-sup,1)[:,:3]; t1=r[:,0]==yy; t3=(r==yy[:,None]).any(1)
    lo=~conf
    print(nm,'n',len(yy),'| confident: share',conf.mean().round(3),'right',t1[conf].mean().round(3),'confident_wrong_of_all',((~t1)&conf).mean().round(3),
      '| low-confidence: share',lo.mean().round(3),'best-guess right',t1[lo].mean().round(3),'right answer within top-3',t3[lo].mean().round(3),'| overall top1',t1.mean().round(3),'top3',t3.mean().round(3))
q=P(nte); print('non-plant hard-refused (top=not_plant):',(q.argmax(1)==38).mean().round(3),'| top=other or low score:',(((q.argmax(1)>=38)|(q.max(1)<thr))).mean().round(3))
