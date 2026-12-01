/* nova-fieldsites.js -- where in the program a record's field is read.
   =========================================================================

   A field note (nova-fields.js) cites the routines a field was read from;
   this finds the instructions in them that touch it, so the note's link
   can ring the line that reads the field, not the routine's first.

   The program's LoadObjectData copies each record into an element of an
   array field by field, every copy the same shape:
       lha  r4, 20(r3)       the record's byte 20 (r3 the resource's bytes)
       lwz  r3, ...          the array's address
       add  r3, r0, r18      ... plus the element's
       sth  r4, 10(r3)       the element's byte 10
   and a text field by a call with the element's place in r3 and the
   record's in r4, so the copies give each field's place in the element
   (novaFieldPlaces). A routine then reads the field where an instruction
   loads or stores at that place off a register that contains the same
   array's address, plus whatever index, or hands that place to a call
   (novaFieldSites). A record not copied is read through its handle, from
   the call that requested it or from a global the handle was kept in
   (novaHandleGlobals). A routine every call to which hands it an
   element's place in an argument register starts out knowing it
   (novaHandedIn). A whole number copied as a float (Speed, kept ÷ 100)
   is followed back through the conversion (novaFloatCopySource). Copies of
   another shape (lists in a loop, text) give no place, and the link then
   opens the routine with nothing ringed.

   An array is named by the global it is reached through and how many
   loads deep: in 1.0.x the TOC's word for a global (an `lwz rN, k(r2)` the
   reader shows as `data 0x…`) is a static array's address, and a word loaded
   from there an allocated one's; in 1.1.1 the same from the address the
   Mach-O gives (`address of stellarData`), a load the reader labels with
   its global, or a constant that contains a global's address (shipClass's
   is kept in __const as well as reached by name). The record itself is reached the same way, through the
   global its handle is kept in, which distinguishes it from a copy.

   GENERIC TO EV NOVA, NO DOM. LOAD ORDER: after nova-records.js and
   nova-program.js. */

// The records LoadObjectData copies into an array.
const NOVA_LOADED_TYPES = ['spöb', 'sÿst', 'shïp', 'oütf', 'gövt', 'wëap', 'përs', 'crön', 'ränk', 'flët', 'jünk', 'öops', 'düde', 'nëbu', 'röid', 'bööm'];
const NOVA_GET_RESOURCE = /^Get1?(Named|Ind)?Resource$/;
const NOVA_ACCESS_SIZE = { lwz: 4, stw: 4, lha: 2, lhz: 2, sth: 2, lbz: 1, stb: 1, lfs: 4, stfs: 4, lfd: 8, stfd: 8 };

/* Follows, through a routine as it is laid out, which registers hold an
   array's address, and calls each(o, i, access) for a load or store off
   one, access { g, off, size, load, fp, rt }, off the place in the
   element; and for a call, access { call: true, args: [r3, r4, r5, r6] },
   each { g, k } or undefined. A register is followed until it is written
   or a call may have changed it. */
