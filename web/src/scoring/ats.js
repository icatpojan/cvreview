import {
  ACTION_VERBS_ID,
  ACTION_VERBS_EN,
  WEAK_PHRASES_ID,
  WEAK_PHRASES_EN,
  NON_STANDARD_ID,
  CLICHES,
  KNOWN_TOOLS,
} from './dictionaries.js';
import { auditProfessionCompleteness, normalizeSkillName } from './archetypes.js';

const NUMBER_RE = /(\d+[.,]?\d*\s*(%|x|kali|juta|ribu|miliar|m\b|k\b|b\b|ms\b|detik|hari|jam|menit|orang|tim|klien|proyek|cabang|sku|user|pengguna|tiket|dokumen|siswa|pasien|unit|akun|rekening|halaman|website|endpoint|fitur|order|pesan)|rp\.?\s*\d+|\$\s*\d+|idr\s*\d+|usd\s*\d+|\d+\+)/i;

const OUTCOME_VERBS_RE = /\b(meningkatkan|memangkas|mengurangi|mempercepat|menghemat|menghasilkan|mencapai|melampaui|menurunkan|mengoptimalkan|increased|reduced|cut|improved|accelerated|achieved|saved|grew|boosted|uptime)\b/i;

export const BLACKLIST_FLUFF_RE = [
  /dalam rangka/i,
  /guna mendukung/i,
  /guna meningkatkan/i,
  /berperan aktif dalam/i,
  /turut serta dalam/i,
  /bertanggung jawab penuh/i,
  /secara efektif dan efisien/i,
  /secara optimal dan maksimal/i,
  /responsible for managing/i,
  /played a key role in helping/i,
  /in order to effectively/i,
];

export function hasMetric(text) {
  return NUMBER_RE.test(String(text || ''));
}

export function getBulletText(b) {
  if (typeof b === 'string') return b;
  return b?.text || b?.rewritten || b?.original || '';
}

export function getProfileSkills(profile) {
  if (!profile) return [];
  if (Array.isArray(profile.skillGroups) && profile.skillGroups.length) {
    return profile.skillGroups.flatMap((g) => g.items || []).filter(Boolean);
  }
  return (profile.skills || []).map((s) => (typeof s === 'string' ? s : s.name)).filter(Boolean);
}

export function getProfileLinks(profile) {
  if (!profile) return [];
  if (Array.isArray(profile.contact?.links) && profile.contact.links.length) {
    return profile.contact.links;
  }
  const links = [];
  if (profile.linkedin) links.push({ kind: 'linkedin', label: 'LinkedIn', url: profile.linkedin });
  return links;
}

export function classifyBulletLevel(text, lang = 'id') {
  const clean = String(text || '').trim();
  const words = clean.split(/\s+/).filter(Boolean).length;
  const metric = hasMetric(clean);
  const outcome = OUTCOME_VERBS_RE.test(clean);
  const action = startsWithActionVerb(clean, lang);
  const weak = findWeakPhrases(clean, lang).length > 0;
  const fluff = BLACKLIST_FLUFF_RE.some((re) => re.test(clean));

  if (metric && outcome && action && words <= 24 && !weak && !fluff) return 'L4';
  if (metric && !weak) return 'L3';
  if (action && words >= 6 && !weak && !fluff) return 'L2';
  return 'L1';
}

export function startsWithActionVerb(text, lang = 'id') {
  const first = String(text || '').trim().toLowerCase().replace(/^[-•–*]\s*/, '').split(/\s+/)[0] || '';
  const list = lang === 'en' ? ACTION_VERBS_EN : ACTION_VERBS_ID;
  return list.includes(first);
}

export function findWeakPhrases(text, lang = 'id') {
  const lower = String(text || '').toLowerCase();
  const list = lang === 'en' ? WEAK_PHRASES_EN : WEAK_PHRASES_ID;
  return list.filter((p) => lower.includes(p));
}

export function findNonStandardID(text) {
  const lower = String(text || '').toLowerCase();
  const found = [];
  for (const [wrong, right] of Object.entries(NON_STANDARD_ID)) {
    const re = new RegExp(`\\b${wrong}\\b`, 'i');
    if (re.test(lower)) found.push({ wrong, right });
  }
  return found;
}

