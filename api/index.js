import worker from '../worker/src/index.js';

export const config = {
  runtime: 'edge',
};

export default function handler(request) {
  const env = {
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-3.5-flash',
    GEMINI_EXTRACT_MODEL: process.env.GEMINI_EXTRACT_MODEL || 'gemini-3.5-flash-lite',
    ALLOWED_ORIGIN: process.env.ALLOWED_ORIGIN || '*',
    RATE_LIMIT_HOURLY: process.env.RATE_LIMIT_HOURLY || '20',
    RATE_LIMIT_BURST_MIN: process.env.RATE_LIMIT_BURST_MIN || '6',
    UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL || '',
    UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN || '',
  };
  return worker.fetch(request, env);
}
