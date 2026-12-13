// Kartu "Verify": cek kondisi atas variabel dari sumber mana pun (UI, file, database).
// Setiap kondisi: kiri – operator – kanan, dengan opsi pembersih (huruf besar/kecil, spasi,
// ambil angka saja, toleransi). Kondisi digabung dengan AND (semua) atau OR (salah satu).
import { toNumber, toText, isTable, isPlainNumber, preview } from '../vars.js';
import { applyFormatDeep, describeSteps, formatSteps } from '@/shared/format';
import { OPS, NO_RIGHT } from '@/shared/constants';

// ---------- warna ----------
const NAMED = { merah: 'red', red: 'red', hijau: 'green', green: 'green', biru: 'blue', blue: 'blue', kuning: 'yellow', yellow: 'yellow', oranye: 'orange', orange: 'orange', jingga: 'orange', ungu: 'purple', purple: 'purple', pink: 'pink', merah_muda: 'pink', hitam: 'black', black: 'black', putih: 'white', white: 'white', abu: 'gray', 'abu-abu': 'gray', gray: 'gray', grey: 'gray' };
const LABEL = { red: 'merah', green: 'hijau', blue: 'biru', yellow: 'kuning', orange: 'oranye', purple: 'ungu', pink: 'pink', black: 'hitam', white: 'putih', gray: 'abu-abu' };
function parseColor(s) {
  const t = String(s || '').trim().toLowerCase();
  let m = t.match(/^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/);
  if (m) return [+m[1], +m[2], +m[3]];
  m = t.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (m) {
    const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  return null;
}
function colorFamily([r, g, b]) {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B), l = (max + min) / 2, d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (l < 0.13) return 'black';
  if (l > 0.93) return 'white';
  if (s < 0.15) return 'gray';
  let h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  h = (h * 60 + 360) % 360;
  if (h < 15 || h >= 345) return l > 0.75 ? 'pink' : 'red';
  if (h < 45) return 'orange';
  if (h < 70) return 'yellow';
  if (h < 170) return 'green';
  if (h < 260) return 'blue';
  if (h < 320) return 'purple';
  return 'pink';
}
const isStyle = (v) => v && typeof v === 'object' && 'color' in v && 'fontWeight' in v;

