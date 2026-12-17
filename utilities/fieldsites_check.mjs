// js/nova-fieldsites.js: where in the program a record's field is read, the
// line a field note's link rings; and js/nova-program.js's novaOpText, the
// instruction as the Code view shows it.
//
// Held to:
//   - evnova-workbench's tools/fieldtrace.py, written apart from this over
//     Mac 1.1.1's Intel code (otool's disassembly, not mac-ppc.js): every
//     place in the element the two both give for a record's field, in 1.0.10
//     and in 1.1.1's PowerPC half, the same. A type where fieldtrace gives a
//     record offset past the record's end is left out, its reading there
//     not being whole (röid);
//   - fieldtrace's list of the functions that use each place: of the
//     routines a field note links to a line in, in 1.1.1, most are on it
//     (it does not see every use: a place reached by an indexed load, at an
//     element's first byte, or through a pointer handed on), and two bytes
//     off every place, almost none are;
//   - a copy made elsewhere than LoadObjectData (a mission into the
//     missions under way), which fieldtrace does not read: the same routine
//     in 1.0.10 and 1.1.1, compiled apart, copying to the same places;
//   - a record read through the global its handle was kept in: every such
//     global 1.1.1's symbols name, named as a handle (charFileHand), and
//     as many for each type in 1.0.10;
//   - what a routine is handed, a record's place every call to it hands in
//     a register: a register the routine reads as an argument in the other
//     release too, compiled apart;
//   - a whole number copied as a float (Speed ÷ 100, novaFloatCopySource),
//     which fieldtrace does not read: every such place the same in 1.0.10
//     and 1.1.1, compiled apart, and lost when 1.0.10's load of the double
//     is bent to another stack slot;
//   - a field copied on from one array's element into another's (a ship
//     is given its class's InherentAI as it spawns, novaElementCopies): each at
//     the same place in 1.0.10 and 1.1.1;
//   - a link whose routine reads the field nowhere, ringing the call to a routine that
//     reads the field: that routine on fieldtrace's list for the field, far
//     more often than another routine the same one calls;
//   - a table of lists read by one instruction (shän GunPosX to BeamPosX,
//     novaListTables): the links it alone rings the same in 1.0.10 and
//     1.1.1, compiled apart, and none at the read once the shift that
//     spaces its index is bent in 1.0.10's code;
//   - a global kept pointing at an element (dockedPort, novaPointerGlobals)
//     and the fields after a record's text copied into globals (dësc Flags
//     in descFlags, novaTailPlaces): the same in 1.0.10 and 1.1.1, compiled
//     apart, and each lost with one store in 1.0.10's code bent;
//   - a copy broken on purpose: one store's displacement changed in 1.0.10's
//     code, the place read from it must change with it, and a check of the
//     places would fail.
// Every instruction of 1.0.10's code as novaOpText shows it must be mac-ppc's
// text (LLVM's) with only the registers named, and every field note link
// that finds no line is counted.
// Needs python3 and otool (Xcode's command-line tools) for fieldtrace;
// without them that part skips.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { site, ROOT, REF } from './load.mjs';

const S = site();
let fails = 0;
const fail = m => { console.log('FAIL ' + m); fails++; };

const read = (rel, rsrc) => {
  const file = path.join(REF, rel);
  if (!fs.existsSync(file)) return null;
  const src = S.novaArchiveProgram(new Uint8Array(fs.readFileSync(file)));
  return { src, prog: S.novaProgram(src.read(), rsrc ? src.readRsrc() : null) };
};
const R1010 = read('game/EV_Nova_1.0.10.sit', true), R111 = read('game/EV_Nova_1.1.1_for_Mac_OS_X.dmg', false);
if (!R1010 || !R111) { console.log('SKIP: 1.0.10 or 1.1.1 not in reference/'); process.exit(0); }

