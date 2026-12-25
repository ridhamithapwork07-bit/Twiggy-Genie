"""Download and extract the official Twiggy Genie v1 dataset."""

import sys
import zipfile
from pathlib import Path
from urllib.request import urlretrieve

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.config import settings


def download_and_extract() -> Path:
    data_root = ROOT / "data"
    data_root.mkdir(parents=True, exist_ok=True)
    zip_path = data_root / "twiggy_genie_v1.zip"
    extract_dir = data_root / "extracted"

    if not zip_path.exists():
        print(f"Downloading dataset from {settings.DATASET_URL}...")
        urlretrieve(settings.DATASET_URL, zip_path)
    else:
        print(f"Using cached zip at {zip_path}")

    with zipfile.ZipFile(zip_path, "r") as zf:
        zf.extractall(extract_dir)
    print(f"Extracted dataset to {extract_dir}")
    return extract_dir / "twiggy_genie_v1"


if __name__ == "__main__":
    download_and_extract()
