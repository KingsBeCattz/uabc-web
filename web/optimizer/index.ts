import { DurableObject } from "cloudflare:workers";

export class Optimizer extends DurableObject {
  async fetch(request: Request) {
    if (request.method !== "POST" || new URL(request.url).pathname !== "/solve") {
      return new Response(null, { status: 404 });
    }
    const container = this.ctx.container!;
    if (!container.running) {
      container.start({ image: container.images.base, instance: "standard-1", enableInternet: false });
    }
    await container.setInactivityTimeout(90_000);
    const port = container.getTcpPort(8080);
    const body = await request.arrayBuffer();
    // The instance can be running before Python has loaded CP-SAT.
    for (let attempt = 0; attempt < 30; attempt++) {
      try {
        await port.fetch("http://optimizer/", { method: "HEAD" });
        break;
      } catch {
        if (!container.running || attempt === 29) return new Response(null, { status: 503 });
        await scheduler.wait(350);
      }
    }
    return port.fetch("http://optimizer/solve", { method: "POST", body });
  }
}

// Only the application Worker has a service binding to this entry point.
export default {
  fetch(request: Request, _env: Env, ctx: ExecutionContext) {
    return (ctx.exports.Optimizer as unknown as DurableObjectNamespace).getByName("schedule-v1").fetch(request);
  },
};
