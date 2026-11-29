# GPU fine-tune (Colab or Kaggle, free GPU)

What it does: fine-tunes the last 4 blocks of DINOv2-small plus a new 40-way head (38 classes, "not a plant",
"other plant") on real field photos (PlantDoc + PlantWild, up to 300 per class) and PlantVillage lab photos,
with real augmentation (crops, flips, rotation, colour jitter, blur) and class-balanced sampling. It then
calibrates the confidence, sets the "unsure" threshold on a validation split, and prints accuracy on photos
that were never used for training or tuning. It exports the two files the website loads.

Steps (Colab: Runtime > Change runtime type > GPU):
1. Upload `finetune_colab.py` to the notebook.
2. Run: `!pip -q install transformers onnx onnxruntime pyarrow pillow scikit-learn torchvision`
3. Run: `!python finetune_colab.py` (downloads about 5 GB, then trains; roughly 20 to 40 minutes on a T4).
4. Download `out/backbone.int8.onnx` and `out/head.json`, send them back (or put them in `public/model/` of the repo).

Check before shipping: read the printed numbers for `plantdoc` (official test split, the honest one).
Ship only if it beats the current model: 51% top-1 and 13% confident-wrong on PlantDoc test.
`SMOKE=1 python finetune_colab.py` runs a tiny CPU check of the pipeline (numbers are meaningless).
