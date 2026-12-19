import { ArrowRight, ChevronDown, Image as ImageIcon, Plus, Trash2, X } from 'lucide';
import { h, icon, formatPhoneID, relativeTimeID } from '../core/dom.js';
import { resetSession, subscribe } from '../core/store.js';
import { createCvDropzone, validateCvFile } from '../components/dropzone.js';
import { createPhotoSlot } from '../components/photo-slot.js';
import { parsePdfFile } from '../parsing/pdf.js';
import { parseDocxFile } from '../parsing/docx.js';
import { detectHeuristics, detectIsCvContent, fileToBase64, COMMON_FIELDS } from '../parsing/heuristics.js';
import { parseCvLocally } from '../parsing/section-parser.js';
import { getArchetype } from '../scoring/archetypes.js';
import { parseJobLocally } from '../scoring/fallback-engine.js';
import { apiExtractCV } from '../core/api.js';
import { showToast } from '../components/toast.js';
import { setHiddenAnimated } from '../core/motion.js';

export async function processUploadedCvFile(file, setState, getState) {
  const validationErr = validateCvFile(file);
  if (validationErr) return { error: validationErr };

  const ext = (file.name.split('.').pop() || '').toLowerCase();
  let parsed = { pages: 1, text: '', thumbDataUrl: null, structure: { isScan: true, pages: 1, extractable: false } };
  let base64 = null;

  if (ext === 'pdf' || file.type === 'application/pdf') {
    parsed = await parsePdfFile(file);
    if (parsed.structure.isScan) {
      base64 = await fileToBase64(file);
    }
  } else if (ext === 'docx' || file.type.includes('wordprocessingml')) {
    parsed = await parseDocxFile(file);
  } else if (file.type.startsWith('image/')) {
    base64 = await fileToBase64(file);
    parsed.thumbDataUrl = `data:${file.type};base64,${base64}`;
  }

  const heur = detectHeuristics(parsed.text);
  const current = getState();
  let field = heur.field || current.prefs.field || '';
  let detectedLang = heur.lang;
  let detectedLevel = heur.level;
  let detectedSummaryText = heur.detectedSummary;
  let arch = getArchetype(field);

  let localProfile = null;
  let confidence = 0;
  let inventory = null;

  let isMinimal = false;
  let isNotCv = false;
  const nonCvFilenameRe = /\b(ktp|sim|kk|kartu[\s_-]*keluarga|npwp|stnk|bpkb|struk|nota|kwitansi|faktur|invoice|selfie|meme)\b/i;

  if (nonCvFilenameRe.test(file.name)) {
    isNotCv = true;
  } else if (!parsed.structure.isScan && parsed.text.trim().length > 0) {
    const cvCheck = detectIsCvContent(parsed.text);
    isNotCv = cvCheck.isNotCv;
  }

  if (!isNotCv && !parsed.structure.isScan && parsed.text.length >= 60) {
    const res = parseCvLocally(parsed.text, { ...current.prefs, field, lang: heur.lang, level: heur.level });
    localProfile = res.profile;
    confidence = res.confidence;
    const skillCount = (localProfile.skillGroups || []).reduce((acc, g) => acc + (g.items?.length || 0), 0);
    inventory = {
      experiences: localProfile.experiences?.length || 0,
      projects: localProfile.projects?.length || 0,
      educations: localProfile.educations?.length || 0,
      skills: skillCount,
      links: localProfile.contact?.links?.length || 0,
      confidence,
    };
    isMinimal = parsed.text.trim().length < 150 || (inventory.experiences === 0 && inventory.projects === 0 && inventory.skills < 3);
  } else if (!isNotCv && !parsed.structure.isScan) {
    isMinimal = true;
  } else if (!isNotCv && base64) {
    // Immediate verification for scanned PDF / image uploads (result cached in profile so 0 extra tokens later)
    try {
      const extracted = await apiExtractCV({ file_base64: base64, mime: file.type || (ext === 'pdf' ? 'application/pdf' : 'image/jpeg') });
      if (extracted?.is_cv === false) {
        isNotCv = true;
      } else if (extracted && (extracted.experiences?.length || extracted.projects?.length || extracted.educations?.length)) {
        localProfile = extracted;
        confidence = 0.9;
        const skillItems = (extracted.skillGroups || []).flatMap((g) => g.items || []);
        const expTitles = (extracted.experiences || []).map((e) => `${e.title || ''} ${e.company || ''}`);
        const scanHeur = detectHeuristics([
          extracted.headline || '',
          extracted.summary || '',
          ...expTitles,
          ...skillItems,
        ].join('\n'));
        if (scanHeur.field) {
          field = scanHeur.field;
          arch = getArchetype(field);
        }
        if (scanHeur.lang) detectedLang = scanHeur.lang;
        if (scanHeur.level) detectedLevel = scanHeur.level;
        detectedSummaryText = [
          extracted.name || 'CV Terbaca',
          field || 'Bidang belum terdeteksi',
          detectedLang === 'en' ? 'Bahasa Inggris' : 'Bahasa Indonesia',
        ].join(' · ');
        const skillCount = skillItems.length;
        inventory = {
          experiences: extracted.experiences?.length || 0,
          projects: extracted.projects?.length || 0,
          educations: extracted.educations?.length || 0,
          skills: skillCount,
          links: extracted.contact?.links?.length || 0,
          confidence,
        };
        isMinimal = inventory.experiences === 0 && inventory.projects === 0 && inventory.skills < 3;
      } else {
        isMinimal = true;
      }
    } catch {
      // If offline, let studio handle it later
    }
  }

  setState({
    intakeMode: 'upload',
    hasCv: true,
    cvFile: {
      name: file.name,
      size: file.size,
      type: file.type || ext,
      pages: parsed.pages,
      text: parsed.text,
      structure: parsed.structure,
      thumbDataUrl: parsed.thumbDataUrl,
      base64,
      inventory,
      isMinimal,
      isNotCv,
      isCvHelperOutput: Boolean(parsed.isCvHelperOutput),
      detectedSummary: isNotCv
        ? 'Dokumen ini sepertinya bukan CV.'
        : parsed.structure.isScan && !localProfile
          ? 'File siap diproses'
          : `Terbaca: ${detectedSummaryText}`,
    },
    prefs: {
      ...current.prefs,
      field,
      lang: detectedLang || current.prefs.lang,
      level: detectedLevel || current.prefs.level,
      template: arch.defaultTemplate || 'modern',
    },
    profile: confidence >= 0.7 ? localProfile : null,
  });

  return { error: null };
}

