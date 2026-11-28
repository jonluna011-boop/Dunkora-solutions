module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const apiKey = process.env.GROQ_API_KEY || (req.body && req.body.apiKey) || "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";
  if (!apiKey) return res.status(500).json({ error: "Missing GROQ_API_KEY" });

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const { model, modelsChain, messages, temperature = 0.3, max_tokens = 900 } = body;
    const candidates = Array.from(
      new Set([model, ...(Array.isArray(modelsChain) ? modelsChain : []), "llama-3.1-8b-instant", "openai/gpt-oss-120b"].filter(Boolean))
    );

    let lastError = null;
    for (const candidate of candidates) {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + apiKey
        },
        body: JSON.stringify({
          model: candidate,
          messages: Array.isArray(messages) ? messages : [],
          temperature,
          max_tokens
        })
      });

      const data = await r.json().catch(() => ({}));
      if (r.ok && data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) {
        return res.status(200).json({
          text: data.choices[0].message.content.trim(),
          usedModel: candidate
        });
      }
      lastError = (data && data.error && data.error.message) || ("HTTP " + r.status);
    }

    return res.status(502).json({ error: lastError || "Groq request failed" });
  } catch (err) {
    return res.status(500).json({ error: (err && err.message) || "Server error" });
  }
};
