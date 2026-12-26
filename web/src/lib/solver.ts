import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
export function runSolver(payload: unknown): Promise<string> {
  const root = path.resolve(process.cwd(), "..");
  const venv = path.join(root, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
  const python = process.env.PYTHON_BIN || (existsSync(venv) ? venv : process.platform === "win32" ? "python" : "python3");
  return new Promise((resolve, reject) => {
    const child = spawn(python, [path.join(root, "web/optimizer/container/solve_ortools.py")], { cwd: root, windowsHide: true });
    let output = "";
    let errors = "";
    const timer = setTimeout(() => child.kill(), 20_000);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => { output += chunk; if (output.length > 2_000_000) child.kill(); });
    child.stderr.on("data", (chunk: string) => { errors += chunk; });
    child.on("error", (error) => { clearTimeout(timer); reject(error); });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(output);
      else reject(new Error(errors || `Python exited with code ${code}`));
    });
    child.stdin.end(JSON.stringify(payload));
  });
}

export const engine = "Google OR-Tools CP-SAT";
