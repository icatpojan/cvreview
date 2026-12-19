import {
  NON_STANDARD_ID,
  KNOWN_TOOLS,
} from './dictionaries.js';
import {
  classifyBulletLevel,
  findWeakPhrases,
  getBulletText,
  getProfileSkills,
  hasMetric,
} from './ats.js';
import { getArchetype, groupSkillsByProfession } from './archetypes.js';
import { evaluateRequirements } from './match.js';
import { parseCvLocally } from '../parsing/section-parser.js';
import { applyTailorPatch } from './patch-applier.js';
import { formatPhoneID } from '../core/dom.js';

function fixStandardIndonesian(text) {
  let out = String(text || '');
  for (const [wrong, right] of Object.entries(NON_STANDARD_ID)) {
    out = out.replace(new RegExp(`\\b${wrong}\\b`, 'gi'), (m) =>
      m[0] === m[0].toUpperCase() ? right[0].toUpperCase() + right.slice(1) : right
    );
  }
  return out;
}

function rewriteBulletLocally(raw, lang = 'id') {
  let text = String(raw || '').replace(/^[-•–*]\s*/, '').trim();
  if (!text) return '';
  if (lang === 'id') {
    text = fixStandardIndonesian(text);
    text = text.replace(/^saya\s+/i, '');
    text = text.replace(/^bertanggung jawab (atas|terhadap|untuk)\s+/i, 'Mengelola ');
    text = text.replace(/^bertugas\s+(untuk\s+)?/i, 'Menangani ');
    text = text.replace(/^membantu\s+/i, 'Mendukung ');
    text = text.replace(/^ikut serta dalam\s+/i, 'Berkontribusi dalam ');
    text = text.replace(/^membuat\s+/i, 'Mengembangkan ');
    text = text.replace(/\s+dalam rangka\s+/gi, ' untuk ');
    text = text.replace(/\s+guna mendukung\s+/gi, ' untuk ');
    text = text.replace(/\s+secara efektif dan efisien/gi, '');
  } else {
    text = text.replace(/^i\s+(am\s+|was\s+)?/i, '');
    text = text.replace(/^responsible for\s+/i, 'Managed ');
    text = text.replace(/^helped (with\s+)?/i, 'Supported ');
    text = text.replace(/^worked on\s+/i, 'Developed ');
    text = text.replace(/^assisted with\s+/i, 'Supported ');
  }
  if (text.length > 0) {
    text = text[0].toUpperCase() + text.slice(1);
  }
  if (!/[.!?]$/.test(text)) text += '.';
  return text;
}

