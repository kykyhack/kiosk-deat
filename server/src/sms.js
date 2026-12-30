// Voye SMS (kòd koneksyon kliyan yo).
// SMS_PROVIDER=twilio → itilize Twilio (TWILIO_SID, TWILIO_TOKEN, TWILIO_FROM).
// SMS_PROVIDER=dev    → pa voye anyen; API a retounen kòd la (pou tès sèlman, JAMÈ an pwodiksyon).
export async function sendSms(cfg, to, body) {
  const provider = cfg.SMS_PROVIDER || 'dev';
  if (provider === 'dev') {
    console.log(`[sms:dev] ${to}: ${body}`);
    return { ok: true, dev: true };
  }
  if (provider === 'twilio') {
    const auth = Buffer.from(`${cfg.TWILIO_SID}:${cfg.TWILIO_TOKEN}`).toString('base64');
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${cfg.TWILIO_SID}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ To: to, From: cfg.TWILIO_FROM, Body: body }),
    });
    if (!res.ok) {
      let msg = '';
      try { const j = await res.json(); msg = `${j.code || ''} ${j.message || ''}`.trim(); } catch { /* */ }
      throw new Error(`SMS pa pase (${res.status}${msg ? `: ${msg}` : ''})`);
    }
    return { ok: true };
  }
  throw new Error(`SMS_PROVIDER enkoni: ${provider}`);
}

/** Nimewo ayisyen 8 chif → +509XXXXXXXX. Aksepte tou yon nimewo ak kòd peyi (+1..., 509...). */
export function normalizePhone(raw) {
  const s = String(raw || '').trim();
  const d = s.replace(/\D/g, '');
  if (/^\d{8}$/.test(d)) return `+509${d}`;
  if (/^509\d{8}$/.test(d)) return `+${d}`;
  if (s.startsWith('+') && d.length >= 10 && d.length <= 15) return `+${d}`;
  if (/^1\d{10}$/.test(d)) return `+${d}`;
  return null;
}

export const smsEnabled = (cfg) => (cfg.SMS_PROVIDER || 'dev') !== 'dev';
