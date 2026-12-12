import { MousePointerClick } from "lucide-react";
import type { NodeMeta } from "../types";

export const scenarioMeta: NodeMeta<"scenario"> = {
  type: "scenario",
  title: "Skenario",
  description: "URL + langkah XPath",
  color: "#e46a0c",
  icon: MousePointerClick,
  defaults: () => ({ name: "Skenario", url: "", steps: [{ action: "click", xpath: "", value: "" }] }),
  summary: (d) => `${d.url || "tanpa URL"} · ${d.steps.length} langkah`,
};
