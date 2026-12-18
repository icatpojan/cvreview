const memBuckets = new Map();

export async function checkRateLimit(request, env) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const limit = Number(env.RATE_LIMIT_HOURLY || 20);
  const hourBucket = Math.floor(Date.now() / 3600000);
  const key = `rl:${ip}:${hourBucket}`;

  if (env.RATE_LIMIT_KV) {
    const raw = await env.RATE_LIMIT_KV.get(key);
    const count = Number(raw || 0);
    if (count >= limit) return { allowed: false, remaining: 0 };
    await env.RATE_LIMIT_KV.put(key, String(count + 1), { expirationTtl: 3700 });
    return { allowed: true, remaining: limit - count - 1 };
  }

  const count = memBuckets.get(key) || 0;
  if (count >= limit) return { allowed: false, remaining: 0 };
  memBuckets.set(key, count + 1);
  return { allowed: true, remaining: limit - count - 1 };
}
