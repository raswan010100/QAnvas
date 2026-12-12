import type { LucideIcon } from "lucide-react";
import type { NodeDataMap, NodeType } from "@/shared/types";

export type Update<T> = (fn: (data: T) => void) => void;

export interface NodeFormProps<T extends NodeType> {
  nodeId: string;
  workflowId: string;
  data: NodeDataMap[T];
  update: Update<NodeDataMap[T]>;
}

/** Info tampilan kartu (tanpa form), aman diimpor dari mana saja. */
export interface NodeMeta<T extends NodeType> {
  type: T;
  title: string;
  description: string;
  color: string;
  icon: LucideIcon;
  /** penjelasan singkat + tips, tampil di panel properti dan Panduan */
  help: { what: string; tips: string[] };
  defaults: () => NodeDataMap[T];
  summary: (data: NodeDataMap[T]) => string;
}

export interface NodeDefinition<T extends NodeType> extends NodeMeta<T> {
  Form: React.ComponentType<NodeFormProps<T>>;
}
