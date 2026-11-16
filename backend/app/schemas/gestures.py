"""Pydantic schemas for single-hand gesture recognition and vocabulary."""
from typing import List, Optional, Dict
from pydantic import BaseModel, Field


class LandmarkPoint(BaseModel):
    x: float = Field(..., description="Normalized X coordinate in [0, 1]")
    y: float = Field(..., description="Normalized Y coordinate in [0, 1]")
    z: float = Field(default=0.0, description="Normalized relative depth coordinate Z")


class GestureClassificationRequest(BaseModel):
    landmarks: List[LandmarkPoint] = Field(
        ...,
        min_length=21,
        max_length=21,
        description="List of exactly 21 hand landmarks (MediaPipe landmark topological sequence)",
    )


class GestureClassificationResponse(BaseModel):
    gesture_id: str
    label: str
    is_isl_sign: bool
    is_demo_gesture: bool
    confidence: Optional[float] = None
    classification_method: str
    finger_states: Dict[str, str]
    recommended_text: str
    is_supported: bool
    explanation: str


class GestureVocabularyEntry(BaseModel):
    gesture_id: str
    label: str
    is_isl_sign: bool
    is_demo_gesture: bool
    supported_hand_config: str
    classification_method: str
    reference_source: Optional[str] = None
    confidence_threshold: Optional[float] = None
    recommended_text: str
    availability_status: str


class GestureVocabularyResponse(BaseModel):
    vocabulary: List[GestureVocabularyEntry]
    total_count: int
    is_isl_validated: bool
    disclaimer: str


class GestureRecognizerStatusResponse(BaseModel):
    status: str
    engine: str
    landmark_count_required: int
    supported_vocabulary_count: int
    camera_ephemerality: str
    model_loaded: bool
    details: Dict[str, str]
