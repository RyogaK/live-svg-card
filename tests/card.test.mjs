import { test } from "node:test";
import assert from "node:assert/strict";
import { inBrowser, source } from "./fixture.mjs";

test("picker, stub, sizing and duplicate registration", async () => {
  await inBrowser(async (page, { stub }) => {
    await page.addScriptTag({ type: "module", content: source + "\n// second import" });
    const result = await page.evaluate(f => {
      const {card, root, subscriptions} = mount(f);
      const clock = root.querySelector("svg").textContent.includes("09:14");
      const invalid = [{ template: "" }, { ratio: "1/0" }, { ratio: "auto" }, { height: -5 }, { height: 1.5 }];
      const rejected = invalid.every(overrides => {
        try { card.setConfig({...f.config, ...overrides}); return false; } catch { return true; }
      });
      card.setConfig({...f.config, height: 120});
      return [window.customCards.map(c => c.type), clock, rejected, card.offsetHeight,
        subscriptions.length, subscriptions[0].options.type, subscriptions[0].options.report_errors];
    }, stub);
    assert.deepEqual(result, [["live-svg-card"], true, true, 120, 1, "render_template", true]);
  });
});

test("real examples retain zero, mark missing data and clamp only the bar", async () => {
  await inBrowser(async (page, fixtures) => {
    const values = await page.evaluate(({battery, solar}) => {
      const scan = (fixture, selector) => {
        const {root, send} = mount(fixture);
        return fixture.results.map(svg => {
          send(svg);
          return [root.querySelector("title").textContent, Number(root.querySelector(selector).getAttribute("width"))];
        });
      };
      return [scan(battery, "#cell"), scan(solar, "#power")];
    }, fixtures);
    assert.deepEqual(values[0].slice(0, 4), [["Battery level: 74%",21.46], ["Battery level: 15%",4.35],
      ["Battery level: 0%",0], ["Battery level: 100%",29]]);
    assert.deepEqual(values[1].slice(0, 4), [["Solar output: 3250 W",198.9], ["Solar output: 1000 W",61.2],
      ["Solar output: 0 W",0], ["Solar output: 6300 W",306]]);
    for (const series of values) assert.ok(series.slice(4).every(([label, w]) => label.endsWith("unavailable") && w === 0));
  });
});

test("changed text and attributes retain the SVG, animation, neighbors and layout", async () => {
  await inBrowser(async (page, fixtures) => {
    const checks = await page.evaluate(async ({solar, battery}) => {
      let count = 0;
      for (const fixture of [solar, battery]) {
        const parent = document.createElement("div");
        document.body.append(parent);
        const {root, send, card} = mount(fixture,parent);
        const svg = root.querySelector("svg");
        const nodes = [svg,...svg.querySelectorAll("*")];
        const text = svg.querySelector("title").firstChild;
        const motion = svg.querySelector(".running");
        const animation = motion?.getAnimations()[0];
        if (motion && !animation) throw Error("Animation was not started");
        for (const width of [316,377,516,1080]) {
          parent.style.width = width + "px";
          const rect = card.getBoundingClientRect();
          if (Math.abs(rect.width - width) > 1 || Math.abs(rect.height - width * 172 / 360) > 1) throw Error("Aspect ratio");
          for (let i = 0; i < 20; i++) {
            const frame = fixture.results[1 - i % 2];
            send(frame);
            if (nodes.some(n => !n.isConnected) || !text.isConnected || !root.querySelector("output").hidden ||
                rect.height !== card.getBoundingClientRect().height || motion?.getAnimations()[0] !== animation) {
              throw Error("Unstable update");
            }
            const monitor = new MutationObserver(() => {});
            monitor.observe(svg, {attributes:true, characterData:true, childList:true, subtree:true});
            send(frame);
            if (monitor.takeRecords().length) throw Error("Identical frame wrote to DOM");
            monitor.disconnect();
            count++;
          }
        }
        parent.remove();
      }
      return count;
    }, fixtures);
    assert.equal(checks, 160);
  });
});

