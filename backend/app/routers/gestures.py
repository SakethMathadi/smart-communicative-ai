"""FastAPI router for single-hand gesture recognition, classification, and vocabulary registry."""
from fastapi import APIRouter, status
from app.schemas.gestures import (
    GestureClassificationRequest,
    GestureClassificationResponse,
    GestureVocabularyResponse,
    GestureRecognizerStatusResponse,
)
from app.services.gesture_classifier import SingleHandGestureClassifier
from app.services.gesture_assets import ensure_gesture_assets

router = APIRouter(prefix="/api/gestures", tags=["Gesture Recognition"])


@router.get(
    "/vocabulary",
    response_model=GestureVocabularyResponse,
    summary="Get supported gesture vocabulary",
    description="Returns the configured demonstration vocabulary with ISL vs demo gesture categorization.",
)
async def get_gesture_vocabulary() -> GestureVocabularyResponse:
    try:
        ensure_gesture_assets()
    except Exception:
        pass
    return SingleHandGestureClassifier.get_vocabulary()


@router.post(
    "/classify",
    response_model=GestureClassificationResponse,
    status_code=status.HTTP_200_OK,
    summary="Classify 21 hand landmarks",
    description="Normalizes 3D landmarks and evaluates geometric finger extension rules.",
)
async def classify_gesture(request: GestureClassificationRequest) -> GestureClassificationResponse:
    result = SingleHandGestureClassifier.classify(request.landmarks)
    return result


@router.get(
    "/status",
    response_model=GestureRecognizerStatusResponse,
    summary="Get gesture recognizer subsystem status",
)
async def get_gesture_status() -> GestureRecognizerStatusResponse:
    vocab = SingleHandGestureClassifier.get_vocabulary()
    return GestureRecognizerStatusResponse(
        status="active",
        engine="geometric_landmark_rules",
        landmark_count_required=21,
        supported_vocabulary_count=vocab.total_count,
        camera_ephemerality="strict_in_memory_only",
        model_loaded=True,
        details={
            "isl_validation": "unverified_demo_gestures",
            "classifier_type": "scale_invariant_geometric_rules",
            "frame_persistence": "none",
        },
    )
