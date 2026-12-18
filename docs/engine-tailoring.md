# 🧠 Engine Tailoring CV — Fokus Dampak, Sesuai Lowongan, Siap Tes

> Dokumen lanjutan dari [standar-cv.md](./standar-cv.md).
> Isinya cara kerja otak aplikasi **CV Helper**: mengubah CV yang cuma berisi keterangan menjadi **CV yang berisi dampak terukur**, **disesuaikan per lowongan**, lalu memberi **paket persiapan tes dan interview** sesuai isi CV.

---

## Daftar Isi

1. [Filosofi Engine](#1-filosofi-engine)
2. [Alur Besar Aplikasi](#2-alur-besar-aplikasi)
3. [Modul 1 — Impact Engine (Dampak Terukur)](#3-modul-1--impact-engine-dampak-terukur)
4. [Modul 2 — Proyek & Portofolio](#4-modul-2--proyek--portofolio)
5. [Modul 3 — Skill & Tools](#5-modul-3--skill--tools)
6. [Modul 4 — Parser Lowongan Kerja](#6-modul-4--parser-lowongan-kerja)
7. [Modul 5 — Matching & Gap Analysis](#7-modul-5--matching--gap-analysis)
8. [Modul 6 — Aturan Tailoring CV](#8-modul-6--aturan-tailoring-cv)
9. [Modul 7 — Penanganan Gap & Skill Bridging](#9-modul-7--penanganan-gap--skill-bridging)
10. [Modul 8 — Persiapan Tes & Interview](#10-modul-8--persiapan-tes--interview)
11. [Studi Kasus Lengkap: PHP → Lowongan Butuh JavaScript](#11-studi-kasus-lengkap-php--lowongan-butuh-javascript)
12. [Struktur Data (JSON)](#12-struktur-data-json)
13. [Output yang Diterima User](#13-output-yang-diterima-user)

---

## 1. Filosofi Engine

| Prinsip | Artinya |
|---|---|
| **Dampak > Keterangan** | Setiap poin harus menjawab "**terus hasilnya apa?**", bukan sekadar "tugasnya apa". |
| **Angka = Bukti** | Usahakan setiap poin punya angka: %, Rp, jumlah, waktu, skala. |
| **1 Lowongan = 1 CV** | Tidak ada CV yang cocok untuk semua perusahaan. CV dibentuk ulang untuk tiap lowongan. |
| **Lowongan = Kunci Jawaban** | Kriteria dan requirement di lowongan adalah acuan utama: keyword, urutan, dan penekanan. |
| **Tools Itu Wajib Terlihat** | Di bidang yang pakai tools, nama tools harus muncul di Skills **dan** di poin pengalaman/proyek. |
| **Bisa Dipertanggungjawabkan** | Semua yang tertulis di CV harus bisa dijelaskan saat interview dan dibuktikan saat tes. |
| **CV + Persiapan = Paket** | Aplikasi tidak cuma memberi CV, tapi juga daftar hal yang akan ditanyakan/diujikan beserta rencana belajarnya. |

---

## 2. Alur Besar Aplikasi

```mermaid
flowchart TD
    A["Upload CV"] --> B["Parsing CV ke data terstruktur"]
    J["Input lowongan: teks / link / screenshot"] --> K["Parser lowongan"]
    B --> C["Impact Engine: deteksi poin lemah"]
    C --> Q["Wawancara singkat: gali angka dan detail"]
    Q --> D["Profil kandidat lengkap"]
    K --> M["Matching dan Gap Analysis"]
    D --> M
    M --> G{"Ada gap?"}
    G -- Tidak --> T["Tailoring CV"]
    G -- Ya --> H["Skill Bridging: hidden skill, transferable, rencana belajar"]
    H --> T
    T --> S["Skor ATS + Match Score sebelum/sesudah"]
    S --> P["Paket persiapan tes dan interview"]
    P --> O["Download CV PDF/DOCX + Laporan"]
```

**Mode penggunaan:**
| Mode | Input | Output |
|---|---|---|
| **Perbaikan Umum** | CV saja | CV standar ATS + fokus dampak (master CV) |
| **Tailoring** | CV + lowongan | CV khusus lowongan + match report + gap report + paket persiapan |
| **Batch** | CV + beberapa lowongan | 1 CV per lowongan + perbandingan peluang tiap lowongan |

> Master CV disimpan sebagai **bank data** (semua pengalaman, poin, proyek, skill). Setiap tailoring memilih dan menyusun ulang dari bank ini.

---

## 3. Modul 1 — Impact Engine (Dampak Terukur)

### 3.1 Rumus Poin Berdampak

> **[Kata Kerja Aksi] + [Apa yang dikerjakan] + [Pakai apa / bagaimana] + [Hasil terukur] + [Konteks/skala]**

| Komponen | Contoh |
|---|---|
| Kata kerja aksi | Mengotomatisasi |
| Apa yang dikerjakan | proses rekap stok gudang |
| Pakai apa (tools/metode) | menggunakan Python dan Google Sheets API |
| Hasil terukur | memangkas waktu rekap dari 6 jam jadi 30 menit per minggu (−92%) |
| Konteks/skala | untuk 3 gudang dengan 1.200 SKU |

**Hasil:** *Mengotomatisasi rekap stok 3 gudang (1.200 SKU) menggunakan Python dan Google Sheets API, memangkas waktu rekap dari 6 jam menjadi 30 menit per minggu (−92%).*

### 3.2 Klasifikasi Kekuatan Poin (dipakai engine untuk menilai)

| Level | Ciri | Contoh | Aksi Engine |
|---|---|---|---|
| **L0 — Tugas** | Hanya deskripsi tugas | "Bertanggung jawab atas laporan keuangan" | Wajib di-rewrite + tanya angka |
| **L1 — Aktivitas** | Ada kata kerja, tanpa hasil | "Membuat laporan keuangan bulanan" | Tanya hasil/dampak |
| **L2 — Hasil kualitatif** | Ada hasil tapi tanpa angka | "Membuat laporan lebih cepat dan akurat" | Tanya angkanya |
| **L3 — Hasil terukur** | Ada angka | "...mempercepat closing 4 hari" | Rapikan + tambah konteks/tools |
| **L4 — Dampak bisnis** | Angka + dampak ke bisnis + skala | "...mempercepat closing dari 10 jadi 6 hari, memungkinkan manajemen ambil keputusan budget 1 minggu lebih awal" | Pertahankan |

**Target:** minimal **60% poin di level L3–L4**, dan poin teratas di setiap pengalaman wajib L3+.

### 3.3 7 Kategori Dampak (Impact Taxonomy)

Setiap poin dipetakan ke minimal 1 kategori. Engine memakai ini untuk menyusun pertanyaan penggali angka.

| Kategori | Pertanyaan Kunci | Metrik Contoh |
|---|---|---|
| 💰 **Pendapatan** | Apakah menambah penjualan/omzet/klien? | Rp omzet, % kenaikan penjualan, jumlah klien baru, conversion rate, ROAS |
| 💸 **Biaya** | Apakah menghemat uang? | Rp dihemat, % pengurangan biaya, budget dikelola |
| ⏱️ **Waktu/Efisiensi** | Apakah lebih cepat? | Jam/hari dihemat, % lebih cepat, SLA, lead time |
| ✅ **Kualitas** | Apakah lebih akurat/sedikit error? | % error turun, bug turun, tingkat retur, akurasi data |
| 📈 **Skala/Volume** | Seberapa besar yang ditangani? | Jumlah user, transaksi, SKU, pasien, siswa, cabang |
| 😊 **Pelanggan/Pengguna** | Apakah pengguna lebih puas? | CSAT, NPS, rating app, retensi, churn, komplain turun |
| 🛡️ **Risiko/Kepatuhan** | Apakah mengurangi risiko? | Temuan audit turun, insiden 0, kepatuhan 100%, fraud dicegah |
| 👥 **Tim/Kepemimpinan** *(bonus)* | Apakah memimpin/mengembangkan orang? | Jumlah anggota tim, orang dilatih, turnover turun, promosi anggota |

### 3.4 Bank Metrik per Bidang

Engine memakai bank ini untuk memberi **saran metrik yang relevan** sesuai profesi user.

| Bidang | Metrik yang Umum Dipakai |
|---|---|
| **Software Engineer** | Waktu load (ms/detik), uptime %, jumlah bug, coverage test %, deploy per minggu, jumlah user/request, waktu build, biaya server, fitur dirilis |
| **Data Analyst/Scientist** | Akurasi model %, waktu laporan, jumlah dashboard/user dashboard, ukuran data (baris/GB), keputusan bisnis yang dipengaruhi, Rp dampak |
| **UI/UX Designer** | Task success rate, conversion rate, waktu menyelesaikan tugas, SUS score, jumlah usability test, drop-off turun |
| **Digital Marketing** | CTR, CPA/CPC, ROAS, traffic organik, follower, engagement rate, leads, conversion, budget iklan |
| **Sales/BD** | Rp omzet, % target tercapai, jumlah akun closing, deal size, pipeline, retensi klien, ranking sales |
| **Finance/Akuntansi** | Waktu closing, selisih rekonsiliasi, temuan audit, Rp penghematan, jumlah transaksi/akun, akurasi laporan |
| **HR/Rekrutmen** | Time-to-hire, jumlah posisi terisi, turnover %, jumlah karyawan dikelola, engagement score, cost per hire |
| **Admin/Operasional** | Jumlah dokumen/hari, waktu proses, error rate, stok akurasi, SLA tercapai, biaya operasional |
| **Customer Service** | Tiket/hari, CSAT, first response time, resolution rate, komplain turun |
| **Guru/Pendidikan** | Jumlah siswa, nilai rata-rata naik, kelulusan %, juara lomba, materi dikembangkan |
| **Kesehatan** | Pasien/hari, waktu tunggu, kepatuhan SOP, insiden turun, kepuasan pasien |
| **Produksi/Engineering** | Output/jam, downtime turun, reject rate, OEE, kecelakaan kerja 0, Rp penghematan material |
| **Logistik/Supply Chain** | Ketepatan kirim %, lead time, biaya kirim, akurasi stok, jumlah SKU/gudang |
| **Content/Copywriter** | Jumlah artikel, views, ranking SEO, waktu baca, share, leads dari konten |
| **Project Manager** | Proyek on-time %, budget varians, ukuran tim, nilai proyek Rp, jumlah stakeholder |

### 3.5 Wawancara Penggali Angka (Metric Discovery)

Karena kebanyakan orang **lupa atau tidak sadar** angkanya, engine harus **bertanya**, bukan mengarang. Untuk setiap poin L0–L2, ajukan maksimal 2–3 pertanyaan singkat (pilihan ganda + isian).

**Template pertanyaan:**
| Untuk menggali | Pertanyaan ke user |
|---|---|
| Volume | "Kira-kira berapa banyak [laporan/pelanggan/transaksi] yang kamu tangani per hari/minggu/bulan?" |
| Sebelum vs sesudah | "Sebelum kamu kerjakan, prosesnya butuh berapa lama? Setelahnya jadi berapa lama?" |
| Uang | "Berapa nilai penjualan/anggaran/penghematan yang terkait?" |
| Skala | "Untuk berapa orang/tim/cabang/user?" |
| Pengakuan | "Apakah pernah dapat penghargaan, jadi yang terbaik, atau dipercaya hal baru karena ini?" |
| Tools | "Pakai software/tools apa saja untuk ini?" |
| Dampak lanjutan | "Karena hasil kerja ini, apa yang jadi lebih baik buat tim/perusahaan/pelanggan?" |

**Kalau user tidak tahu angka pasti:**
1. Tawarkan **rentang estimasi**: "Kurang dari 10 / 10–50 / 50–100 / lebih dari 100".
2. Pakai kata estimasi jujur: "±", "lebih dari", "sekitar", "hingga".
3. Jika tetap tidak ada angka → pakai **dampak kualitatif yang spesifik** (mis. "menjadi acuan SOP untuk 3 cabang lain") dan beri label **[perlu angka]** di laporan.
4. ❌ Engine **tidak pernah** mengisi angka sendiri tanpa konfirmasi user.

### 3.6 Contoh Transformasi per Bidang

| Bidang | ❌ Sebelum | ✅ Sesudah |
|---|---|---|
| Admin | Input data pelanggan ke sistem | Menginput dan memvalidasi ±150 data pelanggan/hari di SAP dengan tingkat akurasi 99,5%, menurunkan komplain salah data sebesar 40% |
| Developer | Membuat fitur login | Membangun sistem autentikasi (JWT + OAuth Google) dengan Laravel untuk 20.000+ pengguna, menurunkan tiket "lupa password" 60% |
| Guru | Mengajar matematika kelas 8 | Mengajar matematika untuk 4 kelas (128 siswa) dengan metode berbasis proyek, menaikkan rata-rata nilai ujian dari 68 menjadi 79 |
| CS | Menjawab komplain pelanggan | Menyelesaikan rata-rata 70 tiket/hari via Zendesk dengan CSAT 4,8/5 dan first response time < 2 menit |
| HR | Melakukan rekrutmen | Mengelola rekrutmen end-to-end 45 posisi dalam 6 bulan, memangkas time-to-hire dari 40 menjadi 25 hari |
| Finance | Membuat rekonsiliasi bank | Merekonsiliasi 12 rekening bank per bulan dengan Excel Power Query, memangkas waktu proses 50% dan selisih rekonsiliasi menjadi Rp0 |

---

## 4. Modul 2 — Proyek & Portofolio

Proyek (kerja, kuliah, freelance, pribadi, open source, lomba) wajib menjelaskan: **masalahnya apa, dia ngapain, pakai apa, dampaknya apa, buktinya di mana.**

### 4.1 Format Proyek (P-A-R-T-L)

| Komponen | Isi | Wajib? |
|---|---|---|
| **P — Problem** | Masalah/tujuan proyek (1 kalimat) | ✅ |
| **A — Action & Role** | Peran dia (solo/tim berapa orang, posisi), apa yang dia kerjakan | ✅ |
| **R — Result** | Dampak terukur | ✅ |
| **T — Tools** | Teknologi/tools/metode | ✅ |
| **L — Link** | GitHub, demo, Behance, Dribbble, Google Drive, publikasi | Sangat disarankan |

**Template tampilan di CV:**
```
Nama Proyek — Jenis (Pribadi/Freelance/Kampus/Kantor)            Bulan Tahun
• [Problem singkat] → [Action dengan peran] menggunakan [Tools].
• [Result terukur].
Tools: X, Y, Z · Link: domain.com/proyek
```

**Contoh:**
```
Aplikasi Kasir UMKM — Freelance                                       Jun 2024
• Membangun aplikasi kasir berbasis web untuk 3 cabang toko roti yang sebelumnya mencatat manual.
• Mempercepat transaksi kasir dari ±3 menit menjadi 40 detik dan menghilangkan selisih stok harian.
Tools: PHP (Laravel), MySQL, Bootstrap · Link: github.com/budi/kasir-umkm
```

### 4.2 Metrik untuk Proyek Pribadi/Kampus (kalau tidak ada data bisnis)

| Jenis Proyek | Metrik yang Bisa Dipakai |
|---|---|
| Web/App | Jumlah user/tester, Lighthouse score, waktu load, jumlah fitur, test coverage, star GitHub |
| Data | Ukuran dataset, akurasi model, insight yang dihasilkan, waktu proses |
| Desain | Jumlah usability tester, task success rate, jumlah screen, feedback score |
| Konten | Views, follower, engagement, jumlah konten |
| Event/organisasi | Peserta, anggaran, sponsor, jumlah panitia |
| Lomba | Peringkat dari berapa peserta ("Juara 2 dari 150 tim") |
| Riset/skripsi | Ukuran sampel, hasil uji, publikasi, nilai |

### 4.3 Seleksi Proyek saat Tailoring
- Pilih **2–4 proyek** yang paling relevan dengan lowongan (berdasarkan overlap tools dan skill).
- Proyek yang **membuktikan skill wajib di lowongan** naik ke atas.
- Untuk fresh graduate/career switcher, section Proyek dinaikkan ke atas Pengalaman.

---

## 5. Modul 3 — Skill & Tools

### 5.1 Taksonomi Skill

| Tipe | Contoh | Tampil di |
|---|---|---|
| **Hard skill / Metode** | Akuntansi PSAK, SEO, Machine Learning, Pengelasan SMAW | Skills + poin |
| **Tools / Software** | Excel, SAP, Figma, AutoCAD, Jira, Laravel, Power BI | Skills + poin (wajib) |
| **Bahasa Pemrograman** | PHP, JavaScript, Python, SQL | Skills + poin + proyek |
| **Sertifikasi/Lisensi** | Brevet A/B, K3, AWS, BNSP, STR | Sertifikasi |
| **Bahasa** | Inggris (IELTS 7.0) | Skills/Bahasa |
| **Soft skill** | Kepemimpinan, negosiasi | **Dibuktikan di poin**, maks 3–5 di Skills |

### 5.2 Aturan Penulisan Skill & Tools
1. **Tools wajib punya bukti**: tools di section Skills idealnya muncul juga di minimal 1 poin pengalaman/proyek. Tools tanpa bukti ditandai "lemah" di laporan.
2. **Kelompokkan** per kategori (Bahasa Pemrograman, Framework, Database, Tools, Metode).
3. **Urutkan** sesuai prioritas lowongan: yang disebut di requirement berada paling depan.
4. **Ejaan resmi**: JavaScript, PostgreSQL, Node.js, Microsoft Excel, Adobe Photoshop, Power BI.
5. **Level jujur dalam teks** (bukan bar/bintang):

| Level | 🇮🇩 | 🇬🇧 | Kriteria |
|---|---|---|---|
| 4 | Mahir | Advanced/Expert | Dipakai rutin di kerja ≥ 2 tahun, bisa mengajari orang |
| 3 | Menengah | Intermediate/Proficient | Dipakai di proyek nyata, bisa kerja mandiri |
| 2 | Dasar | Basic/Familiar | Pernah pakai di proyek kecil/kursus, masih perlu referensi |
| 1 | Sedang Dipelajari | Currently Learning | Sedang kursus/belajar aktif |

6. **Durasi pengalaman** hanya ditulis jika benar dan bisa dihitung dari riwayat kerja/proyek.

### 5.3 Bank Tools per Bidang (untuk saran & deteksi)

| Bidang | Tools Umum |
|---|---|
| Web Developer | HTML, CSS, JavaScript, TypeScript, PHP, Laravel, React, Vue, Node.js, MySQL, PostgreSQL, Git, Docker, REST API |
| Mobile | Kotlin, Swift, Flutter, React Native, Firebase |
| Data | SQL, Python, Pandas, Excel, Power BI, Tableau, Looker Studio, BigQuery, Airflow |
| UI/UX | Figma, Adobe XD, Maze, Miro, Notion, Protopie |
| Desain Grafis | Photoshop, Illustrator, InDesign, CorelDRAW, Canva, After Effects, Premiere |
| Digital Marketing | Google Ads, Meta Ads, GA4, Semrush, Ahrefs, Mailchimp, HubSpot, TikTok Ads |
| Finance/Akuntansi | Excel, Accurate, Jurnal.id, SAP FI, Zahir, MYOB, e-Faktur, Coretax |
| HR | Talenta, LinkedIn Recruiter, Excel, HRIS, Gadjian |
| Admin/Office | Microsoft Office, Google Workspace, SAP, ERP, Trello |
| Engineering/Teknik | AutoCAD, SolidWorks, SketchUp, ETABS, MATLAB, PLC |
| Project Mgmt | Jira, Asana, Trello, MS Project, Notion, Scrum/Agile |
| Sales/CRM | Salesforce, HubSpot, Zoho CRM, Excel |

---

## 6. Modul 4 — Parser Lowongan Kerja

### 6.1 Input yang Diterima
- Teks lowongan (copy-paste) ← paling andal
- Link (LinkedIn, JobStreet, Glints, Kalibrr, website perusahaan)
- Screenshot/gambar poster lowongan (OCR) — umum di Instagram/WhatsApp

### 6.2 Field yang Diekstrak

| Field | Contoh | Bobot di Matching |
|---|---|---|
| Judul posisi | "Junior Web Developer" | Tinggi |
| Level | Junior / Mid / Senior | Sedang |
| **Must-have (wajib)** | "Minimal menguasai JavaScript", "Pengalaman Laravel 1 tahun" | **Sangat tinggi** |
| **Nice-to-have (nilai plus)** | "Diutamakan paham React", "Nilai plus jika..." | Sedang |
| Tools & teknologi | Git, MySQL, Docker | Tinggi |
| Pengalaman minimal | "Min. 1 tahun" | Tinggi |
| Pendidikan | "S1 Informatika/sederajat" | Sedang |
| Sertifikasi | "Memiliki Brevet A/B" | Tinggi jika wajib |
| Soft skill | "Komunikatif, mampu bekerja dalam tim" | Rendah–sedang |
| Bahasa | "Mampu berbahasa Inggris aktif" | Sedang |
| Tanggung jawab (job desc) | "Mengembangkan dan memelihara fitur web" | Sumber keyword + pertanyaan interview |
| Lokasi/model kerja | Jakarta, WFO/hybrid | Info |
| Info perusahaan | Industri, produk, budaya | Untuk summary & persiapan interview |
| Proses seleksi (jika disebut) | "Tes coding, psikotes, interview user" | Untuk paket persiapan |

### 6.3 Kata Penanda Wajib vs Plus

| Wajib (Must-have) | Nilai Plus (Nice-to-have) |
|---|---|
| wajib, harus, minimal, min., required, must, mampu, menguasai, berpengalaman | diutamakan, nilai plus, lebih disukai, preferred, a plus, bonus, familiar with, good to have |

---

## 7. Modul 5 — Matching & Gap Analysis

### 7.1 Klasifikasi Setiap Requirement

Setiap requirement di lowongan dicocokkan dengan profil kandidat dan dimasukkan ke salah satu status:

| Status | Arti | Contoh | Aksi Engine |
|---|---|---|---|
| 🟢 **MATCH** | Punya dan ada bukti di CV | Lowongan: Laravel · CV: 2 thn Laravel | Tonjolkan, pindah ke atas, samakan istilah |
| 🔵 **HIDDEN** | Sebenarnya punya, tapi belum ditulis | Pernah pakai Git tapi tidak ditulis | **Tanya user** → jika ya, masukkan + bukti |
| 🟡 **TRANSFERABLE** | Tidak persis sama, tapi ada skill serumpun | Lowongan: Vue · CV: React | Framing skill serumpun + rencana belajar singkat |
| 🟠 **PARTIAL** | Punya tapi levelnya di bawah syarat | Lowongan: JS menengah · user: JS dasar | Tulis level jujur + rencana belajar intensif |
| 🔴 **GAP** | Tidak punya sama sekali | Lowongan: JS · user: belum pernah | **Skill Bridging** (lihat §9) |

### 7.2 Peta Skill Serumpun (Transferable Map)

Dipakai engine untuk mendeteksi status TRANSFERABLE dan memperkirakan waktu belajar.

| Punya | Serumpun dengan | Perkiraan Waktu Kejar (dasar → bisa kerja) |
|---|---|---|
| PHP | JavaScript (sintaks C-like, web), Python | 2–4 minggu |
| Laravel | Express.js, Django, CodeIgniter | 2–4 minggu |
| React | Vue, Angular, Svelte | 1–3 minggu |
| MySQL | PostgreSQL, SQL Server | 3–7 hari |
| Excel | Google Sheets, dasar Power BI | 1–2 minggu |
| Power BI | Tableau, Looker Studio | 1–2 minggu |
| Figma | Adobe XD, Sketch | 3–7 hari |
| Photoshop | Canva, Affinity, GIMP | 3–7 hari |
| Accurate | Jurnal.id, Zahir, MYOB | 1–2 minggu |
| Meta Ads | TikTok Ads, Google Ads | 1–3 minggu |
| Jira | Trello, Asana, ClickUp | 1–3 hari |
| AutoCAD | SketchUp, Revit (dasar) | 2–4 minggu |

> Angka waktu di atas hanya perkiraan default; engine menyesuaikan berdasarkan level user dan sisa waktu sampai deadline lamaran/tes.

### 7.3 Rumus Match Score

$$
\text{Match} = \frac{\sum (w_i \times s_i)}{\sum w_i} \times 100
$$

- **w (bobot):** must-have = 3, tools/pengalaman = 2, nice-to-have = 1, soft skill = 0,5
- **s (status):** MATCH = 1,0 · HIDDEN (dikonfirmasi) = 1,0 · TRANSFERABLE = 0,6 · PARTIAL = 0,5 · GAP = 0

**Interpretasi:**
| Match | Saran ke user |
|---|---|
| ≥ 80% | 🟢 Sangat cocok, kirim segera |
| 60–79% | 🟢 Layak kirim, siapkan diri untuk gap yang ada |
| 40–59% | 🟡 Kirim jika gap bisa dikejar sebelum tes; ikuti rencana belajar |
| < 40% | 🔴 Peluang kecil, sarankan posisi alternatif yang lebih cocok |

> Banyak HR tetap memanggil kandidat yang memenuhi **±60–70%** kriteria. Jadi jangan menyuruh user mundur hanya karena belum 100% cocok.

---

## 8. Modul 6 — Aturan Tailoring CV

| # | Aturan | Contoh |
|---|---|---|
| 1 | **Headline = judul posisi lowongan** | "Junior Web Developer \| PHP · Laravel · JavaScript" |
| 2 | **Summary ditulis ulang** pakai 3–5 keyword wajib + pencapaian paling relevan | — |
| 3 | **Samakan istilah (mirroring)** dengan lowongan | CV: "bikin web" → lowongan: "pengembangan aplikasi web" → pakai istilah lowongan |
| 4 | **Urutkan Skills** sesuai urutan prioritas lowongan | Skill wajib di depan |
| 5 | **Pilih & urutkan poin**: poin yang membuktikan requirement naik ke atas | Maks 4–6 poin per posisi terbaru |
| 6 | **Buang/padatkan** poin yang tidak relevan untuk lowongan ini | Pengalaman jadi kasir dipadatkan untuk lowongan developer |
| 7 | **Pilih proyek** yang membuktikan skill wajib | 2–4 proyek |
| 8 | **Tonjolkan sertifikasi** yang disebut lowongan | — |
| 9 | **Sesuaikan bahasa CV** dengan bahasa lowongan | Lowongan Inggris → CV Inggris |
| 10 | **Sesuaikan jenis CV** (foto/tanpa foto) dengan perusahaan/negara | Lihat standar-cv §3 |
| 11 | **Setiap keyword wajib muncul ≥ 2×** (Skills + poin/summary), natural | — |
| 12 | **Jangan menyalin kalimat lowongan mentah-mentah** ke CV | Recruiter bisa mendeteksi |

**Laporan perubahan** wajib ditampilkan ke user (diff): apa yang ditambah, diubah, dipindah, dihapus, beserta alasannya.

---

## 9. Modul 7 — Penanganan Gap & Skill Bridging

### 9.1 Kenapa Engine TIDAK Boleh Menulis Skill/Pengalaman Palsu

Ide awalnya: user cuma bisa PHP, lowongan minta JS, lalu CV ditulis "JavaScript – 1 tahun" dan user disuruh belajar menyusul. **Ini berbahaya untuk user sendiri**, dan engine tidak boleh melakukannya:

| Risiko | Penjelasan |
|---|---|
| **Gagal tes teknis** | Tes coding/live coding biasanya dalam 3–14 hari setelah lolos CV. Belajar dari nol ke level "1 tahun pengalaman" dalam waktu itu hampir mustahil. |
| **Ketahuan saat interview** | Interviewer akan menggali: "Di proyek mana kamu pakai JS selama 1 tahun itu?" Kalau tidak bisa menjawab, kredibilitas seluruh CV runtuh. |
| **Reference/background check** | Banyak perusahaan menelepon kantor lama atau minta paklaring. |
| **Diberhentikan saat probation / blacklist** | Kalau lolos tapi tidak bisa kerja, bisa dipecat dan namanya dicatat di ATS perusahaan dan grup HR. |
| **Risiko hukum & reputasi aplikasi** | Aplikasi yang memalsukan CV bisa dilaporkan dan dicap sebagai "pabrik CV palsu". |

> 🎯 **Tujuan engine tetap sama**, yaitu peluang tembus setinggi mungkin. Caranya yang diganti: **menutup gap secara nyata dan cepat**, lalu menuliskannya **dengan jujur tapi semaksimal mungkin**.

### 9.2 Tangga Strategi Gap (dari paling kuat ke paling lemah)

Engine mencoba strategi dari atas ke bawah:

| Urutan | Strategi | Kapan Dipakai | Cara Tulis di CV |
|---|---|---|---|
| 1 | **Gali Hidden Skill** | User mungkin pernah pakai tapi lupa | Tanya: "Pernah pakai JS walau sedikit? (jQuery, validasi form, AJAX, fetch API, script di Laravel Blade?)". Developer PHP **hampir selalu** pernah menyentuh JS. Jika ya → tulis dengan bukti nyata |
| 2 | **Framing Transferable** | Ada skill serumpun | "PHP (Laravel) · JavaScript (dasar — jQuery, AJAX, validasi form)" |
| 3 | **Skill Bridging Sprint** | Gap bisa dikejar sebelum tes | Rencana belajar + **mini proyek nyata** → setelah selesai, skill masuk CV dengan bukti proyek |
| 4 | **Tulis "Sedang Dipelajari"** | Belum selesai saat CV dikirim | "JavaScript (sedang dipelajari — kursus [nama], target selesai [bulan])" |
| 5 | **Sarankan lowongan lain** | Gap terlalu besar untuk waktu yang ada | Rekomendasi posisi dengan match lebih tinggi |

### 9.3 Mode Skill Bridging (pengganti "tulis dulu, belajar belakangan")

Alurnya: **Belajar → Buat bukti → Baru masuk CV.** Sprint-nya cepat dan terarah, jadi tetap realistis sebelum deadline lamaran.

```mermaid
flowchart LR
    G["Gap terdeteksi: JavaScript"] --> H{"Pernah pakai sedikit?"}
    H -- Ya --> W["Tulis level jujur + bukti"]
    H -- Tidak --> P["Rencana belajar 7-21 hari sesuai deadline"]
    P --> MP["Mini proyek yang relevan dengan lowongan"]
    MP --> V["Verifikasi: quiz + link GitHub/demo"]
    V --> U["Skill masuk CV dengan level sesuai + proyek sebagai bukti"]
    W --> U
```

**Komponen Skill Bridging:**
1. **Rencana belajar terukur** → disesuaikan dengan sisa waktu sampai deadline/tes (mis. 14 hari × 2 jam).
2. **Fokus ke materi yang kemungkinan diujikan** (diambil dari lowongan + pola tes industri).
3. **Mini proyek bukti** → dirancang supaya **mirip pekerjaan di lowongan** dan memakai skill lama user (mis. PHP backend + JS frontend).
4. **Checkpoint verifikasi** → quiz singkat di aplikasi + link GitHub/demo. Kalau lolos, level skill di CV naik otomatis (Sedang Dipelajari → Dasar → Menengah).
5. **CV diperbarui otomatis** dengan proyek tersebut sebagai bukti.

**Hasil di CV setelah sprint (jujur & kuat):**
```
KEAHLIAN
Backend    : PHP (Laravel) — Menengah, MySQL, REST API
Frontend   : JavaScript (ES6, Fetch API, DOM) — Dasar, HTML, CSS, Bootstrap

PROYEK
Dashboard Inventaris Real-time — Proyek Pribadi                     Des 2026
• Membangun dashboard inventaris dengan backend Laravel REST API dan frontend JavaScript (Fetch API),
  menampilkan update stok tanpa reload halaman untuk 500+ item data uji.
Tools: PHP, Laravel, JavaScript, MySQL · Link: github.com/budi/inventory-dashboard
```

Dengan ini user **tetap memenuhi kriteria "bisa JS"**, punya bukti yang bisa dibuka recruiter, dan **siap ditanya atau dites** karena benar-benar sudah mengerjakannya.

### 9.4 Batas Tegas Engine (Hard Rules)

| ✅ Boleh | ❌ Tidak Boleh |
|---|---|
| Menulis ulang poin supaya lebih berdampak | Mengarang angka/pencapaian |
| Memakai istilah yang sama dengan lowongan | Menambah durasi pengalaman yang tidak ada ("JS 1 tahun") |
| Memasukkan hidden skill yang dikonfirmasi user | Menambah perusahaan, jabatan, gelar, atau sertifikat yang tidak dimiliki |
| Menulis level skill yang jujur | Menaikkan level skill tanpa bukti |
| Menambah skill setelah lolos verifikasi Skill Bridging | Menyembunyikan teks keyword (white text) |
| Menulis "sedang dipelajari" | Mengubah tanggal untuk menutupi gap |
| Memakai estimasi wajar yang dikonfirmasi user ("±30%") | — |

Setiap klaim di CV disimpan dengan **sumber**: `user_input`, `user_confirmed`, `verified_bridging`, atau `ai_suggestion_pending`. Klaim berstatus `pending` **tidak boleh** muncul di CV final sebelum dikonfirmasi user.

---

## 10. Modul 8 — Persiapan Tes & Interview

Prinsip: **setiap baris di CV adalah calon pertanyaan.** Aplikasi membuat paket persiapan dari 2 sumber: **isi CV hasil tailoring** dan **lowongan**.

### 10.1 Isi Paket Persiapan

| Bagian | Isi | Sumber |
|---|---|---|
| **A. Prioritas Belajar** | Daftar skill yang harus dikuasai, urut dari yang paling mendesak | Gap + Partial + Transferable |
| **B. Rencana Belajar Harian** | Jadwal per hari sampai tanggal tes/deadline, materi, latihan, mini proyek | Gap + sisa waktu |
| **C. Prediksi Tes Teknis** | Jenis tes + contoh soal + topik yang kemungkinan muncul | Bidang + requirement + proses seleksi |
| **D. Bedah CV (Defend Your CV)** | Pertanyaan pendalaman untuk **setiap angka & klaim** di CV | Poin CV |
| **E. Pertanyaan Behavioral (STAR)** | Pertanyaan berbasis kompetensi di lowongan + kerangka jawaban dari pengalaman user | Soft skill di lowongan + poin CV |
| **F. Pertanyaan Umum HR** | Ceritakan dirimu, kenapa melamar, kelebihan/kekurangan, ekspektasi gaji | Profil + perusahaan |
| **G. Riset Perusahaan** | Produk, industri, kompetitor, budaya, berita terbaru (yang harus dicari user) | Info lowongan |
| **H. Pertanyaan untuk Interviewer** | 3–5 pertanyaan cerdas untuk ditanyakan balik | Posisi + perusahaan |
| **I. Checklist Hari-H** | Dokumen, setup online interview, portofolio siap dibuka | Umum |

### 10.2 Bank Jenis Tes per Bidang

| Bidang | Tes yang Umum |
|---|---|
| Software Engineer | Live coding, take-home project, algoritma (HackerRank/Codility), review kode, system design (senior), tanya-jawab konsep |
| Data | Tes SQL, Excel/Python, studi kasus analisis, presentasi insight |
| UI/UX | Design challenge, review portofolio, whiteboard UX case |
| Desain Grafis | Tes desain dengan brief + waktu terbatas |
| Digital Marketing | Studi kasus campaign, analisis data iklan, membuat strategi konten |
| Finance/Akuntansi | Tes jurnal/akuntansi dasar, Excel, perpajakan (Brevet), analisis laporan keuangan |
| Admin | Tes Excel/Word, tes ketelitian, mengetik |
| Sales | Role-play jualan, studi kasus target |
| Umum (hampir semua) | Psikotes (TPA, Kraepelin/Pauli, DISC, MBTI, menggambar orang/pohon), tes bahasa Inggris, LGD (Leaderless Group Discussion) |
| BUMN/Instansi | TKD, AKHLAK, TWK, tes kesehatan |

### 10.3 Bedah CV — Contoh Pertanyaan dari Satu Poin

**Poin CV:** *"Mengotomatisasi rekap stok 3 gudang menggunakan Python, memangkas waktu rekap 92%."*

| Jenis | Pertanyaan yang Mungkin Muncul |
|---|---|
| Konteks | "Sebelumnya proses rekapnya seperti apa? Kenapa lambat?" |
| Teknis | "Library Python apa yang dipakai? Data diambil dari mana?" |
| Angka | "Angka 92% itu dihitung dari mana?" |
| Kesulitan | "Kendala terbesarnya apa dan bagaimana kamu mengatasinya?" |
| Peran | "Kamu kerjakan sendiri atau tim? Bagian kamu yang mana?" |
| Refleksi | "Kalau mengulang lagi, apa yang akan kamu perbaiki?" |

Engine juga memberi **kerangka jawaban STAR** (Situation, Task, Action, Result) yang diisi dari data poin tersebut, lalu user melengkapi dengan kata-katanya sendiri.

### 10.4 Format Prioritas Belajar

| Prioritas | Kriteria | Label |
|---|---|---|
| 🔴 P1 — Wajib Kuasai | Gap/Partial di **must-have** atau disebut di tes | "Pasti diuji" |
| 🟠 P2 — Penting | Transferable di must-have, atau gap di tools utama | "Kemungkinan besar ditanya" |
| 🟡 P3 — Nilai Plus | Gap di nice-to-have | "Bonus kalau bisa" |
| 🟢 P4 — Pemantapan | Skill yang sudah MATCH tapi akan dibedah di interview | "Review ulang" |

---

## 11. Studi Kasus Lengkap: PHP → Lowongan Butuh JavaScript

### 11.1 Input

**CV user (ringkas):** Budi, 1,5 tahun Web Developer di software house kecil, pakai PHP native & Laravel, MySQL. Poin CV: "Membuat website untuk klien", "Maintenance website".

**Lowongan:** *Junior Fullstack Developer — PT Contoh Digital*
- Wajib: min. 1 tahun pengalaman web development, **menguasai JavaScript**, PHP/Laravel, MySQL, Git
- Nilai plus: React, REST API, Docker
- Proses: tes coding online → interview user → HR

### 11.2 Gap Analysis

| Requirement | Bobot | Status | Catatan |
|---|---|---|---|
| Pengalaman web ≥ 1 thn | 3 | 🟢 MATCH | 1,5 tahun |
| PHP/Laravel | 3 | 🟢 MATCH | — |
| MySQL | 2 | 🟢 MATCH | — |
| **JavaScript** | 3 | 🔵 HIDDEN → 🟠 PARTIAL | Setelah ditanya: pernah pakai jQuery & AJAX untuk form → level Dasar |
| Git | 2 | 🔵 HIDDEN → 🟢 MATCH | Ternyata pakai GitLab di kantor, tidak ditulis |
| REST API | 1 | 🟡 TRANSFERABLE | Pernah buat endpoint JSON Laravel untuk aplikasi mobile klien |
| React | 1 | 🔴 GAP | — |
| Docker | 1 | 🔴 GAP | — |

**Match Score:** sebelum tailoring **48%** → sesudah gali hidden skill & framing **74%** → setelah Skill Bridging JS selesai (JS naik ke Menengah) **≈ 81%**.

### 11.3 Perubahan CV

| ❌ Sebelum | ✅ Sesudah |
|---|---|
| Web Developer | **Web Developer** (headline: *Junior Fullstack Developer \| PHP · Laravel · JavaScript · MySQL*) |
| Membuat website untuk klien | Mengembangkan 8 website dan aplikasi web untuk klien UMKM dan korporat menggunakan Laravel, MySQL, dan JavaScript (jQuery/AJAX), dengan 95% proyek selesai tepat waktu |
| Maintenance website | Memelihara dan memperbaiki 12 website aktif, menurunkan rata-rata waktu penyelesaian bug dari 3 hari menjadi 1 hari dengan alur kerja Git (GitLab) dan code review |
| (tidak ada) | Membangun REST API Laravel untuk aplikasi mobile klien dengan 2.000+ pengguna aktif |
| Skills: PHP, Laravel, MySQL | **Skills:** JavaScript (ES6, jQuery, AJAX) · PHP (Laravel) · MySQL · REST API · Git (GitLab) · HTML, CSS, Bootstrap |

*(Angka 8, 95%, 12, 3→1 hari, 2.000+ berasal dari jawaban user di wawancara penggali angka.)*

### 11.4 Paket Persiapan yang Diberikan ke Budi

**A. Prioritas Belajar**
| Prioritas | Materi | Alasan |
|---|---|---|
| 🔴 P1 | JavaScript modern: let/const, arrow function, array methods (map/filter/reduce), DOM, event, **Fetch API, async/await, Promise** | Must-have + pasti muncul di tes coding |
| 🔴 P1 | Logika & algoritma dasar di JS (string, array, object, loop) | Format tes coding online |
| 🟠 P2 | Git: branch, merge, pull request, resolve conflict | Ditulis di CV, pasti ditanya |
| 🟠 P2 | REST API: HTTP method, status code, autentikasi token | Ditulis di CV + nilai plus |
| 🟡 P3 | Dasar React (komponen, props, state, useEffect) | Nilai plus |
| 🟡 P3 | Dasar Docker (image, container, docker-compose Laravel) | Nilai plus |
| 🟢 P4 | Review Laravel: MVC, Eloquent, migration, middleware, validasi | Akan dibedah di interview user |

**B. Rencana Belajar 14 Hari (2–3 jam/hari)**
| Hari | Fokus | Output |
|---|---|---|
| 1–3 | Dasar JS modern + array methods | 30 latihan soal |
| 4–5 | DOM, event, Fetch API, async/await | Konsumsi API publik di halaman HTML |
| 6–9 | **Mini proyek:** Dashboard Inventaris (Laravel API + JS frontend) | Repo GitHub + README + demo |
| 10–11 | Latihan soal coding (HackerRank/LeetCode easy, 2 soal/hari dalam JS) | 10+ soal selesai |
| 12 | Git workflow + REST API review | Catatan ringkas |
| 13 | Dasar React: ubah satu halaman mini proyek jadi React | Branch `react-version` |
| 14 | Simulasi tes coding (60 menit) + latihan bedah CV | Skor simulasi |

**C. Prediksi Tes Coding**
- Manipulasi array/string (mis. hitung frekuensi kata, filter data produk)
- Memanggil API dengan `fetch` lalu menampilkan data ke tabel
- Membuat CRUD sederhana dengan Laravel
- Query SQL: JOIN, GROUP BY, subquery

**D. Bedah CV — contoh pertanyaan untuk Budi**
- "Dari 8 proyek itu, mana yang paling kompleks? Jelaskan arsitekturnya."
- "Bagian JavaScript apa yang kamu kerjakan di proyek-proyek itu?"
- "Bagaimana alur Git di tim kamu? Pernah mengalami conflict?"
- "REST API untuk aplikasi mobile itu autentikasinya pakai apa?"
- "Waktu perbaikan bug turun dari 3 hari jadi 1 hari, apa yang kamu ubah?"

**E. Behavioral (STAR)**
- "Ceritakan saat kamu harus mempelajari teknologi baru dengan cepat." → jawab dengan cerita Skill Bridging JS ini (**nilai plus, karena menunjukkan kemampuan belajar cepat**).

---

## 12. Struktur Data (JSON)

### 12.1 Profil Kandidat (Master CV Bank)
```json
{
  "candidate_id": "usr_001",
  "language_pref": ["id", "en"],
  "experiences": [
    {
      "id": "exp_1",
      "title": "Web Developer",
      "company": "PT Kode Kreatif",
      "start": "2025-06", "end": null,
      "bullets": [
        {
          "id": "b_1",
          "original": "Membuat website untuk klien",
          "rewritten": "Mengembangkan 8 website dan aplikasi web untuk klien ... 95% proyek selesai tepat waktu",
          "strength_level": "L3",
          "impact_categories": ["scale", "quality"],
          "metrics": [
            { "value": 8, "unit": "website", "source": "user_confirmed" },
            { "value": 95, "unit": "%", "source": "user_confirmed", "is_estimate": true }
          ],
          "skills_evidenced": ["Laravel", "MySQL", "JavaScript", "jQuery"]
        }
      ]
    }
  ],
  "projects": [],
  "skills": [
    { "name": "JavaScript", "category": "language", "level": 2, "source": "user_confirmed", "evidence": ["b_1"] },
    { "name": "Git", "category": "tool", "level": 3, "source": "user_confirmed", "evidence": ["b_2"] }
  ]
}
```

### 12.2 Hasil Parsing Lowongan
```json
{
  "job_id": "job_123",
  "title": "Junior Fullstack Developer",
  "company": "PT Contoh Digital",
  "language": "id",
  "level": "junior",
  "requirements": [
    { "id": "r1", "text": "Menguasai JavaScript", "type": "must", "category": "skill", "keyword": "JavaScript", "weight": 3 },
    { "id": "r2", "text": "Min. 1 tahun pengalaman", "type": "must", "category": "experience", "min_years": 1, "weight": 3 },
    { "id": "r3", "text": "Diutamakan paham React", "type": "nice", "category": "skill", "keyword": "React", "weight": 1 }
  ],
  "responsibilities": ["Mengembangkan dan memelihara fitur aplikasi web"],
  "selection_process": ["coding_test", "user_interview", "hr_interview"],
  "deadline": "2027-01-05"
}
```

### 12.3 Hasil Matching & Gap
```json
{
  "job_id": "job_123",
  "match_score": { "before": 48, "after_tailoring": 74, "after_bridging_projection": 81 },
  "requirements": [
    { "req_id": "r1", "status": "partial", "candidate_level": 2, "required_level": 3,
      "strategy": "skill_bridging", "priority": "P1", "est_days": 14 },
    { "req_id": "r3", "status": "gap", "strategy": "learn_optional", "priority": "P3", "est_days": 5 }
  ],
  "hidden_skill_questions": [
    { "skill": "Git", "question": "Apakah kamu pernah memakai Git/GitHub/GitLab di kantor atau proyek?", "answer": "yes" }
  ]
}
```

### 12.4 Paket Persiapan
```json
{
  "job_id": "job_123",
  "days_until_deadline": 14,
  "learning_plan": [
    { "day": 1, "topic": "JS modern dasar", "tasks": ["..."], "skill": "JavaScript", "priority": "P1" }
  ],
  "bridging_projects": [
    { "name": "Dashboard Inventaris", "skills": ["Laravel", "JavaScript", "Fetch API"],
      "acceptance": ["Repo publik", "README", "Demo online"], "status": "in_progress" }
  ],
  "predicted_tests": ["coding_test_js", "sql_query", "laravel_crud"],
  "cv_defense_questions": [
    { "bullet_id": "b_1", "questions": ["Dari 8 proyek itu, mana yang paling kompleks?"] }
  ],
  "behavioral_questions": [
    { "competency": "learning_agility", "question": "Ceritakan saat kamu harus mempelajari teknologi baru dengan cepat.", "star_hint": {} }
  ]
}
```

---

## 13. Output yang Diterima User

Satu klik menghasilkan:

| # | Output | Format |
|---|---|---|
| 1 | **CV hasil tailoring** (foto/tanpa foto, ID/EN) | PDF + DOCX |
| 2 | **Skor ATS & Match Score** sebelum vs sesudah | Dashboard |
| 3 | **Laporan perubahan** (apa yang diubah & alasannya) | Diff view |
| 4 | **Peta Requirement** (Match / Hidden / Transferable / Partial / Gap) | Tabel berwarna |
| 5 | **Prioritas & rencana belajar** sampai deadline/tes | Checklist harian |
| 6 | **Mini proyek Skill Bridging** + checkpoint verifikasi | Panduan + quiz |
| 7 | **Prediksi tes & bedah CV** (pertanyaan per klaim) | Daftar + kerangka STAR |
| 8 | **Surat lamaran / cover letter** yang selaras dengan CV & lowongan | DOCX/teks email |
| 9 | **Rekomendasi lowongan alternatif** bila match < 40% | Daftar posisi |

> Semakin banyak lowongan yang di-tailor, master CV bank user semakin kaya (poin, angka, proyek, skill terverifikasi). CV berikutnya jadi semakin cepat dan kuat.