export function extractProfileLocally(rawText, quickInput = null, prefs = {}) {
  const lang = prefs.lang || 'id';
  const field = prefs.field || 'Programmer / Software Engineer';
  const arch = getArchetype(field);
  const sectionOrder = prefs.level === 'fresh' ? [...arch.freshSectionOrder] : [...arch.sectionOrder];

  if (quickInput && quickInput.mode === 'form' && quickInput.name) {
    const experiences = (quickInput.experiences || [])
      .filter((e) => e.title || e.company)
      .map((e, i) => ({
        id: `exp_${i}`,
        title: e.title || 'Staff',
        company: e.company || '',
        location: '',
        start: e.start || '',
        end: e.end || (lang === 'en' ? 'Present' : 'Sekarang'),
        bullets: String(e.bullets || '')
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l, j) => ({
            id: `e${i}b${j}`,
            text: l,
            originalText: l,
            quality: classifyBulletLevel(l, lang),
            locked: classifyBulletLevel(l, lang) === 'L4',
            modifiedByAi: false,
          })),
      }));

    const projects = (quickInput.projects || [])
      .filter((p) => p.name)
      .map((p, i) => ({
        id: `prj_${i}`,
        name: p.name,
        role: p.role || '',
        date: p.date || '',
        tech: String(p.tech || '').split(/[·,;]/).map((s) => s.trim()).filter(Boolean),
        links: p.link ? [{ label: p.link.includes('github') ? 'GitHub' : 'Link', url: p.link }] : [],
        bullets: String(p.bullets || '')
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l, j) => ({
            id: `p${i}b${j}`,
            text: l,
            originalText: l,
            quality: classifyBulletLevel(l, lang),
            locked: classifyBulletLevel(l, lang) === 'L4',
            modifiedByAi: false,
          })),
      }));

    const educations = (quickInput.educations || [])
      .filter((ed) => ed.degree || ed.school)
      .map((ed, i) => ({
        id: `edu_${i}`,
        degree: ed.degree || '',
        school: ed.school || '',
        year: ed.year || '',
        gpa: ed.gpa || '',
        highlights: [],
      }));

    const certifications = String(quickInput.achievements || '')
      .split(/\r?\n/)
      .map((l) => l.replace(/^[-•–*]\s*/, '').trim())
      .filter((l) => l.length > 2)
      .map((name, i) => ({ id: `cert_${i}`, name, issuer: '', date: '' }));

    const rawSkills = String(quickInput.skills || '')
      .split(/[,;\n]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const links = quickInput.linkedin
      ? [{ kind: quickInput.linkedin.includes('github') ? 'github' : 'linkedin', label: quickInput.linkedin.includes('github') ? 'GitHub' : 'LinkedIn', url: quickInput.linkedin.trim() }]
      : [];

    return {
      name: quickInput.name.trim(),
      headline: prefs.field || experiences[0]?.title || 'Profesional',
      contact: {
        email: quickInput.email.trim(),
        phone: formatPhoneID(quickInput.phone),
        location: quickInput.location.trim(),
        links,
      },
      summary: '',
      originalSummary: '',
      skillGroups: groupSkillsByProfession(rawSkills, field),
      experiences,
      projects,
      educations,
      certifications,
      customSections: [],
      languages: lang === 'en' ? ['Indonesian (Native)', 'English (Professional)'] : ['Indonesia (Penutur Asli)'],
      sectionOrder,
      hiddenSections: [],
    };
  }

  const text = rawText || quickInput?.freeText || '';
  const { profile } = parseCvLocally(text, prefs);

  if (quickInput?.name) profile.name = quickInput.name.trim();
  if (quickInput?.email) profile.contact.email = quickInput.email.trim();
  if (quickInput?.phone) profile.contact.phone = formatPhoneID(quickInput.phone);
  if (quickInput?.location) profile.contact.location = quickInput.location.trim();
  if (quickInput?.linkedin) {
    profile.contact.links.push({
      kind: quickInput.linkedin.includes('github') ? 'github' : 'linkedin',
      label: quickInput.linkedin.includes('github') ? 'GitHub' : 'LinkedIn',
      url: quickInput.linkedin.trim(),
    });
  }

  return profile;
}

export function parseJobLocally(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return null;
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const title = lines[0]?.slice(0, 80) || 'Posisi Target';

  const foundTools = KNOWN_TOOLS.filter((tool) => {
    const escaped = tool.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(text);
  });

  const requirements = foundTools.map((tool, i) => {
    const idx = text.toLowerCase().indexOf(tool.toLowerCase());
    const context = text.slice(Math.max(0, idx - 60), idx + 60).toLowerCase();
    const isNice = /(diutamakan|nilai plus|preferred|bonus|plus|good to have)/i.test(context);
    return {
      id: `r_${i}`,
      text: `Menguasai ${tool}`,
      keyword: tool,
      type: isNice ? 'nice' : 'must',
      weight: isNice ? 1 : 3,
    };
  });

  return {
    title,
    company: '',
    language: /\b(requirements|responsibilities|qualifications|experience)\b/i.test(text) ? 'en' : 'id',
    requirements,
    responsibilities: lines.slice(1, 6),
    selection_process: [],
  };
}

