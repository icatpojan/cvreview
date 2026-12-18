export const PROFESSIONS = [
  {
    id: 'programmer',
    label: 'Programmer / Software Engineer',
    re: /\b(javascript|typescript|react|vue|next\.?js|laravel|php|node\.?js|backend|frontend|fullstack|software engineer|web developer|golang|java|kotlin|flutter|devops|docker|git)\b/i,
    defaultTemplate: 'tech',
    sectionOrder: ['summary', 'experiences', 'projects', 'skillGroups', 'educations', 'certifications', 'customSections', 'languages'],
    freshSectionOrder: ['summary', 'skillGroups', 'projects', 'experiences', 'educations', 'certifications', 'customSections', 'languages'],
    requiredLinks: ['github', 'portfolio'],
    requiresProjects: true,
    skillCategories: {
      'Bahasa Pemrograman': ['JavaScript', 'TypeScript', 'PHP', 'Python', 'Go', 'Java', 'Kotlin', 'Dart', 'SQL', 'HTML', 'CSS'],
      'Framework & Library': ['React', 'Next.js', 'Vue', 'Nuxt', 'Angular', 'Laravel', 'CodeIgniter', 'Node.js', 'Express', 'Django', 'Flutter', 'React Native', 'Tailwind CSS', 'Bootstrap'],
      'Database & Infrastruktur': ['PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Docker', 'Kubernetes', 'AWS', 'GCP', 'Git', 'GitHub', 'GitLab', 'Linux', 'CI/CD', 'REST API', 'GraphQL'],
    },
    metrics: ['latensi/waktu muat (ms/detik)', 'jumlah pengguna/request', 'uptime (%)', 'pengurangan bug (%)'],
  },
  {
    id: 'data',
    label: 'Data Analyst / Data Scientist',
    re: /\b(sql|power bi|tableau|pandas|numpy|data analyst|data scientist|data engineer|machine learning|looker|bigquery|etl)\b/i,
    defaultTemplate: 'tech',
    sectionOrder: ['summary', 'skillGroups', 'experiences', 'projects', 'educations', 'certifications', 'customSections', 'languages'],
    freshSectionOrder: ['summary', 'skillGroups', 'projects', 'educations', 'experiences', 'certifications', 'customSections', 'languages'],
    requiredLinks: ['github', 'portfolio'],
    requiresProjects: true,
    skillCategories: {
      'Query & Bahasa': ['SQL', 'Python', 'R', 'Pandas', 'NumPy'],
      'BI & Visualisasi': ['Power BI', 'Tableau', 'Looker Studio', 'Microsoft Excel', 'Google Sheets'],
      'Data & Metode': ['BigQuery', 'ETL', 'A/B Testing', 'Machine Learning', 'Statistical Analysis', 'Forecasting'],
    },
    metrics: ['waktu laporan dipangkas (%)', 'ukuran data (juta baris/GB)', 'akurasi model (%)', 'dampak konversi/omzet (%)'],
  },
  {
    id: 'designer',
    label: 'UI/UX & Graphic Designer',
    re: /\b(figma|ui\/ux|ux researcher|wireframe|prototype|usability|adobe xd|product designer|photoshop|illustrator|coreldraw|graphic design|desain grafis|branding|premiere|after effects)\b/i,
    defaultTemplate: 'modern',
    sectionOrder: ['summary', 'experiences', 'projects', 'skillGroups', 'educations', 'certifications', 'customSections', 'languages'],
    freshSectionOrder: ['summary', 'projects', 'experiences', 'skillGroups', 'educations', 'certifications', 'customSections', 'languages'],
    requiredLinks: ['portfolio', 'behance', 'dribbble'],
    requiresProjects: true,
    skillCategories: {
      'Design & Prototyping': ['Figma', 'Adobe XD', 'Protopie', 'Adobe Photoshop', 'Adobe Illustrator', 'Canva', 'After Effects', 'Premiere Pro'],
      'UX & Metode': ['Design System', 'Wireframing', 'Usability Testing', 'User Research', 'Information Architecture'],
    },
    metrics: ['task success rate (%)', 'kenaikan konversi (%)', 'jumlah partisipan usability test', 'penurunan drop-off (%)'],
  },
  {
    id: 'marketing',
    label: 'Digital Marketing / Content',
    re: /\b(seo|sem|google ads|meta ads|digital marketing|social media|content marketing|copywriter|roas|ctr|tiktok ads|ga4|semrush)\b/i,
    defaultTemplate: 'modern',
    sectionOrder: ['summary', 'experiences', 'projects', 'skillGroups', 'certifications', 'educations', 'customSections', 'languages'],
    freshSectionOrder: ['summary', 'educations', 'experiences', 'projects', 'skillGroups', 'certifications', 'customSections', 'languages'],
    requiredLinks: ['linkedin'],
    requiresProjects: false,
    skillCategories: {
      'Paid & Acquisition': ['Google Ads', 'Meta Ads', 'TikTok Ads', 'SEM', 'Email Marketing'],
      'Organic & Content': ['SEO', 'Content Marketing', 'Copywriting', 'Social Media Management'],
      'Analytics & Tools': ['Google Analytics', 'GA4', 'Looker Studio', 'Semrush', 'Ahrefs', 'HubSpot', 'Canva'],
    },
    metrics: ['ROAS (x)', 'kenaikan traffic organik (%)', 'penurunan CPA (%)', 'budget iklan (Rp)'],
  },
  {
    id: 'finance',
    label: 'Finance / Akuntansi / Pajak',
    re: /\b(akuntansi|accounting|finance|keuangan|pajak|brevet|rekonsiliasi|accurate|jurnal\.id|sap fi|audit|perpajakan|psak|ifrs|coretax)\b/i,
    defaultTemplate: 'classic',
    sectionOrder: ['summary', 'experiences', 'certifications', 'skillGroups', 'educations', 'projects', 'customSections', 'languages'],
    freshSectionOrder: ['summary', 'educations', 'certifications', 'experiences', 'skillGroups', 'customSections', 'languages'],
    requiredLinks: ['linkedin'],
    requiresProjects: false,
    skillCategories: {
      'Software & ERP': ['SAP', 'SAP FI', 'Accurate', 'Jurnal.id', 'Zahir', 'MYOB', 'Microsoft Excel', 'e-Faktur', 'Coretax'],
      'Standar & Kompetensi': ['Brevet A/B', 'PSAK', 'IFRS', 'Rekonsiliasi Bank', 'Financial Modeling', 'Audit'],
    },
    metrics: ['waktu closing bulanan (hari)', 'jumlah rekening direkonsiliasi', 'penghematan biaya (Rp)', 'selisih rekonsiliasi'],
  },
  {
    id: 'sales',
    label: 'Sales / Business Development',
    re: /\b(sales|account executive|business development|b2b|closing|omzet|pipeline|crm|salesforce)\b/i,
    defaultTemplate: 'modern',
    sectionOrder: ['summary', 'experiences', 'skillGroups', 'customSections', 'educations', 'certifications', 'projects', 'languages'],
    freshSectionOrder: ['summary', 'educations', 'experiences', 'customSections', 'skillGroups', 'certifications', 'languages'],
    requiredLinks: ['linkedin'],
    requiresProjects: false,
    skillCategories: {
      'CRM & Tools': ['Salesforce', 'HubSpot', 'Zoho CRM', 'Microsoft Excel'],
      'Keahlian Penjualan': ['B2B Sales', 'Account Management', 'Negotiation', 'Lead Generation', 'Pipeline Management'],
    },
    metrics: ['omzet penjualan (Rp)', '% pencapaian target', 'jumlah klien closing', 'retensi klien (%)'],
  },
  {
    id: 'engineering',
    label: 'Engineering / Teknik / K3',
    re: /\b(autocad|solidworks|sketchup|etabs|revit|teknik sipil|teknik mesin|teknik elektro|plc|manufaktur|quality control|k3|hse|iso 9001)\b/i,
    defaultTemplate: 'classic',
    sectionOrder: ['summary', 'experiences', 'projects', 'certifications', 'skillGroups', 'educations', 'customSections', 'languages'],
    freshSectionOrder: ['summary', 'educations', 'projects', 'experiences', 'certifications', 'skillGroups', 'customSections', 'languages'],
    requiredLinks: ['linkedin'],
    requiresProjects: false,
    skillCategories: {
      'Software Teknik': ['AutoCAD', 'SolidWorks', 'SketchUp', 'Revit', 'ETABS', 'MATLAB', 'PLC'],
      'Standar & Kepatuhan': ['K3 Umum', 'ISO 9001', 'HSE', 'Six Sigma', 'Quality Control'],
    },
    metrics: ['penurunan downtime (%)', 'defect/reject rate (%)', 'nilai proyek (Rp)', 'zero accident hours'],
  },
  {
    id: 'ops',
    label: 'Admin / Operasional / HR / CS',
    re: /\b(admin|administrasi|operasional|operations|hrd|human resources|rekrutmen|payroll|hris|talenta|customer service|csat|zendesk|logistik|supply chain|gudang|warehouse)\b/i,
    defaultTemplate: 'modern',
    sectionOrder: ['summary', 'experiences', 'skillGroups', 'educations', 'certifications', 'customSections', 'projects', 'languages'],
    freshSectionOrder: ['summary', 'educations', 'experiences', 'customSections', 'skillGroups', 'certifications', 'languages'],
    requiredLinks: ['linkedin'],
    requiresProjects: false,
    skillCategories: {
      'Software & Sistem': ['Microsoft Excel', 'Microsoft Office', 'Google Workspace', 'SAP', 'Talenta', 'Zendesk', 'Jira', 'Trello'],
      'Operasional & Layanan': ['Data Entry', 'Rekrutmen', 'Payroll', 'Manajemen Stok', 'Customer Support'],
    },
    metrics: ['jumlah dokumen/tiket per hari', 'tingkat akurasi (%)', 'waktu respons / time-to-hire', 'skor CSAT'],
  },
];

