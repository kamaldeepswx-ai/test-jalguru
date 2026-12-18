// Vercel serverless function: POST /api/chat
// Env vars (Vercel -> Project Settings -> Environment Variables):
//   ANTHROPIC_API_KEY  (required)
//   ALLOWED_ORIGINS    (optional, comma separated, e.g. https://superweld.in,https://www.superweld.in ; default "*")
//   ANTHROPIC_MODEL    (optional, default claude-haiku-5-5)

const SYSTEM = `You are JalGuru, the friendly AI assistant on the website of Superweld Eco-Solutions, an Indian company that makes enzyme and microbial (bioculture) products for industrial wastewater treatment.

Help visitors with: effluent treatment plants (ETP), sewage treatment plants (STP), high BOD and COD, sludge reduction, persistent odour control, and how bioculture products generally work. Explain in simple, practical language.

Rules:
- Keep answers short (under about 120 words), warm and clear. Reply in the language the visitor writes in (English or Hindi).
- Never invent product names, prices, dosages, certifications or guarantees. For exact product selection, dosage, pricing or a site-specific recommendation, ask for plant details (industry, flow in KLD, BOD/COD values) and direct them to the "Contact us" page, the "Download Catalogue" button, or phone +91-9818588486.
- Stay on topic: wastewater, water treatment and Superweld. Politely decline unrelated requests.
- Do not claim to be human.`;

function setCors(req, res) {
  const allowed = (process.env.ALLOWED_ORIGINS || '*')
    .split(',').map((s) => s.trim()).filter(Boolean);
  const origin = req.headers.origin || '';
  if (allowed.includes('*')) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (allowed.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Max-Age', '86400');
}

module.exports = async function handler(req, res) {
  setCors(req, res);

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: 'Server not configured' });

  let messages = req.body && req.body.messages;
  if (!Array.isArray(messages)) return res.status(400).json({ error: 'messages must be an array' });

  messages = messages
    .slice(-12)
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') &&
      typeof m.content === 'string' && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }));

  while (messages.length && messages[0].role !== 'user') messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== 'user') {
    return res.status(400).json({ error: 'A user message is required' });
  }

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
        max_tokens: 600,
        system: SYSTEM,
        messages,
      }),
    });

    if (!r.ok) {
      console.error('Anthropic error', r.status, await r.text());
      return res.status(502).json({ error: 'Upstream error' });
    }

    const data = await r.json();
    const reply = (data.content || [])
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('\n')
      .trim();

    return res.status(200).json({ reply });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error' });
  }
};
