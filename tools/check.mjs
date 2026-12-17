// Validate one local card with the shipped renderer and only synthetic state.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const usage = "node tools/check.mjs --describe | CARD.yaml|- [--frames FILE.json] [--preview NEW.png] [--width PX]";
const fail = (stage, code, hint) => ({ok:false, stage, code, hint});
const local = path => fileURLToPath(new URL(path, import.meta.url));

// Read the same allowlists as the distributed card. No browser or HA session needed.
function vocabulary(source) {
  const words = name => {
    const start = source.indexOf("const " + name + " = new Set(");
    const end = source.indexOf('.split(" ")', start);
    if (start < 0 || end < 0) throw Error("Card vocabulary not found");
    return [...source.slice(start,end).matchAll(/"([A-Za-z0-9 -]+)"/g)]
      .map(match => match[1]).join("").trim().split(/ +/);
  };
  return {tags:words("tags"), attributes:words("attrs")};
}

async function main() {
  const source = readFileSync(local("../dist/live-svg-card.js"), "utf8");
  let args, request;
  try {
    args = parseArgs({allowPositionals:true, options:{
      describe:{type:"boolean"}, width:{type:"string"}, frames:{type:"string"}, preview:{type:"string"}, help:{type:"boolean"}
    }});
    if (args.values.help) return {ok:true, usage};
    if (args.values.describe) {
      const schema = JSON.parse(readFileSync(local("../schema/card.json"),"utf8"));
      return {ok:true,schema,...vocabulary(source)};
    }
    if (args.positionals.length !== 1) return fail("input", "usage", usage);
    if ("width" in args.values && (!/^\d{3,4}$/.test(args.values.width) ||
        +args.values.width < 100 || +args.values.width > 2048)) {
      return fail("input","width","Choose a whole CSS width from 100 to 2048.");
    }
    const [path] = args.positionals;
    request = {yaml:readFileSync(path === "-" ? 0 : path, "utf8")};
    if ("frames" in args.values) request.frames = JSON.parse(readFileSync(args.values.frames,"utf8"));
    if ("preview" in args.values && !args.values.preview.endsWith(".png")) {
      return fail("input", "preview", "Use a new .png path.");
    }
  } catch {
    return fail("input", "read", "Check arguments, paths and the frames JSON. " + usage);
  }
  const child = spawnSync("python3", ["-I", "-B", local("./render.py")], {
    input:JSON.stringify(request), encoding:"utf8", timeout:8000, maxBuffer:32*1024*1024
  });
  if (child.status !== 0) return fail("local", "python", "Check python3 -I -c 'import yaml,jinja2' in your active virtual environment, input types and template size.");
  const data = JSON.parse(child.stdout);
  if (!data.ok) return data;

  const {chromium} = await import("playwright");
  const browser = await chromium.launch({chromiumSandbox:process.platform !== "linux"});
  try {
    const context = await browser.newContext({offline:true, serviceWorkers:"block", reducedMotion:"reduce"});
    await context.route("**/*", route => route.abort());
    const page = await context.newPage();
    await page.setContent("<!doctype html><body style='margin:0'></body>");
    await page.addScriptTag({type:"module",content:source});
    await page.waitForFunction(() => !!customElements.get("live-svg-card"), null, {timeout:3000});
    const result = await page.evaluate(({card,results,tags,attributes,width}) => {
      const el = document.createElement("live-svg-card");
      try { el.setConfig(card); } catch (e) {
        return {ok:false, stage:"config", code:"setting", hint:e.message};
      }
      document.body.append(el);
      const widths = [...new Set([320,768,...(width ? [width] : [])])];
      const warnings = new Set();
      const baseline = new Map();
      for (const [frame, raw] of results.entries()) {
        try { el.renderDiagram(raw); } catch (e) {
          const error = {ok:false, stage:"svg", code:"rejected", frame, hint:e.message};
          if (e.message === "Unsupported tag" || e.message === "Unsupported attribute") {
            const doc = new DOMParser().parseFromString(raw,"image/svg+xml");
            for (const n of doc.querySelectorAll("*")) {
              if (!tags.includes(n.localName)) return {...error, hint:"Unsupported element: " + n.localName};
              const attr = n.getAttributeNames().find(a=>!attributes.includes(a));
              if (attr) return {...error, hint:"Unsupported attribute: " + attr + " on " + n.localName};
            }
          }
          return error;
        }
        const svg = el.svg;
        if (!svg.querySelector("title")?.textContent.trim()) warnings.add("missing_title");
        const ids = [...svg.querySelectorAll("[id]")].map(n=>n.id);
        if (new Set(ids).size !== ids.length) warnings.add("duplicate_id");
        const box = svg.viewBox.baseVal;
        if (!box.width || !box.height) warnings.add("missing_viewbox");
        else if (!card.height) {
          const [w,h] = (card.ratio || "3/1").split("/").map(Number);
          if (Math.abs(w/h - box.width/box.height) > 0.001) warnings.add("ratio_mismatch");
        }
        for (const width of widths) {
          el.style.width = width + "px";
          const bounds = svg.getBoundingClientRect();
          if (baseline.has(width) && baseline.get(width) !== bounds.height) warnings.add("height_changed");
          baseline.set(width,bounds.height);
          for (const text of svg.querySelectorAll("text")) {
            const b = text.getBoundingClientRect();
            if (b.width && (b.left < bounds.left-1 || b.right > bounds.right+1 ||
                b.top < bounds.top-1 || b.bottom > bounds.bottom+1)) warnings.add("text_outside_card");
          }
        }
      }
      el.style.width = (width || 360) + "px";
      el.renderDiagram(results[0]);
      return {ok:true,mode:"offline",frames:results.length,widths,warnings:[...warnings]};
    },{...data, ...vocabulary(source), width:Number(args.values.width || 0)});
    if (result.ok && args.values.preview) {
      const target = page.locator("live-svg-card");
      const box = await target.boundingBox();
      if (!box || box.height > 4096) return fail("preview","size","Use a height up to 4096 px at this width.");
      const png = await target.screenshot({omitBackground:true,timeout:5000});
      try { writeFileSync(args.values.preview,png,{flag:"wx",mode:0o600}); }
      catch { return fail("preview","write","Use a new path in a writable directory."); }
      result.preview = true;
    }
    return result;
  } finally {
    await browser.close();
  }
}

const result = await main().catch(()=>fail("local","runtime","Check the Node.js and Playwright setup in CONTRIBUTING.md."));
console.log(JSON.stringify(result));
process.exitCode = result.ok ? 0 : 1;
