import { getState, setState } from './store.js';

export const STEP_ROUTES = {
  intake: '/',
  studio: '/studio',
};

const LEGACY_TO_STEP = {
  '/': 'intake',
  '/mulai': 'intake',
  '/upload': 'intake',
  '/isi-data': 'intake',
  '/konfirmasi': 'intake',
  '/lowongan': 'intake',
  '/proses': 'studio',
  '/hasil': 'studio',
  '/studio': 'studio',
};

export const STEP_PROGRESS = {
  intake: { index: 1, total: 2 },
  studio: { index: 2, total: 2 },
};

export function stepFromPath(pathname) {
  return LEGACY_TO_STEP[pathname] || 'intake';
}

export function canEnterStep(step, state = getState()) {
  if (step === 'intake') return true;
  if (step === 'studio') {
    const q = state.quickInput;
    const hasFormContent =
      q?.experiences?.some((e) => e.title?.trim()) ||
      q?.projects?.some((p) => p.name?.trim()) ||
      q?.educations?.some((ed) => ed.degree?.trim() || ed.school?.trim());
    return Boolean(
      state.result ||
      state.cvFile ||
      state.profile ||
      (q?.name?.trim() && (q?.freeText?.trim() || hasFormContent))
    );
  }
  return true;
}

export function go(step, { replace = false } = {}) {
  const target = canEnterStep(step) ? step : 'intake';
  const path = STEP_ROUTES[target] || '/';
  if (window.location.pathname !== path) {
    if (replace) {
      window.history.replaceState({ step: target }, '', path);
    } else {
      window.history.pushState({ step: target }, '', path);
    }
  }
  setState({ step: target });
  window.scrollTo({ top: 0, behavior: 'instant' });
}
