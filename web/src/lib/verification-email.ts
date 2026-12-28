/** Transactional email markup with a plain-text fallback. */
export function verificationEmail(code: string, new_user = true) {
  if (!/^\d{6}$/.test(code)) throw new Error("Invalid verification code");

  const subject = "Confirma tu correo en UABC.app";
  const text = [
    "Hola,",
    "",
    new_user ? "Usa este código para terminar de crear tu cuenta en UABC.app:" : "Usa este código para confirmar tu nuevo correo en UABC.app:",
    "",
    code,
    "",
    "El código vence en 10 minutos.",
    "",
    new_user ? "Si no intentaste crear una cuenta, puedes ignorar este mensaje." : "Si no intentaste cambiar tu correo, puedes ignorar este mensaje.",
    "",
    "UABC.app",
  ].join("\n");

  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${subject}</title></head>
<body style="margin:0;padding:0;background-color:#f4f6f4;color:#18231c;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;background-color:#f4f6f4;"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:520px;border-collapse:collapse;background-color:#ffffff;border:1px solid #dce5dd;border-radius:16px;overflow:hidden;text-align:left;">
<tr><td style="padding:20px 28px;background-color:#006b3c;">
  <img src="https://uabc.app/uabc-app-logo-white.png" alt="UABC.app" width="150" height="55" style="display:block;width:150px;height:auto;border:0;outline:none;text-decoration:none;" />
</td></tr>
<tr><td style="padding:36px 28px 32px;">
  <p style="margin:0 0 12px;font-size:13px;line-height:20px;font-weight:600;color:#53665a;">Hola,</p>
  <h1 style="margin:0 0 16px;font-size:28px;line-height:34px;font-weight:700;letter-spacing:-0.5px;color:#18231c;">Confirma tu correo</h1>
  <p style="margin:0 0 28px;font-size:16px;line-height:25px;color:#334139;">${new_user ? "Usa este código para terminar de crear tu cuenta en UABC.app:" : "Usa este código para confirmar tu nuevo correo en UABC.app:"}</p>
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;background-color:#eff8f1;border:1px solid #c9e4d1;border-radius:10px;"><tr><td align="center" style="padding:20px 12px;">
    <p style="margin:0 0 8px;font-size:12px;line-height:16px;font-weight:600;color:#396b4b;">Tu código de verificación</p>
    <p style="margin:0;font-size:32px;line-height:40px;font-weight:700;letter-spacing:7px;font-variant-numeric:tabular-nums;color:#005d35;">${code}</p>
  </td></tr></table>
  <p style="margin:20px 0 0;font-size:14px;line-height:22px;color:#53665a;">El código vence en <strong style="color:#25372b;">10 minutos</strong>.</p>
</td></tr>
<tr><td style="padding:20px 28px;border-top:1px solid #e4eae5;background-color:#fbfcfb;">
  <p style="margin:0;font-size:13px;line-height:21px;color:#607168;">${new_user ? "Si no intentaste crear una cuenta, puedes ignorar este mensaje." : "Si no intentaste cambiar tu correo, puedes ignorar este mensaje."}</p>
</td></tr>
</table></td></tr></table></body></html>`;

  return { subject, text, html };
}