// ---------- bantu ----------
function clean(v, c) {
  let s = toText(v);
  if (c.trim !== false) s = s.replace(/\s+/g, ' ').trim();
  if (c.ignoreCase) s = s.toLowerCase();
  return s;
}
function asNumber(v, c, side) {
  const n = toNumber(v, c.numFormat || 'auto');
  if (Number.isNaN(n)) throw new Error(`nilai ${side} "${toText(v).slice(0, 60)}" bukan angka`);
  return n;
}
function asList(v) {
  if (Array.isArray(v)) return v;
  if (isTable(v)) return v.rows;
  return String(v ?? '').split(',').map((x) => x.trim()).filter((x) => x !== '');
}
const isEmpty = (v) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && !v.length) || (isTable(v) && !v.rows.length);
function validDate(s, fmt) {
  const t = String(s).trim();
  if (!fmt) return !Number.isNaN(Date.parse(t));
  const order = fmt.match(/YYYY|MM|DD/g);
  const re = new RegExp('^' + fmt.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&').replace(/YYYY/, '(\\d{4})').replace(/MM|DD/g, '(\\d{1,2})') + '$');
  const m = t.match(re);
  if (!m) return false;
  const p = {};
  order.forEach((k, i) => (p[k] = Number(m[i + 1])));
  const d = new Date(p.YYYY, p.MM - 1, p.DD);
  return d.getFullYear() === p.YYYY && d.getMonth() === p.MM - 1 && d.getDate() === p.DD;
}
function compareSorted(list, dir) {
  const allNum = list.every((x) => isPlainNumber(x));
  for (let i = 1; i < list.length; i++) {
    const a = allNum ? Number(list[i - 1]) : String(list[i - 1]);
    const b = allNum ? Number(list[i]) : String(list[i]);
    const cmp = allNum ? a - b : a.localeCompare(b, 'id');
    if (dir === 'asc' ? cmp > 0 : cmp < 0) return i;
  }
  return -1;
}

/** Evaluasi satu kondisi → { ok, actual } (actual = penjelasan nilai sebenarnya). */
export function evaluate(c, L, R) {
  const op = c.op;
  const tol = Math.abs(Number(c.tolerance) || 0);
  const numEq = (a, b) => Math.abs(a - b) <= tol + 1e-9;
  switch (op) {
    case 'eq':
    case 'ne': {
      let ok, actual;
      if (c.numberOnly || (isPlainNumber(L) && isPlainNumber(R))) {
        const a = asNumber(L, c, 'kiri'), b = asNumber(R, c, 'kanan');
        ok = numEq(a, b);
        actual = `${a} vs ${b}${tol ? ` (toleransi ${tol})` : ''}`;
      } else if (Array.isArray(L) && Array.isArray(R)) {
        ok = JSON.stringify(L.map((x) => clean(x, c))) === JSON.stringify(R.map((x) => clean(x, c)));
        actual = `${preview(L)} vs ${preview(R)}`;
      } else {
        const a = clean(L, c), b = clean(R, c);
        ok = a === b;
        actual = `"${a}" vs "${b}"`;
      }
      return { ok: op === 'eq' ? ok : !ok, actual };
    }
    case 'contains':
    case 'notContains': {
      let ok;
      if (Array.isArray(L)) ok = L.some((x) => clean(x, c) === clean(R, c));
      else ok = clean(L, c).includes(clean(R, c));
      return { ok: op === 'contains' ? ok : !ok, actual: Array.isArray(L) ? preview(L) : `"${clean(L, c)}"` };
    }
    case 'startsWith': return { ok: clean(L, c).startsWith(clean(R, c)), actual: `"${clean(L, c)}"` };
    case 'endsWith': return { ok: clean(L, c).endsWith(clean(R, c)), actual: `"${clean(L, c)}"` };
    case 'regex': {
      let re;
      try { re = new RegExp(toText(R), c.ignoreCase ? 'i' : ''); } catch (e) { throw new Error(`regex tidak valid: ${e.message}`); }
      return { ok: re.test(clean(L, { ...c, ignoreCase: false })), actual: `"${clean(L, c)}"` };
    }
    case 'gt': case 'gte': case 'lt': case 'lte': {
      const a = asNumber(L, c, 'kiri'), b = asNumber(R, c, 'kanan');
      const ok = { gt: a > b, gte: a >= b - tol, lt: a < b, lte: a <= b + tol }[op];
      return { ok, actual: `${a} vs ${b}` };
    }
    case 'between': {
      const parts = toText(R).split('..').map((x) => x.trim());
      if (parts.length !== 2) throw new Error('nilai kanan "di antara" harus berbentuk min..max, misalnya 10..20');
      const a = asNumber(L, c, 'kiri'), lo = asNumber(parts[0], c, 'min'), hi = asNumber(parts[1], c, 'max');
      return { ok: a >= lo - tol && a <= hi + tol, actual: `${a} (rentang ${lo}..${hi})` };
    }
    case 'empty': return { ok: isEmpty(L), actual: preview(L) };
    case 'notEmpty': return { ok: !isEmpty(L), actual: preview(L) };
    case 'inList':
    case 'notInList': {
      const list = asList(R).map((x) => clean(x, c));
      if (Array.isArray(L)) {
        // kiri berupa daftar: "ada di daftar" = SEMUA item kiri ada di kanan; "tidak ada" = TIDAK SATU PUN ada
        const items = L.map((x) => clean(x, c));
        const set = new Set(list);
        const bad = op === 'inList' ? items.filter((x) => !set.has(x)) : items.filter((x) => set.has(x));
        const shown = bad.slice(0, 5).map((x) => `"${x}"`).join(', ') + (bad.length > 5 ? ', …' : '');
        const actual = !bad.length
          ? `${items.length} item, ${op === 'inList' ? 'semua ada' : 'tidak satu pun ada'} di daftar (${list.length} item)`
          : `${bad.length} dari ${items.length} item ${op === 'inList' ? 'tidak ada' : 'ternyata ada'} di daftar: ${shown}`;
        return { ok: !bad.length, actual };
      }
      const ok = list.includes(clean(L, c));
      return { ok: op === 'inList' ? ok : !ok, actual: `"${clean(L, c)}" di [${list.slice(0, 10).join(', ')}${list.length > 10 ? ', …' : ''}]` };
    }
    case 'isEmail': return { ok: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean(L, c)), actual: `"${clean(L, c)}"` };
    case 'isNumber': return { ok: !Number.isNaN(toNumber(L, c.numFormat || 'auto')) && /\d/.test(toText(L)), actual: `"${toText(L)}"` };
    case 'isUuid': return { ok: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean(L, c)), actual: `"${clean(L, c)}"` };
    case 'isDate': return { ok: validDate(clean(L, c), c.dateFormat), actual: `"${clean(L, c)}"${c.dateFormat ? ` (format ${c.dateFormat})` : ''}` };
    case 'lenEq': {
      const len = Array.isArray(L) ? L.length : isTable(L) ? L.rows.length : clean(L, c).length;
      return { ok: len === asNumber(R, c, 'kanan'), actual: `panjang ${len}` };
    }
    case 'countEq': {
      const n = Array.isArray(L) ? L.length : isTable(L) ? L.rows.length : asNumber(L, c, 'kiri');
      return { ok: n === asNumber(R, c, 'kanan'), actual: `${n} item` };
    }
    case 'allUnique': {
      const list = asList(L).map((x) => clean(x, c));
      const dup = list.find((x, i) => list.indexOf(x) !== i);
      return { ok: dup === undefined, actual: dup === undefined ? `${list.length} item, semua unik` : `duplikat: "${dup}"` };
    }
    case 'sortedAsc':
    case 'sortedDesc': {
      const list = asList(L);
      const at = compareSorted(list, op === 'sortedAsc' ? 'asc' : 'desc');
      return { ok: at < 0, actual: at < 0 ? `${list.length} item terurut` : `urutan rusak di item ${at + 1}: "${toText(list[at - 1])}" lalu "${toText(list[at])}"` };
    }
    case 'colorEq': case 'isBold': case 'isItalic': case 'isStrike': case 'isUnderline': {
      if (!isStyle(L)) throw new Error('nilai kiri harus variabel dari aksi Skenario "Ambil gaya tulisan"');
      if (op === 'isBold') return { ok: Number(L.fontWeight) >= 600 || L.fontWeight === 'bold', actual: `font-weight ${L.fontWeight}` };
      if (op === 'isItalic') return { ok: /italic|oblique/.test(L.fontStyle), actual: `font-style ${L.fontStyle}` };
      if (op === 'isStrike') return { ok: /line-through/.test(L.textDecoration), actual: `text-decoration ${L.textDecoration}` };
      if (op === 'isUnderline') return { ok: /underline/.test(L.textDecoration), actual: `text-decoration ${L.textDecoration}` };
      const rgb = parseColor(L.color);
      const fam = rgb ? colorFamily(rgb) : '?';
      const want = clean(R, { ...c, ignoreCase: true });
      const exact = parseColor(want);
      const ok = exact ? exact.every((x, i) => Math.abs(x - rgb[i]) <= 12) : NAMED[want.replace(/\s+/g, '_')] === fam;
      if (!exact && !NAMED[want.replace(/\s+/g, '_')]) throw new Error(`warna "${want}" tidak dikenal. Pakai nama (merah, hijau, biru, kuning, oranye, ungu, pink, hitam, putih, abu-abu) atau kode seperti #d92d4a`);
      return { ok, actual: `${L.color} (${LABEL[fam] || fam})` };
    }
    default:
      throw new Error(`operator "${op}" tidak dikenal`);
  }
}

