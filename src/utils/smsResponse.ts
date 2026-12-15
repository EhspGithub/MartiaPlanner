// A gateway can reject an SMS in a 200 response. Never retry an ambiguous send automatically.
export function gatewayAccepted(provider: string, text: string): boolean {
  let body;
  try { body = JSON.parse(text); }
  catch { return provider === 'custom' && !/^\s*</.test(text); }
  if (body === false || body?.success === false || body?.status === false || body?.error) return false;
  switch (provider) {
    case 'kavenegar': return Number(body?.return?.status) === 200;
    case 'smsir': return Number(body?.status) === 1;
    case 'melipayamak': return Number(body?.RetStatus) === 1;
    case 'farazsms': return body?.status === 'OK' || body?.status === true ||
      Number(body?.status) === 200 || Number(body?.meta?.status_code) === 200;
    case 'custom': return true;
    default: return false;
  }
}

export const SMS_UNCONFIRMED = 'پذیرش پیامک تأیید نشد. پیش از ارسال دوباره، وضعیت را در پنل پیامک بررسی کنید.';
