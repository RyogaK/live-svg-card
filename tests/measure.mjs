// Local diagnostic only. Timings vary by machine, browser and diagram.
import { inBrowser } from "./fixture.mjs";

await inBrowser(async (page, {solar}) => {
  console.log("Browser", page.context().browser().version());
  const results = await page.evaluate(async f => {
    const frames = f.results.slice(0,2);
    const {root,send} = mount(f);
    const host = () => {
      const node = document.body.appendChild(document.createElement("div"));
      const shadow = node.attachShadow({mode:"open"});
      shadow.innerHTML = frames[0];
      return shadow;
    };
    const whole = host(), bound = host();
    // Precompute the four bindings for the direct-update reference.
    const selectors = ["title", "#power", ".running", 'text[y="96"]'];
    const read = tree => selectors.map(s => tree.querySelector(s));
    const refs = read(bound);
    const bindings = frames.map(frame => {
      const [label,bar,path,value] = read(new DOMParser().parseFromString(frame,"image/svg+xml"));
      return [label.textContent,bar.getAttribute("width"),path.getAttribute("d"),value.firstChild.data];
    });
    for (const tree of [root, whole, bound]) {
      tree.host.style.width = "360px";
      tree.host.style.height = "172px";
    }
    const tasks = [
      ["replace", whole, i => { whole.innerHTML = frames[i]; }],
      ["bindings", bound, i => {
        const [title,width,d,text] = bindings[i];
        refs[0].firstChild.data = title;
        refs[1].setAttribute("width",width);
        refs[2].setAttribute("d",d);
        refs[3].firstChild.data = text;
      }],
      ["card", root, i => send(frames[i])]
    ];
    const samples = {replace:[],bindings:[],card:[]};
    const batch = 20;
    for (let r=0; r<45; r++) {
      await new Promise(requestAnimationFrame);
      for (const [name,tree,update] of tasks) {
        const t = performance.now();
        for (let j=0; j<batch; j++) {
          update(1 - j%2);
          tree.querySelector("#power").getBoundingClientRect();
        }
        const elapsed = (performance.now() - t) / batch;
        if (r >= 5) samples[name].push(elapsed);
      }
      tasks.push(tasks.shift());
    }
    return Object.entries(samples).map(([method, times]) => {
      times.sort((a,b) => a-b);
      return {method, updates:times.length*batch,
        median_ms:+((times[19]+times[20])/2).toFixed(3), p95_ms:+times[37].toFixed(3)};
    });
  },solar);
  console.table(results);
});
