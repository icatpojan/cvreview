export const HEADINGS = {
  id: {
    summary: 'RINGKASAN PROFESIONAL',
    experience: 'PENGALAMAN KERJA',
    projects: 'PROYEK & PORTOFOLIO',
    education: 'PENDIDIKAN',
    skills: 'KEAHLIAN & TOOLS',
    certifications: 'SERTIFIKASI',
    languages: 'BAHASA',
  },
  en: {
    summary: 'PROFESSIONAL SUMMARY',
    experience: 'WORK EXPERIENCE',
    projects: 'PROJECTS & PORTFOLIO',
    education: 'EDUCATION',
    skills: 'SKILLS & TOOLS',
    certifications: 'CERTIFICATIONS',
    languages: 'LANGUAGES',
  },
};

export const TEMPLATES = {
  modern: {
    id: 'modern',
    name: 'Modern',
    accent: '#1F3A5F',
    ink: '#1A1A1A',
    muted: '#4A4A4A',
  },
  classic: {
    id: 'classic',
    name: 'Klasik',
    accent: '#111111',
    ink: '#1A1A1A',
    muted: '#4A4A4A',
  },
  tech: {
    id: 'tech',
    name: 'Compact Tech',
    accent: '#0F172A',
    ink: '#111827',
    muted: '#4B5563',
  },
};

export const PLACEHOLDER_RE = /\[[^\]]{1,40}\]/g;

export function countPlaceholders(cv) {
  if (!cv) return 0;
  let count = 0;
  const check = (s) => {
    const m = String(s || '').match(PLACEHOLDER_RE);
    if (m) count += m.length;
  };
  check(cv.summary);
  for (const e of cv.experiences || []) {
    for (const b of e.bullets || []) {
      check(typeof b === 'string' ? b : b.text || b.rewritten || b.original);
    }
  }
  for (const p of cv.projects || []) {
    for (const b of p.bullets || []) {
      check(typeof b === 'string' ? b : b.text || b.rewritten || b.original);
    }
  }
  return count;
}

export function buildCvFilename(cv, ext = 'pdf') {
  const clean = (s) =>
    String(s || '')
      .trim()
      .replace(/[^a-zA-Z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 32);
  const name = clean(cv?.name) || 'Kandidat';
  const role = clean((cv?.headline || '').split('|')[0]) || 'CV';
  return `${name}_${role}_CV.${ext}`;
}
