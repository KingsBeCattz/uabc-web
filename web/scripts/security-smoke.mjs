const base = process.argv[2];
if (!base || !/^https:\/\//.test(base)) {
  throw new Error("Usage: node scripts/security-smoke.mjs https://your-domain");
}

const checks = [
  ["home", "/", {}, 200],
  ["private profile", "/api/auth/profile?username=test", {}, 401],
  ["private messages", "/api/messages", {}, 401],
  ["private media", "/api/media/nonexistent", {}, 401],
  ["private schedule", "/api/plans/nonexistent", {}, 401],
  ["private support", "/api/support", {}, 401],
  ["development admin", "/api/auth/dev-admin", { method: "POST", headers: { origin: base } }, 403],
  ["invalid login", "/api/auth/login", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "probe@example.invalid", password: "not-a-real-password" }),
  }, 401],
  ["oversized login", "/api/auth/login", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "probe@example.invalid", password: "x".repeat(5_000) }),
  }, 413],
  ["invalid OTP", "/api/auth/otp/verify", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "probe@example.invalid", code: "000000" }),
  }, 400],
];

let failures = 0;
for (const [name, path, options, expected] of checks) {
  const response = await fetch(base + path, { ...options, redirect: "manual", signal: AbortSignal.timeout(10_000) });
  console.log(`${name}: ${response.status} (expected ${expected})`);
  if (response.status !== expected) failures++;
}
if (failures) process.exitCode = 1;
