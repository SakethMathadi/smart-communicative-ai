"""Single-hand geometric landmark normalization and gesture classification engine."""
import math
from typing import List, Dict, Tuple, Optional
from app.schemas.gestures import (
    LandmarkPoint,
    GestureClassificationResponse,
    GestureVocabularyEntry,
    GestureVocabularyResponse,
)

# Supported Vocabulary Registry
SUPPORTED_GESTURES: List[GestureVocabularyEntry] = [
    GestureVocabularyEntry(
        gesture_id="gesture_open_palm",
        label="Open Palm",
        is_isl_sign=False,
        is_demo_gesture=True,
        supported_hand_config="All 5 fingers extended outward facing camera",
        classification_method="geometric_landmark_rules",
        reference_source="AccessBridge AI Geometric Hand Topology (Generic Demo Gesture)",
        confidence_threshold=None,
        recommended_text="Open palm (Stop / Wait)",
        availability_status="active",
    ),
    GestureVocabularyEntry(
        gesture_id="gesture_closed_fist",
        label="Closed Fist",
        is_isl_sign=False,
        is_demo_gesture=True,
        supported_hand_config="All 5 fingers folded tightly against palm",
        classification_method="geometric_landmark_rules",
        reference_source="AccessBridge AI Geometric Hand Topology (Generic Demo Gesture)",
        confidence_threshold=None,
        recommended_text="Closed fist",
        availability_status="active",
    ),
    GestureVocabularyEntry(
        gesture_id="gesture_pointing_up",
        label="Pointing Up",
        is_isl_sign=False,
        is_demo_gesture=True,
        supported_hand_config="Index finger extended upward; middle, ring, pinky, and thumb folded",
        classification_method="geometric_landmark_rules",
        reference_source="AccessBridge AI Geometric Hand Topology (Generic Demo Gesture)",
        confidence_threshold=None,
        recommended_text="Point / Number One",
        availability_status="active",
    ),
    GestureVocabularyEntry(
        gesture_id="gesture_victory_v",
        label="Two Fingers (V-Shape)",
        is_isl_sign=False,
        is_demo_gesture=True,
        supported_hand_config="Index and middle fingers extended in a V-shape; ring, pinky, and thumb folded",
        classification_method="geometric_landmark_rules",
        reference_source="AccessBridge AI Geometric Hand Topology (Generic Demo Gesture)",
        confidence_threshold=None,
        recommended_text="Two / Peace",
        availability_status="active",
    ),
    GestureVocabularyEntry(
        gesture_id="gesture_thumbs_up",
        label="Thumbs Up",
        is_isl_sign=False,
        is_demo_gesture=True,
        supported_hand_config="Thumb extended vertically upward; index, middle, ring, and pinky folded into fist",
        classification_method="geometric_landmark_rules",
        reference_source="AccessBridge AI Geometric Hand Topology (Generic Demo Gesture)",
        confidence_threshold=None,
        recommended_text="Thumbs up (Good / Yes)",
        availability_status="active",
    ),
    GestureVocabularyEntry(
        gesture_id="gesture_three_w",
        label="Three Fingers",
        is_isl_sign=False,
        is_demo_gesture=True,
        supported_hand_config="Index, middle, and ring fingers extended upward; pinky and thumb folded",
        classification_method="geometric_landmark_rules",
        reference_source="AccessBridge AI Geometric Hand Topology (Generic Demo Gesture)",
        confidence_threshold=None,
        recommended_text="Three",
        availability_status="active",
    ),
    GestureVocabularyEntry(
        gesture_id="gesture_pinky_up",
        label="Pinky Raised",
        is_isl_sign=False,
        is_demo_gesture=True,
        supported_hand_config="Pinky finger extended; index, middle, ring, and thumb folded",
        classification_method="geometric_landmark_rules",
        reference_source="AccessBridge AI Geometric Hand Topology (Generic Demo Gesture)",
        confidence_threshold=None,
        recommended_text="Pinky finger",
        availability_status="active",
    ),
    GestureVocabularyEntry(
        gesture_id="gesture_horns",
        label="Index & Pinky",
        is_isl_sign=False,
        is_demo_gesture=True,
        supported_hand_config="Index and pinky fingers extended; middle, ring, and thumb folded",
        classification_method="geometric_landmark_rules",
        reference_source="AccessBridge AI Geometric Hand Topology (Generic Demo Gesture)",
        confidence_threshold=None,
        recommended_text="Index and pinky raised",
        availability_status="active",
    ),
]


