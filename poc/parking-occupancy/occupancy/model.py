"""Two ways to decide if a slot is busy: the model and the baseline without AI.

Both learn from the same images: every image of a known camera, plus a few
labelled frames from the new camera (calibration, FR-06).
"""

from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
REGULARISATION = 100  # strength, fixed before the first measurement, never tuned on test frames


def balanced_accuracy(busy, predicted):
    """Mean of the hit rates for busy and free slots, so a rare class counts equally."""
    busy, predicted = np.asarray(busy, bool), np.asarray(predicted, bool)
    return float((predicted[busy].mean() + (~predicted[~busy]).mean()) / 2)


def image_weights(known_busy, local_busy):
    """Weights that let a few local images count as much as thousands of known ones.

    Each camera gets half of the total weight. Inside a camera, busy and free
    images share it equally, because most slots are busy.
    """
    parts = [np.asarray(part, bool) for part in (known_busy, local_busy) if len(part)]
    weights = []
    for busy in parts:
        classes = [busy, ~busy]
        present = [group for group in classes if group.any()]
        part = np.zeros(len(busy))
        for group in present:
            part[group] = 1 / (len(present) * group.sum())
        weights.append(part)
    joined = np.concatenate(weights)
    return joined / joined.mean()


def train_model(features, busy, weights):
    """Logistic regression on network features."""
    model = make_pipeline(
        StandardScaler(), LogisticRegression(alpha=REGULARISATION, max_iter=2000)
    )
    return model.fit(features, busy, logisticregression__sample_weight=weights)


def busy_probabilities(model, features):
    return model.predict_proba(features)[:, 1]


class SavedModel:
    """A trained model as plain numbers: easy to read, and safe to load, unlike a pickle.

    The formula is logistic regression: scale the features, multiply them by the
    weights, add the shift, and squeeze the sum into 0-1.
    """

    def __init__(self, mean, scale, weights, shift):
        self.mean, self.scale, self.weights, self.shift = mean, scale, weights, shift

    def predict_proba(self, features):
        total = (features - self.mean) / self.scale @ self.weights + self.shift
        busy = 1 / (1 + np.exp(-total))
        return np.column_stack([1 - busy, busy])


def model_path(version):
    return MODELS_DIR / f"{version}.npz"


def save_model(model, path):
    scaler, regression = model[0], model[1]
    np.savez(
        path,
        mean=scaler.mean_,
        scale=scaler.scale_,
        weights=regression.coef_[0],
        shift=regression.intercept_[0],
    )


def load_model(path):
    with np.load(path, allow_pickle=False) as saved:
        return SavedModel(saved["mean"], saved["scale"], saved["weights"], saved["shift"])


def train_edge_rule(edges, busy, weights):
    """Find the edge share that separates busy and free slots best."""
    busy = np.asarray(busy, bool)
    candidates = np.quantile(edges, np.linspace(0, 1, 201))
    scores = [weights[(edges >= limit) == busy].sum() for limit in candidates]
    return float(candidates[int(np.argmax(scores))])
