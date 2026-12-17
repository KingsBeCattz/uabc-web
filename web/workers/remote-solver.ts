import { env } from "cloudflare:workers";
import { runSolver as fallback, type RequestData } from "./solver";

export { engine } from "./solver";

export async function runSolver(input: RequestData) {
  try {
    const response = await env.OPTIMIZER.fetch("https://optimizer/solve", {
      method: "POST",
      body: JSON.stringify(input),
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error("Optimizer HTTP " + response.status);
    const text = await response.text();
    const result = JSON.parse(text);
    if (result?.engine !== "Google OR-Tools CP-SAT" || !Array.isArray(result.plans)) {
      throw new Error("Invalid optimizer response");
    }
    return text;
  } catch (error) {
    console.warn("Using local schedule fallback", error instanceof Error ? error.message : "unavailable");
    return fallback(input);
  }
}
