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
    if (!res.ok) throw new Error(`SMS pa pase (${res.status})`);
    return { ok: true };
  }
  throw new Error(`SMS_PROVIDER enkoni: ${provider}`);
}
