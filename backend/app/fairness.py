from dataclasses import dataclass
from threading import Lock

import pandas as pd
from fairlearn.metrics import MetricFrame, false_negative_rate

SKIN_TYPES = ["Type I", "Type II", "Type III", "Type IV", "Type V", "Type VI"]

# Baseline mock history that intentionally contains disparity for demonstration.
SEED_FNR_TARGETS = {
    "Type I": 0.12,
    "Type II": 0.15,
    "Type III": 0.20,
    "Type IV": 0.35,
    "Type V": 0.60,
    "Type VI": 0.78,
}


@dataclass(frozen=True)
class PredictionRecord:
    skin_type: str
    y_true: int
    y_pred: int


class FairnessTracker:
    def __init__(self) -> None:
        self._lock = Lock()
        self._records: list[PredictionRecord] = self._seed_history()

    def _seed_history(self) -> list[PredictionRecord]:
        records: list[PredictionRecord] = []
        positives_per_group = 100
        negatives_per_group = 60

        for skin_type in SKIN_TYPES:
            fn_count = int(SEED_FNR_TARGETS[skin_type] * positives_per_group)
            false_positive_count = 8

            # Positive ground-truth cohort.
            for idx in range(positives_per_group):
                y_pred = 0 if idx < fn_count else 1
                records.append(PredictionRecord(skin_type=skin_type, y_true=1, y_pred=y_pred))

            # Negative ground-truth cohort.
            for idx in range(negatives_per_group):
                y_pred = 1 if idx < false_positive_count else 0
                records.append(PredictionRecord(skin_type=skin_type, y_true=0, y_pred=y_pred))

        return records

    def add_record(self, skin_type: str, y_true: int, y_pred: int) -> None:
        with self._lock:
            self._records.append(
                PredictionRecord(
                    skin_type=skin_type,
                    y_true=int(y_true),
                    y_pred=int(y_pred),
                )
            )

    def compute_metrics(self) -> dict[str, object]:
        with self._lock:
            df = pd.DataFrame([r.__dict__ for r in self._records])

        if df.empty:
            fnr_payload = {skin_type: 0.0 for skin_type in SKIN_TYPES}
            return {"FNR": fnr_payload, "disparity": 0.0, "worst_group": "Type I"}

        metric_frame = MetricFrame(
            metrics=false_negative_rate,
            y_true=df["y_true"],
            y_pred=df["y_pred"],
            sensitive_features=df["skin_type"],
        )
        metric_by_group = metric_frame.by_group.to_dict()

        fnr_payload: dict[str, float] = {}
        for skin_type in SKIN_TYPES:
            value = metric_by_group.get(skin_type, 0.0)
            if pd.isna(value):
                value = 0.0
            fnr_payload[skin_type] = round(float(value), 2)

        disparity = round(max(fnr_payload.values()) - min(fnr_payload.values()), 2)
        worst_group = max(fnr_payload, key=fnr_payload.get)

        return {
            "FNR": fnr_payload,
            "disparity": float(disparity),
            "worst_group": worst_group,
        }
