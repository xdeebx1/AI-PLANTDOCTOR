"""Fine-tune EfficientNetV2-M for Dr. Nabta on a free Kaggle GPU (PlantDoc + PlantWild + PlantVillage + GVLiD + Plant Pathology 2021).

Produces two files the website already knows how to load:
  backbone.int8.onnx  -> public/model/backbone.int8.onnx
  head.json           -> public/model/head.json
and prints honest accuracy on photos that are never used for training or tuning.

Run (Colab, GPU runtime):  !pip -q install transformers onnx onnxruntime pyarrow pillow scikit-learn
                           !python finetune_colab.py
Set SMOKE=1 to do a tiny CPU dry run that only checks the pipeline works.
"""
# --- Kaggle preamble: install the few packages Kaggle does not have ---
import subprocess, sys, os
subprocess.run([sys.executable, '-m', 'pip', '-q', 'install', 'onnx', 'onnxruntime', 'pyarrow', 'timm'], check=False)
os.chdir('/kaggle/working') if os.path.isdir('/kaggle/working') else None
import os, io, re, json, glob, random, zipfile, tarfile, urllib.request, collections
import numpy as np, torch, torch.nn as nn, torch.nn.functional as F
from PIL import Image
import timm

SMOKE = os.environ.get('SMOKE') == '1'
DEV = 'cuda' if torch.cuda.is_available() else 'cpu'
EPOCHS = 1 if SMOKE else 8
RES = 256
OUT = 'out'; os.makedirs(OUT, exist_ok=True); os.makedirs('data', exist_ok=True)
random.seed(0); np.random.seed(0); torch.manual_seed(0)

IDS = ['Apple___Apple_scab','Apple___Black_rot','Apple___Cedar_apple_rust','Apple___healthy','Blueberry___healthy','Cherry_(including_sour)___Powdery_mildew','Cherry_(including_sour)___healthy','Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot','Corn_(maize)___Common_rust_','Corn_(maize)___Northern_Leaf_Blight','Corn_(maize)___healthy','Grape___Black_rot','Grape___Esca_(Black_Measles)','Grape___Leaf_blight_(Isariopsis_Leaf_Spot)','Grape___healthy','Orange___Haunglongbing_(Citrus_greening)','Peach___Bacterial_spot','Peach___healthy','Pepper,_bell___Bacterial_spot','Pepper,_bell___healthy','Potato___Early_blight','Potato___Late_blight','Potato___healthy','Raspberry___healthy','Soybean___healthy','Squash___Powdery_mildew','Strawberry___Leaf_scorch','Strawberry___healthy','Tomato___Bacterial_spot','Tomato___Early_blight','Tomato___Late_blight','Tomato___Leaf_Mold','Tomato___Septoria_leaf_spot','Tomato___Spider_mites Two-spotted_spider_mite','Tomato___Target_Spot','Tomato___Tomato_Yellow_Leaf_Curl_Virus','Tomato___Tomato_mosaic_virus','Tomato___healthy']
NPL, OTH, NCLS = 38, 39, 40   # 38 classes, "not a plant", "other plant (unsupported)"
I = IDS.index
def hf(path): return f'https://huggingface.co/datasets/{path}'
def get(url, dest):
    if not os.path.exists(dest):
        print('downloading', url); urllib.request.urlretrieve(url, dest)
    return dest

