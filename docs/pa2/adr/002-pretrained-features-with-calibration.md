# ADR-002. Pretrained features with calibration for each camera

> Rebuilt on 26 December 2026 from Table 5 of `PA2_Report.docx`. The original record had more text. The measurements below are new, see `poc/parking-occupancy/README.md`.

**Status:** accepted

**Context.** The system has to count free places from a camera without a GPU, on cameras it has not seen before (FR-03, NFR-01).

**Decision.** MobileNetV3-Small turns a slot image into features, and logistic regression decides if the slot is busy. Every new camera is calibrated with 3 to 10 labelled frames (FR-06).

**Alternatives.** Edge rule without AI, HOG features, a car detector, ground sensors. Only the edge rule was measured again.

**Reason.** It has a higher balanced accuracy than the edge rule on both CNRPark cameras and works on a CPU. Without calibration it does not meet NFR-01.

**Cost.** Every camera needs a slot map and labelled frames. Calibration alone is not a guarantee: on camera B the result met NFR-01 for 14 of 50 random picks of 3 frames. So a camera needs a check on other labelled frames before it is activated.