export function runFallbackTailor({ profile, job, prefs }) {
  const lang = prefs.lang || 'id';
  const field = prefs.field || profile.headline || '';
  const arch = getArchetype(field);
  const skills = getProfileSkills(profile);

  const targetTitle = job?.title || prefs.field || profile.headline || 'Profesional';
  const topSkills = skills.slice(0, 3);
  const headline = topSkills.length ? `${targetTitle} | ${topSkills.join(' · ')}` : targetTitle;

  let summary = profile.summary || '';
  if (!summary || summary.trim().length < 30) {
    const skillText = topSkills.length ? topSkills.join(', ') : (lang === 'en' ? 'core industry tools' : 'tools utama bidang ini');
    summary = lang === 'en'
      ? `${targetTitle} experienced in ${skillText}, delivering measurable system and operational outcomes.`
      : `${targetTitle} berpengalaman menggunakan ${skillText} untuk menghasilkan solusi yang terukur dan efisien.`;
  } else if (lang === 'id') {
    summary = fixStandardIndonesian(summary);
  }

  const patches = [];
  const questions = [];

  const scanBullets = (bullets) => {
    for (const b of bullets || []) {
      const txt = typeof b === 'string' ? b : b.text || '';
      const id = b.id;
      if (!b.locked && id) {
        const rewritten = rewriteBulletLocally(txt, lang);
        if (rewritten && rewritten !== txt) {
          patches.push({ id, t: rewritten });
        }
        if (!hasMetric(rewritten || txt) && questions.length < 3) {
          const hintMetric = arch.metrics?.[0] || 'angka hasil/skala';
          questions.push({
            id,
            ask: `Tambahkan angka (${hintMetric}) pada poin: "${(rewritten || txt).slice(0, 58)}..."`,
            tpl: 'mencapai {val}',
            opts: ['20%', '35%', '50+ pengguna', 'Isi sendiri'],
          });
        }
      }
    }
  };

  for (const exp of profile.experiences || []) scanBullets(exp.bullets);
  for (const prj of profile.projects || []) scanBullets(prj.bullets);

  const matchEval = evaluateRequirements(profile, job);
  const gaps = (matchEval.items || []).filter((i) => i.status !== 'match');
  gaps.slice(0, 2).forEach((g) => {
    questions.push({
      id: `gap_${g.keyword}`,
      skill: g.keyword,
      ask: `Lowongan mencantumkan ${g.keyword}. Pernah memakainya di proyek atau pekerjaan?`,
      opts: ['Ya, pernah', 'Belum'],
    });
  });

  const sg = profile.skillGroups?.length > 1
    ? profile.skillGroups.map((g) => ({ c: g.category, i: g.items }))
    : groupSkillsByProfession(skills, field).map((g) => ({ c: g.category, i: g.items }));

  const result = applyTailorPatch(
    profile,
    { h: headline, s: summary, sg, p: patches, q: questions, req: matchEval.items },
    { job, prefs }
  );

  return result;
}