PD = {'Apple Scab Leaf':'Apple___Apple_scab','Apple leaf':'Apple___healthy','Apple rust leaf':'Apple___Cedar_apple_rust','Bell_pepper leaf spot':'Pepper,_bell___Bacterial_spot','Bell_pepper leaf':'Pepper,_bell___healthy','Blueberry leaf':'Blueberry___healthy','Cherry leaf':'Cherry_(including_sour)___healthy','Corn Gray leaf spot':'Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot','Corn leaf blight':'Corn_(maize)___Northern_Leaf_Blight','Corn rust leaf':'Corn_(maize)___Common_rust_','Peach leaf':'Peach___healthy','Potato leaf early blight':'Potato___Early_blight','Potato leaf late blight':'Potato___Late_blight','Raspberry leaf':'Raspberry___healthy','Soyabean leaf':'Soybean___healthy','Squash Powdery mildew leaf':'Squash___Powdery_mildew','Strawberry leaf':'Strawberry___healthy','Tomato Early blight leaf':'Tomato___Early_blight','Tomato Septoria leaf spot':'Tomato___Septoria_leaf_spot','Tomato leaf':'Tomato___healthy','Tomato leaf bacterial spot':'Tomato___Bacterial_spot','Tomato leaf late blight':'Tomato___Late_blight','Tomato leaf mosaic virus':'Tomato___Tomato_mosaic_virus','Tomato leaf yellow virus':'Tomato___Tomato_Yellow_Leaf_Curl_Virus','Tomato mold leaf':'Tomato___Leaf_Mold','grape leaf':'Grape___healthy','grape leaf black rot':'Grape___Black_rot'}
PW = {'apple black rot':'Apple___Black_rot','apple leaf':'Apple___healthy','apple rust':'Apple___Cedar_apple_rust','apple scab':'Apple___Apple_scab','blueberry leaf':'Blueberry___healthy','bell pepper leaf':'Pepper,_bell___healthy','bell pepper leaf spot':'Pepper,_bell___Bacterial_spot','cherry leaf':'Cherry_(including_sour)___healthy','cherry powdery mildew':'Cherry_(including_sour)___Powdery_mildew','corn gray leaf spot':'Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot','corn leaf':'Corn_(maize)___healthy','corn northern leaf blight':'Corn_(maize)___Northern_Leaf_Blight','corn rust':'Corn_(maize)___Common_rust_','citrus greening disease':'Orange___Haunglongbing_(Citrus_greening)','grape black rot':'Grape___Black_rot','grape leaf':'Grape___healthy','grape leaf spot':'Grape___Leaf_blight_(Isariopsis_Leaf_Spot)','peach leaf':'Peach___healthy','potato early blight':'Potato___Early_blight','potato late blight':'Potato___Late_blight','potato leaf':'Potato___healthy','raspberry leaf':'Raspberry___healthy','soybean leaf':'Soybean___healthy','squash powdery mildew':'Squash___Powdery_mildew','strawberry leaf':'Strawberry___healthy','strawberry leaf scorch':'Strawberry___Leaf_scorch','tomato bacterial leaf spot':'Tomato___Bacterial_spot','tomato early blight':'Tomato___Early_blight','tomato late blight':'Tomato___Late_blight','tomato leaf':'Tomato___healthy','tomato leaf mold':'Tomato___Leaf_Mold','tomato mosaic virus':'Tomato___Tomato_mosaic_virus','tomato septoria leaf spot':'Tomato___Septoria_leaf_spot','tomato yellow leaf curl virus':'Tomato___Tomato_Yellow_Leaf_Curl_Virus'}

# items: (loader_fn -> PIL.Image, label, group, split)   group = 'plantdoc'|'plantwild'|'plantvillage'|'neg'
items = []
def thumb(im): im = im.convert('RGB'); im.thumbnail((320, 320)); return im

def load_plantdoc():
    import pyarrow.parquet as pq
    for name, split in [('data/test-00000-of-00001.parquet','test'),('data/train-00000-of-00002.parquet','train'),('data/train-00001-of-00002.parquet','train')]:
        fn = get(hf('agyaatcoder/PlantDoc/resolve/main/'+name), 'data/pd_'+os.path.basename(name))
        pf = pq.ParquetFile(fn)
        for rg in range(pf.num_row_groups):
            for r in pf.read_row_group(rg).to_pylist():
                cats = r['objects']['category']
                lab = collections.Counter(cats).most_common(1)[0][0] if cats else None
                if lab in PD: items.append((thumb(Image.open(io.BytesIO(r['image']['bytes']))), I(PD[lab]), 'plantdoc', split))
                if SMOKE and len(items) > 40: return
