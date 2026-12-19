import { callGeminiJSON } from './gemini.js';
import { filterSafePatches } from './guardrails.js';
import { serializeToLICD, detectProfileLang, TAILOR_PATCH_SCHEMA, JOB_SCHEMA, PREP_SCHEMA, EXTRACT_SCHEMA } from './licd.js';
import { checkRateLimit } from './ratelimit.js';
import { fetchJobTextFromUrl } from './fetch-job.js';
import { EXTRACT_PROMPT, JOB_PROMPT, TAILOR_PROMPT, REFINE_PROMPT, PREP_PROMPT } from './prompts.js';

const ALLOWED_EXTRACT_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_BODY_BYTES = 6 * 1024 * 1024;
const MAX_BASE64_CHARS = 5_500_000;

let memVisits = 0;
const memVisitIps = new Map();

async function handleVisits(request, env, increment) {
  const ip = request.headers.get('CF-Connecting-IP')
    || request.headers.get('x-real-ip')
    || (request.headers.get('x-forwarded-for') || '').split(',')[0].trim()
    || 'local';
  const hourBucket = Math.floor(Date.now() / 3600000);
  const ipKey = `${ip}:${hourBucket}`;
  const shouldCount = increment && !memVisitIps.has(ipKey);
  if (shouldCount) {
    if (memVisitIps.size > 2000) memVisitIps.clear();
    memVisitIps.set(ipKey, 1);
  }

  // 1. Optional Upstash Redis REST (persistent across Vercel Edge regions)
  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    try {
      const cmd = shouldCount ? 'incr/cvhelper:visits' : 'get/cvhelper:visits';
      const r = await fetch(`${env.UPSTASH_REDIS_REST_URL.replace(/\/$/, '')}/${cmd}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}` },
      });
      if (r.ok) {
        const data = await r.json();
        return Number(data?.result || 0);
      }
    } catch {
      // fall through to KV/memory
    }
  }

  // 2. Optional Cloudflare KV
  if (env.RATE_LIMIT_KV) {
    try {
      const raw = await env.RATE_LIMIT_KV.get('cvhelper:visits');
      let count = Number(raw || 0);
      if (shouldCount) {
        count += 1;
        await env.RATE_LIMIT_KV.put('cvhelper:visits', String(count));
      }
      return count;
    } catch {
      // fall through to memory
    }
  }

  // 3. In-memory fallback
  if (shouldCount) memVisits += 1;
  return Math.max(1, memVisits);
}

function isLocalOrigin(origin) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

function isOriginAllowed(request, url, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return true;
  if (origin === url.origin || isLocalOrigin(origin)) return true;
  const configured = String(env.ALLOWED_ORIGIN || '').trim();
  if (!configured || configured === '*') return false;
  return configured.split(',').map((s) => s.trim()).includes(origin);
}

function corsHeaders(request, url, env) {
  const origin = request.headers.get('Origin');
  const allowOrigin = origin && isOriginAllowed(request, url, env)
    ? origin
    : (env.ALLOWED_ORIGIN && env.ALLOWED_ORIGIN !== '*' ? env.ALLOWED_ORIGIN : url.origin);
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
}

