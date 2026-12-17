import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

export const source = readFileSync("dist/live-svg-card.js", "utf8");

export async function inBrowser(task) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ deviceScaleFactor: 2 });
    const failures = [];
    page.on("pageerror", e => failures.push(e.message));
    await page.route("**/*", route => {
      failures.push("Unexpected external request");
      return route.abort();
    });
    await page.setContent('<!doctype html><html lang="en"><body></body></html>');
    await page.addScriptTag({ type: "module", content: source });
    await page.waitForFunction(() => !!customElements.get("live-svg-card"), null, { timeout: 3000 });
    const stub = await page.evaluate(() => customElements.get("live-svg-card").getStubConfig());
    const fixtures = JSON.parse(execFileSync("python3", ["-B", "tests/fixtures.py"], {
      input: JSON.stringify(stub), encoding: "utf8"
    }));
    await page.evaluate(() => {
      window.mount = ({config, results}, target = document.body) => {
        const card = document.createElement("live-svg-card");
        const subscriptions = [];
        const connection = {
          subscribeMessage(callback, options) {
            const item = { callback, options, stopped: 0 };
            subscriptions.push(item);
            return Promise.resolve(() => item.stopped++);
          }
        };
        card.setConfig(config);
        card.hass = { connection };
        target.append(card);
        const send = result => subscriptions.at(-1).callback({ result });
        if (results) send(results[0]);
        return { card, subscriptions, connection, send, root: card.shadowRoot };
      };
    });
    await task(page, fixtures);
    if (failures.length) throw new Error(failures.join(", "));
  } finally {
    await browser.close();
  }
}
