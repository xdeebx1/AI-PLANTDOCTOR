# Nabta model: how it was trained and measured

Model: frozen DINOv2-small backbone (int8 ONNX, ~24 MB, runs in the browser via onnxruntime-web)
+ a linear head (39 outputs: 38 classes + "not a plant"), temperature-calibrated, with an "unsure" threshold.

Training data:
- PlantDoc (real field photos, 2,342 train images, 27 of the 38 classes), weighted x2
- PlantVillage (lab photos, 36 per class, all 38 classes)
- 1,200 non-plant photos (Imagenette) as the "not a plant" class

Never used for training or tuning: PlantDoc official test split (236 field photos), 14 PlantVillage
photos per class, 400 unseen non-plant photos.

Measured (int8 model as shipped, unsure threshold 0.84):
- Field photos (PlantDoc test): 50% top-1 over 38 classes; it answers 42% of photos; 14% of all photos
  are a confident wrong answer.
- Lab photos (PlantVillage held-out): 90% top-1 (threshold makes it answer fewer of these).
- Non-plant photos: 100% rejected or marked unsure (100/100 on the int8 model).
Limits: field accuracy is moderate. Classes with no field photos in PlantDoc (grape esca, orange, peach bacterial
spot, tomato spider mites/target spot, cherry mildew, strawberry scorch, grape leaf blight) are learned from lab photos only.
Training scripts in this folder were run in order: ext.py, pvx.py, emb2.py/emb3.py, final.py, exp.py, evalq.py
(paths are the ones used on the training machine; datasets are on Hugging Face).
