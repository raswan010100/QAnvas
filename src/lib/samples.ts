// Workflow contoh yang dibuat saat QA Flow pertama kali dibuka.
import type { Workflow } from "@/shared/types";

export function sampleWorkflow(): Omit<Workflow, "id"> {
  return {
    name: "Contoh workflow",
    nodes: [
      { id: "n1", type: "start", position: { x: 40, y: 140 }, data: { name: "Start" } },
      {
        id: "n2",
        type: "scenario",
        position: { x: 320, y: 120 },
        data: {
          name: "Cek example.com",
          url: "https://example.com",
          steps: [
            { action: "get", xpath: "//h1", value: "", prop: "text", var: "judul" },
            { action: "assertVisible", xpath: "//h1", value: "" },
          ],
        },
      },
      {
        id: "n3",
        type: "verify",
        position: { x: 600, y: 120 },
        data: {
          name: "Cek judul",
          combine: "all",
          onFail: "stop",
          conditions: [{ left: "{{judul}}", op: "contains", right: "Example", trim: true }],
        },
      },
    ],
    edges: [
      { from: "n1", to: "n2" },
      { from: "n2", to: "n3" },
    ],
  };
}