def dist_3d(p1: LandmarkPoint, p2: LandmarkPoint) -> float:
    """Euclidean distance between two 3D landmarks."""
    return math.sqrt(
        (p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2 + (p1.z - p2.z) ** 2
    )


class SingleHandGestureClassifier:
    """
    Inference and normalization engine for single-hand landmark topologies.
    Applies translation-invariant and scale-invariant geometric rules.
    """

    @classmethod
    def normalize_landmarks(
        cls, landmarks: List[LandmarkPoint]
    ) -> List[LandmarkPoint]:
        """
        Normalize 21 landmarks:
        1. Translate wrist (landmark 0) to origin (0, 0, 0).
        2. Scale by Euclidean distance between wrist (0) and middle MCP (9).
        """
        if len(landmarks) != 21:
            raise ValueError(f"Expected exactly 21 landmarks, received {len(landmarks)}")

        wrist = landmarks[0]
        # Calculate scale distance (wrist to middle MCP)
        middle_mcp = landmarks[9]
        scale = dist_3d(wrist, middle_mcp)
        if scale < 1e-6:
            scale = 1.0  # Avoid division by zero for degenerate input

        normalized: List[LandmarkPoint] = []
        for p in landmarks:
            normalized.append(
                LandmarkPoint(
                    x=(p.x - wrist.x) / scale,
                    y=(p.y - wrist.y) / scale,
                    z=(p.z - wrist.z) / scale,
                )
            )
        return normalized

    @classmethod
    def evaluate_finger_states(
        cls, norm_lm: List[LandmarkPoint]
    ) -> Dict[str, str]:
        """
        Determine if each finger is 'extended' or 'folded' based on joint geometry.
        Indices:
          Thumb: 1, 2, 3, 4
          Index: 5, 6, 7, 8
          Middle: 9, 10, 11, 12
          Ring: 13, 14, 15, 16
          Pinky: 17, 18, 19, 20
        """
        wrist = norm_lm[0]
        finger_states: Dict[str, str] = {}

        # 1. Thumb evaluation
        # Compare thumb tip (4) distance from index MCP (5) vs thumb IP (3) to index MCP (5)
        thumb_tip = norm_lm[4]
        thumb_ip = norm_lm[3]
        thumb_mcp = norm_lm[2]
        index_mcp = norm_lm[5]

        thumb_dist_tip = dist_3d(thumb_tip, index_mcp)
        thumb_dist_ip = dist_3d(thumb_ip, index_mcp)
        thumb_dist_wrist = dist_3d(thumb_tip, wrist)
        thumb_mcp_wrist = dist_3d(thumb_mcp, wrist)

        # Extended if tip is pushed outward away from index MCP and wrist
        if thumb_dist_tip > thumb_dist_ip * 1.15 and thumb_dist_wrist > thumb_mcp_wrist * 1.1:
            finger_states["thumb"] = "extended"
        else:
            finger_states["thumb"] = "folded"

        # 2. Four Fingers (Index, Middle, Ring, Pinky)
        # Finger is extended if tip distance to wrist is strictly greater than PIP distance to wrist
        fingers = [
            ("index", 8, 6, 5),   # tip, pip, mcp
            ("middle", 12, 10, 9),
            ("ring", 16, 14, 13),
            ("pinky", 20, 18, 17),
        ]

        for name, tip_idx, pip_idx, mcp_idx in fingers:
            tip = norm_lm[tip_idx]
            pip = norm_lm[pip_idx]
            mcp = norm_lm[mcp_idx]

            dist_tip = dist_3d(tip, wrist)
            dist_pip = dist_3d(pip, wrist)
            dist_mcp = dist_3d(mcp, wrist)

            # Extended if tip is pushed out past PIP and MCP with clear margin
            if dist_tip > dist_pip * 1.18 and dist_tip > dist_mcp * 1.25:
                finger_states[name] = "extended"
            else:
                finger_states[name] = "folded"

        return finger_states

    @classmethod
    def is_valid_hand_landmarks(cls, landmarks: List[LandmarkPoint]) -> bool:
        if not landmarks or len(landmarks) != 21:
            return False
        for pt in landmarks:
            if math.isnan(pt.x) or math.isnan(pt.y):
                return False
        wrist = landmarks[0]
        middle_mcp = landmarks[9]
        if dist_3d(wrist, middle_mcp) < 0.02:
            return False
        return True

    @classmethod
    def classify(
        cls, landmarks: List[LandmarkPoint]
    ) -> GestureClassificationResponse:
        """
        Classifies 21 raw landmarks into a known gesture or unsupported state.
        Never fabricates probabilistic confidence scores for geometric rule matches.
        """
        if not cls.is_valid_hand_landmarks(landmarks):
            return GestureClassificationResponse(
                gesture_id="gesture_unknown",
                label="Unknown / Ambiguous Hand Pose",
                is_isl_sign=False,
                is_demo_gesture=False,
                confidence=None,
                classification_method="geometric_landmark_rules",
                finger_states={
                    "thumb": "folded",
                    "index": "folded",
                    "middle": "folded",
                    "ring": "folded",
                    "pinky": "folded",
                },
                recommended_text="",
                is_supported=False,
                explanation="No valid hand landmark structure detected in frame.",
            )

        norm_lm = cls.normalize_landmarks(landmarks)
        states = cls.evaluate_finger_states(norm_lm)

        thumb = states["thumb"]
        index = states["index"]
        middle = states["middle"]
        ring = states["ring"]
        pinky = states["pinky"]

        # Rule evaluation
        if (
            thumb == "extended"
            and index == "extended"
            and middle == "extended"
            and ring == "extended"
            and pinky == "extended"
        ):
            return GestureClassificationResponse(
                gesture_id="gesture_open_palm",
                label="Open Palm",
                is_isl_sign=False,
                is_demo_gesture=True,
                confidence=None,
                classification_method="geometric_landmark_rules",
                finger_states=states,
                recommended_text="Open palm (Stop / Wait)",
                is_supported=True,
                explanation="All 5 fingers (thumb, index, middle, ring, pinky) are geometrically extended.",
            )

        if (
            thumb == "folded"
            and index == "folded"
            and middle == "folded"
            and ring == "folded"
            and pinky == "folded"
        ):
            return GestureClassificationResponse(
                gesture_id="gesture_closed_fist",
                label="Closed Fist",
                is_isl_sign=False,
                is_demo_gesture=True,
                confidence=None,
                classification_method="geometric_landmark_rules",
                finger_states=states,
                recommended_text="Closed fist",
                is_supported=True,
                explanation="All 5 fingers are folded tightly inward against the palm.",
            )

        if (
            thumb == "extended"
            and index == "folded"
            and middle == "folded"
            and ring == "folded"
            and pinky == "folded"
        ):
            # Check upright vertical orientation of thumb tip vs wrist
            if norm_lm[4].y < norm_lm[2].y:  # Y decreases upward in normalized camera coordinates
                return GestureClassificationResponse(
                    gesture_id="gesture_thumbs_up",
                    label="Thumbs Up",
                    is_isl_sign=False,
                    is_demo_gesture=True,
                    confidence=None,
                    classification_method="geometric_landmark_rules",
                    finger_states=states,
                    recommended_text="Thumbs up (Good / Yes)",
                    is_supported=True,
                    explanation="Thumb is upright and extended; all four fingers are folded into a fist.",
                )

        if (
            index == "extended"
            and middle == "folded"
            and ring == "folded"
            and pinky == "folded"
        ):
            return GestureClassificationResponse(
                gesture_id="gesture_pointing_up",
                label="Pointing Up",
                is_isl_sign=False,
                is_demo_gesture=True,
                confidence=None,
                classification_method="geometric_landmark_rules",
                finger_states=states,
                recommended_text="Point / Number One",
                is_supported=True,
                explanation="Index finger is extended; middle, ring, and pinky fingers are folded.",
            )

        if (
            index == "extended"
            and middle == "extended"
            and ring == "folded"
            and pinky == "folded"
        ):
            return GestureClassificationResponse(
                gesture_id="gesture_victory_v",
                label="Two Fingers (V-Shape)",
                is_isl_sign=False,
                is_demo_gesture=True,
                confidence=None,
                classification_method="geometric_landmark_rules",
                finger_states=states,
                recommended_text="Two / Peace",
                is_supported=True,
                explanation="Index and middle fingers are extended in a V-shape; ring and pinky are folded.",
            )

        if (
            index == "extended"
            and middle == "extended"
            and ring == "extended"
            and pinky == "folded"
        ):
            return GestureClassificationResponse(
                gesture_id="gesture_three_w",
                label="Three Fingers",
                is_isl_sign=False,
                is_demo_gesture=True,
                confidence=None,
                classification_method="geometric_landmark_rules",
                finger_states=states,
                recommended_text="Three",
                is_supported=True,
                explanation="Index, middle, and ring fingers are extended; pinky is folded.",
            )

        if (
            pinky == "extended"
            and index == "folded"
            and middle == "folded"
            and ring == "folded"
        ):
            return GestureClassificationResponse(
                gesture_id="gesture_pinky_up",
                label="Pinky Raised",
                is_isl_sign=False,
                is_demo_gesture=True,
                confidence=None,
                classification_method="geometric_landmark_rules",
                finger_states=states,
                recommended_text="Pinky finger",
                is_supported=True,
                explanation="Pinky finger is extended; index, middle, and ring are folded.",
            )

        if (
            index == "extended"
            and pinky == "extended"
            and middle == "folded"
            and ring == "folded"
        ):
            return GestureClassificationResponse(
                gesture_id="gesture_horns",
                label="Index & Pinky",
                is_isl_sign=False,
                is_demo_gesture=True,
                confidence=None,
                classification_method="geometric_landmark_rules",
                finger_states=states,
                recommended_text="Index and pinky raised",
                is_supported=True,
                explanation="Index and pinky fingers are extended; middle and ring are folded.",
            )

        # Ambiguous / Unknown hand pose
        return GestureClassificationResponse(
            gesture_id="gesture_unknown",
            label="Unknown / Ambiguous Gesture",
            is_isl_sign=False,
            is_demo_gesture=False,
            confidence=None,
            classification_method="geometric_landmark_rules",
            finger_states=states,
            recommended_text="",
            is_supported=False,
            explanation=(
                f"Hand pose does not match any calibrated gesture rules. "
                f"Detected states: Thumb={thumb}, Index={index}, Middle={middle}, Ring={ring}, Pinky={pinky}."
            ),
        )

    @classmethod
    def get_vocabulary(cls) -> GestureVocabularyResponse:
        """Returns the registered demonstration gesture vocabulary."""
        return GestureVocabularyResponse(
            vocabulary=SUPPORTED_GESTURES,
            total_count=len(SUPPORTED_GESTURES),
            is_isl_validated=False,
            disclaimer=(
                "These gestures are controlled generic demo hand gestures evaluated using geometric "
                "landmark topology rules. They are NOT certified Indian Sign Language (ISL) natural signs."
            ),
        )
