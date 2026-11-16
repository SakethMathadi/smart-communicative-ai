"""Automated unit and integration tests for single-hand gesture recognition."""
import pytest
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.schemas.gestures import LandmarkPoint
from app.services.gesture_classifier import SingleHandGestureClassifier, dist_3d


def make_canonical_hand(finger_extension: dict) -> list[LandmarkPoint]:
    """
    Construct a synthetic 21-landmark topology with specified finger extensions.
    finger_extension: {"thumb": bool, "index": bool, "middle": bool, "ring": bool, "pinky": bool}
    """
    wrist = LandmarkPoint(x=0.5, y=0.8, z=0.0)

    # Base MCPs
    index_mcp = LandmarkPoint(x=0.45, y=0.5, z=0.0)
    middle_mcp = LandmarkPoint(x=0.5, y=0.45, z=0.0)
    ring_mcp = LandmarkPoint(x=0.55, y=0.5, z=0.0)
    pinky_mcp = LandmarkPoint(x=0.6, y=0.55, z=0.0)

    # Thumb chain: 1, 2, 3, 4
    if finger_extension.get("thumb", False):
        thumb_cmc = LandmarkPoint(x=0.42, y=0.72, z=0.0)
        thumb_mcp = LandmarkPoint(x=0.36, y=0.65, z=0.0)
        thumb_ip = LandmarkPoint(x=0.30, y=0.58, z=0.0)
        thumb_tip = LandmarkPoint(x=0.24, y=0.50, z=0.0)  # Pushed outward
    else:
        thumb_cmc = LandmarkPoint(x=0.45, y=0.72, z=0.0)
        thumb_mcp = LandmarkPoint(x=0.44, y=0.66, z=0.0)
        thumb_ip = LandmarkPoint(x=0.45, y=0.60, z=0.0)
        thumb_tip = LandmarkPoint(x=0.46, y=0.56, z=0.0)  # Folded against palm

    # Helper for 4 fingers
    def make_finger(mcp: LandmarkPoint, extended: bool):
        if extended:
            pip = LandmarkPoint(x=mcp.x, y=mcp.y - 0.12, z=0.0)
            dip = LandmarkPoint(x=mcp.x, y=mcp.y - 0.22, z=0.0)
            tip = LandmarkPoint(x=mcp.x, y=mcp.y - 0.32, z=0.0)  # Extended upward away from wrist
        else:
            pip = LandmarkPoint(x=mcp.x, y=mcp.y + 0.05, z=0.0)
            dip = LandmarkPoint(x=mcp.x, y=mcp.y + 0.10, z=0.0)
            tip = LandmarkPoint(x=mcp.x, y=mcp.y + 0.14, z=0.0)  # Curled inward toward palm
        return [mcp, pip, dip, tip]

    index_chain = make_finger(index_mcp, finger_extension.get("index", False))
    middle_chain = make_finger(middle_mcp, finger_extension.get("middle", False))
    ring_chain = make_finger(ring_mcp, finger_extension.get("ring", False))
    pinky_chain = make_finger(pinky_mcp, finger_extension.get("pinky", False))

    landmarks = (
        [wrist]
        + [thumb_cmc, thumb_mcp, thumb_ip, thumb_tip]
        + index_chain
        + middle_chain
        + ring_chain
        + pinky_chain
    )
    assert len(landmarks) == 21
    return landmarks


def test_landmark_normalization():
    """Verify that normalized landmarks translate wrist to (0,0,0) and scale invariantly."""
    raw = make_canonical_hand({"thumb": True, "index": True, "middle": True, "ring": True, "pinky": True})
    normalized = SingleHandGestureClassifier.normalize_landmarks(raw)

    assert len(normalized) == 21
    assert abs(normalized[0].x) < 1e-5
    assert abs(normalized[0].y) < 1e-5
    assert abs(normalized[0].z) < 1e-5

    # Scale check: distance from normalized wrist to middle MCP should be 1.0
    scale_dist = dist_3d(normalized[0], normalized[9])
    assert abs(scale_dist - 1.0) < 1e-4


def test_classify_open_palm():
    landmarks = make_canonical_hand({"thumb": True, "index": True, "middle": True, "ring": True, "pinky": True})
    result = SingleHandGestureClassifier.classify(landmarks)
    assert result.gesture_id == "gesture_open_palm"
    assert result.is_supported is True
    assert result.is_isl_sign is False
    assert result.is_demo_gesture is True
    assert result.finger_states["index"] == "extended"
    assert result.finger_states["middle"] == "extended"


def test_classify_closed_fist():
    landmarks = make_canonical_hand({"thumb": False, "index": False, "middle": False, "ring": False, "pinky": False})
    result = SingleHandGestureClassifier.classify(landmarks)
    assert result.gesture_id == "gesture_closed_fist"
    assert result.is_supported is True
    assert result.finger_states["index"] == "folded"
    assert result.finger_states["pinky"] == "folded"


