// Pratinjau data kartu "Generate File" (tanpa membuat file).
// Body: { data, vars?, counts? }. vars = contoh isi variabel dari run terakhir (dikirim editor),
// counts = jumlah baris aslinya. Variabel yang belum ada ditampilkan sebagai ‹nama.kolom #1›.
import { generateData } from "@/server/engine/datagen";
import { problems } from "@/shared/validate";
import { builtinValues } from "@/shared/wfvars";
import { body, fail, handle, json } from "@/server/http";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const raw = (await body(req)) as { data?: unknown; vars?: Record<string, unknown>; counts?: Record<string, number> };
  // bentuk lama: body = data kartu langsung
  const data = (raw && typeof raw === "object" && "data" in raw ? raw.data : raw) as Record<string, unknown>;
  const p = problems({ type: "generate", data: data as never }).filter((x) => !x.includes("folder tujuan"));
  if (p.length) return fail(p.join(", "));
  try {
    // variabel bawaan ({{hari_ini}}, {{jam}}, …) selalu punya nilai, juga di pratinjau
    const vars = { ...builtinValues({ runId: "pratinjau", workflow: "", profile: "" }), ...(raw.vars || {}) };
    return json(generateData(data, { limit: 8, vars, counts: raw.counts || {}, placeholders: true }));
  } catch (e) {
    return fail((e as Error).message);
  }
});