function jsonResponse(data, status, request, url, env, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(request, url, env),
      ...extraHeaders,
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      if (!isOriginAllowed(request, url, env)) {
        return new Response(null, { status: 403 });
      }
      return new Response(null, { status: 204, headers: corsHeaders(request, url, env) });
    }

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return jsonResponse({
        ok: true,
        hasKey: Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY !== 'your_gemini_api_key_here'),
      }, 200, request, url, env);
    }

    if (url.pathname === '/api/visits' && (request.method === 'GET' || request.method === 'POST')) {
      if (request.method === 'POST' && !isOriginAllowed(request, url, env)) {
        return jsonResponse({ error: 'Origin tidak diizinkan.' }, 403, request, url, env);
      }
      const visits = await handleVisits(request, env, request.method === 'POST');
      return jsonResponse({ visits }, 200, request, url, env, { 'Cache-Control': 'no-store' });
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Method not allowed' }, 405, request, url, env);
    }

    if (!isOriginAllowed(request, url, env)) {
      return jsonResponse({ error: 'Origin tidak diizinkan.', code: 'FORBIDDEN_ORIGIN' }, 403, request, url, env);
    }

    const contentLen = Number(request.headers.get('content-length') || 0);
    if (contentLen > MAX_BODY_BYTES) {
      return jsonResponse({ error: 'Ukuran request terlalu besar (maks 6 MB).', code: 'PAYLOAD_TOO_LARGE' }, 413, request, url, env);
    }

    const rl = await checkRateLimit(request, env);
    if (!rl.allowed) {
      return jsonResponse(
        { error: rl.reason || 'Batas pemakaian tercapai. Coba lagi nanti.', code: 'RATE_LIMIT' },
        429,
        request,
        url,
        env,
        { 'Retry-After': String(rl.retryAfter || 60), 'X-RateLimit-Remaining': '0' }
      );
    }

    let body;
    try {
      const rawText = await request.text();
      if (rawText.length > MAX_BODY_BYTES) {
        return jsonResponse({ error: 'Ukuran request terlalu besar.', code: 'PAYLOAD_TOO_LARGE' }, 413, request, url, env);
      }
      body = JSON.parse(rawText);
    } catch {
      return jsonResponse({ error: 'Body JSON tidak valid.' }, 400, request, url, env);
    }

    const liteModel = env.GEMINI_EXTRACT_MODEL || 'gemini-3.5-flash-lite';
    const mainModel = env.GEMINI_MODEL || 'gemini-3.5-flash';

    try {
      if (url.pathname === '/api/extract') {
        const parts = [];
        if (body.file_base64 && body.mime) {
          if (!ALLOWED_EXTRACT_MIMES.has(String(body.mime).toLowerCase())) {
            return jsonResponse({ error: 'Tipe file tidak didukung.', code: 'BAD_MIME' }, 400, request, url, env);
          }
          if (String(body.file_base64).length > MAX_BASE64_CHARS) {
            return jsonResponse({ error: 'Ukuran file terlalu besar (maks 4 MB).', code: 'PAYLOAD_TOO_LARGE' }, 413, request, url, env);
          }
          parts.push({ inlineData: { mimeType: body.mime, data: body.file_base64 } });
          parts.push({ text: 'Ekstrak seluruh informasi CV dari dokumen ini.' });
        } else if (body.text) {
          const text = String(body.text).slice(0, 24000);
          parts.push({ text: `<cv>\n${text}\n</cv>` });
        } else {
          return jsonResponse({ error: 'Data CV kosong.' }, 400, request, url, env);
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
        return jsonResponse(profile, 200, request, url, env);
      }

      if (url.pathname === '/api/job') {
        const parts = [];
        if (body.image_base64) {
          if (String(body.image_base64).length > MAX_BASE64_CHARS) {
            return jsonResponse({ error: 'Ukuran gambar terlalu besar.', code: 'PAYLOAD_TOO_LARGE' }, 413, request, url, env);
          }
          parts.push({ inlineData: { mimeType: 'image/png', data: body.image_base64 } });
          parts.push({ text: 'Ekstrak lowongan dari poster ini.' });
        } else {
          let jobText = String(body.text || '').slice(0, 10000);
          if (body.url) {
            const fetched = await fetchJobTextFromUrl(body.url);
            if (fetched) jobText = fetched;
          }
          if (!jobText.trim()) {
            return jsonResponse({ error: 'Teks lowongan kosong.' }, 400, request, url, env);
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
        return jsonResponse(job, 200, request, url, env);
      }

      if (url.pathname === '/api/tailor') {
        const { profile, job, prefs } = body;
        if (!profile) return jsonResponse({ error: 'Profile kosong.' }, 400, request, url, env);

        const licd = serializeToLICD(profile, job, prefs).slice(0, 28000);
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
            ...corsHeaders(request, url, env),
          },
        });
      }

      if (url.pathname === '/api/refine') {
        const bullet = String(body.bullet || '').slice(0, 500);
        const value = String(body.value || '').slice(0, 120);
        const lang = body.lang;
        if (!bullet || !value) return jsonResponse({ error: 'Data tidak lengkap.' }, 400, request, url, env);
        const refined = await callGeminiJSON({
          apiKey: env.GEMINI_API_KEY,
          model: liteModel,
          systemPrompt: REFINE_PROMPT,
          userParts: [{ text: `lang=${lang || 'id'}\nbullet="${bullet}"\nmetric="${value}"` }],
          temperature: 0.2,
          maxOutputTokens: 120,
          thinkingBudget: 0,
        });
        return jsonResponse(refined, 200, request, url, env);
      }

      if (url.pathname === '/api/prep') {
        const { profile, job, gaps } = body;
        const compactCv = serializeToLICD(profile, job, {}).slice(0, 20000);
        const prep = await callGeminiJSON({
          apiKey: env.GEMINI_API_KEY,
          model: liteModel,
          systemPrompt: PREP_PROMPT,
          userParts: [{ text: `${compactCv}\n@GAPS ${(gaps || []).slice(0, 15).map((g) => g.keyword).join(',')}` }],
          temperature: 0.3,
          maxOutputTokens: 1600,
          responseSchema: PREP_SCHEMA,
          thinkingBudget: 0,
        });
        return jsonResponse(prep, 200, request, url, env);
      }

      return jsonResponse({ error: 'Endpoint tidak ditemukan.' }, 404, request, url, env);
    } catch (err) {
      const status = err.code === 'NO_API_KEY' ? 503 : 502;
      return jsonResponse({ error: err.message || 'Gagal memproses AI.', code: err.code || 'AI_ERROR' }, status, request, url, env);
    }
  },
};