export function flattenProfileText(profile) {
  if (!profile) return '';
  const parts = [
    profile.name,
    profile.headline,
    profile.summary,
    ...(profile.experiences || []).flatMap((e) => [
      e.title,
      e.company,
      ...(e.bullets || []).map((b) => getBulletText(b)),
    ]),
    ...(profile.projects || []).flatMap((p) => [
      p.name,
      Array.isArray(p.tech) ? p.tech.join(' ') : p.tools,
      ...(p.bullets || []).map((b) => getBulletText(b)),
    ]),
    ...(profile.educations || []).map((ed) => `${ed.degree || ''} ${ed.school || ''}`),
    ...getProfileSkills(profile),
    ...(profile.certifications || []).map((c) => (typeof c === 'string' ? c : c.name)),
    ...(profile.customSections || []).flatMap((sec) => [
      sec.title,
      ...(sec.entries || []).flatMap((en) => [en.title, en.subtitle, ...(en.bullets || [])]),
    ]),
  ];
  return parts.filter(Boolean).join('\n');
}

export function analyzeSkillEvidenceGraph(profile) {
  const listed = getProfileSkills(profile);
  const listedNorm = new Map(listed.map((s) => [normalizeSkillName(s), s]));

  const evidenceText = [
    ...(profile?.experiences || []).flatMap((e) => (e.bullets || []).map((b) => getBulletText(b))),
    ...(profile?.projects || []).flatMap((p) => [
      Array.isArray(p.tech) ? p.tech.join(' ') : (p.tools || ''),
      ...(p.bullets || []).map((b) => getBulletText(b)),
    ]),
  ].join('\n').toLowerCase();

  const proven = [];
  const orphan = [];
  for (const [norm, raw] of listedNorm.entries()) {
    const esc = norm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`, 'i').test(evidenceText)) {
      proven.push(raw);
    } else {
      orphan.push(raw);
    }
  }

  const unlistedProven = [];
  for (const tool of KNOWN_TOOLS) {
    const norm = normalizeSkillName(tool);
    if (listedNorm.has(norm)) continue;
    const esc = tool.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`, 'i').test(evidenceText)) {
      unlistedProven.push(tool);
    }
  }

  return { proven, orphan, unlistedProven };
}

export function estimatePageBudget(profile, density = 'normal') {
  if (!profile) return { lines: 0, pages: 1, maxOnePageLines: 50, status: 'ok' };
  const hidden = new Set(profile.hiddenSections || []);
  let lines = 4;

  if (profile.summary && !hidden.has('summary')) {
    lines += 2 + Math.ceil(profile.summary.length / 88);
  }
  if ((profile.skillGroups?.length || profile.skills?.length) && !hidden.has('skillGroups')) {
    const rows = profile.skillGroups?.length || 1;
    lines += 2 + rows;
  }
  if (profile.experiences?.length && !hidden.has('experiences')) {
    lines += 2;
    for (const exp of profile.experiences) {
      lines += 2;
      for (const b of exp.bullets || []) {
        lines += Math.max(1, Math.ceil(getBulletText(b).length / 85));
      }
    }
  }
  if (profile.projects?.length && !hidden.has('projects')) {
    lines += 2;
    for (const p of profile.projects) {
      lines += 1.5;
      for (const b of p.bullets || []) {
        lines += Math.max(1, Math.ceil(getBulletText(b).length / 85));
      }
    }
  }
  if (profile.educations?.length && !hidden.has('educations')) {
    lines += 2 + profile.educations.length * 2;
  }
  if (profile.certifications?.length && !hidden.has('certifications')) {
    lines += 2 + profile.certifications.length;
  }
  if (profile.customSections?.length && !hidden.has('customSections')) {
    for (const sec of profile.customSections) {
      lines += 2 + (sec.entries?.length || 0) * 2;
    }
  }

  const maxOnePageLines = density === 'compact' ? 58 : 50;
  const maxTwoPageLines = maxOnePageLines * 2;
  const pages = Math.max(1, Math.ceil(lines / maxOnePageLines));
  let status = 'ok';
  if (pages > 2) {
    status = 'too_long';
  } else if (lines > maxOnePageLines && lines <= maxOnePageLines + 8) {
    status = 'slight_overflow';
  }

  return { lines: Math.round(lines), pages, maxOnePageLines, maxTwoPageLines, status };
}

