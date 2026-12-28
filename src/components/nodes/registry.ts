// Registri kartu: info tampilan + form panel properti.
// Menambah jenis kartu baru = buat foldernya, lalu daftarkan di metas.ts dan di sini.
import type { NodeType } from "@/shared/types";
import type { NodeDefinition, NodeFormProps } from "./types";
import { NODE_METAS } from "./metas";
import { StartForm } from "./start/Form";
import { UploadForm } from "./upload/Form";
import { DownloadForm } from "./download/Form";
import { GenerateForm } from "./generate/Form";
import { DatabaseForm } from "./database/Form";
import { ReadFileForm } from "./readfile/Form";
import { VerifyForm } from "./verify/Form";
import { ScenarioForm } from "./scenario/Form";
import { ApiForm } from "./api/Form";
import { JobForm } from "./job/Form";
import { ReportForm } from "./report/Form";
import { SetvarForm } from "./setvar/Form";
import { LoopForm } from "./loop/Form";

const FORMS: { [T in NodeType]: React.ComponentType<NodeFormProps<T>> } = {
  start: StartForm,
  upload: UploadForm,
  download: DownloadForm,
  generate: GenerateForm,
  database: DatabaseForm,
  readfile: ReadFileForm,
  verify: VerifyForm,
  scenario: ScenarioForm,
  api: ApiForm,
  job: JobForm,
  report: ReportForm,
  setvar: SetvarForm,
  loop: LoopForm,
};

export const NODES = Object.fromEntries(
  (Object.keys(NODE_METAS) as NodeType[]).map((t) => [t, { ...NODE_METAS[t], Form: FORMS[t] }]),
) as { [T in NodeType]: NodeDefinition<T> };

export { NODE_METAS, nodeDefaults } from "./metas";
