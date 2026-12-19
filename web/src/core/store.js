import { idbGet, idbSet, idbClear } from './idb.js';

export function createInitialState() {
  return {
    step: 'intake', // 'intake' | 'studio'
    updatedAt: null,
    intakeMode: 'upload', // 'upload' | 'scratch'
    hasCv: true,
    cvFile: null, // { name, size, type, pages, text, structure, thumbDataUrl, base64?, inventory? }
    quickInput: {
      mode: 'freeform', // 'freeform' | 'form'
      freeText: '',
      name: '',
      email: '',
      phone: '',
      location: '',
      linkedin: '',
      experiences: [{ title: '', company: '', start: '', end: '', bullets: '' }],
      projects: [{ name: '', tech: '', link: '', bullets: '' }],
      educations: [{ degree: '', school: '', year: '', gpa: '' }],
      achievements: '',
      skills: '',
    },
    photo: null, // { dataUrl, bg, shape, qualityNotes }
    prefs: {
      field: '',
      lang: 'id',
      withPhoto: false,
      level: 'junior',
      template: 'modern', // 'modern' | 'classic' | 'tech'
      density: 'normal', // 'normal' | 'compact'
    },
    profile: null, // CandidateProfile v2
    jobInput: {
      open: false,
      rawText: '',
      url: '',
      imageBase64: null,
      imageName: '',
    },
    job: null,
    result: null, // { cv, changes, questions, requirements, suggestions, evidenceGraph }
    usedFallback: false,
    answers: {},
    scores: {
      ats: { before: 0, after: 0, breakdownBefore: null, breakdownAfter: null },
      match: null,
    },
    prep: null,
    ui: {
      tab: 'suggestions', // 'suggestions' | 'requirements' | 'prep' | 'diff'
      mobilePane: 'cv', // 'cv' | 'side'
      showcaseRole: 'programmer',
      showcaseAfter: true,
      compareOriginal: false,
      flashBulletId: null,
    },
  };
}

const listeners = new Set();
let state = createInitialState();
let persistTimer = null;

export function getState() {
  return state;
}

export function setState(patch, options = {}) {
  const next = typeof patch === 'function' ? patch(state) : { ...state, ...patch };
  state = { ...next, updatedAt: Date.now() };
  listeners.forEach((fn) => fn(state));
  if (!options.skipPersist) {
    clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      idbSet('session', state);
    }, 300);
  }
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export async function hydrateStore() {
  const saved = await idbGet('session');
  if (saved && typeof saved === 'object') {
    const def = createInitialState();
    state = {
      ...def,
      ...saved,
      prefs: { ...def.prefs, ...(saved.prefs || {}) },
      quickInput: { ...def.quickInput, ...(saved.quickInput || {}) },
      jobInput: { ...def.jobInput, ...(saved.jobInput || {}) },
      ui: { ...def.ui, ...(saved.ui || {}), flashBulletId: null },
    };
  }
  return state;
}

export async function resetSession() {
  clearTimeout(persistTimer);
  await idbClear();
  state = createInitialState();
  listeners.forEach((fn) => fn(state));
}
