"""Render local fixtures only. No Home Assistant connection or credential access."""
import json
import math
import sys
from datetime import datetime

import yaml
from jinja2 import StrictUndefined, TemplateSyntaxError, UndefinedError
from jinja2.sandbox import ImmutableSandboxedEnvironment


def fail(stage, code, hint, **detail):
    print(json.dumps(dict(ok=False, stage=stage, code=code, hint=hint, **detail)))
    raise SystemExit(0)


def is_number(value):
    try:
        return math.isfinite(float(value))
    except (TypeError, ValueError, OverflowError):
        return False


class CardLoader(yaml.SafeLoader):
    def construct_mapping(self, node, deep=False):
        mapping = super().construct_mapping(node, deep=deep)
        if len(mapping) != len(node.value):
            fail("yaml", "duplicate_key", "Keep each setting once.", line=node.start_mark.line+1)
        return mapping


def run():
    request = json.load(sys.stdin)
    try:
        config = yaml.load(request["yaml"], Loader=CardLoader)
    except yaml.YAMLError as error:
        mark = getattr(error, "problem_mark", None)
        fail("yaml", "syntax", "Check indentation and the template block scalar.",
             line=mark.line + 1 if mark else None)
    if not isinstance(config, dict) or config.get("type") != "custom:live-svg-card":
        fail("config", "type", "Pass one card mapping with type custom:live-svg-card.")
    source = config.get("template")
    if not isinstance(source, str) or not source.strip():
        fail("config", "template", "Provide a nonempty Jinja string under template: |.")
    card = {k: config[k] for k in ("type", "template", "height", "ratio") if k in config}
    if not all(isinstance(v, (str, int, float)) and not isinstance(v, bool) for v in card.values()):
        fail("config", "setting", "Check ratio and height against schema/card.json.")

    custom = "frames" in request
    frames = request.get("frames", [42, 0, 100, "unknown", "unavailable"])
    if custom and (not isinstance(frames, list) or not 1 <= len(frames) <= 32 or
                   any(not isinstance(f, dict) or any(not isinstance(v, (str, int, float)) or
                       isinstance(v, bool) for v in f.values()) for f in frames)):
        fail("input", "frames", "Supply 1 to 32 maps of entity IDs to numbers or strings.")

    env = ImmutableSandboxedEnvironment(undefined=StrictUndefined)
    env.globals.clear()
    env.globals.update(is_number=is_number, now=lambda: datetime(2026, 1, 1, 9, 14))
    try:
        template = env.from_string(source)
    except TemplateSyntaxError as error:
        fail("jinja", "syntax", "Check the Jinja syntax or HA-specific filters.",
             templateLine=error.lineno)
    results = []
    for i, frame in enumerate(frames):
        def states(entity):
            return str(frame.get(entity, "unknown") if custom else frame)

        try:
            svg = template.render(states=states)
        except UndefinedError:
            fail("jinja", "undefined", "Check names and HA-only helpers. The simulator supplies states(id), is_number and now.", frame=i)
        except Exception:
            fail("jinja", "render", "Check conversions, invalid readings and division by zero.", frame=i)
        if len(svg) > 150000:
            fail("svg", "length", "Reduce the template output to 150000 UTF-16 units.", frame=i)
        results.append(svg)
    print(json.dumps(dict(ok=True, card=card, results=results), allow_nan=False))


if __name__ == "__main__":
    run()