function novaArrayAccesses(prog, ops, each, seed) {
  const at = new Map(seed || []);     // register -> { g: 'global:depth', k: place added }
  const plus = new Map();   // register not an array's -> a constant added to it
  const type = new Map();   // register -> a resource type it contains ('mïsn')
  const kept = new Map();   // a place in memory ('sp@56', or an array's) -> what was stored there
  const scale = new Map();  // register -> the constant an index was multiplied by (mulli), an element's size
  const step = new Map();   // register -> what an index within an element moves by, from its shifts (slwi)
  const macho = prog.kind === 'macho';
  const volatile = [0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].concat(macho ? [2] : []);
  const forget = r => { at.delete(r); plus.delete(r); type.delete(r); scale.delete(r); step.delete(r); };
  const gcd = (x, y) => y ? gcd(y, x % y) : x;
  const placeOf = (ra, d) => ra === 1 ? 'sp@' + d : at.has(ra) ? at.get(ra).g + '@' + (at.get(ra).k + d) : null;
  // Forward branches: what the registers hold is saved at each branch for its
  // target, and at the target taken up again, kept where every way in matches
  // (the way in from the line before only when that line can fall through).
  // A loop's branch back is not followed.
  const saved = new Map();
  let falls = true;
  const join = (into, maps, same) => {
    const keep = new Map([...maps[0]].filter(([r, v]) => maps.every(m => m.has(r) && same(m.get(r), v))));
    into.clear();
    for (const [r, v] of keep) into.set(r, v);
  };
  ops.forEach((o, i) => {
    const op = o.op;
    if (saved.has(o.addr)) {
      const ways = saved.get(o.addr);
      if (falls) ways.push({ at: new Map(at), plus: new Map(plus) });
      join(at, ways.map(w => w.at), (x, y) => x.g === y.g && x.k === y.k);
      join(plus, ways.map(w => w.plus), (x, y) => x === y);
      type.clear();
      saved.delete(o.addr);
    }
    falls = true;
    if (!op) return;
    if (op.branch && !op.lk) {
      const always = !op.conditional || (op.bo & 0x14) === 0x14;
      if (op.disp !== undefined && !op.aa && op.disp > 0) {
        const to = o.addr + op.disp;
        if (!saved.has(to)) saved.set(to, []);
        saved.get(to).push({ at: new Map(at), plus: new Map(plus) });
      }
      if (always) falls = false;
    }
    if (op.branch) {
      if (op.lk) {
        each(o, i, { call: true, args: [3, 4, 5, 6].map(r => at.get(r)) });
        // a resource requested by type, by number or by name: what comes back is its handle, and a load through that its record
        const t = NOVA_GET_RESOURCE.test(o.note || '') ? type.get(3) : undefined;
        if (o.target == null || !novaLeavesRegisters(prog, o.target)) for (const r of volatile) forget(r);
        if (t) at.set(3, { g: `'${t}':0`, k: 0 });
      }
      return;
    }
    if (op.mn === 'stmw' || op.mn === 'lmw') { if (op.mn === 'lmw') for (let r = op.rt; r < 32; r++) forget(r); return; }
    // a load or store at a constant place
    if (op.d !== undefined && op.rt !== undefined) {
      const load = op.mn[0] === 'l', fp = /^(l|st)f/.test(op.mn), size = NOVA_ACCESS_SIZE[op.mn.replace(/u$/, '')], b = at.get(op.ra);
      // a read by an index has its step, and in a counted loop the loop's count (reach)
      const reach = b && b.step ? novaLoopCount(ops, i, i) : 0;
      if (size && b && op.ra !== 1) each(o, i, Object.assign({ g: b.g, off: b.k + op.d, size, load, fp, rt: op.rt, val: load ? undefined : at.get(op.rt) }, b.step ? { step: b.step } : {}, reach ? { reach } : {}));
      // a handle or an array's address put away and fetched again
      const place = op.mn === 'stw' || op.mn === 'lwz' ? placeOf(op.ra, op.d) : null;
      if (!load) { if (place) { if (at.has(op.rt)) kept.set(place, at.get(op.rt)); else kept.delete(place); } return; }
      if (fp) return;
      forget(op.rt);
      if (op.mn !== 'lwz') return;
      if (place && kept.has(place)) at.set(op.rt, kept.get(place));
      else if (macho && o.note && o.note.startsWith('address of ') && o.data !== undefined) at.set(op.rt, { g: hex(o.data) + ':0', k: 0 });
      else if (!macho && op.ra === 2 && o.data !== undefined && !o.pointer && o.text == null && o.target === null) at.set(op.rt, { g: hex(o.data) + ':0', k: 0 });
      else if (macho && !b && o.data !== undefined && o.value === undefined && o.target === null && o.text == null) {
        // a constant holding a named global's address is that global's address
        const w = prog.word(o.data);
        at.set(op.rt, w && prog.globalAt(w) ? { g: hex(w) + ':0', k: 0 } : { g: hex(o.data) + ':1', k: 0 });
      }
      else if (b && b.k === 0 && op.d === 0) { const [g, n] = b.g.split(':'); at.set(op.rt, { g: g + ':' + (+n + 1), k: 0 }); }
      return;
    }
    // a load or store at a register's place (lhax rT, rA, rB)
    if (op.rt !== undefined && op.rb !== undefined && /x$/.test(op.mn)) {
      const load = op.mn[0] === 'l', fp = /^(l|st)f/.test(op.mn), size = NOVA_ACCESS_SIZE[op.mn.replace(/u?x$/, '')];
      const a = at.get(op.ra), b = at.get(op.rb), base = a && !b ? a : b && !a ? b : null, other = a && !b ? op.rb : op.ra;
      if (size && base) each(o, i, { g: base.g, off: base.k + (plus.get(other) || 0), size, load, fp, rt: op.rt });
      if (load && !fp) forget(op.rt);
      return;
    }
    // a move, or one that also compares with 0 (mr. r22, r3 in SetupPortAvailableItems)
    if (op.mn === 'mr' || op.mn === 'mr.') {
      const b = at.get(op.rs), c = plus.get(op.rs), m = scale.get(op.rs), s = step.get(op.rs);
      forget(op.ra);
      if (b) at.set(op.ra, b); else if (c !== undefined) plus.set(op.ra, c);
      if (m) scale.set(op.ra, m);
      if (s) step.set(op.ra, s);
      return;
    }
    if (op.mn === 'mulli') { forget(op.rd); if (op.imm > 0) scale.set(op.rd, op.imm); return; }
    // an index shifted moves by a power of two, times what it moved by before
    if (op.mn === 'slwi') {
      const s = at.has(op.rs) || plus.has(op.rs) ? 0 : (step.get(op.rs) || 1) << op.sh;
      forget(op.ra);
      if (s) step.set(op.ra, s);
      return;
    }
    // an array's address plus an index multiplied by the element's size: the place has the size too (stride)
    if (op.mn === 'add') {
      const a = at.get(op.ra), b = at.get(op.rb), base = a && !b ? a : b && !a ? b : null, other = a && !b ? op.rb : op.ra;
      const k = base ? base.k + (plus.get(other) || 0) : 0, stride = base && (scale.get(other) || base.stride);
      // the step of an index within the element, or with one added before, the greatest step dividing both
      const s = base && step.get(other) ? (base.step ? gcd(base.step, step.get(other)) : step.get(other)) : 0;
      // two indexes added: the greatest step dividing both, where an element's
      // index (a multiple of the element's size) adds whole elements only and
      // gives its size to the sum
      const sideStep = r => step.get(r) || (scale.has(r) ? 0 : 1);
      const t = !a && !b && (step.has(op.ra) || step.has(op.rb)) ? gcd(sideStep(op.ra), sideStep(op.rb)) : 0;
      const m = t && (scale.get(op.ra) || scale.get(op.rb));
      forget(op.rd);
      if (base) at.set(op.rd, Object.assign({ g: base.g, k }, stride ? { stride } : {}, s ? { step: s } : {}));
      if (t) step.set(op.rd, t);
      if (m) scale.set(op.rd, m);
      return;
    }
    // a four-character constant, a resource type
    const quoted = /^'(.{4})'$/.exec(o.note || '');
    if (quoted && (op.mn === 'addi' || op.mn === 'ori')) { const d = op.mn === 'ori' ? op.ra : op.rd; forget(d); type.set(d, quoted[1]); return; }
    if (op.mn === 'addi' && op.ra) {
      const b = at.get(op.ra), c = op.ra === 1 || op.ra === 2 ? undefined : (plus.get(op.ra) || 0) + op.imm;
      const s = b ? b.step : step.get(op.ra);
      forget(op.rd);
      if (b) at.set(op.rd, Object.assign({ g: b.g, k: b.k + op.imm }, s ? { step: s } : {})); else if (c !== undefined) plus.set(op.rd, c);
      if (!b && s) step.set(op.rd, s);
      return;
    }
    // for anything else that writes a register, what it held is dropped
    if (op.rd !== undefined) forget(op.rd);
    else if (op.rs !== undefined && op.ra !== undefined) forget(op.ra);
    else if (op.rt !== undefined && op.mn[0] === 'l') forget(op.rt);
  });
}

/* Where LoadObjectData puts each field of each type it loads:
   Map type -> { g, places: Map record offset -> { off, addr } }, addr the
   instruction that reads the field from the record (or the call that
   copies it). Cached on the program. */
