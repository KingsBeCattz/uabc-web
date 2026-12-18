/** Transactional email markup: simple inline styles and a text fallback for mail clients. */
export function verificationEmail(code: string) {
  if (!/^\d{6}$/.test(code)) throw new Error("Invalid verification code");

  const subject = "Confirma tu correo en UABC.app";
  const text = [
    "Hola,",
    "",
    "Escribe este código en UABC.app para confirmar tu correo:",
    "",
    code,
    "",
    "El código vence en 10 minutos. Si no intentaste crear una cuenta, puedes ignorar este mensaje.",
    "",
    "UABC.app",
  ].join("\n");

  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${subject}</title></head>
<body style="margin:0;padding:0;background:#ffffff;color:#202420;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;background:#ffffff;"><tr><td align="center" style="padding:40px 24px;">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:480px;border-collapse:collapse;text-align:left;">
<tr><td style="padding:0 0 32px;font-size:18px;font-weight:700;color:#202420;">UABC.app</td></tr>
<tr><td style="padding:0 0 16px;font-size:16px;line-height:1.5;">Hola,</td></tr>
<tr><td style="padding:0 0 24px;font-size:16px;line-height:1.5;">Escribe este código en UABC.app para confirmar tu correo:</td></tr>
<tr><td style="padding:0 0 24px;font-size:30px;line-height:1.2;font-weight:700;letter-spacing:4px;font-variant-numeric:tabular-nums;">${code}</td></tr>
<tr><td style="padding:0 0 32px;font-size:14px;line-height:1.6;color:#526057;">El código vence en 10 minutos. Si no intentaste crear una cuenta, puedes ignorar este mensaje.</td></tr>
<tr><td style="padding:16px 0 0;border-top:1px solid #e3e8e4;font-size:13px;color:#68746a;">UABC.app</td></tr>
</table></td></tr></table></body></html>`;

  return { subject, text, html };
}
