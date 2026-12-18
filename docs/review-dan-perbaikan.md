# Blueprint Fundamental CVHelper v2 — Analisis Presisi, Ultra-Hemat Token, & Studio UI/UX

> Dokumen arsitektur fundamental & audit mendalam untuk menyempurnakan **CVHelper** dari prototipe v1 menjadi produk kelas produksi (**v2**).
> Tiga pilar utama yang diperdalam hingga ke level algoritma, protokol data, dan interaksi mikro:
> 1. **Fundamental Analisis & Kualitas CV** — *Zero Data Loss*, *Do No Harm*, matriks profesi lengkap, taksonomi skill semantik, serta fisika kepadatan halaman A4.
> 2. **Fundamental Penghematan Token Gemini** — arsitektur *Local-First (80% JS / 20% AI)*, protokol kawat ringkas (*LICD*), *Patch-Only Output*, `thinkingBudget: 0`, dan routing model yang memangkas **85–90% pemakaian token** tanpa menurunkan kualitas.
> 3. **Fundamental UI/UX & Motion Craft** — pemangkasan 6 layar kaku menjadi **2 tahap mulus**, kanvas kertas A4 sejati, kontrol transparansi perubahan (*1-klik revert*), animasi mikro 60fps yang hidup tanpa emoji/gimmick, dan pengalaman mobile kelas satu.

---

## Daftar Isi

