# Nabta model: how it was trained and measured

Model: frozen DINOv2-small backbone (int8 ONNX, ~24 MB, runs in the browser via onnxruntime-web)
+ a linear head (39 outputs: 38 classes + "not a plant"), temperature-calibrated, with an "unsure" threshold.

Training data:
- PlantDoc (real field photos, 2,342 train images, 27 classes), weight x2
- PlantWild (real in-the-wild photos, 18,542 images, 89 classes; up to 110 per class used for the 34 classes that map to ours, 10 to 12 per other class as an "other plant" reject class), weight x2
- PlantVillage (lab photos, 36 per class, all 38 classes)
- 1,200 non-plant photos (Imagenette) as the "not a plant" class

Never used for training: PlantDoc official test split (236 field photos), 20% random held-out of PlantWild (723 mapped photos; same web source as training so somewhat optimistic), 14 PlantVillage photos per class, 400 unseen non-plant photos.

Measured (flat 38+2 head, unsure threshold 0.8):
- PlantDoc field test: 51% top-1 over 38 classes, right plant 70%; at threshold 0.8 it answers 42% and is right on 69% of those; 13% of all photos get a confident wrong answer.
- PlantWild held-out field: 68% top-1, right plant 86%; answers 41%, right 94% of those.
- PlantVillage lab: 87% top-1.
- Non-plant: 100% rejected; photos of unsupported plant species: 95% rejected.
A two-stage model (plant first, then disease inside that plant) was tested on the same sets and was not better (PlantDoc 50.4% vs 51.3%), so the flat head is shipped.
Classes with NO field photos in PlantDoc or PlantWild: grape esca, peach bacterial spot, tomato spider mites, tomato target spot. Grape leaf blight is matched to PlantWild's "grape leaf spot", which is an approximation.

Update (more PlantWild data, up to 300 field photos per class, 8,100 PlantWild photos used, train set 9,777, LR head C=0.01, threshold 0.8):
- PlantDoc field test: 55.5% top-1 (was 51.3%), answers 43%, right on 69% of those, 13.6% of all photos confident wrong.
- PlantWild held-out: 71.8%. PlantVillage lab: 88.5%. Non-plant: 100% rejected.
- A 512-unit MLP head was tried and was not better (PlantDoc 52.5%, more confident wrong answers).

## Second pipeline member: EfficientNetV2-M (added on branch `ensemble`)

- Model: `eymenslimani/plant-disease-detector` (MIT), EfficientNetV2-M trained on PlantDoc field photos, 28 classes. Exported to ONNX with int8 weights and fp32 compute (54.5 MB, `public/model/plant_effv2m.wq8.onnx`). The int8 copy gives the same top-1 as fp32 on 97.5% of PlantDoc test photos.
- It loads lazily after the first diagnosis. Until it is ready the DINOv2 head answers alone. Any error or a run over 15 s falls back to the DINOv2 head. A localStorage crash flag skips it on devices where the tab died while loading it.
- Blend: 0.5 * DINOv2 head + 0.5 * EfficientNet (mapped to the 38 site classes). Non-plant rejection stays with the DINOv2 head.
- Measured on the 236 PlantDoc test photos never used in training (threshold 0.8):

| | top-1 | answers | confident wrong |
| --- | --- | --- | --- |
| DINOv2 head alone (live) | 55.5% | 43% | 13.6% |
| EfficientNetV2-M alone | 64.0% | 33% | 7.2% |
| Blend 50/50 | 65.7% | 29% | 8.9% |
| Blend 30/70 | 64.8% | 25% | 6.8% |

- Not shown to help: per-plant linear heads on frozen DINOv2 features (no gain), a 38-class ViT-B from the Hub (49.6%, 24% confident wrong), LeafScan ConvNeXt-T (54.2%), extra grape (GVLiD) and apple (Plant Pathology 2021) photos on frozen features (no change on PlantDoc test).
- Not reached: the 70% target. Honest best field number is about 65%. Open risk: about 213 MB of weights in memory once unpacked, which may exceed the iPhone Safari tab limit; this could not be tested on a real iPhone.
