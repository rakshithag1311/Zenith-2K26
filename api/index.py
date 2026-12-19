"""Vercel Python Function ASGI entrypoint exposing the PulseIQ FastAPI application."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from ml.api import app  # noqa: E402

__all__ = ["app"]