export function mountIntake(root, { getState, setState, go }) {
  let uploadLoading = false;
  let uploadError = null;
  let hasRenderedOnce = false;
  let prevIntakeMode = null;
  let prevQuickMode = null;
  let prevShowControls = null;

  const updateQuick = (patch) => {
    const cur = getState();
    setState({ quickInput: { ...cur.quickInput, ...patch } });
  };

  const handleJobImage = async (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 8 * 1024 * 1024) {
      showToast('Ukuran gambar maksimal 8 MB.');
      return;
    }
    const base64 = await fileToBase64(file);
    const cur = getState();
    setState({
      jobInput: { ...cur.jobInput, open: true, imageBase64: base64, imageName: file.name || 'poster-lowongan.png' },
    });
    render();
  };

  const startOptimize = () => {
    const cur = getState();
    setState({ hasCv: cur.intakeMode === 'upload', result: null });
    go('studio');
  };

  const render = () => {
    const cur = getState();
    const isUpload = cur.intakeMode !== 'scratch';
    const q = cur.quickInput;
    const ji = cur.jobInput;
    const hasSavedResult = Boolean(cur.result?.cv?.name);

    const freeCheck = !isUpload && q.mode !== 'form' ? detectIsCvContent(q.freeText) : { isNotCv: false };

    const canSubmit = isUpload
      ? Boolean(cur.cvFile && !uploadLoading && !cur.cvFile.isNotCv)
      : Boolean(
          q.name.trim() &&
            (q.mode !== 'form'
              ? q.freeText.trim().length >= 40 && !freeCheck.isNotCv
              : q.experiences.some((e) => e.title.trim()) ||
                q.projects.some((p) => p.name.trim()) ||
                q.educations.some((ed) => ed.degree.trim() || ed.school.trim()))
        );

    const inv = cur.cvFile?.inventory;
    const previewJob = ji.rawText?.trim().length > 25 && !/^https?:\/\/\S+$/i.test(ji.rawText.trim())
      ? parseJobLocally(ji.rawText)
      : null;

    // Mode tabs
    const modeTabs = h(
      'div',
      { className: 'segmented segmented-full stagger-2', style: { marginBottom: '20px' } },
      h('button', {
        type: 'button',
        className: `segmented-btn ${isUpload ? 'active' : ''}`,
        'aria-pressed': String(isUpload),
        onClick: () => { setState({ intakeMode: 'upload', hasCv: true }); render(); },
      }, 'Upload CV'),
      h('button', {
        type: 'button',
        className: `segmented-btn ${!isUpload ? 'active' : ''}`,
        'aria-pressed': String(!isUpload),
        onClick: () => { setState({ intakeMode: 'scratch', hasCv: false }); render(); },
      }, 'Buat dari Nol')
    );

    // Upload panel
    const modeChanged = hasRenderedOnce && prevIntakeMode !== cur.intakeMode;
    const quickModeChanged = hasRenderedOnce && prevQuickMode !== q.mode;
    const uploadPanel = h(
      'div',
      { className: modeChanged ? 'motion-enter' : 'stagger-2' },
      createCvDropzone({
        cvFile: cur.cvFile,
        loading: uploadLoading,
        error: uploadError,
        onFile: async (file) => {
          uploadLoading = true;
          uploadError = null;
          render();
          try {
            const res = await processUploadedCvFile(file, setState, getState);
            uploadError = res.error;
          } catch {
            uploadError = 'File tidak bisa dibaca. Pastikan PDF tidak dikunci password.';
          } finally {
            uploadLoading = false;
            render();
          }
        },
        onClear: () => {
          setState({ cvFile: null, profile: null });
          render();
        },
      }),
      inv
        ? h(
            'div',
            { className: 'inventory-strip', 'aria-label': 'Bagian CV yang terdeteksi' },
            inv.experiences > 0 ? h('span', { className: 'inv-pill good' }, `${inv.experiences} Pengalaman`) : null,
            inv.projects > 0 ? h('span', { className: 'inv-pill good' }, `${inv.projects} Proyek / Portofolio`) : null,
            inv.educations > 0 ? h('span', { className: 'inv-pill' }, `${inv.educations} Pendidikan`) : null,
            inv.skills > 0 ? h('span', { className: 'inv-pill' }, `${inv.skills} Skills & Tools`) : null,
            inv.links > 0 ? h('span', { className: 'inv-pill good' }, `${inv.links} Link Profil`) : null
          )
        : null,
      cur.cvFile?.isNotCv
        ? h(
            'div',
            { className: 'notice-bar bad', style: { marginTop: '12px', marginBottom: 0 } },
            h('div', {}, 'File ini sepertinya bukan CV (tidak ditemukan informasi pengalaman kerja, proyek, pendidikan, atau keahlian). Silakan ganti dengan file CV yang benar.')
          )
        : cur.cvFile?.isMinimal
        ? h(
            'div',
            { className: 'notice-bar bad', style: { marginTop: '12px', marginBottom: 0 } },
            h(
              'div',
              {},
              inv && inv.experiences === 0 && inv.projects === 0 && inv.skills === 0
                ? 'Dokumen ini sangat minim atau bukan CV lengkap (tidak ditemukan pengalaman kerja, proyek, atau keahlian). Silakan ganti dengan file CV yang benar atau lengkapi datamu di bawah.'
                : 'Isi CV ini masih sangat minim atau hampir kosong. Tolong beritahu lebih banyak hal lagi tentang kamu (pengalaman, proyek, tools, atau pendidikan) agar kami bisa memproses CV-mu sebaik mungkin.'
            ),
            h('button', {
              type: 'button',
              className: 'btn btn-outline btn-sm',
              style: { marginTop: '8px', background: 'var(--surface)' },
              onClick: () => {
                setState({
                  intakeMode: 'scratch',
                  hasCv: false,
                  quickInput: { ...getState().quickInput, mode: 'freeform', freeText: cur.cvFile?.text || '' },
                });
                render();
              },
            }, 'Lengkapi cerita tentang kamu')
          )
        : cur.cvFile?.isCvHelperOutput
        ? h(
            'div',
            { className: 'notice-bar warn', style: { marginTop: '12px', marginBottom: 0 } },
            h('div', {}, 'Terdeteksi PDF hasil revisi CVHelper. Kamu tetap bisa lanjut menyesuaikan dengan lowongan baru, tetapi disarankan mengunggah CV asli jika ingin mengoptimalkan ulang dari awal.')
          )
        : null
    );

    // Scratch panel
    const isFree = q.mode !== 'form';
    const scratchPanel = h(
      'div',
      { className: modeChanged ? 'motion-enter' : 'stagger-2' },
      h(
        'div',
        { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' } },
        h('span', { className: 'field-label' }, 'Pilih cara isi data'),
        h(
          'div',
          { className: 'segmented' },
          h('button', {
            type: 'button',
            className: `segmented-btn ${isFree ? 'active' : ''}`,
            onClick: () => { updateQuick({ mode: 'freeform' }); render(); },
          }, 'Tulis bebas'),
          h('button', {
            type: 'button',
            className: `segmented-btn ${!isFree ? 'active' : ''}`,
            onClick: () => { updateQuick({ mode: 'form' }); render(); },
          }, 'Isi form')
        )
      ),
      h(
        'div',
        { className: 'field-row' },
        h('div', { className: 'field' },
          h('label', { className: 'field-label', htmlFor: 'in-name' }, 'Nama lengkap *'),
          h('input', {
            id: 'in-name',
            className: 'input',
            value: q.name,
            placeholder: 'Budi Santoso',
            onInput: (e) => { updateQuick({ name: e.target.value }); updateSubmitBtn(); },
          })
        ),
        h('div', { className: 'field' },
          h('label', { className: 'field-label', htmlFor: 'in-email' }, 'Email'),
          h('input', {
            id: 'in-email',
            type: 'email',
            className: 'input',
            value: q.email,
            placeholder: 'budi.santoso@gmail.com',
            onInput: (e) => updateQuick({ email: e.target.value }),
          })
        )
      ),
      h(
        'div',
        { className: 'field-row' },
        h('div', { className: 'field' },
          h('label', { className: 'field-label', htmlFor: 'in-phone' }, 'No. HP'),
          h('input', {
            id: 'in-phone',
            type: 'tel',
            className: 'input',
            value: q.phone,
            placeholder: '+62 812-3456-7890',
            onBlur: (e) => {
              const f = formatPhoneID(e.target.value);
              e.target.value = f;
              updateQuick({ phone: f });
            },
            onInput: (e) => updateQuick({ phone: e.target.value }),
          })
        ),
        h('div', { className: 'field' },
          h('label', { className: 'field-label', htmlFor: 'in-li' }, 'GitHub / LinkedIn / Portofolio'),
          h('input', {
            id: 'in-li',
            className: 'input',
            value: q.linkedin,
            placeholder: 'github.com/username',
            onInput: (e) => updateQuick({ linkedin: e.target.value }),
          })
        )
      ),
      isFree
        ? h(
            'div',
            { className: quickModeChanged ? 'field motion-enter' : 'field' },
            h('label', { className: 'field-label', htmlFor: 'in-free' }, 'Ceritakan pengalaman, proyek, kampus, dan tools kamu *'),
            h('textarea', {
              id: 'in-free',
              className: 'textarea',
              value: q.freeText,
              placeholder: 'Contoh: Backend Developer 1,5 tahun pakai Laravel & MySQL. Pernah bikin aplikasi POS UMKM (github.com/budi/pos) yang dipakai 5 toko. Lulusan S1 Informatika IPK 3,60.',
              onInput: (e) => {
                updateQuick({ freeText: e.target.value });
                updateSubmitBtn();
                const warnEl = root.querySelector('#in-free-warn');
                const val = e.target.value.trim();
                if (warnEl) {
                  const chk = detectIsCvContent(val);
                  if (val.length >= 40 && chk.isNotCv) {
                    warnEl.textContent = 'Teks ini sepertinya tidak berkaitan dengan CV. Ceritakan pengalaman kerja, proyek, pendidikan, atau keahlianmu.';
                    setHiddenAnimated(warnEl, false);
                  } else if (val.length > 0 && val.length < 80) {
                    warnEl.textContent = 'Isi masih terlalu singkat. Tolong beritahu lebih banyak hal lagi tentang kamu (pengalaman, proyek, tools, atau pendidikan) agar CV-mu bisa diproses sebaik mungkin.';
                    setHiddenAnimated(warnEl, false);
                  } else {
                    setHiddenAnimated(warnEl, true);
                  }
                }
              },
            }),
            h('div', {
              id: 'in-free-warn',
              className: 'notice-bar bad',
              hidden: !(q.freeText.trim().length > 0 && (q.freeText.trim().length < 80 || freeCheck.isNotCv)),
              style: { marginTop: '6px', marginBottom: 0 },
            }, freeCheck.isNotCv
              ? 'Teks ini sepertinya tidak berkaitan dengan CV. Ceritakan pengalaman kerja, proyek, pendidikan, atau keahlianmu.'
              : 'Isi masih terlalu singkat. Tolong beritahu lebih banyak hal lagi tentang kamu (pengalaman, proyek, tools, atau pendidikan) agar CV-mu bisa diproses sebaik mungkin.')
          )
        : h(
            'div',
            {},
            ...q.experiences.map((exp, idx) =>
              h(
                'div',
                { className: 'entry-box' },
                h('div', { className: 'entry-box-head' },
                  h('span', {}, `Pengalaman ${idx + 1}`),
                  q.experiences.length > 1
                    ? h('button', {
                        type: 'button',
                        className: 'btn-danger-ghost',
                        onClick: () => {
                          const curExps = getState().quickInput.experiences || [];
                          updateQuick({ experiences: curExps.filter((_, i) => i !== idx) });
                          render();
                        },
                      }, icon(Trash2, 14))
                    : null
                ),
                h('div', { className: 'field-row' },
                  h('div', { className: 'field' },
                    h('input', {
                      className: 'input',
                      placeholder: 'Jabatan',
                      value: exp.title,
                      onInput: (e) => {
                        const next = structuredClone(getState().quickInput.experiences || []);
                        next[idx].title = e.target.value;
                        updateQuick({ experiences: next });
                        updateSubmitBtn();
                      },
                    })
                  ),
                  h('div', { className: 'field' },
                    h('input', {
                      className: 'input',
                      placeholder: 'Perusahaan',
                      value: exp.company,
                      onInput: (e) => {
                        const next = structuredClone(getState().quickInput.experiences || []);
                        next[idx].company = e.target.value;
                        updateQuick({ experiences: next });
                        updateSubmitBtn();
                      },
                    })
                  )
                ),
                h('textarea', {
                  className: 'textarea',
                  style: { minHeight: '76px' },
                  placeholder: 'Apa yang dikerjakan dan hasilnya? (1 baris per poin)',
                  value: exp.bullets,
                  onInput: (e) => {
                    const next = structuredClone(getState().quickInput.experiences || []);
                    next[idx].bullets = e.target.value;
                    updateQuick({ experiences: next });
                    updateSubmitBtn();
                  },
                })
              )
            ),
            h('button', {
              type: 'button',
              className: 'btn btn-outline btn-sm',
              style: { marginBottom: '16px' },
              onClick: () => {
                const curExps = getState().quickInput.experiences || [];
                updateQuick({ experiences: [...curExps, { title: '', company: '', start: '', end: '', bullets: '' }] });
                render();
              },
            }, icon(Plus, 14), 'Tambah pengalaman'),

            ...(q.educations || []).map((edu, idx) =>
              h(
                'div',
                { className: 'entry-box' },
                h('div', { className: 'entry-box-head' },
                  h('span', {}, `Pendidikan ${idx + 1}`),
                  (q.educations || []).length > 1
                    ? h('button', {
                        type: 'button',
                        className: 'btn-danger-ghost',
                        onClick: () => {
                          const curEdus = getState().quickInput.educations || [];
                          updateQuick({ educations: curEdus.filter((_, i) => i !== idx) });
                          render();
                        },
                      }, icon(Trash2, 14))
                    : null
                ),
                h('div', { className: 'field-row' },
                  h('div', { className: 'field' },
                    h('input', {
                      className: 'input',
                      placeholder: 'Gelar & Jurusan (mis. S1 Informatika)',
                      value: edu.degree || '',
                      onInput: (e) => {
                        const next = structuredClone(getState().quickInput.educations || []);
                        next[idx].degree = e.target.value;
                        updateQuick({ educations: next });
                        updateSubmitBtn();
                      },
                    })
                  ),
                  h('div', { className: 'field' },
                    h('input', {
                      className: 'input',
                      placeholder: 'Universitas / Sekolah',
                      value: edu.school || '',
                      onInput: (e) => {
                        const next = structuredClone(getState().quickInput.educations || []);
                        next[idx].school = e.target.value;
                        updateQuick({ educations: next });
                        updateSubmitBtn();
                      },
                    })
                  )
                ),
                h('div', { className: 'field-row' },
                  h('div', { className: 'field', style: { marginBottom: 0 } },
                    h('input', {
                      className: 'input',
                      placeholder: 'Tahun lulus (mis. 2024)',
                      value: edu.year || '',
                      onInput: (e) => {
                        const next = structuredClone(getState().quickInput.educations || []);
                        next[idx].year = e.target.value;
                        updateQuick({ educations: next });
                      },
                    })
                  ),
                  h('div', { className: 'field', style: { marginBottom: 0 } },
                    h('input', {
                      className: 'input',
                      placeholder: 'IPK / Nilai (opsional)',
                      value: edu.gpa || '',
                      onInput: (e) => {
                        const next = structuredClone(getState().quickInput.educations || []);
                        next[idx].gpa = e.target.value;
                        updateQuick({ educations: next });
                      },
                    })
                  )
                )
              )
            ),
            h('button', {
              type: 'button',
              className: 'btn btn-outline btn-sm',
              style: { marginBottom: '16px' },
              onClick: () => {
                const curEdus = getState().quickInput.educations || [];
                updateQuick({ educations: [...curEdus, { degree: '', school: '', year: '', gpa: '' }] });
                render();
              },
            }, icon(Plus, 14), 'Tambah pendidikan'),

            ...(q.projects || []).map((prj, idx) =>
              h(
                'div',
                { className: 'entry-box' },
                h('div', { className: 'entry-box-head' },
                  h('span', {}, `Proyek / Portofolio ${idx + 1} (opsional)`),
                  (q.projects || []).length > 1
                    ? h('button', {
                        type: 'button',
                        className: 'btn-danger-ghost',
                        onClick: () => {
                          const curPrjs = getState().quickInput.projects || [];
                          updateQuick({ projects: curPrjs.filter((_, i) => i !== idx) });
                          render();
                        },
                      }, icon(Trash2, 14))
                    : null
                ),
                h('div', { className: 'field-row' },
                  h('div', { className: 'field' },
                    h('input', {
                      className: 'input',
                      placeholder: 'Nama proyek',
                      value: prj.name || '',
                      onInput: (e) => {
                        const next = structuredClone(getState().quickInput.projects || []);
                        next[idx].name = e.target.value;
                        updateQuick({ projects: next });
                        updateSubmitBtn();
                      },
                    })
                  ),
                  h('div', { className: 'field' },
                    h('input', {
                      className: 'input',
                      placeholder: 'Tools / Tech (mis. Laravel, MySQL)',
                      value: prj.tech || '',
                      onInput: (e) => {
                        const next = structuredClone(getState().quickInput.projects || []);
                        next[idx].tech = e.target.value;
                        updateQuick({ projects: next });
                      },
                    })
                  )
                ),
                h('textarea', {
                  className: 'textarea',
                  style: { minHeight: '68px' },
                  placeholder: 'Apa yang dibangun dan dampaknya? (1 baris per poin)',
                  value: prj.bullets || '',
                  onInput: (e) => {
                    const next = structuredClone(getState().quickInput.projects || []);
                    next[idx].bullets = e.target.value;
                    updateQuick({ projects: next });
                  },
                })
              )
            ),
            h('button', {
              type: 'button',
              className: 'btn btn-outline btn-sm',
              style: { marginBottom: '16px' },
              onClick: () => {
                const curPrjs = getState().quickInput.projects || [];
                updateQuick({ projects: [...curPrjs, { name: '', tech: '', link: '', bullets: '' }] });
                render();
              },
            }, icon(Plus, 14), 'Tambah proyek'),

            h('div', { className: 'field' },
              h('label', { className: 'field-label', htmlFor: 'in-achievements' }, 'Prestasi / Sertifikasi (opsional, 1 per baris)'),
              h('textarea', {
                id: 'in-achievements',
                className: 'textarea',
                style: { minHeight: '68px' },
                value: q.achievements || '',
                placeholder: 'Contoh:\nJuara 1 Lomba Karya Tulis Nasional 2024\nGoogle Data Analytics Certificate',
                onInput: (e) => updateQuick({ achievements: e.target.value }),
              })
            ),

            h('div', { className: 'field' },
              h('label', { className: 'field-label', htmlFor: 'in-skills' }, 'Keahlian & tools (pisahkan koma)'),
              h('input', {
                id: 'in-skills',
                className: 'input',
                value: q.skills,
                placeholder: 'PHP, Laravel, JavaScript, MySQL, Git',
                onInput: (e) => updateQuick({ skills: e.target.value }),
              })
            )
          )
    );

    // Inline smart prefs + photo + job accordion (shown once user has CV or switched to scratch)
    const showControls = Boolean(cur.cvFile || !isUpload);
    const controlsJustAppeared = hasRenderedOnce && showControls && !prevShowControls;

    const controlsSection = showControls
      ? h(
          'div',
          { className: controlsJustAppeared ? 'motion-enter' : 'stagger-3', style: { marginTop: '20px' } },
          h(
            'div',
            { className: 'field-row' },
            h(
              'div',
              { className: 'field' },
              h('label', { className: 'field-label', htmlFor: 'in-field' }, 'Bidang pekerjaan'),
              h(
                'select',
                {
                  id: 'in-field',
                  className: 'select',
                  value: cur.prefs.field || '',
                  onChange: (e) => {
                    const val = e.target.value;
                    const arch = getArchetype(val);
                    setState({
                      prefs: { ...getState().prefs, field: val, template: arch.defaultTemplate || getState().prefs.template },
                    });
                  },
                },
                h('option', { value: '' }, 'Pilih bidang pekerjaan...'),
                ...COMMON_FIELDS.map((f) =>
                  h('option', { value: f, selected: cur.prefs.field === f }, f)
                ),
                cur.prefs.field && !COMMON_FIELDS.includes(cur.prefs.field)
                  ? h('option', { value: cur.prefs.field, selected: true }, cur.prefs.field)
                  : null
              )
            ),
            h(
              'div',
              { className: 'field' },
              h('span', { className: 'field-label' }, 'Bahasa hasil CV'),
              (() => {
                const langSeg = h(
                  'div',
                  { className: 'segmented', style: { height: '44px', alignItems: 'center' } },
                  h('button', {
                    type: 'button',
                    className: `segmented-btn ${cur.prefs.lang === 'id' ? 'active' : ''}`,
                    onClick: () => {
                      setState({ prefs: { ...getState().prefs, lang: 'id' } });
                      const btns = langSeg.querySelectorAll('.segmented-btn');
                      btns[0]?.classList.add('active');
                      btns[1]?.classList.remove('active');
                    },
                  }, 'Indonesia'),
                  h('button', {
                    type: 'button',
                    className: `segmented-btn ${cur.prefs.lang === 'en' ? 'active' : ''}`,
                    onClick: () => {
                      setState({ prefs: { ...getState().prefs, lang: 'en' } });
                      const btns = langSeg.querySelectorAll('.segmented-btn');
                      btns[0]?.classList.remove('active');
                      btns[1]?.classList.add('active');
                    },
                  }, 'English')
                );
                return langSeg;
              })()
            )
          ),

          createPhotoSlot({
            photo: cur.photo,
            onChange: (photo) => {
              setState({ photo, prefs: { ...getState().prefs, withPhoto: Boolean(photo) } });
              render();
            },
          }),

          // Job Accordion
          (() => {
            const acc = h(
              'div',
              { className: `accordion ${ji.open ? 'open' : ''}`, style: { marginTop: '20px' } },
              h(
                'button',
                {
                  type: 'button',
                  className: 'accordion-trigger',
                  'aria-expanded': String(Boolean(ji.open)),
                  onClick: (e) => {
                    const nextOpen = !getState().jobInput.open;
                    setState({ jobInput: { ...getState().jobInput, open: nextOpen } });
                    acc.classList.toggle('open', nextOpen);
                    e.currentTarget.setAttribute('aria-expanded', String(nextOpen));
                  },
                },
                h('span', {},
                  ji.rawText?.trim() || ji.imageBase64
                    ? 'Lowongan target sudah ditambahkan'
                    : '+ Sesuaikan dengan lowongan kerja tertentu (opsional)'
                ),
                icon(ChevronDown, 16)
              ),
              h(
                'div',
                { className: 'accordion-body' },
                h(
                  'div',
                  { className: 'accordion-inner' },
                  h(
                    'div',
                    { className: 'accordion-content' },
                    h('textarea', {
                      className: 'textarea',
                      style: { minHeight: '120px' },
                      value: ji.rawText || '',
                      placeholder: 'Tempel teks kualifikasi lowongan, link lowongan, atau Ctrl+V screenshot poster...',
                      onInput: (e) => {
                        const val = e.target.value;
                        const isUrl = /^https?:\/\/\S+$/i.test(val.trim());
                        setState({ jobInput: { ...getState().jobInput, rawText: val, url: isUrl ? val.trim() : '' } });
                      },
                    }),
                    ji.imageBase64
                      ? h(
                          'div',
                          { className: 'file-card', style: { marginTop: '10px' } },
                          h('img', {
                            className: 'file-thumb',
                            src: `data:image/png;base64,${ji.imageBase64}`,
                            alt: 'Preview poster lowongan',
                          }),
                          h(
                            'div',
                            { className: 'file-meta' },
                            h('div', { className: 'file-name' }, ji.imageName || 'Poster lowongan'),
                            h('div', { className: 'file-info' }, 'Gambar lowongan siap diproses.')
                          ),
                          h('button', {
                            type: 'button',
                            className: 'btn-ghost',
                            style: { height: 'auto', fontSize: '13px', padding: 0 },
                            onClick: () => {
                              setState({ jobInput: { ...getState().jobInput, imageBase64: null, imageName: '' } });
                              render();
                            },
                          }, icon(X, 15))
                        )
                      : (() => {
                          const posterZone = h(
                            'label',
                            {
                              className: 'dropzone dropzone-sm',
                              onDragOver: (e) => { e.preventDefault(); posterZone.classList.add('dragover'); },
                              onDragLeave: () => posterZone.classList.remove('dragover'),
                              onDrop: (e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                posterZone.classList.remove('dragover');
                                handleJobImage(e.dataTransfer?.files?.[0]);
                              },
                            },
                            h('input', {
                              type: 'file',
                              accept: 'image/*',
                              className: 'sr-only',
                              onChange: (e) => {
                                handleJobImage(e.target.files?.[0]);
                                e.target.value = '';
                              },
                            }),
                            h('div', { className: 'dropzone-icon' }, icon(ImageIcon, 20)),
                            h('div', { className: 'dropzone-title', style: { fontSize: '13.5px' } }, 'Tarik screenshot poster ke sini, atau klik untuk pilih'),
                            h('div', { className: 'dropzone-sub', style: { fontSize: '12px' } }, 'JPG / PNG · maks 8 MB · bisa juga Ctrl+V')
                          );
                          return posterZone;
                        })(),
                    previewJob?.requirements?.length
                      ? h('div', { className: 'notice-bar', style: { marginTop: '10px', marginBottom: 0 } },
                          `Terdeteksi ${previewJob.requirements.length} syarat: ${previewJob.requirements.slice(0, 5).map((r) => r.keyword).join(', ')}`)
                      : null
                  )
                )
              )
            );
            return acc;
          })()
        )
      : null;

    const submitBtn = h(
      'button',
      {
        type: 'button',
        className: 'btn btn-primary',
        disabled: !canSubmit,
        style: { width: '100%', marginTop: '20px' },
        onClick: startOptimize,
      },
      ji.rawText?.trim() || ji.imageBase64 ? 'Optimalkan & Cocokkan dengan Lowongan' : 'Optimalkan CV Sekarang',
      icon(ArrowRight, 16)
    );

    const updateSubmitBtn = () => {
      const cq = getState().quickInput;
      const ok = isUpload
        ? Boolean(getState().cvFile && !uploadLoading && !getState().cvFile.isNotCv)
        : Boolean(
            cq.name.trim() &&
              (cq.mode !== 'form'
                ? cq.freeText.trim().length >= 40 && !detectIsCvContent(cq.freeText).isNotCv
                : cq.experiences.some((e) => e.title.trim()) ||
                  cq.projects.some((p) => p.name.trim()) ||
                  cq.educations.some((ed) => ed.degree.trim() || ed.school.trim()))
          );
      submitBtn.disabled = !ok;
    };

    const el = h(
      'div',
      { className: 'main-col' },
      hasSavedResult
        ? h(
            'div',
            { className: 'resume-banner stagger-1' },
            h('div', {},
              h('strong', {}, `Sesi terakhir: ${cur.result.cv.name}`),
              cur.updatedAt ? h('span', { style: { color: 'var(--ink-3)', marginLeft: '8px', fontSize: '12.5px' } }, relativeTimeID(cur.updatedAt)) : null
            ),
            h('div', { style: { display: 'flex', gap: '8px' } },
              h('button', { type: 'button', className: 'btn btn-outline btn-sm', onClick: () => go('studio') }, 'Buka Studio'),
              h('button', {
                type: 'button',
                className: 'btn-ghost',
                style: { fontSize: '13px', height: '36px' },
                onClick: async () => { await resetSession(); render(); },
              }, 'Mulai baru')
            )
          )
        : null,

      h('h1', { className: 'landing-title stagger-1', tabIndex: -1 }, 'Ubah CV biasa jadi CV standar HRD yang siap lolos ATS.'),
      h('p', { className: 'step-sub stagger-1', style: { marginBottom: '20px' } }, 'Upload CV yang ada atau mulai dari nol, lalu sesuaikan langsung dengan lowongan yang kamu incar.'),

      modeTabs,
      isUpload ? uploadPanel : scratchPanel,
      controlsSection,
      submitBtn
    );

    if (hasRenderedOnce) {
      el.querySelectorAll('.stagger-1, .stagger-2, .stagger-3').forEach((n) => {
        n.classList.remove('stagger-1', 'stagger-2', 'stagger-3');
      });
    }
    hasRenderedOnce = true;
    prevIntakeMode = cur.intakeMode;
    prevQuickMode = q.mode;
    prevShowControls = showControls;

    root.replaceChildren(el);
  };

  const onPaste = async (e) => {
    const file = e.clipboardData?.files?.[0];
    if (!file) return;
    e.preventDefault();
    if (getState().jobInput?.open && file.type.startsWith('image/')) {
      await handleJobImage(file);
      return;
    }
    uploadLoading = true;
    uploadError = null;
    render();
    try {
      const res = await processUploadedCvFile(file, setState, getState);
      uploadError = res.error;
    } catch {
      uploadError = 'Gagal membaca file dari clipboard.';
    } finally {
      uploadLoading = false;
      render();
    }
  };

  let lastCvFile = getState().cvFile;
  const unsub = subscribe((nextState) => {
    if (nextState.step === 'intake' && nextState.cvFile !== lastCvFile) {
      lastCvFile = nextState.cvFile;
      render();
    }
  });

  window.addEventListener('paste', onPaste);
  render();
  return () => {
    unsub();
    window.removeEventListener('paste', onPaste);
  };
}
