const memBuckets = new Map();

function getClientIp(request) {
  const cf = request.headers.get('CF-Connecting-IP');
  if (cf) return cf.trim();
  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  const xff = request.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return 'local';
}

function pruneBuckets(nowHour, nowMin) {
  if (memBuckets.size <= 1000) return;
  for (const key of memBuckets.keys()) {
    if (!key.endsWith(`:${nowHour}`) && !key.endsWith(`:${nowMin}`)) {
      memBuckets.delete(key);
    }
  }
}

async function incrementBucket(key, limit, ttlSec, env) {
  if (env.RATE_LIMIT_KV) {
    const raw = await env.RATE_LIMIT_KV.get(key);
    const count = Number(raw || 0);
    if (count >= limit) return { allowed: false, remaining: 0 };
    await env.RATE_LIMIT_KV.put(key, String(count + 1), { expirationTtl: ttlSec });
    return { allowed: true, remaining: limit - count - 1 };
  }

  const count = memBuckets.get(key) || 0;
  if (count >= limit) return { allowed: false, remaining: 0 };
  memBuckets.set(key, count + 1);
  return { allowed: true, remaining: limit - count - 1 };
}

export async function checkRateLimit(request, env) {
  const ip = getClientIp(request);
  const hourlyLimit = Math.max(1, Number(env.RATE_LIMIT_HOURLY || 20));
  const burstLimit = Math.max(1, Number(env.RATE_LIMIT_BURST_MIN || 6));

  const nowMs = Date.now();
  const hourBucket = Math.floor(nowMs / 3600000);
  const minBucket = Math.floor(nowMs / 60000);
  pruneBuckets(hourBucket, minBucket);

  const burst = await incrementBucket(`rl:m:${ip}:${minBucket}`, burstLimit, 90, env);
  if (!burst.allowed) {
    return { allowed: false, remaining: 0, retryAfter: 60, reason: 'Terlalu banyak permintaan dalam 1 menit.' };
  }

  const hourly = await incrementBucket(`rl:h:${ip}:${hourBucket}`, hourlyLimit, 3700, env);
  if (!hourly.allowed) {
    return { allowed: false, remaining: 0, retryAfter: 3600, reason: 'Batas pemakaian per jam tercapai. Coba lagi nanti.' };
  }

  return { allowed: true, remaining: hourly.remaining, retryAfter: 0, reason: '' };
}
