// Vercel serverless function behind the price list form (POST /api/lead).
// It emails each lead through Resend, with reply_to set to the visitor.
// Settings in the Vercel project: RESEND_API_KEY (secret), LEAD_TO_EMAIL, LEAD_FROM_EMAIL.
// Optional: ALLOWED_ORIGINS, a comma-separated list of extra origins allowed to post.

const LIMITS = { name: 120, email: 200, phone: 60, country: 80, interest: 200, message: 3000, page: 500, consentAt: 40 };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function allowedOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const extra = String(process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  try {
    return new URL(origin).host === host || extra.includes(origin);
  } catch {
    return false;
  }
}

function clean(body) {
  const out = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    const value = body[key];
    if (value === undefined || value === null) continue;
    out[key] = String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
  }
  return out;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }
  if (!allowedOrigin(req)) return res.status(403).json({ ok: false, error: 'origin' });
  if (!String(req.headers['content-type'] || '').includes('application/json')) return res.status(415).json({ ok: false, error: 'json_only' });

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  // Honeypot: people never see the "company" field, bots fill it. Answer as if it worked.
  if (body.company) return res.status(200).json({ ok: true });

  const lead = clean(body);
  if (!lead.name || !EMAIL.test(lead.email || '') || !body.consent) return res.status(400).json({ ok: false, error: 'invalid' });

  const { RESEND_API_KEY, LEAD_TO_EMAIL, LEAD_FROM_EMAIL } = process.env;
  if (!RESEND_API_KEY || !LEAD_TO_EMAIL || !LEAD_FROM_EMAIL) return res.status(503).json({ ok: false, error: 'not_configured' });

  const lines = [
    `Name: ${lead.name}`,
    `Email: ${lead.email}`,
    `Phone or WhatsApp: ${lead.phone || '-'}`,
    `Country: ${lead.country || '-'}`,
    `Interested in: ${lead.interest || '-'}`,
    '',
    lead.message || '(no message)',
    '',
    `Consent given: ${lead.consentAt || new Date().toISOString()}`,
    `Page: ${lead.page || '-'}`,
  ];

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: LEAD_FROM_EMAIL,
        to: LEAD_TO_EMAIL.split(',').map((s) => s.trim()).filter(Boolean),
        reply_to: lead.email,
        subject: `Satoshi Paradise price list request: ${lead.name}`.slice(0, 180),
        text: lines.join('\n'),
      }),
    });
    if (!r.ok) {
      console.error('Resend error', r.status, (await r.text()).slice(0, 500));
      return res.status(502).json({ ok: false, error: 'send_failed' });
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Resend request failed', err);
    return res.status(502).json({ ok: false, error: 'send_failed' });
  }
}
