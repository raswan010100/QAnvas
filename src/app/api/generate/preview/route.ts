// Pratinjau data kartu "Generate File" (tanpa membuat file).
import { generateData } from "@/server/engine/datagen";
import { problems } from "@/shared/validate";
import { body, fail, handle, json } from "@/server/http";

export const dynamic = "force-dynamic";

export const POST = handle(async (req: Request) => {
  const data = await body(req);
  const p = problems({ type: "generate", data: data as never }).filter((x) => !x.includes("folder tujuan"));
  if (p.length) return fail(p.join(", "));
  return json(generateData(data, { limit: 8 }));
});
