// Server-Sent Events: log, status kartu, dan variabel secara langsung.
import { runs, getRun } from "@/server/engine/runner";
import { isSafeId } from "@/server/store";
import type { IdParams } from "@/server/http";
import type { RunEvent } from "@/shared/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: IdParams) {
  const { id } = await params;
  const run = isSafeId(id) ? await getRun(id) : null;
  if (!run) return new Response("Run tidak ditemukan", { status: 404 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const send = (ev: RunEvent | Record<string, unknown>) => {
        if (!closed) controller.enqueue(encoder.encode(`data: ${JSON.stringify(ev)}\n\n`));
      };
      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(ping);
        live?.emitter.off("event", onEvent);
        controller.close();
      };

      // putar ulang yang sudah terjadi
      if (run.events) run.events.forEach(send);
      else (run.logs || []).forEach(send);

      const live = runs.get(id);
      const onEvent = (ev: RunEvent) => {
        send(ev);
        if (ev.type === "done") close();
      };
      const ping = setInterval(() => !closed && controller.enqueue(encoder.encode(": ping\n\n")), 15000);

      if (!live || live.status !== "running") {
        send({ type: "done", status: run.status });
        return close();
      }
      live.emitter.on("event", onEvent);
      req.signal.addEventListener("abort", close);
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" },
  });
}
