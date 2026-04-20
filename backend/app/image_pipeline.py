from io import BytesIO

import numpy as np
from fastapi import HTTPException
from PIL import Image, UnidentifiedImageError


def preprocess_image(image_bytes: bytes) -> np.ndarray:
    """Decode and normalize image to a consistent shape for feature extraction."""
    try:
        image = Image.open(BytesIO(image_bytes)).convert("RGB").resize((128, 128))
    except UnidentifiedImageError as exc:
        raise HTTPException(status_code=400, detail="Invalid image file") from exc

    image_array = np.asarray(image, dtype=np.float32) / 255.0
    return image_array


def extract_image_features(image_array: np.ndarray) -> tuple[float, float, float]:
    """Return brightness, contrast, and irregularity (edge variation) features."""
    gray = np.mean(image_array, axis=2)
    brightness = float(np.mean(gray))
    contrast = float(np.std(gray))

    # Higher local gradients generally indicate less regular lesion boundaries.
    grad_x = float(np.mean(np.abs(np.diff(gray, axis=1))))
    grad_y = float(np.mean(np.abs(np.diff(gray, axis=0))))
    irregularity = float((grad_x + grad_y) / 2.0)

    return brightness, contrast, irregularity
