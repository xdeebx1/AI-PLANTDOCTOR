# Dr. Nabta: front-end architecture

Frontend only. React + Vite. All plant-disease inference runs in the browser. Gemini explains the result as text and never sees the image.

## Layers

```
UI (React, RTL first)            src/pages/DoctorPage.tsx, src/styles/*, src/i18n
  |  uses
Diagnosis service                src/features/doctor/browserDiagnosisService.ts
  |  head + softmax, picks verdict, builds the result
Pipeline                         src/features/doctor/pipeline.ts
  |  prepareInputs (decode once, resize/normalise per model), blendProbabilities
Model host (main thread)         src/features/doctor/modelHost.ts   (no ONNX code)
  |  postMessage: init / run / status / result / error
Inference worker                 src/features/doctor/inference.worker.ts   (all ONNX code)
  |  reads
Model chain config               src/features/doctor/modelSpecs.ts  <- one place describes every model
Memory plan                      src/features/doctor/memoryPlan.ts
Weights                          public/model/*.onnx, public/model/head.json   (owned by the ML work, not touched here)
```

## Flow

1. `/doctor` opens. On idle, `startModelPreload()` starts the worker.
2. The worker loads models one after another in `MODEL_SPECS` order (never two at once, so memory peaks stay low). Bytes come from Cache Storage `nabta-models`, keyed `url?v=<version>`. The version is built from the model file sizes in `vite.config.ts`, so a changed file invalidates the old copy and the old copy is deleted.
3. The first diagnosis waits for the whole chain. The UI shows "Dr. Nabta is preparing its tools" with a size-weighted progress bar. The wait for optional models is capped at 60 s.
4. A run: the page decodes the photo once, prepares one input per model, sends them to the worker. The worker runs models in order and returns one output per model id.
5. The service turns the required model's features into 40 head probabilities, blends in every logits model that answered, and picks the verdict.

## Blend

`blendProbabilities` normalises weights over the models that answered: `p = (wHead*pHead + sum(w_i * softmax(logits_i / T_i) mapped by classMap_i * (1 - rejectMass))) / sum(w)`. With the current two models (0.5 / 0.5) this is bit-for-bit the original blend (unit test in `pipeline.test.ts`). A missing model just drops out and the rest are re-weighted. `CONFIDENT_THRESHOLD_BY_EXTRAS` can hold a measured confident cut-off per number of optional models; empty means the head's calibrated threshold is used.

## Failure and memory behaviour

| Situation | What happens |
| --- | --- |
| Optional model fails to load, times out (15 s per run) or returns a malformed output | Left out of the blend. Result carries `engine: 'partial'` or `'small_only'`, and the UI shows an honest note with `used/total`. |
| Required model fails | Error state, no guess. |
| Previous load crashed the tab (`nabta.plantModel.loading` guard in localStorage) | Optional models are skipped on the next visit, with the note. The guard clears once loading finishes. |
| Constrained device (iOS, deviceMemory <= 2, or `?lowmem=1`) | `planOnDemand()` keeps models resident up to 220 MB (estimated, from `memoryMB`). Later models are downloaded into the cache only, then loaded per diagnosis and released straight after. Costs about 0.6 s per diagnosis in Chrome headless. |
| Worker cannot start or crashes | Models marked failed, requests rejected, UI falls back to the error state. |

`?debug=1` shows a badge with the state of every model and the engine of the last run.

## Adding a model

1. Put the `.onnx` in `public/model`.
2. Add one entry to `MODEL_SPECS`: url, input and output tensor names, size, mean/std, kind, weight, temperature, classMap (logits models), `mb`, `memoryMB`.
3. Measure the blend on held-out photos; set weights and, if needed, `CONFIDENT_THRESHOLD_BY_EXTRAS`.
4. Run the tests, then compare numbers with production on the same photos.

Rollback: every release is a fast-forward of `main`. Reverting is `git revert <commit>` and push.
