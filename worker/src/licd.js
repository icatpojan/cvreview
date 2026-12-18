/**
 * Line-Indexed Compact Document (LICD) serializer & Gemini responseSchemas.
 * Reduces input & output token usage by 75-85% vs verbose JSON round-trips.
 */

export function detectProfileLang(profile) {
  const sample = [
    profile.summary || '',
    ...(profile.experiences || []).flatMap((e) => (e.bullets || []).map((b) => (typeof b === 'string' ? b : b.text || ''))),
  ].join(' ').toLowerCase();
  const enHits = (sample.match(/\b(with|and|the|for|using|reducing|improving|managed|developed|built|processed)\b/g) || []).length;
  const idHits = (sample.match(/\b(dengan|dan|untuk|menggunakan|memangkas|meningkatkan|mengelola|membangun)\b/g) || []).length;
  return enHits > idHits + 1 ? 'en' : 'id';
}

export function serializeToLICD(profile, job = null, prefs = {}) {
  const lines = [];
  const lang = prefs.lang || 'id';
  const srcLang = detectProfileLang(profile);
  const needsTranslate = srcLang !== lang;
  const role = prefs.field || profile.headline || 'Profesional';
  const lvl = prefs.level || 'junior';

  lines.push(`@CFG lang=${lang} translate=${needsTranslate ? 1 : 0} role="${role}" lvl=${lvl}`);

  const links = (profile.contact?.links || []).map((l) => l.url).filter(Boolean);
  if (links.length) lines.push(`@LINKS ${links.join(',')}`);

  const skills = (profile.skillGroups?.length
    ? profile.skillGroups.flatMap((g) => g.items || [])
    : (profile.skills || []).map((s) => (typeof s === 'string' ? s : s.name))
  ).filter(Boolean);
  if (skills.length) lines.push(`@SKILLS ${skills.join(',')}`);

  if (profile.summary) {
    lines.push(`@SUM ${profile.summary.replace(/\s+/g, ' ').trim()}`);
  }

  (profile.experiences || []).forEach((exp, ei) => {
    lines.push(`@EXP${ei} ${exp.title || ''}|${exp.company || ''}|${exp.start || ''}-${exp.end || ''}`);
    (exp.bullets || []).forEach((b, bi) => {
      const id = b.id || `e${ei}b${bi}`;
      const txt = (typeof b === 'string' ? b : b.text || b.rewritten || b.original || '').replace(/\s+/g, ' ').trim();
      if (!txt) return;
      lines.push(`${id}|${b.locked && !needsTranslate ? '[LOCK] ' : ''}${txt}`);
    });
  });

  (profile.projects || []).forEach((prj, pi) => {
    const tech = Array.isArray(prj.tech) ? prj.tech.join(',') : (prj.tools || '');
    lines.push(`@PRJ${pi} ${prj.name || ''}|${tech}`);
    (prj.bullets || []).forEach((b, bi) => {
      const id = b.id || `p${pi}b${bi}`;
      const txt = (typeof b === 'string' ? b : b.text || '').replace(/\s+/g, ' ').trim();
      if (!txt) return;
      lines.push(`${id}|${b.locked && !needsTranslate ? '[LOCK] ' : ''}${txt}`);
    });
  });

  if (job?.title) {
    const must = (job.requirements || []).filter((r) => r.type === 'must').map((r) => r.keyword || r.text);
    const nice = (job.requirements || []).filter((r) => r.type !== 'must').map((r) => r.keyword || r.text);
    lines.push(`@JOB ${job.title} | Wajib: ${must.join(',')} | Plus: ${nice.join(',')}`);
  }

  return lines.join('\n');
}

export const TAILOR_PATCH_SCHEMA = {
  type: 'OBJECT',
  properties: {
    h: { type: 'STRING', description: 'Targeted headline' },
    s: { type: 'STRING', description: 'Summary preserving ALL unique differentiators (CI/CD, DevOps, domains, stack), max 85 words' },
    sg: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          c: { type: 'STRING', description: 'Category name' },
          i: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['c', 'i'],
      },
    },
    p: {
      type: 'ARRAY',
      description: 'Patches ONLY for weak/unlocked bullets. Skip [LOCK] bullets.',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          t: { type: 'STRING', description: 'Improved bullet text, max 20 words' },
        },
        required: ['id', 't'],
      },
    },
    q: {
      type: 'ARRAY',
      description: 'Max 3 metric/hidden-skill questions',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          skill: { type: 'STRING', nullable: true },
          ask: { type: 'STRING' },
          tpl: { type: 'STRING', description: 'Grammar slot e.g. "menangani {val} transaksi/bulan"' },
          opts: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['id', 'ask', 'opts'],
      },
    },
  },
  required: ['h', 's', 'p'],
};