def load_plantwild(per_class=300, per_other=15):
    z = zipfile.ZipFile(get(hf('uqtwei2/PlantWild/resolve/main/plantwild.zip'), 'data/plantwild.zip'))
    files = collections.defaultdict(list)
    for n in z.namelist():
        if n.startswith('plantwild/images/') and not n.endswith('/'): files[n.split('/')[2]].append(n)
    for c, fs in files.items():
        fs.sort(); random.shuffle(fs)
        for f in fs[:(per_class if c in PW else per_other)]:
            lab = I(PW[c]) if c in PW else OTH
            items.append((thumb(Image.open(io.BytesIO(z.read(f)))), lab, 'plantwild', 'train' if random.random() < 0.8 else 'test'))
            if SMOKE and len(items) > 80: return
def load_plantvillage(per_class=60):
    # PlantVillage label ids on this mirror follow case-insensitive alphabetical order of the folder names.
    import pyarrow.parquet as pq
    order = sorted(range(38), key=lambda i: IDS[i].lower())
    cnt = collections.Counter()
    for shard in ['00', '01']:
        pf = pq.ParquetFile(get(hf(f'dpdl-benchmark/plant_village/resolve/main/data/train-000{shard}-of-00013.parquet'), f'data/pv{shard}.parquet'))
        for rg in range(pf.num_row_groups):
            for r in pf.read_row_group(rg).to_pylist():
                k = order[r['label']]
                if cnt[k] >= per_class: continue
                cnt[k] += 1
                items.append((thumb(Image.open(io.BytesIO(r['image']['bytes']))), k, 'plantvillage', 'train' if shard == '00' else 'test'))
                if SMOKE and len(items) > 120: return
def load_negatives(n=1200):
    fn = get('https://s3.amazonaws.com/fast-ai-imageclas/imagenette2-160.tgz', 'data/imagenette.tgz')
    if not os.path.exists('data/imagenette2-160'): tarfile.open(fn).extractall('data')
    fs = sorted(glob.glob('data/imagenette2-160/*/*/*.JPEG')); random.shuffle(fs)
    for i, f in enumerate(fs[:n if not SMOKE else 30]):
        items.append((thumb(Image.open(f)), NPL, 'neg', 'train' if i < n * 0.75 else 'test'))

def load_gvlid(shards=(0, 1), keep=0.5):
    # GVLiD grape field photos, CC-BY 4.0 (Project-AgML/gvlid_grapevine_leaf_disease)
    import pyarrow.parquet as pq
    names = {0: 'Grape___Black_rot', 1: 'Grape___Esca_(Black_Measles)', 2: 'Grape___healthy', 3: 'Grape___Leaf_blight_(Isariopsis_Leaf_Spot)'}
    for k in shards:
        fn = get(hf(f'Project-AgML/gvlid_grapevine_leaf_disease/resolve/main/data/train-0000{k}-of-00004.parquet').replace('datasets/', 'datasets/'), f'data/gv{k}.parquet')
        pf = pq.ParquetFile(fn)
        for b in pf.iter_batches(batch_size=8, columns=['image', 'label']):
            for img, l in zip(b.column('image').to_pylist(), b.column('label').to_pylist()):
                if random.random() > keep: continue
                items.append((thumb(Image.open(io.BytesIO(img['bytes']))), I(names[l]), 'gvlid', 'train'))
                if SMOKE and len(items) > 200: return
def load_pp2021(shards=(3, 11, 19), keep=0.5):
    # Plant Pathology 2021 apple leaves, Apache-2.0 (timm/plant-pathology-2021), single-label images only
    import pyarrow.parquet as pq
    names = ['complex', 'frog_eye_leaf_spot', 'healthy', 'powdery_mildew', 'rust', 'scab']
    m = {'healthy': 'Apple___healthy', 'rust': 'Apple___Cedar_apple_rust', 'scab': 'Apple___Apple_scab'}
    for k in shards:
        fn = get(hf(f'timm/plant-pathology-2021/resolve/main/data/train-{k:05d}-of-00030.parquet'), f'data/pp{k}.parquet')
        pf = pq.ParquetFile(fn)
        for b in pf.iter_batches(batch_size=4, columns=['image', 'labels']):
            for img, l in zip(b.column('image').to_pylist(), b.column('labels').to_pylist()):
                if len(l) != 1 or names[l[0]] not in m or random.random() > keep: continue
                items.append((thumb(Image.open(io.BytesIO(img['bytes']))), I(m[names[l[0]]]), 'pp2021', 'train'))
                if SMOKE and len(items) > 220: return
