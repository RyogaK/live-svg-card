"""Render the shipped examples with synthetic values and Home Assistant-like helpers."""
import json
import math
import sys
from datetime import datetime
from pathlib import Path

import yaml
from jinja2 import Environment, StrictUndefined


def is_number(value):
    try:
        return math.isfinite(float(value))
    except (TypeError, ValueError):
        return False


def render(config, values):
    assert config["type"] == "custom:live-svg-card"
    renderer = Environment(undefined=StrictUndefined).from_string(config["template"])
    results = [renderer.render(
        now=lambda: datetime(2026, 1, 1, 9, 14),
        states=lambda entity: str(value),
        is_number=is_number,
    ) for value in values]
    return {"config": config, "results": results}


def example(name, values):
    config = yaml.safe_load(Path("examples", name + ".yaml").read_text())
    return render(config, values)


if __name__ == "__main__":
    print(json.dumps({
        "battery": example("battery", [74, 15, 0, 100, "unavailable", "unknown", "NaN", -1]),
        "solar": example("solar", [3250, 1000, 0, 6300, "unavailable", "unknown", -1]),
        "stub": render({"type": "custom:live-svg-card", **json.load(sys.stdin)}, [0]),
    }))