test("nested viewports clip content without losing the inner SVG", async () => {
  await inBrowser(async (page, {battery}) => {
    assert.ok(await page.evaluate(f => {
      const {root, send} = mount(f);
      const frame = n => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40">' +
        '<svg width="100%" height="100%" viewBox="0 -5 120 40"><text>' + n + '</text></svg></svg>';
      send(frame(10));
      const inner = root.querySelector("svg > svg");
      send(frame(20));
      return inner && inner.isConnected && inner.textContent === "20";
    },battery));
  });
});

test("reorder by id, add and remove conditional siblings and obsolete attributes", async () => {
  await inBrowser(async (page, {battery}) => {
    assert.ok(await page.evaluate(f => {
      const {root, send} = mount(f);
      const svg = root.querySelector("svg");
      const a = svg.querySelector("#value");
      send('<svg xmlns="http://www.w3.org/2000/svg"><text id="next">New</text><text id="value">B</text></svg>');
      const b = svg.firstChild;
      send('<svg xmlns="http://www.w3.org/2000/svg"><text id="value">C</text><text id="next">New</text></svg>');
      return svg.childNodes.length === 2 && svg.firstChild === a && svg.lastChild === b &&
        a.textContent === "C" && !a.hasAttribute("fill") && !svg.hasAttribute("viewBox");
    },battery));
  });
});

test("reject unsupported SVG and hide stale output until the next valid result", async () => {
  await inBrowser(async (page, {solar}) => {
    const ok = await page.evaluate(f => {
      const {card, root, send, subscriptions} = mount(f);
      const svg = root.querySelector("svg"), message = root.querySelector("output");
      const hidden = () => !message.hidden && getComputedStyle(svg).display === "none";
      subscriptions[0].callback({error:"do not print private errors"});
      if (!hidden() || message.textContent.includes("private")) return false;
      const bad = ['<script>throw Error()</script>', '<image href="https://example.invalid/"/>',
        '<foreignObject/>', '<text onclick="void 0"/>', '<rect fill="url(https://example.invalid/)"/>',
        '<text style="background: red"/>', '<style>text{fill:red}</style>', '<g xmlns="urn:other"/>',
        '<g><g></g>', '<animate/>', '<!-- bad -->', '<g/>'.repeat(3001), 'a'.repeat(150001)];
      for (const child of bad) {
        send(f.results[1]);
        if (!message.hidden || getComputedStyle(svg).display === "none") return false;
        send('<svg xmlns="http://www.w3.org/2000/svg">' + child + '</svg>');
        if (!hidden() || !svg.isConnected || !svg.querySelector("#power")) return false;
      }
      for (const css of ['@import "x"', 'text{fill:url(bad)}', ':host{display:none}', 'text{background:image-set("x" 1x)}']) {
        const raw = '<svg xmlns="http://www.w3.org/2000/svg"><style>' + css + '</style></svg>';
        card.setConfig({template:raw});
        send(raw);
        if (message.hidden || root.querySelector("svg")) return false;
      }
      return true;
    }, solar);
    assert.equal(ok, true);
  });
});

test("late acknowledgements and old connections never take over a new view", async () => {
  await inBrowser(async (page, {solar, battery}) => {
    const counts = await page.evaluate(async ({solar, battery}) => {
      const {card, subscriptions, connection, root} = mount(battery);
      card.hass = {connection};
      card.setConfig(solar.config);
      subscriptions[0].callback({result:battery.results[0]});
      if (root.querySelector("svg")) throw Error("Old template remained visible");
      let release, stopped = 0;
      card.hass = {connection:{subscribeMessage:() => new Promise(r => {release = r;})}};
      card.remove();
      release(() => stopped++);
      card.hass = {connection};
      document.body.append(card);
      subscriptions[1].callback({result:battery.results[1]});
      subscriptions[2].callback({result:solar.results[0]});
      const valid = !!root.querySelector("#power");
      card.remove();
      await new Promise(resolve => setTimeout(resolve, 0));
      return [valid, stopped, ...subscriptions.map(i=>i.stopped)];
    }, {solar, battery});
    assert.deepEqual(counts, [true, 1, 1, 1, 1]);
  });
});
