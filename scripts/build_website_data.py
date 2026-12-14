#!/usr/bin/env python3
"""Copy the reviewed tank analysis into the static site's local asset layout."""

import json
import shutil
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data/tanks.json"
OUTPUT = ROOT / "assets/data/vehicles.json"
IMAGE_SOURCE = ROOT / "assets/illustrations"
IMAGE_OUTPUT = ROOT / "assets/images/tanks"


def main():
    dataset = json.loads(SOURCE.read_text(encoding="utf-8"))
    IMAGE_OUTPUT.mkdir(parents=True, exist_ok=True)

    for vehicle in dataset["vehicles"]:
        filename = f'{vehicle["id"]}.svg'
        shutil.copy2(IMAGE_SOURCE / filename, IMAGE_OUTPUT / filename)
        vehicle["imageAssets"]["referenceIllustration"] = f"assets/images/tanks/{filename}"

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(dataset, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {OUTPUT.relative_to(ROOT)} with {len(dataset['vehicles'])} profiles and local SVGs")


if __name__ == "__main__":
    main()
