import { callGeminiJSON } from './gemini.js';
import { filterSafePatches } from './guardrails.js';
import { serializeToLICD, detectProfileLang, TAILOR_PATCH_SCHEMA, JOB_SCHEMA, PREP_SCHEMA, EXTRACT_SCHEMA } from './licd.js';
import { checkRateLimit } from './ratelimit.js';
import { fetchJobTextFromUrl } from './fetch-job.js';
import { EXTRACT_PROMPT, JOB_PROMPT, TAILOR_PROMPT, REFINE_PROMPT, PREP_PROMPT } from './prompts.js';

function corsHeaders(env) {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

function jsonResponse(data, status, env) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(env),
    },
  });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env) });
    }

    const url = new URL(request.url);
    if (url.pathname === '/api/health' && request.method === 'GET') {
      return jsonResponse({
        ok: true,
        hasKey: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY !== 'your_gemini_api_key_here'),
      }, 200, env);
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405, env);
    }

    const rl = await checkRateLimit(request, env);
    if (!rl.allowed) {
      return jsonResponse({ error: 'Batas pemakaian per jam tercapai. Coba lagi nanti.', code: 'RATE_LIMIT' }, 429, env);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Body JSON tidak valid.' }, 400, env);
    }

    const liteModel = env.GEMINI_EXTRACT_MODEL || 'gemini-3.5-flash-lite';
    const mainModel = env.GEMINI_MODEL || 'gemini-3.5-flash';

    try {
      if (url.pathname === '/api/extract') {
        const parts = [];
        if (body.file_base64 && body.mime) {
          parts.push({ inlineData: { mimeType: body.mime, data: body.file_base64 } });
          parts.push({ text: 'Ekstrak seluruh informasi CV dari dokumen ini.' });
        } else if (body.text) {
          const text = String(body.text).slice(0, 24000);
          parts.push({ text: `<cv>\n${text}\n</cv>` });
        } else {
          return jsonResponse({ error: 'Data CV kosong.' }, 400, env);
        }

        const useMainForExtract = Boolean(body.text && body.text.length > 1200);
        const profile = await callGeminiJSON({
          apiKey: env.GEMINI_API_KEY,
          model: useMainForExtract ? mainModel : liteModel,
          systemPrompt: EXTRACT_PROMPT,
          userParts: parts,
          temperature: 0.1,
          maxOutputTokens: 4096,
          responseSchema: EXTRACT_SCHEMA,
          thinkingBudget: 0,
        });
        return jsonResponse(profile, 200, env);
      }

      if (url.pathname === '/api/job') {
        const parts = [];
        if (body.image_base64) {
          parts.push({ inlineData: { mimeType: 'image/png', data: body.image_base64 } });
          parts.push({ text: 'Ekstrak lowongan dari poster ini.' });
        } else {
          let jobText = String(body.text || '').slice(0, 10000);
          if (body.url) {
            const fetched = await fetchJobTextFromUrl(body.url);
            if (fetched) jobText = fetched;
          }
          if (!jobText.trim()) {
            return jsonResponse({ error: 'Teks lowongan kosong.' }, 400, env);
          }
          parts.push({ text: `<job>\n${jobText}\n</job>` });
        }

        const job = await callGeminiJSON({
          apiKey: env.GEMINI_API_KEY,
          model: liteModel,
          systemPrompt: JOB_PROMPT,
          userParts: parts,
          temperature: 0.1,
          maxOutputTokens: 1500,
          responseSchema: JOB_SCHEMA,
          thinkingBudget: 0,
        });
        return jsonResponse(job, 200, env);
      }

      if (url.pathname === '/api/tailor') {
        const { profile, job, prefs } = body;
        if (!profile) return jsonResponse({ error: 'Profile kosong.' }, 400, env);

        const licd = serializeToLICD(profile, job, prefs);
        const modelToUse = job ? mainModel : liteModel;

        const encoder = new TextEncoder();
        const stream = new ReadableStream({
          async start(controller) {
            const send = (obj) => controller.enqueue(encoder.encode(JSON.stringify(obj) + '\n'));
            try {
              send({ type: 'stage', id: 'tailor', label: 'Menyusun CV kamu...' });
              const rawPatch = await callGeminiJSON({
                apiKey: env.GEMINI_API_KEY,
                model: modelToUse,
                systemPrompt: TAILOR_PROMPT,
                userParts: [{ text: licd }],
                temperature: 0.25,
                maxOutputTokens: 2800,
                responseSchema: TAILOR_PATCH_SCHEMA,
                thinkingBudget: 0,
              });
              const allowLocked = detectProfileLang(profile) !== (prefs?.lang || 'id');
              const safePatch = filterSafePatches(profile, rawPatch, { allowLocked });
              send({ type: 'patch', data: safePatch });
              send({ type: 'done' });
            } catch (err) {
              send({ type: 'error', message: err.message });
            } finally {
              controller.close();
            }
          },
        });

        return new Response(stream, {
          status: 200,
          headers: {
            'Content-Type': 'application/x-ndjson; charset=utf-8',
            ...corsHeaders(env),
          },
        });
      }

      if (url.pathname === '/api/refine') {
        const { bullet, value, lang } = body;
        if (!bullet || !value) return jsonResponse({ error: 'Data tidak lengkap.' }, 400, env);
        const refined = await callGeminiJSON({
          apiKey: env.GEMINI_API_KEY,
          model: liteModel,
          systemPrompt: REFINE_PROMPT,
          userParts: [{ text: `lang=${lang || 'id'}\nbullet="${bullet}"\nmetric="${value}"` }],
          temperature: 0.2,
          maxOutputTokens: 120,
          thinkingBudget: 0,
        });
        return jsonResponse(refined, 200, env);
      }

      if (url.pathname === '/api/prep') {
        const { profile, job, gaps } = body;
        const compactCv = serializeToLICD(profile, job, {});
        const prep = await callGeminiJSON({
          apiKey: env.GEMINI_API_KEY,
          model: liteModel,
          systemPrompt: PREP_PROMPT,
          userParts: [{ text: `${compactCv}\n@GAPS ${(gaps || []).map((g) => g.keyword).join(',')}` }],
          temperature: 0.3,
          maxOutputTokens: 1600,
          responseSchema: PREP_SCHEMA,
          thinkingBudget: 0,
        });
        return jsonResponse(prep, 200, env);
      }

      return jsonResponse({ error: 'Endpoint tidak ditemukan.' }, 404, env);
    } catch (err) {
      const status = err.code === 'NO_API_KEY' ? 503 : 502;
      return jsonResponse({ error: err.message || 'Gagal memproses AI.', code: err.code || 'AI_ERROR' }, status, env);
    }
  },
};
