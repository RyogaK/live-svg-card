// Live SVG Card · Copyright (c) 2026 RyogaK · SPDX-License-Identifier: MIT
// One module, no runtime dependencies. The dashboard owner supplies the template.
const TYPE = "live-svg-card";
const SVG_NS = "http://www.w3.org/2000/svg";
const tags = new Set(("svg title desc defs clipPath linearGradient radialGradient stop style g path rect circle ellipse line polyline polygon text tspan").split(" "));
const attrs = new Set((
  "xmlns role width height viewBox id offset stop-color cx cy r x y x1 y1 x2 y2 dx dy points fill fill-rule opacity " +
  "text-anchor font-weight font-size style class stroke stroke-width transform d rx ry fill-opacity preserveAspectRatio " +
  "stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset stroke-opacity clip-path"
).split(" "));

function parseDiagram(raw, styles) {
  if (typeof raw !== "string" || raw.length > 150000 || /<!|<\?/.test(raw)) {
    throw new Error("Invalid diagram");
  }
  const doc = new DOMParser().parseFromString(raw, "image/svg+xml");
  const svg = doc.documentElement;
  if (svg.localName !== "svg" || svg.namespaceURI !== SVG_NS) throw new Error("Invalid SVG");
  const nodes = doc.querySelectorAll("*");
  if (nodes.length > 3000) throw new Error("Too many elements");
  for (const node of nodes) {
    if (node.prefix) throw new Error("Unexpected namespace prefix");
    if (!tags.has(node.localName) || node.namespaceURI !== SVG_NS) throw new Error("Unsupported tag");
    if (node.localName === "style" && (node.childElementCount || !styles.has(node.textContent.trim()) ||
        /@(?!media\b|keyframes\b)|url\s*\(|image(?:-set)?\s*\(|src\s*\(|\\|\/\*|:host|::slotted/i.test(node.textContent))) throw new Error("Unsupported CSS");
    for (const {name, value} of node.attributes) {
      if (!attrs.has(name) || (name === "role" && value !== "img") || (name === "xmlns" && value !== SVG_NS)) throw new Error("Unsupported attribute");
      if (name === "style" && !value.split(";").every(p => !p.trim() ||
          /^(?:fill|stroke|stroke-width|font-size|font-weight|paint-order):\s*[\w.#-]+$/.test(p.trim()))) {
        throw new Error("Unsupported style");
      }
      if (["fill", "stroke", "clip-path", "stop-color"].includes(name) &&
          !/^(?:[a-zA-Z]+|#[\da-fA-F]{3,8}|url\(#[\w-]+\))$/.test(value)) throw new Error("External paint");
    }
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3 && !child.data.trim() && !["text", "tspan"].includes(node.localName)) child.remove();
    }
  }
  svg.setAttribute("role", "img");
  return svg;
}

function identity(node) {
  return node.nodeType === 3 ? "#text" : node.localName + ":" + (node.id || "");
}

function syncNode(target, next) {
  if (target.isEqualNode(next)) return;
  if (target.nodeType === 3) {
    target.data = next.data;
    return;
  }
  for (const name of target.getAttributeNames()) {
    if (!next.hasAttribute(name)) target.removeAttribute(name);
  }
  for (const {name, value} of next.attributes) {
    if (target.getAttribute(name) !== value) target.setAttribute(name, value);
  }
  // Match within this parent. An id keeps a variable sibling stable across insertions.
  let cursor = target.firstChild;
  for (const desired of next.childNodes) {
    const key = identity(desired);
    let match = cursor;
    while (match && identity(match) !== key) match = match.nextSibling;
    if (!match) {
      target.insertBefore(document.importNode(desired, true), cursor);
    } else {
      if (match !== cursor) target.insertBefore(match, cursor);
      syncNode(match, desired);
      cursor = match.nextSibling;
    }
  }
  while (cursor) {
    const old = cursor;
    cursor = cursor.nextSibling;
    old.remove();
  }
}

const EXAMPLE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 120">
  <title>Local time</title>
  <rect width="360" height="120" rx="18" fill="#102934"/>
  <circle cx="57" cy="60" r="32" fill="none" stroke="#284957" stroke-width="7"/>
  <circle cx="57" cy="60" r="32" fill="none" stroke="#64e4be"
    stroke-width="7" stroke-linecap="round" transform="rotate(-90 57 60)"
    stroke-dasharray="{{ (now().minute * 201.06 / 60) | round(2) }} 202"/>
  <text x="116" y="43" fill="#9dc0cc" font-size="14">LOCAL TIME</text>
  <text x="114" y="89" fill="#f3fafc" font-size="42" font-weight="600">{{ now().strftime('%H:%M') }}</text>
</svg>`;

class LiveSvgCard extends HTMLElement {
  static getStubConfig() {
    return { ratio: "3/1", template: EXAMPLE };
  }

  constructor() {
    super();
    const root = this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = [
      ":host{display:block;min-width:0;line-height:normal;letter-spacing:normal;font-weight:400}",
      ":host>svg{display:block;width:100%;height:100%;font-family:sans-serif}",
      "output{display:block;padding:8px;font:inherit}output[hidden],output:not([hidden])+svg{display:none!important}"
    ].join("\n");
    this.message = document.createElement("output");
    this.message.hidden = true;
    root.append(style, this.message);
  }

  setConfig(config) {
    const { template, ratio = "3/1", height } = config;
    if (typeof template !== "string" || !template.trim()) {
      throw new Error("Live SVG Card requires a template.");
    }
    if (typeof ratio !== "string" || !/^[1-9]\d{0,5}\/[1-9]\d{0,5}$/.test(ratio)) {
      throw new Error('Use a positive width/height ratio, e.g. "3/1".');
    }
    if (height !== undefined && (!Number.isInteger(height) || height < 1)) {
      throw new Error("Height must be a positive number of whole pixels.");
    }
    this.style.aspectRatio = height ? "auto" : ratio;
    this.style.height = height ? height + "px" : "auto";
    if (this.template !== template) {
      this.stop();
      this.clear();
      this.template = template;
      // Only literal styles authored in the configuration may reach the shadow tree.
      this.styles = new Set([...template.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1].trim()));
    }
    this.start();
  }

  set hass(hass) {
    if (this.connection !== hass?.connection) {
      this.stop();
      this.clear();
      this.connection = hass?.connection;
    }
    this.start();
  }

  clear() {
    this.svg?.remove();
    this.svg = undefined;
    this.message.hidden = true;
  }

  connectedCallback() { this.start(); }
  disconnectedCallback() { this.stop(); }

  stop() {
    const previous = this.subscription;
    this.subscription = undefined;
    // HA may acknowledge the subscription after the view has already closed.
    previous?.done?.then(unsubscribe => unsubscribe()).catch(() => {});
  }

  start() {
    if (!this.isConnected || !this.connection || !this.template || this.subscription) return;
    const token = {};
    this.subscription = token;
    const onResult = event => {
      if (token !== this.subscription) return;
      if (event?.error) {
        this.failed("Home Assistant could not render this template.");
        return;
      }
      try {
        this.renderDiagram(event?.result);
      } catch {
        this.failed("Invalid or unsupported SVG. Check the card template.");
      }
    };
    const onError = () => {
      if (token === this.subscription) {
        this.failed("Template subscription failed. Reload the card to retry.");
      }
    };
    try {
      token.done = this.connection.subscribeMessage(onResult, {
        type: "render_template", template: this.template, report_errors: true
      });
      token.done.catch(onError);
    } catch {
      onError();
    }
  }

  failed(message) {
    this.message.textContent = message;
    this.message.hidden = false;
  }

  renderDiagram(raw) {
    const next = parseDiagram(raw, this.styles);
    if (!this.svg) {
      this.svg = document.importNode(next, true);
      this.shadowRoot.append(this.svg);
    } else {
      syncNode(this.svg, next);
    }
    this.message.hidden = true;
  }

  getCardSize() { return Math.ceil((this.offsetHeight || 150) / 50); }
  getGridOptions() { return { columns: 12, rows: "auto", min_columns: 3 }; }
}

if (!customElements.get(TYPE)) {
  customElements.define(TYPE, LiveSvgCard);
  window.customCards ??= [];
  window.customCards.push({
    type: TYPE,
    name: "Live SVG Card",
    description: "Draw a live diagram from a Home Assistant Jinja template.",
    preview: true,
    documentationURL: "https://github.com/RyogaK/live-svg-card"
  });
}
