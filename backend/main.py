from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from backend.app.fairness import FairnessTracker, SKIN_TYPES
from backend.app.image_pipeline import extract_image_features, preprocess_image
from backend.app.modeling import (
    PatientInput,
    LightweightMelanomaModel,
    build_explanations,
    build_feature_vector,
    build_risk_breakdown,
    simulate_true_label,
)
from backend.app.schemas import FairnessPayload, PredictPayload

app = FastAPI(title="Fairness-Aware Melanoma API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

model = LightweightMelanomaModel()
fairness_tracker = FairnessTracker()
BIAS_TRIGGER_DISPARITY = 0.20


def normalize_skin_type(value: str) -> str:
    normalized = value.strip().lower().replace("fitzpatrick", "").strip()
    if normalized.startswith("type"):
        normalized = normalized.replace("type", "").strip()

    roman_to_skin = {
        "i": "Type I",
        "ii": "Type II",
        "iii": "Type III",
        "iv": "Type IV",
        "v": "Type V",
        "vi": "Type VI",
    }
    mapped = roman_to_skin.get(normalized.lower())
    if mapped is None:
        raise HTTPException(
            status_code=400,
            detail=f"skin_type must be one of: {', '.join(SKIN_TYPES)}",
        )
    return mapped


def normalize_yes_no(field_name: str, value: str) -> str:
    normalized = value.strip().lower()
    if normalized not in {"yes", "no"}:
        raise HTTPException(status_code=400, detail=f"{field_name} must be yes or no")
    return normalized


def normalize_uv_exposure(value: str) -> str:
    normalized = value.strip().lower()
    if normalized not in {"low", "medium", "high"}:
        raise HTTPException(status_code=400, detail="uv_exposure must be low, medium, or high")
    return normalized


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/predict", response_model=PredictPayload)
async def predict(
    image: UploadFile = File(...),
    skin_type: str = Form(...),
    age: float = Form(...),
    gender: str = Form(...),
    family_history: str = Form(...),
    uv_exposure: str = Form(...),
    lesion_size: float = Form(...),
) -> PredictPayload:
    if age <= 0:
        raise HTTPException(status_code=400, detail="age must be greater than 0")
    if lesion_size <= 0:
        raise HTTPException(status_code=400, detail="lesion_size must be greater than 0")

    normalized_skin_type = normalize_skin_type(skin_type)
    normalized_family_history = normalize_yes_no("family_history", family_history)
    normalized_uv_exposure = normalize_uv_exposure(uv_exposure)
    normalized_gender = gender.strip().lower() or "other"

    image_bytes = await image.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="image is required")

    processed_image = preprocess_image(image_bytes)
    image_features = extract_image_features(processed_image)

    patient = PatientInput(
        skin_type=normalized_skin_type,
        age=age,
        gender=normalized_gender,
        family_history=normalized_family_history,
        uv_exposure=normalized_uv_exposure,
        lesion_size=lesion_size,
    )

    feature_vector = build_feature_vector(patient, image_features)
    raw_probability = model.predict_probability(feature_vector)

    fairness_before = fairness_tracker.compute_metrics()
    threshold = 0.50

    # Simple mitigation policy: lower threshold for the worst group when disparity is high.
    if (
        fairness_before["disparity"] > BIAS_TRIGGER_DISPARITY
        and normalized_skin_type == fairness_before["worst_group"]
    ):
        threshold = 0.45

    predicted_label = int(raw_probability >= threshold)
    prediction_text = "Melanoma Detected" if predicted_label else "No Melanoma Detected"
    confidence = round(raw_probability if predicted_label else (1.0 - raw_probability), 2)
    explanations = build_explanations(patient, image_features)

    # Real diagnosis is unavailable in request payload, so this emulates delayed outcome labels.
    y_true = simulate_true_label(raw_probability, patient, image_features)
    fairness_tracker.add_record(
        skin_type=normalized_skin_type,
        y_true=y_true,
        y_pred=predicted_label,
    )
    fairness_after = fairness_tracker.compute_metrics()

    bias_detected = fairness_after["disparity"] > BIAS_TRIGGER_DISPARITY
    mitigation = (
        f"Threshold adjusted for {fairness_after['worst_group']}"
        if bias_detected
        else "No threshold adjustment required"
    )
    status = "Bias detected and mitigated" if bias_detected else "Fairness within acceptable range"
    risk_breakdown, top_factor = build_risk_breakdown(patient)

    return PredictPayload(
        prediction=prediction_text,
        confidence=confidence,
        explanation=explanations,
        fairness=FairnessPayload(**fairness_after),
        mitigation=mitigation,
        status=status,
        risk_breakdown=risk_breakdown,
        top_factor=top_factor,
    )