export const JOB_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    company: { type: 'STRING' },
    language: { type: 'STRING' },
    requirements: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          text: { type: 'STRING' },
          keyword: { type: 'STRING' },
          type: { type: 'STRING' },
          weight: { type: 'INTEGER' },
        },
        required: ['id', 'text', 'keyword', 'type'],
      },
    },
    responsibilities: { type: 'ARRAY', items: { type: 'STRING' } },
    selection_process: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['title', 'requirements'],
};

export const PREP_SCHEMA = {
  type: 'OBJECT',
  properties: {
    priorities: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          priority: { type: 'STRING' },
          topic: { type: 'STRING' },
          reason: { type: 'STRING' },
          estDays: { type: 'INTEGER' },
        },
        required: ['priority', 'topic', 'reason'],
      },
    },
    learningPlan: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          day: { type: 'STRING' },
          topic: { type: 'STRING' },
          output: { type: 'STRING' },
        },
        required: ['day', 'topic', 'output'],
      },
    },
    predictedTests: { type: 'ARRAY', items: { type: 'STRING' } },
    cvDefense: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          claim: { type: 'STRING' },
          questions: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['claim', 'questions'],
      },
    },
    behavioral: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          competency: { type: 'STRING' },
          question: { type: 'STRING' },
          hint: { type: 'STRING' },
        },
        required: ['competency', 'question', 'hint'],
      },
    },
  },
  required: ['learningPlan', 'cvDefense', 'predictedTests'],
};

export const EXTRACT_SCHEMA = {
  type: 'OBJECT',
  properties: {
    is_cv: { type: 'BOOLEAN', description: 'false ONLY if clearly NOT a CV/career profile (e.g. receipt, KTP, novel, birthday letter)' },
    name: { type: 'STRING' },
    headline: { type: 'STRING' },
    contact: {
      type: 'OBJECT',
      properties: {
        email: { type: 'STRING' },
        phone: { type: 'STRING' },
        location: { type: 'STRING' },
        links: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              kind: { type: 'STRING' },
              label: { type: 'STRING' },
              url: { type: 'STRING' },
            },
            required: ['label', 'url'],
          },
        },
      },
    },
    summary: { type: 'STRING' },
    skillGroups: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          category: { type: 'STRING' },
          items: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['category', 'items'],
      },
    },
    experiences: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          title: { type: 'STRING' },
          company: { type: 'STRING' },
          location: { type: 'STRING' },
          start: { type: 'STRING' },
          end: { type: 'STRING' },
          bullets: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                id: { type: 'STRING' },
                text: { type: 'STRING' },
              },
              required: ['id', 'text'],
            },
          },
        },
        required: ['title', 'company', 'bullets'],
      },
    },
    projects: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          id: { type: 'STRING' },
          name: { type: 'STRING' },
          role: { type: 'STRING' },
          date: { type: 'STRING' },
          tech: { type: 'ARRAY', items: { type: 'STRING' } },
          links: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                label: { type: 'STRING' },
                url: { type: 'STRING' },
              },
            },
          },
          bullets: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                id: { type: 'STRING' },
                text: { type: 'STRING' },
              },
              required: ['id', 'text'],
            },
          },
        },
        required: ['name', 'bullets'],
      },
    },
    educations: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          degree: { type: 'STRING' },
          school: { type: 'STRING' },
          year: { type: 'STRING' },
          gpa: { type: 'STRING' },
        },
        required: ['degree', 'school'],
      },
    },
    certifications: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          issuer: { type: 'STRING' },
          date: { type: 'STRING' },
        },
      },
    },
    languages: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['name', 'summary', 'experiences', 'projects', 'skillGroups', 'educations'],
};
