from dataclasses import dataclass

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

UV_EXPOSURE_MAP = {"low": 0.0, "medium": 0.5, "high": 1.0}
FAMILY_HISTORY_MAP = {"no": 0.0, "yes": 1.0}
GENDER_MAP = {"female": 0.4, "male": 0.6, "other": 0.5}


@dataclass(frozen=True)
class PatientInput:
    skin_type: str
    age: float
    gender: str
    family_history: str
    uv_exposure: str
    lesion_size: float


class LightweightMelanomaModel:
    """Lightweight synthetic model to emulate pretrained melanoma risk scoring."""

    def __init__(self) -> None:
        self.pipeline = self._fit_synthetic_model()

    def _fit_synthetic_model(self) -> Pipeline:
        rng = np.random.default_rng(42)
        sample_count = 1_000

        lesion_size = rng.uniform(1.0, 15.0, sample_count)
        uv_score = rng.choice([0.0, 0.5, 1.0], sample_count)
        family_history = rng.choice([0.0, 1.0], sample_count)
        age = rng.uniform(18.0, 90.0, sample_count)
        brightness = rng.uniform(0.15, 0.90, sample_count)
        contrast = rng.uniform(0.05, 0.70, sample_count)
        irregularity = rng.uniform(0.01, 0.40, sample_count)
        gender_score = rng.choice([0.4, 0.5, 0.6], sample_count)

        X = np.column_stack(
            [
                lesion_size,
                uv_score,
                family_history,
                age,
                brightness,
                contrast,
                irregularity,
                gender_score,
            ]
        )

        # Synthetic clinical prior: larger lesions, high UV, history, and irregularity increase risk.
        logits = (
            -4.5
            + (0.32 * lesion_size)
            + (1.05 * uv_score)
            + (1.15 * family_history)
            + (0.016 * age)
            + (2.40 * irregularity)
            + (1.10 * contrast)
            - (0.90 * brightness)
            + rng.normal(0, 0.6, sample_count)
        )
        y = (logits > 0).astype(int)

        pipeline = Pipeline(
            steps=[
                ("scaler", StandardScaler()),
                ("classifier", LogisticRegression(max_iter=400, random_state=42)),
            ]
        )
        pipeline.fit(X, y)
        return pipeline

    def predict_probability(self, features: np.ndarray) -> float:
        probability = float(self.pipeline.predict_proba(features)[0, 1])
        return probability


def build_feature_vector(
    patient: PatientInput,
    image_features: tuple[float, float, float],
) -> np.ndarray:
    brightness, contrast, irregularity = image_features
    uv_score = UV_EXPOSURE_MAP[patient.uv_exposure]
    family_score = FAMILY_HISTORY_MAP[patient.family_history]
    gender_score = GENDER_MAP.get(patient.gender, GENDER_MAP["other"])

    vector = np.array(
        [
            patient.lesion_size,
            uv_score,
            family_score,
            patient.age,
            brightness,
            contrast,
            irregularity,
            gender_score,
        ],
        dtype=np.float32,
    )
    return vector.reshape(1, -1)


def build_explanations(
    patient: PatientInput,
    image_features: tuple[float, float, float],
) -> list[str]:
    _, contrast, irregularity = image_features
    explanations: list[str] = []

    if patient.lesion_size > 6.0:
        explanations.append("Large lesion size (>6mm)")
    if patient.uv_exposure == "high":
        explanations.append("High UV exposure")
    if patient.family_history == "yes":
        explanations.append("Family history of melanoma")
    if irregularity > 0.09 or contrast > 0.24:
        explanations.append("Irregular visual pattern")
    if patient.age >= 60:
        explanations.append("Elevated age-related risk")

    if not explanations:
        explanations.append("Low-risk clinical and visual indicators")

    return explanations


def simulate_true_label(
    raw_probability: float,
    patient: PatientInput,
    image_features: tuple[float, float, float],
) -> int:
    """Simulate delayed diagnosis labels for fairness tracking when ground truth is unavailable."""
    _, _, irregularity = image_features
    risk = raw_probability

    if patient.lesion_size > 8.0:
        risk += 0.05
    if patient.family_history == "yes":
        risk += 0.03
    if irregularity > 0.12:
        risk += 0.04

    return int(risk >= 0.56)


def build_risk_breakdown(patient: PatientInput) -> tuple[list[dict[str, int]], str]:
    """
    Create deterministic SHAP-like feature attributions from heuristic weights.
    Returns normalized percentage contributions and the highest-contributing factor.
    """
    raw_scores: list[tuple[str, float]] = [
        ("Lesion Size", 35.0 if patient.lesion_size > 6.0 else 12.0),
        (
            "UV Exposure",
            20.0
            if patient.uv_exposure == "high"
            else 12.0
            if patient.uv_exposure == "medium"
            else 6.0,
        ),
        (
            "Skin Type Bias",
            15.0
            if patient.skin_type in {"Type V", "Type VI"}
            else 9.0
            if patient.skin_type == "Type IV"
            else 5.0,
        ),
        ("Family History", 10.0 if patient.family_history == "yes" else 4.0),
        ("Age", 5.0 if patient.age > 50 else 2.0),
    ]

    total = sum(score for _, score in raw_scores)
    if total <= 0:
        normalized = [{"feature": feature, "contribution": 0} for feature, _ in raw_scores]
        return normalized, "Lesion Size"

    # Normalize to 100 with largest-remainder adjustment to keep deterministic integer percentages.
    exact = [(feature, (score / total) * 100.0) for feature, score in raw_scores]
    floored = [(feature, int(value)) for feature, value in exact]
    remainder = 100 - sum(value for _, value in floored)

    fractional_order = sorted(
        [(feature, value - int(value)) for feature, value in exact],
        key=lambda item: item[1],
        reverse=True,
    )
    contribution_map = {feature: value for feature, value in floored}
    for idx in range(remainder):
        contribution_map[fractional_order[idx][0]] += 1

    normalized = [
        {"feature": feature, "contribution": contribution_map[feature]}
        for feature, _ in raw_scores
    ]
    top_factor = max(normalized, key=lambda item: item["contribution"])["feature"]
    return normalized, top_factor
