// The field notes in js/nova-fields.js, each checked against the program they were
// read from: every field is in its type's table, and every routine a note
// cites is a function named in Mac 1.1.1's Intel code, at that address
// (`nm`, over reference/'s copy of the program), and every routine the rest
// of the code's comments cite has the place they give in it. A routine named
// wrongly, or at another address, fails; that is first shown on a routine
// moved on purpose.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { site, ROOT, REF, RELEASES, haveRelease, openRelease } from './load.mjs';

const S = site();
let fails = 0;
const fail = m => { console.log('FAIL ' + m); fails++; };
const PROG = path.join(REF, 'unpacked/game/EV_Nova_1.1.1_for_Mac_OS_X/EV Nova/EV Nova.app/Contents/MacOS/EV Nova');
if (!fs.existsSync(PROG)) { console.log('SKIP: no Mac 1.1.1 program in reference/unpacked'); process.exit(0); }
const syms = new Map();
for (const line of execFileSync('nm', ['-arch', 'i386', PROG], { maxBuffer: 1 << 26 }).toString().split('\n')) {
  const p = line.trim().split(/\s+/);
  if (p.length === 3 && /^[tT]$/.test(p[1])) syms.set(p[2].replace(/^_/, ''), parseInt(p[0], 16));
}
const held = (name, at) => syms.get(name) === at;
if (!held('ApplyGravity', 0x7c5a) || held('ApplyGravity', 0x7c5b) || held('NoSuchRoutine', 0x7c5a)) fail('no difference in the symbol test between a right routine and a wrong one');

let notes = 0, cites = 0;
for (const [type, fields] of Object.entries(S.NOVA_FIELD_NOTES)) {
  const table = S.NOVA_RECORDS[type];
  if (!table) { fail(`${type}: no record table`); continue; }
  for (const [field, n] of Object.entries(fields)) {
    notes++;
    if (!table.some(f => f[0] === field)) fail(`${type} ${field}: not a field of its table`);
    if (!n.note || !n.code || !n.code.length) fail(`${type} ${field}: a note with no routine`);
    if ('bible' in n && (typeof n.bible !== 'string' || !n.bible)) fail(`${type} ${field}: a bible line with no words`);
    for (const [name, at] of n.code || []) {
      cites++;
      if (!held(name, at)) fail(`${type} ${field}: ${name} is ${syms.has(name) ? 'at 0x' + syms.get(name).toString(16) : 'not a routine'} in the program, not 0x${at.toString(16)}`);
    }
  }
}
console.log(`${notes} notes on fields, ${cites} routines cited, each a routine of Mac 1.1.1 at its address`);