function novaFieldPlaces(prog) {
  if (prog.fieldPlaces) return prog.fieldPlaces;
  const out = new Map();
  prog.fieldPlaces = out;
  const r = novaRoutineNamed(prog, 'LoadObjectData');
  if (!r) return out;
  const ops = prog.ops(r), quoted = new Map(NOVA_LOADED_TYPES.map(t => [`'${t}'`, t]));
  // each type's run: from its first four-character code to the next type's
  const runs = [];
  ops.forEach((o, i) => { const t = quoted.get(o.note); if (t && (!runs.length || runs[runs.length - 1].type !== t)) runs.push({ type: t, from: i }); });
  runs.forEach((run, k) => { run.to = k + 1 < runs.length ? runs[k + 1].from : ops.length; });
  // followed through the whole routine: a global's address kept in r30
  // early serves every type's run
  const access = new Map();
  novaArrayAccesses(prog, ops, (o, i, a) => access.set(i, a));
  for (const run of runs) {
    if (out.has(run.type)) continue;
    const byG = novaCopies(prog, ops, access, run.from, run.to, run.type, null);
    // the array is the one most fields went to
    let best = null;
    for (const [g, m] of byG) if (!best || m.size > best.places.size) best = { g, places: m };
    if (best) out.set(run.type, best);
  }
  return out;
}

/* The copies of a record's fields into arrays in ops[from, to): Map array
   -> Map record offset -> { off, addr }. With rec, the record's
   register name ("'mïsn':1"), only what is read through it; without, in
   LoadObjectData, a load from anything but the array stored to, the stack
   or 1.0.x's TOC. */
function novaCopies(prog, ops, access, from, to, type, rec, limit) {
  const size = limit || novaRecordSize(type) || 0x10000, byG = new Map();
  const put = (g, at, off, addr, call, float) => {
    if (g[0] === "'") return;                                   // a record, not an array
    if (!byG.has(g)) byG.set(g, new Map());
    if (!byG.get(g).has(at)) byG.get(g).set(at, float ? { off, addr, float } : { off, addr, call });
  };
  for (let i = from; i < to; i++) {
    const a = access.get(i);
    if (!a) continue;
    // text: a call with the element's place and the record's
    if (a.call) {
      const [d, s] = a.args;
      if (d && s && d.g !== s.g && (!rec || s.g === rec) && s.k > 0 && s.k < size) put(d.g, s.k, d.k, ops[i].addr, true);
      continue;
    }
    if (a.load) continue;
    if (a.fp) { const at = novaFloatCopySource(prog, ops, access, from, i, a.rt, rec, size); if (at !== undefined) put(a.g, at, a.off, ops[i].addr, false, true); continue; }
    // a store: its value's last write, through extensions and moves, a
    // load at the record's offset (shïp DefaultItems' first, 13 before its store in 1.1.1)
    let reg = a.rt;
    for (let k = i - 1; k >= Math.max(from, i - 16); k--) {
      const p = ops[k].op;
      if (!p) continue;
      const writes = p.rd !== undefined ? p.rd : (p.rs !== undefined && p.ra !== undefined && p.d === undefined) ? p.ra : (p.mn[0] === 'l' ? p.rt : undefined);
      if (writes !== reg) { if (p.branch) break; continue; }
      if (/^(extsh|extsb|mr|clrlwi)$/.test(p.mn)) { reg = p.rs; continue; }
      if (p.mn[0] !== 'l' || p.mn[1] === 'f' || !(NOVA_ACCESS_SIZE[p.mn.replace(/u?x$/, '')] <= a.size)) break;
      // a 2-byte field may be stored widened to 4; a list's entry is read
      // by index, at the place followed to
      const src = access.get(k), at = src && !src.call && src.load ? src.off : rec ? undefined : p.d;
      const fromRecord = rec ? src && src.g === rec : p.ra !== 1 && !(p.ra === 2 && prog.kind !== 'macho') && !(src && src.g === a.g);
      if (fromRecord && at !== undefined && at >= 0 && at < size) {
        put(a.g, at, a.off, ops[k].addr);
        // a list copied in a counted loop: the rest of its entries, at the step of the record's index
        const n = src && src.step > 1 ? novaLoopCount(ops, k, i) : 0;
        if (n > 1) {
          const names = new Map((novaLayout(type) || []).map(f => [f.offset, f.name]));
          for (let e = 1; e < n && names.get(at + e * src.step) === names.get(at); e++) put(a.g, at + e * src.step, a.off + e * src.step, ops[k].addr);
        }
      }
      break;
    }
  }
  // a call's destination may be built from an index the registers do not
  // show the whole of: where it lands on a place a store gives another
  // field, the store's value is the one used
  for (const m of byG.values()) {
    const stored = new Set([...m.values()].filter(p => !p.call).map(p => p.off));
    for (const [at, p] of m) if (p.call && stored.has(p.off)) m.delete(at);
  }
  return byG;
}

/* The number of times a counted loop around ops[from..to] runs, or 0, as
   LoadObjectData copies sÿst DudeTypes and Probs, eight each. Two shapes:
   in 1.1.1 a bdnz after `to` branching back to `from` or before it, and
   before its target the count put in the count register by a constant
   (li r8, 8; mtctr r8); in 1.0.x a counter from 0 (li r20, 0), compared
   with the count before a branch back while under it (cmpwi r20, 8; blt). */
function novaLoopCount(ops, from, to) {
  for (let k = to + 1; k < Math.min(ops.length, to + 80); k++) {
    const op = ops[k].op;
    if (!op || !op.branch) continue;
    // a branch forward is inside the loop's body (or to the compare at its foot); the first branch back closes it
    if (op.lk || op.disp === undefined || op.disp > 0) continue;
    if (op.mn !== 'bdnz') return novaCounterLoop(ops, from, k);
    if (op.disp === undefined || op.aa) return 0;
    const target = ops[k].addr + op.disp, t = ops.findIndex(o => o.addr === target);
    if (t < 0 || t > from) return 0;
    // the count: mtctr rX before the loop, rX set by li
    // the mtctr may sit well before the loop (1.1.1's crön lists, 63 instructions), with nothing between that uses the count register
    for (let m = t - 1; m >= Math.max(0, t - 100); m--) {
      const p = ops[m].op;
      if (p && (p.mn === 'bdnz' || p.mn === 'bdz' || p.mn === 'bctr' || p.mn === 'bctrl' || p.mn === 'mfctr')) return 0;
      if (!p || p.mn !== 'mtctr') continue;
      for (let q = m - 1; q >= Math.max(0, m - 40); q--) {
        const w = ops[q].op;
        if (w && w.mn === 'li' && w.rd === p.rd) return w.imm > 1 ? w.imm : 0;
        if (w && w.rd === p.rd) return 0;
      }
      return 0;
    }
    return 0;
  }
  return 0;
}

