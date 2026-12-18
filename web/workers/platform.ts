import { env } from "cloudflare:workers";

function prepare(sql: string) {
  const statement = env.DB.prepare(sql);
  const bind = (args: unknown[]) => args.length ? statement.bind(...args) : statement;
  return {
    async get(...args: unknown[]) { return (await bind(args).first()) ?? undefined; },
    async all(...args: unknown[]) { return (await bind(args).all()).results; },
    async run(...args: unknown[]) { return (await bind(args).run()).meta; },
  };
}

export function db() { return { prepare }; }

export async function batch(rows: [string, ...unknown[]][]) {
  await env.DB.batch(rows.map(([sql, ...args]) => env.DB.prepare(sql).bind(...args)));
}

export async function storeMedia(data: Uint8Array | null) {
  if (!data) return null;
  const key = crypto.randomUUID();
  await env.MEDIA.put(key, data);
  return key;
}

export async function deleteMedia(key: Uint8Array | string | null) {
  if (typeof key === "string") await env.MEDIA.delete(key);
}

export async function readMedia(key: string) {
  const object = await env.MEDIA.get(key);
  if (!object) throw new Error("Media unavailable");
  return object.body;
}

export async function checkMediaStore() { await env.MEDIA.list({ limit: 1 }); }

export async function deliverCode(email: string, code: string) {
  await env.EMAIL.send({
    from: "registro@mail.uabc.app",
    to: email,
    subject: "Verifica tu cuenta de UABC.app",
    text: `Tu código de registro es ${code}. Caduca en 10 minutos. Si no lo solicitaste, ignora este correo.`,
  });
  return { ok: true };
}

export async function canSendCode(request: Request, email: string) {
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  const { success } = await env.OTP_LIMIT.limit({ key: "ip:" + ip });
  return success && (await env.OTP_LIMIT.limit({ key: "email:" + email })).success;
}

export async function canAttemptLogin(request: Request, email: string) {
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  const { success } = await env.LOGIN_LIMIT.limit({ key: "ip:" + ip });
  return success && (await env.LOGIN_LIMIT.limit({ key: "email:" + email })).success;
}
