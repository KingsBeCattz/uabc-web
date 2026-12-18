/** Transactional email markup: inline styles and a text fallback for mail clients. */
export function verificationEmail(code: string) {
  if (!/^\d{6}$/.test(code)) throw new Error("Invalid verification code");

  const text = [
    "Verifica tu correo en UABC.app",
    "",
    `Tu código de verificación es: ${code}`,
    "",
    "Escríbelo en la página donde estás creando tu cuenta. Caduca en 10 minutos.",
    "Si no solicitaste este código, puedes ignorar este correo.",
    "",
    "UABC.app · https://uabc.app",
  ].join("\n");

  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Verifica tu correo · UABC.app</title></head>
<body style="margin:0;padding:0;background:#f5f6f5;color:#1b211e;font-family:Arial,Helvetica,sans-serif;">
<span style="display:none!important;visibility:hidden;opacity:0;height:0;width:0;overflow:hidden;">Tu código para entrar a UABC.app. Vence en 10 minutos.</span>
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;background:#f5f6f5;"><tr><td align="center" style="padding:40px 16px;">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:520px;border-collapse:collapse;">
<tr><td style="padding:0 4px 20px;font-size:22px;font-weight:800;letter-spacing:-.04em;color:#00723f;">UABC<span style="color:#1b211e;">.app</span></td></tr>
<tr><td style="padding:36px 36px 32px;border:1px solid #dce4df;border-radius:16px;background:#ffffff;">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;">
<tr><td style="padding:0 0 8px;font-size:13px;font-weight:700;color:#00723f;">VERIFICACIÓN DE CORREO</td></tr>
<tr><td style="padding:0 0 12px;font-size:27px;line-height:1.2;font-weight:700;letter-spacing:-.03em;color:#1b211e;">Tu código para comenzar</td></tr>
<tr><td style="padding:0 0 24px;font-size:15px;line-height:1.6;color:#526057;">Escribe este código en la página donde estás creando tu cuenta.</td></tr>
<tr><td align="center" style="padding:20px 12px;border:1px solid #b9d9c5;border-radius:12px;background:#f0f8f3;font-size:32px;line-height:1.2;font-weight:700;letter-spacing:.18em;color:#006b3d;font-variant-numeric:tabular-nums;">${code}</td></tr>
<tr><td style="padding:22px 0 0;font-size:14px;line-height:1.5;color:#526057;">El código caduca en <strong style="color:#1b211e;">10 minutos</strong>.</td></tr>
</table></td></tr>
<tr><td style="padding:18px 4px 0;font-size:12px;line-height:1.6;color:#6d7870;">Si no solicitaste este correo, puedes ignorarlo. Nunca compartas tu código con nadie.</td></tr>
<tr><td style="padding:16px 4px 0;font-size:12px;color:#6d7870;">UABC.app · <a href="https://uabc.app" style="color:#00723f;text-decoration:none;">uabc.app</a></td></tr>
</table></td></tr></table></body></html>`;

  return { subject: "Tu código de verificación de UABC.app", text, html };
}
