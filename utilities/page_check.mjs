// index.html as a browser has it.
//
// Without a browser: every <script src> is there, none is a module and no
// js/ file imports or exports (the page must work from file://), and no
// top-level name is declared in two scripts -- they share one global scope,
// so the later would win, with no warning.
//
// In headless Chrome (utilities/browser.mjs), served over HTTP:
//   - the page loads with no console error or exception and shows its start;
//   - with a release from reference/ opened through ?src=, the galaxy comes
//     up, every picture file is read, zooming in on Sol a wheel step at a
//     time opens it and puts you in it and zooming out brings you back to
//     the galaxy, and going to Sol and landing on Earth draws the landing
//     picture, pinching in on the landing page rises back to Sol, and
//     scrolling in on Earth lands on it again, and back and forward walk
//     Earth, a mission over Sol's panel and a zoom out to the galaxy --
//     on a desktop window and a phone's;
//   - the subway map, switched to in Sol, leaves you in Sol with every place
//     moved, and in the galaxy draws links with bends; switched back, the
//     true positions and the address without it; to 22.5 degrees and back,
//     the address showing it; the map with room for names routes every link
//     and gives Sol its name's room; #system=130&subway opens Sol on the
//     subway map, and #galaxy&subway=heading the map with headings
//     kept, its switch on; #galaxy&subway=22.5,mixed,heading
//     22.5 degrees only where needed on it, its switches on, with Moash
//     Llima drawn as a bar that a tap on its end picks; &subway=heading,dots
//     draws it as a point, and the switch back on as a bar again;
//   - the system names, zooming in on Sol a step at a time: none on the
//     screen goes or changes side once shown, and no two shown meet; Sol's
//     stellars named when gone to; #galaxy&subway=names,heading, room for names keeping headings,
//     with every name put where the lines left room;
//   - with Stellars as you zoom in off, zooming in on Sol leaves it a dot
//     and you in the galaxy, going to Sol opens it, and zooming out closes
//     it again; hiding the details gives the map the panel's room, and
//     showing them gives it back;
//   - a nebula chosen in the panel from a view zoomed in elsewhere is
//     reached without the view swinging away; the links colored by jumps
//     from Sol reach most systems and the key shows it, and the key goes when
//     the coloring does; every nebula moves with the subway map;
//   - a route chosen in the panel from Sol to the system furthest from it
//     is that many jumps, every step a shown link, and in the address;
//     within 2 jumps of Sol lights only the places that near; the systems
//     in one color, or by radar interference with those without it gray
//     and a key; systems with a shipyard lit, and only they; the map saved
//     as a picture is a PNG; the hypergates and wormholes drawn, from Sol its
//     wormhole's way to every other random one and from Kania none, Kania's
//     panel naming its hypergate's three systems, and none with the switch off;
//     with the gates on, the route from Sol is no longer than before, each step a
//     link or a gate's way; b147, followed from Sol's visibility, named after the
//     mission that sets it, the map shown with it set and then without;
//     the storylines listed, Take Polaris Home opened from b147's panel as
//     Rebel I's step 22 and its last, and Rebel I's missions and places,
//     and its chart, a box for each mission, a box opening its mission;
//     Federation Resupply's test as the game reads it, its bare 467 passed over;
//     the Light Blaster's panel from its address, with its picture, its
//     outfitters folded and ringed, the list of outfits from it, and a
//     weapon's panel from the Aurora Cruiser's in the Ships view;
//     the Library: the ships' table sorted by a column, a description
//     named through the program, pictures drawn, a compressed sound read;
//     the search box finding an outfit, a bit and a rank by name and
//     opening each one's panel, and finding "hector" in the program's
//     string lists and opening the Library's Text on it;
//     its picture's and description's bases, read from the program, each
//     opening the Code view at its instruction, ringed and noted;
//   - on the phone, nothing is wider than the screen;
//   - a save file (Robert's, from archive.org's collection) opened with
//     1.0.10: the map as in it, its system ringed and named, the galaxy's
//     panel its pilot, ship, date and credits, and the system's panel its
//     rows, gone as at a new game;
//   - the ships, opened at #ship=154 (the Aurora Cruiser): the list has a
//     row and a drawn picture for every ship class, the ship turns and is
//     drawn, turning the engines on adds light, its three pictures are
//     drawn, the Map switch goes to the map and Back returns to the ship,
//     and a shipyard in its list goes to that stellar on the map, where
//     the system's ships fly about thirty steps a second and Pause stops
//     them -- on both screens, and on the phone the list gives way to the
//     ship and back;
//   - Escape Velocity's and EV Override's installers: their map, Sol and a
//     stellar's landing page, ships, program and Library (at the end).
// SHOTS=<dir> saves a screenshot of each view.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, pageScripts, haveRelease, RELEASES } from './load.mjs';
import { findChrome, serve, loadPage, pageErrors } from './browser.mjs';

let fails = 0;
const fail = m => { console.log('FAIL ' + m); fails++; };