export default async function verify(node, ctx, shared) {
  const d = node.data;
  const conds = (d.conditions || []).filter((c) => String(c.left || '').trim());
  const any = d.combine === 'any';
  const results = [];
  conds.forEach((c, i) => {
    const fl = formatSteps(c.fmtLeft);
    const fr = NO_RIGHT.includes(c.op) ? [] : formatSteps(c.fmtRight);
    const label = `${c.left}${describeSteps(fl)} ${OPS[c.op] || c.op}${NO_RIGHT.includes(c.op) ? '' : ' ' + (c.right ?? '') + describeSteps(fr)}`;
    let r;
    try {
      const L = applyFormatDeep(ctx.resolve(c.left), fl);
      const R = NO_RIGHT.includes(c.op) ? undefined : applyFormatDeep(ctx.resolve(c.right ?? ''), fr);
      r = evaluate(c, L, R);
    } catch (e) {
      r = { ok: false, actual: e.message };
    }
    results.push({ i, label, ...r });
    ctx.log(r.ok ? 'ok' : 'error', `  ${r.ok ? '✓' : '✕'} ${i + 1}. ${label}  →  ${r.actual}`);
  });
  const passed = results.filter((r) => r.ok).length;
  const ok = any ? passed > 0 : passed === results.length;
  ctx.report?.({
    verify: {
      combine: any ? 'any' : 'all',
      passed,
      total: results.length,
      conditions: results.map((r) => ({ no: r.i + 1, label: r.label, actual: r.actual, ok: r.ok })),
    },
  });
  ctx.log(ok ? 'ok' : 'error', `${passed}/${results.length} kondisi lolos (${any ? 'cukup salah satu' : 'semua harus lolos'})`);
  if (ok) return;
  const failed = results.filter((r) => !r.ok).map((r) => `${r.i + 1}. ${r.label} → ${r.actual}`);
  const summary = any ? 'tidak ada kondisi yang lolos' : `${failed.length} kondisi gagal`;
  if (d.onFail === 'continue') {
    failed.forEach((f) => shared.softFailures.push(`${d.name}: ${f}`));
    return { soft: 'failed', summary };
  }
  throw new Error(`Verifikasi gagal, ${summary}: ${failed.join(' | ')}`);
}
