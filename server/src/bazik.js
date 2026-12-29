// Peman MonCash atravè Bazik (https://bazik.io).
// Kle yo rete sèlman sou sèvè a, nan .env: BAZIK_USER_ID, BAZIK_SECRET_KEY.
// Pa janm mete yo nan kòd la ni nan sit kliyan an.
//
// Jan sa mache:
//  1. Kiosk la mande yon peman → nou kreye yon "order" Bazik (POST /moncash/token).
//  2. Bazik ba nou yon redirectUrl (paj peman MonCash). Kiosk la montre l an QR,
//     oswa nou voye l pa SMS bay nimewo kliyan an tape a.
//  3. Kliyan an peye sou telefòn li.
//  4. Nou konfime ak GET /order/{orderId} (kiosk la ap mande chak 2-3 segonn,
//     epi webhook Bazik la deklanche menm verifikasyon an). Nou pa janm fè
//     yon webhook konfyans san nou pa verifye l dirèkteman nan API Bazik la.

const MAX_GDES = 75000;

export function bazikEnabled(cfg) {
  return Boolean(cfg.BAZIK_USER_ID && cfg.BAZIK_SECRET_KEY);
}

export function createBazik(cfg) {
  const base = (cfg.BAZIK_BASE_URL || 'https://api.bazik.io').replace(/\/+$/, '');
  let token = null;
  let expiresAt = 0;
  let pending = null;

  async function raw(method, path, body, auth = true) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
      if (auth) headers.Authorization = `Bearer ${await getToken()}`;
      const res = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: ctrl.signal });
      const text = await res.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text.slice(0, 300) }; }
      return { status: res.status, data };
    } finally { clearTimeout(timer); }
  }

  async function authenticate() {
    const { status, data } = await raw('POST', '/token', { userID: cfg.BAZIK_USER_ID, secretKey: cfg.BAZIK_SECRET_KEY }, false);
    if (status !== 200 || !data?.token) {
      const msg = data?.error?.message || data?.message || `HTTP ${status}`;
      throw Object.assign(new Error(`Bazik: koneksyon an pa pase (${msg})`), { status: 502 });
    }
    token = data.token;
    // expires_at ka an milisegonn oswa an segonn
    const exp = Number(data.expires_at) || 0;
    expiresAt = exp > 1e12 ? exp : exp ? exp * 1000 : Date.now() + 50 * 60 * 1000;
    return token;
  }

  async function getToken() {
    if (token && Date.now() < expiresAt - 5 * 60 * 1000) return token;
    if (!pending) pending = authenticate().finally(() => { pending = null; });
    return pending;
  }

  async function request(method, path, body) {
    let r = await raw(method, path, body);
    if (r.status === 401) { token = null; r = await raw(method, path, body); }
    if (r.status >= 400) {
      const msg = r.data?.error?.message || r.data?.message || `HTTP ${r.status}`;
      throw Object.assign(new Error(`Bazik: ${msg}`), { status: r.status === 400 ? 400 : 502, bazik: r.data });
    }
    return r.data;
  }

  return {
    /** Kreye yon peman MonCash. Retounen { orderId, redirectUrl, status }. */
    async createPayment({ gdes, referenceId, description, successUrl, errorUrl, webhookUrl, customerName }) {
      if (!(gdes > 0) || gdes > MAX_GDES) throw Object.assign(new Error(`Montan MonCash la dwe ant 1 ak ${MAX_GDES} HTG.`), { status: 400 });
      const [first, ...rest] = String(customerName || 'Kliyan D-eat').trim().split(/\s+/);
      const data = await request('POST', '/moncash/token', {
        gdes, referenceId, description, successUrl, errorUrl, webhookUrl,
        customerFirstName: first || 'Kliyan', customerLastName: rest.join(' ') || 'D-eat',
        metadata: { source: 'kiosk', referenceId },
      });
      if (!data?.orderId || !data?.redirectUrl) throw Object.assign(new Error('Bazik pa voye lyen peman an.'), { status: 502 });
      return { orderId: String(data.orderId), redirectUrl: String(data.redirectUrl), status: data.status };
    },
    /** Verifye yon peman. Retounen { status, amount, referenceId }. */
    async verify(orderId) {
      const data = await request('GET', `/order/${encodeURIComponent(orderId)}`);
      return { status: data?.status, amount: Number(data?.amount ?? data?.gourdes ?? 0), referenceId: data?.referenceId };
    },
  };
}