load_plantdoc(); load_plantwild(); load_plantvillage(); load_negatives(); load_gvlid(); load_pp2021()
print('images:', collections.Counter((g, s) for _, _, g, s in items))

# ---- never touched during training or tuning: every item with split == 'test' (PlantDoc official test split etc.) ----
tr_all = [x for x in items if x[3] == 'train']; random.shuffle(tr_all)
nval = max(10, len(tr_all) // 12); val = tr_all[:nval]; train = tr_all[nval:]
test = [x for x in items if x[3] == 'test']

MEAN = torch.tensor([0.485, 0.456, 0.406]).view(3, 1, 1); STD = torch.tensor([0.229, 0.224, 0.225]).view(3, 1, 1)
def to_t(im): return (torch.from_numpy(np.asarray(im.resize((RES, RES), Image.BILINEAR)).copy()).permute(2, 0, 1).float() / 255 - MEAN) / STD
import torchvision.transforms as T
AUG = T.Compose([T.RandomResizedCrop(RES, scale=(0.4, 1.0)), T.RandomHorizontalFlip(), T.RandomVerticalFlip(0.2),
                 T.ColorJitter(0.35, 0.35, 0.35, 0.05), T.RandomRotation(25), T.RandomApply([T.GaussianBlur(5)], 0.2)])
class DS(torch.utils.data.Dataset):
    def __init__(s, rows, aug): s.rows, s.aug = rows, aug
    def __len__(s): return len(s.rows)
    def __getitem__(s, i):
        im, y, g, _ = s.rows[i]
        return to_t(AUG(im) if s.aug else im), y
cnt = collections.Counter(y for _, y, _, _ in train)
w = [(2.0 if g in ('plantdoc', 'plantwild') else 1.0) / cnt[y] for _, y, g, _ in train]
sampler = torch.utils.data.WeightedRandomSampler(w, num_samples=len(train), replacement=True)
bs = 8 if SMOKE else 32
dl = torch.utils.data.DataLoader(DS(train, True), batch_size=bs, sampler=sampler, num_workers=0 if SMOKE else 2)

net = timm.create_model('tf_efficientnetv2_m.in21k_ft_in1k', pretrained=True, num_classes=NCLS, drop_rate=0.3, drop_path_rate=0.2).to(DEV)
opt = torch.optim.AdamW(net.parameters(), lr=3e-4, weight_decay=0.02)
steps = EPOCHS * len(dl); sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=3e-4, total_steps=steps, pct_start=0.15)
scaler = torch.cuda.amp.GradScaler(enabled=DEV == 'cuda')

@torch.no_grad()
def logits_of(rows):
    net.eval(); out = []
    for x, _ in torch.utils.data.DataLoader(DS(rows, False), batch_size=64):
        with torch.autocast(device_type='cuda', enabled=DEV == 'cuda'):
            out.append(net(x.to(DEV)).float().cpu())
    return torch.cat(out), torch.tensor([r[1] for r in rows])
for ep in range(EPOCHS):
    net.train(); tot = 0
    for x, y in dl:
        with torch.autocast(device_type='cuda', enabled=DEV == 'cuda'):
            loss = F.cross_entropy(net(x.to(DEV)), y.to(DEV), label_smoothing=0.1)
        opt.zero_grad(); scaler.scale(loss).backward(); scaler.step(opt); scaler.update(); sched.step(); tot += loss.item()
    lv, yv = logits_of(val)
    print(f'epoch {ep+1}/{EPOCHS} train_loss {tot/len(dl):.3f} val_acc {(lv.argmax(1)==yv).float().mean():.3f}', flush=True)

