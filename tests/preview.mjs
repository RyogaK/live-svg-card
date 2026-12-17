import { mkdirSync } from "node:fs";
import { inBrowser } from "./fixture.mjs";

mkdirSync("docs", {recursive:true});
await inBrowser(async (page, fixtures) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.evaluate(({battery, solar}) => {
    const group = document.createElement("main");
    group.style.cssText = "display:grid;grid-template-columns:360px 360px;gap:12px;width:max-content";
    document.body.append(group);
    mount(battery, group);
    mount(solar, group);
  }, fixtures);
  await page.locator("main").screenshot({ path: "docs/preview.png", omitBackground: true });
});
