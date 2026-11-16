"""
AccessBridge AI — Gesture Image Asset Generator
Generates clean, high-contrast, accessible PNG assets for the 8 supported gesture vocabulary entries.
Uses PIL if installed, or standard Python zlib+struct PNG encoder to ensure 100% self-contained execution.
"""
import os
import struct
import zlib
from pathlib import Path


def create_pure_png(width: int, height: int, draw_fn) -> bytes:
    """
    Creates a valid 24-bit RGB PNG file using Python standard library (struct + zlib).
    draw_fn(x, y, w, h) -> (r, g, b)
    """
    # 8-byte PNG signature
    png_sig = b"\x89PNG\r\n\x1a\n"

    # IHDR chunk: width(4), height(4), bit_depth(1), color_type(1=RGB:2), comp(0), filter(0), interlace(0)
    ihdr_data = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    ihdr_crc = zlib.crc32(b"IHDR" + ihdr_data)
    ihdr_chunk = struct.pack(">I", len(ihdr_data)) + b"IHDR" + ihdr_data + struct.pack(">I", ihdr_crc)

    # Scanlines with filter byte 0 (None)
    raw_scanlines = bytearray()
    for y in range(height):
        raw_scanlines.append(0)  # Filter type 0
        for x in range(width):
            r, g, b = draw_fn(x, y, width, height)
            raw_scanlines.extend((int(r) & 0xFF, int(g) & 0xFF, int(b) & 0xFF))

    compressed = zlib.compress(bytes(raw_scanlines), 9)
    idat_crc = zlib.crc32(b"IDAT" + compressed)
    idat_chunk = struct.pack(">I", len(compressed)) + b"IDAT" + compressed + struct.pack(">I", idat_crc)

    # IEND chunk
    iend_crc = zlib.crc32(b"IEND")
    iend_chunk = struct.pack(">I", 0) + b"IEND" + struct.pack(">I", iend_crc)

    return png_sig + ihdr_chunk + idat_chunk + iend_chunk