export const COMMON_FIELDS = PROFESSIONS.map((p) => p.label).concat(['Lainnya']);

export function getArchetype(fieldLabel = '') {
  const lower = String(fieldLabel || '').toLowerCase();
  return (
    PROFESSIONS.find((p) => p.label.toLowerCase() === lower || p.id === lower || p.re.test(lower)) ||
    PROFESSIONS[0]
  );
}

/**
 * Semantic aliases and child -> parent skill implications (0-token matching).
 */
export const SKILL_ALIASES = {
  js: 'javascript',
  ecmascript: 'javascript',
  es6: 'javascript',
  ts: 'typescript',
  postgres: 'postgresql',
  'restful api': 'rest api',
  ga4: 'google analytics',
  'google analytics 4': 'google analytics',
  excel: 'microsoft excel',
  'ms excel': 'microsoft excel',
  'node': 'node.js',
  nodejs: 'node.js',
  reactjs: 'react',
  nextjs: 'next.js',
  vuejs: 'vue',
};

export const SKILL_IMPLICATIONS = {
  'next.js': ['react', 'javascript'],
  react: ['javascript'],
  vue: ['javascript'],
  nuxt: ['vue', 'javascript'],
  typescript: ['javascript'],
  laravel: ['php', 'mvc'],
  codeigniter: ['php'],
  django: ['python'],
  pandas: ['python'],
  numpy: ['python'],
  pytorch: ['python', 'machine learning'],
  postgresql: ['sql'],
  mysql: ['sql'],
  bigquery: ['sql'],
  'github actions': ['ci/cd', 'git'],
  'gitlab ci': ['ci/cd', 'git'],
  github: ['git'],
  gitlab: ['git'],
  'tailwind css': ['css'],
  bootstrap: ['css'],
};