// The counter's shape of novaLoopCount: ops[k] a branch back, to a target at
// or before `from`, while cmpwi rX, n found the counter under n (blt) or
// other than n (bne, bf 30), with rX set to 0 before the loop and only added
// 1 to inside it. A compare before the add (1.1.1's SpecialTech copy,
// cmpwi cr7, r8, 2 then addi r8, r8, 1) runs the loop once more.
function novaCounterLoop(ops, from, k) {
  const op = ops[k].op;
  if (!op.conditional || op.disp === undefined || op.disp >= 0 || op.aa) return 0;
  // under n (blt), other than n (bne) or at most n (ble, bf 1, one run more: 1.0.10's flët lists)
  const lt = (op.bi & 3) === 0 && (op.bo & 0x1c) === 0x0c, ne = (op.bi & 3) === 2 && (op.bo & 0x1c) === 0x04;
  const le = (op.bi & 3) === 1 && (op.bo & 0x1c) === 0x04;
  if (!lt && !ne && !le) return 0;
  const t = ops.findIndex(o => o.addr === ops[k].addr + op.disp);
  if (t < 0 || t > from) return 0;
  const cmp = ops.slice(t, k).reverse().find(o => o.op && o.op.mn === 'cmpwi' && (o.op.crf || 0) === op.bi >> 2);
  if (!cmp || !(cmp.op.imm > 1)) return 0;
  // the counter, or the register it was extended or moved from just before (extsh r0, r20)
  const c = ops.indexOf(cmp), ext = ops.slice(Math.max(0, c - 3), c).reverse().find(o => o.op && (o.op.rd === cmp.op.ra || (o.op.ra === cmp.op.ra && o.op.rs !== undefined && o.op.d === undefined)));
  const reg = ext && /^(extsh|mr)$/.test(ext.op.mn) ? ext.op.rs : cmp.op.ra;
  // inside the loop the counter is only added 1 to
  for (let m = t; m < k; m++) {
    const p = ops[m].op;
    if (!p) continue;
    const w = p.rd !== undefined ? p.rd : p.rs !== undefined && p.ra !== undefined && p.d === undefined ? p.ra : p.mn[0] === 'l' ? p.rt : undefined;
    if (w === reg && !(p.mn === 'addi' && p.ra === reg && p.imm === 1)) return 0;
  }
  // before it, set to 0
  for (let m = t - 1; m >= Math.max(0, t - 20); m--) {
    const p = ops[m].op;
    if (!p) continue;
    // the add after the compare and before the branch: the counter compared before it, one run more
    if (p.mn === 'li' && p.rd === reg) return p.imm !== 0 ? 0 : cmp.op.imm + (le ? 1 : 0) + (ops.slice(ops.indexOf(cmp) + 1, k).some(o => o.op && o.op.mn === 'addi' && o.op.rd === reg && o.op.ra === reg) ? 1 : 0);
    if (p.rd === reg) return 0;
  }
  return 0;
}

/* A float stored from a record's whole number (Speed, kept ÷ 100 as a
   float): the float register followed back through the arithmetic to the
   double loaded from the stack, the word stored under it there, and that
   word back to its load from the record, as the compiler turns an integer
   into a float:
       lha   r0, 6(r9)          the record's byte 6
       xoris r0, r0, 0x8000
       stw   r0, 2628(r1)       the low word of 0x43300000 8000xxxx
       lfd   f0, 2624(r1)
       fsub  f0, f0, f31        minus 2^52 + 2^31
       fdiv  f0, f0, f13        ÷ 100
       frsp  f0, f0
       stfs  f0, 64(r11)
   The record offset, or undefined where the chain is not that. */
const NOVA_FLOAT_STEP = { fsub: 1, fadd: 1, fdiv: 1, fmul: 1, fsubs: 1, fadds: 1, fdivs: 1, fmuls: 1, frsp: 1, fmr: 1, fneg: 1, fabs: 1 };
function novaFloatCopySource(prog, ops, access, from, i, freg, rec, size) {
  // the stack slot the float register's value was loaded from, through the
  // arithmetic: a multiply or an add may have the value on either side (1.0.10
  // multiplies 0.1 by it), so each source is tried
  const slotOf = (k, reg, depth) => {
    for (; k >= Math.max(from, i - 16); k--) {
      const p = ops[k].op;
      if (!p) continue;
      if (p.branch) return null;
      if (NOVA_FLOAT_STEP[p.mn] && p.args && p.args[0] === reg) {
        for (const src of p.args.slice(1, p.mn === 'fmul' || p.mn === 'fmuls' || p.mn === 'fadd' || p.mn === 'fadds' ? 3 : 2)) {
          const got = depth < 6 ? slotOf(k - 1, src, depth + 1) : null;
          if (got) return got;
        }
        return null;
      }
      if (p.mn === 'lfd' && p.rt === reg) return p.ra === 1 ? { slot: p.d + 4, k } : null;
      if (p.mn[0] === 'l' && p.mn[1] === 'f' && p.rt === reg) return null;
    }
    return null;
  };
  const found = slotOf(i - 1, freg, 0);
  let k = found ? found.k : 0, slot = found ? found.slot : undefined;
  if (slot === undefined) return undefined;
  let reg;
  for (k--; k >= Math.max(from, i - 30); k--) {
    const p = ops[k].op;
    if (!p) continue;
    if (p.branch) return undefined;
    if (reg === undefined) { if (p.mn === 'stw' && p.ra === 1 && p.d === slot) reg = p.rt; continue; }
    const writes = p.rd !== undefined ? p.rd : (p.rs !== undefined && p.ra !== undefined && p.d === undefined) ? p.ra : (p.mn[0] === 'l' ? p.rt : undefined);
    if (writes !== reg) continue;
    if (/^(extsh|extsb|mr|clrlwi|xoris)$/.test(p.mn)) { reg = p.rs; continue; }
    if (!/^l[hb][az]x?$/.test(p.mn)) return undefined;
    const src = access.get(k), at = src && !src.call && src.load ? src.off : rec ? undefined : p.d;
    const fromRecord = rec ? src && src.g === rec : p.ra !== 1 && !(p.ra === 2 && prog.kind !== 'macho');
    return fromRecord && at !== undefined && at >= 0 && at < size ? at : undefined;
  }
  return undefined;
}

