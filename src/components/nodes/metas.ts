// Info tampilan semua kartu (tanpa form). Urutan ini = urutan di palet.
import type { NodeType } from "@/shared/types";
import type { NodeMeta } from "./types";
import { startMeta } from "./start/meta";
import { uploadMeta } from "./upload/meta";
import { downloadMeta } from "./download/meta";
import { generateMeta } from "./generate/meta";
import { databaseMeta } from "./database/meta";
import { readfileMeta } from "./readfile/meta";
import { verifyMeta } from "./verify/meta";
import { scenarioMeta } from "./scenario/meta";
import { apiMeta } from "./api/meta";
import { jobMeta } from "./job/meta";
import { reportMeta } from "./report/meta";
import { setvarMeta } from "./setvar/meta";
import { loopMeta } from "./loop/meta";

export const NODE_METAS: { [T in NodeType]: NodeMeta<T> } = {
  start: startMeta,
  setvar: setvarMeta,
  loop: loopMeta,
  upload: uploadMeta,
  download: downloadMeta,
  generate: generateMeta,
  database: databaseMeta,
  readfile: readfileMeta,
  verify: verifyMeta,
  scenario: scenarioMeta,
  api: apiMeta,
  job: jobMeta,
  report: reportMeta,
};

export const nodeDefaults = <T extends NodeType>(type: T) => NODE_METAS[type].defaults();
