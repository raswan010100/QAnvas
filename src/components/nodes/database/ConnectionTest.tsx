"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import type { DatabaseData } from "@/shared/types";
import { Button } from "@/components/ui/button";
import { Hint } from "@/components/ui/field";

export function ConnectionTest({ workflowId, nodeId, data }: { workflowId: string; nodeId: string; data: DatabaseData }) {
  const [state, setState] = useState<{ tone: "muted" | "success" | "danger"; text: string } | null>(null);

  async function test() {
    setState({ tone: "muted", text: "Menghubungkan…" });
    try {
      const r = await api.testDb(workflowId, nodeId, data);
      setState({ tone: "success", text: `✓ Terhubung (${r.ms} ms) · ${r.version}` });
    } catch (e) {
      setState({ tone: "danger", text: `✕ ${(e as Error).message}` });
    }
  }

  return (
    <>
      <Button className="mb-2" onClick={test}>Tes koneksi</Button>
      {state && <Hint tone={state.tone}>{state.text}</Hint>}
    </>
  );
}
