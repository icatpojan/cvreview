async function singleGeminiCall({
  apiKey,
  model,
  systemPrompt,
  userParts,
  temperature,
  maxOutputTokens,
  responseSchema,
  thinkingBudget,
}) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const generationConfig = {
    temperature,
    maxOutputTokens,
    responseMimeType: 'application/json',
  };

  if (responseSchema) {
    generationConfig.responseSchema = responseSchema;
  }

  // Disable hidden thinking tokens on supported Flash models (not flash-lite) for speed & token savings
  if (typeof thinkingBudget === 'number' && /^(gemini-2\.5|gemini-3\.5-flash$)/i.test(model)) {
    generationConfig.thinkingConfig = { thinkingBudget };
  }

  const body = {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: 'user', parts: userParts }],
    generationConfig,
  };

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 18000);
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ac.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(`Gemini HTTP ${res.status}`);
    err.status = res.status;
    err.detail = errText.slice(0, 200);
    throw err;
  }

  const json = await res.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!text) throw new Error('Empty Gemini response');

  return JSON.parse(text);
}

export async function callGeminiJSON({
  apiKey,
  model,
  systemPrompt,
  userParts,
  temperature = 0.25,
  maxOutputTokens = 1200,
  responseSchema = null,
  thinkingBudget = 0,
}) {
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    const err = new Error('GEMINI_API_KEY belum diatur.');
    err.code = 'NO_API_KEY';
    throw err;
  }

  const candidates = [model];
  if (model !== 'gemini-3.5-flash-lite') candidates.push('gemini-3.5-flash-lite');
  if (model !== 'gemini-flash-latest' && candidates.length < 2) candidates.push('gemini-flash-latest');

  let lastErr = null;
  for (let i = 0; i < candidates.length; i++) {
    try {
      return await singleGeminiCall({
        apiKey,
        model: candidates[i],
        systemPrompt,
        userParts,
        temperature,
        maxOutputTokens,
        responseSchema,
        thinkingBudget,
      });
    } catch (err) {
      lastErr = err;
      const retryable = err.status === 503 || err.status === 429 || err.status === 500 || err.name === 'AbortError' || err instanceof SyntaxError;
      if (!retryable || i === candidates.length - 1) throw err;
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  throw lastErr;
}