// ---- fieldtrace's reading of the Intel code
const TRACE = path.join(ROOT, '..', 'evnova-workbench', 'tools', 'fieldtrace.py');
let intel = null;
try {
  intel = new Map(S.NOVA_LOADED_TYPES.map(t => {
    const j = JSON.parse(execFileSync('python3', [TRACE, t, '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
    return [t, new Map(j.pairs.map(p => [p.record, p]))];
  }));
} catch (e) { console.log(`SKIP fieldtrace: ${String(e.message).split('\n')[0]}`); }

if (intel) {
  for (const [v, prog] of [['1.0.10', R1010.prog], ['1.1.1', R111.prog]]) {
    let same = 0, types = 0;
    for (const [type, mine] of S.novaFieldPlaces(prog)) {
      const theirs = intel.get(type), size = S.novaRecordSize(type) || Infinity;
      if (!theirs || [...theirs.keys()].some(rec => rec >= size)) continue;
      types++;
      for (const [rec, p] of mine.places) {
        if (!theirs.has(rec)) continue;
        if (theirs.get(rec).element === p.off) same++;
        else fail(`${v} ${type}: record byte ${rec} goes to element byte ${p.off} here, ${theirs.get(rec).element} by fieldtrace`);
      }
    }
    if (same < 150) fail(`${v}: only ${same} places both give`);
    console.log(`${v}: ${same} places of ${types} types as fieldtrace gives them`);
  }
  // the routines a note's link rings a line in, and as a control the same
  // routines read two bytes off each field's place: fieldtrace sees only
  // some of the routines that use a place (its header gives which it
  // misses), so the test is that many are listed against the control's few.
  // What a routine is handed in a register is left out, since fieldtrace
  // follows no argument, and the handed-in test below checks those reads instead
  const listed = shift => {
    let on = 0, off = 0;
    for (const [type, fields] of Object.entries(S.NOVA_FIELD_NOTES)) {
      const theirs = intel.get(type), t = S.novaFieldPlaces(R111.prog).get(type);
      if (!theirs || !t) continue;
      for (const [field, note] of Object.entries(fields)) {
        const recs = (S.novaLayout(type) || []).filter(f => f.name === field).map(f => f.offset);
        const used = new Set(recs.flatMap(rec => (theirs.get(rec) || { used: [] }).used));
        const places = new Set(recs.map(rec => t.places.get(rec)).filter(Boolean).map(p => p.off + shift));
        if (!used.size || !places.size) continue;
        for (const [name] of note.code) {
          const r = S.novaRoutineNamed(R111.prog, name);
          if (!r || name === 'LoadObjectData') continue;
          // read without what its callers hand it, as fieldtrace reads (it follows no argument)
          if (!S.novaRoutineAccesses(R111.prog, r, true).some(({ a }) => !a.call && a.g === t.g && places.has(a.off))) continue;
          if (used.has(name)) on++; else off++;
        }
      }
    }
    return { on, off };
  };
  const real = listed(0), control = listed(2);
  console.log(`1.1.1: of the routines with a ring from a note's link on one of their lines, ${real.on} are in fieldtrace's list and ${real.off} are missing from it. Two bytes off the places, ${control.on} and ${control.off}`);
  if (real.on < 150 || real.on < 3 * real.off) fail(`1.1.1: too few of the lines found are in routines fieldtrace lists (${real.on} to ${real.off})`);
  if (control.on * 4 > real.on) fail(`1.1.1: two bytes off the places still finds ${control.on} listed routines against ${real.on}, so the match does not come from the places`);

  // a link whose routine reads the field nowhere rings the call to a routine that reads
  // the field: that routine should be on fieldtrace's list for the field,
  // and as a control another routine the same routine calls mostly not
  {
    let on = 0, off = 0, cOn = 0, cOff = 0;
    for (const [type, fields] of Object.entries(S.NOVA_FIELD_NOTES)) {
      const theirs = intel.get(type);
      if (!theirs) continue;
      for (const [field, note] of Object.entries(fields)) {
        const recs = (S.novaLayout(type) || []).filter(f => f.name === field).map(f => f.offset);
        const used = new Set(recs.flatMap(rec => (theirs.get(rec) || { used: [] }).used));
        if (!used.size) continue;
        for (const [name] of note.code) {
          const r = S.novaRoutineNamed(R111.prog, name);
          if (!r) continue;
          const sites = S.novaFieldSites(R111.prog, r, type, field).filter(x => x.via !== undefined);
          if (!sites.length) continue;
          const via = new Set(sites.map(x => x.via));
          for (const v of via) if (used.has(R111.prog.nameOf(R111.prog.routineAt(v)))) on++; else { off++; if (process.env.SHOW_VIA) console.log(`  not listed: ${type} ${field}, ${name} calls ${R111.prog.nameOf(R111.prog.routineAt(v))}`); }
          const other = R111.prog.ops(r).find(o => o.target !== null && o.op && o.op.lk && !via.has(o.target) && !R111.prog.routineAt(o.target).glue);
          if (other) { if (used.has(R111.prog.nameOf(R111.prog.routineAt(other.target)))) cOn++; else cOff++; }
        }
      }
    }
    console.log(`1.1.1: of the routines a call is ringed for, ${on} are on fieldtrace's list for the field and ${off} are missing from it. Another call in the same routine, ${cOn} and ${cOff}`);
    // fieldtrace misses a place reached through a pointer handed on, which is
    // how a called routine is given its element (AdjustedItemMass), so the
    // bar is lower than for a line in the routine itself, and the control is the test
    if (on < 1.5 * off) fail(`1.1.1: too few ringed calls are to a routine on fieldtrace's list (${on} to ${off})`);
    if (cOn * 3 > on) fail(`1.1.1: another call in the same routines is listed ${cOn} times against ${on}, so the match does not come from the reads`);
  }
}

// ---- copies made elsewhere (a mission into the missions under way, a
// shän into its ship's element): fieldtrace does not read them, so each
// is checked against the other release, compiled apart from the same source: the
// same routine copying the same record must give the same places
{
  const byName = prog => {
    const m = new Map();
    for (const [type, list] of S.novaFieldCopies(prog)) for (const c of list) m.set(type + ' ' + prog.nameOf(prog.byStart.get(c.routine)), c);
    return m;
  };
  const a = byName(R1010.prog), b = byName(R111.prog);
  let same = 0, routines = 0;
  for (const [key, c] of b) {
    const old = a.get(key);
    if (!old) continue;
    routines++;
    for (const [rec, p] of c.places) {
      if (!old.places.has(rec)) continue;
      if (old.places.get(rec).off === p.off) same++;
      else fail(`${key}: record byte ${rec} copied to byte ${p.off} in 1.1.1, ${old.places.get(rec).off} in 1.0.10`);
    }
  }
  console.log(`copies elsewhere: ${same} places the same in 1.0.10 and 1.1.1, over ${routines} routines both name`);
  if (same < 30) fail(`copies elsewhere: only ${same} places compared`);
}

// ---- the globals a record's handle is kept in
{
  // 1.1.1 has names for its globals: each found must be a handle's (charFileHand),
  // not a value stored where a request found nothing (playerKills)
  const g111 = S.novaHandleGlobals(R111.prog), g1010 = S.novaHandleGlobals(R1010.prog);
  let named = 0;
  for (const [t, gs] of g111) for (const g of gs) {
    const name = R111.prog.globalAt(parseInt(g));
    if (name && /Hand(le)?$/.test(name)) named++;
    else fail(`1.1.1: ${t}'s handle kept in ${g}, named ${name}`);
  }
  for (const [t, gs] of g111) if (g1010.has(t) && g1010.get(t).size !== gs.size) fail(`${t}: ${gs.size} handle globals in 1.1.1, ${g1010.get(t).size} in 1.0.10`);
  if (!g111.has('chär') || !g1010.has('chär')) fail('chär: no handle global found');
  console.log(`handles kept: ${named} globals in 1.1.1, each named as a handle, for ${g111.size} types, and ${g1010.size} types in 1.0.10`);
  if (named < 20) fail(`handles kept: only ${named} found`);
}

// ---- float copies (a whole number turned into a float, Speed ÷ 100): each
// place the same in 1.0.10 and 1.1.1, compiled apart; and 1.0.10 bent, the
// load of shïp Maneuver's double moved to another stack slot, must lose it
{
  const floats = prog => { const out = new Map(); for (const [t, x] of S.novaFieldPlaces(prog)) for (const [rec, p] of x.places) if (p.float) out.set(`${t}@${rec}`, p); return out; };
  const a = floats(R1010.prog), b = floats(R111.prog), keys = new Set([...a.keys(), ...b.keys()]);
  const differ = [...keys].filter(k => !a.get(k) || !b.get(k) || a.get(k).off !== b.get(k).off);
  if (keys.size < 10) fail(`only ${keys.size} float copies found`);
  for (const k of differ.slice(0, 5)) fail(`float copy ${k}: element byte ${a.get(k) && a.get(k).off} in 1.0.10, ${b.get(k) && b.get(k).off} in 1.1.1`);
  const man = a.get('shïp@8');
  if (!man) fail('1.0.10: shïp Maneuver has no float copy');
  else {
    const prog = R1010.prog, ops = prog.ops(prog.routineAt(man.addr)), i = ops.findIndex(o => o.addr === man.addr);
    const lfd = ops.slice(Math.max(0, i - 12), i).reverse().find(o => o.op && o.op.mn === 'lfd' && o.op.ra === 1);
    const bytes = R1010.src.read(), want = lfd && lfd.word, prev = lfd && ops[ops.indexOf(lfd) - 1].word;
    let at = -1;
    for (let k = 4; want !== undefined && k + 4 <= bytes.length; k += 2)
      if (((bytes[k] << 24) | (bytes[k + 1] << 16) | (bytes[k + 2] << 8) | bytes[k + 3]) >>> 0 === want && (((bytes[k - 4] << 24) | (bytes[k - 3] << 16) | (bytes[k - 2] << 8) | bytes[k - 1]) >>> 0) === prev) { at = k; break; }
    if (at < 0) fail('1.0.10: the load of shïp Maneuver\'s double not found in the bytes');
    else {
      const bent = bytes.slice();
      bent[at + 3] = (bent[at + 3] + 8) & 255;                    // lfd f0, 2448(r1) -> 2456(r1)
      const p2 = S.novaFieldPlaces(S.novaProgram(bent, R1010.src.readRsrc())).get('shïp').places.get(8);
      if (p2) fail(`1.0.10 bent: shïp Maneuver still placed at element byte ${p2.off} from another stack slot`);
      else console.log(`float copies: ${keys.size - differ.length} of ${keys.size} places the same in 1.0.10 and 1.1.1, and the bent load of shïp Maneuver gives none`);
    }
  }
}

// ---- copies of one array's elements into another's (a ship's spawn from its
// class): each place the same in 1.0.10 and 1.1.1, compiled apart
{
  const flat = prog => { const out = new Map(); for (const [t, list] of S.novaElementCopies(prog)) for (const c of list) for (const [rec, p] of c.places) { const k = `${t}@${rec}`; if (!out.has(k)) out.set(k, new Set()); out.get(k).add(p.off); } return out; };
  const a = flat(R1010.prog), b = flat(R111.prog), keys = [...new Set([...a.keys(), ...b.keys()])];
  const same = keys.filter(k => a.has(k) && b.has(k) && [...a.get(k)].some(o => b.get(k).has(o))).length;
  const both = keys.filter(k => a.has(k) && b.has(k)).length;
  console.log(`element copies: ${keys.length} fields copied on into another array, ${both} in both releases, ${same} of those at a place the same in both`);
  if (both < 3 || same < both) fail(`element copies: ${same} of the ${both} found in both releases at the same place`);
}

// ---- a store broken on purpose
{
  const prog = R1010.prog, t = S.novaFieldPlaces(prog).get('spöb'), p = t && t.places.get(6);
  if (!p) fail('1.0.10: spöb Flags (record byte 6) has no place');
  else {
    // the store after the read: the first stw within a few instructions
    const r = prog.routineAt(p.addr), ops = prog.ops(r), i = ops.findIndex(o => o.addr === p.addr);
    const st = ops.slice(i, i + 8).find(o => o.op && o.op.mn === 'stw' && o.op.d === p.off);
    const bytes = R1010.src.read(), want = st && st.word;
    let at = -1;
    for (let k = 0; want !== undefined && k + 4 <= bytes.length; k += 2) {
      if (((bytes[k] << 24) | (bytes[k + 1] << 16) | (bytes[k + 2] << 8) | bytes[k + 3]) >>> 0 !== want) continue;
      // the word, where it sits among the words read before it
      const prev = ops[ops.indexOf(st) - 1].word;
      if ((((bytes[k - 4] << 24) | (bytes[k - 3] << 16) | (bytes[k - 2] << 8) | bytes[k - 1]) >>> 0) === prev) { at = k; break; }
    }
    if (at < 0) fail('1.0.10: the store of spöb Flags not found in the bytes');
    else {
      const bent = bytes.slice();
      bent[at + 3] = (bent[at + 3] + 4) & 255;                    // stw r4, 48(r3) -> 52(r3)
      const prog2 = S.novaProgram(bent, R1010.src.readRsrc()), p2 = S.novaFieldPlaces(prog2).get('spöb').places.get(6);
      if (!p2 || p2.off === p.off) fail(`1.0.10 bent: spöb Flags still read at element byte ${p.off}`);
      else console.log(`1.0.10 bent: spöb Flags moved from element byte ${p.off} to ${p2.off}, as the changed store has it`);
    }
  }
}

// ---- a list copied in a counted loop (novaLoopCount): every place
// LoadObjectData gives the same in 1.0.10 and 1.1.1, whose loops are counted
// in different ways (a counter compared, the count register), and with
// 1.0.10's count for sÿst DudeTypes bent from 8 to 5, its entries 5 to 7
// have no place
{
  const all = prog => new Map([...S.novaFieldPlaces(prog)].flatMap(([t, x]) => [...x.places].map(([rec, p]) => [`${t}@${rec}`, p.off])));
  const a = all(R1010.prog), b = all(R111.prog), keys = new Set([...a.keys(), ...b.keys()]);
  const differ = [...keys].filter(k => a.get(k) !== b.get(k));
  for (const k of differ.slice(0, 5)) fail(`places: ${k} at ${a.get(k)} in 1.0.10 and ${b.get(k)} in 1.1.1`);
  const dude = [68, 70, 72, 74, 76, 78, 80, 82].filter(rec => b.has(`sÿst@${rec}`)).length;
  if (dude < 8) fail(`places: only ${dude} of sÿst DudeTypes' 8 entries placed in 1.1.1`);
  const prog = R1010.prog, ops = prog.ops(S.novaRoutineNamed(prog, 'LoadObjectData'));
  const first = ops.findIndex(o => o.addr === prog.fieldPlaces.get('sÿst').places.get(68).addr);
  const cmp = ops.slice(first, first + 60).find(o => o.op && o.op.mn === 'cmpwi' && o.op.imm === 8);
  // the compare found among the bytes by it and the six words before it, since a
  // counter's extension and compare (extsh r0, r20; cmpwi r0, 8) recur elsewhere
  const bytes = R1010.src.read(), c = cmp ? ops.indexOf(cmp) : -1, words = c > 6 ? ops.slice(c - 6, c + 1).map(o => o.word) : null;
  const at32 = k => ((bytes[k] << 24) | (bytes[k + 1] << 16) | (bytes[k + 2] << 8) | bytes[k + 3]) >>> 0;
  let at = -1;
  for (let k = 24; words && k + 4 <= bytes.length; k += 2) if (words.every((w, j) => at32(k + (j - 6) * 4) === w)) { at = k; break; }
  if (at < 0) fail('places: the compare that counts sÿst DudeTypes\' loop not found in 1.0.10\'s bytes');
  else {
    const bent = bytes.slice();
    bent[at + 3] = 5;                                             // cmpwi r0, 8 -> 5
    const p = S.novaFieldPlaces(S.novaProgram(bent, R1010.src.readRsrc())).get('sÿst').places;
    const kept = [68, 70, 72, 74, 76, 78, 80, 82].filter(rec => p.has(rec)).length;
    if (kept !== 5) fail(`places bent, a count of 5 in sÿst DudeTypes' loop at ${S.hex(cmp.addr)}, and ${kept} entries placed`);
    else console.log(`places: ${b.size} in both releases the same, and with 1.0.10's loop for sÿst DudeTypes counted to 5, 5 of its 8 entries placed`);
  }
}

// ---- places the loader makes from a field (novaMadePlaces, sÿst DudeTypes'
// fleets): the same in 1.0.10 and 1.1.1, and with 1.0.10's store into fleets
// made to store r1, DudeTypes has none
{
  const made = prog => [...S.novaMadePlaces(prog)].flatMap(([t, m]) => [...m].map(([f, x]) => `${t} ${f} ${[...x.offs].sort((p, q) => p - q).join(',')}`)).sort().join('; ');
  const a = made(R1010.prog), b = made(R111.prog);
  if (a !== b || !b.includes('sÿst DudeTypes')) fail(`made places: ${a} in 1.0.10, ${b} in 1.1.1`);
  const prog = R1010.prog, ops = prog.ops(S.novaRoutineNamed(prog, 'LoadObjectData')), g = S.novaFieldPlaces(prog).get('sÿst').g, first = Math.min(...S.novaMadePlaces(prog).get('sÿst').get('DudeTypes').offs);
  const acc = new Map();
  S.novaArrayAccesses(prog, ops, (o, i, x) => acc.set(i, x));
  const k = [...acc].find(([, x]) => !x.call && !x.load && x.g === g && x.off === first);
  const c = k ? k[0] : -1, words = c > 6 ? ops.slice(c - 6, c + 1).map(o => o.word) : null, bytes = R1010.src.read();
  const at32 = j => ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
  let at = -1;
  for (let j = 24; words && j + 4 <= bytes.length; j += 2) if (words.every((w, n) => at32(j + (n - 6) * 4) === w)) { at = j; break; }
  if (at < 0) fail('made places: the store into fleets not found in 1.0.10\'s bytes');
  else {
    const bent = bytes.slice(), w = ((words[6] & ~(31 << 21)) | (1 << 21)) >>> 0;
    bent[at] = w >>> 24; bent[at + 1] = (w >>> 16) & 255; bent[at + 2] = (w >>> 8) & 255; bent[at + 3] = w & 255;
    const m = S.novaMadePlaces(S.novaProgram(bent, R1010.src.readRsrc())).get('sÿst');
    if (m && m.has('DudeTypes')) fail(`made places bent, ${S.hex(ops[c].addr)} made to store r1, and DudeTypes still has made places`);
    else console.log(`made places: ${b.split('; ').length} fields in both releases the same, and with ${S.hex(ops[c].addr)} made to store r1, DudeTypes has none`);
  }
}

// ---- a table of lists (novaListTables): a read by an index that moves by
// the lists' spacing rings each list in the table from its place. The links
// it alone rings must be the same in 1.0.10 and 1.1.1, compiled apart, and
// with one shift of an index in 1.0.10 bent a bit further, the read it
// leads to must ring nothing by the table
{
  // (type field routine) -> the addresses rung by the table alone
  const tableRings = prog => {
    const out = new Map();
    for (const [type, fields] of Object.entries(S.NOVA_FIELD_NOTES)) for (const [field, note] of Object.entries(fields)) {
      const kept = S.novaFieldHit(prog, type, field);
      if (!kept) continue;
      for (const [name] of note.code) {
        const r = S.novaRoutineNamed(prog, name);
        if (!r) continue;
        const at = S.novaRoutineAccesses(prog, r).filter(({ a }) => !a.call && a.step && kept.hit(a.g, a.off, a.step, a.reach) && !kept.hit(a.g, a.off)).map(x => x.addr);
        if (at.length) out.set(`${type} ${field} ${name}`, at);
      }
    }
    return out;
  };
  const a = tableRings(R1010.prog), b = tableRings(R111.prog);
  for (const k of a.keys()) if (!b.has(k)) fail(`table of lists: ${k} rung in 1.0.10 alone`);
  for (const k of b.keys()) if (!a.has(k)) fail(`table of lists: ${k} rung in 1.1.1 alone`);
  if (b.size < 20) fail(`table of lists: only ${b.size} links rung by it in 1.1.1`);
  console.log(`table of lists: ${a.size} links rung by it alone in 1.0.10, ${b.size} in 1.1.1`);
  // bent: the shift nearest before a shän TurretPosX read in ModifyShotStartPosition2
  const key = 'shän TurretPosX ModifyShotStartPosition2', read = a.get(key) && a.get(key)[0];
  if (!read) fail(`table of lists: ${key} not rung in 1.0.10`);
  else {
    const prog = R1010.prog, ops = prog.ops(prog.routineAt(read)), i = ops.findIndex(o => o.addr === read);
    const sh = ops.slice(Math.max(0, i - 40), i).reverse().find(o => o.op && o.op.mn === 'slwi');
    const bytes = R1010.src.read(), word = sh && sh.word, prev = sh && ops[ops.indexOf(sh) - 1].word;
    const at32 = k => ((bytes[k] << 24) | (bytes[k + 1] << 16) | (bytes[k + 2] << 8) | bytes[k + 3]) >>> 0;
    let at = -1;
    for (let k = 4; word !== undefined && k + 4 <= bytes.length; k += 2) if (at32(k) === word && at32(k - 4) === prev) { at = k; break; }
    if (at < 0) fail('table of lists: the shift before the read not found in the bytes');
    else {
      // slwi rA, rS, n is rlwinm rA, rS, n, 0, 31 - n, here shifted one more
      const n = sh.op.sh + 1, bent = bytes.slice();
      const w = ((word & ~(31 << 11) & ~(31 << 1)) | (n << 11) | ((31 - n) << 1)) >>> 0;
      bent[at] = w >>> 24; bent[at + 1] = (w >>> 16) & 255; bent[at + 2] = (w >>> 8) & 255; bent[at + 3] = w & 255;
      const still = tableRings(S.novaProgram(bent, R1010.src.readRsrc())).get(key) || [];
      if (still.includes(read)) fail(`table of lists bent, ${S.hex(sh.addr)} shifted by ${n}, and ${S.hex(read)} still rings ${key}`);
      else console.log(`table of lists bent, ${S.hex(sh.addr)} shifted by ${n}, and ${S.hex(read)} rings shän TurretPosX no more`);
    }
  }
}

// ---- a global kept pointing at an element (novaPointerGlobals) and the
// fields after a record's text copied into globals (novaTailPlaces): the
// same in 1.0.10 and 1.1.1, compiled apart, each 1.1.1 global named for what
// it has, and a store bent in 1.0.10's code loses the field's place
{
  // the first store in a routine that pick accepts, its word changed by bend
  // (by default its displacement moved by 2)
  const bendStore = (prog, src, routine, pick, bend = w => ((w & ~0xffff) | ((w + 2) & 0xffff)) >>> 0) => {
    const r = S.novaRoutineNamed(prog, routine), ops = r ? prog.ops(r) : [];
    const acc = r ? new Map(S.novaRoutineAccesses(prog, r).map(x => [x.addr, x.a])) : new Map();
    const st = ops.find(o => o.op && acc.has(o.addr) && pick(o, acc.get(o.addr)));
    const bytes = src.read(), word = st && st.word, prev = st && ops[ops.indexOf(st) - 1].word;
    const at32 = k => ((bytes[k] << 24) | (bytes[k + 1] << 16) | (bytes[k + 2] << 8) | bytes[k + 3]) >>> 0;
    for (let k = 4; word !== undefined && k + 4 <= bytes.length; k += 2) if (at32(k) === word && at32(k - 4) === prev) {
      const bent = bytes.slice();
      const w = bend(word);
      bent[k] = w >>> 24; bent[k + 1] = (w >>> 16) & 255; bent[k + 2] = (w >>> 8) & 255; bent[k + 3] = w & 255;
      return { prog: S.novaProgram(bent, src.readRsrc()), addr: st.addr };
    }
    return null;
  };
  const ptr = prog => [...S.novaPointerGlobals(prog).values()].map(g => [...S.novaFieldPlaces(prog)].find(([, x]) => x.g === g)).map(x => x && x[0]);
  const p1010 = ptr(R1010.prog), p111 = ptr(R111.prog);
  const names111 = [...S.novaPointerGlobals(R111.prog).keys()].map(g => R111.prog.globalAt(parseInt(g)));
  if (p111.join() !== p1010.join() || !p111.length) fail(`pointer globals to ${p1010.join(', ')} in 1.0.10, and to ${p111.join(', ')} in 1.1.1`);
  else console.log(`pointer globals: ${p111.length} in each release, to ${p111.join(', ')}'s array, in 1.1.1 ${names111.join(', ')}`);
  // bent: the store to the pointer global in HandlePlayerDockRequest made to
  // store r1, the stack's place, in place of the stellar. One store of
  // something else must be enough to read no element through the global
  const pg = [...S.novaPointerGlobals(R1010.prog).keys()][0];
  const pb = pg && bendStore(R1010.prog, R1010.src, 'HandlePlayerDockRequest', (o, a) => o.op.mn === 'stw' && !a.load && a.g === pg.replace(/:1$/, ':0') && a.off === 0,
    w => ((w & ~(31 << 21)) | (1 << 21)) >>> 0);
  if (!pb) fail('pointer globals: the store to the global not found in 1.0.10\'s HandlePlayerDockRequest');
  else if (S.novaPointerGlobals(pb.prog).has(pg)) fail(`pointer globals bent, ${S.hex(pb.addr)} made to store r1, and the global is still read as an element`);
  else console.log(`pointer globals bent, ${S.hex(pb.addr)} made to store r1, and the global is read as an element no more`);

  const tails = prog => [...S.novaTailPlaces(prog)].flatMap(([t, m]) => [...m.keys()].map(f => `${t} ${f}`)).join(', ');
  const t1010 = tails(R1010.prog), t111 = tails(R111.prog);
  if (t1010 !== t111 || !t111.includes('dësc Flags')) fail(`the fields after the text are ${t1010} in 1.0.10 and ${t111} in 1.1.1`);
  else {
    const named = [...S.novaTailPlaces(R111.prog).get('dësc')].map(([f, p]) => `${f} in ${R111.prog.globalAt(parseInt(p.g))}`);
    console.log(`the fields after the text are ${t111} in both releases, in 1.1.1 ${named.join(', ')}`);
  }
  // bent: the first store of dësc Flags' high byte in 1.0.10 moved two bytes
  const fg = (S.novaTailPlaces(R1010.prog).get('dësc') || new Map()).get('Flags');
  const tb = fg && bendStore(R1010.prog, R1010.src, 'LoadDescription', (o, a) => o.op.mn === 'sth' && !a.load && a.g === fg.g && a.off === fg.off);
  if (!tb) fail('the store of dësc Flags was not found in 1.0.10\'s bytes');
  else if ((S.novaTailPlaces(tb.prog).get('dësc') || new Map()).has('Flags')) fail(`fields after the text bent, ${S.hex(tb.addr)} moved two bytes, and dësc Flags still has a place`);
  else console.log(`fields after the text bent, ${S.hex(tb.addr)} moved two bytes, and dësc Flags has no place`);
}

// ---- the instruction as shown: LLVM's text with the registers named
{
  const prog = R1010.prog;
  let n = 0, bad = 0;
  for (const r of prog.routines) {
    if (r.glue) continue;
    for (const o of prog.ops(r)) {
      if (!o.op || o.op.branch) continue;
      n++;
      const plain = S.novaOpText(o).replace(/\b[rf](\d+)\b/g, '$1').replace(/\bcr(\d)\b/g, '$1');
      if (plain !== o.op.text && bad++ < 5) fail(`${S.hex(o.addr)}: shown as ${S.novaOpText(o)}, LLVM's ${o.op.text}`);
    }
  }
  console.log(`1.0.10: ${n} instructions shown as LLVM spells them, registers named`);
}

// ---- how many note links find their line
for (const [v, prog] of [['1.0.10', R1010.prog], ['1.1.1', R111.prog]]) {
  let links = 0, found = 0;
  for (const [type, fields] of Object.entries(S.NOVA_FIELD_NOTES)) for (const [field, note] of Object.entries(fields)) for (const [name] of note.code) {
    const r = S.novaRoutineNamed(prog, name);
    if (!r) continue;
    links++;
    if (S.novaFieldSites(prog, r, type, field).length) found++;
  }
  console.log(`${v}: ${found} of ${links} links in the notes on fields with a ring on the line where the field is read`);
}

// ---- what a routine is handed: the releases, compiled apart, match on
// which registers of which routines a record's place is handed in
{
  const handed = prog => {
    const out = new Map();
    for (const fields of Object.values(S.NOVA_FIELD_NOTES)) for (const note of Object.values(fields)) for (const [name] of note.code) {
      const r = S.novaRoutineNamed(prog, name), h = r && S.novaHandedIn(prog, r);
      if (h) out.set(name, [...h.keys()].join(','));
    }
    return out;
  };
  const a = handed(R1010.prog), b = handed(R111.prog);
  let same = 0;
  for (const [name, regs] of b) if (a.has(name) && a.get(name) === regs) same++;
  // a register handed in, in either release, the routine reads as an argument in the other too
  for (const [mine, other, v, w] of [[a, R111.prog, '1.0.10', '1.1.1'], [b, R1010.prog, '1.1.1', '1.0.10']]) for (const [name, regs] of mine) {
    const r = S.novaRoutineNamed(other, name);
    if (!r) continue;
    const used = S.novaArgsRead(other, r);
    for (const reg of regs.split(',')) if (!used.has(+reg)) fail(`${name}: handed a record's place in r${reg} in ${v}, an argument it lacks in ${w}`);
  }
  console.log(`handed in: ${same} cited routines handed a record's place in the same registers in 1.0.10 and 1.1.1 (${a.size} and ${b.size} in all), each register an argument in both`);
  if (same < 10) fail(`handed in: only ${same} matching routines`);
}

if (fails) { console.log(`${fails} failed`); process.exit(1); }
console.log('ok');