lv, yv = logits_of(val)
Tm = torch.nn.Parameter(torch.ones(1)); o = torch.optim.LBFGS([Tm], lr=0.1, max_iter=50)
def closure():
    o.zero_grad(); l = F.cross_entropy(lv / Tm.clamp(min=0.2), yv); l.backward(); return l
o.step(closure); Tm = float(Tm.clamp(min=0.2))
thr = 0.8
print('temperature', round(Tm, 3), 'threshold', thr)

lt, yt = logits_of(test); pt = F.softmax(lt / Tm, 1); cft, prt = pt.max(1)
groups = np.array([r[2] for r in test])
for g in ['plantdoc', 'plantwild', 'plantvillage', 'neg']:
    m = torch.from_numpy(groups == g)
    if m.sum() == 0: continue
    ok = (prt[m] == yt[m]); ans = (cft[m] >= thr) & (prt[m] < 38)
    if g == 'neg': print(f'{g}: n={int(m.sum())} rejected={float(((prt[m]>=38)|(cft[m]<thr)).float().mean()):.3f}'); continue
    print(f'{g}: n={int(m.sum())} top1={float(ok.float().mean()):.3f} answered={float(ans.float().mean()):.3f} '
          f'right_when_answered={float(ok[ans].float().mean()) if ans.any() else 0:.3f} confident_wrong={float(((~ok)&ans).float().mean()):.3f}')
torch.save(dict(logits=lt, y=yt, groups=groups.tolist(), T=Tm), f'{OUT}/test_logits.pt')

# ---- export: fp32 ONNX, then int8 weights + DequantizeLinear (runs in onnxruntime-web, ~55 MB) ----
net.eval().cpu()
torch.onnx.export(net, torch.zeros(1, 3, RES, RES), f'{OUT}/effv2m.onnx', input_names=['input'], output_names=['logits'], opset_version=17, dynamo=False)
import onnx
from onnx import numpy_helper as nh, helper
m = onnx.load(f'{OUT}/effv2m.onnx'); g = m.graph
users = {}
for n in g.node:
    for i in n.input: users.setdefault(i, []).append(n)
keep, nodes = [], []
for init in g.initializer:
    arr = nh.to_array(init)
    ok = init.name in users and all(u.op_type in ('Conv', 'Gemm', 'MatMul') and list(u.input).index(init.name) == 1 for u in users[init.name])
    if ok and arr.size >= 512 and arr.ndim >= 2:
        a2 = arr.reshape(arr.shape[0], -1); sc = np.abs(a2).max(1) / 127.0; sc[sc == 0] = 1e-8
        q = np.clip(np.round(a2 / sc[:, None]), -127, 127).astype(np.int8).reshape(arr.shape)
        keep += [nh.from_array(q, init.name + '_q'), nh.from_array(sc.astype(np.float32), init.name + '_s')]
        nodes.append(helper.make_node('DequantizeLinear', [init.name + '_q', init.name + '_s'], [init.name], axis=0, name=init.name + '_dq'))
    else: keep.append(init)
del g.initializer[:]; g.initializer.extend(keep)
old = list(g.node); del g.node[:]; g.node.extend(nodes + old)
m.opset_import[0].version = max(m.opset_import[0].version, 13)
onnx.save(m, f'{OUT}/plant_effv2m.wq8.onnx')
json.dump(dict(classes=IDS + ['__not_plant__', '__other_plant__'], temperature=Tm, threshold=thr, size=RES), open(f'{OUT}/effv2m_meta.json', 'w'))
import onnxruntime as ort
s = ort.InferenceSession(f'{OUT}/plant_effv2m.wq8.onnx', providers=['CPUExecutionProvider'])
agree = 0; k = min(40, len(test))
with torch.no_grad():
    for im, y, gg, _ in test[:k]:
        x = to_t(im)[None]; agree += int(np.argmax(s.run(None, {'input': x.numpy()})[0]) == net(x).argmax().item())
print(f'int8 ONNX agrees with PyTorch on {agree}/{k} held-out photos')
print('DONE. outputs: out/plant_effv2m.wq8.onnx, out/effv2m_meta.json, out/test_logits.pt')
