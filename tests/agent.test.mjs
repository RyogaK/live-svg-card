import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const cli = resolve("tools/check.mjs");
const card = contents => `type: custom:live-svg-card
template: |
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100">
    <title>Example</title>
    ${contents}
  </svg>`;

function check(args, input) {
  const out = spawnSync(process.execPath, [cli,...args], {input,encoding:"utf8",timeout:20000});
  assert.equal(out.stderr,"");
  const result = JSON.parse(out.stdout);
  assert.equal(out.status, result.ok ? 0 : 1);
  return result;
}

test("agent introspection agrees with the distribution and schema", () => {
  const d = check(["--describe"]);
  assert.equal(d.schema.properties.type.const,"custom:live-svg-card");
  assert.ok(d.tags.includes("svg") && d.tags.includes("clipPath") && !d.tags.includes("script"));
  assert.ok(d.attributes.includes("viewBox") && d.attributes.includes("stroke-dasharray"));
  assert.ok(d.attributes.includes("clip-path") && !d.attributes.includes("onload"));
});

test("offline check handles example and stdin, invalid YAML, Jinja and SVG", () => {
  const ok = check(["examples/battery.yaml"]);
  assert.deepEqual(ok,{ok:true,mode:"offline",frames:5,widths:[320,768],warnings:[]});
  assert.equal(check(["-"], "invalid: [").stage,"yaml");
  assert.equal(check(["-"], "type: one\ntype: two").code,"duplicate_key");
  assert.equal(check(["-"], card("{{ missing_name }}")).code,"undefined");
  assert.equal(check(["-"], card("{{ 1 / }}")).templateLine,3);
  assert.equal(check(["-"], card('<rect bogus="1"/>')).hint,"Unsupported attribute: bogus on rect");
  assert.equal(check(["-"], card("<animate/>")).hint,"Unsupported element: animate");
  const warning = check(["-"],card('<text x="310" y="15">Overflow</text>'));
  assert.ok(warning.warnings.includes("text_outside_card"));
});

test("multiple sensor frames, first failure and a local-only preview", () => {
  const dir = mkdtempSync(join(tmpdir(), "live-svg-test-"));
  try {
    const frames = join(dir, "frames.json"), png = join(dir,"card.png");
    writeFileSync(frames,JSON.stringify([{"sensor.example_a":0,"sensor.example_b":25},
      {"sensor.example_a":3,"sensor.example_b":0}]));
    const raw = card('{% if states("sensor.example_a") == "3" and states("sensor.example_b") == "0" %}<image/>{% endif %}');
    const bad = check(["-", "--frames",frames],raw);
    assert.equal(bad.stage,"svg");
    assert.equal(bad.frame,1);
    const args = ["-", "--frames",frames,"--preview",png,"--width","375"];
    const ok = check(args,card("<text>Test</text>"));
    assert.equal(ok.frames,2);
    assert.equal(ok.preview,true);
    assert.ok(ok.widths.includes(375));
    const buf = readFileSync(png);
    assert.equal(buf.toString("ascii",1,4),"PNG");
    assert.equal(buf.readUInt32BE(16),375);
    assert.equal(check(["-","--width","-1"],raw).stage,"input");
    assert.equal(check(args,card("<text>Change</text>")).stage,"preview");
    assert.deepEqual(readFileSync(png),buf);
  } finally {
    rmSync(dir,{recursive:true,force:true});
  }
});
