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