1. [Diagnosis Jujur v1 & Akar Masalah di Kode](#1-diagnosis-jujur-v1--akar-masalah-di-kode)
2. [Fundamental 1 — Mesin Analisis CV 5 Lapis (Menuju CV Sempurna)](#2-fundamental-1--mesin-analisis-cv-5-lapis-menuju-cv-sempurna)
3. [Fundamental 2 — Standar Struktur, Section, & Tools per Profesi](#3-fundamental-2--standar-struktur-section--tools-per-profesi)
4. [Fundamental 3 — Standar Bahasa Tajam & Algoritma "Do No Harm"](#4-fundamental-3--standar-bahasa-tajam--algoritma-do-no-harm)
5. [Fundamental 4 — Arsitektur Ultra-Hemat Token Gemini (Protokol LICD & Patch)](#5-fundamental-4--arsitektur-ultra-hemat-token-gemini-protokol-licd--patch)
6. [Fundamental 5 — Arsitektur UI/UX, Motion Design, & Responsivitas](#6-fundamental-5--arsitektur-uiux-motion-design--responsivitas)
7. [Kontrak Data & Skema v2 Lengkap](#7-kontrak-data--skema-v2-lengkap)
8. [Roadmap Eksekusi Perbaikan per Modul & Definisi Selesai](#8-roadmap-eksekusi-perbaikan-per-modul--definisi-selesai)

---

## 1. Diagnosis Jujur v1 & Akar Masalah di Kode

Audit langsung terhadap kode v1 memperlihatkan mengapa hasil pada CV nyata (khususnya CV yang sudah punya struktur bagus seperti CV Programmer) justru mengalami penurunan kualitas, kehilangan section, boros token, dan terasa kaku saat dipakai.

### 1.1 Peta Kelemahan Kritis di Kode Saat Ini

| Area | File & Baris Penyebab | Apa yang Terjadi Sekarang | Dampak ke Pengguna |
|---|---|---|---|
| **Kehilangan Section (Projects / Portofolio / Organisasi)** | `web/src/scoring/fallback-engine.js` L107–151<br>`worker/src/prompts.js` L52–57<br>`web/src/render/docx.js` L1–189 | 1) Parser lokal hanya mengambil 6 baris pertama (`slice(0,6)`), menamai perusahaan jadi `"Perusahaan Sebelumnya"`, dan memaksa `projects: []` & `certifications: []`.<br>2) `TAILOR_PROMPT` tidak menyertakan definisi skema `projects` dan link GitHub/Portfolio.<br>3) Renderer DOCX sama sekali tidak punya kode untuk merender `cv.projects`. | Saat Programmer upload CV, daftar Project/Portofolio, link GitHub/Demo, dan pengelompokan tech stack hilang atau melebur berantakan. |
| **Merusak CV yang Sudah Bagus (*Regression*)** | `worker/src/prompts.js` L42–57<br>`web/src/screens/processing.js` L206 | Semua bullet dipaksa ditulis ulang tanpa mengecek apakah kalimat aslinya sudah kuat. Di `processing.js`, skor dipaksa `Math.max(before, after)` sehingga menyembunyikan penurunan kualitas. | Kalimat yang tadinya ringkas, teknis, dan tajam berubah jadi kalimat panjang memutar penuh basa-basi. |
| **Penyisipan Angka Merusak Tata Bahasa** | `web/src/screens/result.js` L75–79 | Saat user klik chip angka (mis. `"10–25%"`), kode hanya menempel string di ujung kalimat: `cleaned + " (10–25%)."`. | Muncul kalimat aneh: *"Mengelola laporan keuangan bulanan (10–25%)."* |
| **Pemborosan Token Ekstrem** | `worker/src/gemini.js` L11–18<br>`worker/src/index.js` L56–160<br>`web/src/screens/processing.js` L96–151 | 1) 3–4 panggilan LLM terpisah per sesi (`extract` → `job` → `tailor` → `prep`).<br>2) `thinkingBudget` Gemini 2.5 belum diset `0` (menyedot ribuan *hidden output tokens*).<br>3) Output `/api/tailor` menduplikasi seluruh CV + `original` + `rewritten` + `changes` (3× lipat teks yang sama). | Biaya token per sesi membengkak **5–8× lipat** dari yang seharusnya dan waktu tunggu jadi lambat. |
| **Streaming Semu & Endpoint 404** | `worker/src/index.js` L110–139<br>`web/src/core/api.js` L31 | `/api/tailor` memakai `ReadableStream` tapi di dalamnya menunggu `generateContent` penuh (bukan `streamGenerateContent`). `apiRefineBullet` memanggil `/api/refine` yang belum ada di Worker. | Layar proses diam lama tanpa progres nyata; fitur refine per poin gagal jika dipanggil. |
| **UI/UX Datar, Kaku, & Terlalu Panjang** | `web/src/screens/*.js` (6 layar)<br>`web/src/styles/components.css` | 6 halaman wizard untuk input sederhana; kertas CV di HP tidak menjaga rasio A4; tanpa animasi skor, tanpa highlight perubahan, tanpa tombol *revert* per poin. | Terasa seperti mengisi formulir jadul, membosankan, dan kurang meyakinkan. |

---

## 2. Fundamental 1 — Mesin Analisis CV 5 Lapis (Menuju CV Sempurna)

CV yang sempurna tidak bisa dinilai hanya dari *"ada kata kerja dan ada angka"*. Mesin analisis v2 dibangun di atas **5 lapisan diagnostik** yang sebagian besar berjalan deterministik (0 token, < 30ms di browser) sehingga konsisten 100%.

```mermaid
flowchart TD
    IN["Input CV + Target Profesi + Lowongan Opsional"] --> L1["Lapis 1: Integritas & Kelengkapan Profesi\nZero Data Loss, Section Wajib, Link Bukti"]
    L1 --> L2["Lapis 2: Anatomi Kalimat & Dampak (L0-L4)\nAngka Skala vs Angka Hasil, Variasi Kata Kerja, Rasio Basa-basi"]
    L2 --> L3["Lapis 3: Koherensi Skill-ke-Bukti\nOrphan Skills vs Proven Skills di Pengalaman/Proyek"]
    L3 --> L4["Lapis 4: Pencocokan Semantik Lowongan\nGraf Sinonim & Implikasi Teknologi, Bobot Must vs Nice"]
    L4 --> L5["Lapis 5: Fisika Kepadatan Halaman A4\nAnggaran Baris 1 Halaman, Recency Decay, Anti-Orphan"]
```

### 2.1 Lapis 1 — Integritas Entitas & Kelengkapan Profesi
Sebelum memberi saran penulisan, mesin memverifikasi:
- **Inventaris Entitas (Entity Checksum):** Menghitung jumlah pengalaman, proyek, pendidikan, sertifikasi, organisasi, URL portofolio/GitHub, dan angka metrik pada CV asli. Hasil akhir **dilarang memiliki jumlah entitas lebih sedikit** dari CV asli kecuali user sendiri yang menyembunyikannya.
- **Audit Kelengkapan berdasarkan Profesi:** Mengecek elemen wajib profesi. Contoh:
  - *Programmer tanpa link GitHub/Portfolio atau tanpa section Projects* → penalti skor kelengkapan + kartu aksi prioritas tinggi.
  - *UI/UX Designer tanpa link Portfolio (Behance/Dribbble/Web)* → peringatan kritis.
  - *Fresh Graduate tanpa IPK / Organisasi / Proyek Tugas Akhir* → saran otomatis untuk menonjolkan aset akademik/proyek.

### 2.2 Lapis 2 — Anatomi Poin & Pembedaan "Angka Skala" vs "Angka Hasil"
Kesalahan umum parser sederhana adalah menganggap semua angka sama. Mesin v2 membedakan dua jenis metrik:

| Jenis Angka | Pola & Contoh | Nilai di Mata HRD | Skor Poin |
|---|---|---|---|
| **Tanpa Angka** | *"Mengembangkan API backend aplikasi kasir"* | Lemah — tidak terlihat skala maupun dampaknya. | Maks **L1 / L2** |
| **Angka Skala / Volume** *(Scope Metric)* | *"Mengembangkan **14 endpoint** API untuk **3 cabang** toko"* | Bagus — memberi gambaran beban & ukuran tanggung jawab. | **L3** |
| **Angka Hasil / Perubahan** *(Outcome / Delta Metric)* | *"...memangkas waktu transaksi **45%** (dari **3 menit** ke **40 detik**) dan melayani **12.000+ transaksi/bulan** dengan uptime **99,9%**"* | **Sangat Kuat** — membuktikan dampak langsung ke bisnis/teknis. | **L4 (Locked)** |

Selain angka, Lapis 2 memeriksa:
- **Repetisi Kata Kerja:** Jika kata *"Mengelola"* atau *"Membuat"* dipakai > 2 kali di seluruh CV, mesin otomatis menyarankan variasi kata kerja yang presisi sesuai konteks (*Merancang, Mengotomatisasi, Memangkas, Mengintegrasikan, Menegosiasikan*).
- **Kepadatan Informasi (Signal-to-Word Ratio):** Poin sepanjang 32 kata yang hanya memuat 1 fakta diberi penalti *bertele-tele (wordy)*. Target emas: **12–20 kata per bullet** dengan minimal 1 *tool/metode* + 1 *skala/hasil*.
- **Konsistensi Waktu & Kronologi:** Mendeteksi format tanggal campuran (*"2023 - sekarang"* vs *"Januari 2022 – Des 2022"*), urutan pengalaman yang terbalik (bukan terbaru di atas), atau celah kerja (*career gap*) > 6 bulan.

### 2.3 Lapis 3 — Koherensi Skill dengan Bukti Nyata (*Skill-to-Evidence Graph*)
HRD teknis dan Hiring Manager tidak percaya daftar *Skills* yang hanya berderet panjang tanpa bukti pemakaian. Mesin v2 membangun graf silang antara `skillGroups` dan isi `experiences` + `projects`:

| Status Skill | Definisi | Tindakan Mesin |
|---|---|---|
| **Proven Skill (Kuat)** | Tertulis di *Skills* **dan** disebut dalam konteks nyata di minimal 1 bullet Pengalaman/Proyek. | Beri tanda hijau; prioritaskan di urutan depan *Skills*. |
| **Unlisted Proven Skill (Terlewat)** | Disebut di dalam bullet Pengalaman/Proyek (mis. *"deploy dengan Docker"*), tapi **lupa ditulis** di section *Skills*. | Otomatis sarankan masuk ke kategori *Skills* yang tepat (1 klik, 0 token AI) agar tidak lolos dari filter keyword ATS! |
| **Orphan Skill (Tanpa Bukti)** | Tertulis di *Skills* (mis. `Python`, `Kubernetes`), tapi tidak muncul sama sekali di Pengalaman, Proyek, maupun Sertifikasi. | Tandai kuning lembut: *"Skill ini belum punya bukti di Pengalaman/Proyek — tambahkan konteks pemakaiannya jika memang dikuasai."* |

### 2.4 Lapis 4 — Pencocokan Semantik Lowongan (0-Token Skill Taxonomy & Implication Graph)
Pencocokan string mentah (`text.includes(keyword)`) gagal membaca hubungan teknologi nyata. Mesin v2 menyertakan **Kamus Sinonim & Implikasi Skill** di JavaScript (0 token):

- **Alias / Ekuivalensi:**
  - `JS` = `JavaScript` = `ECMAScript` = `ES6+`
  - `Postgres` = `PostgreSQL`
  - `RESTful API` = `REST API` = `HTTP API`
  - `GA4` = `Google Analytics 4` = `Google Analytics`
  - `PSAK` ↔ `Standar Akuntansi Keuangan`
- **Implikasi Satu Arah (Child → Parent):**
  - Kandidat punya `Next.js` → otomatis memenuhi `React` (100%) dan `JavaScript` (100%).
  - Kandidat punya `Laravel` → otomatis memenuhi `PHP` (100%) dan `MVC` (100%).
  - Kandidat punya `GitHub Actions` atau `GitLab CI` → otomatis memenuhi `CI/CD` (100%) dan `Git` (100%).
  - Kandidat punya `PostgreSQL` / `MySQL` → otomatis memenuhi `SQL` & `Relational Database` (100%).
  - Kandidat punya `Pandas` / `PyTorch` → otomatis memenuhi `Python` (100%).
- **Kedekatan Serumpun (*Transferable Score 0.6*):**
  - Lowongan minta `Vue.js`, kandidat punya `React` + `TypeScript` → status `Transferable (cepat dikejar ±7 hari)`, bukan dianggap 0% seperti kandidat yang belum pernah menyentuh frontend sama sekali.

### 2.5 Lapis 5 — Fisika Kepadatan Halaman A4 (*Page Budget Engine*)
CV yang sangat bagus isinya tetap terlihat amatir jika **tumpah 4 baris ke halaman ke-2** atau **kosong melompong hanya setengah halaman**.

Mesin menghitung **Estimasi Tinggi Baris A4** secara real-time:
- Kapasitas ideal 1 halaman A4 (margin 18–20mm, font 10–10.5pt, line-height 1.32): **± 46 – 52 baris efektif**.
- Kapasitas ideal 2 halaman A4 (untuk Mid-Senior > 5 tahun): **± 85 – 100 baris efektif** (halaman ke-2 minimal terisi 65%).
- **Aturan *Recency Decay* (Alokasi Poin Berdasarkan Kebaruan):**
  - Pengalaman terbaru / saat ini: **4–5 bullet**.
  - Pengalaman ke-2: **3–4 bullet**.
  - Pengalaman lama (> 4–5 tahun lalu): **2 bullet** (hanya pencapaian puncak).
- Jika total baris berada di zona tanggung (**53–60 baris**, alias tumpah sedikit ke halaman 2), UI otomatis menyalakan saran **"Padatkan ke 1 Halaman"** yang merapatkan margin/spasi secara proporsional dalam batas aman ATS (`margin 15mm`, `font 9.8pt`, `spacing compact`) tanpa memotong proyek penting.

---

## 3. Fundamental 2 — Standar Struktur, Section, & Tools per Profesi

Setiap profesi punya "sinyal kepercayaan" (*trust signals*) yang berbeda di mata HRD dan User teknis. Aplikasi menggunakan **Archetype Profesi** berikut sebagai aturan baku:

### 3.1 Spesifikasi Mendalam per Archetype Profesi

#### A. Software Engineer / Web / Mobile / Backend / DevOps
- **Header Wajib:** Nama, Role Spesifik (*Backend Engineer*, bukan sekadar *IT*), Kota, Telepon, Email, **GitHub**, **Portfolio/Live Web** (jika ada), **LinkedIn**.
- **Format Skills (Wajib Terkelompok, DILARANG digabung satu paragraf):**
  - `Bahasa Pemrograman:` TypeScript, JavaScript, PHP, SQL, Go
  - `Framework & Library:` React, Next.js, Laravel, Node.js, Tailwind CSS
  - `Database & Infrastruktur:` PostgreSQL, MySQL, Redis, Docker, Git, Linux, CI/CD
- **Section Projects / Portofolio (WAJIB ADA & DIPERTAHANKAN):**
  - Untuk Fresh Grad & Junior (< 3 tahun): jika proyek pribadi/freelance lebih kuat dari pengalaman kerja, urutan: `Summary → Technical Skills → Work/Internship Experience → Projects → Education` (atau `Projects` naik di atas `Experience` bila belum pernah kerja formal).
  - Format tiap Project: **Nama Proyek** | *Tech Stack Utama* | **Link Repo / Live Demo** + **1–2 bullet** yang fokus pada *masalah teknis yang diselesaikan, arsitektur, dan skala/performa* (bukan *"membuat tampilan login dan register"*).

#### B. Data Analyst / Data Engineer / Data Scientist / AI
- **Header Wajib:** GitHub / Kaggle / Tableau Public / Portfolio + LinkedIn.
- **Format Skills Terkelompok:** `Query & Bahasa` (SQL, Python, R) · `BI & Visualisasi` (Power BI, Tableau, Looker Studio, Excel lanjut) · `Data Engineering & Metode` (ETL/dbt, BigQuery, A/B Testing, Forecasting, Machine Learning).
- **Section Wajib:** `Projects / Studi Kasus Data` wajib dipertahankan (sebut ukuran dataset, metode, akurasi/metrik validasi, dan keputusan bisnis yang terbantu).

#### C. UI/UX Designer / Product Designer / Graphic & Motion Designer
- **Header Wajib:** **Link Portofolio (Behance / Dribbble / Web / Notion)** adalah syarat hidup-mati. Jika kosong, aplikasi menampilkannya sebagai peringatan nomor 1.
- **Format Skills Terkelompok:** `Design & Prototyping` (Figma, Design System, Auto-Layout, Protopie, Adobe CC) · `Research & UX` (Usability Testing, User Flow, Wireframing, Information Architecture).
- **Section Wajib:** `Selected Projects / Case Studies` (jelaskan masalah user → riset/iterasi → dampak ke conversion rate, task completion time, atau adopsi fitur).

#### D. Finance / Accounting / Tax / Audit
- **Urutan Prioritas:** `Summary → Work Experience → Certifications & Licenses → Accounting Software & Technical Skills → Education`.
- **Sertifikasi Sangat Krusial:** Brevet Pajak A & B, CPA, CA, CFA, CMA wajib punya section tersendiri yang menonjol.
- **Tools Wajib Jelas:** SAP (FI/CO), Accurate, Jurnal.id, Oracle NetSuite, Zahir, Microsoft Excel (`PivotTable, Power Query, VBA/Macro, Financial Modeling`), e-Faktur / Coretax, kepatuhan PSAK/IFRS.

#### E. Digital Marketing / Performance Ads / SEO / Social Media
- **Format Skills Terkelompok:** `Paid & Acquisition` (Meta Ads, Google Ads, TikTok Ads, SEM) · `Organic & Content` (On-Page/Technical SEO, Copywriting, CRM/Email) · `Analytics & Attribution` (GA4, Google Tag Manager, Looker Studio, Semrush/Ahrefs).
- **Sinyal Dampak Wajib:** Skala budget iklan yang dikelola, ROAS, penurunan CPA/CAC, pertumbuhan traffic organik, CTR, engagement rate, atau leads berkualitas (MQL/SQL).

#### F. Sales / Business Development / Account Management
- **Sinyal Utama:** Pencapaian kuota (`125% dari target tahunan`), nilai omzet/pipeline (`Rp3,2 miliar`), jumlah akun B2B/enterprise yang diakuisisi, siklus closing, tingkat retensi/repeat order, penguasaan CRM (Salesforce, HubSpot, Pipedrive), serta `Awards / Pencapaian` (*Top Sales Q1–Q3*).

#### G. Engineering (Sipil, Mesin, Elektro, Industri, Manufaktur, HSE/K3)
- **Sertifikasi & Lisensi:** Ahli K3 Umum (Kemnaker/BNSP), Green Belt Six Sigma, SKA/SKK Konstruksi, ISO 9001/14001/45001.
- **Tools & Proyek:** AutoCAD, SolidWorks, Revit, ETABS, PLC, SCADA, SAP PM/MM; daftar **Proyek Konstruksi / Engineering** (nilai proyek, kapasitas pabrik/gedung, penurunan *downtime* / *defect rate* / *zero accident hours*) wajib dipertahankan utuh.

#### H. Admin / Operations / Customer Service / HR
- **Tools:** HRIS (Mekari Talenta, Workday, SAP SuccessFactors), Helpdesk (Zendesk, Freshdesk), ERP, Excel/Google Sheets, sistem arsip/SOP.
- **Metrik Kunci:** Volume transaksi/dokumen/tiket per hari, tingkat akurasi (`99,8%`), percepatan SLA / *time-to-hire*, penghematan biaya vendor, atau skor CSAT.

#### I. Fresh Graduate / Mahasiswa (Lintas Jurusan)
- **Urutan Section:** `Summary → Education (IPK ≥ 3,00, Skripsi/Capstone, Beasiswa/Cum Laude) → Internship / PKL / Kerja Paruh Waktu → Projects / Portofolio → Pengalaman Organisasi & Kepanitiaan → Skills & Sertifikasi`.
- **Aturan Organisasi:** Jangan dihapus! Perlakukan organisasi seperti pengalaman kerja nyata: sebut jumlah anggota yang dikoordinasikan, dana/sponsor yang dikelola, atau jumlah peserta acara.

---

## 4. Fundamental 3 — Standar Bahasa Tajam & Algoritma "Do No Harm"

### 4.1 Empat Hukum Besi Penulisan Ulang CV
1. **Hukum 1 — *Zero Section & Entity Drop*:** Dilarang menghapus section, pengalaman, proyek, pendidikan, sertifikasi, organisasi, link, atau angka apa pun dari CV asli.
2. **Hukum 2 — *Lock What Works*:** Poin yang sudah berstatus **L4** (aktif, ringkas ≤ 24 kata, menyebut konteks/tools, dan memuat angka hasil/skala) **dikunci otomatis (`locked: true`)**. Engine tidak boleh mengutak-atik kalimat yang sudah bagus.
3. **Hukum 3 — *Quality Gate Before Apply*:** Setiap kalimat hasil tulis ulang AI dinilai ulang oleh fungsi skor deterministik di kode. Jika kalimat baru:
   - kehilangan angka atau nama tool yang tadinya ada di kalimat asli, ATAU
   - lebih panjang > 24 kata, ATAU
   - mengandung frasa basa-basi terlarang,
   maka patch tersebut **ditolak otomatis** dan sistem mempertahankan kalimat asli (atau versi perapian ejaan ringan).
4. **Hukum 4 — *Brevity is Power*:** Bukan meringkas secara asal sampai konteksnya hilang, melainkan **membuang lemak kata** agar daging informasinya (aksi + tools + dampak) langsung terlihat.

### 4.2 Anatomi Kalimat Sempurna (Bahasa Indonesia & Bahasa Inggris)

**Rumus 1 Baris Padat (14–20 kata):**
> `[Kata Kerja Aksi Spesifik]` + `[Objek Kerja + Skala]` + `[dengan/melalui Tools/Metode]` + `[→ Hasil Terukur]`

- **Contoh Programmer (ID):**
  - ❌ *Lemah:* "Membuat API backend dan memperbaiki query database yang lambat di aplikasi e-commerce."
  - ❌ *Jelimet:* "Berperan aktif dalam merancang arsitektur REST API serta melakukan optimalisasi kueri basis data guna meningkatkan kecepatan sistem secara signifikan."
  - ✅ *Sempurna:* "Merancang 18 endpoint REST API dengan Go dan mengoptimalkan indexing PostgreSQL, memangkas latensi checkout dari 1,8 detik menjadi 240ms." *(19 kata)*
- **Contoh Programmer — Project Portofolio (EN):**
  - ✅ *Sempurna:* "Built an open-source multi-tenant POS web app with Next.js and Supabase, adopted by 15+ local retail stores processing 4,000+ monthly orders." *(21 kata)*
- **Contoh Finance (ID):**
  - ✅ *Sempurna:* "Mengotomatisasi rekonsiliasi 14 rekening bank menggunakan Excel Power Query dan Accurate, mempercepat tutup buku bulanan dari 9 menjadi 5 hari kerja." *(21 kata)*

### 4.3 Daftar Hitam Frasa Basa-Basi (Diblokir di Prompt & Guardrail Kode)
- **Bahasa Indonesia:** *"dalam rangka"*, *"guna mendukung"*, *"guna meningkatkan"*, *"berperan aktif dalam"*, *"turut serta dalam"*, *"bertanggung jawab penuh"*, *"secara efektif dan efisien"*, *"secara optimal dan maksimal"*, *"pekerja keras yang berdedikasi"*, *"siap memberikan kontribusi terbaik"*.
- **Bahasa Inggris:** *"responsible for managing"*, *"played a key role in helping"*, *"in order to effectively"*, *"utilized various tools to"*, *"results-driven team player"*, *"duties included"*, *"successfully helped"*.

---

## 5. Fundamental 4 — Arsitektur Ultra-Hemat Token Gemini (Protokol LICD & Patch)

Untuk menekan biaya token serendah mungkin **tanpa mengorbankan kualitas hasil sedikit pun**, kita mengganti pendekatan "kirim seluruh JSON bolak-balik ke LLM" menjadi arsitektur **Local-First + Line-Indexed Compact Document (LICD) + Patch-Only Output**.

### 5.1 Pembagian Kerja: 0-Token JS vs Surgical Gemini Call

```mermaid
flowchart LR
    subgraph Local["100% di Browser (0 Token Gemini)"]
        P1["pdf.js / mammoth:\nEkstrak teks + posisi baris"]
        P2["Local Section Parser:\nPisah Header, Exp, Projects,\nEdu, Skills, Certs, Org, Links"]
        P3["Pre-Scorer & Locker:\nKlasifikasi L0-L4, kunci bullet L4,\ncocokkan sinonim/implikasi skill"]
        P4["Patch Applier & Diff:\nTerapkan patch AI, hitung diff,\nhitung skor ATS & Match, render PDF/DOCX"]
    end

    subgraph AI["Cloudflare Worker -> Gemini (Hanya Bagian yang Perlu)"]
        M1["OCR / Unstructured Fallback\ngemini-2.5-flash-lite\nthinkingBudget: 0\n(HANYA jika PDF scan / teks bebas)"]
        M2["Single-Pass Surgical Tailor\ngemini-2.5-flash / flash-lite\nthinkingBudget: 0\nInput: LICD ringkas\nOutput: HANYA patch ID yang lemah"]
    end

    P1 --> P2
    P2 -- "Confidence >= 0.85 (mayoritas CV digital)" --> P3
    P2 -- "Scan / foto / tulis bebas" --> M1 --> P3
    P3 -- "Kirim LICD padat" --> M2 --> P4
```

### 5.2 Mengapa Ekstraksi Lokal Menghemat 40% Token di Awal?
85%+ pengguna mengupload PDF/DOCX digital (hasil ekspor Word, Google Docs, Overleaf, LinkedIn, atau ATS). Dengan **Local Multi-Section Parser** yang mengenali pola heading (`EXPERIENCE / PENGALAMAN`, `PROJECTS / PROYEK / PORTOFOLIO`, `SKILLS / KEAHLIAN / TECH STACK`, `EDUCATION / PENDIDIKAN`, `CERTIFICATIONS / SERTIFIKASI`, `ORGANIZATIONS / ORGANISASI`), pola rentang tanggal (`Jan 2023 – Present`, `2021 - 2024`), serta regex URL (`github.com`, `linkedin.com`, `behance.net`, email, telepon):
- Aplikasi **tidak perlu memanggil `/api/extract` sama sekali** untuk CV digital bersih (**0 token ekstraksi**!).
- `/api/extract` (`gemini-2.5-flash-lite`) hanya dipanggil jika:
  1. File berupa gambar / PDF hasil scan (`extractable === false`),
  2. Layout multi-kolom ekstrem membuat *confidence score* parser lokal `< 0.85`, atau
  3. Pengguna memilih mode *"Tulis Bebas"* berupa paragraf cerita tak berstruktur.

### 5.3 Protokol Input Hemat Token: LICD (*Line-Indexed Compact Document*)
Mengirim JSON penuh ke LLM membuang 35–45% token hanya untuk tanda kutip, kurung kurawal, nama field berulang, dan metadata UI. Sebagai gantinya, Worker menyusun input ke Gemini dalam format **LICD** yang super ringkas dan mudah dibaca LLM:

```text
@CFG lang=id role="Backend Developer" lvl=junior
@LINKS github.com/irsyad/dev,linkedin.com/in/irsyad
@SKILLS PHP,Laravel,MySQL,JavaScript,Git,Docker
@SUM s0|Web developer dengan pengalaman membuat aplikasi web perusahaan.
@EXP0 Backend Developer|PT Karya Digital|2024-Sekarang
e0b0|Bertanggung jawab membuat fitur pembayaran dan integrasi API pihak ketiga pakai Laravel
e0b1|[LOCK] Mengoptimalkan query laporan transaksi MySQL dengan composite index, menurunkan waktu muat dari 3,8s ke 320ms.
@PRJ0 KasirCloud POS|Laravel,Vue,MySQL|github.com/irsyad/kasircloud
p0b0|Membuat aplikasi kasir berbasis web dan manajemen stok gudang
@JOB Backend Engineer — Wajib: PHP,Laravel,PostgreSQL,REST API,Docker,Redis,Unit Test | Plus: Go,CI/CD
```

Perhatikan keunggulannya:
1. Seluruh CV + Lowongan di atas hanya **~175 token input** (dibanding ~1.400 token jika memakai JSON mentah!).
2. Baris `e0b1` diberi tag `[LOCK]`: AI tahu konteksnya (agar tidak menduplikasi isi di summary), tetapi **dilarang mengembalikannya di output patch**.
3. Bagian `Education`, `Certifications`, `Contact`, dan `Dates` yang hanya berupa fakta statis **tidak perlu dikirim untuk ditulis ulang** kecuali butuh diterjemahkan saat user mengganti bahasa (`ID ↔ EN`).

### 5.4 Protokol Output Hemat Token: *Schema-Constrained Delta Patch*
Kita mengunci output Gemini dengan `generationConfig.responseSchema` dan `thinkingConfig: { thinkingBudget: 0 }`:

```js
generationConfig: {
  temperature: 0.25,
  maxOutputTokens: 900,
  thinkingConfig: { thinkingBudget: 0 },
  responseMimeType: 'application/json',
  responseSchema: TAILOR_PATCH_SCHEMA, // Skema pendek terkunci
}
```

Output yang dikembalikan Gemini **hanya berisi perubahan (delta)** dengan kunci pendek:

```json
{
  "h": "Backend Developer | PHP · Laravel · REST API · Docker",
  "s": "Backend Developer berpengalaman membangun aplikasi web transaksi dan REST API dengan PHP (Laravel), MySQL, dan Docker, termasuk optimasi query hingga 10x lebih cepat.",
  "sg": [
    { "c": "Backend & Bahasa", "i": ["PHP", "Laravel", "JavaScript", "REST API"] },
    { "c": "Database & DevOps", "i": ["MySQL", "Docker", "Git"] }
  ],
  "p": [
    { "id": "e0b0", "t": "Membangun modul pembayaran dan mengintegrasikan REST API gateway pihak ketiga pada platform Laravel." },
    { "id": "p0b0", "t": "Merancang aplikasi POS web dan sinkronisasi stok gudang real-time berbasis Laravel, Vue, dan MySQL." }
  ],
  "q": [
    { "id": "e0b0", "ask": "Berapa gateway pembayaran atau volume transaksi bulanan yang ditangani modul ini?", "tpl": "menangani {val} transaksi/bulan", "opts": ["1.000+", "10.000+", "50.000+"] },
    { "id": "gap_redis", "skill": "Redis", "ask": "Pernah memakai Redis untuk caching atau queue di Laravel?", "opts": ["Ya, pernah", "Belum"] }
  ]
}
```

**Lihat penghematannya:**
- Output di atas hanya **~210 token**! Tidak ada pengulangan `original`, tidak ada `changes[].before`, tidak ada `educations`, dan bullet `e0b1` yang sudah bagus tidak ditulis ulang sama sekali.
- Begitu JSON tiba di browser:
  1. Guardrail kode memverifikasi setiap patch `p[]` (tidak boleh ada halusinasi skill/angka baru, panjang ≤ 24 kata, bebas kata terlarang).
  2. Browser menggabungkan patch ke `CandidateProfile`, lalu menghitung `changes` (diff sebelum vs sesudah) secara instan di memori (**0 token**).
  3. Pertanyaan metrik memiliki field `tpl` (*template penyisipan tata bahasa*, mis. `"menangani {val} transaksi/bulan"`), sehingga ketika user mengklik chip `"10.000+"`, kalimat tersambung secara tata bahasa yang rapi **tanpa perlu memanggil API Gemini lagi (0 token)**!

### 5.5 Matriks Routing Model & Anggaran Token Ketat

| Endpoint / Aksi | Model | `thinkingBudget` | Estimasi Input | Estimasi Output | Strategi Penghematan Tambahan |
|---|---|---|---|---|---|
| **Upload PDF/DOCX Digital** | *Lokal JS (0 AI)* | — | **0** | **0** | Section & link parser deterministik di browser. |
| **`/api/extract` (Khusus Scan / Foto / Tulis Bebas)** | `gemini-2.5-flash-lite` | `0` | 600 – 1.200 | 350 – 600 | Kompres gambar scan ke lebar maks `1280px` grayscale JPEG 0.78 di Canvas sebelum dikirim (hemat token gambar & bandwidth). |
| **`/api/tailor` (Tanpa Lowongan)** | `gemini-2.5-flash-lite` | `0` | 250 – 550 | 180 – 380 | Cukup `flash-lite` karena tugasnya hanya memoles poin L1/L2 & mengelompokkan `skillGroups`. |
| **`/api/tailor` (Dengan Lowongan)** | `gemini-2.5-flash` | `0` | 450 – 950 | 250 – 500 | Lowongan diringkas otomatis oleh kode lokal (buang basa-basi profil perusahaan, kirim hanya judul + blok kualifikasi & jobdesc). |
| **`/api/prep` (Tab Persiapan Tes)** | `gemini-2.5-flash-lite` | `0` | 300 – 500 | 350 – 550 | *Lazy-loaded* hanya saat tab diklik + di-cache per `(cvHash + jobHash)`. |
| **Ganti Template / Foto / Urutan Section / Isi Chip Angka** | *Lokal JS (0 AI)* | — | **0** | **0** | Re-render instan & substitusi `tpl` terstruktur di browser. |

> **Total Token Rata-Rata per Sesi Lengkap (CV Digital + Lowongan):**
> Turun dari **~20.000 token (v1)** menjadi **~1.100 – 1.600 token (v2)** — **penghematan ~92% biaya API** sekaligus menurunkan waktu proses dari ~12–18 detik menjadi **~1,8 – 3,5 detik**!

---

## 6. Fundamental 5 — Arsitektur UI/UX, Motion Design, & Responsivitas

Prinsip desain v2: **"Zero Friction, High Craft, Full Control."**
Sederhana untuk orang malas (cukup drop file → klik 1 tombol → beres), namun terasa sangat berkelas, responsif, transparan, dan tidak pernah merusak kepercayaan user.

### 6.1 Pemangkasan Radikal User Flow: 2 Tahap Utama (Tanpa Halaman Perantara)

Seluruh halaman perantara yang tidak memberi nilai tambah (`Sudah punya CV?`, `Sudah benar?`, `Ada lowongan?`, `Memproses`) dilebur ke dalam **2 permukaan kerja yang mengalir mulus**:

#### Permukaan 1 — *Smart Intake Canvas* (1 Layar Bersih & Fokus)
1. **Header Ringkas:** Brand `CVHelper`, indikator privasi (`Lokal di browser · Tanpa akun`), dan tombol `Lanjutkan sesi terakhir` bila ada data di IndexedDB.
2. **Zona Utama Berkemampuan Ganda (Segmented Pill dengan *Sliding Indicator*):**
   - Tab 1 (Default): **`Upload CV`** — Dropzone taktil berukuran proporsional (mendukung klik, tarik file ke mana saja di layar, atau `Ctrl+V` file/screenshot).
   - Tab 2: **`Buat dari Nol`** — Cukup 4 kolom kontak dasar + kotak cerita singkat (*"Tulis pengalaman, proyek, kampus, dan tools yang kamu kuasai — tidak perlu rapi"*), dengan opsi tambah blok terstruktur bila mau.
3. **Instant Inventory & Role Strip (Muncul Halus Begitu CV Masuk):**
   - Begitu PDF/DOCX selesai dibaca (< 0,5 detik), kartu dokumen mekar secara mulus menampilkan **bukti bahwa aplikasi membaca semuanya secara utuh**:
     - Baris chip inventaris: `2 Pengalaman` · `3 Proyek / Portofolio` · `1 Pendidikan` · `14 Tools` · `GitHub terdeteksi`.
     - Baris pengaturan cerdas (sudah terpilih otomatis, bisa diganti 1 klik): Profesi (`Programmer / Software Engineer ▾`), Bahasa Output (`Indonesia | English`), dan slot kecil `+ Pas Foto 3×4 (opsional)`.
4. **Accordion Halus Target Lowongan (Opsional di Layar yang Sama):**
   - Kotak lipat rapi: **`+ Sesuaikan dengan lowongan kerja tertentu (opsional)`**.
   - Jika diklik/ditempel teks atau gambar poster lowongan, langsung muncul preview pill keyword syarat wajib secara real-time.
5. **Satu CTA Utama yang Tegas:**
   - Tombol **`Optimalkan CV Sekarang →`** (atau tekan `Enter`).
6. **Showcase Interaktif *Before ↔ After* Berdasarkan Profesi (Di Bawah Fold):**
   - Bukan kotak teks kaku, melainkan pratinjau mini interaktif dengan tab `Programmer` · `Data` · `Finance` · `Marketing` · `Fresh Grad` dan switch `Sebelum` ↔ `Sesudah` yang beranimasi memperlihatkan transformasi kalimat serta struktur section.

#### Permukaan 2 — *Live CV Studio* (Transisi Langsung Tanpa Layar Tunggu Kosong)
Begitu tombol ditekan, layar langsung bergeser mulus ke **CV Studio**:
- Selama 1,5–3 detik AI bekerja, kertas A4 di sebelah kiri **sudah langsung tampil** berisi data CV asli user dengan efek *subtle scan shimmer* pada poin-poin lemah yang sedang dipertajam, lalu baris yang diperbarui bertransisi lembut (*cross-fade + highlight flash*) begitu patch tiba! User tidak pernah menatap layar loading kosong.

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│ CVHelper   ← Input & Lowongan          [Modern][Klasik][Tech]  [1 Hal ●] [ID|EN]│
├───────────────────────────────────────────────┬─────────────────────────────────┤
│   KANVAS DOT-GRID (#F2F1EC)                   │  ╭───────╮   ╭───────╮          │
│   ┌───────────────────────────────────────┐   │  │  91   │   │  84%  │          │
│   │ IRSYAD ...                   [Foto?]  │   │  ╰───────╯   ╰───────╯          │
│   │ Fullstack Developer                   │   │  Skor ATS    Cocok Lowongan     │
│   │ github.com/... · portfolio.dev        │   │  (+23 poin)  (7/8 syarat wajib) │
│   │ ───────────────────────────────────── │   │ ─────────────────────────────── │
│   │ KEAHLIAN TEKNIS                       │   │ [Perbaikan (3)] [Syarat] [Tes]  │
│   │ Bahasa & Framework: TS, PHP, Laravel  │   │                                 │
│   │ Database & DevOps: PostgreSQL, Docker │   │ 1. Tambah skala transaksi pada  │
│   │                                       │   │    modul pembayaran Laravel:    │
│   │ PENGALAMAN KERJA                      │   │    [1.000+] [10.000+] [Isi...]  │
│   │ Backend Dev — PT Karya   2024–Sekarang│   │                                 │
│   │ • Membangun modul pembayaran... [↺]   │   │ 2. Pernah pakai Redis?          │
│   │ • Mengoptimalkan query...      [🔒]   │   │    [Ya, pernah] [Belum]         │
│   │                                       │   │                                 │
│   │ PROYEK & PORTOFOLIO                   │   │ 3. + Tambah URL Live Demo pada  │
│   │ KasirCloud POS | Laravel, Vue | GitHub│   │    proyek KasirCloud            │
│   └───────────────────────────────────────┘   │ ─────────────────────────────── │
│   Kepadatan: 47/50 baris · Pas 1 Halaman A4   │ [ Unduh PDF ATS ]  [ DOCX ]     │
└───────────────────────────────────────────────┴─────────────────────────────────┘
```

### 6.2 Kontrol Kepercayaan & Kemudahan Edit (*Trust & Control UX*)
Agar tidak pernah lagi terjadi kasus *"CV saya yang sudah bagus malah diubah jadi aneh dan saya susah mengembalikannya"*:
1. **Indikator Status per Poin saat Kursor Mendekat (Hover / Tap):**
   - Poin yang dipertahankan utuh (`locked`): badge tipis `Dipertahankan (sudah kuat)`.
   - Poin yang dipertajam AI (`patched`): garis aksen tipis di sisi kiri + popover kecil **`Lihat kalimat asli`** & tombol **`↺ Kembalikan asli`** (1 klik langsung balik!).
2. **Section Manager Popover (`Atur Section`):**
   - User bisa menaikkan/menurunkan urutan section (`Projects` naik ke atas `Experience`), menyembunyikan section tanpa menghapus datanya, atau menekan **`+ Tambah Proyek / + Tambah Pengalaman / + Tambah Organisasi`** dengan form inline yang rapi.
3. **Mode Bandingkan (`Tahan tombol Bandingkan` / Toggle `Asli vs Baru`):**
   - Satu tombol di atas kertas untuk mengintip perbandingan teks sebelum dan sesudah secara instan langsung di atas kertas A4.

### 6.3 Spesifikasi Animasi & Micro-Interactions (Hidup, Cepat, 60fps, Tanpa Emoji)

| Elemen / Momen | Teknik Animasi | Durasi & Kurva | Tujuan UX |
|---|---|---|---|
| **Masuk Halaman (Initial Reveal)** | Staggered `opacity: 0 → 1` + `translateY(10px → 0)` pada 3 blok utama (`delay: 0ms, 50ms, 100ms`). | `280ms cubic-bezier(0.22, 1, 0.36, 1)` | Memberi kesan aplikasi ringan, responsif, dan terpoles. |
| **Segmented Control & Tabs** | Elemen latar putih (`.pill-indicator`) bergeser horizontal memakai `transform: translateX(...)` & `width`. | `220ms cubic-bezier(0.22, 1, 0.36, 1)` | Perpindahan tab terasa fisik dan mulus seperti aplikasi native. |
| **Dropzone Hover & File Masuk** | Ikon dokumen terangkat `translateY(-3px)`, border berubah halus; saat membaca PDF muncul garis pindai tipis melintas dari atas ke bawah thumbnail, lalu panel inventaris mekar (`grid-template-rows: 0fr → 1fr`). | `260ms cubic-bezier(0.22, 1, 0.36, 1)` | Menghilangkan ketakutan file gagal terbaca & memberi kepastian semua section terdeteksi. |
| **Skor ATS & Kecocokan** | Cincin SVG `stroke-dashoffset` berputar mulus + angka berjalan (*requestAnimationFrame count-up* dengan *easeOutCubic*) + pill kenaikan `+23` muncul lembut. | `650ms cubic-bezier(0.16, 1, 0.3, 1)` | Memberi kepuasan visual nyata setiap kali user menerapkan perbaikan. |
| **Update Poin di Kertas CV** | Baris yang baru saja diperbarui/diisi angkanya berkilau lembut (`background: rgba(29, 78, 216, 0.10) → transparent`) + *smooth scroll* jika berada di luar layar. | `850ms ease-out` | Menghubungkan sebab-akibat antara klik di panel kanan dan perubahan di CV kiri. |
| **Tombol & Chip Interaktif** | Tekanan taktil halus `transform: scale(0.98)` saat `:active`, bayangan tipis terangkat saat `:hover`. | `120ms ease` | Setiap klik terasa responsif dan hidup. |
| **Aksesibilitas Gerak** | `@media (prefers-reduced-motion: reduce)` mematikan semua transform/count-up menjadi instan. | `0ms` | Nyaman bagi pengguna yang sensitif terhadap gerakan. |

### 6.4 Arsitektur Responsif: Laptop, Tablet, & HP

| Ukuran Layar | Tata Letak & Penyesuaian Khusus |
|---|---|
| **Desktop Lebar (`≥ 1120px`)** | Split Studio 2 kolom: Kiri kanvas dot-grid dengan kertas A4 `794px` proporsional penuh; Kanan panel inspektur sticky `380–420px`. |
| **Laptop Kecil / Tablet (`768px – 1119px`)** | Kertas A4 di-scale otomatis (`ResizeObserver` menghitung `--paper-scale`) agar rasio baris & batas halaman tetap 100% akurat seperti PDF asli; panel kanan tetap berdampingan `340px`. |
| **HP (`< 768px`)** | 1) **Segmented Switcher Sticky di Atas:** `Kertas CV` · `Skor & Saran (badge jumlah)` · `Persiapan Tes`.<br>2) **True-A4 Scaled View + Toggle "Mode Baca Nyaman":** Secara default menampilkan wujud kertas A4 asli yang proporsional (bisa *pinch-to-zoom* / ketuk poin mana saja), ditambah tombol cepat untuk beralih ke tampilan kartu per section bila ingin mengedit banyak poin.<br>3) **Bottom Sheet Editor:** Mengetuk poin CV apa pun di HP membuka *Bottom Sheet* bersih dengan penghitung kata (`15/20 kata`), teks asli sebagai pembanding, tombol `Kembalikan Asli`, dan `Simpan` yang otomatis menyesuaikan tinggi `visualViewport` saat keyboard HP muncul.<br>4) **Safe-Area Action Bar:** Bar unduh di bawah memperhitungkan `env(safe-area-inset-bottom)` dan menggeser posisi `#toast-root` ke atas bar (`bottom: 84px`). |

---

## 7. Kontrak Data & Skema v2 Lengkap

### 7.1 `CandidateProfile v2` (Digunakan Seragam di Store, Parser, & Ketiga Renderer)

```ts
interface CandidateProfileV2 {
  name: string;
  headline: string;
  contact: {
    email: string;
    phone: string;
    location: string;
    links: Array<{
      kind: 'github' | 'portfolio' | 'linkedin' | 'behance' | 'dribbble' | 'other';
      label: string;
      url: string;
    }>;
  };
  summary: string;
  originalSummary?: string;
  skillGroups: Array<{
    id: string;
    category: string; // mis. "Bahasa & Framework", "Database & DevOps", "Accounting Software"
    items: string[];
  }>;
  experiences: Array<{
    id: string;
    title: string;
    company: string;
    location: string;
    start: string;
    end: string;
    bullets: Array<{
      id: string;
      text: string;
      originalText: string;
      quality: 'L1' | 'L2' | 'L3' | 'L4';
      locked: boolean;
      modifiedByAi: boolean;
    }>;
  }>;
  projects: Array<{
    id: string;
    name: string;
    role: string;
    date: string;
    tech: string[];
    links: Array<{ label: string; url: string }>;
    bullets: Array<{
      id: string;
      text: string;
      originalText: string;
      quality: 'L1' | 'L2' | 'L3' | 'L4';
      locked: boolean;
      modifiedByAi: boolean;
    }>;
  }>;
  educations: Array<{
    id: string;
    degree: string;
    school: string;
    location?: string;
    year: string;
    gpa?: string;
    highlights?: string[]; // Skripsi, Cum Laude, mata kuliah relevan
  }>;
  certifications: Array<{
    id: string;
    name: string;
    issuer: string;
    date: string;
    credential?: string;
  }>;
  customSections: Array<{
    id: string;
    type: 'organizations' | 'awards' | 'publications' | 'volunteer' | 'custom';
    title: string;
    entries: Array<{
      id: string;
      title: string;
      subtitle: string;
      date: string;
      bullets: string[];
    }>;
  }>;
  languages: string[];
  sectionOrder: string[];   // mis. ['summary','skillGroups','experiences','projects','educations','certifications','customSections','languages']
  hiddenSections: string[]; // section yang disembunyikan dari render tapi datanya TIDAK dihapus
}
```

### 7.2 Tiga Template Standar ATS v2

| ID Template | Karakter & Tipografi | Cocok Untuk |
|---|---|---|
| **`modern`** | Sans-serif bersih (`Carlito` / `Calibri`), aksen biru tinta gelap `#1F3A5F`, garis pemisah tipis, nama rata kiri tajam. | Umum, Korporat Modern, Startup, Marketing, Operasional. |
| **`classic`** | Serif editorial (`EB Garamond` / `Georgia`), hitam murni `#111111`, header terpusat elegan (atau rata kiri saat pakai foto). | Finance, Akuntansi, Hukum, Konsultan, Akademik, BUMN/Instansi. |
| **`tech`** *(Baru)* | Sans-serif presisi padat 1 halaman, link GitHub/Portfolio menonjol di header, `skillGroups` berformat 2-kolom label-nilai rapat (tetap *single linear reading order* untuk ATS!), `Projects` menampilkan tech stack & link repo sejajar judul. | **Programmer, Software Engineer, Data, DevOps, QA, Product.** |

---

## 8. Roadmap Eksekusi Perbaikan per Modul & Definisi Selesai

Seluruh perbaikan dieksekusi dalam 4 paket kerja terstruktur:

### Paket 1 — Engine Data, Multi-Section Parser Lokal, & Archetype Profesi
1. Buat modul `web/src/scoring/archetypes.js`: definisi 9 kelompok profesi, urutan `sectionOrder` ideal, kategori default `skillGroups`, aturan audit kelengkapan (mis. cek GitHub & Projects untuk Programmer), serta graf sinonim & implikasi skill (`Next.js → React → JS`, dll.).
2. Tulis ulang parser lokal di `web/src/parsing/section-parser.js` & `web/src/scoring/fallback-engine.js`:
   - Pisahkan setiap section (`Experience`, `Projects`, `Education`, `Skills`, `Certifications`, `Organizations/Awards`) beserta entri perusahaan, jabatan, rentang tanggal, tech stack, dan semua link URL tanpa ada 1 baris pun yang terbuang.
3. Perbarui `web/src/scoring/ats.js` & `match.js`:
   - Bedakan *Scope Metric* vs *Outcome Metric* (`L0–L4`), kunci otomatis poin `L4`, deteksi *Unlisted Proven Skills* vs *Orphan Skills*, hitung *Page Line Budget* A4, dan hapus manipulasi `Math.max(before, after)`.

### Paket 2 — Protokol Gemini Ultra-Hemat Token (LICD + Patch + Guardrails)
1. Perbarui `worker/src/gemini.js`:
   - Aktifkan `thinkingConfig: { thinkingBudget: 0 }`, `maxOutputTokens`, `responseSchema` resmi, dan streaming `streamGenerateContent` bila diperlukan.
2. Perbarui `worker/src/prompts.js`, `worker/src/guardrails.js`, dan `worker/src/index.js`:
   - Bangun serializer **LICD** dan applier **Delta Patch**.
   - Skip `/api/extract` untuk CV digital yang sudah berhasil diparsing lokal dengan *confidence* tinggi.
   - Terapkan routing `gemini-2.5-flash-lite` vs `gemini-2.5-flash`.
   - Tambahkan *Per-Bullet Quality Gate* (tolak patch yang bertele-tele > 24 kata, mengandung frasa blacklist, atau menghilangkan angka/tool asli) serta endpoint ringan `/api/refine`.
   - Tambahkan cache `SHA-256` di IndexedDB browser agar CV/lowongan yang sama tidak membakar token ulang.

### Paket 3 — Renderer Lengkap (HTML, PDF, DOCX) & Template `Compact Tech`
1. Samakan output `web/src/render/html.js`, `web/src/render/pdf.js`, dan `web/src/render/docx.js` untuk mendukung penuh `CandidateProfile v2` (`projects` + tech + link, `skillGroups` per kategori, `contact.links`, `customSections`, `sectionOrder`, mode kepadatan `normal` vs `compact`, dan template baru **`tech`**).

### Paket 4 — UI/UX 2-Tahap (*Smart Intake* + *Live CV Studio*), Motion, & Mobile Sheet
1. Rombak layar aplikasi menjadi 2 permukaan mulus: **Smart Intake Canvas** (dengan *Instant Inventory Strip*, accordion lowongan inline, dan showcase *Before/After* interaktif per profesi) serta **Live CV Studio**.
2. Bangun komponen visual & animasi: kanvas *dot-grid*, *True-A4 scaled preview* + *Page-Fit Meter*, cincin skor SVG radial dengan *count-up*, *sliding pill tabs*, *diff highlight flash*, popover *Lihat Asli & 1-Klik Revert*, *Section Manager*, dan *Mobile Bottom Sheet Editor*.
3. Jalankan pengujian lengkap (*Golden CV Suite*: CV Programmer berproyek lengkap, CV yang sudah L4 sejak awal, CV Fresh Grad, CV Finance, serta verifikasi build & unit test).

---

### Checklist Definisi Selesai (*Definition of Done* v2)
- [ ] Upload CV Programmer yang memiliki Projects, GitHub, dan kategori Tech Stack → **100% Projects, link, dan pengelompokan tools terjaga utuh** di Preview, PDF, maupun DOCX.
- [ ] Upload CV yang kalimatnya sudah bagus & berangka (`L4`) → **kalimat tersebut dikunci (`Dipertahankan`)**, tidak dirusak menjadi kalimat panjang bertele-tele, dan setiap perubahan AI bisa di-*revert* dalam 1 klik.
- [ ] Semua poin hasil tulis ulang ringkas (**≤ 24 kata**), bebas frasa klise/muter-muter, dan penyisipan chip angka menghasilkan kalimat yang menyatu alami.
- [ ] Pemakaian token Gemini untuk CV digital + lowongan turun ke kisaran **< 2.000 total token** dengan `thinkingBudget: 0`, *Patch-Only Output*, dan *0-token local extraction*.
- [ ] Alur pengguna hanya **2 tahap ringkas**, responsif penuh di laptop & HP (proporsi A4 terjaga + *Bottom Sheet Editor* di layar sentuh), dengan animasi 60fps yang halus tanpa satu pun emoji di UI.
