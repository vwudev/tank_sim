#!/usr/bin/env python3
"""Build standalone SVG files from the shared Tank Lab illustration plate."""

import xml.etree.ElementTree as ET
from pathlib import Path


SVG_NS = "http://www.w3.org/2000/svg"
ET.register_namespace("", SVG_NS)
ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets/illustrations/tank-illustrations.svg"
LABELS = {
    "m1a2-sepv3": "M1A2 Abrams SEP v3",
    "leopard-2a8": "Leopard 2A8",
    "t-90m": "T-90M Proryv",
    "type-99a": "Type 99A",
    "k2": "K2 Black Panther",
    "type-10": "Type 10",
    "arjun-mk1a": "Arjun Mk1A",
    "merkava-mk4-barak": "Merkava Mk.4 Barak",
    "challenger-3": "Challenger 3 prototype",
    "altay": "Altay",
}


def main():
    source_root = ET.parse(SOURCE).getroot()
    defs = source_root.find(f"{{{SVG_NS}}}defs")
    if defs is None:
        raise ValueError(f"Missing shared SVG definitions in {SOURCE}")

    symbols = source_root.findall(f"{{{SVG_NS}}}symbol")
    if {symbol.get("id") for symbol in symbols} != set(LABELS):
        raise ValueError("Shared illustration symbols do not match the vehicle list")

    for symbol in symbols:
        tank_id = symbol.get("id")
        label = LABELS[tank_id]
        svg = ET.Element(
            f"{{{SVG_NS}}}svg",
            {
                "viewBox": symbol.get("viewBox", "0 0 1000 620"),
                "role": "img",
                "aria-label": f"Schematic multi-view illustration of {label}",
            },
        )
        svg.append(ET.fromstring(ET.tostring(defs, encoding="unicode")))
        title = ET.SubElement(svg, f"{{{SVG_NS}}}title")
        title.text = f"{label} — schematic multi-view reference illustration"
        artwork = ET.SubElement(svg, f"{{{SVG_NS}}}g")
        for child in list(symbol):
            artwork.append(ET.fromstring(ET.tostring(child, encoding="unicode")))
        ET.indent(svg, space="  ")
        output = ROOT / "assets/illustrations" / f"{tank_id}.svg"
        output.write_text(ET.tostring(svg, encoding="unicode") + "\n", encoding="utf-8")

    print(f"Generated {len(symbols)} standalone tank illustrations")


if __name__ == "__main__":
    main()
