import { test } from "node:test";
import assert from "node:assert/strict";
import { inBrowser } from "./fixture.mjs";

test("solar example: count path and animation replacements over 100 value changes", async () => {
  await inBrowser(async (page, { solar }) => {
    const rows = await page.evaluate(async f => {
      // All three methods receive only the trusted, synthetic example fixture.
      const {root, send} = mount(f);
      const makeRoot = () => {
        const box = document.createElement("div");
        document.body.append(box);
        const shadow = box.attachShadow({ mode: "open" });
        shadow.innerHTML = f.results[0];
        return shadow;
      };
      const replace = makeRoot();
      const manual = makeRoot();
      const paths = [replace, manual, root];
      const stats = paths.map(() => ({pathChanges:0, animationChanges:0}));
      function read(host) {
        const path = host.querySelector("path.running");
        const animation = path.getAnimations()[0];
        if (!animation || animation.playState !== "running") throw Error("Missing movement");
        return {path, animation};
      }
      let prev = paths.map(read);
      for (let i = 0; i < 100; i++) {
        const next = f.results[1 - i % 2];
        replace.innerHTML = next;
        // Update the four changing values by hand as a reference implementation.
        manual.querySelector("title").textContent = replace.querySelector("title").textContent;
        manual.querySelector("#power").setAttribute("width", replace.querySelector("#power").getAttribute("width"));
        manual.querySelector(".running").setAttribute("d", replace.querySelector(".running").getAttribute("d"));
        manual.querySelectorAll("text")[1].firstChild.data = replace.querySelectorAll("text")[1].firstChild.data;
        send(next);
        await new Promise(requestAnimationFrame);
        const current = paths.map(read);
        current.forEach(({path,animation}, j) => {
          if (prev[j].path !== path) stats[j].pathChanges++;
          if (prev[j].animation !== animation) stats[j].animationChanges++;
          const old = paths[j];
          if (path.getAttribute("d") !== current[0].path.getAttribute("d") ||
              old.querySelector("#power").getAttribute("width") !== replace.querySelector("#power").getAttribute("width") ||
              old.querySelectorAll("text")[1].textContent !== replace.querySelectorAll("text")[1].textContent ||
              old.querySelector("title").textContent !== replace.querySelector("title").textContent) {
            throw Error("Readings disagree");
          }
        });
        prev = current;
      }
      return stats;
    },solar);
    console.log("innerHTML / manual bindings / Live SVG Card", rows);
    assert.deepEqual(rows, [
      {pathChanges:100, animationChanges:100},
      {pathChanges:0, animationChanges:0},
      {pathChanges:0, animationChanges:0}
    ]);
  });
});
