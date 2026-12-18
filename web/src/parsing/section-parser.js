import { detectHeuristics } from './heuristics.js';
import { KNOWN_TOOLS } from '../scoring/dictionaries.js';
import { getArchetype, groupSkillsByProfession } from '../scoring/archetypes.js';
import { formatPhoneID } from '../core/dom.js';

const SECTION_PATTERNS = [
  { key: 'summary', re: /^(ringkasan(\s+profesional)?|profil(\s+singkat)?|tentang(\s+saya)?|professional\s+summary|summary|profile|about(\s+me)?|objective)\b[:\s]*$/i },
  { key: 'experiences', re: /^(pengalaman(\s+kerja|\s+profesional)?|riwayat\s+pekerjaan|work\s+experiences?|professional\s+experiences?|experiences?|employment(\s+history)?|internship(\s+experience)?|pengalaman\s+magang)\b[:\s]*$/i },
  { key: 'projects', re: /^(proyek(\s*(&|dan)\s*portofolio|\s+pilihan)?|portofolio|portfolio|projects?(\s*(?:&|and)\s*portfolio|\s+experience)?|selected\s+projects?|personal\s+projects?|case\s+stud(y|ies))\b[:\s]*$/i },
  { key: 'educations', re: /^(pendidikan|riwayat\s+pendidikan|educations?|academic\s+background)\b[:\s]*$/i },
  { key: 'skills', re: /^(keahlian(\s+teknis|\s*(?:&|dan)\s*tools?)?|keterampilan|kemampuan|kompetensi|skills?(\s*(?:&|and)\s*tools?)?|technical\s+skills?|tech\s+stack|tools?(\s*&\s*technologies)?)\b[:\s]*$/i },
  { key: 'certifications', re: /^(sertifikasi|lisensi(\s*&\s*sertifikasi)?|pelatihan|certifications?|licenses?(\s*&\s*certifications?)?|training)\b[:\s]*$/i },
  { key: 'organizations', re: /^(pengalaman\s+organisasi|organisasi|kepemimpinan|leadership(\s*&\s*activities)?|organizational\s+experience|volunteer(\s+experience)?|ekstrakurikuler)\b[:\s]*$/i },
  { key: 'awards', re: /^(penghargaan(\s*&\s*prestasi)?|prestasi|awards?(\s*&\s*achievements?)?|honors?|achievements?)\b[:\s]*$/i },
  { key: 'languages', re: /^(bahasa|languages?)\b[:\s]*$/i },
];

const SEPARATOR_LINE_RE = /^(?=(?:.*[-_=─—]){3,})[-_=─—·•*\s]+$/;

const DATE_RANGE_RE = /\(?\s*((?:jan|feb|mar|apr|mei|may|jun|jul|agu|aug|sep|okt|oct|nov|des|dec)[a-z]*\.?\s+\d{4}|\d{2}\/\d{4}|\b(?:19|20)\d{2})\s*(?:[-–—~]|sampai|s\.?d\.?|to)\s*((?:jan|feb|mar|apr|mei|may|jun|jul|agu|aug|sep|okt|oct|nov|des|dec)[a-z]*\.?\s+\d{4}|\d{2}\/\d{4}|\b(?:19|20)\d{2}|sekarang|kini|present|current|now)\s*\)?/i;

const URL_RE = /(?:https?:\/\/)?(?:www\.)?([a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?:\/[^\s,;)]*)?)/g;

export function extractLinksFromText(text) {
  const links = [];
  const seen = new Set();
  const str = String(text || '');
  for (const m of str.matchAll(URL_RE)) {
    const prevChar = m.index > 0 ? str[m.index - 1] : '';
    if (prevChar === '@') continue;
    const raw = m[0].replace(/^https?:\/\/(www\.)?/i, '').replace(/[.,;)]+$/, '');
    if (/@/.test(raw) || raw.length < 6) continue;
    if (/\.(pdf|docx|png|jpg|js|ts|py|css|html)$/i.test(raw) && !/\//.test(raw)) continue;
    if (/^\d+\.\d+/.test(raw)) continue;

    const lower = raw.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);

    let kind = 'portfolio';
    let label = 'Portfolio';
    if (lower.includes('github.com')) { kind = 'github'; label = 'GitHub'; }
    else if (lower.includes('gitlab.com')) { kind = 'github'; label = 'GitLab'; }
    else if (lower.includes('linkedin.com')) { kind = 'linkedin'; label = 'LinkedIn'; }
    else if (lower.includes('behance.net')) { kind = 'behance'; label = 'Behance'; }
    else if (lower.includes('dribbble.com')) { kind = 'dribbble'; label = 'Dribbble'; }

    links.push({ kind, label, url: raw });
  }
  return links;
}