def generate_gesture_png_bytes(gesture_id: str, width: int = 256, height: int = 256) -> bytes:
    """Generates an illustrative vector-like graphic for each gesture."""
    try:
        from PIL import Image, ImageDraw, ImageFont  # type: ignore

        img = Image.new("RGBA", (width, height), (15, 23, 42, 255))  # Dark slate background
        draw = ImageDraw.Draw(img)

        # Background rounded card
        draw.rounded_rectangle([8, 8, width - 8, height - 8], radius=16, fill=(30, 41, 59, 255), outline=(56, 189, 248, 200), width=3)

        # Header badge
        badge_color = (2, 132, 199, 255)
        draw.rounded_rectangle([18, 18, width - 18, 48], radius=8, fill=badge_color)

        labels = {
            "gesture_open_palm": ("OPEN PALM", "Stop / Wait (5 fingers)"),
            "gesture_closed_fist": ("CLOSED FIST", "Fist (All fingers folded)"),
            "gesture_pointing_up": ("POINTING UP", "Index Raised (Number 1)"),
            "gesture_victory_v": ("TWO FINGERS", "Victory / Peace (V-Shape)"),
            "gesture_thumbs_up": ("THUMBS UP", "Approval / Yes"),
            "gesture_three_w": ("THREE FINGERS", "Three Raised (Index/Mid/Ring)"),
            "gesture_pinky_up": ("PINKY RAISED", "Pinky Finger Alone"),
            "gesture_horns": ("INDEX & PINKY", "Horns / Rock"),
        }
        title, sub = labels.get(gesture_id, ("GESTURE", "Demonstration"))

        # Hand drawing coordinates
        cx = width // 2
        cy = height // 2 + 15
        hw = 36
        hh = 42

        # Draw wrist / forearm
        draw.rectangle([cx - 24, cy + hh - 6, cx + 24, height - 28], fill=(226, 232, 240, 255), outline=(15, 23, 42, 255), width=2)
        # Palm base
        draw.rounded_rectangle([cx - hw, cy - 10, cx + hw, cy + hh], radius=18, fill=(241, 245, 249, 255), outline=(14, 165, 233, 255), width=3)

        def draw_finger(fx, fy, fw, fh, extended=True):
            fill_c = (255, 255, 255, 255) if extended else (148, 163, 184, 255)
            out_c = (14, 165, 233, 255) if extended else (71, 85, 105, 255)
            h = fh if extended else fh // 3
            draw.rounded_rectangle([fx - fw // 2, fy - h, fx + fw // 2, fy + 8], radius=fw // 2, fill=fill_c, outline=out_c, width=3)

        # Draw fingers according to gesture
        if gesture_id == "gesture_open_palm":
            # Thumb
            draw.rounded_rectangle([cx - hw - 20, cy + 2, cx - hw + 6, cy + 24], radius=8, fill=(255, 255, 255, 255), outline=(14, 165, 233, 255), width=3)
            draw_finger(cx - 24, cy - 10, 14, 52, True)  # Index
            draw_finger(cx - 8, cy - 12, 14, 58, True)   # Middle
            draw_finger(cx + 8, cy - 10, 14, 54, True)   # Ring
            draw_finger(cx + 24, cy - 6, 12, 44, True)   # Pinky
        elif gesture_id == "gesture_closed_fist":
            draw_finger(cx - 24, cy - 2, 14, 30, False)
            draw_finger(cx - 8, cy - 4, 14, 30, False)
            draw_finger(cx + 8, cy - 2, 14, 30, False)
            draw_finger(cx + 24, cy, 12, 30, False)
            # Folded thumb across
            draw.rounded_rectangle([cx - 28, cy + 8, cx + 18, cy + 26], radius=8, fill=(226, 232, 240, 255), outline=(14, 165, 233, 255), width=3)
        elif gesture_id == "gesture_pointing_up":
            # Thumb folded
            draw.rounded_rectangle([cx - 28, cy + 10, cx + 14, cy + 26], radius=7, fill=(203, 213, 225, 255), outline=(71, 85, 105, 255), width=2)
            draw_finger(cx - 18, cy - 10, 16, 68, True)  # Index extended tall
            draw_finger(cx - 2, cy - 2, 14, 28, False)
            draw_finger(cx + 12, cy - 2, 14, 28, False)
            draw_finger(cx + 26, cy, 12, 28, False)
        elif gesture_id == "gesture_victory_v":
            draw.rounded_rectangle([cx - 28, cy + 10, cx + 14, cy + 26], radius=7, fill=(203, 213, 225, 255), outline=(71, 85, 105, 255), width=2)
            draw_finger(cx - 18, cy - 8, 15, 62, True)  # Index
            draw_finger(cx + 8, cy - 8, 15, 62, True)   # Middle
            draw_finger(cx + 22, cy - 2, 14, 28, False) # Ring
            draw_finger(cx + 34, cy, 12, 28, False)     # Pinky
        elif gesture_id == "gesture_thumbs_up":
            # Folded 4 fingers
            draw_finger(cx - 12, cy - 2, 15, 30, False)
            draw_finger(cx + 4, cy - 2, 15, 30, False)
            draw_finger(cx + 20, cy - 2, 15, 30, False)
            draw_finger(cx + 34, cy, 13, 30, False)
            # Upright thumb
            draw.rounded_rectangle([cx - 36, cy - 42, cx - 14, cy + 24], radius=11, fill=(255, 255, 255, 255), outline=(14, 165, 233, 255), width=4)
        elif gesture_id == "gesture_three_w":
            draw.rounded_rectangle([cx - 28, cy + 10, cx + 14, cy + 26], radius=7, fill=(203, 213, 225, 255), outline=(71, 85, 105, 255), width=2)
            draw_finger(cx - 22, cy - 8, 14, 58, True)  # Index
            draw_finger(cx - 4, cy - 10, 14, 62, True)  # Middle
            draw_finger(cx + 14, cy - 8, 14, 58, True)  # Ring
            draw_finger(cx + 30, cy, 12, 28, False)     # Pinky
        elif gesture_id == "gesture_pinky_up":
            draw.rounded_rectangle([cx - 28, cy + 10, cx + 14, cy + 26], radius=7, fill=(203, 213, 225, 255), outline=(71, 85, 105, 255), width=2)
            draw_finger(cx - 24, cy - 2, 14, 28, False)
            draw_finger(cx - 8, cy - 2, 14, 28, False)
            draw_finger(cx + 8, cy - 2, 14, 28, False)
            draw_finger(cx + 26, cy - 8, 14, 58, True)  # Pinky extended
        elif gesture_id == "gesture_horns":
            draw.rounded_rectangle([cx - 28, cy + 10, cx + 14, cy + 26], radius=7, fill=(203, 213, 225, 255), outline=(71, 85, 105, 255), width=2)
            draw_finger(cx - 20, cy - 8, 15, 62, True)  # Index
            draw_finger(cx - 4, cy - 2, 14, 28, False)  # Middle
            draw_finger(cx + 12, cy - 2, 14, 28, False) # Ring
            draw_finger(cx + 28, cy - 8, 14, 58, True)  # Pinky

        # Text labels on card
        try:
            draw.text((cx, 33), title, fill=(255, 255, 255, 255), anchor="mm")
            draw.text((cx, height - 16), "DEMO GESTURE", fill=(148, 163, 184, 255), anchor="mm")
        except Exception:
            pass

        import io
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        return buf.getvalue()

    except ImportError:
        # Fallback to pure mathematical PNG rasterizer (zero dependencies)
        def draw_pixel(x, y, w, h):
            cx, cy = w // 2, h // 2 + 10
            # Border frame
            if x < 8 or x > w - 9 or y < 8 or y > h - 9:
                return (15, 23, 42)
            if x <= 12 or x >= w - 13 or y <= 12 or y >= h - 13:
                return (14, 165, 233)
            # Header bar
            if 18 <= y <= 46 and 18 <= x <= w - 18:
                return (2, 132, 199)
            # Palm area
            dx = (x - cx) / 36.0
            dy = (y - cy) / 42.0
            if dx * dx + dy * dy < 1.0:
                return (241, 245, 249)
            # Wrist
            if abs(x - cx) < 22 and cy + 25 <= y <= h - 25:
                return (226, 232, 240)
            # Background
            return (30, 41, 59)

        return create_pure_png(width, height, draw_pixel)


def ensure_gesture_assets(target_dir: str = None) -> list[str]:
    """Ensures all 8 gesture PNG assets are written to the frontend public directory."""
    if not target_dir:
        # Project root directory
        base = Path(__file__).resolve().parent.parent.parent.parent
        target_dir = str(base / "frontend" / "public" / "images" / "gestures")

    os.makedirs(target_dir, exist_ok=True)

    gesture_ids = [
        "gesture_open_palm",
        "gesture_closed_fist",
        "gesture_pointing_up",
        "gesture_victory_v",
        "gesture_thumbs_up",
        "gesture_three_w",
        "gesture_pinky_up",
        "gesture_horns",
    ]

    filename_map = {
        "gesture_open_palm": "open_palm.png",
        "gesture_closed_fist": "closed_fist.png",
        "gesture_pointing_up": "pointing_up.png",
        "gesture_victory_v": "victory_v.png",
        "gesture_thumbs_up": "thumbs_up.png",
        "gesture_three_w": "three_w.png",
        "gesture_pinky_up": "pinky_up.png",
        "gesture_horns": "horns.png",
    }

    generated = []
    for gid in gesture_ids:
        fname = filename_map.get(gid, f"{gid}.png")
        out_path = os.path.join(target_dir, fname)
        png_data = generate_gesture_png_bytes(gid, 256, 256)
        with open(out_path, "wb") as f:
            f.write(png_data)
        generated.append(out_path)

    return generated


if __name__ == "__main__":
    files = ensure_gesture_assets()
    print(f"Generated {len(files)} gesture assets.")
