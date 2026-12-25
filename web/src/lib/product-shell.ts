/** User agents that should open the product (login/dashboard), not the marketing landing. */
export function isProductShellUserAgent(ua: string): boolean {
  if (!ua) return false;
  if (/Capacitor/i.test(ua)) return true;
  if (/iPhone|iPod/i.test(ua)) return true;
  if (/Android/i.test(ua) && /Mobile/i.test(ua)) return true;
  return false;
}

export const productShellPhoneQuery = "(max-width: 700px)";