function classifyBulletQuality(text) {
  const words = text.trim().split(/\s+/).length;
  const hasNum = /\d+([.,]\d+)?\s*(%|x|kali|ms|detik|menit|jam|hari|juta|ribu|miliar|k|m|\+)|rp\.?\s*\d+|\$\s*\d+/i.test(text);
  const hasOutcome = /\b(meningkatkan|memangkas|mengurangi|mempercepat|menghemat|menghasilkan|mencapai|melampaui|menurunkan|mengoptimalkan|increased|reduced|cut|improved|accelerated|achieved|saved|grew|boosted|uptime|reducing|improving)\b/i.test(text);
  const isWeak = /^(bertanggung jawab|membantu|ikut serta|bertugas|responsible for|helped|worked on|assisted)/i.test(text);

  if (hasNum && hasOutcome && words <= 24 && !isWeak) return { quality: 'L4', locked: true };
  if (hasNum && words <= 26 && !isWeak) return { quality: 'L3', locked: false };
  if (words >= 8 && !isWeak) return { quality: 'L2', locked: false };
  return { quality: 'L1', locked: false };
}

/**
 * Merges PDF-wrapped continuation lines back into their parent bullet point
 * so wrapped bullets never get mistaken for new entry headers.
 */
function mergeWrappedLines(lines) {
  const merged = [];
  let inBullet = false;

  for (const line of lines) {
    if (SEPARATOR_LINE_RE.test(line)) continue;
    const isBullet = /^[-•–*▪▫◦]\s+/.test(line);
    const hasDate = DATE_RANGE_RE.test(line);

    if (isBullet) {
      merged.push(line);
      inBullet = true;
      continue;
    }

    if (merged.length > 0 && !hasDate) {
      const prev = merged[merged.length - 1];
      const prevEndedSentence = /[.!?]$/.test(prev);
      const startsLowerOrPunct = /^[a-z(,]/.test(line);
      if ((inBullet && !prevEndedSentence) || startsLowerOrPunct) {
        merged[merged.length - 1] = `${prev} ${line}`;
        continue;
      }
    }

    inBullet = false;
    merged.push(line);
  }
  return merged;
}

const DURATION_RE = /\(\s*(\d+\s*(?:months?|mos?|years?|yrs?|bulan|tahun))\s*\)/i;

function looksLikeEntryHeader(line) {
  if (/^[-•–*▪▫◦]\s+/.test(line)) return false;
  if (/^[a-z]/.test(line)) return false;
  if (DATE_RANGE_RE.test(line) || DURATION_RE.test(line)) return true;
  if (/[.!?,]$/.test(line)) return false;
  if (line.split(',').length >= 3) return false;
  const words = line.trim().split(/\s+/).length;
  if (words > 6 && !/\s+(?:—|–|-|\|)\s+/.test(line)) return false;
  return true;
}

function splitEntryBlocks(rawLines) {
  const lines = mergeWrappedLines(rawLines);
  const blocks = [];
  let current = null;

  for (const line of lines) {
    const isBullet = /^[-•–*▪▫◦]\s+/.test(line);
    const hasDate = DATE_RANGE_RE.test(line) || DURATION_RE.test(line);
    const isHeader = looksLikeEntryHeader(line);

    if (!current) {
      if (isBullet) {
        current = { headerLines: ['Posisi'], bullets: [line.replace(/^[-•–*▪▫◦]\s+/, '').trim()] };
      } else {
        current = { headerLines: [line], bullets: [] };
      }
    } else if (isBullet) {
      current.bullets.push(line.replace(/^[-•–*▪▫◦]\s+/, '').trim());
    } else if (hasDate && current.bullets.length === 0 && current.headerLines.length < 3) {
      current.headerLines.push(line);
    } else if (isHeader && (hasDate || current.bullets.length > 0)) {
      blocks.push(current);
      current = { headerLines: [line], bullets: [] };
    } else if (isHeader && current.bullets.length === 0 && current.headerLines.length < 2) {
      current.headerLines.push(line);
    } else {
      // Plain sentence without bullet symbol -> treat as bullet, NOT bold header or italic company!
      current.bullets.push(line.trim());
    }
  }
  if (current) blocks.push(current);
  return blocks;
}

function parseExperiences(lines) {
  const blocks = splitEntryBlocks(lines);
  return blocks.map((b, idx) => {
    const head0 = b.headerLines[0] || '';
    const head1 = b.headerLines[1] || '';
    const combinedHead = head0 + ' ' + head1;
    const dateMatch = combinedHead.match(DATE_RANGE_RE);
    const durMatch = !dateMatch ? combinedHead.match(DURATION_RE) : null;
    const start = dateMatch ? dateMatch[1].trim() : '';
    const end = dateMatch ? dateMatch[2].trim() : (durMatch ? durMatch[1].trim() : '');

    const cleanHead0 = head0.replace(DATE_RANGE_RE, '').replace(DURATION_RE, '').replace(/\(\s*\)/g, '').replace(/[|–—-]\s*$/, '').trim();
    const cleanHead1 = head1.replace(DATE_RANGE_RE, '').replace(DURATION_RE, '').replace(/\(\s*\)/g, '').replace(/[|–—-]\s*$/, '').trim();

    let title = cleanHead0;
    let company = cleanHead1;
    let location = '';

    const splitSep = cleanHead0.split(/\s+(?:—|–|-|\||at|di)\s+/);
    if (!company && splitSep.length >= 2) {
      title = splitSep[0].trim();
      company = splitSep.slice(1).join(' — ').trim();
    }

    const bullets = b.bullets
      .filter((txt) => txt.trim().length > 2)
      .map((txt, j) => {
        const q = classifyBulletQuality(txt);
        return {
          id: `e${idx}b${j}`,
          text: txt,
          originalText: txt,
          quality: q.quality,
          locked: q.locked,
          modifiedByAi: false,
        };
      });

    return {
      id: `exp_${idx}`,
      title: title || 'Posisi',
      company,
      location,
      start,
      end,
      bullets,
    };
  });
}

function parseProjects(lines) {
  const blocks = splitEntryBlocks(lines);
  return blocks.map((b, idx) => {
    const head0 = b.headerLines[0] || '';
    const head1 = b.headerLines[1] || '';
    const combined = `${head0}\n${head1}\n${b.bullets.join('\n')}`;

    // Match 4-digit year only as standalone token (avoid V.1 / V.2)
    const dateMatch = head0.match(/\b(20\d{2})\b/);
    const links = extractLinksFromText(combined).map((l) => ({ label: l.label, url: l.url }));

    const tech = KNOWN_TOOLS.filter((t) => {
      const esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`, 'i').test(combined);
    });

    let name = head0.replace(/\b20\d{2}\b/, '').replace(/\|.*$/, '').trim();
    if (!name) name = `Proyek ${idx + 1}`;

    const bullets = b.bullets
      .filter((txt) => !/^(tech(\s*stack)?|tools?|stack|link)\s*:/i.test(txt))
      .map((txt, j) => {
        const q = classifyBulletQuality(txt);
        return {
          id: `p${idx}b${j}`,
          text: txt,
          originalText: txt,
          quality: q.quality,
          locked: q.locked,
          modifiedByAi: false,
        };
      });

    return {
      id: `prj_${idx}`,
      name,
      role: '',
      date: dateMatch ? dateMatch[1] : '',
      tech,
      links,
      bullets,
    };
  });
}

function parseEducations(lines) {
  const blocks = splitEntryBlocks(lines);
  return blocks.map((b, idx) => {
    const full = [...b.headerLines, ...b.bullets].join(' · ');
    const yearMatch = full.match(DATE_RANGE_RE) || full.match(/\b((?:19|20)\d{2}(?:\s*[-–]\s*(?:(?:19|20)\d{2}|sekarang|present))?)\b/i);
    const gpaMatch = full.match(/(?:ipk|gpa)\s*[:=]?\s*(\d[.,]\d{1,2}(?:\s*\/\s*4[.,]00?)?)/i);

    let degree = b.headerLines[0]?.replace(yearMatch?.[0] || '', '').replace(/\(\s*\)/g, '').trim() || '';
    let school = b.headerLines[1]?.replace(yearMatch?.[0] || '', '').replace(/\(\s*\)/g, '').trim() || '';
    if (!school && degree.includes('—')) {
      const parts = degree.split('—');
      degree = parts[0].trim();
      school = parts.slice(1).join('—').trim();
    }

    // If first line is University and second line is Degree (e.g. Pamulang University / Bachelor of...)
    if (/(university|universitas|institut|politeknik|pondok|college|school)/i.test(degree) && school && !/(university|universitas|institut)/i.test(school)) {
      const tmp = degree;
      degree = school;
      school = tmp;
    }

    const cleanBullets = b.bullets
      .filter((l) => !/^(ipk|gpa)\s*[:=]/i.test(l) && !DATE_RANGE_RE.test(l))
      .slice(0, 2);

    return {
      id: `edu_${idx}`,
      degree,
      school,
      year: yearMatch ? yearMatch[0].replace(/[()]/g, '').trim() : '',
      gpa: gpaMatch ? gpaMatch[1] : '',
      highlights: cleanBullets,
    };
  });
}

function parseSkillsSection(lines, fullText, fieldLabel) {
  const mergedLines = mergeWrappedLines(lines);
  const groups = [];
  const flatSkills = [];
  const extractedLanguages = [];

  for (const line of mergedLines) {
    const cleanLine = line.replace(/^[-•–*▪▫◦]\s*/, '').trim();
    const colonIdx = cleanLine.indexOf(':');
    if (colonIdx > 1 && colonIdx < 34) {
      const cat = cleanLine.slice(0, colonIdx).trim();
      const rest = cleanLine.slice(colonIdx + 1).trim();
      const items = rest.split(/[·,;|•]/).map((s) => s.replace(/\.$/, '').trim()).filter((s) => s && s.length < 55);
      if (/^(languages?|bahasa)$/i.test(cat)) {
        extractedLanguages.push(...items);
        continue;
      }
      if (items.length) {
        groups.push({ id: `sg_${groups.length}`, category: cat, items });
        flatSkills.push(...items);
        continue;
      }
    }
    const items = cleanLine.split(/[·,;|•]/).map((s) => s.replace(/\.$/, '').trim()).filter((s) => s && s.length < 45);
    flatSkills.push(...items);
  }

  if (groups.length > 0) return { skillGroups: groups, extractedLanguages };

  const detected = KNOWN_TOOLS.filter((t) => {
    const esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`, 'i').test(fullText);
  });
  return { skillGroups: groupSkillsByProfession([...flatSkills, ...detected], fieldLabel), extractedLanguages };
}

/**
 * Local Multi-Section CV Parser (0 AI tokens for digital PDFs & DOCX).
 */
export function parseCvLocally(rawText, prefs = {}) {
  const clean = String(rawText || '').replace(/\r/g, '').trim();
  const lines = clean.split('\n').map((l) => l.trim()).filter((l) => l && !SEPARATOR_LINE_RE.test(l));
  const heur = detectHeuristics(clean);
  const field = prefs.field || heur.field || 'Programmer / Software Engineer';
  const lang = prefs.lang || heur.lang || 'id';
  const arch = getArchetype(field);

  const sectionBuckets = { header: [] };
  let activeKey = 'header';
  let matchedHeaders = 0;

  for (const line of lines) {
    const normalizedLine = line.replace(/[:\-_]+$/, '').trim();
    const matched = SECTION_PATTERNS.find((sp) => sp.re.test(normalizedLine));
    if (matched) {
      activeKey = matched.key;
      if (!sectionBuckets[activeKey]) sectionBuckets[activeKey] = [];
      matchedHeaders++;
      continue;
    }
    sectionBuckets[activeKey].push(line);
  }

  // Separate contact lines vs headline vs unheaded summary paragraph in header
  const headerMetaLines = [];
  const unheadedSummaryLines = [];
  let explicitHeadline = '';
  for (const hl of sectionBuckets.header) {
    const isContactLine = /@|https?:\/\/|linkedin\.com|github\.com|\+62|\b08\d{7,}/i.test(hl) || hl.split('|').length >= 2;
    if (headerMetaLines.length === 0 || (isContactLine && unheadedSummaryLines.length <= 1)) {
      headerMetaLines.push(hl);
    } else if (headerMetaLines.length === 1 && unheadedSummaryLines.length === 0 && hl.length < 60 && !/[.!?]$/.test(hl)) {
      explicitHeadline = hl;
    } else {
      unheadedSummaryLines.push(hl);
    }
  }

  const headerText = headerMetaLines.join('\n');
  const links = extractLinksFromText(headerText);

  // Extract location from contact line (e.g. "Tangerang Selatan, Indonesia | email | phone")
  let location = 'Indonesia';
  for (const ml of headerMetaLines) {
    if (ml.includes('|')) {
      const firstSeg = ml.split('|')[0].trim();
      if (firstSeg && !/@|http|\d{5,}/.test(firstSeg) && firstSeg.length <= 45) {
        location = firstSeg;
        break;
      }
    }
  }

  const experiences = sectionBuckets.experiences ? parseExperiences(sectionBuckets.experiences) : [];
  const projects = sectionBuckets.projects ? parseProjects(sectionBuckets.projects) : [];
  const educations = sectionBuckets.educations ? parseEducations(sectionBuckets.educations) : [];
  const { skillGroups, extractedLanguages } = parseSkillsSection(sectionBuckets.skills || [], clean, field);

  const certifications = (sectionBuckets.certifications || [])
    .map((l, idx) => ({ id: `cert_${idx}`, name: l.replace(/^[-•–*]\s*/, ''), issuer: '', date: '' }))
    .filter((c) => c.name.length > 2);

  const customSections = [];
  if (sectionBuckets.organizations?.length) {
    const orgExps = parseExperiences(sectionBuckets.organizations);
    customSections.push({
      id: 'sec_org',
      type: 'organizations',
      title: lang === 'en' ? 'LEADERSHIP & ORGANIZATIONS' : 'PENGALAMAN ORGANISASI',
      entries: orgExps.map((o, i) => ({
        id: `org_${i}`,
        title: o.title,
        subtitle: o.company,
        date: [o.start, o.end].filter(Boolean).join(' – '),
        bullets: o.bullets.map((b) => b.text),
      })),
    });
  }
  if (sectionBuckets.awards?.length) {
    customSections.push({
      id: 'sec_awards',
      type: 'awards',
      title: lang === 'en' ? 'AWARDS & ACHIEVEMENTS' : 'PENGHARGAAN & PRESTASI',
      entries: sectionBuckets.awards.map((l, i) => ({
        id: `aw_${i}`,
        title: l.replace(/^[-•–*]\s*/, ''),
        subtitle: '',
        date: '',
        bullets: [],
      })),
    });
  }

  const languages = sectionBuckets.languages?.length
    ? sectionBuckets.languages.join(' · ').split(/[·,;]/).map((s) => s.trim()).filter(Boolean)
    : extractedLanguages.length
      ? extractedLanguages
      : (lang === 'en' ? ['Indonesian (Native)', 'English (Professional)'] : ['Indonesia (Penutur Asli)']);

  const summary = (sectionBuckets.summary?.length ? sectionBuckets.summary : unheadedSummaryLines)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Headline: detect role from explicit headline, summary start, or first experience
  let headline = explicitHeadline || field;
  if (!explicitHeadline) {
    const roleMatch = summary.match(/^([A-Z][a-zA-Z/\s]{2,32}?)\s+(?:with|dengan|berpengalaman)\b/);
    if (roleMatch) headline = roleMatch[1].trim();
    else if (experiences[0]?.title) headline = experiences[0].title;
  }

  let confidence = 0.4;
  if (matchedHeaders >= 2) confidence += 0.25;
  if (matchedHeaders >= 3) confidence += 0.15;
  if (experiences.length > 0 || projects.length > 0) confidence += 0.1;
  if (heur.name && (heur.email || heur.phone)) confidence += 0.1;
  confidence = Math.min(1, Number(confidence.toFixed(2)));

  const sectionOrder = prefs.level === 'fresh' ? [...arch.freshSectionOrder] : [...arch.sectionOrder];

  const profile = {
    name: heur.name || 'Nama Lengkap',
    headline,
    contact: {
      email: heur.email || '',
      phone: formatPhoneID(heur.phone || ''),
      location,
      links,
    },
    summary,
    originalSummary: summary,
    skillGroups,
    experiences,
    projects,
    educations,
    certifications,
    customSections,
    languages,
    sectionOrder,
    hiddenSections: [],
  };

  return { profile, confidence, matchedHeaders };
}
