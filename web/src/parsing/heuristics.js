import { PROFESSIONS, COMMON_FIELDS } from '../scoring/archetypes.js';
import { KNOWN_TOOLS } from '../scoring/dictionaries.js';

export { COMMON_FIELDS };

export function detectIsCvContent(text) {
  const clean = String(text || '').trim();
  if (clean.length < 40) return { isNotCv: false, score: 0 };

  let score = 0;
  if (/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(clean)) score += 2;
  if (/(?:\+62|62|0)8\d{7,}/.test(clean.replace(/[\s-]/g, ''))) score += 2;
  if (/linkedin\.com\/in\/|github\.com\//i.test(clean)) score += 2;

  const headingHits = (clean.match(/\b(pengalaman|experience|pendidikan|education|keahlian|skills?|sertifikasi|certifications?|proyek|projects?|ringkasan|summary|curriculum vitae|resume|portofolio|portfolio)\b/gi) || []).length;
  score += Math.min(6, headingHits * 2);

  const careerHits = (clean.match(/\b(universitas|institut|politeknik|sarjana|bachelor|s1|s2|d3|ipk|gpa|magang|intern|perusahaan|developer|engineer|akuntansi|accounting|finance|marketing|admin|sales|manager|desain|design|bekerja|lulusan|pekerjaan|jabatan|klien|proyek|aplikasi|sistem|laporan|transaksi)\b/gi) || []).length;
  score += Math.min(6, careerHits);

  let toolHits = 0;
  for (const t of KNOWN_TOOLS) {
    const esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`, 'i').test(clean)) {
      toolHits++;
      if (toolHits >= 3) break;
    }
  }
  score += toolHits;

  return { isNotCv: score < 2, score };
}

export function detectHeuristics(text) {
  const clean = String(text || '').trim();
  const lines = clean.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // Email
  const emailMatch = clean.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0] : '';

  // Phone
  const phoneMatch = clean.match(/(?:\+62|62|0)[\s-]?8\d{1,3}[\s-]?\d{3,4}[\s-]?\d{3,5}/);
  const phone = phoneMatch ? phoneMatch[0].trim() : '';

  // LinkedIn
  const linkedinMatch = clean.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i);
  const linkedin = linkedinMatch ? linkedinMatch[0].replace(/^https?:\/\/(www\.)?/i, '') : '';

  // Name: first short line without email/phone/heading keywords
  let name = '';
  for (const line of lines.slice(0, 6)) {
    if (
      line.length >= 3 &&
      line.length <= 45 &&
      !/@|http|curriculum vitae|resume|daftar riwayat|profil|summary/i.test(line) &&
      !/^\d/.test(line)
    ) {
      name = line.replace(/[|•·].*$/, '').trim();
      break;
    }
  }

  // Language detection
  const idWords = (clean.match(/\b(pengalaman|pendidikan|keahlian|tentang|perusahaan|mengelola|membuat|tahun|sekarang|indonesia)\b/gi) || []).length;
  const enWords = (clean.match(/\b(experience|education|skills|summary|managed|developed|present|university|bachelor|company)\b/gi) || []).length;
  const lang = enWords > idWords + 2 ? 'en' : 'id';

  // Field detection
  let field = '';
  for (const item of PROFESSIONS) {
    if (item.re.test(clean)) {
      field = item.label;
      break;
    }
  }

  // Rough experience years / level
  const years = [...clean.matchAll(/\b(20\d{2})\b/g)].map((m) => Number(m[1])).filter((y) => y <= 2027 && y >= 1995);
  let level = 'junior';
  if (years.length >= 2) {
    const span = Math.max(...years) - Math.min(...years);
    if (span <= 1) level = 'fresh';
    else if (span <= 3) level = 'junior';
    else if (span <= 7) level = 'mid';
    else level = 'senior';
  }
  if (/fresh\s*grad|mahasiswa|magang|intern/i.test(clean) && !/senior|lead|manager|head/i.test(clean)) {
    level = 'fresh';
  }
  if (/senior|lead|manager|head of|director/i.test(clean)) {
    level = 'senior';
  }

  const detectedSummary = [
    name || 'Nama belum terdeteksi',
    field || 'Bidang belum terdeteksi',
    lang === 'en' ? 'Bahasa Inggris' : 'Bahasa Indonesia',
  ].join(' · ');

  return { name, email, phone, linkedin, lang, field, level, detectedSummary };
}

export async function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const idx = res.indexOf(',');
      resolve(idx >= 0 ? res.slice(idx + 1) : res);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
