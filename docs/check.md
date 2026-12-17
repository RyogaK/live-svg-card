# Check a card without Home Assistant

Run these commands from a checkout. Node.js 22 alone can show the settings schema and SVG vocabulary. For rendering, follow [test setup](../CONTRIBUTING.md) to install the development dependencies and activate the Python environment. Check that `python3 -I -c 'import jinja2, yaml'` succeeds. The tool runs Python in isolated mode, which excludes user site packages.

```sh
node tools/check.mjs --describe
node tools/check.mjs examples/solar.yaml
node tools/check.mjs - < examples/battery.yaml
node tools/check.mjs examples/solar.yaml --frames examples/solar.frames.json --preview /tmp/solar-check.png --width 320
```

With npm use `npm run --silent check -- examples/solar.yaml` for clean JSON. Use a new preview path. A PNG contains rendered data. Keep it local when the card contains private information.

## Inputs

Pass a single YAML mapping. The schema covers the card's own settings. Extra layout options belonging to Home Assistant are passed over. The checker uses a local Jinja environment with `states('entity.id')`, `is_number(value)` and a fixed `now()`. It does not emulate the HA registry, history, user context, template subscriptions or every HA filter. A local failure on an unsupported helper needs a check in HA's template editor. Use trusted templates and synthetic samples only. The tool never needs a token or server URL.

Default frames set all entities to the same state in turn, 42, 0, 100, unknown and unavailable. Use `--frames` to supply 1–32 JSON objects with per-entity strings and numbers. Each object is a complete frame. Omitted entities return the string `unknown`.

```json
[
  {"sensor.example_solar_power_w": 3250, "sensor.example_battery": 74},
  {"sensor.example_solar_power_w": 0, "sensor.example_battery": 0},
  {"sensor.example_solar_power_w": "unavailable"}
]
```

## Output

Exit status 0 means the checker completed the requested checks. It writes one JSON object to stdout. The distributed module parses every supplied SVG and applies the updates in a single offline Chromium page. The optional preview shows the first frame with reduced motion. It defaults to 360 CSS pixels. Set `--width 320` to preview at 320 CSS pixels. A requested width of 100 to 2048 pixels is also included in the layout checks.

```json
{"ok":true,"mode":"offline","frames":5,"widths":[320,768],"warnings":[]}
```

Warnings flag a missing title, duplicate IDs, a missing or mismatched viewBox, height changes, or text outside the card. Check the preview for overlapping labels, contrast, clipping and intended meaning. Check animation continuity separately with normal motion enabled. A pass cannot establish that a sensor exists, units are correct or a dashboard will behave identically on another device.

Exit status 1 means a step failed. Read `stage`, `code` and `hint` before retrying. A frame number starts at 0. YAML line numbers and template-relative line numbers start at 1.

```json
{"ok":false,"stage":"svg","code":"rejected","frame":2,"hint":"Unsupported element: image"}
```

For this failure inspect the conditional branch that rendered the third frame. Draw the icon with a supported shape or select another card if an image is essential. The [authoring skill](../SKILL.md) is usable as a standalone prompt. Retain the rest of the checkout for its relative references and CLI.
