export const WEAK_PHRASES_ID = [
  'bertanggung jawab atas',
  'bertanggung jawab terhadap',
  'bertanggung jawab untuk',
  'membantu',
  'ikut serta',
  'bertugas',
  'melakukan tugas',
  'mengerjakan',
  'membuat laporan',
];

export const WEAK_PHRASES_EN = [
  'responsible for',
  'duties included',
  'worked on',
  'helped with',
  'assisted with',
  'tasked with',
  'in charge of',
];

export const NON_STANDARD_ID = {
  analisa: 'analisis',
  praktek: 'praktik',
  mengkoordinir: 'mengoordinasikan',
  mengkoordinasikan: 'mengoordinasikan',
  aktifitas: 'aktivitas',
  kwalitas: 'kualitas',
  sistim: 'sistem',
  efektifitas: 'efektivitas',
  resiko: 'risiko',
  merubah: 'mengubah',
  diantara: 'di antara',
  tehnik: 'teknik',
  ijin: 'izin',
  managemen: 'manajemen',
  standart: 'standar',
  karir: 'karier',
};

export const ACTION_VERBS_ID = [
  'memimpin', 'mengoordinasikan', 'mengarahkan', 'membina', 'mendelegasikan',
  'mencapai', 'melampaui', 'meningkatkan', 'memenangkan', 'menghasilkan',
  'mengurangi', 'memangkas', 'mempercepat', 'menyederhanakan', 'mengotomatisasi',
  'merancang', 'membangun', 'mengembangkan', 'meluncurkan', 'menciptakan',
  'menganalisis', 'mengevaluasi', 'mengidentifikasi', 'meneliti', 'mengukur',
  'mempresentasikan', 'menegosiasikan', 'menyusun', 'melatih', 'memfasilitasi',
  'mengelola', 'merencanakan', 'mengawasi', 'mengorganisasi', 'menjadwalkan',
  'menjual', 'mengakuisisi', 'memperluas', 'mempertahankan', 'memperbaiki',
  'merevisi', 'mentransformasi', 'memodernisasi', 'menangani', 'menyelesaikan',
  'merekonsiliasi', 'menginput', 'memvalidasi', 'mengajar', 'mengoptimalkan',
];

export const ACTION_VERBS_EN = [
  'led', 'directed', 'supervised', 'mentored', 'spearheaded', 'orchestrated',
  'achieved', 'exceeded', 'increased', 'won', 'generated', 'delivered',
  'reduced', 'cut', 'accelerated', 'streamlined', 'automated', 'optimized',
  'designed', 'built', 'developed', 'launched', 'created', 'engineered',
  'analyzed', 'evaluated', 'identified', 'researched', 'assessed', 'forecasted',
  'presented', 'negotiated', 'authored', 'trained', 'facilitated',
  'managed', 'planned', 'oversaw', 'organized', 'coordinated', 'administered',
  'sold', 'acquired', 'expanded', 'retained', 'closed', 'converted',
  'improved', 'revamped', 'transformed', 'modernized', 'resolved', 'maintained',
  'integrated', 'centralized', 'collaborated', 'automated', 'architected', 'deployed',
  'manage', 'lead', 'build', 'develop', 'design', 'analyze', 'optimize',
];

export const CLICHES = [
  'pekerja keras', 'mampu bekerja dalam tim maupun individu', 'jujur dan disiplin',
  'cepat belajar', 'siap bekerja di bawah tekanan', 'hard worker', 'team player',
  'fast learner', 'detail-oriented', 'self-motivated', 'think outside the box',
];

