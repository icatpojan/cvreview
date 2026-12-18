import { HEADINGS, TEMPLATES, buildCvFilename } from './templates.js';
import { getBulletText, getProfileLinks } from '../scoring/ats.js';

export async function exportCvDocx({ cv, prefs }) {
  const { Document, Packer, Paragraph, TextRun, BorderStyle, AlignmentType } = await import('docx');
  const lang = prefs?.lang || 'id';
  const labels = HEADINGS[lang] || HEADINGS.id;
  const tpl = TEMPLATES[prefs?.template] || TEMPLATES.modern;
  const accentHex = tpl.accent.replace('#', '');
  const compact = prefs?.density === 'compact';

  const children = [];

  const addSectionTitle = (title) => {
    children.push(
      new Paragraph({
        spacing: { before: compact ? 140 : 200, after: 70 },
        border: {
          bottom: { color: accentHex, space: 2, style: BorderStyle.SINGLE, size: 6 },
        },
        children: [
          new TextRun({ text: title, bold: true, size: 21, color: accentHex, font: 'Calibri' }),
        ],
      })
    );
  };

  children.push(
    new Paragraph({
      alignment: tpl.id === 'classic' ? AlignmentType.CENTER : AlignmentType.LEFT,
      children: [
        new TextRun({ text: (cv.name || 'NAMA LENGKAP').toUpperCase(), bold: true, size: 34, color: accentHex, font: 'Calibri' }),
      ],
    })
  );

  if (cv.headline) {
    children.push(
      new Paragraph({
        alignment: tpl.id === 'classic' ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { before: 30 },
        children: [new TextRun({ text: cv.headline, size: 21, color: '333333', font: 'Calibri' })],
      })
    );
  }

  const contact = cv.contact || {};
  const links = getProfileLinks(cv);
  const contactStr = [
    contact.location || cv.location,
    contact.phone || cv.phone,
    contact.email || cv.email,
    ...links.map((l) => l.url),
  ].filter(Boolean).join(' · ');

  if (contactStr) {
    children.push(
      new Paragraph({
        alignment: tpl.id === 'classic' ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { before: 30, after: 100 },
        children: [new TextRun({ text: contactStr, size: 19, color: '4A4A4A', font: 'Calibri' })],
      })
    );
  }

  const builders = {
    summary: () => {
      if (!cv.summary) return;
      addSectionTitle(labels.summary);
      children.push(
        new Paragraph({
          spacing: { after: 70 },
          children: [new TextRun({ text: cv.summary, size: 20, font: 'Calibri' })],
        })
      );
    },

    skillGroups: () => {
      const groups = cv.skillGroups?.length
        ? cv.skillGroups
        : cv.skills?.length
          ? [{ category: labels.skills, items: cv.skills.map((s) => (typeof s === 'string' ? s : s.name)).filter(Boolean) }]
          : [];
      if (!groups.length) return;
      addSectionTitle(labels.skills);
      for (const g of groups) {
        const runs = groups.length > 1 || g.category !== labels.skills
          ? [
              new TextRun({ text: `${g.category}: `, bold: true, size: 20, font: 'Calibri' }),
              new TextRun({ text: (g.items || []).join(', '), size: 20, font: 'Calibri' }),
            ]
          : [new TextRun({ text: (g.items || []).join(' · '), size: 20, font: 'Calibri' })];
        children.push(new Paragraph({ spacing: { after: 30 }, children: runs }));
      }
    },

    experiences: () => {
      if (!cv.experiences?.length) return;
      addSectionTitle(labels.experience);
      for (const exp of cv.experiences) {
        const dateStr = [exp.start, exp.end].filter(Boolean).join(' – ');
        children.push(
          new Paragraph({
            spacing: { before: 90, after: 20 },
            children: [
              new TextRun({ text: exp.title || '', bold: true, size: 21, font: 'Calibri' }),
              dateStr ? new TextRun({ text: `   (${dateStr})`, size: 19, color: '4A4A4A', font: 'Calibri' }) : new TextRun(''),
            ],
          })
        );
        if (exp.company || exp.location) {
          children.push(
            new Paragraph({
              spacing: { after: 30 },
              children: [
                new TextRun({
                  text: [exp.company, exp.location].filter(Boolean).join(' — '),
                  italics: true,
                  size: 19,
                  color: '4A4A4A',
                  font: 'Calibri',
                }),
              ],
            })
          );
        }
        for (const b of exp.bullets || []) {
          const text = getBulletText(b);
          if (!text) continue;
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 30 },
              children: [new TextRun({ text, size: 20, font: 'Calibri' })],
            })
          );
        }
      }
    },

    projects: () => {
      if (!cv.projects?.length) return;
      addSectionTitle(labels.projects);
      for (const p of cv.projects) {
        const techStr = Array.isArray(p.tech) ? p.tech.join(', ') : (p.tools || '');
        const linkStr = Array.isArray(p.links) ? p.links.map((l) => l.url).join(' · ') : (p.link || '');
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 20 },
            children: [
              new TextRun({ text: p.name || '', bold: true, size: 21, font: 'Calibri' }),
              techStr ? new TextRun({ text: ` — ${techStr}`, size: 19, color: '4A4A4A', font: 'Calibri' }) : new TextRun(''),
              p.date ? new TextRun({ text: `   (${p.date})`, size: 19, color: '4A4A4A', font: 'Calibri' }) : new TextRun(''),
            ],
          })
        );
        if (linkStr) {
          children.push(
            new Paragraph({
              spacing: { after: 25 },
              children: [new TextRun({ text: linkStr, italics: true, size: 19, color: '4A4A4A', font: 'Calibri' })],
            })
          );
        }
        for (const b of p.bullets || []) {
          const text = getBulletText(b);
          if (!text) continue;
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 30 },
              children: [new TextRun({ text, size: 20, font: 'Calibri' })],
            })
          );
        }
      }
    },

    educations: () => {
      if (!cv.educations?.length) return;
      addSectionTitle(labels.education);
      for (const ed of cv.educations) {
        children.push(
          new Paragraph({
            spacing: { before: 70, after: 20 },
            children: [
              new TextRun({ text: ed.degree || '', bold: true, size: 21, font: 'Calibri' }),
              ed.year ? new TextRun({ text: `   (${ed.year})`, size: 19, color: '4A4A4A', font: 'Calibri' }) : new TextRun(''),
            ],
          })
        );
        if (ed.school || ed.gpa) {
          children.push(
            new Paragraph({
              spacing: { after: 30 },
              children: [
                new TextRun({
                  text: [ed.school, ed.gpa ? `${lang === 'en' ? 'GPA' : 'IPK'}: ${ed.gpa}` : null].filter(Boolean).join(' · '),
                  italics: true,
                  size: 19,
                  color: '4A4A4A',
                  font: 'Calibri',
                }),
              ],
            })
          );
        }
      }
    },

    certifications: () => {
      if (!cv.certifications?.length) return;
      addSectionTitle(labels.certifications);
      for (const c of cv.certifications) {
        const txt = typeof c === 'string' ? c : [c.name, c.issuer, c.date].filter(Boolean).join(' — ');
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            children: [new TextRun({ text: txt, size: 20, font: 'Calibri' })],
          })
        );
      }
    },

    customSections: () => {
      if (!cv.customSections?.length) return;
      for (const sec of cv.customSections) {
        addSectionTitle(sec.title);
        for (const en of sec.entries || []) {
          children.push(
            new Paragraph({
              spacing: { before: 70, after: 20 },
              children: [
                new TextRun({ text: en.title || '', bold: true, size: 21, font: 'Calibri' }),
                en.date ? new TextRun({ text: `   (${en.date})`, size: 19, color: '4A4A4A', font: 'Calibri' }) : new TextRun(''),
              ],
            })
          );
          if (en.subtitle) {
            children.push(
              new Paragraph({
                spacing: { after: 25 },
                children: [new TextRun({ text: en.subtitle, italics: true, size: 19, color: '4A4A4A', font: 'Calibri' })],
              })
            );
          }
          for (const b of en.bullets || []) {
            children.push(
              new Paragraph({
                bullet: { level: 0 },
                spacing: { after: 25 },
                children: [new TextRun({ text: b, size: 20, font: 'Calibri' })],
              })
            );
          }
        }
      }
    },

    languages: () => {
      if (!cv.languages?.length) return;
      addSectionTitle(labels.languages);
      children.push(
        new Paragraph({
          children: [new TextRun({ text: cv.languages.join(' · '), size: 20, font: 'Calibri' })],
        })
      );
    },
  };

  const defaultOrder = ['summary', 'skillGroups', 'experiences', 'projects', 'educations', 'certifications', 'customSections', 'languages'];
  const order = cv.sectionOrder?.length ? cv.sectionOrder : defaultOrder;
  const hidden = new Set(cv.hiddenSections || []);
  for (const key of order) {
    if (!hidden.has(key) && builders[key]) builders[key]();
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: { margin: { top: compact ? 750 : 950, right: compact ? 750 : 950, bottom: compact ? 750 : 950, left: compact ? 750 : 950 } },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = buildCvFilename(cv, 'docx');
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
