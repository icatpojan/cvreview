import { RotateCcw, Lock } from 'lucide';
import { h, icon } from '../core/dom.js';
import { HEADINGS, PLACEHOLDER_RE } from './templates.js';
import { getBulletText, getProfileLinks } from '../scoring/ats.js';

function renderEditableText(text, onCommit, { className = '', onMobileTap = null } = {}) {
  const str = String(text || '');
  const isTouch = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches;

  const el = h('span', {
    className: `cv-editable ${className}`,
    contentEditable: isTouch && onMobileTap ? 'false' : 'true',
    spellcheck: 'true',
    onClick: (e) => {
      if (isTouch && onMobileTap) {
        e.preventDefault();
        onMobileTap();
      }
    },
    onBlur: () => {
      if (isTouch && onMobileTap) return;
      const next = el.textContent.trim();
      if (next !== str) onCommit(next);
    },
    onKeyDown: (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        el.blur();
      } else if (e.key === 'Escape') {
        el.textContent = str;
        el.blur();
      }
    },
  });

  let last = 0;
  for (const match of str.matchAll(PLACEHOLDER_RE)) {
    if (match.index > last) {
      el.appendChild(document.createTextNode(str.slice(last, match.index)));
    }
    el.appendChild(
      h('span', { className: 'cv-placeholder-pill', title: 'Klik untuk mengisi angka' }, match[0])
    );
    last = match.index + match[0].length;
  }
  if (last < str.length) {
    el.appendChild(document.createTextNode(str.slice(last)));
  }
  return el;
}

