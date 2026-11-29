import pyarrow.parquet as pq, io, json, collections, random
from PIL import Image
out=[]
for fn,split,per in [('pv00.parquet','train',36),('pv01.parquet','test',14)]:
    cnt=collections.Counter()
    pf=pq.ParquetFile(fn)
    for rg in range(pf.num_row_groups):
        for r in pf.read_row_group(rg).to_pylist():
            l=r['label']
            if cnt[l]>=per: continue
            cnt[l]+=1
            im=Image.open(io.BytesIO(r['image']['bytes'])).convert('RGB'); im.thumbnail((320,320))
            p=f"pv/{split}_{l}_{cnt[l]}.jpg"; im.save(p,quality=88); out.append(dict(path=p,pvlabel=l,split=split))
json.dump(out,open('pv.json','w')); print(len(out))