function buildContextualQuestionsForClaim(claim, index, isTech) {
  const lower = claim.toLowerCase();
  const numMatch = claim.match(/(\d+[.,]?\d*\s*(?:%|x|ms|detik|jam|hari|\+))/i);
  const numStr = numMatch ? numMatch[1] : null;
  const qs = [];

  if (/\b(financial|accounting|akuntansi|voucher|receipt|rekonsiliasi|pajak|invoice|jurnal|buku besar)\b/i.test(lower)) {
    qs.push('Bagaimana cara kamu mengecek agar tidak ada selisih angka atau bukti transaksi yang terlewat?');
    qs.push('Jika menemukan dokumen atau bukti transaksi (voucher/receipt) yang tidak lengkap atau selisih, langkah apa yang kamu ambil?');
  } else if (/\b(excel|spreadsheet|reporting|laporan|administrasi|administrative|document|arsip|verif)\b/i.test(lower)) {
    qs.push('Cara atau fitur apa (misalnya Pivot Table, VLOOKUP, atau template) yang kamu pakai untuk mempercepat dan merapikan pekerjaan ini?');
    qs.push('Bagaimana cara kamu memastikan dokumen dan laporan selesai tepat waktu tanpa salah input?');
  } else if (/\b(xendit|midtrans|payment)\b/i.test(lower)) {
    qs.push('Bagaimana kamu memastikan status pembayaran tercatat akurat dan tidak terjadi transaksi ganda saat callback gagal?');
    qs.push('Bagaimana alur penanganan jika ada transaksi yang statusnya tertunda atau gagal?');
  } else if (isTech && /\b(api|restful|microservice|micro service|integrat|vendor|webhook)\b/i.test(lower)) {
    qs.push(`Bagaimana cara kamu menangani error, timeout, atau perubahan format data saat menghubungkan ${numStr || 'beberapa'} sistem/API luar?`);
    qs.push('Bagaimana pengamanan aksesnya agar data antar sistem tetap aman?');
  } else if (isTech && /\b(query|database|sql|mysql|postgresql|index|cache|redis|performance|response time)\b/i.test(lower)) {
    qs.push(`Query mana yang sebelumnya paling lambat, dan cara apa (indexing, caching, ubah query) yang membuat waktunya turun ${numStr || ''}?`.trim());
    qs.push('Bagaimana cara kamu membandingkan kecepatan sebelum dan sesudah perbaikan?');
  } else if (isTech && /\b(docker|jenkins|ci\/cd|deploy|kubernetes|devops|pipeline)\b/i.test(lower)) {
    qs.push('Seperti apa urutan proses deploy yang kamu buat, dan bagaimana cara mengembalikan versi lama jika rilis bermasalah?');
    qs.push(`Dari mana angka penghematan waktu ${numStr || 'deploy'} tersebut dihitung?`);
  } else if (/\b(sales|closing|omzet|klien|pelanggan|csat|marketing|ads|seo|sosial|konten)\b/i.test(lower)) {
    qs.push('Strategi apa yang paling berhasil untuk mencapai target atau menarik perhatian pelanggan di sini?');
    qs.push('Bagaimana cara kamu mengevaluasi hasilnya agar pekerjaan berikutnya lebih baik?');
  } else {
    const fallbacks = [
      'Ceritakan langkah kerja kamu dari awal sampai selesai untuk tugas ini, dan bagian mana yang paling menantang?',
      'Bagaimana cara kamu memastikan hasil pekerjaan ini rapi, tepat waktu, dan minim kesalahan?',
      'Kendala apa yang pernah muncul saat mengerjakan ini, dan bagaimana cara mengatasinya?',
    ];
    qs.push(fallbacks[index % fallbacks.length]);
    qs.push(fallbacks[(index + 1) % fallbacks.length]);
  }

  return qs.slice(0, 2);
}

