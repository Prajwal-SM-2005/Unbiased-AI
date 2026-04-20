# Fairness AI Dashboard + Melanoma Backend

This repository now includes a standalone FastAPI backend that powers melanoma prediction and fairness analysis for the existing React dashboard UI.

## Backend features

- `POST /predict` accepts image + patient metadata from `FormData`
- Performs image preprocessing with Pillow + NumPy
- Uses a lightweight scikit-learn model (synthetic pretrained behavior)
- Tracks in-memory prediction history by Fitzpatrick skin type
- Computes fairness metrics with Fairlearn:
  - False Negative Rate (FNR) per skin type
  - Group disparity (max FNR difference)
  - Worst-performing group
- Returns frontend-compatible JSON response

## Run backend locally

From the repository root:

```bash
python -m venv .venv
```

Windows PowerShell:

```bash
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

Then run the frontend in another terminal:

```bash
npm run dev
```

The API will be available at:

- `http://localhost:8000/predict`
- `http://localhost:8000/health`

Frontend integration expects:

- `VITE_PREDICT_API_URL` (optional), default: `http://localhost:8000/predict`

## `/predict` request contract

`multipart/form-data` fields:

- `image` (file)
- `skin_type` (`Type I` to `Type VI`)
- `age` (number)
- `gender` (string)
- `family_history` (`yes` / `no`)
- `uv_exposure` (`low` / `medium` / `high`)
- `lesion_size` (number in mm)

Response now also includes explainability fields:

- `risk_breakdown`: feature contribution percentages (SHAP-like heuristic attribution)
- `top_factor`: feature with highest contribution

## Dummy fairness history

The backend starts with seeded mock history per skin type in:

- `backend/app/fairness.py`

This seeded data intentionally contains group disparity so fairness charts and mitigation status are immediately meaningful.
