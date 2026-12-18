import { describe, it, expect } from 'vitest';
import {
  computeAtsScore,
  hasMetric,
  findNonStandardID,
  analyzeSkillEvidenceGraph,
  estimatePageBudget,
  classifyBulletLevel,
} from './ats.js';
import { evaluateRequirements } from './match.js';
import { parseCvLocally } from '../parsing/section-parser.js';
import { applyTailorPatch, integrateMetricIntoBullet, passesQualityGate } from './patch-applier.js';
import { parseJobLocally, runFallbackTailor } from './fallback-engine.js';
import { detectHeuristics, detectIsCvContent } from '../parsing/heuristics.js';
import { buildCvFilename, countPlaceholders } from '../render/templates.js';
import { serializeToLICD } from '../../../worker/src/licd.js';
import { filterSafePatches } from '../../../worker/src/guardrails.js';

const PROGRAMMER_CV = `
IRSYAD PRATAMA
Backend Developer
Jakarta · +62 812-3456-7890 · irsyad@dev.id · github.com/irsyad · linkedin.com/in/irsyad

RINGKASAN PROFESIONAL
Backend Developer berpengalaman 2 tahun membangun sistem transaksi dan REST API dengan Laravel dan PostgreSQL.

PENGALAMAN KERJA
Backend Developer — PT Karya Digital
Jan 2024 – Sekarang
• Mengoptimalkan query laporan transaksi MySQL dengan composite index, memangkas latensi dari 1,8 detik menjadi 240ms.
• Bertanggung jawab membuat fitur pembayaran dan integrasi API pihak ketiga pakai Laravel.

PROYEK & PORTOFOLIO
KasirCloud POS | Laravel, Vue, MySQL
github.com/irsyad/kasircloud
• Membangun aplikasi kasir berbasis web yang dipakai 12 toko UMKM dengan 4.000+ transaksi/bulan.

PENDIDIKAN
S1 Teknik Informatika — Universitas Indonesia
2019 – 2023
IPK: 3,65/4,00

KEAHLIAN
Bahasa Pemrograman: PHP, JavaScript, SQL
Framework: Laravel, Vue
Database & Tools: MySQL, PostgreSQL, Docker, Git
`;