export function buildFallbackPrepPack(cv, job, requirements = []) {
  const gaps = requirements.filter((r) => r.status !== 'match');
  const p1 = gaps.filter((g) => g.type === 'must');
  const p2 = gaps.filter((g) => g.type !== 'must');
  const skills = getProfileSkills(cv);
  const topSkills = skills.slice(0, 5);
  const topProject = cv.projects?.[0]?.name || '';
  const allText = `${cv.headline || ''} ${topSkills.join(' ')}`.toLowerCase();
  const isTech = /\b(developer|engineer|programmer|laravel|react|vue|node|express|php|python|sql|docker|javascript|typescript)\b/i.test(allText);

  const priorities = [
    ...p1.map((g) => ({ priority: 'P1', topic: g.keyword, reason: 'Syarat wajib lowongan — kemungkinan besar ditanyakan atau diujikan.', estDays: g.estDays || 10 })),
    ...p2.map((g) => ({ priority: 'P3', topic: g.keyword, reason: 'Nilai plus di lowongan.', estDays: g.estDays || 5 })),
  ];

  const learningPlan = p1.length
    ? [
        { day: 'Hari 1–3', topic: `Pelajari dasar ${p1[0].keyword}`, output: 'Catatan ringkas + latihan kasus nyata' },
        { day: 'Hari 4–7', topic: `Buat contoh kerja / proyek kecil dengan ${p1[0].keyword}`, output: '1 hasil kerja yang bisa ditunjukkan saat interview' },
        { day: 'Hari 8–10', topic: 'Latihan jawab pertanyaan seputar isi CV', output: 'Siap menjelaskan setiap angka & pengalaman' },
      ]
    : [
        {
          day: 'Fokus 1',
          topic: topSkills.length
            ? `Review cara kerja & pengalamanmu memakai ${topSkills.slice(0, 4).join(', ')}`
            : 'Review pengalaman kerja & keahlian utama di CV',
          output: 'Siap memberi contoh nyata bagaimana keahlian itu dipakai di kerjaan',
        },
        {
          day: 'Fokus 2',
          topic: isTech && topProject
            ? `Siapkan penjelasan proyek "${topProject}"`
            : 'Siapkan 3 contoh pekerjaan yang paling kamu banggakan',
          output: 'Ceritakan urut: masalah awal → langkah yang kamu ambil → hasilnya',
        },
        ...(job?.company
          ? [{ day: 'Fokus 3', topic: `Pelajari produk dan bidang usaha ${job.company}`, output: 'Siapkan 2–3 pertanyaan untuk pewawancara' }]
          : []),
      ];

  const candidateClaims = [
    ...(cv.experiences || []).flatMap((e) => (e.bullets || []).slice(0, 3)),
    ...(cv.projects || []).flatMap((p) => (p.bullets || []).slice(0, 1)),
  ].slice(0, 5);

  const cvDefense = candidateClaims.map((b, idx) => {
    const txt = getBulletText(b);
    return {
      claim: txt,
      questions: buildContextualQuestionsForClaim(txt, idx, isTech),
    };
  });

  const predictedTests = [];
  if (job?.title) predictedTests.push(`Tes praktik / studi kasus untuk posisi ${job.title}`);
  if (isTech) {
    if (topSkills.some((s) => /sql|mysql|postgres|mariadb/i.test(s))) {
      predictedTests.push('Optimasi query SQL, indexing, & desain relasi tabel');
    }
    if (topSkills.some((s) => /laravel|express|node|php|next|react|api/i.test(s))) {
      predictedTests.push(`Studi kasus backend/REST API (${topSkills.slice(0, 3).join(', ')})`);
    }
  } else if (/\b(finance|akuntansi|accounting|admin|pajak|excel)\b/i.test(allText)) {
    predictedTests.push('Tes praktik Microsoft Excel (Pivot Table, VLOOKUP/XLOOKUP, rekap data)', 'Studi kasus jurnal, rekonsiliasi, atau ketelitian dokumen');
  }
  if (predictedTests.length === 0) {
    predictedTests.push('Interview user (mendalami pengalaman kerja di CV)', 'Interview HR (kesesuaian peran & ekspektasi)');
  }

  const behavioral = [
    {
      competency: 'Pemecahan Masalah',
      question: 'Ceritakan masalah tersulit yang pernah kamu hadapi di pekerjaan dan bagaimana cara menyelesaikannya.',
      hint: 'Jelaskan masalah awalnya → langkah yang kamu ambil → hasil akhirnya.',
    },
    {
      competency: 'Kerja Sama & Ketelitian',
      question: 'Ceritakan bagaimana cara kamu memastikan pekerjaan selesai tepat waktu saat tugas menumpuk.',
      hint: 'Fokus pada cara mengatur prioritas, koordinasi tim, dan menjaga kualitas hasil.',
    },
  ];

  return {
    priorities,
    learningPlan,
    predictedTests,
    cvDefense,
    behavioral,
  };
}
