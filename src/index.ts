import app from "./app";
import type { Bindings } from "./env";

export default {
  fetch: app.fetch,
  scheduled(_controller: ScheduledController, env: Bindings, context: ExecutionContext) {
    const request = new Request("https://workds-api.internal/api/v1/documents/cleanup", {
      method: "POST",
      headers: { authorization: "Bearer " + (env.DOCUMENT_CLEANUP_SECRET ?? "") },
    });
    context.waitUntil(app.fetch(request, env, context));
  },
} satisfies ExportedHandler<Bindings>;
