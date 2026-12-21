#!/usr/bin/env python3
"""Rebuild this study's live-text SVG, metrics, and DesignCraft object list."""
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_four_studies import build_home

if __name__ == "__main__":
    build_home()