export function renderCvHtml({
  cv,
  prefs,
  photo,
  onUpdateCv,
  onRevertBullet,
  onOpenMobileEditor,
  flashBulletId = null,
}) {
  const lang = prefs?.lang || 'id';
  const labels = HEADINGS[lang] || HEADINGS.id;
  const tplId = prefs?.template || 'modern';
  const tplClass = tplId === 'classic' ? 'tpl-classic' : tplId === 'tech' ? 'tpl-tech' : 'tpl-modern';
  const densityClass = prefs?.density === 'compact' ? 'density-compact' : '';
  const showPhoto = Boolean(prefs?.withPhoto && photo?.dataUrl);

  const patchCv = (mutator) => {
    const next = structuredClone(cv);
    mutator(next);
    onUpdateCv(next);
  };

  const contact = cv.contact || {};
  const links = getProfileLinks(cv);
  const contactParts = [
    contact.location || cv.location,
    contact.phone || cv.phone,
    contact.email || cv.email,
    ...links.map((l) => l.url),
  ].filter(Boolean);

  const headerInfo = h(
    'div',
    { style: { flex: 1, minWidth: 0 } },
    h(
      'h1',
      { className: 'cv-name' },
      renderEditableText((cv.name || 'NAMA LENGKAP').toUpperCase(), (val) =>
        patchCv((c) => { c.name = val; })
      )
    ),
    cv.headline
      ? h(
          'div',
          { className: 'cv-headline' },
          renderEditableText(cv.headline, (val) => patchCv((c) => { c.headline = val; }))
        )
      : null,
    contactParts.length
      ? h('div', { className: 'cv-contact' }, contactParts.join(' · '))
      : null
  );

  const header = h(
    'div',
    { className: `cv-header ${!showPhoto && tplId === 'classic' ? 'centered' : ''}` },
    headerInfo,
    showPhoto
      ? h('img', {
          className: `cv-photo ${photo.shape === 'round' ? 'round' : ''}`,
          src: photo.dataUrl,
          alt: `Foto ${cv.name || 'Kandidat'}`,
        })
      : null
  );

  const renderBulletItem = (b, { onCommit, onMobileTap }) => {
    const text = getBulletText(b);
    const id = typeof b === 'object' ? b.id : null;
    const isModified = typeof b === 'object' && b.modifiedByAi && b.originalText && b.originalText !== text;
    const isLocked = typeof b === 'object' && b.locked;
    const isFlashing = flashBulletId && id === flashBulletId;

    return h(
      'li',
      {
        className: `cv-bullet-item ${isModified ? 'is-modified' : ''} ${isFlashing ? 'flash-highlight' : ''}`,
        dataset: id ? { bulletId: id } : {},
      },
      renderEditableText(text, onCommit, { onMobileTap }),
      isModified && onRevertBullet
        ? h(
            'button',
            {
              type: 'button',
              className: 'cv-inline-revert',
              title: `Kembalikan kalimat asli: "${b.originalText}"`,
              onClick: (e) => {
                e.stopPropagation();
                onRevertBullet(id);
              },
            },
            icon(RotateCcw, 11),
            'Asli'
          )
        : isLocked
          ? h('span', { className: 'cv-inline-lock', title: 'Poin sudah kuat (dipertahankan utuh)' }, icon(Lock, 10))
          : null
    );
  };

  const builders = {
    summary: () => {
      if (!cv.summary) return null;
      return h(
        'section',
        { className: 'cv-section' },
        h('h2', { className: 'cv-section-title' }, labels.summary),
        h(
          'p',
          { className: 'cv-summary' },
          renderEditableText(cv.summary, (val) => patchCv((c) => { c.summary = val; }), {
            onMobileTap: onOpenMobileEditor
              ? () => onOpenMobileEditor({
                  title: 'Ringkasan Profesional',
                  text: cv.summary,
                  originalText: cv.originalSummary || cv.summary,
                  onSave: (val) => patchCv((c) => { c.summary = val; }),
                })
              : null,
          })
        )
      );
    },

    skillGroups: () => {
      const groups = cv.skillGroups?.length
        ? cv.skillGroups
        : cv.skills?.length
          ? [{ id: 'sg_0', category: labels.skills, items: cv.skills.map((s) => (typeof s === 'string' ? s : s.name)).filter(Boolean) }]
          : [];
      if (!groups.length) return null;

      return h(
        'section',
        { className: 'cv-section' },
        h('h2', { className: 'cv-section-title' }, labels.skills),
        ...groups.map((g, gi) =>
          h(
            'div',
            { className: 'cv-skill-row' },
            groups.length > 1 || g.category !== labels.skills
              ? h('strong', { className: 'cv-skill-cat' }, `${g.category}: `)
              : null,
            renderEditableText((g.items || []).join(', '), (val) =>
              patchCv((c) => {
                const items = val.split(/[·,;]/).map((s) => s.trim()).filter(Boolean);
                if (c.skillGroups?.[gi]) c.skillGroups[gi].items = items;
                else c.skills = items;
              })
            )
          )
        )
      );
    },

    experiences: () => {
      if (!cv.experiences?.length) return null;
      return h(
        'section',
        { className: 'cv-section' },
        h('h2', { className: 'cv-section-title' }, labels.experience),
        ...cv.experiences.map((exp, ei) => {
          const dateStr = [exp.start, exp.end].filter(Boolean).join(' – ');
          return h(
            'div',
            { className: 'cv-entry' },
            h(
              'div',
              { className: 'cv-entry-head' },
              h(
                'span',
                { className: 'cv-entry-role' },
                renderEditableText(exp.title || '', (val) => patchCv((c) => { c.experiences[ei].title = val; }))
              ),
              dateStr ? h('span', { className: 'cv-entry-date' }, dateStr) : null
            ),
            exp.company || exp.location
              ? h('div', { className: 'cv-entry-sub' }, [exp.company, exp.location].filter(Boolean).join(' — '))
              : null,
            exp.bullets?.length
              ? h(
                  'ul',
                  { className: 'cv-bullets' },
                  ...exp.bullets.map((b, bi) =>
                    renderBulletItem(b, {
                      onCommit: (val) =>
                        patchCv((c) => {
                          const target = c.experiences[ei].bullets[bi];
                          if (typeof target === 'string') c.experiences[ei].bullets[bi] = val;
                          else { target.text = val; target.modifiedByAi = false; }
                        }),
                      onMobileTap: onOpenMobileEditor
                        ? () => onOpenMobileEditor({
                            title: exp.title || 'Poin Pengalaman',
                            text: getBulletText(b),
                            originalText: typeof b === 'object' ? b.originalText : '',
                            onSave: (val) =>
                              patchCv((c) => {
                                const target = c.experiences[ei].bullets[bi];
                                if (typeof target === 'string') c.experiences[ei].bullets[bi] = val;
                                else { target.text = val; target.modifiedByAi = false; }
                              }),
                          })
                        : null,
                    })
                  )
                )
              : null
          );
        })
      );
    },

    projects: () => {
      if (!cv.projects?.length) return null;
      return h(
        'section',
        { className: 'cv-section' },
        h('h2', { className: 'cv-section-title' }, labels.projects),
        ...cv.projects.map((p, pi) => {
          const techStr = Array.isArray(p.tech) ? p.tech.join(', ') : (p.tools || '');
          const linkStr = Array.isArray(p.links) ? p.links.map((l) => l.url).join(' · ') : (p.link || '');
          return h(
            'div',
            { className: 'cv-entry' },
            h(
              'div',
              { className: 'cv-entry-head' },
              h(
                'span',
                { className: 'cv-entry-role' },
                renderEditableText(p.name || '', (val) => patchCv((c) => { c.projects[pi].name = val; })),
                techStr ? h('span', { className: 'cv-project-tech' }, ` — ${techStr}`) : null
              ),
              p.date ? h('span', { className: 'cv-entry-date' }, p.date) : null
            ),
            linkStr ? h('div', { className: 'cv-entry-sub' }, linkStr) : null,
            p.bullets?.length
              ? h(
                  'ul',
                  { className: 'cv-bullets' },
                  ...p.bullets.map((b, bi) =>
                    renderBulletItem(b, {
                      onCommit: (val) =>
                        patchCv((c) => {
                          const target = c.projects[pi].bullets[bi];
                          if (typeof target === 'string') c.projects[pi].bullets[bi] = val;
                          else { target.text = val; target.modifiedByAi = false; }
                        }),
                      onMobileTap: onOpenMobileEditor
                        ? () => onOpenMobileEditor({
                            title: p.name || 'Poin Proyek',
                            text: getBulletText(b),
                            originalText: typeof b === 'object' ? b.originalText : '',
                            onSave: (val) =>
                              patchCv((c) => {
                                const target = c.projects[pi].bullets[bi];
                                if (typeof target === 'string') c.projects[pi].bullets[bi] = val;
                                else { target.text = val; target.modifiedByAi = false; }
                              }),
                          })
                        : null,
                    })
                  )
                )
              : null
          );
        })
      );
    },

    educations: () => {
      if (!cv.educations?.length) return null;
      return h(
        'section',
        { className: 'cv-section' },
        h('h2', { className: 'cv-section-title' }, labels.education),
        ...cv.educations.map((ed, idx) =>
          h(
            'div',
            { className: 'cv-entry' },
            h(
              'div',
              { className: 'cv-entry-head' },
              h('span', { className: 'cv-entry-role' },
                renderEditableText(ed.degree || '', (val) => patchCv((c) => { c.educations[idx].degree = val; }))
              ),
              ed.year ? h('span', { className: 'cv-entry-date' }, ed.year) : null
            ),
            ed.school || ed.gpa
              ? h('div', { className: 'cv-entry-sub' }, [ed.school, ed.gpa ? `${lang === 'en' ? 'GPA' : 'IPK'}: ${ed.gpa}` : null].filter(Boolean).join(' · '))
              : null
          )
        )
      );
    },

    certifications: () => {
      if (!cv.certifications?.length) return null;
      return h(
        'section',
        { className: 'cv-section' },
        h('h2', { className: 'cv-section-title' }, labels.certifications),
        h(
          'ul',
          { className: 'cv-bullets' },
          ...cv.certifications.map((c) =>
            h('li', {}, typeof c === 'string' ? c : [c.name, c.issuer, c.date].filter(Boolean).join(' — '))
          )
        )
      );
    },

    customSections: () => {
      if (!cv.customSections?.length) return null;
      return cv.customSections.map((sec) =>
        h(
          'section',
          { className: 'cv-section' },
          h('h2', { className: 'cv-section-title' }, sec.title),
          ...(sec.entries || []).map((en) =>
            h(
              'div',
              { className: 'cv-entry' },
              h(
                'div',
                { className: 'cv-entry-head' },
                h('span', { className: 'cv-entry-role' }, en.title || ''),
                en.date ? h('span', { className: 'cv-entry-date' }, en.date) : null
              ),
              en.subtitle ? h('div', { className: 'cv-entry-sub' }, en.subtitle) : null,
              en.bullets?.length
                ? h('ul', { className: 'cv-bullets' }, ...en.bullets.map((b) => h('li', {}, b)))
                : null
            )
          )
        )
      );
    },

    languages: () => {
      if (!cv.languages?.length) return null;
      return h(
        'section',
        { className: 'cv-section' },
        h('h2', { className: 'cv-section-title' }, labels.languages),
        h('div', { className: 'cv-skill-row' }, cv.languages.join(' · '))
      );
    },
  };

  const defaultOrder = ['summary', 'skillGroups', 'experiences', 'projects', 'educations', 'certifications', 'customSections', 'languages'];
  const order = cv.sectionOrder?.length ? cv.sectionOrder : defaultOrder;
  const hidden = new Set(cv.hiddenSections || []);

  const sections = [];
  for (const key of order) {
    if (hidden.has(key) || !builders[key]) continue;
    const built = builders[key]();
    if (Array.isArray(built)) sections.push(...built);
    else if (built) sections.push(built);
  }

  return h('article', { className: `cv-paper ${tplClass} ${densityClass}` }, header, ...sections.filter(Boolean));
}