/* Copies of records into arrays elsewhere than LoadObjectData: in each
   routine that requests a resource by type, what is stored into an array
   from the record. Map type -> [{ g, places, routine }]. Cached. */
function novaFieldCopies(prog) {
  if (prog.fieldCopies) return prog.fieldCopies;
  const out = new Map(), loader = novaRoutineNamed(prog, 'LoadObjectData');
  prog.fieldCopies = out;
  for (const r of prog.routines) {
    if (r.glue || (loader && r.start === loader.start)) continue;
    const ops = prog.ops(r);
    if (!ops.some(o => o.target !== null && NOVA_GET_RESOURCE.test(o.note || ''))) continue;
    const types = new Set(ops.map(o => /^'(.{4})'$/.exec(o.note || '')).filter(m => m && NOVA_RECORDS[m[1]]).map(m => m[1]));
    if (!types.size) continue;
    const access = new Map();
    novaArrayAccesses(prog, ops, (o, i, a) => access.set(i, a));
    for (const t of types) {
      for (const [g, places] of novaCopies(prog, ops, access, 0, ops.length, t, `'${t}':1`)) {
        if (places.size < 2) continue;
        if (!out.has(t)) out.set(t, []);
        out.get(t).push({ g, places, routine: r.start });
      }
    }
  }
  return out;
}

/* Copies of an element's fields into another array's elements (a ship in
   flight is given values from its class's element as it spawns): in every
   routine, a store whose value was loaded from a place LoadObjectData gives
   a field. Map type -> [{ g, places: Map record offset -> { off, addr } }],
   one for each other array, keeping only a place where every such store
   matches. Cached. */
function novaElementCopies(prog) {
  if (prog.elementCopies) return prog.elementCopies;
  const out = new Map(), loaded = novaFieldPlaces(prog);
  prog.elementCopies = out;
  const fieldAt = new Map([...loaded].map(([t, x]) => [x.g, { t, rec: new Map([...x.places].map(([rec, p]) => [p.off, rec])) }]));
  const found = new Map();   // type -> g -> rec -> Set of element places
  for (const r of prog.routines) {
    if (r.glue) continue;
    const ops = prog.ops(r), access = new Map();
    novaArrayAccesses(prog, ops, (o, i, a) => access.set(i, a));
    for (const [g, { t, rec }] of fieldAt) {
      for (const [g2, m] of novaCopies(prog, ops, access, 0, ops.length, t, g, 0x10000)) {
        if (g2 === g || fieldAt.has(g2)) continue;
        for (const [elemOff, p] of m) {
          if (!rec.has(elemOff)) continue;
          const byG = found.get(t) || new Map(), byRec = byG.get(g2) || new Map();
          found.set(t, byG); byG.set(g2, byRec);
          if (!byRec.has(rec.get(elemOff))) byRec.set(rec.get(elemOff), new Map());
          byRec.get(rec.get(elemOff)).set(p.off, p.addr);
        }
      }
    }
  }
  for (const [t, byG] of found) for (const [g, byRec] of byG) {
    const places = new Map();
    for (const [rec, offs] of byRec) if (offs.size === 1) { const [[off, addr]] = [...offs]; places.set(rec, { off, addr }); }
    if (places.size) { if (!out.has(t)) out.set(t, []); out.get(t).push({ g, places }); }
  }
  return out;
}

/* The globals a record's handle is kept in: where a routine that requests
   a resource by type stores the handle it receives in a global's first
   word (ActivateCharResource stores the chär it requests by name). A routine
   that loads the handle from there, and the record through it, reads the
   record as surely as the one that requested it. Map type -> Set of the
   globals' names, two loads deep ('0x330464:2'). Cached. */
function novaHandleGlobals(prog) {
  if (prog.handleGlobals) return prog.handleGlobals;
  const out = new Map();
  prog.handleGlobals = out;
  for (const r of prog.routines) {
    if (r.glue) continue;
    const ops = prog.ops(r);
    if (!ops.some(o => o.target !== null && NOVA_GET_RESOURCE.test(o.note || ''))) continue;
    // a handle stored, and read back after: a zero stored on the path
    // where the request found nothing is never read back as a handle
    const stored = new Map();
    for (const { a } of novaRoutineAccesses(prog, r)) {
      if (a.call || a.off !== 0 || !/^0x[0-9a-f]+:0$/.test(a.g)) continue;
      const m = a.val && /^'(.{4})':0$/.exec(a.val.g);
      if (m) { stored.set(a.g, m[1]); continue; }
      if (!a.load || !stored.has(a.g)) continue;
      const t = stored.get(a.g);
      if (!out.has(t)) out.set(t, new Set());
      out.get(t).add(a.g.replace(/:0$/, ':2'));
    }
  }
  return out;
}

/* The fields after a record's text (dësc's Graphic, Movie and Flags, after
   its Description) have no fixed offset. A routine that requests the type
   reads them past the text's length, the result of strlen added to the
   record, and copies each into a global:
       bl    strlen
       extsh r27, r3
       ...
       add   r2, r27, r2      the record plus the text's length
       lbz   r0, 35(r2)       the byte 34 past the text's end (its NUL at 0)
       slwi  r0, r0, 8
       sth   r0, 0(r11)       descFlags
   Map type -> Map field -> { g, off }, the global's place, where every
   store of the field's bytes goes to one place. Cached. */