def test_classify_pointing_up():
    landmarks = make_canonical_hand({"thumb": False, "index": True, "middle": False, "ring": False, "pinky": False})
    result = SingleHandGestureClassifier.classify(landmarks)
    assert result.gesture_id == "gesture_pointing_up"
    assert result.is_supported is True
    assert result.recommended_text == "Point / Number One"


def test_classify_two_fingers_v():
    landmarks = make_canonical_hand({"thumb": False, "index": True, "middle": True, "ring": False, "pinky": False})
    result = SingleHandGestureClassifier.classify(landmarks)
    assert result.gesture_id == "gesture_victory_v"
    assert result.is_supported is True
    assert result.label == "Two Fingers (V-Shape)"


def test_classify_three_fingers():
    landmarks = make_canonical_hand({"thumb": False, "index": True, "middle": True, "ring": True, "pinky": False})
    result = SingleHandGestureClassifier.classify(landmarks)
    assert result.gesture_id == "gesture_three_w"
    assert result.is_supported is True


def test_classify_pinky_raised():
    landmarks = make_canonical_hand({"thumb": False, "index": False, "middle": False, "ring": False, "pinky": True})
    result = SingleHandGestureClassifier.classify(landmarks)
    assert result.gesture_id == "gesture_pinky_up"
    assert result.is_supported is True


def test_classify_horns():
    landmarks = make_canonical_hand({"thumb": False, "index": True, "middle": False, "ring": False, "pinky": True})
    result = SingleHandGestureClassifier.classify(landmarks)
    assert result.gesture_id == "gesture_horns"
    assert result.is_supported is True


def test_classify_ambiguous_pose():
    # Ring extended while index/middle folded
    landmarks = make_canonical_hand({"thumb": False, "index": False, "middle": False, "ring": True, "pinky": False})
    result = SingleHandGestureClassifier.classify(landmarks)
    assert result.gesture_id == "gesture_unknown"
    assert result.is_supported is False
    assert result.recommended_text == ""


@pytest.mark.asyncio
async def test_api_gesture_vocabulary():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/api/gestures/vocabulary")
        assert res.status_code == 200
        data = res.json()
        assert data["total_count"] >= 5
        assert data["is_isl_validated"] is False
        assert "NOT certified Indian Sign Language" in data["disclaimer"]
        ids = [g["gesture_id"] for g in data["vocabulary"]]
        assert "gesture_open_palm" in ids
        assert "gesture_pointing_up" in ids


@pytest.mark.asyncio
async def test_api_gesture_classification_endpoint():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        open_palm_lm = make_canonical_hand({"thumb": True, "index": True, "middle": True, "ring": True, "pinky": True})
        payload = {"landmarks": [{"x": p.x, "y": p.y, "z": p.z} for p in open_palm_lm]}
        res = await client.post("/api/gestures/classify", json=payload)
        assert res.status_code == 200
        data = res.json()
        assert data["gesture_id"] == "gesture_open_palm"
        assert data["is_supported"] is True
        assert data["is_demo_gesture"] is True
        assert data["is_isl_sign"] is False


@pytest.mark.asyncio
async def test_api_gesture_status():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        res = await client.get("/api/gestures/status")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "active"
        assert data["landmark_count_required"] == 21
        assert data["camera_ephemerality"] == "strict_in_memory_only"


def test_is_valid_hand_landmarks():
    """Verify landmark validation guards reject invalid, incomplete, or degenerate hands."""
    valid = make_canonical_hand({"thumb": True, "index": True})
    assert SingleHandGestureClassifier.is_valid_hand_landmarks(valid) is True

    # Empty or wrong size
    assert SingleHandGestureClassifier.is_valid_hand_landmarks([]) is False
    assert SingleHandGestureClassifier.is_valid_hand_landmarks(valid[:15]) is False

    # NaN coordinates
    nan_landmarks = [LandmarkPoint(x=float("nan"), y=0.5, z=0.0) if i == 0 else p for i, p in enumerate(valid)]
    assert SingleHandGestureClassifier.is_valid_hand_landmarks(nan_landmarks) is False

    # Degenerate collapsed scale (< 0.02)
    collapsed = [LandmarkPoint(x=0.5, y=0.5, z=0.0) for _ in range(21)]
    assert SingleHandGestureClassifier.is_valid_hand_landmarks(collapsed) is False

    # Classification of collapsed landmarks returns gesture_unknown
    res = SingleHandGestureClassifier.classify(collapsed)
    assert res.gesture_id == "gesture_unknown"
    assert res.is_supported is False
    assert "No valid hand landmark structure detected" in res.explanation