export const TRANSFERABLE_MAP = {
  php: [{ to: 'javascript', days: 14 }, { to: 'python', days: 14 }],
  laravel: [{ to: 'express', days: 14 }, { to: 'django', days: 14 }, { to: 'codeigniter', days: 7 }],
  react: [{ to: 'vue', days: 10 }, { to: 'angular', days: 14 }, { to: 'next.js', days: 7 }],
  vue: [{ to: 'react', days: 10 }, { to: 'nuxt', days: 7 }],
  mysql: [{ to: 'postgresql', days: 5 }, { to: 'sql server', days: 5 }, { to: 'sql', days: 3 }],
  postgresql: [{ to: 'mysql', days: 5 }, { to: 'sql', days: 3 }],
  excel: [{ to: 'google sheets', days: 3 }, { to: 'power bi', days: 10 }],
  'power bi': [{ to: 'tableau', days: 7 }, { to: 'looker studio', days: 5 }],
  tableau: [{ to: 'power bi', days: 7 }, { to: 'looker studio', days: 5 }],
  figma: [{ to: 'adobe xd', days: 5 }, { to: 'sketch', days: 5 }],
  photoshop: [{ to: 'canva', days: 3 }, { to: 'illustrator', days: 10 }],
  accurate: [{ to: 'jurnal.id', days: 7 }, { to: 'zahir', days: 7 }, { to: 'myob', days: 7 }],
  'meta ads': [{ to: 'tiktok ads', days: 7 }, { to: 'google ads', days: 14 }],
  jira: [{ to: 'trello', days: 2 }, { to: 'asana', days: 3 }, { to: 'clickup', days: 3 }],
  autocad: [{ to: 'sketchup', days: 10 }, { to: 'revit', days: 14 }],
};

export const KNOWN_TOOLS = [
  'JavaScript', 'TypeScript', 'PHP', 'Laravel', 'CodeIgniter', 'React', 'Vue', 'Next.js',
  'Node.js', 'Express', 'Python', 'Django', 'Go', 'Java', 'Kotlin', 'Flutter', 'React Native',
  'HTML', 'CSS', 'Tailwind CSS', 'Bootstrap', 'MySQL', 'PostgreSQL', 'MongoDB', 'Redis',
  'Git', 'GitHub', 'GitLab', 'Docker', 'AWS', 'GCP', 'REST API', 'GraphQL',
  'SQL', 'Pandas', 'NumPy', 'Power BI', 'Tableau', 'Looker Studio', 'BigQuery', 'Microsoft Excel',
  'Google Sheets', 'Figma', 'Adobe XD', 'Adobe Photoshop', 'Adobe Illustrator', 'Canva',
  'Google Ads', 'Meta Ads', 'TikTok Ads', 'Google Analytics', 'SEO', 'SEM', 'Semrush',
  'Accurate', 'Jurnal.id', 'SAP', 'Zahir', 'MYOB', 'e-Faktur', 'Brevet A/B',
  'Jira', 'Trello', 'Asana', 'Notion', 'Salesforce', 'HubSpot', 'Zendesk',
  'AutoCAD', 'SolidWorks', 'SketchUp', 'MATLAB', 'Microsoft Office', 'Google Workspace',
];

export const FIELD_METRICS = {
  'Software Engineer / Web Developer': ['waktu load halaman', 'jumlah pengguna aktif', 'pengurangan bug (%)', 'jumlah proyek/fitur dirilis'],
  'Data Analyst / Data Scientist': ['waktu pembuatan laporan', 'jumlah baris data', 'akurasi model (%)', 'dampak konversi/omzet (%)'],
  'Digital Marketing': ['ROAS', 'kenaikan traffic organik (%)', 'penurunan CPA (%)', 'anggaran iklan dikelola (Rp)'],
  'Finance / Akuntansi': ['waktu closing bulanan (hari)', 'jumlah rekening direkonsiliasi', 'penghematan biaya (Rp)', 'selisih rekonsiliasi'],
  'Sales / Business Development': ['omzet penjualan (Rp)', '% pencapaian target', 'jumlah klien closing', 'retensi pelanggan (%)'],
  'Admin / Operasional': ['jumlah dokumen per hari', 'tingkat akurasi data (%)', 'waktu proses dokumen', 'SLA tercapai (%)'],
  'HR / Rekrutmen': ['jumlah posisi terisi', 'time-to-hire (hari)', 'jumlah karyawan dikelola', 'penurunan turnover (%)'],
  'Customer Service': ['jumlah tiket per hari', 'skor kepuasan CSAT', 'waktu respons pertama (menit)', 'resolution rate (%)'],
  'UI/UX Designer': ['task success rate (%)', 'kenaikan konversi (%)', 'jumlah partisipan usability test', 'penurunan drop-off (%)'],
};
