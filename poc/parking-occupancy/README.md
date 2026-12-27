# Counting free parking places

Can a small model count free places on a camera it has not seen before, without a GPU? This package answers that question. The backend uses it as a library, and it has no Django imports.

## Run

```bash
pip install -r requirements.txt
python -m pytest                      # no download needed
python -m occupancy.dataset           # CNRPark images, 37 MB, into data/
python -m occupancy.evaluate          # features are computed once, then about 30 seconds
python -m occupancy.count A 17:05     # one frame as JSON
python -m occupancy.train             # models for the worker, history for the demo
```

The CNRPark page states no licence, so the images are not in Git.

## How it works

1. A frame is cut into slots. CNRPark comes already cut: 51 slots on camera A, 53 on camera B, one frame every 5 minutes.
2. MobileNetV3-Small, trained on ImageNet, turns each slot into 576 numbers. We do not train the network.
3. Logistic regression decides if the slot is busy. It learns from the other camera and from a few labelled frames of this camera (calibration).
4. `lot.py` counts the free slots and gives the lot its status.

| File | Job |
|---|---|
| `occupancy/dataset.py` | download, read file names, group images into frames |
| `occupancy/features.py` | network features, edge share for the baseline, simulated haze |
| `occupancy/model.py` | training, weights for calibration, the baseline rule |
| `occupancy/evaluate.py` | the experiment, writes `results/` |
| `occupancy/lot.py` | limits of 30%, 10% and 10 minutes, the JSON record |
| `occupancy/count.py` | one frame from the command line |
| `occupancy/train.py` | writes `models/` and `results/recorded_counts.json` |

The baseline has no AI: a slot is busy if a large share of its pixels lies on an edge.

## Result

Training on one camera, test on the other. Calibration frames come from the first half of the day, test frames from the second half (61 frames). All tables are in [results/results.md](results/results.md).

NFR-01 asks for a mean error of at most 5% of the capacity and the right lot status in at least 90% of frames.

- **Camera A (B to A): met.** With 3 frames the error is 0.3 of 51 places and the status is right in 98% of frames. It is met for all 50 random picks of calibration frames.
- **Camera B (A to B): not safe.** With 3 frames spread over the morning the error is 2.5 of 53 and the status is right in 92%, so the limit is just reached. With random picks of 3 frames it is reached in 14 of 50 cases. With 10 frames spread over the morning the status is right in 85%, which is below the limit.
- **Calibration is needed.** Without it the model misses NFR-01 on both cameras.
- **The model beats the baseline** on both cameras in balanced accuracy, at every calibration size.
- **Strong haze breaks the count.** Level 0.6 changes little. At 0.8 camera B has the right status in 31% of frames, and at 0.9 camera A also falls below the limit.

So FR-06 needs more than "up to 10 labelled frames": after calibration the system has to check the count on other labelled frames before the camera is activated.

## Difference from the PA2 report

The first version of this code is lost. This one was written again from the description in the report, so the numbers are not the same. Table 6 of the report should not be quoted as a result of this code.

| Condition | Report, A to B | This code, A to B | Report, B to A | This code, B to A |
|---|---|---|---|---|
| Edge rule, no local images, balanced accuracy | 0.75 | 0.75 | 0.87 | 0.73 |
| Model, no local images, balanced accuracy | 0.80 | 0.86 | 0.88 | 0.91 |
| Model, 3 frames, balanced accuracy | 0.84 | 0.87 | 0.97 | 0.99 |
| Model, 10 frames, balanced accuracy | 0.86 | 0.90 | 0.98 | 1.00 |
| Model, 3 frames, mean error in places | 1.6 | 2.5 | 1.1 | 0.3 |
| Model, 3 frames, right status | 97% | 92% | 92% | 98% |

The report does not say how strong its haze was or how it chose the calibration frames, so those rows cannot be compared.

## Limits

- One summer day per camera, in Italy. The result says nothing about snow or dark evenings in Astana.
- A car that stays parked all day can be in both the calibration and the test frames. This makes the result look better than it would be on another day.
- Frames 5 minutes apart are similar, so the intervals in the tables are too narrow.
- Haze levels 0.8 and 0.9 were added after the first measurement. All other settings were fixed before it.
