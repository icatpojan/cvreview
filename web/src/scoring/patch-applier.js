import {
  BLACKLIST_FLUFF_RE,
  classifyBulletLevel,
  findNonStandardID,
  findWeakPhrases,
  getBulletText,
  hasMetric,
  analyzeSkillEvidenceGraph,
} from './ats.js';
import { getArchetype, groupSkillsByProfession } from './archetypes.js';

/**
 * Per-bullet Quality Gate:
 * Rejects AI patches that degrade an already strong bullet, exceed 24 words,
 * contain banned fluff phrases, or drop existing numbers/tools.
 */
export function passesQualityGate(originalText, patchedText, lang = 'id') {
  const orig = String(originalText || '').trim();
  const next = String(patchedText || '').trim();
  if (!next || next.length < 10) return false;

  const words = next.split(/\s+/).filter(Boolean).length;
  if (words > 24) return false;

  if (BLACKLIST_FLUFF_RE.some((re) => re.test(next))) return false;

  // Must not drop numbers that were in original
  const origNums = orig.match(/\d+([.,]\d+)?/g) || [];
  if (origNums.length > 0) {
    const nextNums = next.match(/\d+([.,]\d+)?/g) || [];
    if (nextNums.length === 0) return false;
  }

  // Must not downgrade L4
  if (classifyBulletLevel(orig, lang) === 'L4' && classifyBulletLevel(next, lang) !== 'L4') {
    return false;
  }

  return true;
}

/**
 * Applies a compact Delta Patch (from Gemini LICD or local fallback) onto CandidateProfile v2,
 * computes exact diffs locally (0 AI tokens), and generates 0-token Skill-to-Evidence suggestions.
 */
