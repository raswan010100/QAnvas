// Kartu "Set Variabel": buat atau ubah variabel di posisi tertentu dalam alur.
// Setiap baris: nama variabel + nilai (teks dengan {{…}}, misal L00003{{acak:13}}) + format opsional.
import { applyFormatDeep, describeSteps, formatSteps } from '@/shared/format';

export default async function setvar(node, ctx) {
  const items = node.data.items || [];
  for (const [i, x] of items.entries()) {
    const label = `Variabel ${i + 1} ({{${x.var}}})`;
    let v;
    try {
      // kalau isinya hanya satu {{variabel}}, nilai aslinya dipakai (daftar/tabel tetap utuh)
      v = ctx.resolve(x.value ?? '');
      const steps = formatSteps(x.fmt);
      if (steps.length) {
        v = applyFormatDeep(v, steps);
        ctx.log('info', `  ${x.var}: format ${describeSteps(steps)}`);
      }
    } catch (e) {
      throw new Error(`${label}: ${e.message}`);
    }
    ctx.setVar(x.var, v);
  }
}