export function computeAtsScore({
  rawText = '',
  profile = null,
  structure = null,
  job = null,
  isRenderedTemplate = false,
  lang = 'id',
  withPhoto = false,
  field = '',
}) {
  const text = profile ? flattenProfileText(profile) : rawText;
  const lower = text.toLowerCase();
  const issues = [];

  let parsability = 20;
  if (!isRenderedTemplate && structure) {
    if (structure.isScan) {
      parsability -= 12;
      issues.push({ severity: 'critical', category: 'parsability', message: 'CV berupa hasil scan/gambar sehingga sulit dibaca ATS.' });
    }
    if (structure.hasTwoColumns || structure.hasTables) {
      parsability -= 5;
      issues.push({ severity: 'high', category: 'parsability', message: 'Layout 2 kolom atau tabel terdeteksi; berisiko acak saat dibaca ATS.' });
    }
    if (structure.pages > 2) {
      parsability -= 2;
      issues.push({ severity: 'medium', category: 'parsability', message: `CV terdiri dari ${structure.pages} halaman (idealnya 1–2 halaman).` });
    }
  } else if (!isRenderedTemplate && rawText.length < 100) {
    parsability -= 10;
  }

  let keywordScore = 14;
  if (job?.requirements?.length) {
    const keywords = job.requirements.map((r) => (r.keyword || r.text || '').toLowerCase()).filter(Boolean);
    const matched = keywords.filter((kw) => lower.includes(kw));
    const ratio = keywords.length ? matched.length / keywords.length : 0.7;
    keywordScore = Math.round(ratio * 20);
  } else {
    const skillCount = getProfileSkills(profile).length;
    if (skillCount) keywordScore = Math.min(20, 11 + Math.min(9, skillCount));
  }

  const bullets = [];
  if (profile) {
    for (const exp of profile.experiences || []) {
      for (const b of exp.bullets || []) {
        const txt = getBulletText(b).trim();
        if (txt) bullets.push(txt);
      }
    }
    for (const prj of profile.projects || []) {
      for (const b of prj.bullets || []) {
        const txt = getBulletText(b).trim();
        if (txt) bullets.push(txt);
      }
    }
  } else if (rawText) {
    const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^[-•–*]/.test(l) || l.length > 35);
    bullets.push(...lines.slice(0, 15));
  }

  let bulletScore = 8;
  if (bullets.length > 0) {
    const withNum = bullets.filter((b) => hasMetric(b)).length;
    const withAction = bullets.filter((b) => startsWithActionVerb(b, lang)).length;
    const withWeak = bullets.filter((b) => findWeakPhrases(b, lang).length > 0 || BLACKLIST_FLUFF_RE.some((re) => re.test(b))).length;
    const goodLen = bullets.filter((b) => {
      const wc = b.split(/\s+/).length;
      return wc >= 6 && wc <= 24;
    }).length;

    const numRatio = withNum / bullets.length;
    const actionRatio = withAction / bullets.length;
    const weakRatio = withWeak / bullets.length;
    const lenRatio = goodLen / bullets.length;

    bulletScore = Math.round(
      Math.min(1, numRatio / 0.55) * 8 +
      actionRatio * 5 +
      Math.max(0, 1 - weakRatio * 2) * 4 +
      lenRatio * 3
    );

    if (numRatio < 0.5) {
      issues.push({
        severity: 'high',
        category: 'bullets',
        message: `Baru ${Math.round(numRatio * 100)}% poin yang memuat angka terukur (target minimal 50%).`,
      });
    }
    if (withWeak > 0) {
      issues.push({
        severity: 'medium',
        category: 'bullets',
        message: `Ada ${withWeak} poin yang masih pasif atau bertele-tele.`,
      });
    }
  }

  let structureScore = 0;
  if (profile) {
    const email = profile.contact?.email || profile.email;
    const phone = profile.contact?.phone || profile.phone;
    if (profile.name && (email || phone)) structureScore += 3;
    if (profile.summary) structureScore += 2;
    if (profile.experiences?.length || profile.projects?.length) structureScore += 2;
    if (profile.educations?.length) structureScore += 1.5;
    if (getProfileSkills(profile).length) structureScore += 1.5;

    const profWarnings = auditProfessionCompleteness(profile, field || profile.headline);
    if (profWarnings.length) {
      structureScore = Math.max(4, structureScore - profWarnings.length);
      issues.push(...profWarnings);
    }
  } else {
    if (/@/.test(rawText)) structureScore += 2;
    if (/pengalaman|experience/i.test(rawText)) structureScore += 3;
    if (/pendidikan|education/i.test(rawText)) structureScore += 2;
    if (/keahlian|skills|kemampuan/i.test(rawText)) structureScore += 2;
    if (/ringkasan|profil|summary/i.test(rawText)) structureScore += 1;
  }
  structureScore = Math.min(10, Math.round(structureScore));

  let formatScore = isRenderedTemplate ? 10 : 6;
  if (!isRenderedTemplate && structure?.isScan) formatScore = 3;
  if (!isRenderedTemplate && structure?.hasTwoColumns) formatScore = Math.min(formatScore, 5);

  let langScore = 10;
  const nonStd = lang === 'id' ? findNonStandardID(text) : [];
  if (nonStd.length > 0) {
    langScore -= Math.min(4, nonStd.length * 2);
    issues.push({
      severity: 'medium',
      category: 'language',
      message: `Kata tidak baku terdeteksi: ${nonStd.slice(0, 3).map((n) => `"${n.wrong}" → "${n.right}"`).join(', ')}.`,
    });
  }
  const hasFirstPerson = lang === 'en'
    ? /\b(i am|i have|i was|my role)\b/i.test(text)
    : /\b(saya adalah|saya memiliki|saya mampu|saya pernah)\b/i.test(text);
  if (hasFirstPerson) {
    langScore -= 2;
    issues.push({ severity: 'low', category: 'language', message: 'Hindari kata ganti orang pertama ("saya" / "I") di CV.' });
  }
  const hasCliche = CLICHES.some((c) => lower.includes(c));
  if (hasCliche) {
    langScore -= 2;
    issues.push({ severity: 'low', category: 'language', message: 'Ada frasa klise tanpa bukti (mis. "pekerja keras", "team player").' });
  }
  langScore = Math.max(0, langScore);

  let summaryScore = 0;
  const summaryText = profile?.summary || '';
  if (summaryText) {
    const wc = summaryText.trim().split(/\s+/).length;
    summaryScore = wc >= 20 && wc <= 70 ? 5 : 3;
  } else if (/ringkasan|profil|summary/i.test(rawText)) {
    summaryScore = 3;
  }

  let privacyScore = 5;
  const hasSensitive = /\b(nik|no\.?\s*ktp|agama|status pernikahan|belum menikah|tinggi badan|berat badan|golongan darah)\b/i.test(text);
  if (hasSensitive && (!withPhoto || lang === 'en')) {
    privacyScore -= 3;
    issues.push({ severity: 'low', category: 'privacy', message: 'Ada data pribadi yang tidak perlu (NIK, agama, status, atau fisik).' });
  }
  if (/\b(sdn|sd\s|smpn|smp\s)\b/i.test(text)) {
    privacyScore -= 2;
    issues.push({ severity: 'low', category: 'privacy', message: 'Riwayat pendidikan SD/SMP tidak perlu dicantumkan.' });
  }
  privacyScore = Math.max(0, privacyScore);

  const total = Math.min(
    100,
    Math.max(0, parsability + keywordScore + bulletScore + structureScore + formatScore + langScore + summaryScore + privacyScore)
  );

  return {
    total,
    breakdown: {
      parsability,
      keywordScore,
      bulletScore,
      structureScore,
      formatScore,
      langScore,
      summaryScore,
      privacyScore,
    },
    issues,
  };
}
