import { HEADINGS, TEMPLATES, buildCvFilename } from './templates.js';
import { getBulletText, getProfileLinks } from '../scoring/ats.js';

let pdfMakePromise = null;

async function loadPdfMake() {
  if (!pdfMakePromise) {
    pdfMakePromise = (async () => {
      const pdfMakeMod = await import('pdfmake/build/pdfmake');
      const vfsMod = await import('pdfmake/build/vfs_fonts');
      const pdfMake = pdfMakeMod.default || pdfMakeMod;
      const vfs = vfsMod.default?.pdfMake?.vfs || vfsMod.pdfMake?.vfs || vfsMod.default || vfsMod;
      if (vfs && !pdfMake.vfs) {
        pdfMake.vfs = vfs;
      }
      return pdfMake;
    })();
  }
  return pdfMakePromise;
}

export async function exportCvPdf({ cv, prefs, photo }) {
  const pdfMake = await loadPdfMake();
  const lang = prefs?.lang || 'id';
  const labels = HEADINGS[lang] || HEADINGS.id;
  const tpl = TEMPLATES[prefs?.template] || TEMPLATES.modern;
  const compact = prefs?.density === 'compact';
  const showPhoto = Boolean(prefs?.withPhoto && photo?.dataUrl);

  const contact = cv.contact || {};
  const links = getProfileLinks(cv);
  const contactLine = [
    contact.location || cv.location,
    contact.phone || cv.phone,
    contact.email || cv.email,
    ...links.map((l) => l.url),
  ].filter(Boolean).join(' · ');

  const sectionHeader = (title) => ({
    stack: [
      { text: title, style: 'sectionTitle', color: tpl.accent, margin: [0, compact ? 9 : 12, 0, 3] },
      {
        canvas: [{ type: 'line', x1: 0, y1: 0, x2: 505, y2: 0, lineWidth: 0.75, lineColor: tpl.accent }],
        margin: [0, 0, 0, compact ? 4 : 6],
      },
    ],
    unbreakable: true,
  });

  const headerLeft = [
    { text: (cv.name || 'NAMA LENGKAP').toUpperCase(), style: 'name', color: tpl.accent },
    cv.headline ? { text: cv.headline, style: 'headline', margin: [0, 2, 0, 0] } : null,
    contactLine ? { text: contactLine, style: 'contact', margin: [0, 4, 0, 0] } : null,
  ].filter(Boolean);

  const headerBlock = showPhoto
    ? {
        columns: [
          { stack: headerLeft, width: '*' },
          { image: photo.dataUrl, width: 66, alignment: 'right' },
        ],
        columnGap: 14,
        margin: [0, 0, 0, 4],
      }
    : {
        stack: headerLeft,
        alignment: tpl.id === 'classic' ? 'center' : 'left',
        margin: [0, 0, 0, 4],
      };

  const content = [headerBlock];

  const builders = {
    summary: () => {
      if (!cv.summary) return;
      content.push(sectionHeader(labels.summary));
      content.push({ text: cv.summary, style: 'body' });
    },

    skillGroups: () => {
      const groups = cv.skillGroups?.length
        ? cv.skillGroups
        : cv.skills?.length
          ? [{ category: labels.skills, items: cv.skills.map((s) => (typeof s === 'string' ? s : s.name)).filter(Boolean) }]
          : [];
      if (!groups.length) return;
      content.push(sectionHeader(labels.skills));
      for (const g of groups) {
        if (groups.length > 1 || g.category !== labels.skills) {
          content.push({
            text: [{ text: `${g.category}: `, bold: true }, (g.items || []).join(', ')],
            style: 'body',
            margin: [0, 0, 0, 2],
          });
        } else {
          content.push({ text: (g.items || []).join(' · '), style: 'body' });
        }
      }
    },

    experiences: () => {
      if (!cv.experiences?.length) return;
      content.push(sectionHeader(labels.experience));
      for (const exp of cv.experiences) {
        const dateStr = [exp.start, exp.end].filter(Boolean).join(' – ');
        const bullets = (exp.bullets || []).map((b) => getBulletText(b)).filter(Boolean);
        content.push({
          stack: [
            {
              columns: [
                { text: exp.title || '', style: 'role', width: '*' },
                { text: dateStr, style: 'date', width: 'auto', alignment: 'right' },
              ],
            },
            exp.company || exp.location
              ? { text: [exp.company, exp.location].filter(Boolean).join(' — '), style: 'sub', margin: [0, 1, 0, 3] }
              : null,
            bullets.length ? { ul: bullets, style: 'bullet', margin: [0, 0, 0, compact ? 5 : 8] } : { text: '', margin: [0, 0, 0, 5] },
          ].filter(Boolean),
        });
      }
    },

    projects: () => {
      if (!cv.projects?.length) return;
      content.push(sectionHeader(labels.projects));
      for (const p of cv.projects) {
        const techStr = Array.isArray(p.tech) ? p.tech.join(', ') : (p.tools || '');
        const linkStr = Array.isArray(p.links) ? p.links.map((l) => l.url).join(' · ') : (p.link || '');
        const bullets = (p.bullets || []).map((b) => getBulletText(b)).filter(Boolean);
        content.push({
          stack: [
            {
              columns: [
                {
                  text: [{ text: p.name || '', bold: true }, techStr ? { text: ` — ${techStr}`, bold: false, color: '#4A4A4A' } : ''],
                  style: 'role',
                  width: '*',
                },
                { text: p.date || '', style: 'date', width: 'auto', alignment: 'right' },
              ],
            },
            linkStr ? { text: linkStr, style: 'sub', margin: [0, 1, 0, 2] } : null,
            bullets.length ? { ul: bullets, style: 'bullet', margin: [0, 1, 0, compact ? 5 : 7] } : null,
          ].filter(Boolean),
        });
      }
    },

    educations: () => {
      if (!cv.educations?.length) return;
      content.push(sectionHeader(labels.education));
      for (const ed of cv.educations) {
        content.push({
          stack: [
            {
              columns: [
                { text: ed.degree || '', style: 'role', width: '*' },
                { text: ed.year || '', style: 'date', width: 'auto', alignment: 'right' },
              ],
            },
            ed.school || ed.gpa
              ? {
                  text: [ed.school, ed.gpa ? `${lang === 'en' ? 'GPA' : 'IPK'}: ${ed.gpa}` : null].filter(Boolean).join(' · '),
                  style: 'sub',
                  margin: [0, 1, 0, 5],
                }
              : null,
          ].filter(Boolean),
        });
      }
    },

    certifications: () => {
      if (!cv.certifications?.length) return;
      content.push(sectionHeader(labels.certifications));
      content.push({
        ul: cv.certifications.map((c) => (typeof c === 'string' ? c : [c.name, c.issuer, c.date].filter(Boolean).join(' — '))),
        style: 'bullet',
      });
    },

    customSections: () => {
      if (!cv.customSections?.length) return;
      for (const sec of cv.customSections) {
        content.push(sectionHeader(sec.title));
        for (const en of sec.entries || []) {
          content.push({
            stack: [
              {
                columns: [
                  { text: en.title || '', style: 'role', width: '*' },
                  { text: en.date || '', style: 'date', width: 'auto', alignment: 'right' },
                ],
              },
              en.subtitle ? { text: en.subtitle, style: 'sub', margin: [0, 1, 0, 2] } : null,
              en.bullets?.length ? { ul: en.bullets, style: 'bullet', margin: [0, 1, 0, 5] } : null,
            ].filter(Boolean),
          });
        }
      }
    },

    languages: () => {
      if (!cv.languages?.length) return;
      content.push(sectionHeader(labels.languages));
      content.push({ text: cv.languages.join(' · '), style: 'body' });
    },
  };

  const defaultOrder = ['summary', 'skillGroups', 'experiences', 'projects', 'educations', 'certifications', 'customSections', 'languages'];
  const order = cv.sectionOrder?.length ? cv.sectionOrder : defaultOrder;
  const hidden = new Set(cv.hiddenSections || []);
  for (const key of order) {
    if (!hidden.has(key) && builders[key]) builders[key]();
  }

  const docDefinition = {
    pageSize: 'A4',
    pageMargins: compact ? [44, 38, 44, 38] : [48, 42, 48, 42],
    info: {
      title: `${cv.name || 'CV'} — Curriculum Vitae`,
      author: cv.name || '',
      creator: 'CVHelper',
      producer: 'CVHelper ATS Engine',
      keywords: `cvhelper-fp:v1;tpl=${prefs.template || 'modern'};lang=${prefs.lang || 'id'}`,
    },
    content,
    styles: {
      name: { fontSize: compact ? 18 : 19, bold: true },
      headline: { fontSize: compact ? 10.5 : 11, color: '#333333' },
      contact: { fontSize: 9.2, color: '#4A4A4A' },
      sectionTitle: { fontSize: 10.2, bold: true, characterSpacing: 0.6 },
      role: { fontSize: compact ? 10 : 10.5, bold: true, color: '#1A1A1A' },
      date: { fontSize: 9.2, color: '#4A4A4A' },
      sub: { fontSize: 9.2, italics: true, color: '#4A4A4A' },
      body: { fontSize: compact ? 9.8 : 10, lineHeight: compact ? 1.3 : 1.35, color: '#1A1A1A' },
      bullet: { fontSize: compact ? 9.8 : 10, lineHeight: compact ? 1.28 : 1.32, color: '#1A1A1A' },
    },
    defaultStyle: { font: 'Roboto' },
  };

  pdfMake.createPdf(docDefinition).download(buildCvFilename(cv, 'pdf'));
}
