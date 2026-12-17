---
name: live-svg-card
description: Create, adapt, and validate Home Assistant custom:live-svg-card YAML with inline SVG and Jinja. Use for sensor diagrams, animation continuity, or troubleshooting an existing Live SVG Card.
license: MIT
---

# Author a Live SVG Card

For a user asking for a card, deliver one paste-ready YAML mapping. Include installation help only when needed. For fixed labels over an image or an existing button-card, consider [simpler options](docs/alternatives.md) first.

## Inputs and shape

- Confirm the intended sensor, unit, range, unavailable behavior and display size from the request or supplied configuration. Use identifiable `sensor.example_*` placeholders for missing IDs and state which ones to replace. Never invent real readings or assume watts are kilowatts.
- Start with [a radial gauge](examples/battery.yaml) or [a moving flow line](examples/solar.yaml). The [JSON schema](schema/card.json) describes card settings. Run `node tools/check.mjs --describe` for settings and the supported SVG vocabulary before drawing. Use `type: custom:live-svg-card`, quoted `ratio: "360/160"` and a `template: |` literal. An optional positive integer `height` in CSS pixels overrides the ratio.
- Write one `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 160">` matching the ratio. Include a meaningful `<title>` with the value and unit. Leave space for the longest label. Keep calculations needed outside the view in HA sensors.
- Home Assistant renders Jinja. Read a numeric value with `{% set raw = states('sensor.example_level') %}` and test `is_number(raw)` before converting. Show a dash on missing values and a real zero at zero. Clamp geometry separately. Escape dynamic text with `|e`.
- Preserve nodes across updates. Keep IDs stable and unique. Change text, coordinates, widths and classes. Use literal CSS inside `<style>`, with `@media (prefers-reduced-motion: no-preference)` for motion. Prefer gradients referenced with `url(#id)`. The [renderer](dist/live-svg-card.js) only accepts a subset of SVG. Avoid XML declarations, comments, event handlers, scripts, images, links, foreignObject, dynamic stylesheets and external resources.

## Check the output

In a checkout with [test dependencies](CONTRIBUTING.md) installed, verify the active Python with `python3 -I -c 'import yaml,jinja2'`. Run `node tools/check.mjs path/to/card.yaml` or pass `-` for stdin. See the [offline checker](docs/check.md) for the JSON result and fixture format. Fix the first failing frame and repeat. Review warnings. For a visual check use `--preview /tmp/example-preview.png --width 320` with a fresh path. The PNG shows the first frame. Inspect label overlap and verify animation continuity separately. The checker reserves space and checks bounds with reduced motion.

By default all sensors share each synthetic state in turn (42, 0, 100, unknown, unavailable). For multiple inputs or specific thresholds pass `--frames frames.json` with an array of entity maps such as `[{"sensor.example_level":19},{"sensor.example_level":20}]`. Missing keys mean unknown. Add cases on both sides of important boundaries.

Report what was checked locally and what still needs Home Assistant. The offline checker supports a subset of HA Jinja. Do not rewrite working HA-only templates just to satisfy the simulation. Keep personal dashboards and previews outside the repository. Editing a card does not authorize installation or deployment.