describe('CVHelper v2 Golden CV & Token Engine Suite', () => {
  it('preserves Projects, GitHub links, and categorized Skills for Programmer CV (Zero Data Loss)', () => {
    const { profile, confidence } = parseCvLocally(PROGRAMMER_CV, { field: 'Programmer / Software Engineer', lang: 'id' });
    expect(confidence).toBeGreaterThanOrEqual(0.85);
    expect(profile.name).toBe('IRSYAD PRATAMA');
    expect(profile.contact.links.some((l) => l.kind === 'github')).toBe(true);
    expect(profile.experiences.length).toBe(1);
    expect(profile.projects.length).toBe(1);
    expect(profile.projects[0].name).toContain('KasirCloud POS');
    expect(profile.projects[0].tech).toEqual(expect.arrayContaining(['Laravel', 'Vue', 'MySQL']));
    expect(profile.skillGroups.length).toBe(3);

    const tailored = runFallbackTailor({ profile, job: null, prefs: { lang: 'id', field: 'Programmer / Software Engineer' } });
    expect(tailored.cv.projects.length).toBe(1);
    // L4 bullet must be locked and preserved untouched
    const l4Bullet = tailored.cv.experiences[0].bullets[0];
    expect(l4Bullet.locked).toBe(true);
    expect(l4Bullet.text).toContain('240ms');
  });

  it('enforces Quality Gate and Do No Harm on AI patches', () => {
    const origL4 = 'Mengoptimalkan query MySQL dengan composite index, memangkas latensi dari 1,8 detik menjadi 240ms.';
    expect(classifyBulletLevel(origL4, 'id')).toBe('L4');

    // Rejects wordy fluff > 24 words
    const wordyFluff = 'Berperan aktif dalam rangka mengoptimalkan struktur query basis data MySQL guna mendukung peningkatan performa sistem aplikasi perusahaan secara efektif dan efisien sehingga lebih cepat.';
    expect(passesQualityGate(origL4, wordyFluff, 'id')).toBe(false);

    // Rejects patch that drops existing numbers
    const droppedNums = 'Mengoptimalkan query MySQL dengan composite index sehingga lebih cepat.';
    expect(passesQualityGate(origL4, droppedNums, 'id')).toBe(false);

    // Accepts crisp improved patch on weak bullet
    const weakOrig = 'Bertanggung jawab membuat fitur pembayaran pakai Laravel.';
    const crispPatch = 'Membangun modul pembayaran berbasis Laravel dan REST API untuk transaksi harian.';
    expect(passesQualityGate(weakOrig, crispPatch, 'id')).toBe(true);
  });

  it('integrates metrics naturally without ugly parenthetical suffixes', () => {
    const base = 'Membangun modul pembayaran berbasis Laravel.';
    const updated = integrateMetricIntoBullet(base, '10.000+ transaksi/bulan', 'menangani {val}');
    expect(updated).toBe('Membangun modul pembayaran berbasis Laravel, menangani 10.000+ transaksi/bulan.');
    expect(updated).not.toContain('(10.000+');
  });

  it('supports semantic skill implications (Next.js -> React & JavaScript) and Unlisted Proven Skills', () => {
    const profile = {
      name: 'Budi',
      skillGroups: [{ id: 'sg_0', category: 'Framework', items: ['Next.js', 'Laravel'] }],
      experiences: [{ id: 'exp_0', title: 'Dev', bullets: [{ id: 'e0b0', text: 'Deploy microservice menggunakan Docker dan Redis.' }] }],
      projects: [],
    };

    const job = parseJobLocally('Frontend Engineer\nWajib menguasai React dan JavaScript.');
    const matchRes = evaluateRequirements(profile, job);
    expect(matchRes.items.find((i) => i.keyword === 'React')?.status).toBe('match');
    expect(matchRes.items.find((i) => i.keyword === 'JavaScript')?.status).toBe('match');

    const graph = analyzeSkillEvidenceGraph(profile);
    expect(graph.unlistedProven).toEqual(expect.arrayContaining(['Docker', 'Redis']));
  });

  it('serializes compact LICD and enforces Worker patch guardrails', () => {
    const { profile } = parseCvLocally(PROGRAMMER_CV, { field: 'Programmer / Software Engineer', lang: 'id' });
    const licd = serializeToLICD(profile, { title: 'Backend Engineer', requirements: [{ keyword: 'PHP', type: 'must' }] }, { lang: 'id' });
    expect(licd).toContain('[LOCK]');
    expect(licd).toContain('@PRJ0');
    expect(licd.length).toBeLessThan(1200);

    const guarded = filterSafePatches(profile, {
      p: [
        { id: 'e0b0', t: 'Should be blocked because e0b0 is locked!' },
        { id: 'e0b1', t: 'Membangun fitur pembayaran dan integrasi API dengan Laravel.' },
      ],
      sg: [{ c: 'Backend', i: ['PHP', 'Laravel', 'KubernetesHallucinated'] }],
    });

    expect(guarded.p.some((x) => x.id === 'e0b0')).toBe(false);
    expect(guarded.p.some((x) => x.id === 'e0b1')).toBe(true);
    expect(guarded.sg[0].i).not.toContain('KubernetesHallucinated');
  });

  it('computes A4 page budget, ATS metrics, heuristics, and filename', () => {
    const { profile } = parseCvLocally(PROGRAMMER_CV, { lang: 'id' });
    const budget = estimatePageBudget(profile, 'normal');
    expect(budget.pages).toBe(1);

    expect(hasMetric('Meningkatkan efisiensi sebesar 15%')).toBe(true);
    expect(findNonStandardID('Melakukan analisa sistim').map((x) => x.wrong)).toEqual(expect.arrayContaining(['analisa', 'sistim']));
    const h = detectHeuristics('Rina Aulia\nrina@gmail.com\n081234567890\nDigital Marketing SEO');
    expect(h.field).toBe('Digital Marketing / Content');
    expect(buildCvFilename({ name: 'Rina Aulia', headline: 'Digital Marketing | SEO' })).toBe('Rina-Aulia_Digital-Marketing_CV.pdf');
    expect(countPlaceholders({ summary: 'Meningkatkan [X%] omzet' })).toBe(1);
  });

  it('preserves full structure of user real 2-page Full Stack CV (unheaded summary, 2 jobs, 8 projects, 6 skill categories)', () => {
    const REAL_USER_CV = `
IRSYAD FAUZAN RABBANI
Tangerang Selatan, Indonesia | irsyadfauzangg@gmail.com | +623164815949
https://www.linkedin.com/in/irsyad-fauzan-rabbani/
Full Stack Developer with 5+ years of experience designing, developing, and maintaining scalable web applications
for government agencies and private sector organizations. Proven expertise in backend development, micro
services, RESTful API architecture, system integration, and database optimization using Laravel, Express.js, Next.js,
and modern JavaScript ecosystems.

Education
------------------------------------------------------------------------------------------------------------------------------------------
Pamulang University (Tangerang Selatan, Indonesia)
Bachelor of Information Systems (Jan 2022 - Apr 2026)
GPA : 3.34 / 4.00
Pondok IT (Yogyakarta, Indonesia)
Software Development Program (Aug 2020 - Dec 2020)

Professional Experiences
------------------------------------------------------------------------------------------------------------------------------------------
Fullstack Developer - PT Pintar Inovasi Mandiri (Sep 2023 – Present)
• Developed and maintained RESTful APIs micro services for government-sector applications using Laravel and
Express.js.
• Designed scalable backend services supporting integration with 8+ external vendor systems and government
platforms.
• Optimized database queries and API performance, reducing average response times by 15% and improving
system reliability.
• Automated deployment workflows using Docker and Jenkins, reducing deployment time by 20%.

Full Stack Developer - Mumtaza Shop (Apr 2021 – Aug 2023)
• Built web-based booking and point-of-sales systems, reducing manual administrative processes by 30%.
• Integrated payment gateway and third-party services like xendit and midtrans, reducing transaction processing
time by 15%.

Projects Experience
--------------------------------------------------------------------   ----------------------------------
Jasamarga Integrated Digital Map (JID) V.1
• Developed toll-road monitoring applications using CodeIgniter to support real-time operational visibility.
• Integrated CCTV feeds, Dynamic Message Signs (DMS), and traffic event monitoring into a centralized platform,
improving operational visibility by 20%.

Jasamarga Integrated Digital Map (JID) V.2
• Developed RESTful APIs using Express.js to support real-time toll-road monitoring services.
• Designed scalable API architecture supporting multiple client platforms and reducing integration effort by 20%.

Technogate AI SDK
• Developed enterprise-ready technology management platforms using Next.js, TypeScript, Prisma, and tRPC.

Office Kapal Pintar
• Developed inventory management systems for maritime equipment suppliers using Laravel and JavaScript.

Point of Sales Mumtaza
• Centralized operational data, reducing report preparation time by 25%.

Web Booking Mumtaza
• Improved service accessibility through automated booking workflows, reducing manual booking processes by
30%.

Nusa Penida Tourist Management
• Developed tourism management systems and public-facing landing pages using Laravel.

Gold Management Application
• Improved inventory accuracy by 15% through centralized gold asset monitoring and transaction tracking.

Technical Skills
------------------------------------------------------------------------------------------------------------------------------------------
• Backend Development: Codeigniter, Laravel, Express.js, Node.js, PHP, Next.Js, JavaScript, REST API.
• Frontend Development: React.js, Vue.js, HTML, CSS, Tailwind CSS, Bootstrap.
• Database: MariaDB, MySQL, PostgreSQL, MongoDB.
• DevOps & Infrastructure: Docker, Jenkins, CI/CD, Linux, Git, Herd, Kubernetes.
• Software Engineering: System Design, Database Design, API Integration, Authentication & Oauth Authorization
• Tools: GitHub, Dbeaver, Filezilla, GitLab, Postman, Trello, JIRA, Microsoft Office.
• Languages:Bahasa Indonesia (Native), English (Professional Working Proficiency), Arab (Professional Working
Proficiency)
`;

    const { profile, confidence } = parseCvLocally(REAL_USER_CV, { lang: 'en', field: 'Programmer / Software Engineer' });
    expect(confidence).toBeGreaterThanOrEqual(0.9);
    expect(profile.name).toBe('IRSYAD FAUZAN RABBANI');
    expect(profile.contact.location).toBe('Tangerang Selatan, Indonesia');
    expect(profile.summary).toContain('Full Stack Developer with 5+ years');
    expect(profile.educations.length).toBe(2);
    expect(profile.experiences.length).toBe(2);
    expect(profile.experiences[0].bullets.length).toBe(4);
    expect(profile.projects.length).toBe(8);
    expect(profile.skillGroups.length).toBe(6);
    expect(profile.languages.length).toBe(3);

    const tailored = runFallbackTailor({ profile, job: null, prefs: { lang: 'en', field: 'Programmer / Software Engineer' } });
    expect(tailored.cv.projects.length).toBe(8);
    expect(tailored.cv.experiences.length).toBe(2);
    expect(tailored.cv.skillGroups.length).toBe(6);
    expect(tailored.cv.summary).toContain('Full Stack Developer with 5+ years');
  });

  it('does not turn unbulleted sentence lines into bold job titles or italic company subtitles', () => {
    const FINANCE_CV = `
SITI RAHMA
Jakarta | siti@mail.com | +628123456789

WORK EXPERIENCE
Accounting & Administration Intern - PT Candi Artha (4 Months)
Recorded daily financial transactions to support accurate accounting documentation.
Verified supporting documents against recorded transactions to ensure data accuracy and compliance.
• Processed financial data using Microsoft Excel to improve reporting and administrative efficiency.
Supported payroll document distribution and employee administrative services following company procedures.
`;
    const { profile } = parseCvLocally(FINANCE_CV, { lang: 'en', field: 'Finance / Akuntansi / Pajak' });
    expect(profile.experiences.length).toBe(1);
    expect(profile.experiences[0].title).toBe('Accounting & Administration Intern');
    expect(profile.experiences[0].company).toBe('PT Candi Artha');
    expect(profile.experiences[0].end).toBe('4 Months');
    expect(profile.experiences[0].bullets.length).toBe(4);
  });

  it('recognizes KEAHLIAN & TOOLS and wrapped skill lines without duplicating into experiences', () => {
    const REUPLOADED_CV = `
SITI RAHMA
Jakarta | siti@mail.com

PENGALAMAN KERJA
Accounting & Administration Intern - PT Candi Artha (4 Months)
• Mencatat transaksi keuangan harian menggunakan Microsoft Excel untuk memastikan dokumentasi
akuntansi yang akurat.
Supported payroll document distribution and employee administrative services following company
procedures.

KEAHLIAN & TOOLS
• Akuntansi & Keuangan: Accounting & Administration, Financial Transaction Recording, Financial Document
Administration, Payroll Administration Support, Zahir
• Software & Produktivitas: Canva, Microsoft Excel, Microsoft Word, Microsoft PowerPoint
`;
    const { profile } = parseCvLocally(REUPLOADED_CV, { lang: 'id', field: 'Finance / Akuntansi / Pajak' });
    expect(profile.experiences.length).toBe(1);
    expect(profile.experiences[0].bullets.length).toBe(2);
    expect(profile.skillGroups.length).toBe(2);
    expect(profile.skillGroups[0].items).toContain('Zahir');
  });

  it('detects non-CV documents (birthday letters/novels) vs valid CV narratives', () => {
    const nonCv = `AWAL PERKENALAN\nAku menulis ini sebagai hadiah ulang tahun untuknya. Hari itu hujan turun perlahan di jalanan kota, dan kami duduk di bangku taman sambil mengenang masa kecil.`;
    expect(detectIsCvContent(nonCv).isNotCv).toBe(true);

    const validNarrative = `Irsyad adalah Full Stack Developer dengan pengalaman 5 tahun menggunakan Laravel, Express.js, dan Docker. Lulusan S1 Sistem Informasi Universitas Pamulang.`;
    expect(detectIsCvContent(validNarrative).isNotCv).toBe(false);
  });
});