// ---- without a browser ---------------------------------------------------
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
if (/<script\b[^>]*type\s*=\s*["']?module/i.test(html)) fail('index.html has a module script');
const scripts = pageScripts();
const seen = new Map();
for (const src of scripts) {
  const file = path.join(ROOT, src);
  if (!fs.existsSync(file)) { fail(`${src} is not there`); continue; }
  const text = fs.readFileSync(file, 'utf8');
  if (/^\s*(import|export)\s/m.test(text)) fail(`${src} imports or exports: it must be a classic script`);
  for (const m of text.matchAll(/^(?:async\s+)?(?:function\s*\*?\s*([A-Za-z_$][\w$]*)|(?:const|let|var|class)\s+([A-Za-z_$][\w$]*))/gm)) {
    const name = m[1] || m[2];
    if (seen.has(name) && seen.get(name) !== src) fail(`${name} is declared in both ${seen.get(name)} and ${src}`);
    seen.set(name, src);
  }
}
console.log(`${scripts.length} scripts, ${seen.size} top-level names, none declared twice`);

// ---- in a browser --------------------------------------------------------
const chrome = findChrome();
if (!chrome) { console.log('SKIP browser: no Chrome or Chromium ($CHROME, the PATH, /Applications)'); process.exit(fails ? 1 : 0); }
const shots = process.env.SHOTS;
if (shots) fs.mkdirSync(shots, { recursive: true });
const srv = await serve();
const describe = l => (l.where ? l.where + ' ' : '') + l.text.split('\n')[0].slice(0, 200);
try {
  const bare = await loadPage(srv.base + 'index.html', "document.readyState === 'complete'", 20000, { chrome,
    then: async p => p.evaluate(`(async () => {
      const shown = !document.getElementById('start').hidden && document.getElementById('app').hidden;
      // Credits: opened by its button, the game's crew in it and on the screen, shut by Escape
      const m = document.getElementById('creditsMenu');
      document.getElementById('creditsBtn').click();
      const r = m.getBoundingClientRect(), open = !m.hidden && /ATMOS/.test(m.textContent) && r.right <= innerWidth + 1 && r.top >= document.getElementById('bar').getBoundingClientRect().bottom;
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      return { shown, credits: open && m.hidden };
    })()`) });
  for (const e of pageErrors(bare.console)) fail('index.html: ' + describe(e));
  if (!bare.more || !bare.more.shown) fail('index.html does not show its start with nothing open');
  else console.log('index.html loads with nothing open, no errors');
  if (bare.more && !bare.more.credits) fail('Credits: not opened by its button with the game\'s crew, under the bar, or not shut by Escape');

  const v = ['1.0.10', '1.1.1'].find(haveRelease);
  if (!v) console.log('SKIP the map: no release in reference/');
  else {
    let src;
    if (RELEASES[v].sit) src = '?src=' + encodeURIComponent('reference/' + RELEASES[v].sit);
    else {
      const dir = 'reference/' + RELEASES[v].dir;
      src = '?' + fs.readdirSync(path.join(ROOT, dir)).filter(n => /^Nova (Data|Graphics|Titles)/.test(n)).map(n => 'src=' + encodeURIComponent(dir + '/' + n)).join('&');
    }
    const devices = [
      { name: 'desktop', width: 1280, height: 800, scale: 1 },
      { name: 'phone', width: 412, height: 915, scale: 2.6, mobile: true },
    ];
    for (const dev of devices) {
      const r = await loadPage(srv.base + 'index.html' + src, 'typeof U !== "undefined" && U && !PUMPING && PENDING.length === 0 && GAME.files.length > 6', 240000, { chrome, device: dev,
        then: async p => {
          const out = {};
          const shot = async n => { if (shots) await p.shot(path.join(shots, `${dev.name}-${n}.png`)); };
          out.galaxy = await p.evaluate("({ shown: SHOWN.size, links: LINKS.length, panel: document.getElementById('panel').textContent.slice(0, 40) })");
          await shot('galaxy');
          // One picture: Sol brought to the middle and zoomed in on, a step
          // at a time, with nothing tapped, and then zoomed out again.
          out.zoom = await p.evaluate(`(async () => {
            const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            const sol = U.byId.get(130), goal = systemView(sol).s;
            CAM.x = sol.x; CAM.y = sol.y; redraw(); await frame();
            let steps = 0, half = null;
            for (; steps < 120 && CAM.s < goal; steps++) {
              zoomAt(CW / 2, CH / 2, 1.15); await frame();
              const d = DRAWN.find(v => v.sys.id === 130);
              if (half === null && d && d.t > 0 && d.t < 1) half = { mode: VIEW.mode, t: d.t };
            }
            const d = DRAWN.find(v => v.sys.id === 130);
            const inside = { steps, mode: VIEW.mode, sys: VIEW.sys, open: d ? d.t : null, hash: location.hash, half };
            for (let i = 0; i < 120 && CAM.s > GALAXY_HOME.s; i++) { zoomAt(CW / 2, CH / 2, 1 / 1.15); await frame(); }
            return { inside, after: { mode: VIEW.mode, sys: VIEW.sys, hash: location.hash } };
          })()`);
          await p.evaluate("show('system', { sys: 130 })");
          out.system = await p.evaluate("({ mode: VIEW.mode, panel: document.querySelector('#panel h2').textContent, crumbs: document.getElementById('crumbs').textContent })");
          await shot('system');
          await p.evaluate("show('planet', { sys: 130, stellar: 128 })");
          await new Promise(r => setTimeout(r, 300));
          out.planet = await p.evaluate(`(() => {
            const c = document.querySelector('#landPict canvas');
            if (!c) return { pict: null, text: document.getElementById('landPict').textContent };
            const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
            let lit = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) lit++;
            return { pict: c.width + 'x' + c.height, lit: lit / (c.width * c.height), hash: location.hash,
                     desc: document.querySelector('#planet .desc').textContent.slice(0, 30) };
          })()`);
          await shot('planet');
          out.wide = await p.evaluate('document.documentElement.scrollWidth - window.innerWidth');
          // Out of the landing page by pinching in on it: two fingers on the
          // phone, a trackpad's ctrl-wheel on the desktop.
          out.pinch = await p.evaluate(`(async () => {
            const el = document.getElementById('planet'), frame = () => new Promise(r => requestAnimationFrame(r));
            if (${!!dev.mobile}) {
              const at = (id, x, y) => new Touch({ identifier: id, target: el, clientX: x, clientY: y });
              const fire = (type, list) => el.dispatchEvent(new TouchEvent(type, { touches: list, targetTouches: list, changedTouches: list, bubbles: true, cancelable: true }));
              const cx = innerWidth / 2, cy = 300;
              fire('touchstart', [at(1, cx - 150, cy), at(2, cx + 150, cy)]);
              for (let k = 1; k <= 6; k++) { fire('touchmove', [at(1, cx - 150 + k * 20, cy), at(2, cx + 150 - k * 20, cy)]); await frame(); }
              el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [at(1, cx - 30, cy)], bubbles: true }));
            } else {
              for (let k = 0; k < 4; k++) { el.dispatchEvent(new WheelEvent('wheel', { deltaY: 30, ctrlKey: true, bubbles: true, cancelable: true })); await frame(); }
            }
            for (let i = 0; i < 100 && (MOVING || VIEW.mode === 'planet'); i++) await new Promise(r => setTimeout(r, 50));
            return { mode: VIEW.mode, sys: VIEW.sys, sel: VIEW.sel, hash: location.hash, page: document.getElementById('planet').classList.contains('on') };
          })()`);
          // Scrolling in on Earth lands on it, and then the view goes back to the system.
          out.zoomLand = await p.evaluate(`(async () => {
            const cv = document.getElementById('map'), frame = () => new Promise(r => requestAnimationFrame(r));
            const idle = async () => { for (let i = 0; i < 200 && MOVING; i++) await new Promise(r => setTimeout(r, 50)); };
            let steps = 0;
            for (; steps < 80 && VIEW.mode === 'system' && !MOVING; steps++) {
              const d = DRAWN.find(d => d.sys.id === 130), b = d && stellarBoxes(d).find(b => b.sp.id === 128);
              if (!b) break;
              const r = cv.getBoundingClientRect();
              cv.dispatchEvent(new WheelEvent('wheel', { deltaY: -60, clientX: r.left + b.x, clientY: r.top + b.y, bubbles: true, cancelable: true }));
              await frame();
            }
            await idle();
            const got = { mode: VIEW.mode, stellar: VIEW.stellar, steps };
            await show('system', { sys: 130 }, true); await idle();
            return got;
          })()`);
          // Back and forward: Earth's landing page and back to Sol; a
          // mission over Sol's panel and back, the camera left where it was;
          // Sol zoomed out of to the galaxy and back.
          out.history = await p.evaluate(`(async () => {
            const idle = async () => { for (let i = 0; i < 200 && MOVING; i++) await new Promise(r => setTimeout(r, 50)); };
            const step = async dir => { const popped = new Promise(r => addEventListener('popstate', r, { once: true })); history[dir](); await popped; await new Promise(r => setTimeout(r, 30)); await idle(); };
            const at = () => ({ mode: VIEW.mode, sys: VIEW.sys, stellar: VIEW.stellar, sel: VIEW.sel && VIEW.sel.kind, hash: location.hash });
            const out = {};
            await show('planet', { sys: 130, stellar: 128 }, true); await idle();
            await step('back'); out.back = at();
            await step('forward'); out.forward = at();
            await step('back');
            const a = document.createElement('a'); a.dataset.mission = '128'; document.getElementById('panel').appendChild(a); a.click();
            out.mission = at();
            const cam = JSON.stringify(CAM);
            await step('back'); out.missionBack = { ...at(), still: JSON.stringify(CAM) === cam };
            await step('forward'); out.missionForward = at();
            const cv = document.getElementById('map');
            for (let k = 0; k < 120 && VIEW.mode !== 'galaxy'; k++) { cv.dispatchEvent(new WheelEvent('wheel', { deltaY: 80, clientX: cv.getBoundingClientRect().left + cv.clientWidth / 2, clientY: cv.getBoundingClientRect().top + cv.clientHeight / 2, bubbles: true, cancelable: true })); await new Promise(r => requestAnimationFrame(r)); }
            out.zoomedOut = at();
            await new Promise(r => setTimeout(r, 1200));
            await step('back'); out.zoomBack = at();
            await show('system', { sys: 130 }, true); await idle();
            return out;
          })()`);
          // The subway map, switched to inside Sol and back from the galaxy,
          // and requested by the address.
          out.subway = await p.evaluate(`(async () => {
            const idle = async () => { for (let i = 0; i < 200 && MOVING; i++) await new Promise(r => setTimeout(r, 50)); };
            // at first the subway map is off and every switch under it on, and hidden
            const under = ['optArrange', 'optFine', 'optMixed', 'optRoom', 'optHeading', 'optBars', 'optSide', 'optPlainNames', 'optMetroSys', 'optFlatLinks', 'optPlainNeb'];
            const first = { on: $('optSubway').checked, unticked: under.filter(id => !$(id).checked), shown: under.filter(id => !$(id).closest('label').hidden) };
            const look = () => [PLAIN_NAMES, SYS_STYLE, NEB_STYLE, FLAT_LINKS].join();
            const t0 = performance.now();
            await subwayGet('45');
            const ms = Math.round(performance.now() - t0);
            await setLayout('45'); await idle();
            const sol = PLACE_OF.get(130);
            const inSol = { mode: VIEW.mode, sys: VIEW.sys, mix: LAYOUT.mix, hash: location.hash, moved: Math.hypot(sol.x - sol.tx, sol.y - sol.ty) > 1, look: look(),
                            shown: under.filter(id => !$(id).closest('label').hidden).length };
            await show('galaxy', {}); await idle();
            let bent = 0;
            for (const l of LINKS) { const pa = PLACE_OF.get(l.from.id), pb = PLACE_OF.get(l.to.id); if (!pa || !pb) continue; const q = linkPoints(l, pa, pb), dir = i => Math.atan2(q[i + 1].y - q[i].y, q[i + 1].x - q[i].x); for (let i = 1; i + 1 < q.length; i++) if (Math.abs(dir(i) - dir(i - 1)) > 1e-6) { bent++; break; } }
            const galaxy = { mode: VIEW.mode, hash: location.hash, stats: LAYOUT.sub.layout.stats, drawn: LINKS.length, bent };
            await setLayout('fine'); await idle();
            const fine = { kind: LAYOUT.kind, mix: LAYOUT.mix, hash: location.hash, sel: [$('optSubway').checked, $('optFine').checked, $('optRoom').checked].join(), stats: LAYOUT.sub.layout.stats };
            const t1 = performance.now();
            await subwayGet('names');
            const namesMs = Math.round(performance.now() - t1);
            await setLayout('names'); await idle();
            Object.assign(CAM, { x: PLACE_OF.get(130).x, y: PLACE_OF.get(130).y, s: 12 / (0.72 * LAYOUT.sub.layout.step) }); draw();
            const solN = PLACE_OF.get(130), nm = LAYOUT.sub.name(solN.tx, solN.ty);
            const names = { kind: LAYOUT.kind, hash: location.hash, stats: LAYOUT.sub.layout.stats, ms: namesMs, room: namesInRoom(), sol: nm && { side: nm.side, w: +nm.w.toFixed(2) } };
            return { first, ms, inSol, galaxy, fine, names };
          })()`);
          // in two, since each evaluation is given 60 s, and the four maps together took 40 on the phone
          Object.assign(out.subway, await p.evaluate(`(async () => {
            const idle = async () => { for (let i = 0; i < 200 && MOVING; i++) await new Promise(r => setTimeout(r, 50)); };
            // the page answers while the slowest map is worked out in the background
            const t2 = performance.now(), job = subwayGet('names-fine'), noteShown = !$('busy').hidden;
            const late = await new Promise(r => { const t = performance.now(); setTimeout(() => r(performance.now() - t - 50), 50); });
            await job;
            const noteGone = $('busy').hidden, status = $('status').textContent;
            const bgMs = Math.round(performance.now() - t2);
            await setLayout('names-fine'); await idle();
            const both = { kind: LAYOUT.kind, hash: location.hash, stats: LAYOUT.sub.layout.stats, room: namesInRoom(), sel: [$('optSubway').checked, $('optFine').checked, $('optRoom').checked].join(), late: Math.round(late), bgMs, noteShown, noteGone, status };
            await setLayout('45'); await idle();
            return { both };
          })()`));
          await shot('subway');
          out.subwayOff = await p.evaluate(`(async () => {
            await setLayout(null); for (let i = 0; i < 200 && MOVING; i++) await new Promise(r => setTimeout(r, 50));
            const off = { mix: LAYOUT.mix, hash: location.hash, sel: [$('optSubway').checked, $('optFine').closest('label').hidden].join(), look: [PLAIN_NAMES, SYS_STYLE, NEB_STYLE, FLAT_LINKS].join() };
            // the look alone, on the true positions
            history.replaceState(null, '', '#galaxy&look=names'); applyHash(); await new Promise(r => setTimeout(r, 50)); writeHash(true);
            const lookOnly = { kind: LAYOUT.want, hash: location.hash, sel: [$('optSubway').checked, $('optArrange').checked].join(), look: [PLAIN_NAMES, SYS_STYLE, NEB_STYLE, FLAT_LINKS].join() };
            history.replaceState(null, '', '#system=130&subway'); applyHash(); await subwayGet('45'); await new Promise(r => setTimeout(r, 50));
            for (let i = 0; i < 200 && MOVING; i++) await new Promise(r => setTimeout(r, 50));
            const byHash = { mix: LAYOUT.mix, mode: VIEW.mode, sys: VIEW.sys, sel: [$('optSubway').checked, $('optFine').checked, $('optRoom').checked].join(), look: [PLAIN_NAMES, SYS_STYLE, NEB_STYLE, FLAT_LINKS].join() };
            history.replaceState(null, '', '#galaxy&subway=heading'); applyHash(); await subwayGet('heading'); await new Promise(r => setTimeout(r, 50));
            for (let i = 0; i < 200 && MOVING; i++) await new Promise(r => setTimeout(r, 50));
            const heading = { kind: LAYOUT.kind, mix: LAYOUT.mix, hash: location.hash, stats: LAYOUT.sub.layout.stats, sel: [$('optSubway').checked, $('optFine').checked, $('optRoom').checked, $('optHeading').checked].join() };
            history.replaceState(null, '', '#galaxy&subway=22.5,mixed,heading'); applyHash(); await subwayGet('fine-mixed-heading'); await new Promise(r => setTimeout(r, 50));
            for (let i = 0; i < 200 && MOVING; i++) await new Promise(r => setTimeout(r, 50));
            redraw();
            const ml = U.systems.find(s => s.name === 'Moash Llima'), bar = ml && barEnds(PLACE_OF.get(ml.id)), got = bar && systemAt(bar.x0, bar.y0);
            const mixed = { kind: LAYOUT.kind, mix: LAYOUT.mix, hash: location.hash, stats: LAYOUT.sub.layout.stats, sel: [$('optFine').checked, $('optMixed').checked, $('optMixed').closest('label').hidden, $('optHeading').checked].join(), bar: !!bar, picked: !!got && got.id === ml.id };
            // busy stations as points, from the address, and the switch turned back on
            history.replaceState(null, '', '#galaxy&subway=heading,dots'); applyHash(); await subwayGet('heading-dots'); await new Promise(r => setTimeout(r, 50));
            for (let i = 0; i < 200 && MOVING; i++) await new Promise(r => setTimeout(r, 50));
            const dots = { kind: LAYOUT.kind, hash: location.hash, stats: LAYOUT.sub.layout.stats, sel: [$('optBars').checked, $('optBars').closest('label').hidden].join(), bar: !!barEnds(PLACE_OF.get(ml.id)) };
            $('optBars').checked = true; $('optBars').onchange(); await subwayGet('heading');
            for (let i = 0; i < 200 && (MOVING || LAYOUT.kind !== 'heading'); i++) await new Promise(r => setTimeout(r, 50));
            Object.assign(dots, { back: LAYOUT.kind, backHash: location.hash, backBar: !!barEnds(PLACE_OF.get(ml.id)) });
            return { off, lookOnly, byHash, heading, mixed, dots };
          })()`);
          // A route, a reach, government colors off and the map saved as a picture.
          out.features = await p.evaluate(`(async () => {
            const gatesFirst = GATE_LINES;
            history.replaceState(null, '', '#galaxy&system=130'); applyHash(); await new Promise(r => setTimeout(r, 100));
            for (let i = 0; i < 200 && MOVING; i++) await new Promise(r => setTimeout(r, 50));
            const far = [...jumpMap()].sort((a, b) => b[1] - a[1])[0];
            $('optGates').checked = false; $('optGates').onchange();
            document.querySelector('[data-route-from="130"]').click();
            VIEW.sel = { kind: 'system', id: far[0] }; renderPanel();
            document.querySelector('[data-route-to="' + far[0] + '"]').click();
            const path = routePath(), linked = new Set();
            for (const l of LINKS) { if (!l.oneWay || l.forward) linked.add(l.from.id + '-' + l.to.id); if (!l.oneWay || !l.forward) linked.add(l.to.id + '-' + l.from.id); }
            const route = { jumps: path && path.length - 1, want: far[1], steps: !!path && path.every((id, i) => !i || linked.has(path[i - 1] + '-' + id)),
                            hash: location.hash, panel: !!document.querySelector('#panel .route') && /steps/.test(document.querySelector('#panel .route').textContent) };
            // with the gates, from Kania, which has one, to the system they bring nearest: shorter,
            // every step a link or a gate's way, and the gate step named
            const hops = to => { ROUTE = { from: 128, to }; const p = routePath(); return p ? p.length - 1 : Infinity; };
            let best = null;
            for (const id of SHOWN) {
              if (id === 128) continue;
              $('optGates').checked = false; $('optGates').onchange(); const a = hops(id);
              $('optGates').checked = true; $('optGates').onchange(); const b = hops(id);
              if (a < Infinity && (!best || a - b > best.saved)) best = { to: id, saved: a - b, jumps: a };
            }
            setRoute(128, best.to);
            const gpath = routePath(), ways = new Set(GATES.ways.map(w => w.from.id + '-' + w.to.id));
            Object.assign(route, { gateFrom: 'Kania', gateTo: U.byId.get(best.to).name, gateJumps: best.jumps, gated: gpath && gpath.length - 1, gatedSteps: !!gpath && gpath.every((id, i) => !i || linked.has(gpath[i - 1] + '-' + id) || ways.has(gpath[i - 1] + '-' + id)),
                                   byGate: !!gpath && gpath.some((id, i) => i && !linked.has(gpath[i - 1] + '-' + id)), named: / by HG-/.test(document.querySelector('#panel .route').textContent) });
            VIEW.sel = { kind: 'system', id: 130 }; $('optReach').value = '2'; $('optReach').oninput();
            const near = new Set([...jumpMap()].filter(([, j]) => j <= 2).map(([id]) => PLACE_OF.get(id)));
            const reach = { lit: PLACES.filter(p => !placeBeyond(p)).length, near: near.size, all: PLACES.length };
            $('optReach').value = ''; $('optReach').oninput();
            const pick = v => { $('dotSel').value = v; $('dotSel').onchange(); };
            const shownSys = U.systems.filter(s => SHOWN.has(s.id)), gs = shownSys.find(s => govtFill(s.govt) !== PLAIN_DOT);
            const on = dotFill(gs); pick('one');
            const govt = { on: on === govtFill(gs.govt), off: dotFill(gs) === PLAIN_DOT };
            pick('interference');
            const quiet = shownSys.find(s => !s.rec.Interference), loud = shownSys.find(s => s.rec.Interference > 0);
            const figure = { none: dotFill(quiet) === NONE_DOT, some: !!loud && dotFill(loud) !== NONE_DOT, key: !$('legend').hidden && /interference/i.test($('legend').textContent) };
            pick('govt');
            // systems with a shipyard lit, and only they
            $('lit-shipyard').checked = true; $('lit-shipyard').onchange();
            const yards = new Set(shownSys.filter(s => novaSystemServices(U, s).shipyard).map(s => PLACE_OF.get(s.id)));
            const light = { lit: PLACES.filter(p => !placeFaint(p)).length, yards: yards.size, all: PLACES.length, key: /lit/.test($('legend').textContent) };
            $('lit-shipyard').checked = false; $('lit-shipyard').onchange();
            let saved = null; const was = dlBlob; dlBlob = (b, n) => { saved = { size: b.size, type: b.type, name: n }; };
            $('saveImg').click(); for (let i = 0; i < 60 && !saved; i++) await new Promise(r => setTimeout(r, 50)); dlBlob = was;
            setRoute(null, null);
            // Hypergates and wormholes, off at first: from Sol, its wormhole's way to every other random one; Kania's hypergate's three; the switch off
            $('optGates').checked = true; $('optGates').onchange();
            VIEW.sel = { kind: 'system', id: 130 }; renderPanel(); draw();
            const gates = { links: GATES_DRAWN.links, random: GATES_DRAWN.random, want: new Set(GATES.random.map(r => PLACE_OF.get(r.sys.id))).size - 1,
                            sol: /random one of the \\d+ other wormholes/.test($('panel').textContent) };
            VIEW.sel = { kind: 'system', id: 128 }; renderPanel(); draw();
            const named = [...document.querySelectorAll('#panel table.gates a[data-sys]')].map(a => a.textContent);
            Object.assign(gates, { kania: ['Tichel', 'Dani', 'Koria'].every(n => named.includes(n)), kaniaRandom: GATES_DRAWN.random });
            $('optGates').checked = false; $('optGates').onchange(); draw(); Object.assign(gates, { off: GATES_DRAWN.links + GATES_DRAWN.random, first: gatesFirst });
            // A bit: b147 from Sol's visibility, what sets it, and the map with it set and without
            VIEW.sel = { kind: 'system', id: 130 }; writeHash(true); renderPanel();
            const link = document.querySelector('#panel [data-bit="147"]');
            const bits = { link: !!link };
            if (link) {
              link.click();
              const txt = $('panel').textContent, was = SHOWN.size;
              Object.assign(bits, { title: document.querySelector('#panel h2').textContent, setter: /Take Polaris Home/.test(txt), needs: /Sol/.test(txt) });
              document.querySelector('#panel [data-bit-map="147"]').click();
              Object.assign(bits, { mode: SHOW_MODE, typed: $('bitsIn').value, changed: SHOWN.size !== was || !SHOWN.has(130), still: VIEW.sel && VIEW.sel.kind === 'bit' });
              document.querySelector('#panel [data-bit-map="147"]').click();
              // Back over the panel is the browser's back, the bit having a separate entry
              const popped = new Promise(r => addEventListener('popstate', r, { once: true }));
              document.querySelector('#panel [data-bit-back]').click();
              await Promise.race([popped, new Promise(r => setTimeout(r, 2000))]);
              Object.assign(bits, { off: $('bitsIn').value === '', back: VIEW.sel && VIEW.sel.kind === 'system' });
              $('showSel').value = 'new'; applyShowMode();
            }
            return { route, reach, govt, figure, light, saved, gates, bits, cleared: !/route/.test(location.hash) };
          })()`);
          await shot('features');
          // Earth's defenses deployed into Sol's ships: its first wave out, the panel counting them
          out.defend = await p.evaluate(`(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            history.replaceState(null, '', '#system=130'); applyHash(); await wait(100);
            for (let i = 0; i < 100 && (MOVING || !FLIGHT.world); i++) await wait(50);
            VIEW.sel = { kind: 'stellar', id: 128 }; renderPanel();
            const b = document.querySelector('#panel [data-flight="defend:128"]');
            if (!b) return { button: false, world: !!FLIGHT.world };
            b.click(); await wait(50);
            const t = document.getElementById('panel').textContent, m = / (\\d+) out and (\\d+) left/.exec(t);
            const homes = FLIGHT.world.ships.filter(s => s && s.home === 128);
            VIEW.sel = null; renderPanel();
            return { button: true, out: m && +m[1], left: m && +m[2], homes: homes.length, govts: [...new Set(homes.map(s => s.govt))], ai: [...new Set(homes.map(s => s.ai))] };
          })()`);
          // A mission and its storyline: from b147's panel to Take Polaris Home, its storyline, the places ringed.
          out.story = await p.evaluate(`(async () => {
            history.replaceState(null, '', '#galaxy'); applyHash(); await new Promise(r => setTimeout(r, 100));
            for (let i = 0; i < 200 && (MOVING || VIEW.mode !== 'galaxy'); i++) await new Promise(r => setTimeout(r, 50));
            VIEW.sel = null; renderPanel();
            const list = document.querySelectorAll('#panel [data-story]').length;
            VIEW.sel = { kind: 'bit', id: 147, back: null }; renderPanel();
            const ml = document.querySelector('#panel [data-mission="354"]');
            const o = { list, fromBit: !!ml };
            if (ml) {
              ml.click();
              const t = $('panel').textContent;
              Object.assign(o, { mission: document.querySelector('#panel h2').textContent, step: /Rebel I, step 22/.test(t), last: /its last/.test(t), offer: /The offer/.test(t), follows: !!document.querySelector('#panel [data-mission="353"]') });
              document.querySelector('#panel [data-story]').click();
              Object.assign(o, { story: document.querySelector('#panel h2').textContent, rows: document.querySelectorAll('#panel table.kv tr').length, ringed: (storyPlaces() || new Set()).size });
              const boxes = document.querySelectorAll('#panel .storyChart a[data-mission]');
              o.chart = boxes.length;
              if (boxes[0]) { boxes[0].dispatchEvent(new MouseEvent('click', { bubbles: true })); o.chartTo = VIEW.sel && VIEW.sel.kind === 'mission' ? VIEW.sel.id : null; o.chartFirst = +boxes[0].dataset.mission; VIEW.sel = VIEW.sel.back; renderPanel(); }
              draw();
              // dead ends: none in Rebel I; mïsn 266's escape pod leaves b511 on, closing the main storylines' openings
              const filled = async () => { for (let i = 0; i < 600 && !(document.querySelector('#panel [data-dead]') || {}).dataset?.filled; i++) await new Promise(r => setTimeout(r, 25)); };
              await filled();
              o.deadRebel = (document.querySelector('#panel [data-dead="story"]') || {}).textContent || '';
              VIEW.sel = { kind: 'mission', id: 266, back: null }; renderPanel();
              await filled();
              const d = document.querySelector('#panel [data-dead="mission"]');
              o.dead266 = d ? d.textContent : ''; o.dead266Links = d ? d.querySelectorAll('[data-mission]').length : 0;
              VIEW.sel = { kind: 'mission', id: 600, back: null }; renderPanel();
              await filled();
              o.dead600 = (document.querySelector('#panel [data-dead="mission"]') || {}).textContent || '';
            }
            // the whole game: every storyline a box, what shuts what drawn on request, a box opening its storyline and Back to the whole
            VIEW.sel = null; renderPanel();
            const whole = document.querySelector('#panel button[data-story="*"]');
            if (whole) {
              whole.click();
              const ov = { title: document.querySelector('#panel h2').textContent, stories: missionData().stories.size, hash: location.hash, joins: document.querySelectorAll('#panel details.ovStory').length };
              document.querySelector('#panel [data-ov="map"]').click();
              ov.boxes = document.querySelectorAll('#storyMap a[data-sm-story]').length;
              const sel = document.querySelector('#storyMap [data-sm-pick]'), pol = [...sel.options].find(x => x.textContent === 'Polaris');
              sel.value = pol.value; sel.dispatchEvent(new Event('change', { bubbles: true }));
              ov.shut = document.querySelectorAll('#storyMap path.shut').length;
              const box = document.querySelector('#storyMap a[data-sm-story]');
              box.dispatchEvent(new MouseEvent('click', { bubbles: true }));
              ov.opened = $('storyMap').hidden && document.querySelector('#panel h2').textContent === missionData().stories.get(box.dataset.smStory).name;
              document.querySelector('#panel [data-bit-back]').click();
              for (let i = 0; i < 20 && document.querySelector('#panel h2').textContent !== 'The whole game'; i++) await new Promise(r => setTimeout(r, 50));
              ov.back = document.querySelector('#panel h2').textContent;
              OVERVIEW.pick = null;
              o.overview = ov;
            }
            // Federation Resupply's test has a bare 467, which the game passes over
            VIEW.sel = { kind: 'mission', id: 428, back: null }; renderPanel();
            o.reads = (document.querySelector('#panel .warn[title]') || {}).textContent || null;
            return o;
          })()`);
          await shot('story');
          // Earth's panel drawn again (as ships coming and going did) stays at its place with its box open;
          // the moving ships draw only the system's panel; a field's few words until Notes in full.
          out.keep = await p.evaluate(`(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms)), el = $('panel');
            history.replaceState(null, '', '#system=130'); applyHash(); await wait(100);
            for (let i = 0; i < 100 && MOVING; i++) await wait(50);
            VIEW.sel = { kind: 'stellar', id: 128 }; renderPanel();
            const box = el.querySelector('details.fieldsBox');
            if (!box) return { box: false };
            box.open = true; el.scrollTop = el.scrollHeight;
            const top = el.scrollTop;
            renderPanel();
            const flying = FLIGHT.sys; FLIGHT.sys = 130;
            const o = { top, after: el.scrollTop, open: el.querySelector('details.fieldsBox').open, listed: flightListed() };
            VIEW.sel = null; renderPanel(); o.fresh = el.scrollTop; o.systemListed = flightListed();
            FLIGHT.sys = flying;
            VIEW.sel = { kind: 'stellar', id: 128 }; renderPanel();
            el.querySelector('details.fieldsBox').open = true; fieldsFill(el);   // its rows are drawn when it is opened
            const shown = c => { const n = el.querySelector('table.fields ' + c); return n ? getComputedStyle(n).display !== 'none' : null; };
            o.short = [shown('.fieldShort'), shown('.fieldFull')];
            const tick = el.querySelector('[data-notes-full]');
            tick.checked = true; tick.dispatchEvent(new Event('change', { bubbles: true }));
            o.full = [shown('.fieldShort'), shown('.fieldFull'), localStorage.getItem('stargrimoire-notes-full')];
            tick.checked = false; tick.dispatchEvent(new Event('change', { bubbles: true }));
            o.back = [shown('.fieldShort'), shown('.fieldFull')];
            return o;
          })()`);
          // A record's panel from the address: the Light Blaster, its picture, its outfitters ringed;
          // the list of every outfit from it; a weapon from the Ships view's panel.
          out.rec = await p.evaluate(`(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            history.replaceState(null, '', '#galaxy&rec=outf.128'); applyHash(); await wait(100);
            for (let i = 0; i < 100 && MOVING; i++) await wait(50);
            for (let i = 0; i < 40 && !document.querySelector('#panel figure.recPict canvas'); i++) await wait(100);
            const t = $('panel').innerText;
            const o = { h2: document.querySelector('#panel h2').textContent, pict: !!document.querySelector('#panel figure.recPict canvas'),
              sold: /Sold at \\d+/.test(t), outfitters: document.querySelectorAll('#panel details.inline [data-stellar]').length, ringed: (storyPlaces() || new Set()).size,
              weapon: !!document.querySelector('#panel [data-rec="weap.128"]') };
            document.querySelector('#panel button[data-rec="outf"]').click();
            o.list = document.querySelectorAll('#panel [data-rec^="outf."]').length;
            o.listHash = decodeURIComponent(location.hash);
            shipsShow(154);
            await wait(300);
            const w = document.querySelector('#shipView [data-rec^="weap."]');
            o.fromShip = w ? w.dataset.rec : null;
            if (w) { w.click(); await wait(300); o.shipTo = { on: SHIPS.on, sel: VIEW.sel && VIEW.sel.kind + ':' + VIEW.sel.id, h2: document.querySelector('#panel h2').textContent }; }
            // the search box: an outfit by name opens its panel, a bit by its number its panel
            const find = async (q, what) => { const s = $('search'); s.value = q; s.dispatchEvent(new Event('input')); await wait(50);
              const d = [...document.querySelectorAll('#found div')].find(x => x.querySelector('small') && x.querySelector('small').textContent.startsWith(what));
              if (!d) return null; d.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await wait(200); return document.querySelector('#panel h2').textContent; };
            o.found = { outfit: await find('light blaster t', 'outfit'), bit: await find('b147', 'turned on when'), rank: await find('commander', 'rank') };
            // text in a string list the program holds (the nag ship's messages): the Library's Text filtered on it
            o.text = await (async () => {
              const tab0 = LIB.tab, s = $('search'); s.value = 'hector'; s.dispatchEvent(new Event('input')); await wait(300);
              const d = [...document.querySelectorAll('#found div')].find(x => x.querySelector('small') && x.querySelector('small').textContent.startsWith("the program's STR#"));
              if (!d) return { none: [...document.querySelectorAll('#found small')].map(x => x.textContent) };
              d.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await wait(400);
              const t = $('library').innerText, r = { on: LIB.on, tab: LIB.tab, q: LIB.q, program: t.includes("The program's string lists"), hector: t.includes('Captain Hector') };
              // the Library keeps its tab, and the Library's test below starts from the tables
              LIB.q = ''; LIB.tab = tab0; libLeave(true); return r;
            })();
            history.replaceState(null, '', '#galaxy'); applyHash(); await wait(100);
            // a figure read from the program: the outfit's picture and description bases, each a link to its instruction
            // (the field notes' routines link too, through js/nova-routines.js, and are not figures)
            history.replaceState(null, '', '#galaxy&rec=outf.128'); applyHash(); await wait(200);
            const nums = [...document.querySelectorAll('#panel a.codeNum')].filter(a => !a.closest('table.fields'));
            o.nums = nums.map(a => a.textContent);
            if (nums[0]) {
              nums[0].click(); await wait(300);
              const tr = document.querySelector('#codeView tr.at');
              o.code = { on: CODE.on, hash: location.hash, ringed: tr ? tr.innerText : null, read: tr ? !!tr.querySelector('.codeRead') : false, named: [...document.querySelectorAll('#codeRows a')].some(a => /^Opens "Outfit"/.test(a.textContent)) };
              codeLeave(true);
            }
            history.replaceState(null, '', '#galaxy'); applyHash(); await wait(100);
            return o;
          })()`);
          await shot('record');
          // the Library: the ships' table sorted, a description named by the program, pictures drawn, a compressed sound decoded
          out.lib = await p.evaluate(`(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            document.querySelector('#views [data-view=library]').click(); await wait(200);
            const th = () => document.querySelector('#library th[data-lib-sort=Holds]');
            th().click(); th().click(); await wait(50);
            const o = { hash: location.hash, rows: document.querySelectorAll('#library tbody tr').length, top: +document.querySelector('#library tbody tr td:nth-child(5)').textContent, most: Math.max(...novaAll(GAME, 'shïp').map(r => r.Holds)) };
            libShow('text'); LIB.q = 'Fusion Pulse'; renderLibrary(); await wait(100);
            const role = [...document.querySelectorAll('#library details.libItem p.note')].find(p => p.querySelector('a.codeNum'));
            o.role = role ? role.textContent : null;
            LIB.q = ''; libShow('pict'); for (let i = 0; i < 40 && !document.querySelector('#library figure canvas'); i++) await wait(100);
            o.pict = document.querySelectorAll('#library figure canvas').length;
            libShow('snd'); for (let i = 0; i < 120 && !GAME.list('snd ').length; i++) await wait(250);
            const cmp = GAME.list('snd ').find(e => { try { return !novaSndSamples(GAME.get('snd ', e.id).bytes).plain; } catch (err) { return false; } });
            o.snd = cmp ? novaSndToWav(GAME.get('snd ', cmp.id).bytes).frames : null;
            libLeave();
            return o;
          })()`);
          await p.evaluate(`(() => { VIEW.sel = null; renderPanel(); redraw(); })()`);
          // A nebula in the panel, from a view zoomed in elsewhere: the view
          // goes there without swinging away (it once flew thousands of units
          // off, the path reading the moving camera for its start).
          out.nebula = await p.evaluate(`(async () => {
            await setLayoutNow(null);
            if (VIEW.mode !== 'galaxy') await show('galaxy', {}, true);
            VIEW.sel = null; renderPanel();
            const n = U.nebulae.reduce((a, b) => (Math.hypot(b.x, b.y) > Math.hypot(a.x, a.y) ? b : a));
            Object.assign(CAM, { x: 120, y: 80, s: 3 }); draw();
            const log = [], d0 = draw; draw = function () { log.push({ ...CAM }); d0(); };
            const c0 = { ...CAM };
            document.querySelector('#panel [data-nebula="' + n.id + '"]').click();
            await new Promise(r => setTimeout(r, 80)); for (let i = 0; i < 200 && MOVING; i++) await new Promise(r => setTimeout(r, 50));
            draw = d0;
            const c1 = { ...CAM }, vx = c1.x - c0.x, vy = c1.y - c0.y, L2 = vx * vx + vy * vy || 1e-9, view = Math.max(CW / c0.s, CW / c1.s);
            let worst = 0;
            for (const f of log) { const t = Math.max(0, Math.min(1, ((f.x - c0.x) * vx + (f.y - c0.y) * vy) / L2)); worst = Math.max(worst, Math.hypot(f.x - c0.x - t * vx, f.y - c0.y - t * vy) / view); }
            return { id: n.id, frames: log.length, worst, sel: VIEW.sel };
          })()`);
          // The links colored by government and by jumps from Sol, the names
          // hidden, and the nebulae moved with the subway map.
          out.options = await p.evaluate(`(async () => {
            const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            $('linkSel').value = 'govt'; $('linkSel').onchange(); await frame();
            $('linkSel').value = 'jumps'; $('linkSel').onchange(); VIEW.sel = { kind: 'system', id: 130 }; renderPanel(); await frame();
            const jumps = { max: JUMPS.max, reached: JUMPS.map ? JUMPS.map.size : 0, shown: SHOWN.size, legend: $('legend').textContent, hidden: $('legend').hidden };
            $('optNames').checked = false; $('optNames').onchange(); await frame();
            $('optNames').checked = true; $('optNames').onchange();
            $('optNebulae').checked = false; $('optNebulae').onchange(); await frame();
            const nebulaHidden = nebulaAt(...toScreen(U.nebulae[0].x + U.nebulae[0].w / 2, U.nebulae[0].y + U.nebulae[0].h / 2)) === null;
            $('optNebulae').checked = true; $('optNebulae').onchange();
            $('linkSel').value = 'plain'; $('linkSel').onchange();
            const legendAfter = $('legend').hidden;
            await setLayoutNow('45');
            const moved = U.nebulae.filter(n => { const r = nebRect(n); return Math.abs(r.x - n.x) + Math.abs(r.y - n.y) + Math.abs(r.w - n.w) > 1; }).length;
            await setLayoutNow(null);
            return { jumps, legendAfter, moved, nebulae: U.nebulae.length, nebulaHidden };
          })()`);
          // The names: the system names all at one zoom, the stellars' at another, and the map with
          // room for names and headings kept.
          out.names = await p.evaluate(`(async () => {
            const idle = async () => { for (let i = 0; i < 200 && MOVING; i++) await new Promise(r => setTimeout(r, 50)); };
            await setLayoutNow(null);
            if (VIEW.mode !== 'galaxy') { await show('galaxy', {}, true); await idle(); }
            VIEW.sel = null; VIEW.hover = null; renderPanel();
            const t0 = performance.now(); NAME_PLAN = null; namePlan(); const planMs = Math.round(performance.now() - t0);
            const sol = PLACE_OF.get(130), vanished = [], moved = [], met = [], counts = [];
            let prev = new Map();
            // short of any disc opening, where a name is pushed out with its disc
            for (let s = GALAXY_HOME.s; s < 4; s *= 1.2) {
              Object.assign(CAM, { x: sol.x, y: sol.y, s }); draw();
              const now = new Map(LABELS_DRAWN.boxes.filter(b => !b.special).map(b => [b.id, b])), onScreen = new Set(DRAWN.map(d => d.sys.id));
              for (const [id, b] of prev) if (onScreen.has(id)) { const c = now.get(id); if (!c) vanished.push(id + ' at ' + s.toFixed(2)); else if (c.side !== b.side) moved.push(id + ' at ' + s.toFixed(2)); }
              const bs = [...now.values()];
              for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i], b = bs[j]; if (a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5) met.push(a.id + ' and ' + b.id + ' at ' + s.toFixed(2)); }
              counts.push(now.size); prev = now;
            }
            await show('system', { sys: 130 }, true); await idle(); draw();
            const inSol = { named: LABELS_DRAWN.stellars };
            await show('galaxy', {}, true); await idle();
            return { planMs, counts, vanished: vanished.slice(0, 5), moved: moved.slice(0, 5), met: met.slice(0, 5), inSol };
          })()`);
          out.namesHeading = await p.evaluate(`(async () => {
            history.replaceState(null, '', '#galaxy&subway=names,heading'); applyHash(); await subwayGet('names-heading'); await new Promise(r => setTimeout(r, 50));
            for (let i = 0; i < 200 && MOVING; i++) await new Promise(r => setTimeout(r, 50));
            const sol = PLACE_OF.get(130), nm = LAYOUT.sub.name(sol.tx, sol.ty);
            const out = { kind: LAYOUT.kind, hash: location.hash, stats: LAYOUT.sub.layout.stats, room: namesInRoom(), sol: nm && { align: nm.align, size: nm.size },
                          sel: [$('optSubway').checked, $('optFine').checked, $('optRoom').checked, $('optHeading').checked].join() };
            await setLayoutNow(null);
            return out;
          })()`);
          // Sol's wormhole (spöb 465, AnimDelay 2), 10,000 units out, in its pocket on Sol's disc in
          // Sol's first view, turning through its frames, and still once the stellars are off the screen.
          out.anim = await p.evaluate(`(async () => {
            const idle = async () => { for (let i = 0; i < 200 && MOVING; i++) await new Promise(r => setTimeout(r, 50)); };
            await show('system', { sys: 130 }); await idle();
            const sol = U.byId.get(130), [x, y] = stellarWorld(sol, U.stellars.get(465)), q = PLACE_OF.get(130);
            const pocket = +(Math.hypot(x - q.x, y - q.y) / q.rho).toFixed(2);
            const seen = new Set(), t0 = performance.now();
            while (performance.now() - t0 < 1500) { await new Promise(r => setTimeout(r, 30)); const a = STELLAR_ANIM.get(465); if (a) seen.add(a.cur); }
            const onScreen = ANIM_SEEN.has(465) && VIEW.sys === 130;
            await show('galaxy', {}, true); await idle();
            await new Promise(r => setTimeout(r, 200));
            const before = (STELLAR_ANIM.get(465) || {}).cur;
            await new Promise(r => setTimeout(r, 300));
            return { frames: seen.size, onScreen, pocket, off: { seen: ANIM_SEEN.size, ticking: ANIM_TICK !== null, still: (STELLAR_ANIM.get(465) || {}).cur === before } };
          })()`);
          // Going in on Sol's wormhole: through it, out of a random wormhole elsewhere, you are in
          // that wormhole's system, with it chosen; and from the address, Sol's shown, not gone through.
          out.trip = await p.evaluate(`(async () => {
            const idle = async () => { for (let i = 0; i < 200 && MOVING; i++) await new Promise(r => setTimeout(r, 50)); };
            await show('system', { sys: 130 }); await idle();
            await show('planet', { sys: 130, stellar: 465 }); await idle();
            const sp = VIEW.sel && U.stellars.get(VIEW.sel.id);
            const went = { mode: VIEW.mode, sys: VIEW.sys, kind: sp && novaGateKind(sp), own: sp && (novaStellarSystem(U, sp.id, SHOWN) || {}).id, page: $('planet').classList.contains('on'), hash: location.hash, fade: $('fade').style.opacity };
            history.replaceState(null, '', '#stellar=465&system=130'); applyHash(); await new Promise(r => setTimeout(r, 100)); await idle();
            const hash = { mode: VIEW.mode, sys: VIEW.sys, sel: VIEW.sel, page: $('planet').classList.contains('on') };
            // HG-Kania: it opens and offers, under the program's heading, Tichel, Dani or Koria; Dani, and
            // out of HG-Dani, which opens; HG-Vega is offline, with its message
            await show('planet', { sys: 128, stellar: 1404 }); await idle();
            await new Promise(r => setTimeout(r, 1200));
            const ask = { pick: GATE_PICK && GATE_PICK.choices.map(c => c.sys.id), head: ($('panel').querySelector('h3') || {}).textContent,
                          buttons: [...$('panel').querySelectorAll('[data-gate-to]')].map(b => b.textContent), open: (STELLAR_ANIM.get(1404) || {}).cur > 0 };
            const dani = [...$('panel').querySelectorAll('[data-gate-to]')].find(b => b.textContent === 'Dani');
            if (dani) dani.click();
            await new Promise(r => setTimeout(r, 100)); await idle(); await new Promise(r => setTimeout(r, 600));
            const gone = { sys: VIEW.sys, sel: VIEW.sel, pick: GATE_PICK, open: (STELLAR_ANIM.get(1413) || {}).cur > 0, fade: $('fade').style.opacity };
            await show('planet', { sys: 137, stellar: 131 }); await idle();
            const vega = { sys: VIEW.sys, note: $('mapNote').hidden ? null : $('mapNote').textContent, pick: GATE_PICK };
            await show('galaxy', {}, true); await idle();
            return { went, hash, ask, gone, vega };
          })()`);
          // Stellars as you zoom in, off: Sol stays a dot however near, opens when gone to, and
          // closes again when zoomed out of; and the details hidden and shown.
          // Map options kept for the next visit: one changed by hand is stored, and what is stored is used
          out.kept = await p.evaluate(`(() => {
            const c = $('optGates'), was = c.checked, dots = $('dotSel').value;
            c.checked = !was; c.dispatchEvent(new Event('change', { bubbles: true }));
            const saved = JSON.parse(localStorage.getItem(OPTS_STORE) || 'null');
            localStorage.setItem(OPTS_STORE, JSON.stringify({ checks: { optNames: false, optGates: true, optStellars: false }, values: { linkSel: 'govt', dotSel: 'none such' } }));
            optsRestore();
            const got = { saved: !!saved && saved.checks.optGates === !was, names: NAMES, gates: GATE_LINES, stellars: STELLARS, links: LINKS_BY, dots: DOTS_BY === dots, shipsHidden: $('optShips').closest('label').hidden };
            localStorage.removeItem(OPTS_STORE);
            $('optNames').checked = true; $('optNames').onchange();
            $('optGates').checked = was; $('optGates').onchange();
            $('optStellars').checked = true; $('optStellars').onchange();
            $('linkSel').value = 'plain'; $('linkSel').onchange();
            return got;
          })()`);
          out.stellars = await p.evaluate(`(async () => {
            const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            const idle = async () => { for (let i = 0; i < 200 && MOVING; i++) await new Promise(r => setTimeout(r, 50)); };
            if (VIEW.mode !== 'galaxy') { await show('galaxy', {}, true); await idle(); }
            $('optStellars').checked = false; $('optStellars').onchange();
            const sol = U.byId.get(130), goal = systemView(sol).s;
            Object.assign(CAM, { x: PLACE_OF.get(130).x, y: PLACE_OF.get(130).y, s: GALAXY_HOME.s }); redraw(); await frame();
            let most = 0;
            for (let i = 0; i < 120 && CAM.s < goal; i++) { zoomAt(CW / 2, CH / 2, 1.15); await frame(); const d = DRAWN.find(v => v.sys.id === 130); most = Math.max(most, d ? d.t : 0); }
            const near = { most, mode: VIEW.mode, ships: [FLIGHT.on, $('optShips').closest('label').hidden].join() };
            await show('system', { sys: 130 }); await idle(); await frame();
            const d = DRAWN.find(v => v.sys.id === 130), went = { mode: VIEW.mode, sys: VIEW.sys, open: d ? d.t : null };
            for (let i = 0; i < 120 && CAM.s > GALAXY_HOME.s; i++) { zoomAt(CW / 2, CH / 2, 1 / 1.15); await frame(); }
            for (let i = 0; i < 60 && CAM.s < goal; i++) { zoomAt(CW / 2, CH / 2, 1.15); await frame(); }
            const d2 = DRAWN.find(v => v.sys.id === 130), after = { mode: VIEW.mode, open: d2 ? d2.t : null, kept: OPEN_SYS };
            $('optStellars').checked = true; $('optStellars').onchange();
            await show('galaxy', {}, true); await idle();
            const w0 = CW, h0 = CH;
            $('panelBtn').click(); await frame(); await frame();
            const bare = { w: CW, h: CH, panel: getComputedStyle($('panel')).display, pressed: $('panelBtn').getAttribute('aria-pressed') };
            $('panelBtn').click(); await frame(); await frame();
            return { near, went, after, w0, h0, bare, back: { w: CW, h: CH, panel: getComputedStyle($('panel')).display } };
          })()`);
          return out;
        } });
      for (const e of pageErrors(r.console)) fail(`${dev.name}: ${describe(e)}`);
      if (!r.met) { fail(`${dev.name}: ${v} did not finish opening in the page`); continue; }
      const o = r.more;
      if (!o.galaxy.shown || !o.galaxy.links) fail(`${dev.name}: the galaxy shows nothing`);
      const z = o.zoom;
      if (!z.inside.half || z.inside.half.mode !== 'galaxy' || z.inside.mode !== 'system' || z.inside.sys !== 130 || z.inside.open !== 1 || z.inside.hash !== '#system=130')
        fail(`${dev.name}: zooming in on Sol: ${JSON.stringify(z.inside)}`);
      if (z.after.mode !== 'galaxy' || z.after.sys !== null) fail(`${dev.name}: zooming out of Sol: ${JSON.stringify(z.after)}`);
      if (o.system.mode !== 'system' || !/Sol/.test(o.system.panel)) fail(`${dev.name}: going to Sol: ${JSON.stringify(o.system)}`);
      if (!o.planet.pict || o.planet.lit < 0.2) fail(`${dev.name}: landing on Earth: ${JSON.stringify(o.planet)}`);
      if (o.wide > 0) fail(`${dev.name}: the page is ${o.wide} px wider than the screen`);
      if (o.pinch.mode !== 'system' || o.pinch.sys !== 130 || o.pinch.page || o.pinch.hash !== '#system=130&stellar=128&at=1')
        fail(`${dev.name}: pinching in on Earth's landing page: ${JSON.stringify(o.pinch)}`);
      const hi = o.history;
      if (hi.back.mode !== 'system' || hi.back.sys !== 130 || hi.forward.mode !== 'planet' || hi.forward.stellar !== 128)
        fail(`${dev.name}: back from Earth and forward again: ${JSON.stringify([hi.back, hi.forward])}`);
      if (!/&mission=128$/.test(hi.mission.hash) || hi.mission.sel !== 'mission' || hi.missionBack.sel === 'mission' || !hi.missionBack.still || /mission/.test(hi.missionBack.hash) || hi.missionForward.sel !== 'mission')
        fail(`${dev.name}: back and forward over a mission: ${JSON.stringify([hi.mission, hi.missionBack, hi.missionForward])}`);
      if (hi.zoomedOut.mode !== 'galaxy' || hi.zoomBack.mode !== 'system' || hi.zoomBack.sys !== 130)
        fail(`${dev.name}: back after zooming out of Sol: ${JSON.stringify([hi.zoomedOut, hi.zoomBack])}`);
      if (o.zoomLand.mode !== 'planet' || o.zoomLand.stellar !== 128) fail(`${dev.name}: scrolling in on Earth: ${JSON.stringify(o.zoomLand)}`);
      const sw = o.subway, so = o.subwayOff;
      if (sw.first.on || sw.first.unticked.length || sw.first.shown.length) fail(`${dev.name}: the subway map's switches at first: ${JSON.stringify(sw.first)}`);
      if (sw.inSol.look !== 'true,metro,shapes,true' || so.off.look !== 'false,dots,pictures,false') fail(`${dev.name}: the subway map's look, on and off: ${JSON.stringify([sw.inSol.look, so.off.look])}`);
      // the '45' kind: 22.5 degrees off and so only where awkward hidden, headings off and so bars and sides hidden
      if (sw.inSol.shown !== 8) fail(`${dev.name}: the switches shown under the 45-degree subway map: ${sw.inSol.shown}`);
      if (!/&look=names,stations,links,nebulae&subway$/.test(decodeURIComponent(sw.inSol.hash))) fail(`${dev.name}: the subway map's look in the address: ${sw.inSol.hash}`);
      if (so.lookOnly.sel !== 'true,false' || so.lookOnly.look !== 'true,dots,pictures,false' || so.lookOnly.kind !== null || !/&look=names$/.test(so.lookOnly.hash))
        fail(`${dev.name}: the look alone from the address: ${JSON.stringify(so.lookOnly)}`);
      if (so.byHash.look !== 'false,dots,pictures,false') fail(`${dev.name}: an address with a subway map and no look: ${so.byHash.look}`);
      if (sw.inSol.mode !== 'system' || sw.inSol.sys !== 130 || sw.inSol.mix !== 1 || !sw.inSol.moved || !/&subway$/.test(sw.inSol.hash))
        fail(`${dev.name}: the subway map, switched to in Sol: ${JSON.stringify(sw.inSol)}`);
      if (sw.galaxy.mode !== 'galaxy' || sw.galaxy.stats.failed || !sw.galaxy.bent || !/^#galaxy.*&subway$/.test(sw.galaxy.hash))
        fail(`${dev.name}: the subway map's galaxy: ${JSON.stringify(sw.galaxy)}`);
      if (sw.fine.kind !== 'fine' || sw.fine.mix !== 1 || !/&subway=22\.5$/.test(sw.fine.hash) || sw.fine.sel !== 'true,true,false' || sw.fine.stats.failed || sw.fine.stats.loose)
        fail(`${dev.name}: the 22.5-degree map: ${JSON.stringify(sw.fine)}`);
      const nm = sw.names;
      if (nm.kind !== 'names' || !/&subway=names$/.test(nm.hash) || nm.stats.failed || !nm.room || !nm.sol || !nm.sol.side)
        fail(`${dev.name}: the map with room for names: ${JSON.stringify(nm)}`);
      const bo = sw.both;
      if (bo.kind !== 'names-fine' || !/&subway=names,22\.5$/.test(decodeURIComponent(bo.hash)) || bo.stats.failed || bo.stats.loose || !bo.room || bo.sel !== 'true,true,true')
        fail(`${dev.name}: 22.5 degrees with room for names: ${JSON.stringify(bo)}`);
      if (bo.late > 500) fail(`${dev.name}: the page stood still ${bo.late} ms while a map was worked out`);
      if (!bo.noteShown || !bo.noteGone || !/files open/.test(bo.status)) fail(`${dev.name}: the note while a map is worked out, and the status after: ${JSON.stringify(bo)}`);
      if (so.off.mix !== 0 || /subway/.test(so.off.hash) || so.off.sel !== 'false,true') fail(`${dev.name}: back to true positions: ${JSON.stringify(so.off)}`);
      if (so.byHash.mix !== 1 || so.byHash.mode !== 'system' || so.byHash.sys !== 130 || so.byHash.sel !== 'true,false,false') fail(`${dev.name}: the subway map from the address: ${JSON.stringify(so.byHash)}`);
      const hd = so.heading;
      if (hd.kind !== 'heading' || hd.mix !== 1 || !/&subway=heading$/.test(hd.hash) || hd.sel !== 'true,false,false,true' || hd.stats.failed || !(hd.stats.astray < 12))
        fail(`${dev.name}: the map with headings kept, from the address: ${JSON.stringify(hd)}`);
      const mx = so.mixed;
      if (mx.kind !== 'fine-mixed-heading' || mx.mix !== 1 || !/&subway=22\.5,mixed,heading$/.test(decodeURIComponent(mx.hash)) || mx.sel !== 'true,true,false,true' || mx.stats.failed || mx.stats.loose || !(mx.stats.bars >= 1) || !mx.bar || !mx.picked)
        fail(`${dev.name}: 22.5 degrees only where needed, keeping headings, from the address: ${JSON.stringify(mx)}`);
      const ft = o.features;
      if (!ft.route.steps || ft.route.jumps !== ft.route.want || !ft.route.panel || !/&route=130-\d+/.test(ft.route.hash) || !ft.cleared ||
          !ft.route.gatedSteps || !(ft.route.gated < ft.route.gateJumps) || !ft.route.byGate || !ft.route.named)
        fail(`${dev.name}: the route from Sol to its furthest system: ${JSON.stringify(ft)}`);
      if (ft.reach.lit !== ft.reach.near || ft.reach.lit >= ft.reach.all || ft.reach.lit < 2) fail(`${dev.name}: within 2 jumps of Sol: ${JSON.stringify(ft.reach)}`);
      if (!ft.govt.on || !ft.govt.off) fail(`${dev.name}: the systems in one color: ${JSON.stringify(ft.govt)}`);
      if (!ft.figure.none || !ft.figure.some || !ft.figure.key) fail(`${dev.name}: the systems colored by radar interference: ${JSON.stringify(ft.figure)}`);
      if (ft.light.lit !== ft.light.yards || !(ft.light.lit > 0 && ft.light.lit < ft.light.all) || !ft.light.key) fail(`${dev.name}: only systems with a shipyard lit: ${JSON.stringify(ft.light)}`);
      if (!ft.saved || ft.saved.type !== 'image/png' || !(ft.saved.size > 10000) || !/\.png$/.test(ft.saved.name)) fail(`${dev.name}: the map saved as a picture: ${JSON.stringify(ft.saved)}`);
      const gt = ft.gates;
      if (!(gt.links > 0) || gt.random !== gt.want || !(gt.want > 0) || !gt.sol || !gt.kania || gt.kaniaRandom !== 0 || gt.off !== 0 || gt.first !== false) fail(`${dev.name}: hypergates and wormholes: ${JSON.stringify(gt)}`);
      const bt = ft.bits;
      if (!bt.link || bt.title !== 'b147' || !bt.setter || !bt.needs || bt.mode !== 'bits' || bt.typed !== 'b147' || !bt.changed || !bt.still || !bt.off || !bt.back)
        fail(`${dev.name}: b147 from Sol's visibility: ${JSON.stringify(bt)}`);
      console.log(`${dev.name}: ${gt.links} ways by hypergate or wormhole drawn, and ${gt.random} from Sol's wormhole to random others`);
      console.log(`${dev.name}: a route from Sol of ${ft.route.jumps} jumps; from Kania to ${ft.route.gateTo} ${ft.route.gateJumps} jumps, or ${ft.route.gated} steps by hypergate; ${ft.reach.lit} of ${ft.reach.all} places within 2 jumps of Sol lit; the systems in one color and by radar interference; ${ft.light.lit} places with a shipyard lit; the map saved as a ${Math.round(ft.saved.size / 1024)} KB PNG`);
      const dt = so.dots;
      if (dt.kind !== 'heading-dots' || !/&subway=heading,dots$/.test(decodeURIComponent(dt.hash)) || dt.stats.bars !== 0 || dt.bar || dt.sel !== 'false,false' || dt.back !== 'heading' || !/&subway=heading$/.test(dt.backHash) || !dt.backBar)
        fail(`${dev.name}: busy stations as points, from the address, and bars again from the switch: ${JSON.stringify(dt)}`);
      const na = o.names, nh = o.namesHeading;
      if (na.vanished.length || na.moved.length || na.met.length || !Math.max(...na.counts)) fail(`${dev.name}: the system names zooming in on Sol: ${JSON.stringify(na)}`);
      if (!na.inSol.named) fail(`${dev.name}: Sol's stellars named when gone to: ${JSON.stringify(na.inSol)}`);
      if (nh.kind !== 'names-heading' || !/&subway=names,heading$/.test(decodeURIComponent(nh.hash)) || nh.sel !== 'true,false,true,true' || nh.stats.failed || !(nh.stats.unnamed < 8) || !nh.room || !nh.sol)
        fail(`${dev.name}: room for names keeping headings, from the address: ${JSON.stringify(nh)}`);
      const an = o.anim;
      if (!(an.frames >= 10) || !an.onScreen || an.pocket !== 1.16 || an.off.seen || an.off.ticking || !an.off.still) fail(`${dev.name}: Sol's wormhole animating: ${JSON.stringify(an)}`);
      console.log(`${dev.name}: Sol's wormhole in its pocket in Sol's first view, ${an.frames} frames in 1.5 s, and stopped off the screen`);
      const tr = o.trip;
      if (tr.went.mode !== 'system' || tr.went.sys === 130 || tr.went.kind !== 'wormhole' || tr.went.own !== tr.went.sys || tr.went.page || !new RegExp('system=' + tr.went.sys).test(tr.went.hash) || tr.went.fade !== '0')
        fail(`${dev.name}: through Sol's wormhole: ${JSON.stringify(tr.went)}`);
      if (tr.hash.mode !== 'system' || tr.hash.sys !== 130 || !tr.hash.sel || tr.hash.sel.id !== 465 || tr.hash.page) fail(`${dev.name}: Sol's wormhole from the address: ${JSON.stringify(tr.hash)}`);
      if (JSON.stringify(tr.ask.pick) !== '[129,298,483]' || tr.ask.head !== 'Hypergate Destination:' || tr.ask.buttons.join() !== 'Tichel,Dani,Koria' || !tr.ask.open)
        fail(`${dev.name}: HG-Kania's choices: ${JSON.stringify(tr.ask)}`);
      if (tr.gone.sys !== 298 || !tr.gone.sel || tr.gone.sel.id !== 1413 || tr.gone.pick || !tr.gone.open || tr.gone.fade !== '0') fail(`${dev.name}: through HG-Kania to Dani: ${JSON.stringify(tr.gone)}`);
      if (tr.vega.sys !== 137 || tr.vega.note !== 'Your ship is unable to enter this hypergate - it is offline.' || tr.vega.pick) fail(`${dev.name}: HG-Vega: ${JSON.stringify(tr.vega)}`);
      console.log(`${dev.name}: through Sol's wormhole to system ${tr.went.sys}; from the address it is shown, not gone through; HG-Kania opened and offered its choices, and went to Dani; HG-Vega offline`);
      const ko = o.kept;
      if (!ko.saved || ko.names !== false || ko.gates !== true || ko.stellars !== false || ko.links !== 'govt' || !ko.dots || !ko.shipsHidden)
        fail(`${dev.name}: Map options kept for the next visit: ${JSON.stringify(ko)}`);
      const st = o.stellars;
      if (st.near.most !== 0 || st.near.mode !== 'galaxy' || st.near.ships !== 'false,true') fail(`${dev.name}: without the stellars, zooming in on Sol: ${JSON.stringify(st.near)}`);
      if (st.went.mode !== 'system' || st.went.sys !== 130 || st.went.open !== 1) fail(`${dev.name}: without the stellars, going to Sol: ${JSON.stringify(st.went)}`);
      if (st.after.mode !== 'galaxy' || st.after.open !== 0 || st.after.kept !== null) fail(`${dev.name}: without the stellars, out of Sol and in again: ${JSON.stringify(st.after)}`);
      const roomy = dev.mobile ? st.bare.h > st.h0 && st.bare.w === st.w0 : st.bare.w > st.w0 && st.bare.h === st.h0;
      if (!roomy || st.bare.panel !== 'none' || st.bare.pressed !== 'false' || st.back.w !== st.w0 || st.back.h !== st.h0 || st.back.panel === 'none')
        fail(`${dev.name}: hiding and showing the details: ${JSON.stringify(st)}`);
      const sy = o.story;
      if (!(sy.list > 20) || !sy.fromBit || sy.mission !== 'Take Polaris Home' || !sy.step || !sy.last || !sy.offer || !sy.follows || sy.story !== 'Rebel I' || !(sy.rows >= 15) || !(sy.ringed > 3))
        fail(`${dev.name}: the mission Take Polaris Home and its storyline: ${JSON.stringify(sy)}`);
      const df = o.defend;
      if (!df.button || !(df.out >= 1) || !(df.left <= 594) || df.homes !== df.out || JSON.stringify(df.govts) !== '[128]' || JSON.stringify(df.ai) !== '[3]')
        fail(`${dev.name}: deploying Earth's defenses: ${JSON.stringify(df)}`);
      const kp = o.keep;
      if (kp.box === false || !(kp.top > 0) || kp.after !== kp.top || !kp.open || kp.listed || kp.fresh !== 0 || !kp.systemListed
          || JSON.stringify(kp.short) !== '[true,false]' || JSON.stringify(kp.full) !== '[false,true,"1"]' || JSON.stringify(kp.back) !== '[true,false]')
        fail(`${dev.name}: Earth's panel drawn again, and its notes: ${JSON.stringify(kp)}`);
      const rc = o.rec;
      if (!rc || rc.h2 !== 'Light Blaster' || !rc.pict || !rc.sold || !(rc.outfitters > 12) || !(rc.ringed > 0) || !rc.weapon || !(rc.list > 200) || !/&rec=outf$/.test(rc.listHash)
          || !rc.fromShip || !rc.shipTo || rc.shipTo.on || rc.shipTo.sel !== 'rec:' + rc.fromShip)
        fail(`${dev.name}: a record's panel: ${JSON.stringify(rc)}`);
      else if (!rc.found || rc.found.outfit !== 'Light Blaster Turret' || rc.found.bit !== 'b147' || !/Commander/.test(rc.found.rank || ''))
        fail(`${dev.name}: the search box: ${JSON.stringify(rc.found)}`);
      else if (!rc.text || !rc.text.on || rc.text.tab !== 'text' || rc.text.q !== 'hector' || !rc.text.program || !rc.text.hector)
        fail(`${dev.name}: the search box finding the program's text: ${JSON.stringify(rc.text)}`);
      else if (!rc.nums || rc.nums.length !== 2 || !rc.code || !rc.code.on || !/^#code=0x[0-9a-f]+&at=0x[0-9a-f]+$/.test(rc.code.hash) || !rc.code.ringed || !rc.code.ringed.includes(rc.nums[0]) || !rc.code.read || !rc.code.named)
        fail(`${dev.name}: the Light Blaster's figures read from the program: ${JSON.stringify({ nums: rc.nums, code: rc.code })}`);
      else console.log(`${dev.name}: the Light Blaster's panel from its address, its picture, ${rc.outfitters} outfitters, ${rc.ringed} places ringed; ${rc.list} outfits listed; ${rc.shipTo.h2} from the Aurora Cruiser's panel; its picture's base ${rc.nums && rc.nums[0]} opens the Code view at ${rc.code && rc.code.hash}`);
      const lb = o.lib;
      if (!lb || lb.hash !== '#library=table.ship' || lb.rows < 200 || lb.top !== lb.most || !/description of .*dësc \d+ \+ \d+/.test(lb.role || '') || !(lb.pict > 0) || !(lb.snd > 0))
        fail(`${dev.name}: the Library: ${JSON.stringify(lb)}`);
      else console.log(`${dev.name}: the Library's ${lb.rows} ships sorted by Holds, ${lb.role}, ${lb.pict} pictures drawn, a compressed sound of ${lb.snd} frames`);
      if (sy.chart !== sy.rows || sy.chartTo !== sy.chartFirst) fail(`${dev.name}: Rebel I's chart: ${sy.chart} boxes for ${sy.rows} missions, a box opening ${sy.chartTo}`);
      if (sy.reads !== '(the game reads it as !(b511 | b515) & !(b50 | b6666))') fail(`${dev.name}: mission 428's test as the game reads it: ${JSON.stringify(sy.reads)}`);
      console.log(`${dev.name}: ${sy.list} storylines listed; Take Polaris Home from b147, Rebel I's step 22 and last; Rebel I's ${sy.rows} missions, ${sy.ringed} places ringed`);
      if (!/None found/.test(sy.deadRebel) || !/escape pod during it leaves b511 on/.test(sy.dead266) || !(sy.dead266Links >= 12) || !/escape pod during it loses it.*b285/.test(sy.dead600)) fail(`${dev.name}: dead ends: ${JSON.stringify({ rebel: sy.deadRebel.slice(-80), m266: sy.dead266.slice(0, 300), links: sy.dead266Links, m600: sy.dead600.slice(0, 300) })}`);
      else console.log(`${dev.name}: dead ends: none in Rebel I; mïsn 266's panel: an escape pod during it leaves b511 on, ${sy.dead266Links} missions linked; 600's that one loses it and b285`);
      const ov = sy.overview;
      if (!ov || ov.title !== 'The whole game' || ov.boxes !== ov.stories || !(ov.shut > 5) || !(ov.joins > 40) || !ov.opened || ov.back !== 'The whole game' || !/(^#|&)story=\*$/.test(ov.hash))
        fail(`${dev.name}: the whole game: ${JSON.stringify(ov)}`);
      else console.log(`${dev.name}: the whole game at ${ov.hash}, ${ov.boxes} storylines in its chart, ${ov.shut} lines of what Polaris shuts, ${ov.joins} storylines' joins listed, a box opening its storyline and Back`);
      const nb = o.nebula, op = o.options;
      if (!nb.frames || nb.worst > 0.5 || !nb.sel || nb.sel.kind !== 'nebula') fail(`${dev.name}: going to a nebula from the panel: ${JSON.stringify(nb)}`);
      if (!(op.jumps.max > 1) || op.jumps.reached < op.jumps.shown / 2 || op.jumps.hidden || !/^Jumps from Sol/.test(op.jumps.legend) || !op.legendAfter)
        fail(`${dev.name}: the links by jumps from Sol: ${JSON.stringify(op.jumps)}, legend hidden after: ${op.legendAfter}`);
      if (op.moved !== op.nebulae) fail(`${dev.name}: ${op.moved} of ${op.nebulae} nebulae moved with the subway map`);
      if (!op.nebulaHidden) fail(`${dev.name}: a hidden nebula can still be tapped`);
      console.log(`${dev.name}: nebula ${nb.id} from the panel in ${nb.frames} frames, never more than ${nb.worst.toFixed(2)} of a view off the way;` +
                  ` Sol ${op.jumps.max} jumps from its furthest, ${op.jumps.reached} of ${op.jumps.shown} systems reached; ${op.moved} nebulae moved with the subway map`);
      console.log(`${dev.name}: the map with room for names worked out in ${(nm.ms / 1000).toFixed(1)} s, Sol's name ${nm.sol.side > 0 ? 'right' : 'left'} of it; 22.5 degrees with it in ${(sw.both.bgMs / 1000).toFixed(1)} s in the background, the page answering within ${sw.both.late} ms`);
      console.log(`${dev.name}: the subway map worked out in ${(sw.ms / 1000).toFixed(1)} s, ${sw.galaxy.bent} of ${sw.galaxy.drawn} links shown with a bend; switched in Sol, to 22.5 degrees and back, and from the address; keeping headings from the address, ${hd.stats.astray} links off them`);
      console.log(`${dev.name}: the system names placed in ${na.planMs} ms; zooming in on Sol, ${na.counts.join(', ')} names on the screen, none gone, moved or meeting another; ${na.inSol.named} stellar names in Sol; room for names keeping headings from the address, ${nh.stats.astray} links off them, ${nh.stats.smaller} names smaller, ${nh.stats.unnamed} with no room`);
      console.log(`${dev.name}: without the stellars Sol stays a dot zoomed in, opens when gone to and closes zoomed out of; the details hidden give the map ${dev.mobile ? st.bare.h - st.h0 + ' px more height' : st.bare.w - st.w0 + ' px more width'}`);
      console.log(`${dev.name}: ${v} open in ${(r.ms / 1000).toFixed(1)} s; ${o.galaxy.shown} systems and ${o.galaxy.links} links shown;` +
                  ` in Sol after ${z.inside.steps} zoom steps, and out again; pinched out of Earth's page;` +
                  ` ${o.system.crumbs}; Earth's landing picture ${o.planet.pict}, ${Math.round(o.planet.lit * 100)}% lit; ${o.planet.hash}`);
    }
  }

  // 1.1.1's disk image, opened whole: the same galaxy as its Nova Files.
  const dmg = 'reference/game/EV_Nova_1.1.1_for_Mac_OS_X.dmg';
  if (!fs.existsSync(path.join(ROOT, dmg))) console.log('SKIP the disk image: not in reference/game/');
  else {
    const r = await loadPage(srv.base + 'index.html?src=' + encodeURIComponent(dmg), 'typeof U !== "undefined" && U && !PUMPING && PENDING.length === 0', 300000,
      { chrome, device: { name: 'desktop', width: 1280, height: 800, scale: 1 },
        then: async p => p.evaluate(`(() => {
          const o = { systems: U.systems.length, files: GAME.files.map(f => f.name), picts: GAME.list('PICT').length };
          // its program, the PowerPC half of a Mach-O file: the panels' numbers and the field notes' routines link into it
          const prog = program();
          o.kind = prog && prog.kind;
          const mis = novaAll(GAME, 'mïsn').find(m => GAME.has('dësc', 4000 + m.id - 128));
          const div = document.createElement('div');
          document.body.appendChild(div);
          const plain = [...U.stellars.values()].find(sp => (sp.Flags & 1) && !(sp.Flags2 & 0x3000) && sp.CustPicID < 128);
          div.innerHTML = missionPanel(mis.id) + stellarPanel(plain) + nebulaPanel(U.nebulae[0]);
          o.roles = [['PICT', 8502], ['dësc', 13999], ['PICT', U.nebulae[0].picts[3].id]].map(([r, i]) => libRole(r, i).replace(/<[^>]*>/g, ''));
          o.ratings = (fig('combatRatings') || {}).value;
          o.nums = [...div.querySelectorAll('a.codeNum')].map(a => a.textContent);
          div.innerHTML = fieldsTable('spöb', U.stellars.get(128), true);
          const links = [...div.querySelectorAll('.fieldCode a.codeNum')];
          o.noteLinks = links.length;
          const boom = document.createElement('div');
          boom.innerHTML = fieldsTable('bööm', novaGet(GAME, 'bööm', 128), true);
          // in the note's text, or a line of it (a sentence; its citations' links are not the text's)
          o.prose = [...boom.querySelectorAll('.fieldFull > a.codeNum, .fieldFull > .noteLine > a.codeNum')].map(a => a.textContent);
          // the program's facts under a ship's Flags note, worked out once Notes in full is on
          notesFull(true);
          const ship = document.createElement('div');
          document.body.appendChild(ship);
          ship.innerHTML = fieldsTable('shïp', novaGet(GAME, 'shïp', 128), true);
          factsFill();
          const flags = ship.querySelector('.fieldFacts[data-facts="shïp.Flags"]');
          o.facts = flags ? { text: flags.textContent, links: flags.querySelectorAll('a.codeNum').length } : null;
          ship.remove(); notesFull(false);
          if (links[0]) { o.clicked = links[0].textContent; links[0].click(); }
          o.code = { on: CODE.on, hash: location.hash, title: (document.querySelector('#codeView h2') || {}).textContent };
          div.remove();
          // the rules: listed on the Code view's first page, and marked in a routine with the site's line
          codeShow(null, null);
          o.rules = document.querySelectorAll('#codeView .codeRules tr').length;
          const s = novaRuleSites(prog).find(x => x.routine === 'HyperSpawnFleet' && x.value === 1.165);
          if (s) { codeShow(s.start, s.addr); const at = document.querySelector('#codeView tr.at'); o.ruleAt = at ? at.innerText : null; }
          return o;
        })()`) });
    for (const e of pageErrors(r.console)) fail('the disk image: ' + describe(e));
    const o = r.more || {};
    if (!r.met || o.systems !== 545 || !((o.files || []).length >= 13)) fail('the disk image: ' + JSON.stringify(o));
    else console.log(`1.1.1's disk image: ${o.files.length} files open, ${o.systems} systems, ${o.picts} PICTs, in ${(r.ms / 1000).toFixed(1)} s`);
    const want = ['4000', '10000', '9500', '7', '1000'];
    const nums = (o.nums || []).filter(n => /^\d+$/.test(n));
    if (o.kind !== 'macho' || !want.every(n => nums.includes(n)) || !(o.noteLinks > 5) || !o.code || !o.code.on || o.code.title !== o.clicked || !/^#code=0x[0-9a-f]+/.test(o.code.hash) ||
        !/DoOutfitDialog/.test(o.roles[0]) || !/HandlePlayer/.test(o.roles[1]) || !/^the nebula .*'s picture 4 of 7/.test(o.roles[2]) || JSON.stringify(o.ratings) !== JSON.stringify([0, 1, 100, 200, 400, 800, 1600, 3200, 6400, 12800, 25600]) || !['300', '400'].every(n => (o.prose || []).includes(n)) || !(o.rules > 50) || !/the site uses 1\.165 \(nova-flight\.js \d+\)/.test(o.ruleAt || ''))
      fail('the disk image\'s program: ' + JSON.stringify({ kind: o.kind, nums, noteLinks: o.noteLinks, clicked: o.clicked, code: o.code, roles: o.roles, ratings: o.ratings, prose: o.prose, rules: o.rules, ruleAt: o.ruleAt }));
    else if (!o.facts || !/reads it in \d+ routines/.test(o.facts.text) || !/0x0400/.test(o.facts.text) || !/0x4000/.test(o.facts.text) || !(o.facts.links > 20))
      fail('the program\'s facts under shïp Flags: ' + JSON.stringify(o.facts));
    else console.log(`1.1.1's program: the panels' numbers ${nums.join(', ')} link into it; a stellar's field notes cite ${o.noteLinks} routines, and ${o.clicked} opens at ${o.code.hash}; the Library: PICT 8502 ${o.roles[0]}; dësc 13999 ${o.roles[1]}; ${o.roles[2]}; the combat ratings from ${o.ratings.length} comparisons; an explosion's field notes link ${o.prose.join(' and ')} in their text; shïp Flags' facts with ${o.facts.links} links; ${o.rules} routines in the rules, and HyperSpawnFleet's line ${o.ruleAt}`);
  }

  // Compared with 1.0.2 by ?compare=: the galaxy's panel lists what changed,
  // Kipa is ringed, and its panel gives its government in both.
  if (!haveRelease('1.0.10') || !haveRelease('1.0.2')) console.log('SKIP the comparison: 1.0.10 or 1.0.2 not in reference/');
  else {
    const r = await loadPage(srv.base + 'index.html?src=' + encodeURIComponent('reference/' + RELEASES['1.0.10'].sit) + '&compare=' + encodeURIComponent('reference/' + RELEASES['1.0.2'].sit),
      'typeof COMPARE !== "undefined" && COMPARE && COMPARE.cmp && !PUMPING', 300000, { chrome, device: { name: 'desktop', width: 1280, height: 800, scale: 1 },
      then: async p => {
        const out = await p.evaluate(`(() => {
          renderPanel();
          const galaxy = document.getElementById('panel').textContent;
          VIEW.sel = { kind: 'system', id: 288 }; renderPanel();
          const kipa = [...document.querySelectorAll('#panel table.compare tr')].map(tr => tr.textContent.trim());
          // 1.0.10's program has no names: the field notes' routines and the rules reach it through js/nova-routines.js
          const prog = program(), div = document.createElement('div');
          document.body.appendChild(div);
          div.innerHTML = fieldsTable('spöb', U.stellars.get(128), true);
          const links = [...div.querySelectorAll('.fieldCode a.codeNum')], code = { kind: prog && prog.kind, noteLinks: links.length };
          if (links[0]) { code.clicked = links[0].textContent; links[0].click(); code.title = (document.querySelector('#codeView h2') || {}).textContent; code.hash = location.hash; }
          div.remove();
          codeShow(null, null);
          code.rules = document.querySelectorAll('#codeView .codeRules tr').length;
          const s = novaRuleSites(prog).find(x => x.routine === 'HyperSpawnFleet' && x.value === 1.165);
          if (s) { codeShow(s.start, s.addr); const at = document.querySelector('#codeView tr.at'); code.ruleAt = at ? at.innerText : null; }
          codeLeave(true);
          return { count: COMPARE.cmp.count, listed: /Compared with EV_Nova_1\.0\.2\.sit/.test(galaxy), kipa, ring: compareSystem(288), code };
        })()`);
        return out;
      } });
    for (const e of pageErrors(r.console)) fail('the comparison: ' + describe(e));
    if (!r.met) fail('the comparison never finished');
    const o = r.more || {};
    if (!o.listed) fail('the comparison: what changed is not in the galaxy\'s panel');
    if (o.ring !== 'changed') fail(`the comparison: Kipa is ${o.ring}, not ringed as changed`);
    if (!(o.kipa || []).some(t => /^Govt\s*137\s*170$/.test(t))) fail('the comparison: Kipa\'s panel does not give Govt 137 then 170: ' + JSON.stringify(o.kipa));
    const c = o.code || {};
    if (c.kind !== 'pef' || !(c.noteLinks > 5) || !c.clicked || c.title !== c.clicked || !/^#code=0x[0-9a-f]+/.test(c.hash || '') || !(c.rules > 50) || !/the site uses 1\.165 \(nova-flight\.js \d+\)/.test(c.ruleAt || ''))
      fail('1.0.10\'s program, by 1.1.1\'s names: ' + JSON.stringify(c));
    else console.log(`1.0.10's program, by 1.1.1's names: a stellar's field notes cite ${c.noteLinks} routines, and ${c.clicked} opens at ${c.hash}; ${c.rules} routines in the rules, and HyperSpawnFleet's line ${c.ruleAt}`);
    console.log(`compared with 1.0.2: ${o.count} records differ; Kipa ${o.ring}, ${JSON.stringify(o.kipa)}`);
  }

  // The plug-in editor: Sol's xPos changed from its panel, a bad value
  // rejected, the map moved, the change kept in the browser's storage, saved
  // as a .rez and for the Mac and both read back, then undone.
  if (!haveRelease('1.0.10')) console.log('SKIP the plug-in editor: no 1.0.10 in reference/');
  else {
    const r = await loadPage(srv.base + 'index.html?src=' + encodeURIComponent('reference/' + RELEASES['1.0.10'].sit),
      'typeof U !== "undefined" && U && !PUMPING', 300000, { chrome, device: { name: 'desktop', width: 1280, height: 800, scale: 1 },
      then: async p => p.evaluate(`(async () => {
        const out = {};
        const sol = U.systems.find(s => s.name === 'Sol');
        const x0 = sol.x;
        const panel = () => document.getElementById('panel');
        const box = () => panel().querySelector('.fieldsBox[data-type="sÿst"]');
        VIEW.sel = { kind: 'system', id: sol.id }; renderPanel();
        box().querySelector('[data-edit]').click();
        const input = f => box().querySelector('input[data-f="' + f + '"]');
        out.boxes = box().querySelectorAll('input[data-f]').length;
        out.want = NOVA_RECORDS['sÿst'].filter(f => f[1] !== 'pad').length + 1;
        input('xPos').value = 'abc';
        box().querySelector('[data-edit-apply]').click();
        out.refused = box().querySelector('[data-edit-why]').textContent;
        out.editsAfterRefused = EDITS.size;
        input('xPos').value = String(x0 + 50);
        box().querySelector('[data-edit-apply]').click();
        await new Promise(r => setTimeout(r, 300));
        VIEW.sel = { kind: 'system', id: sol.id }; renderPanel();
        out.moved = U.byId.get(sol.id).x - x0;
        out.from = box().querySelector('summary').textContent;
        out.open = box().open;
        out.stored = JSON.parse(localStorage.getItem(EDITS_STORE)).records.length;
        EDITS.clear(); editsLoad(); mapStart(false);
        out.movedAfterLoad = U.byId.get(sol.id).x - x0;
        out.button = document.getElementById('pluginBtn').textContent;
        const saved = [];
        const keep = downloadBlob;
        downloadBlob = (bytes, name) => saved.push({ bytes, name });
        document.getElementById('pluginBtn').click();
        const dialog = document.querySelector('#choose .box');
        out.rows = dialog.querySelectorAll('table.plugin tr').length;
        dialog.querySelector('[data-a=rez]').click();
        dialog.querySelector('[data-a=bin]').click();
        downloadBlob = keep;
        out.names = saved.map(s => s.name);
        const rez = novaOpenRez(saved[0].bytes);
        const e = rez.resourcesByType[novaTypeKey('sÿst')][0];
        out.rezX = novaRecord('sÿst', rez.dataOf(null, e)).xPos - x0;
        const mac = macBinaryForks(saved[1].bytes), fork = openResourceFork(mac.rsrc);
        const m = fork.resourcesByType[novaTypeKey('sÿst')][0];
        out.macX = novaRecord('sÿst', fork.dataOf(novaTypeKey('sÿst'), m)).xPos - x0;
        out.macType = mac.type;
        dialog.querySelector('[data-a=clear]').click();
        out.back = U.byId.get(sol.id).x - x0;
        out.left = EDITS.size + JSON.parse(localStorage.getItem(EDITS_STORE)).records.length;
        return out;
      })()`) });
    for (const e of pageErrors(r.console)) fail('the plug-in editor: ' + describe(e));
    const o = r.more || {};
    if (!r.met) fail('the plug-in editor: the page never opened');
    else {
      if (o.boxes !== o.want) fail(`the plug-in editor: ${o.boxes} boxes for Sol's ${o.want} fields and name`);
      if (!/xPos/.test(o.refused || '') || o.editsAfterRefused !== 0) fail(`the plug-in editor: 'abc' for xPos was not rejected (${JSON.stringify(o.refused)})`);
      if (o.moved !== 50 || o.movedAfterLoad !== 50) fail(`the plug-in editor: Sol moved ${o.moved}, after loading ${o.movedAfterLoad}, not 50`);
      if (!/in Changed here/.test(o.from || '') || !o.open) fail(`the plug-in editor: Sol's fields say ${JSON.stringify(o.from)}, open ${o.open}`);
      if (o.stored !== 1 || o.rows !== 1 || !/\(1\)/.test(o.button || '')) fail(`the plug-in editor: stored ${o.stored}, listed ${o.rows}, button ${o.button}`);
      if (o.rezX !== 50 || o.macX !== 50 || o.macType !== 'Np?f') fail(`the plug-in editor: saved ${JSON.stringify(o.names)}, .rez xPos +${o.rezX}, Mac +${o.macX} ${o.macType}`);
      if (o.back !== 0 || o.left !== 0) fail(`the plug-in editor: undone, Sol is ${o.back} off and ${o.left} changes are left`);
      console.log(`the plug-in editor: Sol moved 50 from its panel and back; saved ${o.names.join(' and ')}, both read back`);
    }
  }

  // A save file opened with 1.0.10 (page-pilot.js): the map as in it, the
  // system it was saved in ringed and named in its panel, the panel's rows
  // from the save; switched back to a new game, the save's rows go.
  const SAVE = 'reference/unpacked/game/collections/EscapeVelocityPluginCollection/EVN/EVN/Plugins/Pilots/Pilots/Robert';
  if (!haveRelease('1.0.10') || !fs.existsSync(path.join(ROOT, SAVE))) console.log('SKIP the save file: no 1.0.10 or no Robert in reference/');
  else {
    const r = await loadPage(srv.base + 'index.html?src=' + encodeURIComponent('reference/' + RELEASES['1.0.10'].sit) + '&src=' + encodeURIComponent(SAVE + '/..namedfork/rsrc'),
      'typeof U !== "undefined" && U && !PUMPING && !!PILOT', 300000, { chrome, device: { name: 'desktop', width: 1280, height: 800, scale: 1 },
      then: async p => { const first = await p.evaluate(`(() => {
        const out = { mode: document.getElementById('showSel').value };
        const s = pilotState(), panel = document.getElementById('panel');
        out.sys = s.system && U.byId.get(s.system).name;
        const rows = () => Object.fromEntries([...panel.querySelectorAll('table.kv tr')].map(tr => [tr.cells[0].textContent, tr.cells[1] ? tr.cells[1].textContent : '']));
        VIEW.sel = null; renderPanel();
        const g = rows();
        out.ship = g['Ship']; out.date = g['Date']; out.credits = g['Credits']; out.pilot = g['Pilot'];
        VIEW.sel = { kind: 'system', id: s.system }; renderPanel();
        out.here = rows()['In the save'];
        document.getElementById('showSel').value = 'new'; applyShowMode(); renderPanel();
        out.after = rows()['In the save'] === undefined;
        return out;
      })()`);
        // The battle: Copy the saved ship puts the copy first in the hangar and chosen; Custom ship with
        // nothing chosen shows a request to choose, and with the Aurora Thunderforge chosen opens a copy's fields to change.
        const wait = ms => new Promise(r => setTimeout(r, ms));
        await p.evaluate('battleShow()');
        for (let i = 0; i < 240 && !await p.evaluate("!!flightData() && !!BATTLE.hangar && !PUMPING"); i++) await wait(250);
        const battle = await p.evaluate(`(() => {
          const out = {}, row = () => document.querySelector('#battleRows .shipRow');
          document.querySelector('[data-battle-do="saved"]').click();
          const r = row();
          out.yours = r && r.querySelector('.nm').textContent; out.armed = BATTLE.armed; out.made = EDITS.has('shïp ' + BATTLE.armed) && EDITS.has('shän ' + BATTLE.armed);
          out.yoursNote = document.getElementById('battleResult').textContent;
          const id = BATTLE.armed;
          r.querySelector('[data-bdel]').click();
          out.removed = !EDITS.has('shïp ' + id) && !BATTLE.classes.some(c => c.id === id);
          BATTLE.armed = null;
          document.querySelector('[data-battle-do="custom"]').click();
          out.customNote = document.getElementById('battleResult').textContent;
          BATTLE.armed = 380;
          document.querySelector('[data-battle-do="custom"]').click();
          out.custom = SHIPS.on && !BATTLE.on && SHIPS.id !== 380 && !!document.querySelector('.fieldsBox table.editing input[data-f="Accel"]');
          out.customName = (document.querySelector('.fieldsBox table.editing input[data-f=""]') || {}).value;
          EDITING = null; EDITS.clear(); pluginChanged();
          return out;
        })()`);
        return Object.assign(first, { battle }); } });
    for (const e of pageErrors(r.console)) fail('the save file: ' + describe(e));
    const o = r.more || {};
    if (!r.met) fail('the save file: never opened');
    else {
      if (o.mode !== 'save' || o.sys !== 'Aurora') fail(`the save file: shown as ${o.mode}, in ${o.sys}`);
      if (!/Aurora Thunderforge/.test(o.ship || '') || o.date !== '10/18/1180 NC' || o.credits !== (156032).toLocaleString() || !/“Maverick”/.test(o.pilot || ''))
        fail(`the save file: the panel says ${JSON.stringify(o)}`);
      if (!/The player is here/.test(o.here || '') || !o.after) fail(`the save file: Aurora's panel says ${JSON.stringify(o.here)}, and after a new game ${o.after}`);
      console.log(`the save file: Robert's, in ${o.sys}, ${o.ship}, ${o.date}, ${o.credits} credits; gone from the panel as at a new game`);
      const b = o.battle || {};
      if (b.yours !== 'Aurora Thunderforgemade here: change · remove' || !b.made || !(b.armed >= 128 && b.armed <= 895) || !/Tap the arena/.test(b.yoursNote || '') || !b.removed)
        fail(`the save file in the battle: ${JSON.stringify(b)}`);
      else if (!/Tap a ship in the list first/.test(b.customNote || '') || !b.custom || b.customName !== 'Aurora Thunderforge (custom)')
        fail(`Custom ship: ${JSON.stringify(b)}`);
      else console.log(`the battle: Robert's ship copied as ship ${b.armed}, first in the hangar, and removed; a custom ship's fields open to change`);
    }
  }

  // The ships, from 1.0.10's archive, whose ships files the page reads only
  // when the ships view first opens.
  const sit = RELEASES['1.0.10'].sit;
  if (!haveRelease('1.0.10')) console.log('SKIP the ships: no 1.0.10 in reference/');
  else for (const dev of [{ name: 'desktop', width: 1280, height: 800, scale: 1 }, { name: 'phone', width: 412, height: 915, scale: 2.6, mobile: true }]) {
    const r = await loadPage(srv.base + 'index.html?src=' + encodeURIComponent('reference/' + sit) + '#ship=154',
      'typeof SHIPS !== "undefined" && SHIPS.on && !PUMPING && PENDING.length === 0 && SHIP_FILES.length === 0 && GAME.list("shän").length > 0', 300000, { chrome, device: dev,
      then: async p => {
        const shot = async n => { if (shots) await p.shot(path.join(shots, `${dev.name}-${n}.png`)); };
        const wait = ms => new Promise(r => setTimeout(r, ms));
        const out = {};
        for (let i = 0; i < 40 && await p.evaluate("document.querySelectorAll('canvas.thumb:not(.done)').length > 0 || !document.getElementById('shipCanvas')"); i++) await wait(250);
        await wait(500);
        // Light in the ship's box, at one frame with the engines off and on.
        const lit = "(() => { const c = document.getElementById('shipCanvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0, sum = 0; for (let i = 0; i < d.length; i += 4) { const v = d[i] + d[i + 1] + d[i + 2]; if (v > 40) n++; sum += v; } return { n, sum }; })()";
        // one row a look, the Aurora Cruiser's open with it marked, shut and opened again by its row
        out.list = await p.evaluate(`(() => {
          const q = s => document.querySelectorAll(s).length;
          const looks = new Set(GAME.list('shïp').map(e => { const l = shipLookOf(e.id); return l === null ? 's' + e.id : 'l' + l; })).size;
          const out = { rows: q('.shipRow:not(.sub)'), looks, thumbs: q('canvas.thumb'), drawn: q('canvas.thumb.done'), ships: GAME.list('shïp').length,
                        on: (document.querySelector('.shipRow.on') || { dataset: {} }).dataset.ship, count: document.getElementById('shipCount').textContent };
          const head = document.querySelector('[data-look="l' + shipLookOf(154) + '"]');
          out.open = !!head && head.getAttribute('aria-expanded') === 'true' && q('.shipRow.sub[data-ship="154"]') === 1;
          if (head) head.click();
          out.shut = q('.shipRow.sub[data-ship="154"]') === 0 && document.querySelector('[data-look="l' + shipLookOf(154) + '"]').getAttribute('aria-expanded') === 'false';
          document.querySelector('[data-look="l' + shipLookOf(154) + '"]').click();
          out.again = q('.shipRow.sub.on[data-ship="154"]') === 1;
          return out;
        })()`);
        out.turn = await p.evaluate("(async () => { const a = SHIP_ANIM.heading; await new Promise(r => setTimeout(r, 600)); return { a, b: SHIP_ANIM.heading, spin: SHIP_ANIM.spin }; })()");
        await shot('ship');
        await p.evaluate("SHIP_ANIM.spin = false; SHIP_ANIM.heading = 16; drawShip(SHIP_ANIM, document.getElementById('shipCanvas'))");
        out.off = await p.evaluate(lit);
        await p.evaluate("document.querySelector('#shipCtl [data-c=glow]').click()");
        out.on = await p.evaluate(lit);
        // the exit points, the Cruiser's gun at heading 90 (frame 16 of 64): 56 along the heading to the right,
        // its Z of -7 below; then firing a Fed Destroyer (141, WeapDecay 5): the weapon glow at 32, fading
        await p.evaluate("document.querySelector('#shipCtl [data-c=glow]').click()");
        out.fire = await p.evaluate(`(async () => {
          document.querySelector('#shipCtl [data-c=exits]').click();
          const gun = shipExits(SHIP_ANIM.shan, SHIP_ANIM.per, 16)[0][0], key = /exit points/.test(document.getElementById('shipAt').textContent);
          shipsShow(141);
          for (let i = 0; i < 40 && !(SHIP_ANIM && SHIP_ANIM.ship.id === 141 && document.querySelector('#shipCtl [data-c=fire]')); i++) await new Promise(r => setTimeout(r, 100));
          SHIP_ANIM.spin = false;
          const before = (${lit}).sum;
          document.querySelector('#shipCtl [data-c=fire]').click(); drawShip(SHIP_ANIM, document.getElementById('shipCanvas'));
          const lit1 = (${lit}).sum, f0 = SHIP_ANIM.flash;
          await new Promise(r => setTimeout(r, 300));
          const f1 = SHIP_ANIM.flash;
          shipsShow(154);
          for (let i = 0; i < 40 && !(SHIP_ANIM && SHIP_ANIM.ship.id === 154); i++) await new Promise(r => setTimeout(r, 100));
          return { gun: [Math.round(gun.x), Math.round(gun.y)], key, brighter: lit1 > before, f0, fading: f1 < 32 && f1 > -1 };
        })()`);
        // the banner's large picture and the figures below it
        out.pics = await p.evaluate("[...document.querySelectorAll('#shipHeroPic, #shipPics figure')].map(f => !!f.querySelector('canvas'))");
        out.wide = await p.evaluate('document.documentElement.scrollWidth - window.innerWidth');
        out.picked = await p.evaluate("getComputedStyle(document.getElementById('shipList')).display");
        await p.evaluate("document.getElementById('shipView').scrollTop = 900");
        await shot('ship-tables');
        if (dev.mobile) {
          await p.evaluate("document.querySelector('#crumbs [data-ships=list]').click()");
          await wait(300);
          out.list2 = await p.evaluate("({ hash: location.hash, list: getComputedStyle(document.getElementById('shipList')).display, view: getComputedStyle(document.getElementById('shipView')).display })");
          await shot('ships');
          await p.evaluate("history.back()");
          await wait(500);
        }
        await p.evaluate("document.querySelector('#views [data-view=map]').click()");
        await wait(300);
        out.map = await p.evaluate("({ hash: location.hash, app: !document.getElementById('app').hidden, ships: !document.getElementById('ships').hidden })");
        await p.evaluate('history.back()');
        await wait(800);
        out.back = await p.evaluate("({ hash: location.hash, on: SHIPS.on, id: SHIPS.id, canvas: !!document.getElementById('shipCanvas') })");
        out.yard = await p.evaluate(`(async () => {
          const a = document.querySelector('#shipView [data-stellar]');
          if (!a) return null;
          const id = +a.dataset.stellar;
          a.click();
          for (let i = 0; i < 60 && MOVING; i++) await new Promise(r => setTimeout(r, 100));
          return { id, sel: VIEW.sel, mode: VIEW.mode, on: SHIPS.on, hash: location.hash };
        })()`);
        // Ships in the system that link went to: set up, stepped, drawn, and the panel's clock.
        out.flight = await p.evaluate(`(async () => {
          const wait = ms => new Promise(r => setTimeout(r, ms));
          for (let i = 0; i < 50 && !FLIGHT.world; i++) await wait(100);
          if (!FLIGHT.world) return null;
          // the link selected the stellar; the system's panel has the clock
          VIEW.sel = { kind: 'system', id: VIEW.sys }; renderPanel();
          if (!document.querySelector('#panel [data-flight=pause]')) return { panel: false };
          const live = () => FLIGHT.world.ships.filter(Boolean);
          const at = live().map(s => s.x + ',' + s.y).join(' '), t = FLIGHT.world.t, moving = live().some(s => s.vx || s.vy || s.thrust);
          await wait(1000);
          const out = { ships: live().length, steps: FLIGHT.world.t - t, moving, moved: live().map(s => s.x + ',' + s.y).join(' ') !== at,
                        panel: !!document.querySelector('#panel [data-flight=pause]') };
          document.querySelector('#panel [data-flight=pause]').click();
          const t2 = FLIGHT.world.t; await wait(500);
          out.paused = FLIGHT.world.t === t2;
          document.querySelector('#panel [data-flight=pause]').click();
          return out;
        })()`);
        await shot('flight');
        // The battle tab: an Aurora Cruiser against two Fed Destroyers, fought, drawn, and back to the map.
        await p.evaluate("document.querySelector('#views [data-view=battle]').click()");
        await wait(400);
        out.battle = await p.evaluate(`(async () => {
          const wait = ms => new Promise(r => setTimeout(r, ms));
          const side = document.getElementById('battleSide'), cv = document.getElementById('battleCanvas');
          if (!side.querySelector('[data-battle="kills"]')) return { panel: false, hash: location.hash };
          const set = (k, v) => { const el = side.querySelector('[data-battle="' + k + '"]'); el.value = String(v); el.dispatchEvent(new Event('change', { bubbles: true })); };
          set('kills', 1600);
          const chosen = side.querySelectorAll('[data-battle="sys"], [data-battle^="govt"]').length;
          const ev = (el, type, x, y, id) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: id, pointerType: 'mouse', isPrimary: true }));
          const r = cv.getBoundingClientRect(), row = id => document.querySelector('#battleRows [data-bcls="' + id + '"]:not([data-blook])') || document.querySelector('#battleRows [data-bcls="' + id + '"]');
          // an Aurora Cruiser dragged onto the left half
          const a = row(154).getBoundingClientRect();
          ev(row(154), 'pointerdown', a.left + 20, a.top + 10, 7);
          ev(window, 'pointermove', a.left + 60, a.top + 10, 7);
          ev(window, 'pointermove', r.left + r.width * 0.25, r.top + r.height * 0.5, 7);
          ev(window, 'pointerup', r.left + r.width * 0.25, r.top + r.height * 0.5, 7);
          // two Fed Destroyers, found by a search (they share a look): tapped in the hangar, then the right half tapped
          set('many', 2); set('ai', 1);
          const q = document.getElementById('battleSearch'); q.value = 'fed destroyer'; q.dispatchEvent(new Event('input', { bubbles: true }));
          const b = row(141).getBoundingClientRect();
          ev(row(141), 'pointerdown', b.left + 20, b.top + 10, 8); ev(window, 'pointerup', b.left + 20, b.top + 10, 8);
          ev(cv, 'pointerdown', r.left + r.width * 0.75, r.top + r.height * 0.5, 9); ev(cv, 'pointerup', r.left + r.width * 0.75, r.top + r.height * 0.5, 9);
          const setup = BATTLE.setup.map(e => e.cls + ':' + e.side + ':' + e.ai).join(' ');
          side.querySelector('[data-battle-do="fight"]').click();
          const t = BATTLE.w ? BATTLE.w.t : -1;
          await wait(1500);
          const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
          let lit = 0;
          for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 120) lit++;
          return { panel: true, chosen, noRetreat: !!(BATTLE.w && BATTLE.w.noRetreat), hash: location.hash, setup, rows: (BATTLE.classes || []).length, ships: BATTLE.w ? BATTLE.w.ships.filter(Boolean).length : 0, steps: BATTLE.w ? BATTLE.w.t - t : 0, lit,
                   app: !document.getElementById('app').hidden, status: (document.getElementById('battleLeft0') || {}).textContent };
        })()`);
        await shot('battle');
        await p.evaluate("document.querySelector('#views [data-view=map]').click()");
        await wait(300);
        out.battleOut = await p.evaluate("({ app: !document.getElementById('app').hidden, battle: !document.getElementById('battle').hidden, on: BATTLE.on })");
        // the setup's address, opened again from the map with the setup forgotten
        await p.evaluate(`BATTLE.setup = []; BATTLE.kills = 0; location.hash = ${JSON.stringify(out.battle.hash || '')}`);
        await wait(400);
        out.battleBack = await p.evaluate("({ on: BATTLE.on, fought: !!BATTLE.w, kills: BATTLE.kills, govt: BATTLE.govt.join(' '), setup: BATTLE.setup.map(e => e.cls + ':' + e.side + ':' + e.ai).join(' '), hash: location.hash })");
        // a random battle of 20 a side, fought
        out.battleRandom = await p.evaluate(`(async () => {
          const side = document.getElementById('battleSide'), el = side.querySelector('[data-battle="side"]');
          el.value = '20'; el.dispatchEvent(new Event('change', { bubbles: true }));
          side.querySelector('[data-battle-do="random"]').click();
          const D = flightData(), armed = BATTLE.setup.every(e => novaClassFight(D, D.classes.get(e.cls)).count.some((k, i) => { const W = k > 0 && novaWeapOf(D, i); return W && (W.mass > 0 || W.energy > 0 || W.guid === 99); })), n = [0, 1].map(i => BATTLE.setup.filter(e => e.side === i).length);
          const foes = novaGovtEnemies(D, BATTLE.govt[0], BATTLE.govt[1]) && novaGovtEnemies(D, BATTLE.govt[1], BATTLE.govt[0]);
          const before = BATTLE.setup.map(e => [e.cls, Math.round(e.x), Math.round(e.y), e.side].join()).join(' ');
          BATTLE.want = new URLSearchParams(location.hash.slice(1)); BATTLE.setup = []; battlePanel();
          const again = BATTLE.setup.map(e => [e.cls, Math.round(e.x), Math.round(e.y), e.side].join()).join(' ') === before;
          side.querySelector('[data-battle-do="fight"]').click();
          await new Promise(r => setTimeout(r, 1000));
          // Ammunition never runs out: ticked, every ship's ammunition and fuel emptied comes back after a step
          const am = side.querySelector('[data-battle="ammo"]'); am.checked = true; am.dispatchEvent(new Event('change', { bubbles: true }));
          const live = BATTLE.placed.filter(p => BATTLE.w.ships[p.slot] === p.ship && p.ammo.some(a => a > 0));
          for (const p of live) { p.ship.weap.forEach(r => { r.ammo = 0; }); p.ship.fuel = 0; }
          const t0 = BATTLE.w.t; await new Promise(r => setTimeout(r, 300));
          const full = BATTLE.w.t > t0 && live.length > 0 && live.every(p => BATTLE.w.ships[p.slot] !== p.ship || (p.ship.weap.every((r, k) => r.ammo >= p.ammo[k]) && p.ship.fuel >= p.fuel));
          const ammoHash = /&ammo=1/.test(location.hash);
          const mixed = [0, 1].every(i => BATTLE.setup.some(e => e.side === i && e.x < 0) && BATTLE.setup.some(e => e.side === i && e.x >= 0));
          return { n, foes, again, mixed, armed, full, ammoHash, refilled: live.length, sys: BATTLE.w ? BATTLE.w.sys.id : null, strength: BATTLE.strength, govt: BATTLE.govt.map(g => U.govts.get(g).name), placed: BATTLE.w ? BATTLE.w.ships.filter(Boolean).length : 0, roids: BATTLE.w ? BATTLE.w.roids.filter(a => a.active).length : -1 };
        })()`);
        return out;
      } });
    for (const e of pageErrors(r.console)) fail(`ships, ${dev.name}: ${describe(e)}`);
    if (!r.met) { fail(`ships, ${dev.name}: the ships files did not finish opening`); continue; }
    const o = r.more;
    if (o.list.rows !== o.list.looks || !(o.list.looks < o.list.ships) || o.list.thumbs !== o.list.rows || o.list.drawn !== o.list.thumbs || o.list.on !== '154' || !o.list.open || !o.list.shut || !o.list.again)
      fail(`ships, ${dev.name}: the list: ${JSON.stringify(o.list)}`);
    if (!o.turn.spin || o.turn.a === o.turn.b) fail(`ships, ${dev.name}: the Aurora Cruiser does not turn: ${JSON.stringify(o.turn)}`);
    if (o.off.n < 500) fail(`ships, ${dev.name}: the Aurora Cruiser is not drawn: ${o.off.n} lit pixels`);
    if (!o.fire.brighter || o.fire.f0 !== 32 || !o.fire.fading || o.fire.gun[0] !== 56 || o.fire.gun[1] !== 7 || !o.fire.key) fail(`ships, ${dev.name}: firing and the exit points: ${JSON.stringify(o.fire)}`);
    if (!(o.on.sum > o.off.sum)) fail(`ships, ${dev.name}: the engines add no light: ${o.off.sum} off, ${o.on.sum} on`);
    if (o.pics.length !== 3 || o.pics.some(x => !x)) fail(`ships, ${dev.name}: its pictures: ${JSON.stringify(o.pics)}`);
    if (o.wide > 0) fail(`ships, ${dev.name}: the page is ${o.wide} px wider than the screen`);
    if (dev.mobile && (o.picked !== 'none' || o.list2.hash !== '#ships' || o.list2.list === 'none' || o.list2.view !== 'none')) fail(`ships, phone: the list and the ship do not take turns: ${o.picked}, ${JSON.stringify(o.list2)}`);
    if (!o.map.app || o.map.ships || !/^#galaxy/.test(o.map.hash)) fail(`ships, ${dev.name}: the Map switch: ${JSON.stringify(o.map)}`);
    if (!o.back.on || o.back.id !== 154 || !o.back.canvas || o.back.hash !== '#ship=154') fail(`ships, ${dev.name}: Back from the map: ${JSON.stringify(o.back)}`);
    if (!o.yard || o.yard.on || o.yard.mode !== 'system' || !o.yard.sel || o.yard.sel.id !== o.yard.id) fail(`ships, ${dev.name}: a shipyard link: ${JSON.stringify(o.yard)}`);
    const fl = o.flight;
    if (!fl || !fl.panel || !(fl.steps >= 15) || (fl.moving && !fl.moved) || !fl.paused) fail(`ships, ${dev.name}: ships in that system: ${JSON.stringify(fl)}`);
    const bt = o.battle;
    if (!bt || !bt.panel || !/^#battle&kills=1600&ships=154\.-?\d+\.-?\d+,141\.\d+\.-?\d+\.1,141\.\d+\.-?\d+\.1$/.test(bt.hash) || bt.chosen || !bt.noRetreat || bt.app || bt.setup !== '154:0:3 141:1:1 141:1:1' || bt.ships < 3 || !(bt.steps >= 20) || bt.lit < 50 || !o.battleOut.app || o.battleOut.battle || o.battleOut.on)
      fail(`ships, ${dev.name}: the battle tab: ${JSON.stringify(bt)} ${JSON.stringify(o.battleOut)}`);
    else if (!o.battleBack.on || o.battleBack.fought || o.battleBack.govt !== '128 129' || o.battleBack.kills !== 1600 || o.battleBack.setup !== bt.setup || o.battleBack.hash !== bt.hash)
      fail(`ships, ${dev.name}: the battle's address opened again: ${JSON.stringify(o.battleBack)} from ${bt.hash}`);
    else if (o.battleRandom.n.join() !== '20,20' || !o.battleRandom.foes || o.battleRandom.placed < 40 || o.battleRandom.govt.join() !== 'Federation,Auroran Empire' || o.battleRandom.sys !== -1 || o.battleRandom.roids !== 0 || !o.battleRandom.mixed || !o.battleRandom.again || !o.battleRandom.armed || !o.battleRandom.full || !o.battleRandom.ammoHash
             || Math.abs(o.battleRandom.strength[0] - o.battleRandom.strength[1]) > 0.15 * Math.max(...o.battleRandom.strength))
      fail(`ships, ${dev.name}: a random battle: ${JSON.stringify(o.battleRandom)}`);
    else console.log(`battle, ${dev.name}: ${bt.rows} ships in the hangar; a combat rating of 1,600 kills, no system or government to choose, none retreating; an Aurora Cruiser dragged to the left, two Fed Destroyers as wimpy traders tapped to the right; ${bt.ships} ships fought ${bt.steps} steps in 1.5 s, ${bt.lit} pixels lit; side 1: ${bt.status}; and back to the map, and to the battle again by its address ${bt.hash}; a random battle of 20 a side, ${o.battleRandom.govt.join(' against ')} in empty space, mixed, kept by its address, of Strength ${o.battleRandom.strength.join(' and ')}, ${o.battleRandom.placed} ships fighting, each with a weapon; Ammunition never runs out refilled ${o.battleRandom.refilled} ships emptied`);
    console.log(`ships, ${dev.name}: ${o.list.ships} ship classes in ${o.list.looks} rows by look, each drawn, the Aurora Cruiser's look shut and opened; the Aurora Cruiser turns, ${o.off.n} pixels lit,` +
                ` the engines add ${Math.round((o.on.sum / o.off.sum - 1) * 100)}% light; ${o.pics.length} pictures;` +
                ` Map and Back; its first shipyard, spöb ${o.yard.id}, opens on the map at ${o.yard.hash}, with ${fl && fl.ships} ships flying there, ${fl && fl.steps} steps in a second, and stopped by Pause`);
  }

  // The Community Edition's zip of .rez files, and a plug-in chosen out of
  // a zip that contains several.
  const ce = 'reference/game/EV_Nova_Community_Edition.zip', gp = "reference/game/extras/Geek's Planets.zip";
  if (!fs.existsSync(path.join(ROOT, ce))) console.log('SKIP the Community Edition: not in reference/game');
  else {
    const r = await loadPage(srv.base + 'index.html?src=' + encodeURIComponent(ce), 'typeof U !== "undefined" && U && !PUMPING && PENDING.length === 0', 240000, { chrome,
      then: async p => {
        const out = { shown: await p.evaluate('SHOWN.size'), files: await p.evaluate('GAME.files.length') };
        if (fs.existsSync(path.join(ROOT, gp))) {
          const bytes = fs.readFileSync(path.join(ROOT, gp)).toString('base64');
          await p.evaluate(`(() => { const b = Uint8Array.from(atob(${JSON.stringify(bytes)}), c => c.charCodeAt(0)); openGameFiles([{ name: "Geek's Planets.zip", bytes: b }]); })()`);
          for (let i = 0; i < 40 && !(await p.evaluate("!document.getElementById('choose').hidden")); i++) await new Promise(r => setTimeout(r, 250));
          out.offered = await p.evaluate("document.querySelectorAll('#choose input').length");
          await p.evaluate("document.querySelector('#choose input').click(); document.querySelector('#choose [data-a=ok]').click()");
          for (let i = 0; i < 40 && (await p.evaluate('GAME.files.length')) === out.files; i++) await new Promise(r => setTimeout(r, 250));
          out.after = await p.evaluate('({ files: GAME.files.length, plugins: GAME.files.filter(f => f.plugin).map(f => f.name), shown: SHOWN.size })');
        }
        return out;
      } });
    for (const e of pageErrors(r.console)) fail(`the Community Edition: ${describe(e)}`);
    if (!r.met) fail('the Community Edition did not open');
    else {
      const o = r.more;
      if (!o.shown) fail('the Community Edition shows no systems');
      let line = `the Community Edition's zip: ${o.files} files, ${o.shown} systems shown`;
      if (o.offered !== undefined) {
        if (!(o.offered > 1) || !o.after || o.after.plugins.length !== 1) fail(`choosing a plug-in out of Geek's Planets: ${JSON.stringify(o)}`);
        else line += `; Geek's Planets offered ${o.offered} plug-ins and opened the one ticked`;
      }
      console.log(line);
    }
  }

  // Nova's elders from the start page, a banded mask and an elder save
  // (page-open.js, mac-rsrc-types.js's decodePict, page-pilot.js): the start
  // page's two buttons; Escape Velocity's PICT 1013, eight bands of a
  // version 1 picture, decoded whole with white in its last band; Add
  // plug-ins listing the set of EV's plug-ins alone; and EV Override with Rick
  // Hardslab's save (EVO.zip's EVOPilotFile), its ship, date and credits in
  // the galaxy's panel and "The player is here" in its system's.
  {
    const INSTS = 'reference/game/collections/EscapeVelocityPluginCollection/Installers';
    const RICK = 'reference/unpacked/elder-pilots/out/EVOPilotFile/Rick Hardslab';
    if (!fs.existsSync(path.join(ROOT, INSTS, 'Escape_Velocity.bin'))) console.log('SKIP the elders\' start: no installer in reference/');
    else {
      const r = await loadPage(srv.base + 'index.html?src=' + encodeURIComponent(INSTS + '/Escape_Velocity.bin'), 'typeof U !== "undefined" && U && !PUMPING && PENDING.length === 0', 240000, { chrome,
        then: async p => p.evaluate(`(() => {
          const o = { buttons: [...document.querySelectorAll('#start [data-elder]')].map(b => b.dataset.elder).join() };
          const d = decodePict(GAME.get('PICT', 1013).bytes), px = d.canvas.getContext('2d').getImageData(0, 400, d.width, 32).data;
          let white = 0; for (let k = 0; k < px.length; k += 4) if (px[k] > 200) white++;
          o.mask = { images: d.images, w: d.width, h: d.height, white };
          o.addShown = !document.getElementById('collectionBtn').hidden;
          collectionAsk();
          o.sets = [...document.querySelectorAll('#choose [data-set]')].map(b => b.textContent).join();
          document.getElementById('choose').hidden = true;
          return o;
        })()`) });
      for (const e of pageErrors(r.console)) fail('the elders\' start: ' + describe(e));
      const o = r.more || {};
      if (!r.met) fail('the elders\' start: never opened');
      else if (o.buttons !== 'Escape_Velocity.bin,EVOverride.bin' || !o.mask || o.mask.images !== 8 || o.mask.w !== 432 || o.mask.h !== 432 || !(o.mask.white > 0) || !o.addShown || o.sets !== 'EV plug-ins')
        fail(`the elders' start: ${JSON.stringify(o)}`);
      else console.log(`the elders' start: both buttons; PICT 1013 in ${o.mask.images} bands, ${o.mask.white} white pixels in its last; Add plug-ins lists ${o.sets}`);
    }
    if (!fs.existsSync(path.join(ROOT, INSTS, 'EVOverride.bin')) || !fs.existsSync(path.join(ROOT, RICK))) console.log('SKIP the elder save: no EV Override installer or Rick Hardslab in reference/ (unar EVO.zip\'s EVO/Cheats/EVOPilotFile.sit into unpacked/elder-pilots/out)');
    else {
      const r = await loadPage(srv.base + 'index.html?src=' + encodeURIComponent(INSTS + '/EVOverride.bin') + '&src=' + encodeURIComponent(RICK + '/..namedfork/rsrc'),
        'typeof U !== "undefined" && U && !PUMPING && !!PILOT', 240000, { chrome,
        then: async p => p.evaluate(`(() => {
          const panel = document.getElementById('panel'), s = pilotState();
          const rows = () => Object.fromEntries([...panel.querySelectorAll('table.kv tr')].map(tr => [tr.cells[0].textContent, tr.cells[1] ? tr.cells[1].textContent : '']));
          VIEW.sel = null; renderPanel();
          const g = rows(), o = { kind: PILOT.save.kind, ship: g['Ship'], date: g['Date'], credits: g['Credits'], source: (panel.innerHTML.match(/OpïL 129 and 128[^<]*/) || [''])[0] };
          VIEW.sel = { kind: 'system', id: s.system }; renderPanel();
          o.here = rows()['In the save'];
          return o;
        })()`) });
      for (const e of pageErrors(r.console)) fail('the elder save: ' + describe(e));
      const o = r.more || {};
      if (!r.met) fail('the elder save: never opened');
      else if (o.kind !== 'evo' || !/^UE Fighter, /.test(o.ship || '') || o.date !== '1/8/2153' || o.credits !== (39514).toLocaleString() || !o.source || !/The player is here/.test(o.here || ''))
        fail(`the elder save: ${JSON.stringify(o)}`);
      else console.log(`the elder save: Rick Hardslab's, ${o.ship}, ${o.date}, ${o.credits} credits, and his system's panel says he is there`);
    }
  }

  // Escape Velocity's and EV Override's installers: the map with every
  // system and link, a system's panel and its stellars drawn masked, a
  // stellar's landing page with its picture and its numbers linked to the
  // program, the ships with their sprites turning and their pictures, the
  // Code view of the installer's program, the Library's tables through the
  // templates with descriptions, pictures and sounds, the field notes in a
  // system's panel and in the Library with their addresses linked, and Back
  // to the map.
  const INST = 'reference/game/collections/EscapeVelocityPluginCollection/Installers';
  const PORTS = { ev: 'reference/game/EV_Classic_for_Nova_1.1.1_1.zip', evo: 'reference/game/extras/EV_Override_for_Nova.zip' };
  for (const [file, kind, systems, ships] of [['Escape_Velocity.bin', 'ev', 108, 27], ['EVOverride.bin', 'evo', 311, 48]]) {
    if (!fs.existsSync(path.join(ROOT, INST, file))) { console.log(`SKIP ${file}: not in reference/`); continue; }
    const r = await loadPage(srv.base + 'index.html?src=' + encodeURIComponent(INST + '/' + file), 'typeof U !== "undefined" && U && !PUMPING && PENDING.length === 0', 240000, { chrome,
      then: async p => p.evaluate(`(async () => {
        const wait = ms => new Promise(r => setTimeout(r, ms));
        const until = async (test, ms) => { for (let t = 0; t < ms && !test(); t += 100) await wait(100); return test(); };
        const o = { kind: GAME.kind(), hash: location.hash, views: [...document.querySelectorAll('#views [data-view]')].filter(a => !a.hidden).map(a => a.dataset.view),
                    systems: U.systems.length, links: LINKS.length, program: !!program() };
        const sys = U.systems.find(s => s.name === 'Sol');
        show('system', { sys: sys.id }); await wait(2500);
        o.sys = { stellars: sys.stellars.length, drawn: sys.stellars.filter(id => SPRITE_CACHE.get(novaStellarSpin(U.stellars.get(id)))).length, links: document.querySelectorAll('#panel a[data-sys]').length };
        o.notes = { sys: document.querySelectorAll('#panel .fieldsBox .fieldNote').length, links: document.querySelectorAll('#panel .fieldsBox .fieldNote a.codeNum').length };
        const sp = sys.stellars[0];
        show('planet', { sys: sys.id, stellar: sp }); await until(() => /stellar=/.test(location.hash) && document.querySelector('#planet canvas'), 8000); await wait(200);
        o.planet = { hash: location.hash, pict: !!document.querySelector('#planet canvas'), desc: !!document.querySelector('#planet .desc:not(.dim)'), code: document.querySelectorAll('#panel a.codeNum').length };
        const ship = novaAll(GAME, 'shïp')[2].id;
        shipsShow(ship); await until(() => document.querySelector('#shipView .shipPict canvas'), 6000); await wait(400);
        const c = document.getElementById('olderShip'), px = c && c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let lit = 0; if (px) for (let k = 3; k < px.length; k += 4) if (px[k]) lit++;
        o.ship = { rows: SHIPS.rows.length, thumbs: document.querySelectorAll('#shipRows canvas.done').length, lit, picts: document.querySelectorAll('#shipView .shipPict canvas').length, descs: document.querySelectorAll('#shipView .desc').length };
        codeShow(null, null); await wait(800);
        o.code = { on: CODE.on, routines: program() ? program().routines.length : 0 };
        libShow('table', 'shïp'); await wait(300);
        o.lib = { rows: document.querySelectorAll('#library table:not(.fields) > tbody > tr').length, cols: document.querySelectorAll('#library thead th').length, types: libTables().length };
        libShow('table', 'mïsn'); await wait(300);
        o.notes.lib = document.querySelectorAll('#library .fieldsBox .fieldNote').length;
        o.notes.flags = [...document.querySelectorAll('#library .fieldsBox .fieldNote b')].filter(b => /^0x/.test(b.textContent)).length;
        libShow('text'); await wait(50);
        o.lib.descs = document.querySelectorAll('#library details.libItem').length;
        o.lib.role = libRole('PICT', 10000).replace(/<[^>]*>/g, '');
        libShow('pict'); await until(() => document.querySelector('#library figure canvas'), 6000);
        o.lib.pict = document.querySelectorAll('#library figure canvas').length;
        libShow('snd'); await until(() => document.querySelector('#library button[data-lib-play]'), 30000);
        o.lib.snd = document.querySelectorAll('#library button[data-lib-play]').length;
        // the Ports view: the game against its Nova port, a type's fields, and a changed picture drawn twice
        const port = new Uint8Array(await (await fetch('${PORTS[kind]}')).arrayBuffer());
        await portsWith([{ name: 'port.zip', bytes: port }], 'the port');
        o.ports = { on: PORTS.on, hash: location.hash, types: document.querySelectorAll('#ports .portsSum tbody tr').length, counts: PORTS.cmp && PORTS.cmp.counts };
        document.querySelector('#ports [data-ports-type="shïp"]').click(); await wait(100);
        o.ports.ship = { hash: location.hash, fields: document.querySelectorAll('#ports .portsFields tbody tr').length, ratios: [...document.querySelectorAll('#ports .portsFields td.how')].filter(td => /×/.test(td.textContent)).length };
        portsShow('PICT'); await wait(100);
        const pd = document.querySelector('#ports details'); pd.open = true; await wait(300);
        o.ports.picts = document.querySelectorAll('#ports .portsPicts canvas').length;
        // the battle: a random one of 10 a side, fought and drawn, a ship's panel, and the address opened again
        document.querySelector('#views [data-view=battle]').click();
        await until(() => document.querySelector('#battleSide [data-battle-do="random"]'), 8000);
        const side = document.getElementById('battleSide'), cv = document.getElementById('battleCanvas');
        o.battle = { rows: document.querySelectorAll('#battleRows .shipRow').length, flies: [...side.querySelectorAll('[data-battle="ai"] option')].map(x => x.textContent).join(),
                     nova: side.querySelectorAll('[data-battle="kills"], [data-battle-do="saved"], [data-battle-do="custom"]').length };
        side.querySelector('[data-battle-do="random"]').click();
        o.battle.n = [0, 1].map(i => BATTLE.setup.filter(e => e.side === i).length);
        o.battle.hash = location.hash;
        side.querySelector('[data-battle-do="fight"]').click();
        await until(() => BATTLE.w && BATTLE.w.frame > 200, 20000);
        const w = BATTLE.w, px2 = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let lit2 = 0; for (let k = 0; k < px2.length; k += 4) if (px2[k] + px2[k + 1] + px2[k + 2] > 60) lit2++;
        const one = w && w.ships[0];
        o.battle.fight = { elder: !!(w && w.elder), frame: w ? w.frame : 0, ships: w ? w.ships.length : 0, placed: BATTLE.placed.length, lit: lit2,
                           panel: one ? elderBattleInspect(w, one, true).replace(/<[^>]*>/g, ' ').slice(0, 200) : '', status: (document.getElementById('battleLeft0') || {}).textContent };
        BATTLE.speed = 8; await until(() => BATTLE.w.gone.length > 0 || BATTLE.w.frame > 6000, 60000);
        o.battle.gone = BATTLE.w.gone.length; o.battle.frames = BATTLE.w.frame;
        history.pushState(null, '', '#galaxy'); window.dispatchEvent(new PopStateEvent('popstate')); await wait(300);
        o.after = { lib: LIB.on, app: !document.getElementById('app').hidden, mode: VIEW.mode };
        return o;
      })()`) });
    for (const e of pageErrors(r.console)) fail(`${file}: ${describe(e)}`);
    const o = r.more;
    if (!r.met || !o) { fail(`${file} did not open`); continue; }
    const bad = [];
    if (o.kind !== kind || o.views.join() !== 'map,ships,battle,code,library,ports' || !o.program) bad.push('kind, views or program');
    const po = o.ports || {};
    if (!po.on || po.hash !== '#ports' || !(po.types > 20) || !po.counts || !(po.counts.same > 1000) || !po.ship || po.ship.hash !== '#ports=ship' || !(po.ship.fields > 20) || !(po.ship.ratios >= 3) || po.picts !== 2) bad.push('the Ports view');
    if (o.systems !== systems || !(o.links > systems)) bad.push('systems or links');
    if (!(o.sys.stellars > 0) || o.sys.drawn < o.sys.stellars || !(o.sys.links > 0)) bad.push('Sol');
    if (!o.planet.pict || !o.planet.desc || o.planet.code < 3 || !/stellar=/.test(o.planet.hash)) bad.push('the landing page');
    if (o.ship.rows !== ships || !(o.ship.thumbs > ships / 2) || !(o.ship.lit > 50) || !(o.ship.picts > 0) || !(o.ship.descs > 0)) bad.push('the ships');
    if (!o.code.on || !(o.code.routines > 500)) bad.push('the code');
    if (o.lib.rows !== ships || o.lib.cols < 20 || !(o.lib.types > 10) || !(o.lib.descs > 100) || !/landing picture/.test(o.lib.role) || !(o.lib.pict > 0) || !(o.lib.snd > 0)) bad.push('the Library');
    if (!(o.notes.sys > 10) || !(o.notes.links > 20) || !(o.notes.lib > 50) || o.notes.flags !== (kind === 'ev' ? 8 : 10)) bad.push('the field notes');
    const bt = o.battle || {}, bf = bt.fight || {};
    if (!(bt.rows > 5) || !/,AI type 1,/.test(bt.flies) || bt.nova || (bt.n || []).join() !== '10,10' || !/^#battle&ships=/.test(bt.hash) || !bf.elder || !(bf.frame > 200) || !(bf.ships > 0) || bf.placed !== 20 || !(bf.lit > 100) || !/Shield/.test(bf.panel) || !(bt.gone > 0)) bad.push('the battle');
    if (o.after.lib || !o.after.app || o.after.mode !== 'galaxy') bad.push('Back to the map');
    if (bad.length) fail(`${file}: ${bad.join(', ')}: ${JSON.stringify(o)}`);
    else console.log(`${file}: ${o.kind}, ${o.systems} systems and ${o.links} links, Sol's ${o.sys.stellars} stellars drawn, a landing page with ${o.planet.code} numbers linked to the program, ${o.ship.rows} ships with sprites and pictures, a random battle of ${bt.n.join(' against ')} with ${bt.gone} gone by frame ${bt.frames}, ${o.code.routines} routines, the Library's ${o.lib.types} tables, ${o.lib.descs} descriptions, ${o.lib.pict} pictures and ${o.lib.snd} sounds, the Ports view with ${o.ports.counts.same} records the same as the port's and ${o.ports.counts.differ} changed, and back to the galaxy`);
  }
} finally {
  srv.close();
}
process.exit(fails ? 1 : 0);
