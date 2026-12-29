# Live SVG Card

[日本語](README.ja.md) · [Battery example](examples/battery.yaml) · [Solar example](examples/solar.yaml)

**A small, display-only SVG card for Home Assistant.** Write one Jinja template. Keep the drawing in place as sensor values change. The module is about 8.4 kB uncompressed and has no runtime dependencies.

Use it when you want to draw your own diagram with Home Assistant's Jinja functions and keep animations running without writing JavaScript. A power label and a bar can update while the dashes on the same path keep moving.

![Battery at 74% and solar output at 3.25 kW, rendered with simulated sensors](docs/preview.png)

Both examples above run from a single JavaScript module. The number, icon and ring in the battery example all use the same reading. The solar example respects reduced motion. The cards show a dash for missing data and preserve a real zero.

## Make a card with an AI assistant

Give the assistant [SKILL.md](SKILL.md) and your sensor IDs, units and desired behavior. Try this prompt.

> Use Live SVG Card to show sensor.example_battery in percent. Below 20%, use a warm accent. Show zero, a missing value and 100% correctly. Check at phone width and return one YAML card. Do not change Home Assistant.

The [offline checker](docs/check.md) tests YAML with synthetic readings and the distributed renderer. It can write a local preview. The agent files and development tools are optional and stay outside the dashboard module.

## Which approach fits?

| What changes on screen | Start with |
| --- | --- |
| Cards below an image jump while it loads | Reserve the image height with [Picture Elements](https://www.home-assistant.io/dashboards/picture-elements/) and `aspect_ratio`. Keep a placeholder when a reading is missing. |
| One reading changes over a static drawing | Use the built-in state label or icon overlay on a fixed image. Avoid rebuilding the image URL for every value. |
| A power bar grows, a label changes and a flow animation should keep its place | Give the SVG a constant viewBox and card ratio. Vary widths, text and classes within that drawing. Keep the animated path and its ID stable. |

If the whole card disappears and reappears, check the parent layout and conditional visibility first. In-place updates only help while the card stays mounted. Compare a missing value, zero and the longest reading at phone width.

Already using [button-card](https://custom-cards.github.io/button-card/stable/advanced/js-templates/) or [Tailwind Template Card](https://github.com/chukwudibarrah/tailwind-template-card)? Both can preserve a running SVG animation too. [See the alternatives and test results](docs/alternatives.md) before adding a dependency.

<!-- ha-marketplace:exclude-start -->

## Install from the Marketplace

1. In Home Assistant, open **Settings → Marketplace** and search for **Live SVG Card**.
2. Install the card and refresh the browser. If you manage resources in YAML, register the module URL shown by the installer.
3. Edit a dashboard and select **Add card → Live SVG Card**. The starter clock works without sensor setup. Use the code editor to customize it or paste one of the examples into a manual card.

[![Open Live SVG Card in the Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=RyogaK&repository=live-svg-card&category=plugin)

If you use HACS, search for **Live SVG Card** there. If you already installed it through **Add from link**, you can keep that installation.

For manual installation, copy [live-svg-card.js](https://github.com/RyogaK/live-svg-card/releases/latest/download/live-svg-card.js) into `config/www/` and add `/local/live-svg-card.js` as a JavaScript module under dashboard resources. Restart Home Assistant if you just created the www directory. Refresh the browser. Use one installation method at a time.

<!-- ha-marketplace:exclude-end -->

### A working clock

```yaml
type: custom:live-svg-card
ratio: "3/1"
template: |
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 120">
    <title>Local time</title>
    <rect width="360" height="120" rx="18" fill="#102934"/>
    <text x="180" y="76" text-anchor="middle" font-size="44" fill="#66e4be">{{ now().strftime('%H:%M') }}</text>
  </svg>
```

### Connect a sensor

Open [battery.yaml](examples/battery.yaml) and replace `sensor.example_battery` with a percentage sensor. For [solar.yaml](examples/solar.yaml), replace `sensor.example_solar_power_w` with a power sensor in watts and set `peak` to the bar scale. The reading can exceed the scale. To test the templates first, replace the `states(...)` expression with a number.

## What changes on each update

1. Home Assistant renders the whole Jinja template and sends the SVG text.
2. The browser parses and checks the new SVG, then compares it to the visible drawing.
3. The card edits changed attributes and text, inserting or removing elements as needed. The existing animation can continue while its path stays mounted and its animation rule stays the same.

**Limits.** The full template still travels over the connection. This card does not reduce server work, control devices, fix jumps in the parent layout or repair other cards. Parsing and comparing a diagram takes time. In our [solar example](docs/alternatives.md#update-cost), replacing the whole drawing took less CPU-side update time but restarted the motion. If your current card works well, keep it.

## Card settings

| Key | Value |
| --- | --- |
| `type` | `custom:live-svg-card` |
| `template` | Required. A Home Assistant Jinja template that renders one SVG document with the SVG namespace. |
| `ratio` | Quoted width/height, default `"3/1"`. Match the dimensions of your viewBox. |
| `height` | Optional positive integer in CSS pixels. Overrides the ratio. |

Home Assistant evaluates the template on the server and sends the full result on each update. The card checks and parses the SVG locally. It compares sibling tags and IDs and patches text and attributes. Keep IDs stable and unique, especially when inserting conditional shapes. Changing the template or replacing a shape can restart its animation. A disconnected card releases its subscription.

## Drawing guidelines

- Start with a `viewBox` and a descriptive `<title>`. Include the units in the accessible label. Use `|e` for sensor text and validate numeric inputs before doing arithmetic.
- Use `g`, `path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `text` and `tspan`. Nested SVG viewports, `defs`, gradients, `clipPath` and fragment references such as `url(#sky)` are supported. See the [module](dist/live-svg-card.js) for the attribute list.
- Use literal `<style>` blocks for static CSS and animations. Change classes and presentation attributes with Jinja. Dynamic stylesheets, scripts, links, images, event handlers, external paints, XML declarations and comments are rejected. Keep each render within 150,000 UTF-16 code units and 3,000 elements.
- Review templates from others before installing them. This is a display card for trusted dashboard authors. The module has no runtime dependencies, telemetry or external data service. Use existing backend sensors for calculations that need to keep running while the dashboard is closed.

If you see a template error, check the rendered output in **Developer tools → Template**. An invalid update hides the last drawing until a valid one arrives. If the card is missing, check its module resource and reload the browser.

[Tests and release checklist](CONTRIBUTING.md) · [MIT license](LICENSE)
