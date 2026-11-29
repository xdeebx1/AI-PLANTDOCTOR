import pyarrow.parquet as pq, io, sys, collections, json
from PIL import Image
out=[]
for fn,split in [('test-00000-of-00001.parquet','test'),('train-00000-of-00002.parquet','train'),('train-00001-of-00002.parquet','train')]:
    pf=pq.ParquetFile(fn)
    for rg in range(pf.num_row_groups):
        t=pf.read_row_group(rg).to_pylist()
        for r in t:
            cats=r['objects']['category']
            if not cats: continue
            c=collections.Counter(cats).most_common(1)[0][0]
            im=Image.open(io.BytesIO(r['image']['bytes'])).convert('RGB'); im.thumbnail((320,320))
            p=f"pd/{r['image_id']}.jpg"; im.save(p,quality=88)
            out.append(dict(path=p,label=c,split=split,ncls=len(set(cats))))
json.dump(out,open('pd.json','w'))
print(len(out),collections.Counter(o['label'] for o in out))
