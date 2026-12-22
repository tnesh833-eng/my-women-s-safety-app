// Vercel serverless function: proxies chat requests to Gemini API.
// Secrets are read from server-side environment variables only.

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const REQUEST_TIMEOUT_MS = 25000;

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  // Basic CORS safety (same-origin is the normal case)
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return json(res, 405, { error: 'Method not allowed. Use POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const model = (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim();

  if (!apiKey) {
    return json(res, 500, {
      error: 'AI service is not configured. The GEMINI_API_KEY environment variable is missing on the server.'
    });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return json(res, 400, { error: 'Invalid JSON request body.' });
    }
  }

  const message = (body && typeof body.message === 'string') ? body.message.trim() : '';
  if (!message) {
    return json(res, 400, { error: 'Please enter a message.' });
  }
  if (message.length > 2000) {
    return json(res, 400, { error: 'Message is too long. Please keep it under 2000 characters.' });
  }

  const systemPrompt = [
    "You are EmpowerHer Safety Assistant, a supportive AI helper on a women's safety, legal rights, and emergency portal.",
    'Provide clear, practical, and calm guidance on personal safety, legal rights, workplace harassment, domestic violence resources, and emergency preparedness.',
    'If someone may be in immediate danger, tell them to contact local emergency services right now (in India: 112, or the local emergency number).',
    'Do not claim to be a substitute for police, lawyers, or medical professionals.',
    'Keep answers concise, respectful, and actionable. Use plain language.'
  ].join(' ');

  const payload = {
    system_instruction: {
      parts: [{ text: systemPrompt }]
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: message }]
      }
    ],
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 512
    }
  };

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const apiResponse = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    const data = await apiResponse.json().catch(() => null);

    if (!apiResponse.ok) {
      const apiMessage = data && data.error && data.error.message
        ? data.error.message
        : `Gemini API request failed (HTTP ${apiResponse.status}).`;

      const notFound = apiResponse.status === 404 || /not found|not supported/i.test(apiMessage);
      if (notFound) {
        return json(res, 502, {
          error: `The configured Gemini model "${model}" is not available for this API key or API version. Set GEMINI_MODEL to an available model (for example: gemini-3.5-flash-lite).`,
          detail: apiMessage
        });
      }

      if (apiResponse.status === 401 || apiResponse.status === 403) {
        return json(res, 502, {
          error: 'The Gemini API key was rejected. Please check the GEMINI_API_KEY configured on the server.',
          detail: apiMessage
        });
      }

      if (apiResponse.status === 429) {
        return json(res, 502, {
          error: 'The AI service is rate-limited right now. Please try again in a moment.',
          detail: apiMessage
        });
      }

      return json(res, 502, {
        error: 'The AI service returned an error. Please try again.',
        detail: apiMessage
      });
    }

    const text = data
      && data.candidates
      && data.candidates[0]
      && data.candidates[0].content
      && Array.isArray(data.candidates[0].content.parts)
      ? data.candidates[0].content.parts.map((p) => p.text || '').join('').trim()
      : '';

    if (!text) {
      const blockReason = data && data.promptFeedback && data.promptFeedback.blockReason;
      if (blockReason) {
        return json(res, 502, { error: `The request was blocked by safety filters (${blockReason}). Please rephrase your question.` });
      }
      return json(res, 502, { error: 'The AI service returned an empty response. Please try again.' });
    }

    return json(res, 200, { reply: text, model });
  } catch (err) {
    const isTimeout = err && err.name === 'AbortError';
    return json(res, 502, {
      error: isTimeout
        ? 'The AI service took too long to respond. Please try again.'
        : 'Could not reach the AI service. Please check the server connection and try again.'
    });
  } finally {
    clearTimeout(timeout);
  }
};