function novaTailPlaces(prog) {
  if (prog.tailPlaces) return prog.tailPlaces;
  const out = new Map();
  prog.tailPlaces = out;
  for (const [type, table] of Object.entries(NOVA_RECORDS)) {
    const at = table.findIndex(([, kind]) => kind === 'cstr');
    if (at < 0 || at === table.length - 1) continue;
    // the fields after the text, by their offset from the byte after its NUL
    const tail = [];
    let off = 0;
    for (const [name, kind, n] of table.slice(at + 1)) {
      const size = kind === 'str' || kind === 'pad' ? n : NOVA_KIND_SIZE[kind] * (n || 1);
      if (!size) break;
      tail.push({ name, from: off, to: off + size });
      off += size;
    }
    const fieldAt = d => tail.find(f => d >= f.from && d < f.to);
    const stores = new Map();   // field -> Set of 'g@off'
    for (const r of prog.routines) {
      if (r.glue) continue;
      const ops = prog.ops(r);
      if (!ops.some(o => o.note === `'${type}'`) || !ops.some(o => o.target !== null && NOVA_GET_RESOURCE.test(o.note || ''))) continue;
      const access = new Map(novaRoutineAccesses(prog, r).map(x => [x.addr, x.a]));
      // the text's length: strlen's result, or (where the library's strlen has
      // no name, 1.0.x) the register compared with the handle's size
      const len = new Set(), past = new Set(), taint = new Map();
      let size = false;
      const clear = reg => { len.delete(reg); past.delete(reg); taint.delete(reg); if (reg === 3) size = false; };
      for (const o of ops) {
        const op = o.op;
        if (!op) continue;
        if (op.branch) {
          if (op.lk) {
            if (o.target == null || !novaLeavesRegisters(prog, o.target)) for (const reg of [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) clear(reg);
            if (o.note === 'strlen') len.add(3);
            if (o.note === 'GetHandleSize') size = true;
          }
          continue;
        }
        const mn = op.mn;
        if ((mn === 'cmpw' || mn === 'cmplw') && size && (op.ra === 3 || op.rb === 3)) { len.add(op.ra === 3 ? op.rb : op.ra); continue; }
        if (/^(extsh|extsb|mr|clrlwi|slwi)$/.test(mn)) {
          const l = len.has(op.rs), p = past.has(op.rs), t = taint.get(op.rs);
          clear(op.ra);
          if (l && mn !== 'slwi') len.add(op.ra);
          if (p && mn === 'mr') past.add(op.ra);
          if (t) taint.set(op.ra, t);
          continue;
        }
        if (mn === 'add') {
          const l = len.has(op.ra) || len.has(op.rb), t = taint.get(op.ra) || taint.get(op.rb);
          clear(op.rd);
          if (l) past.add(op.rd); else if (t) taint.set(op.rd, t);
          continue;
        }
        if (/^l[bh][az]$/.test(mn) && op.d !== undefined) {
          const f = past.has(op.ra) ? fieldAt(op.d - 1) : null;
          clear(op.rt);
          if (f) taint.set(op.rt, f.name);
          continue;
        }
        if (/^st[bhw]$/.test(mn) && op.d !== undefined) {
          const a = access.get(o.addr), f = taint.get(op.rt);
          if (f && a && /^0x[0-9a-f]+:0$/.test(a.g)) {
            if (!stores.has(f)) stores.set(f, new Set());
            stores.get(f).add(a.g + '@' + a.off);
          }
          continue;
        }
        const w = op.rd !== undefined ? op.rd : (op.rs !== undefined && op.ra !== undefined && op.d === undefined) ? op.ra : (mn[0] === 'l' && op.rt !== undefined ? op.rt : undefined);
        if (w !== undefined) clear(w);
      }
    }
    const m = new Map();
    for (const [f, places] of stores) if (places.size === 1) { const [g, o] = [...places][0].split('@'); m.set(f, { g, off: +o }); }
    if (m.size) out.set(type, m);
  }
  return out;
}

/* The globals kept pointing at an element of a record's array: where every
   store of a word to a global's first word, in every routine, with what its
   callers hand it, is an element of the same array, as HandlePlayerDockRequest
   stores stellarData + n × 1176 to dockedPort and DoPortDialog the stellar it
   is handed. A word loaded from there is that element (SetupPortAvailableItems
   reads spöb Flags2 through it). Map 'global:1' -> the array's name. Cached. */
function novaPointerGlobals(prog) {
  if (prog.pointerGlobals) return prog.pointerGlobals;
  const out = new Map(), arrays = new Set();
  prog.pointerGlobals = out;
  for (const t of NOVA_LOADED_TYPES) {
    const p = novaFieldPlaces(prog).get(t);
    if (p) arrays.add(p.g);
  }
  const seen = new Map();   // global -> Set of what was stored ('?' for a value not followed)
  for (const r of prog.routines) {
    if (r.glue) continue;
    for (const { a } of novaRoutineAccesses(prog, r)) {
      if (a.call || a.load || a.fp || a.off !== 0 || a.size !== 4 || !/^0x[0-9a-f]+:0$/.test(a.g)) continue;
      if (!seen.has(a.g)) seen.set(a.g, new Set());
      seen.get(a.g).add(a.val && arrays.has(a.val.g) && (a.val.stride || a.val.k === 0) ? a.val.g : '?');
    }
  }
  for (const [g, vals] of seen) if (vals.size === 1 && !vals.has('?')) out.set(g.replace(/:0$/, ':1'), [...vals][0]);
  return out;
}

/* The instructions in a routine that read or write a record's field, or
   hand its place to a call: [{ addr, load, call }], in order. Where there
   is none, the calls to a routine that reads the field ({ addr, call,
   via }, via that routine's start); empty where neither is found. A field is read through the record's handle, at its
   offset, or out of an array a copy put it in (novaFieldPlaces,
   novaFieldCopies), at its place there. */
/* Where a field is kept: hit(g, off) is true for a place an access gives
   (the record through its handle, or an array a copy put it in), with recs
   the field's record offsets and arrays [{ g, offs }]; null for a field with
   no fixed offset. */
/* The places LoadObjectData makes from a field rather than copies: a store
   into the type's array, at a place no field has, of a value worked out from
   the field's place in the same element, as the loader puts each fleet among
   a sÿst's DudeTypes into its fleets:
       fleets[fleetCount] = abs(dudeTypes[j]) - 128
   The value is followed through moves, extensions, adds and subtractions,
   shifts and the steps of abs (srawi, xor, subf). A store by an index that
   moves by a step starts a list as long as the field's, at that step. Map
   type -> Map field -> { g, offs }, where one field alone is made into each
   place. Cached. */
function novaMadePlaces(prog) {
  if (prog.madePlaces) return prog.madePlaces;
  const out = new Map();
  prog.madePlaces = out;
  const r = novaRoutineNamed(prog, 'LoadObjectData');
  if (!r) return out;
  const loaded = novaFieldPlaces(prog), byG = new Map();
  for (const [type, t] of loaded) {
    const fields = new Map((novaLayout(type) || []).map(f => [f.offset, f]));
    // a field's every byte (1.1.1 reads BeamColor's red, green and blue as bytes 133 to 135 of the word at 132)
    const at = new Map(), within = new Map(), count = new Map();
    for (const [rec, p] of t.places) {
      const f = fields.get(rec);
      if (!f) continue;
      at.set(p.off, f.name);
      for (let b = 0; b < (f.size || 2); b++) within.set(p.off + b, f.name);
      count.set(f.name, (count.get(f.name) || 0) + 1);
    }
    byG.set(t.g, { type, at, within, count });
  }
  const ops = prog.ops(r), access = new Map();
  novaArrayAccesses(prog, ops, (o, i, a) => access.set(i, a));
  const taint = new Map();   // register -> { g, field }
  const found = new Map();   // 'g' -> field -> Set of places
  const volatile = [0, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].concat(prog.kind === 'macho' ? [2] : []);
  ops.forEach((o, i) => {
    const op = o.op;
    if (!op) return;
    if (op.branch) { if (op.lk) for (const reg of volatile) taint.delete(reg); return; }
    const a = access.get(i);
    if (a && !a.call && a.load && !a.fp) {
      const e = byG.get(a.g), f = e && e.within.get(a.off);
      taint.delete(op.rt);
      if (f) taint.set(op.rt, { g: a.g, field: f });
      return;
    }
    if (a && !a.call && !a.load && !a.fp) {
      const v = taint.get(op.rt), e = byG.get(a.g);
      if (v && e && v.g === a.g && !e.within.has(a.off)) {
        const n = a.step ? e.count.get(v.field) : 1;
        if (!found.has(a.g)) found.set(a.g, new Map());
        const m = found.get(a.g);
        if (!m.has(v.field)) m.set(v.field, new Set());
        for (let k = 0; k < n; k++) m.get(v.field).add(a.off + k * (a.step || 0));
      }
      return;
    }
    // an instruction worked from the value: the register it writes has the same field
    const src = [op.rs, op.ra, op.rb].filter(x => x !== undefined && taint.has(x));
    const w = op.rd !== undefined ? op.rd : op.rs !== undefined && op.ra !== undefined && op.d === undefined ? op.ra : op.mn[0] === 'l' ? op.rt : undefined;
    if (w === undefined) return;
    // (a division by a constant is a multiply by its inverse and shifts, as defWaveSize is DefCount / 10 - 100)
    const worked = /^(mr|extsh|extsb|clrlwi|addi|sub|subf|subfic|add|neg|srawi|srwi|extrwi|rotlwi|xor|slwi|rlwinm|mulli|mullw|mulhw|mulhwu)\.?$/.test(op.mn) && src.length;
    if (worked) taint.set(w, taint.get(src[0])); else taint.delete(w);
  });
  // a place made from two fields is left out
  const owner = new Map();
  for (const [g, m] of found) for (const [field, offs] of m) for (const off of offs) { const k = g + '@' + off; owner.set(k, owner.has(k) && owner.get(k) !== field ? null : field); }
  for (const [g, m] of found) {
    const type = byG.get(g).type;
    for (const [field, offs] of m) {
      const keep = [...offs].filter(off => owner.get(g + '@' + off) === field);
      if (!keep.length) continue;
      if (!out.has(type)) out.set(type, new Map());
      out.get(type).set(field, { g, offs: new Set(keep) });
    }
  }
  return out;
}

function novaFieldHit(prog, type, field) {
  const recs = new Set((novaLayout(type) || []).filter(f => f.name === field && !f.variable).map(f => f.offset));
  // a field after the text, kept in the global it is copied into (dësc Flags in descFlags)
  const tail = !recs.size && (novaTailPlaces(prog).get(type) || new Map()).get(field);
  if (tail) return { recs, arrays: [{ g: tail.g, offs: new Set([tail.off]) }], direct: new Set(), hit: (g, off) => g === tail.g && off === tail.off };
  if (!recs.size) return null;
  const arrays = [novaFieldPlaces(prog).get(type), ...(novaFieldCopies(prog).get(type) || []), ...(novaElementCopies(prog).get(type) || [])].filter(Boolean)
    .map(t => ({ g: t.g, offs: new Set([...recs].map(rec => t.places.get(rec)).filter(Boolean).map(p => p.off)) })).filter(t => t.offs.size);
  // the places the loader makes from the field (sÿst DudeTypes' fleets)
  const made = (novaMadePlaces(prog).get(type) || new Map()).get(field);
  if (made) arrays.push(made);
  // a global kept pointing at an element (dockedPort) is read as that element's array
  for (const [ptr, g] of novaPointerGlobals(prog)) for (const t of arrays.filter(x => x.g === g)) arrays.push({ g: ptr, offs: t.offs });
  const direct = new Set([`'${type}':1`, ...(novaHandleGlobals(prog).get(type) || [])]);
  const tables = novaListTables(prog, type);
  // a read by an index that moves by step reaches each list in the table its place starts
  // in a counted loop the index reaches only the loop's count of entries
  // (GovtAllies' allies[j] for j under 4, not the Enemies after them)
  const listed = (g, off, step, reach) => {
    const t = step > 1 && tables.get(g), end = reach ? off + reach * step : Infinity;
    if (!t) return false;
    for (let o = off; o < end && t.has(o) && t.get(o).step === step; o += step) if (t.get(o).name === field) return true;
    return false;
  };
  return { recs, arrays, direct, hit: (g, off, step, reach) => (direct.has(g) && recs.has(off)) || arrays.some(t => t.g === g && t.offs.has(off)) || listed(g, off, step, reach) };
}
/* A table of lists: where a type's list fields (TurretPosX, four places)
   sit side by side in an array's element, each place a list's and its
   lists' places evenly spaced, the program reads several lists with one
   instruction and an index that picks the list and the entry
   (ModifyShotStartPosition2 reads shän GunPosX to BeamPosX with
   lha r2, 2626(r29), r29 = (4 × the kind + the entry) × 4). For each
   array the type is copied into: Map place -> { name, step }, step the
   spacing of the field's places there, or 0 for a field with one place.
   Cached. */
function novaListTables(prog, type) {
  if (!prog.listTables) prog.listTables = new Map();
  if (prog.listTables.has(type)) return prog.listTables.get(type);
  const out = new Map(), names = new Map((novaLayout(type) || []).filter(f => !f.variable).map(f => [f.offset, f.name]));
  prog.listTables.set(type, out);
  for (const t of [novaFieldPlaces(prog).get(type), ...(novaFieldCopies(prog).get(type) || []), ...(novaElementCopies(prog).get(type) || [])].filter(Boolean)) {
    const byName = new Map();
    for (const [rec, p] of t.places) if (names.has(rec)) { const n = names.get(rec); if (!byName.has(n)) byName.set(n, []); byName.get(n).push(p.off); }
    const m = out.get(t.g) || new Map();
    out.set(t.g, m);
    for (const [name, offs] of byName) {
      offs.sort((x, y) => x - y);
      const d = offs.length > 1 ? offs[1] - offs[0] : 0, even = d > 0 && offs.every((o, j) => !j || o - offs[j - 1] === d);
      for (const o of offs) if (!m.has(o)) m.set(o, { name, step: even ? d : 0 });
    }
  }
  return out;
}
function novaFieldSites(prog, routine, type, field, deep = true) {
  const kept = novaFieldHit(prog, type, field);
  if (!kept) return [];
  const { recs, hit } = kept;
  const out = [];
  for (const { addr, a } of novaRoutineAccesses(prog, routine)) {
    if (a.call) { if (a.args.some(x => x && hit(x.g, x.k))) out.push({ addr, call: true }); }
    else if (hit(a.g, a.off, a.step, a.reach)) out.push({ addr, load: a.load });
  }
  // in LoadObjectData, where the copy reads the field, when the record's register was not followed there
  const loader = novaRoutineNamed(prog, 'LoadObjectData'), t = novaFieldPlaces(prog).get(type);
  if (loader && routine.start === loader.start && t && !out.some(s => s.load)) {
    for (const rec of recs) if (t.places.has(rec)) out.push({ addr: t.places.get(rec).addr, load: true });
    out.sort((x, y) => x.addr - y.addr);
  }
  // none here: the calls to a routine that reads the field itself, read with
  // what the call hands it (CanBuyOutfitItem calls ShipFreeMass, which reads
  // the player's ship class's FreeMass), one call deep
  if (!out.length && deep) {
    const byAddr = new Map(prog.ops(routine).map(o => [o.addr, o]));
    for (const { addr, a } of novaRoutineAccesses(prog, routine)) {
      if (!a.call) continue;
      const o = byAddr.get(addr), callee = o && o.target !== null ? prog.routineAt(o.target) : null;
      // LoadObjectData reads every field, so a call to it shows nothing of one
      if (!callee || callee.glue || callee.start === routine.start || (loader && callee.start === loader.start)) continue;
      // the callee read with what this call hands it, in the registers it reads as arguments
      const used = novaArgsRead(prog, callee), seed = new Map();
      a.args.forEach((x, j) => { if (x && used.has(3 + j)) seed.set(3 + j, x); });
      let reads = false;
      novaArrayAccesses(prog, prog.ops(callee), (oo, ii, b) => {
        if (!reads && !b.call && hit(b.g, b.off, b.step, b.reach)) reads = true;
      }, seed, null);
      if (reads || novaFieldSites(prog, callee, type, field, false).length) out.push({ addr, call: true, via: callee.start });
    }
  }
  return out;
}
// A routine's accesses, worked out once, since every field of a record's
// table needs them; with what its callers hand it (novaHandedIn), unless raw.
function novaRoutineAccesses(prog, routine, raw) {
  const key = raw ? 'rawAccesses' : 'accesses';
  if (!prog[key]) prog[key] = new Map();
  if (!prog[key].has(routine.start)) {
    const list = [];
    novaArrayAccesses(prog, prog.ops(routine), (o, i, a) => list.push({ addr: o.addr, a }), raw ? null : novaHandedIn(prog, routine));
    prog[key].set(routine.start, list);
  }
  return prog[key].get(routine.start);
}
/* What a routine is handed in r3 to r6: a place in an array (or a record)
   that every call to it hands in that register, at the same place, as its
   callers' own accesses show them. Map register -> { g, k }. One level
   only: the callers are read without what they are handed. A call that
   hands an element by a variable index gives the element's size (stride),
   and with it a fixed element (rankData[19], k 5472) matches element n
   at the same place in the element (k 0). */
function novaHandedIn(prog, routine) {
  const calls = prog.callers(routine.start);
  if (!calls.length) return null;
  const agreed = [3, 4, 5, 6].map(() => undefined);
  for (const addr of calls) {
    const r = prog.routineAt(addr), hit = r && novaRoutineAccesses(prog, r, true).find(x => x.addr === addr && x.a.call);
    const args = hit ? hit.a.args : [];
    agreed.forEach((v, j) => {
      const a = args[j], s = v && a && v.g === a.g && (v.stride || a.stride);
      const same = v === undefined ? a : v && a && v.g === a.g && v.k === a.k ? v
        : s && (v.k - a.k) % s === 0 ? { g: v.g, k: ((v.k % s) + s) % s, stride: s } : null;
      agreed[j] = same || null;
    });
  }
  // only a register the routine reads before it writes it is an argument:
  // another is a caller's, left there
  const used = novaArgsRead(prog, routine), out = new Map();
  agreed.forEach((v, j) => { if (v && used.has(3 + j)) out.set(3 + j, v); });
  return out.size ? out : null;
}
// Of r3 to r6, those a routine reads before it writes them, as it is laid
// out up to its first call or its first branch that is always taken, past
// the branches that may fall through. At that call a register is passed on
// unwritten, and so read, when one after it is written for the call: the
// arguments fill r3 upward.
function novaArgsRead(prog, routine) {
  const out = new Set(), written = new Set();
  for (const o of prog.ops(routine)) {
    const op = o.op;
    if (!op) break;
    if (op.branch && op.conditional && !op.lk && (op.bo & 0x14) !== 0x14) continue;
    if (op.branch) {
      if (op.lk) for (let r = 3, last = Math.max(...[4, 5, 6, 7, 8, 9, 10].filter(x => written.has(x)), 0); r < last && r <= 6; r++) if (!written.has(r)) out.add(r);
      break;
    }
    // in the forms with rS and no displacement (or, mr., ori) rA is the one written
    const store = /^st/.test(op.mn), rsForm = op.rs !== undefined && op.ra !== undefined && op.d === undefined;
    const reads = [rsForm ? undefined : op.ra, op.rb, op.rs, store ? op.rt : undefined].filter(r => r !== undefined && !(r === 0 && op.d !== undefined));
    for (const r of reads) if (r >= 3 && r <= 6 && !written.has(r)) out.add(r);
    const w = op.rd !== undefined ? op.rd : !store && op.rt !== undefined ? op.rt : rsForm ? op.ra : undefined;
    if (w !== undefined) written.add(w);
    if (op.mn === 'lmw') for (let r = op.rt; r < 32; r++) written.add(r);
  }
  return out;
}
