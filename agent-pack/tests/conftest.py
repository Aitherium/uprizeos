from __future__ import annotations

import sys
from pathlib import Path

AGENT_PACK_ROOT = str(Path(__file__).resolve().parents[1])
if AGENT_PACK_ROOT not in sys.path:
    sys.path.insert(0, AGENT_PACK_ROOT)