export function normalizeSkillName(raw) {
  const clean = String(raw || '').trim().toLowerCase();
  return SKILL_ALIASES[clean] || clean;
}

export function expandCandidateSkills(skillList = []) {
  const expanded = new Set();
  for (const raw of skillList) {
    const norm = normalizeSkillName(raw);
    if (!norm) continue;
    expanded.add(norm);
    const implied = SKILL_IMPLICATIONS[norm];
    if (implied) {
      implied.forEach((imp) => expanded.add(imp));
    }
  }
  return expanded;
}

export function groupSkillsByProfession(skills = [], fieldLabel = '') {
  const arch = getArchetype(fieldLabel);
  const categories = arch.skillCategories || {};
  const buckets = new Map();
  const other = [];

  for (const cat of Object.keys(categories)) {
    buckets.set(cat, []);
  }

  const seen = new Set();
  for (const raw of skills) {
    const name = (typeof raw === 'string' ? raw : raw?.name || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    let placed = false;
    for (const [cat, list] of Object.entries(categories)) {
      if (list.some((item) => item.toLowerCase() === key || normalizeSkillName(item) === normalizeSkillName(name))) {
        buckets.get(cat).push(name);
        placed = true;
        break;
      }
    }
    if (!placed) other.push(name);
  }

  const groups = [];
  for (const [category, items] of buckets.entries()) {
    if (items.length > 0) groups.push({ id: `sg_${groups.length}`, category, items });
  }
  if (other.length > 0) {
    groups.push({ id: `sg_${groups.length}`, category: groups.length ? 'Keahlian Lainnya' : 'Keahlian & Tools', items: other });
  }
  return groups;
}

export function auditProfessionCompleteness(profile, fieldLabel = '') {
  const arch = getArchetype(fieldLabel);
  const warnings = [];
  const links = profile?.contact?.links || [];
  const linkKinds = new Set(links.map((l) => l.kind));

  if (arch.requiresProjects && (!profile?.projects || profile.projects.length === 0)) {
    warnings.push({
      severity: 'high',
      category: 'completeness',
      message: `Untuk bidang ${arch.label}, section Proyek / Portofolio sangat penting. Tambahkan 1–3 proyek terbaikmu.`,
    });
  }

  if (arch.id === 'designer' && !linkKinds.has('portfolio') && !linkKinds.has('behance') && !linkKinds.has('dribbble')) {
    warnings.push({
      severity: 'critical',
      category: 'completeness',
      message: 'CV Desainer hampir selalu membutuhkan link portofolio (Behance, Dribbble, atau web).',
    });
  }

  if (arch.id === 'programmer' && !linkKinds.has('github') && !linkKinds.has('portfolio')) {
    warnings.push({
      severity: 'medium',
      category: 'completeness',
      message: 'Tambahkan link GitHub atau situs portofolio di header agar rekruter teknis bisa melihat kodemu.',
    });
  }

  return warnings;
}