// The rest of the site's code cites routines in its comments as a name and an
// address ("HandleShip 0x33581", "LoadObjectData (0x79285)", "DamageShip's
// reactions (0x3b3f3", the address on the next line or not), the routine's
// start or a place in it: each name must be a routine of 1.1.1, and the address inside
// it, before the next routine's start. A citation such as Flags 0x0008 is not a routine's.
const starts = [...new Set(syms.values())].sort((a, b) => a - b);
const inside = (name, at) => { const st = syms.get(name), next = starts.find(v => v > st); return at >= st && (next === undefined || at < next); };
if (!inside('ShipsShareParent', 0x7926) || !inside('ShipsShareParent', 0x7990) || inside('ShipsShareParent', 0x7923) || inside('ShipsShareParent', 0x79c2)) fail('no difference in the place test between a place in a routine and one outside it');
let places = 0;
// The nova-elder files cite Escape Velocity's and EV Override's programs, which elder_fields_check and elder_fight_check read.
for (const f of fs.readdirSync(path.join(ROOT, 'js')).filter(f => /^nova-.*\.js$/.test(f) && f !== 'nova-fields.js' && !/^nova-elder-/.test(f))) {
  const text = fs.readFileSync(path.join(ROOT, 'js', f), 'utf8').replace(/\n[\s*\/]*(?=0x[0-9a-f]{3,6}\b)/g, ' ');
  for (const m of text.matchAll(/\b([A-Z][A-Za-z0-9]+)(?: |(?:'s\b[^()]{0,60}?)? \()(0x[0-9a-f]{3,6})\b/g)) {
    if (!syms.has(m[1])) continue;
    places++;
    if (!inside(m[1], parseInt(m[2], 16))) fail(`js/${f}: ${m[1]} ${m[2]} is not in it (it is 0x${syms.get(m[1]).toString(16)} on)`);
  }
}
console.log(`${places} routines the rest of the code cites, each a place in a routine of Mac 1.1.1`);

// Each note has its few words (NOVA_FIELD_SHORT), and no few words stand for a note that is not there.
for (const [type, fields] of Object.entries(S.NOVA_FIELD_NOTES)) for (const field of Object.keys(fields)) {
  const w = S.novaFieldShort(type, field);
  if (typeof w !== 'string' || !w) fail(`${type} ${field}: a note with no few words`);
  else if (w.split(/\s+/).length > 8) fail(`${type} ${field}: "${w}" is more than a few words`);
}
for (const [type, fields] of Object.entries(S.NOVA_FIELD_SHORT)) for (const field of Object.keys(fields))
  if (!S.novaFieldNote(type, field)) fail(`${type} ${field}: few words with no note`);

// The fields nova-bits.js reads are those whose note calls them a test of control bits or control bits set.
const bitFields = new Map();
for (const [type, , fields] of S.NOVA_BIT_SOURCES) for (const [field, how] of fields) if (how !== 'desc') bitFields.set(`${type} ${field}`, how);
for (const [type, fields] of Object.entries(S.NOVA_FIELD_NOTES)) for (const [field, n] of Object.entries(fields)) {
  const how = /^A test of control bits/.test(n.note) ? 'test' : /^Control bits set/.test(n.note) ? 'set' : null, k = `${type} ${field}`;
  if (how && bitFields.get(k) !== how) fail(`${k}: its note calls it a ${how === 'test' ? 'test' : 'set expression'}, and nova-bits.js reads it ${bitFields.has(k) ? 'as a ' + bitFields.get(k) : 'not at all'}`);
  if (!how && bitFields.has(k)) fail(`${k}: nova-bits.js reads it as a ${bitFields.get(k)}, and its note calls it neither`);
}
for (const k of bitFields.keys()) { const [type, field] = k.split(' '); if (!S.novaFieldNote(type, field)) fail(`${k}: nova-bits.js reads it, and it has no note`); }
console.log(`${bitFields.size} fields of control bits, each as its note has it`);

// Every reading (NOVA_FIELD_READS) run over every record of its type in every
// release: each must give words, for a field in its table. What the shipped
// records come to is counted where it is worth knowing: codes the program reads
// as never offered or as where the mission is accepted, records named that are
// not in the files, and flag bits with no use found.
const WATCH = /never offered|where it is accepted|not in the files|no use found|no landing finishes it|no such string|hangs the game|nothing reads it/;
let reads = 0;
for (const [type, fields] of Object.entries(S.NOVA_FIELD_READS)) for (const field of Object.keys(fields))
  if (!S.NOVA_RECORDS[type].some(f => f[0] === field)) fail(`${type} ${field}: a reading for a field not in its table`);
for (const v of Object.keys(RELEASES)) {
  if (!haveRelease(v)) { console.log(`SKIP ${v}: not in reference/`); continue; }
  const game = openRelease(S, v, null);
  const seen = new Map();
  for (const [type, fields] of Object.entries(S.NOVA_FIELD_READS)) for (const rec of S.novaAll(game, type)) for (const field of Object.keys(fields)) {
    let t;
    try { t = S.novaFieldRead(game, type, field, rec); } catch (e) { fail(`${v} ${type} ${rec.id} ${field}: ${e.message}`); continue; }
    reads++;
    if (typeof t !== 'string' || !t) { fail(`${v} ${type} ${rec.id} ${field}: no words for ${rec[field]}`); continue; }
    const m = WATCH.exec(t);
    if (m) { const k = `${type} ${field}: ${m[0]}`; if (!seen.has(k)) seen.set(k, []); seen.get(k).push(rec.id); }
  }
  for (const [k, ids] of [...seen].sort()) console.log(`  ${v}: ${k} in ${ids.length} (${ids.slice(0, 5).join(', ')}${ids.length > 5 ? ', …' : ''})`);
}
console.log(`${reads} readings of the shipped records, each in words`);

// ---- the notes' source and their sentences' citations. The notes are written
// in the workbench's doc/fields/ and published here by tools/fieldpublish.mjs,
// which fails here while the two differ. Every instruction a sentence cites
// must be in one of the routines its note cites, in Mac 1.1.1's PowerPC code;
// as a control, LoadObjectData's first instruction is not held to be in
// ShipShieldCapacity
{
  const PUB = path.join(ROOT, '..', 'evnova-workbench', 'tools', 'fieldpublish.mjs');
  if (fs.existsSync(PUB)) {
    try { execFileSync('node', [PUB, ROOT, '--check'], { stdio: 'pipe' }); console.log('the notes as the workbench\'s doc/fields/ has them'); }
    catch (e) { fail(String(e.stdout || e.message).trim()); }
  } else console.log('SKIP: no workbench beside the site to check the notes\' source');
  const dmg = path.join(REF, 'game/EV_Nova_1.1.1_for_Mac_OS_X.dmg');
  if (fs.existsSync(dmg)) {
    const prog = S.novaProgram(S.novaArchiveProgram(new Uint8Array(fs.readFileSync(dmg))).read(), null);
    const within = (names, at) => names.some(name => { const r = S.novaRoutineNamed(prog, name); return r && at >= r.start && at < r.end && prog.ops(r).some(o => o.addr === at); });
    const lod = S.novaRoutineNamed(prog, 'LoadObjectData');
    if (!lod || !within(['LoadObjectData'], lod.start) || within(['ShipShieldCapacity'], lod.start)) fail('the control: an instruction found in a routine it is not in, or one missed');
    let cited = 0;
    for (const [type, fields] of Object.entries(S.NOVA_FIELD_NOTES)) for (const [field, n] of Object.entries(fields)) for (const [s, at] of n.parts || []) for (const a of at) {
      cited++;
      if (!within(n.code.map(c => c[0]), a)) fail(`${type} ${field}: "${s.slice(0, 40)}…" cites ${S.hex(a)}, in none of its routines`);
    }
    console.log(`${cited} instructions the notes' sentences cite, each in a routine its note cites`);
  }
}
process.exit(fails ? 1 : 0);
