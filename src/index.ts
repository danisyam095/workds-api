import app from "./app";
import type { Bindings } from "./env";

type ScheduledEvent = { cron: string; scheduledTime: number };
type WorkerExecutionContext = { waitUntil(promise: Promise<unknown>): void };

export default {
  fetch: app.fetch,
  scheduled(_controller: ScheduledEvent, env: Bindings, context: WorkerExecutionContext) {
    const request = new Request("https://workds-api.internal/api/v1/documents/cleanup", {
      method: "POST",
      headers: { authorization: "Bearer " + (env.DOCUMENT_CLEANUP_SECRET ?? "") },
    });
    context.waitUntil(Promise.resolve(app.fetch(request, env, context as never)));
  },
};
