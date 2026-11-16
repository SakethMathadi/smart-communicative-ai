"""AccessBridge AI backend entrypoint alias.
Allows running `uvicorn main:app` directly from the backend directory
in addition to `uvicorn app.main:app`.
"""
import sys
from pathlib import Path

# Ensure backend root is on sys.path so app module is always resolvable
backend_dir = Path(__file__).resolve().parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from app.main import app

__all__ = ["app"]
