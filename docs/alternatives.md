# Keeping a diagram steady

[日本語](alternatives.ja.md) · [Back to the card](../README.md)

The design choice is where to put the update logic. With a fixed image, place labels above it. With a fixed SVG, bind individual elements. With a Jinja-generated SVG, the server describes the entire next drawing and the browser can reconcile it. Select the simplest approach that covers your use case.

For a static background with changing labels use the built-in [Picture Elements card](https://www.home-assistant.io/dashboards/picture-elements/). For an existing SVG drawing with per-element rules and controls, consider [Floorplan](https://experiencelovelace.github.io/ha-floorplan/docs/usage/). For a standard household energy diagram, [Power Flow Card Plus](https://github.com/flixlix/power-flow-card-plus) already draws animated flows.

For a custom shape, SVG can be embedded in HTML and styled with CSS, including Tailwind utilities. Live SVG Card is a small, display-only option if you want to author a single Home Assistant Jinja template and need no JavaScript expressions or separate bindings. It accepts a limited SVG vocabulary. HTML layouts and tap actions are outside its scope.

## Two alternatives that work

- [button-card v7.1.1](https://custom-cards.github.io/button-card/stable/advanced/js-templates/) accepts Lit results in `custom_fields`. Put the full SVG inside one `html` tagged template, keep the field name stable and put animations in `extra_styles`. A plain interpolated string takes [another rendering path](https://github.com/custom-cards/button-card/blob/v7.1.1/src/button-card.ts#L1563-L1569).
- [Tailwind Template Card v4.4.1](https://github.com/chukwudibarrah/tailwind-template-card/tree/v4.4.1) accepts the same solar Jinja template under `content` instead of `template`. It uses [Idiomorph](https://github.com/chukwudibarrah/tailwind-template-card/blob/v4.4.1/src/elements/TailwindTemplateCard.tsx#L287-L395) to update in place. This test used the linked fork. Do not assume that every similarly named project uses that renderer.

[Neon Markdown Card](https://cerealkiller57540.github.io/Home-Assistant-Neon-Cards/cards/neon-markdown-card.html) also supports SVG, with templates evaluated in the browser. [ThermIQ](https://github.com/ThermIQ/thermiq_mqtt-ha/blob/e1123c5713afdc6465bce196558255500735ec22/custom_components/thermiq_mqtt/frontend/thermiq-widget-card.js#L59-L146) uses in-place SVG updates for a heat pump. [HTML Jinja2 Template Card](https://github.com/PiotrMachowski/Home-Assistant-Lovelace-HTML-Jinja2-Template-card/blob/master/dist/html-template-card.js#L75-L83) uses the HA template subscription and writes the resulting HTML to the container. These observations concern the linked implementations. They were not included as installed cards in the browser comparison.

## What the browser test measures

Alternate synthetic power readings between 3250 W and 1000 W for 100 changes, always above zero. Update the label, width and animated line geometry. Compare the path element and the CSS animation returned by `path.getAnimations()[0]` to the previous objects after each render. Check that the readings actually changed. A zero in the table means the object survived every update.

| Method | Path replacements | Animation replacements |
| --- | ---: | ---: |
| Set the container's innerHTML | 100 | 100 |
| Set text and attributes directly | 0 | 0 |
| Live SVG Card | 0 | 0 |
| Tailwind Template Card 4.4.1 with the same SVG | 0 | 0 |
| button-card 7.1.1 with a plain string | 100 | 100 |
| button-card 7.1.1 with a Lit html template | 0 | 0 |

The first three rows run in [the local comparison test](../tests/comparison.test.mjs) with `npm test`. The remaining rows were checked separately with the release bundles in isolated offline Chromium 145 contexts, a simulated Home Assistant connection and no live user data. For Tailwind, feed the same rendered [solar example](../examples/solar.yaml) to the template subscription. For button-card use a fixed custom field with the equivalent text, bar and path, change the entity state, then repeat with and without the Lit tag. No third-party card is required for the test suite.

This measures object identity for continuous updates. It does not measure frame rate, perceived flicker, network use, CPU cost, layout changes in the parent, or support for every SVG. Replacing a path, hiding the card or restarting its CSS animation can still interrupt motion. Live SVG Card receives and parses the full SVG on each update.

## Update cost

Run `node tests/measure.mjs` after [installing the test dependencies](../CONTRIBUTING.md). The test rotates the order of the three methods, warms up for five batches, then measures 40 batches of 20 updates per method. Each update includes a geometry read to force layout. It excludes Home Assistant rendering, network delay and actual screen painting.

Two local Chromium 145 runs gave the same median time per update across batches, rounded to the nearest 0.001 ms. Direct bindings took 0.020 ms, whole-content replacement took 0.110 ms and the card took 0.135 ms. The card checks and parses the full SVG. Its benefit in this example is continuity of the animation. Timing results depend on the device and drawing. We did not compare the speed of third-party cards.