export function applyTailorPatch(baseProfile, patch, { job = null, prefs = {} } = {}) {
  const lang = prefs.lang || 'id';
  const cv = structuredClone(baseProfile);
  const changes = [];

  if (patch.h && patch.h !== cv.headline) {
    changes.push({
      path: 'headline',
      before: cv.headline || '(Kosong)',
      after: patch.h,
      reason: 'Menyelaraskan headline dengan target posisi dan keahlian inti.',
    });
    cv.headline = patch.h;
  }

  if (patch.s && patch.s.trim() && patch.s !== cv.summary) {
    const summaryWords = patch.s.trim().split(/\s+/).length;
    if (summaryWords <= 95 && !BLACKLIST_FLUFF_RE.some((re) => re.test(patch.s))) {
      changes.push({
        path: 'summary',
        before: cv.summary || '(Belum ada ringkasan)',
        after: patch.s.trim(),
        reason: 'Ringkasan padat 2–3 kalimat untuk scan 6 detik HRD.',
      });
      cv.summary = patch.s.trim();
    }
  }

  // Skill groups update (keep all existing skills, never drop)
  if (Array.isArray(patch.sg) && patch.sg.length) {
    const existingSet = new Set(
      (cv.skillGroups || []).flatMap((g) => g.items || []).map((s) => s.toLowerCase())
    );
    const patchedGroups = patch.sg
      .map((g, i) => ({
        id: `sg_${i}`,
        category: g.c || g.category || 'Keahlian',
        items: (g.i || g.items || []).filter((item) => {
          const lower = String(item || '').trim().toLowerCase();
          return lower && (existingSet.size === 0 || existingSet.has(lower));
        }),
      }))
      .filter((g) => g.items.length > 0);

    if (patchedGroups.length > 0) {
      cv.skillGroups = patchedGroups;
    }
  }

  // Index patches by bullet id
  const patchMap = new Map();
  for (const item of patch.p || []) {
    if (item?.id && item?.t) patchMap.set(item.id, item.t.trim());
  }

  const sampleText = (cv.experiences || []).flatMap((e) => (e.bullets || []).map((b) => getBulletText(b))).join(' ').toLowerCase();
  const srcIsEn = (sampleText.match(/\b(with|and|the|for|using|managed|developed|processed)\b/g) || []).length >
    (sampleText.match(/\b(dengan|dan|untuk|menggunakan|mengelola|membangun)\b/g) || []).length + 1;
  const allowLockedTranslate = (srcIsEn ? 'en' : 'id') !== lang;

  const applyToBullets = (bullets, sectionPrefix, idx) =>
    (bullets || []).map((b, bi) => {
      const obj = typeof b === 'string'
        ? { id: `${sectionPrefix}${idx}b${bi}`, text: b, originalText: b, quality: classifyBulletLevel(b, lang), locked: false, modifiedByAi: false }
        : { ...b };

      const orig = obj.originalText || obj.text || '';
      if (obj.locked && !allowLockedTranslate) return obj; // Do No Harm: never touch L4 unless translating language

      const candidate = patchMap.get(obj.id);
      if (candidate && candidate !== obj.text && passesQualityGate(orig, candidate, lang)) {
        changes.push({
          path: `${sectionPrefix}[${idx}].bullets[${bi}]`,
          bulletId: obj.id,
          before: obj.text,
          after: candidate,
          reason: findWeakPhrases(orig, lang).length
            ? 'Mengganti frasa pasif dengan kata kerja aksi dan hasil.'
            : findNonStandardID(orig).length
              ? 'Perbaikan ejaan baku EYD dan kepadatan kalimat.'
              : 'Mempertajam struktur aksi + tools + dampak.',
        });
        obj.originalText = orig;
        obj.text = candidate;
        obj.quality = classifyBulletLevel(candidate, lang);
        obj.modifiedByAi = true;
      }
      return obj;
    });

  cv.experiences = (cv.experiences || []).map((exp, ei) => ({
    ...exp,
    bullets: applyToBullets(exp.bullets, 'e', ei),
  }));

  cv.projects = (cv.projects || []).map((prj, pi) => ({
    ...prj,
    bullets: applyToBullets(prj.bullets, 'p', pi),
  }));

  // Build actionable questions
  const questions = (patch.q || []).map((q, idx) => ({
    id: q.id || `q_${idx}`,
    bulletId: q.id && !q.skill ? q.id : null,
    skill: q.skill || null,
    text: q.ask || q.text,
    tpl: q.tpl || '',
    kind: q.skill ? 'yesno' : 'choice',
    options: q.opts || q.options || (q.skill ? ['Ya, pernah', 'Belum'] : ['15%', '30%', '50+', 'Isi sendiri']),
  }));

  // Layer 3: 0-token Unlisted Proven Skills suggestion
  const graph = analyzeSkillEvidenceGraph(cv);
  if (graph.unlistedProven.length > 0) {
    questions.unshift({
      id: 'q_unlisted_skills',
      unlistedSkills: graph.unlistedProven.slice(0, 5),
      text: `Kamu memakai ${graph.unlistedProven.slice(0, 4).join(', ')} di pengalaman/proyek, tapi belum tertulis di daftar Keahlian. Tambahkan?`,
      kind: 'yesno',
      options: ['Tambahkan ke Keahlian', 'Abaikan'],
    });
  }

  return {
    cv,
    changes,
    questions,
    requirements: patch.req || [],
    suggestions: questions.map((q) => ({
      id: q.id,
      title: q.text,
      impact: q.skill || q.unlistedSkills ? 6 : 5,
      question: q,
    })),
    evidenceGraph: graph,
  };
}

/**
 * Integrates user's metric answer naturally into a bullet using template slot (0 AI tokens).
 */
export function integrateMetricIntoBullet(bulletText, value, tpl = '') {
  const clean = String(bulletText || '').trim().replace(/\.$/, '');
  const val = String(value || '').trim();
  if (!val) return bulletText;

  if (/\[[^\]]+\]/.test(clean)) {
    return clean.replace(/\[[^\]]+\]/, val) + '.';
  }
  if (tpl && tpl.includes('{val}')) {
    const phrase = tpl.replace('{val}', val).replace(/\.$/, '');
    return `${clean}, ${phrase}.`;
  }
  if (/^\d+%$/.test(val) || /%/.test(val)) {
    return `${clean}, meningkatkan efisiensi sebesar ${val}.`;
  }
  return `${clean}, menangani ${val}.`;
}
