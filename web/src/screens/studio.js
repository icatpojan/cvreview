import {
  ArrowLeft,
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  FileText,
  Layers,
  Plus,
  RotateCcw,
} from 'lucide';
import { h, icon } from '../core/dom.js';
import { apiExtractCV, apiParseJob, apiTailorStream, apiGeneratePrep } from '../core/api.js';
import { getCached, setCached } from '../core/cache.js';
import { computeAtsScore, estimatePageBudget, getBulletText } from '../scoring/ats.js';
import { evaluateRequirements, interpretMatchScore } from '../scoring/match.js';
import { applyTailorPatch, integrateMetricIntoBullet } from '../scoring/patch-applier.js';
import {
  extractProfileLocally,
  parseJobLocally,
  runFallbackTailor,
  buildFallbackPrepPack,
} from '../scoring/fallback-engine.js';
import { renderCvHtml } from '../render/html.js';
import { countPlaceholders } from '../render/templates.js';
import { exportCvPdf } from '../render/pdf.js';
import { exportCvDocx } from '../render/docx.js';
import { openPhotoEditor } from '../components/photo-editor.js';
import { showToast } from '../components/toast.js';
import { animateRemove, setHiddenAnimated } from '../core/motion.js';

const STATUS_BADGE = {
  match: { label: 'Cocok', cls: 'badge-good' },
  hidden_confirmed: { label: 'Cocok', cls: 'badge-good' },
  transferable: { label: 'Serumpun', cls: 'badge-warn' },
  partial: { label: 'Kurang level', cls: 'badge-warn' },
  hidden: { label: 'Perlu konfirmasi', cls: 'badge-info' },
  gap: { label: 'Belum ada', cls: 'badge-bad' },
};

const SECTION_LABELS = {
  summary: 'Ringkasan Profesional',
  skillGroups: 'Keahlian & Tools',
  experiences: 'Pengalaman Kerja',
  projects: 'Proyek & Portofolio',
  educations: 'Pendidikan',
  certifications: 'Sertifikasi',
  customSections: 'Organisasi & Prestasi',
  languages: 'Bahasa',
};

function createRadialGauge(value, label, subtext, tone = 'accent') {
  const r = 24;
  const circ = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const offset = circ - (pct / 100) * circ;
  const ns = 'http://www.w3.org/2000/svg';

  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'score-ring');
  svg.setAttribute('viewBox', '0 0 58 58');

  const bg = document.createElementNS(ns, 'circle');
  bg.setAttribute('class', 'score-ring-bg');
  bg.setAttribute('cx', '29');
  bg.setAttribute('cy', '29');
  bg.setAttribute('r', String(r));

  const fg = document.createElementNS(ns, 'circle');
  fg.setAttribute('class', `score-ring-fg ${tone}`);
  fg.setAttribute('cx', '29');
  fg.setAttribute('cy', '29');
  fg.setAttribute('r', String(r));
  fg.setAttribute('stroke-dasharray', String(circ));
  fg.setAttribute('stroke-dashoffset', String(offset));

  const txt = document.createElementNS(ns, 'text');
  txt.setAttribute('class', 'score-ring-num');
  txt.setAttribute('x', '29');
  txt.setAttribute('y', '29');
  txt.textContent = String(pct);

  svg.append(bg, fg, txt);

  return h(
    'div',
    { className: 'score-gauge-box' },
    svg,
    h('div', {},
      h('div', { className: 'score-label' }, label),
      h('div', { className: 'score-delta', style: { color: tone === 'warn' ? 'var(--warn)' : 'var(--good)' } }, subtext)
    )
  );
}

function openMobileBottomSheet({ title, text, originalText, onSave }) {
  const modalRoot = document.getElementById('modal-root');
  if (!modalRoot) return;
  let current = text || '';

  const close = () => animateRemove(backdrop);
  const counterEl = h('span', { className: 'word-counter' });
  const updateCounter = (val) => {
    const wc = val.trim().split(/\s+/).filter(Boolean).length;
    counterEl.textContent = `${wc}/20 kata`;
    counterEl.classList.toggle('over', wc > 24);
  };

  const ta = h('textarea', {
    className: 'textarea',
    style: { minHeight: '110px', marginTop: '8px' },
    value: current,
    onInput: (e) => {
      current = e.target.value;
      updateCounter(current);
    },
  });
  updateCounter(current);

  const backdrop = h(
    'div',
    {
      className: 'sheet-backdrop',
      role: 'dialog',
      'aria-modal': 'true',
      onClick: (e) => { if (e.target === backdrop) close(); },
    },
    h(
      'div',
      { className: 'sheet-card' },
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
        h('strong', { style: { fontSize: '15px' } }, title),
        counterEl
      ),
      ta,
      originalText && originalText !== text
        ? h('div', { style: { marginTop: '8px', fontSize: '12px', color: 'var(--ink-2)' } },
            'Asli: ',
            h('span', { style: { fontStyle: 'italic' } }, originalText)
          )
        : null,
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px', gap: '8px' } },
        originalText && originalText !== text
          ? h('button', {
              type: 'button',
              className: 'btn btn-ghost btn-sm',
              onClick: () => {
                onSave(originalText);
                close();
              },
            }, icon(RotateCcw, 13), 'Pakai Asli')
          : h('span'),
        h('div', { style: { display: 'flex', gap: '8px' } },
          h('button', { type: 'button', className: 'btn btn-ghost btn-sm', onClick: close }, 'Batal'),
          h('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            onClick: () => {
              onSave(current.trim());
              close();
            },
          }, 'Simpan')
        )
      )
    )
  );
  modalRoot.appendChild(backdrop);
  ta.focus();
}

function openDonationModal() {
  const modalRoot = document.getElementById('modal-root');
  if (!modalRoot) return;
  const close = () => {
    window.removeEventListener('keydown', onKey);
    animateRemove(backdrop);
  };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  window.addEventListener('keydown', onKey);

  const backdrop = h(
    'div',
    {
      className: 'modal-backdrop',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': 'Dukungan aplikasi',
      onClick: (e) => { if (e.target === backdrop) close(); },
    },
    h(
      'div',
      { className: 'modal-card', style: { textAlign: 'center', maxWidth: '400px' } },
      h('h2', { className: 'modal-title' }, 'CV berhasil diunduh'),
      h('p', { style: { fontSize: '13.5px', color: 'var(--ink-2)', margin: '0 0 14px' } },
        'Jika aplikasi ini membantumu, kamu bisa beri dukungan seikhlasnya untuk biaya server & AI. Jika tidak, tinggal tutup saja.'
      ),
      h('img', {
        src: '/donasi.jpeg',
        alt: 'QR Dukungan CVHelper',
        style: {
          width: '100%',
          maxWidth: '280px',
          borderRadius: '8px',
          border: '1px solid var(--border)',
          display: 'block',
          margin: '0 auto 14px',
        },
      }),
      h('div', { className: 'modal-footer', style: { justifyContent: 'center' } },
        h('button', { type: 'button', className: 'btn btn-primary', style: { minWidth: '140px' }, onClick: close }, 'Tutup')
      )
    )
  );
  modalRoot.appendChild(backdrop);
}

function openAddProjectModal(onAdd) {
  const modalRoot = document.getElementById('modal-root');
  if (!modalRoot) return;
  const form = { name: '', tech: '', link: '', bullet: '' };
  const close = () => animateRemove(backdrop);

  const backdrop = h(
    'div',
    {
      className: 'modal-backdrop',
      role: 'dialog',
      'aria-modal': 'true',
      onClick: (e) => { if (e.target === backdrop) close(); },
    },
    h(
      'div',
      { className: 'modal-card' },
      h('h2', { className: 'modal-title' }, 'Tambah Proyek / Portofolio'),
      h('div', { className: 'field' },
        h('label', { className: 'field-label' }, 'Nama proyek *'),
        h('input', { className: 'input', placeholder: 'KasirCloud POS', onInput: (e) => { form.name = e.target.value; } })
      ),
      h('div', { className: 'field' },
        h('label', { className: 'field-label' }, 'Tools / Tech Stack (pisahkan koma)'),
        h('input', { className: 'input', placeholder: 'Laravel, Vue, MySQL', onInput: (e) => { form.tech = e.target.value; } })
      ),
      h('div', { className: 'field' },
        h('label', { className: 'field-label' }, 'Link GitHub / Demo (opsional)'),
        h('input', { className: 'input', placeholder: 'github.com/username/proyek', onInput: (e) => { form.link = e.target.value; } })
      ),
      h('div', { className: 'field' },
        h('label', { className: 'field-label' }, 'Apa yang dibangun & dampaknya *'),
        h('textarea', { className: 'textarea', style: { minHeight: '84px' }, placeholder: 'Membangun aplikasi POS web untuk 5 toko UMKM, memangkas waktu rekap harian 60%.', onInput: (e) => { form.bullet = e.target.value; } })
      ),
      h('div', { className: 'modal-footer' },
        h('button', { type: 'button', className: 'btn btn-ghost', onClick: close }, 'Batal'),
        h('button', {
          type: 'button',
          className: 'btn btn-primary',
          onClick: () => {
            if (!form.name.trim()) return;
            onAdd(form);
            close();
          },
        }, 'Tambahkan')
      )
    )
  );
  modalRoot.appendChild(backdrop);
}

export function mountStudio(root, { getState, setState, go }) {
  const controller = new AbortController();
  let streaming = !getState().result;
  let stageLabel = 'Menyiapkan CV kamu...';
  let progressPct = 10;
  let progressTimer = null;
  let exportingPdf = false;
  let exportingDocx = false;
  let sectionMenuOpen = false;
  let prepLoadedFromAi = false;
  let loadingPrep = false;
  let resizeObs = null;

  const setProgress = (pct, label) => {
    progressPct = Math.max(progressPct, Math.min(99, Math.round(pct)));
    if (label) stageLabel = label;
    const pctEl = root.querySelector('#studio-overlay-pct');
    const fillEl = root.querySelector('#studio-overlay-fill');
    const titleEl = root.querySelector('#studio-overlay-title');
    if (pctEl) pctEl.textContent = `${progressPct}%`;
    if (fillEl) fillEl.style.width = `${progressPct}%`;
    if (titleEl && label) titleEl.textContent = label;
  };

  const recalcScores = (nextCv, nextPrefs = getState().prefs) => {
    const cur = getState();
    const atsAfter = computeAtsScore({
      profile: nextCv,
      job: cur.job,
      isRenderedTemplate: true,
      lang: nextPrefs.lang,
      withPhoto: nextPrefs.withPhoto,
      field: nextPrefs.field,
    });
    let match = cur.scores.match;
    let requirements = cur.result?.requirements || [];
    if (cur.job?.requirements?.length) {
      const evalRes = evaluateRequirements(nextCv, cur.job);
      match = {
        before: cur.scores.match?.before ?? evalRes.score,
        after: evalRes.score,
      };
      requirements = evalRes.items;
    }
    setState({
      prefs: nextPrefs,
      result: { ...cur.result, cv: nextCv, requirements },
      scores: {
        ats: {
          ...cur.scores.ats,
          after: atsAfter.total,
          breakdownAfter: atsAfter,
        },
        match,
      },
    });
  };

  const flashAndScrollBullet = (bulletId) => {
    if (!bulletId) return;
    setState({ ui: { ...getState().ui, flashBulletId: bulletId } });
    render();
    requestAnimationFrame(() => {
      const target = root.querySelector(`[data-bullet-id="${bulletId}"]`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    setTimeout(() => {
      if (getState().ui.flashBulletId === bulletId) {
        setState({ ui: { ...getState().ui, flashBulletId: null } });
        render();
      }
    }, 950);
  };

  const revertBullet = (bulletId) => {
    const cur = getState();
    const nextCv = structuredClone(cur.result.cv);
    let reverted = false;
    const scan = (list) => {
      for (const item of list || []) {
        for (const b of item.bullets || []) {
          if (b.id === bulletId && b.originalText) {
            b.text = b.originalText;
            b.modifiedByAi = false;
            reverted = true;
          }
        }
      }
    };
    scan(nextCv.experiences);
    scan(nextCv.projects);
    if (reverted) {
      recalcScores(nextCv);
      flashAndScrollBullet(bulletId);
      showToast('Kalimat dikembalikan ke versi asli.');
    }
  };

  const applyAnswer = (q, value) => {
    const cur = getState();
    const nextCv = structuredClone(cur.result.cv);
    let updatedBulletId = null;

    if (q.unlistedSkills?.length) {
      if (/tambahkan/i.test(value)) {
        if (!nextCv.skillGroups?.length) {
          nextCv.skillGroups = [{ id: 'sg_0', category: 'Keahlian & Tools', items: [] }];
        }
        const existing = new Set(nextCv.skillGroups.flatMap((g) => g.items).map((s) => s.toLowerCase()));
        const toAdd = q.unlistedSkills.filter((s) => !existing.has(s.toLowerCase()));
        nextCv.skillGroups[0].items.push(...toAdd);
        showToast(`${toAdd.join(', ')} ditambahkan ke Keahlian.`);
      }
    } else if (q.skill) {
      if (/ya/i.test(value)) {
        if (!nextCv.skillGroups?.length) {
          nextCv.skillGroups = [{ id: 'sg_0', category: 'Keahlian & Tools', items: [] }];
        }
        const exists = nextCv.skillGroups.some((g) =>
          g.items.some((s) => s.toLowerCase() === q.skill.toLowerCase())
        );
        if (!exists) {
          nextCv.skillGroups[0].items.unshift(q.skill);
        }
        showToast(`${q.skill} ditambahkan ke daftar keahlian.`);
      } else {
        showToast(`${q.skill} ditandai untuk dipelajari di tab Persiapan.`);
      }
    } else if (q.bulletId) {
      const scan = (list) => {
        for (const item of list || []) {
          for (const b of item.bullets || []) {
            if (b.id === q.bulletId) {
              b.text = integrateMetricIntoBullet(getBulletText(b), value, q.tpl);
              b.modifiedByAi = true;
              updatedBulletId = b.id;
            }
          }
        }
      };
      scan(nextCv.experiences);
      scan(nextCv.projects);
      if (updatedBulletId) showToast('Angka berhasil disisipkan ke kalimat.');
    }

    setState({ answers: { ...cur.answers, [q.id]: value } });
    recalcScores(nextCv);
    if (updatedBulletId) flashAndScrollBullet(updatedBulletId);
    else render();
  };

  const runPipeline = async () => {
    streaming = true;
    progressPct = 12;
    stageLabel = 'Menyiapkan CV kamu...';
    render();
    clearInterval(progressTimer);
    progressTimer = setInterval(() => {
      if (!streaming) { clearInterval(progressTimer); return; }
      if (progressPct < 92) {
        const step = progressPct < 55 ? 4 : progressPct < 80 ? 2 : 1;
        setProgress(progressPct + step);
      }
    }, 450);

    const cur = getState();
    let usedFallback = false;
    let fallbackReason = '';
    let profile = cur.profile;
    let job = cur.job;

    const rawCvText = cur.hasCv
      ? cur.cvFile?.text || ''
      : cur.quickInput?.mode === 'freeform'
        ? [cur.quickInput.name, cur.quickInput.email, cur.quickInput.phone, cur.quickInput.location, cur.quickInput.freeText].filter(Boolean).join('\n')
        : '';

    const hasJobInput = Boolean(cur.jobInput?.rawText?.trim() || cur.jobInput?.imageBase64);

    // 1. Extract CV (skip AI if local parser already succeeded, or use SHA-256 cache)
    const extractTask = (async () => {
      if (profile) return profile;
      const cacheKey = rawCvText || cur.cvFile?.base64?.slice(0, 2000) || '';
      if (cacheKey) {
        const cached = await getCached('extract', cacheKey);
        if (cached) return cached;
      }
      try {
        if (cur.hasCv && cur.cvFile?.base64) {
          const res = await apiExtractCV({ file_base64: cur.cvFile.base64, mime: cur.cvFile.type }, controller.signal);
          if (res?.is_cv === false) {
            const notCvErr = new Error('Dokumen ini sepertinya bukan CV atau tidak berkaitan dengan profil karier.');
            notCvErr.code = 'NOT_A_CV';
            throw notCvErr;
          }
          if (cacheKey) await setCached('extract', cacheKey, res);
          return res;
        }
        if (rawCvText.trim().length > 20 && cur.quickInput?.mode === 'freeform') {
          const res = await apiExtractCV({ text: rawCvText }, controller.signal);
          if (res && (res.experiences?.length || res.projects?.length || res.educations?.length)) {
            if (cacheKey) await setCached('extract', cacheKey, res);
            return res;
          }
        }
      } catch {
        usedFallback = true;
      }
      return extractProfileLocally(rawCvText, cur.hasCv ? null : cur.quickInput, cur.prefs);
    })();

    // 2. Parse Job (with SHA-256 cache)
    const jobTask = (async () => {
      if (!hasJobInput) return null;
      const jKey = cur.jobInput.rawText || cur.jobInput.imageBase64?.slice(0, 1500) || '';
      if (jKey) {
        const cachedJob = await getCached('job', jKey);
        if (cachedJob) return cachedJob;
      }
      try {
        const payload = cur.jobInput.imageBase64
          ? { image_base64: cur.jobInput.imageBase64 }
          : cur.jobInput.url
            ? { url: cur.jobInput.url, text: cur.jobInput.rawText }
            : { text: cur.jobInput.rawText };
        const res = await apiParseJob(payload, controller.signal);
        if (jKey) await setCached('job', jKey, res);
        return res;
      } catch {
        usedFallback = true;
        return parseJobLocally(cur.jobInput.rawText);
      }
    })();

    try {
      [profile, job] = await Promise.all([extractTask, jobTask]);
      if (controller.signal.aborted) return;

      // Show initial unpatched CV on canvas immediately during tailor streaming
      setProgress(42, 'Merapikan isi CV...');
      setState({ profile, job });
      render();

      let tailorResult = null;
      const tailorKey = JSON.stringify({ p: profile, j: job, l: cur.prefs.lang, f: cur.prefs.field });
      const cachedPatch = await getCached('tailor', tailorKey);

      if (cachedPatch) {
        setProgress(90, 'Memuat hasil tersimpan...');
        tailorResult = applyTailorPatch(profile, cachedPatch, { job, prefs: cur.prefs });
      } else if (!usedFallback) {
        try {
          const patch = await apiTailorStream(
            { profile, job, prefs: cur.prefs },
            (evt) => {
              if (evt.type === 'stage' && evt.label) {
                setProgress(58, evt.label);
              }
            },
            controller.signal
          );
          if (patch && (patch.h || patch.s || patch.p)) {
            await setCached('tailor', tailorKey, patch);
            tailorResult = applyTailorPatch(profile, patch, { job, prefs: cur.prefs });
          }
        } catch (err) {
          console.warn('[CVHelper AI fallback]', err);
          usedFallback = true;
          fallbackReason = err?.message || 'Worker AI tidak terjangkau';
        }
      }

      if (!tailorResult) {
        usedFallback = true;
        tailorResult = runFallbackTailor({ profile, job, prefs: cur.prefs });
      }

      if (controller.signal.aborted) return;

      const atsBefore = computeAtsScore({
        rawText: rawCvText,
        profile,
        structure: cur.cvFile?.structure || null,
        job,
        isRenderedTemplate: false,
        lang: cur.prefs.lang,
        withPhoto: cur.prefs.withPhoto,
        field: cur.prefs.field,
      });

      const atsAfter = computeAtsScore({
        profile: tailorResult.cv,
        job,
        isRenderedTemplate: true,
        lang: cur.prefs.lang,
        withPhoto: cur.prefs.withPhoto,
        field: cur.prefs.field,
      });

      let matchScores = null;
      let requirements = tailorResult.requirements || [];
      if (job?.requirements?.length) {
        const beforeMatch = evaluateRequirements(profile, job);
        const afterMatch = evaluateRequirements(tailorResult.cv, job);
        matchScores = { before: beforeMatch.score, after: afterMatch.score };
        requirements = afterMatch.items;
      }

      const prep = buildFallbackPrepPack(tailorResult.cv, job, requirements);

      // Auto-fit: keep 1-page CVs on 1 page (if slight overflow) and cap rich CVs at max 2 pages
      const normalBudget = estimatePageBudget(tailorResult.cv, 'normal');
      const autoDensity = (normalBudget.pages > 2 || normalBudget.status === 'slight_overflow') ? 'compact' : 'normal';

      clearInterval(progressTimer);
      streaming = false;
      setState({
        profile,
        job,
        usedFallback,
        fallbackReason,
        prefs: { ...cur.prefs, density: autoDensity },
        result: { ...tailorResult, requirements },
        scores: {
          ats: {
            before: atsBefore.total,
            after: atsAfter.total,
            breakdownBefore: atsBefore,
            breakdownAfter: atsAfter,
          },
          match: matchScores,
        },
        prep,
      });
      render();
    } catch (err) {
      clearInterval(progressTimer);
      if (controller.signal.aborted) return;
      streaming = false;
      showToast(err?.code === 'NOT_A_CV' ? err.message : 'Gagal memproses CV. Kembali ke input.');
      go('intake');
    }
  };

  const maybeFetchAiPrep = async () => {
    const cur = getState();
    if (prepLoadedFromAi || loadingPrep || cur.usedFallback) return;
    loadingPrep = true;
    render();
    try {
      const aiPrepRaw = await apiGeneratePrep({
        profile: cur.result.cv,
        job: cur.job,
        gaps: (cur.result.requirements || []).filter((r) => r.status !== 'match'),
      });
      const aiPrep = Array.isArray(aiPrepRaw) ? aiPrepRaw[0] : aiPrepRaw;
      if (aiPrep && typeof aiPrep === 'object') {
        setState({ prep: aiPrep });
        prepLoadedFromAi = true;
      }
    } catch {
      // keep fallback prep
    } finally {
      loadingPrep = false;
      render();
    }
  };

  const updatePaperScale = () => {
    const outer = root.querySelector('.paper-scale-outer');
    const inner = root.querySelector('.paper-scale-inner');
    if (!outer || !inner) return;
    const avail = outer.clientWidth;
    const scale = Math.min(1, avail / 760);
    inner.style.transform = `scale(${scale})`;
    const paper = inner.querySelector('.cv-paper');
    if (paper) {
      outer.style.height = `${Math.round(paper.offsetHeight * scale)}px`;
    }
  };

  const render = () => {
    const cur = getState();
    const cv = cur.ui.compareOriginal && cur.profile ? cur.profile : (cur.result?.cv || cur.profile);
    if (!cv && !streaming) {
      go('intake', { replace: true });
      return;
    }

    const placeholders = cv ? countPlaceholders(cv) : 0;
    const hasMatch = cur.scores.match !== null && cur.scores.match !== undefined;
    const activeTab = cur.ui.tab || 'suggestions';
    const mobilePane = cur.ui.mobilePane || 'cv';
    const budget = cv ? estimatePageBudget(cv, cur.prefs.density) : null;

    const photoInputId = 'studio-photo-input';
    const hiddenPhotoInput = h('input', {
      id: photoInputId,
      type: 'file',
      accept: 'image/jpeg,image/png,image/webp',
      className: 'sr-only',
      onChange: async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f) return;
        const edited = await openPhotoEditor(f);
        if (edited) {
          setState({ photo: edited, prefs: { ...getState().prefs, withPhoto: true } });
          render();
        }
      },
    });

    // Section Manager Popover
    const defaultOrder = ['summary', 'skillGroups', 'experiences', 'projects', 'educations', 'certifications', 'customSections', 'languages'];
    const order = cv?.sectionOrder?.length ? cv.sectionOrder : defaultOrder;
    const hiddenSet = new Set(cv?.hiddenSections || []);

    const moveSection = (idx, dir) => {
      const next = structuredClone(cur.result.cv);
      const arr = next.sectionOrder?.length ? [...next.sectionOrder] : [...defaultOrder];
      const swapIdx = idx + dir;
      if (swapIdx < 0 || swapIdx >= arr.length) return;
      [arr[idx], arr[swapIdx]] = [arr[swapIdx], arr[idx]];
      next.sectionOrder = arr;
      recalcScores(next);
      render();
    };

    const toggleSectionVis = (key) => {
      const next = structuredClone(cur.result.cv);
      const set = new Set(next.hiddenSections || []);
      if (set.has(key)) set.delete(key);
      else set.add(key);
      next.hiddenSections = [...set];
      recalcScores(next);
      render();
    };

    const toolbar = h(
      'div',
      { className: 'preview-toolbar' },
      h(
        'div',
        { className: 'preview-toolbar-group' },
        h('button', {
          type: 'button',
          className: 'btn btn-ghost btn-sm',
          onClick: () => go('intake'),
        }, icon(ArrowLeft, 14), 'Input'),
        h(
          'div',
          { className: 'segmented' },
          ...[
            { id: 'modern', label: 'Modern' },
            { id: 'classic', label: 'Klasik' },
            { id: 'tech', label: 'Tech' },
          ].map((t) =>
            h('button', {
              type: 'button',
              className: `segmented-btn ${cur.prefs.template === t.id ? 'active' : ''}`,
              onClick: () => {
                recalcScores(cur.result?.cv || cv, { ...cur.prefs, template: t.id });
                render();
              },
            }, t.label)
          )
        ),
        h(
          'div',
          { className: 'segmented' },
          h('button', {
            type: 'button',
            className: `segmented-btn ${cur.prefs.lang === 'id' ? 'active' : ''}`,
            onClick: () => {
              if (cur.prefs.lang === 'id' && !cur.usedFallback) return;
              const nextPrefs = { ...cur.prefs, lang: 'id' };
              recalcScores(cur.result?.cv || cv, nextPrefs);
              setState({ result: null, usedFallback: false });
              runPipeline();
            },
          }, 'ID'),
          h('button', {
            type: 'button',
            className: `segmented-btn ${cur.prefs.lang === 'en' ? 'active' : ''}`,
            onClick: () => {
              if (cur.prefs.lang === 'en' && !cur.usedFallback) return;
              const nextPrefs = { ...cur.prefs, lang: 'en' };
              recalcScores(cur.result?.cv || cv, nextPrefs);
              setState({ result: null, usedFallback: false });
              runPipeline();
            },
          }, 'EN')
        ),
        h(
          'div',
          { className: 'segmented' },
          h('button', {
            type: 'button',
            className: `segmented-btn ${!cur.prefs.withPhoto ? 'active' : ''}`,
            onClick: () => { recalcScores(cur.result?.cv || cv, { ...cur.prefs, withPhoto: false }); render(); },
          }, 'Tanpa foto'),
          h('button', {
            type: 'button',
            className: `segmented-btn ${cur.prefs.withPhoto ? 'active' : ''}`,
            onClick: () => {
              if (!cur.photo) hiddenPhotoInput.click();
              else { recalcScores(cur.result?.cv || cv, { ...cur.prefs, withPhoto: true }); render(); }
            },
          }, 'Foto')
        ),
        cur.prefs.withPhoto
          ? h('label', { htmlFor: photoInputId, className: 'btn btn-outline btn-sm', style: { cursor: 'pointer' } },
              icon(Camera, 13), cur.photo ? 'Ganti' : 'Upload')
          : null,
        hiddenPhotoInput
      ),

      h(
        'div',
        { className: 'preview-toolbar-group' },
        h(
          'div',
          { className: 'popover-wrap' },
          h('button', {
            type: 'button',
            className: 'btn btn-outline btn-sm',
            onClick: () => { sectionMenuOpen = !sectionMenuOpen; render(); },
          }, icon(Layers, 14), 'Section'),
          cur.result?.cv
            ? h(
                'div',
                { className: `popover-menu ${sectionMenuOpen ? 'open' : ''}`, 'aria-hidden': String(!sectionMenuOpen) },
                h('div', { style: { fontSize: '12px', fontWeight: 600, marginBottom: '8px', color: 'var(--ink-2)' } }, 'Urutan & Tampilan Section'),
                ...order.map((key, idx) =>
                  h(
                    'div',
                    { className: 'sec-mgr-row' },
                    h('span', {}, SECTION_LABELS[key] || key),
                    h('div', { style: { display: 'flex', gap: '4px' } },
                      h('button', { type: 'button', className: 'btn-ghost', style: { height: '24px', padding: '0 4px' }, disabled: idx === 0, onClick: () => moveSection(idx, -1) }, icon(ChevronUp, 13)),
                      h('button', { type: 'button', className: 'btn-ghost', style: { height: '24px', padding: '0 4px' }, disabled: idx === order.length - 1, onClick: () => moveSection(idx, 1) }, icon(ChevronDown, 13)),
                      h('button', { type: 'button', className: 'btn-ghost', style: { height: '24px', padding: '0 4px' }, onClick: () => toggleSectionVis(key) },
                        icon(hiddenSet.has(key) ? EyeOff : Eye, 13)
                      )
                    )
                  )
                ),
                h('button', {
                  type: 'button',
                  className: 'btn btn-outline btn-sm',
                  style: { width: '100%', marginTop: '10px' },
                  onClick: () => {
                    sectionMenuOpen = false;
                    openAddProjectModal((form) => {
                      const next = structuredClone(cur.result.cv);
                      if (!next.projects) next.projects = [];
                      next.projects.push({
                        id: `prj_${next.projects.length}`,
                        name: form.name.trim(),
                        role: '',
                        date: String(new Date().getFullYear()),
                        tech: form.tech.split(/[·,;]/).map((s) => s.trim()).filter(Boolean),
                        links: form.link ? [{ label: form.link.includes('github') ? 'GitHub' : 'Link', url: form.link.trim() }] : [],
                        bullets: form.bullet.trim() ? [{ id: `p${next.projects.length}b0`, text: form.bullet.trim(), originalText: form.bullet.trim(), quality: 'L2', locked: false, modifiedByAi: false }] : [],
                      });
                      recalcScores(next);
                      render();
                      showToast('Proyek ditambahkan.');
                    });
                  },
                }, icon(Plus, 13), 'Tambah Proyek')
              )
            : null
        ),
        cur.profile && cur.result?.cv
          ? h('button', {
              type: 'button',
              className: `btn btn-sm ${cur.ui.compareOriginal ? 'btn-primary' : 'btn-outline'}`,
              onClick: () => {
                setState({ ui: { ...cur.ui, compareOriginal: !cur.ui.compareOriginal } });
                render();
              },
            }, cur.ui.compareOriginal ? 'Lihat Hasil Baru' : 'Intip CV Asli')
          : null
      )
    );

    const detectOrigLang = (prof) => {
      if (!prof) return cur.prefs.lang;
      const sample = [prof.summary || '', ...(prof.experiences || []).flatMap((e) => (e.bullets || []).map((b) => getBulletText(b)))].join(' ').toLowerCase();
      const enHits = (sample.match(/\b(with|and|the|for|using|reducing|improving|managed|developed|built|processed)\b/g) || []).length;
      const idHits = (sample.match(/\b(dengan|dan|untuk|menggunakan|memangkas|meningkatkan|mengelola|membangun)\b/g) || []).length;
      return enHits > idHits + 1 ? 'en' : 'id';
    };

    const renderPrefs = cur.ui.compareOriginal && cur.profile
      ? { ...cur.prefs, lang: detectOrigLang(cur.profile) }
      : cur.prefs;

    const paperNode = cv
      ? renderCvHtml({
          cv,
          prefs: renderPrefs,
          photo: cur.photo,
          flashBulletId: cur.ui.flashBulletId,
          onRevertBullet: cur.ui.compareOriginal ? null : revertBullet,
          onOpenMobileEditor: cur.ui.compareOriginal ? null : openMobileBottomSheet,
          onUpdateCv: (nextCv) => {
            if (cur.ui.compareOriginal) return;
            recalcScores(nextCv);
            render();
          },
        })
      : h('div', { className: 'cv-paper' }, 'Memuat CV...');

    if (streaming) paperNode.classList.add('streaming');

    const canvasWrap = h(
      'div',
      { className: 'studio-canvas' },
      h(
        'div',
        { className: `studio-overlay ${streaming ? '' : 'is-hidden'}`, role: 'status', 'aria-live': 'polite', 'aria-hidden': String(!streaming) },
        h(
          'div',
          { className: 'studio-overlay-card' },
          h(
            'div',
            { className: 'studio-overlay-head' },
            h(
              'div',
              { style: { display: 'flex', alignItems: 'center', gap: '12px' } },
              h('span', { className: 'spinner', style: { width: '16px', height: '16px', flexShrink: 0 } }),
              h('div', {},
                h('div', { id: 'studio-overlay-title', className: 'studio-overlay-title' }, stageLabel),
                h('div', { className: 'studio-overlay-sub' }, 'Mohon tunggu sebentar')
              )
            ),
            h('span', { id: 'studio-overlay-pct', className: 'studio-overlay-pct' }, `${progressPct}%`)
          ),
          h('div', { className: 'studio-overlay-track' },
            h('div', { id: 'studio-overlay-fill', className: 'studio-overlay-fill', style: { width: `${progressPct}%` } })
          )
        )
      ),
      budget
        ? h(
            'div',
            { className: 'page-fit-bar' },
            h('span', { style: { color: budget.pages > 2 ? 'var(--warn)' : 'var(--ink-2)' } },
              budget.pages <= 1
                ? `Pas 1 halaman A4 (${budget.lines}/${budget.maxOnePageLines} baris)`
                : budget.pages === 2
                  ? `Optimal 2 halaman A4 (${budget.lines}/${budget.maxTwoPageLines} baris)`
                  : `Melebihi 2 halaman (${budget.pages} hal · ${budget.lines} baris) — padatkan agar maksimal 2 halaman`
            ),
            h('button', {
              type: 'button',
              className: `btn btn-sm ${budget.pages > 2 ? 'btn-primary' : 'btn-outline'}`,
              onClick: () => {
                const nextDensity = cur.prefs.density === 'compact' ? 'normal' : 'compact';
                setState({ prefs: { ...cur.prefs, density: nextDensity } });
                render();
              },
            }, cur.prefs.density === 'compact' ? 'Spasi Lega' : budget.pages > 2 ? 'Padatkan ke 2 Halaman' : 'Padat (Maks 2 Hal)')
          )
        : null,
      h('div', { className: 'paper-scale-outer' },
        h('div', { className: 'paper-scale-inner' }, paperNode)
      )
    );

    // Side panel content
    const renderSuggestions = () => {
      const questions = (cur.result?.questions || []).filter((q) => !cur.answers[q.id]);
      const issues = cur.scores.ats.breakdownAfter?.issues || [];
      if (!questions.length && !issues.length) {
        return h('div', { className: 'action-card' },
          h('div', { className: 'action-card-title' }, 'Semua saran utama sudah beres.'),
          h('div', { className: 'action-card-sub' }, 'Klik langsung teks di kertas CV untuk mengedit atau tekan "Asli" pada poin yang ingin dikembalikan.')
        );
      }
      return h(
        'div',
        {},
        ...questions.slice(0, 5).map((q) => {
          let customInput = null;
          const hasCustomOpt = (q.options || []).includes('Isi sendiri');
          return h(
            'div',
            { className: 'action-card' },
            h('div', { className: 'action-card-title' }, q.text),
            h('div', { className: 'chip-row' },
              ...(q.options || []).map((opt) =>
                opt === 'Isi sendiri'
                  ? h('button', {
                      type: 'button',
                      className: 'chip',
                      onClick: () => {
                        if (customInput) {
                          setHiddenAnimated(customInput, false);
                          customInput.querySelector('input')?.focus();
                        }
                      },
                    }, opt)
                  : h('button', {
                      type: 'button',
                      className: 'chip',
                      onClick: () => applyAnswer(q, opt),
                    }, opt)
              )
            ),
            hasCustomOpt
              ? (customInput = h(
                  'div',
                  { hidden: true, style: { display: 'flex', gap: '6px', marginTop: '8px' } },
                  h('input', {
                    className: 'input',
                    style: { height: '34px', fontSize: '13px' },
                    placeholder: 'Misal: 35% atau 12.000 pengguna',
                    onKeyDown: (e) => {
                      if (e.key === 'Enter' && e.target.value.trim()) applyAnswer(q, e.target.value.trim());
                    },
                  }),
                  h('button', {
                    type: 'button',
                    className: 'btn btn-primary btn-sm',
                    onClick: (e) => {
                      const inp = e.currentTarget.previousSibling;
                      if (inp.value.trim()) applyAnswer(q, inp.value.trim());
                    },
                  }, 'Simpan')
                ))
              : null
          );
        }),
        ...issues.slice(0, 4).map((iss) =>
          h('div', { className: 'action-card' },
            h('div', { className: 'action-card-title' }, iss.message),
            h('div', { className: 'action-card-sub' }, 'Periksa bagian terkait di kertas CV sebelah kiri.')
          )
        )
      );
    };

    const renderRequirements = () => {
      const reqs = cur.result?.requirements || [];
      if (!reqs.length) return null;
      const interp = interpretMatchScore(cur.scores.match?.after);
      return h(
        'div',
        {},
        interp
          ? h('div', { className: `notice-bar ${interp.tone === 'warn' || interp.tone === 'bad' ? 'warn' : ''}` },
              h('strong', {}, `${interp.label}: `), interp.advice)
          : null,
        ...reqs.map((r) => {
          const b = STATUS_BADGE[r.status] || STATUS_BADGE.gap;
          return h('div', { className: 'req-item' },
            h('div', { className: 'req-head' },
              h('span', {},
                h('strong', {}, r.keyword || r.text),
                r.type === 'must' ? h('span', { style: { fontSize: '11px', color: 'var(--ink-3)', marginLeft: '6px' } }, 'Wajib') : null
              ),
              h('span', { className: `badge ${b.cls}` }, b.label)
            ),
            r.note ? h('div', { className: 'req-note' }, r.note) : null
          );
        })
      );
    };

    const renderPrep = () => {
      if (loadingPrep) {
        return h('div', { className: 'action-card', style: { display: 'flex', alignItems: 'center', gap: '10px' } },
          h('span', { className: 'spinner' }), 'Menyusun rencana belajar & prediksi tes...'
        );
      }
      const prep = cur.prep;
      if (!prep) return null;
      return h(
        'div',
        {},
        prep.priorities?.length
          ? h('div', { className: 'action-card' },
              h('div', { className: 'action-card-title', style: { marginBottom: '8px' } }, 'Prioritas belajar sebelum tes'),
              ...prep.priorities.map((p) =>
                h('div', { style: { fontSize: '13px', marginBottom: '6px' } },
                  h('span', { className: `badge ${p.priority === 'P1' ? 'badge-bad' : 'badge-warn'}`, style: { marginRight: '6px' } }, p.priority),
                  h('strong', {}, p.topic),
                  h('span', { style: { color: 'var(--ink-2)' } }, ` — ${p.reason}`)
                )
              )
            )
          : null,
        prep.learningPlan?.length
          ? h('div', { className: 'action-card' },
              h('div', { className: 'action-card-title', style: { marginBottom: '8px' } }, 'Rencana persiapan singkat'),
              ...prep.learningPlan.map((step) =>
                h('div', { style: { fontSize: '13px', marginBottom: '6px' } },
                  h('strong', {}, `${step.day}: `), step.topic,
                  step.output ? h('div', { style: { fontSize: '12px', color: 'var(--ink-3)' } }, `Target: ${step.output}`) : null
                )
              )
            )
          : null,
        prep.cvDefense?.length
          ? h('div', { className: 'action-card' },
              h('div', { className: 'action-card-title', style: { marginBottom: '8px' } }, 'Bedah CV (siapkan jawaban klaim ini)'),
              ...prep.cvDefense.map((item) =>
                h('div', { style: { marginBottom: '8px', fontSize: '13px' } },
                  h('div', { style: { fontWeight: 500, marginBottom: '2px' } }, `"${item.claim.slice(0, 100)}..."`),
                  ...(item.questions || []).map((q) => h('div', { style: { color: 'var(--ink-2)', fontSize: '12.5px' } }, `• ${q}`))
                )
              )
            )
          : null
      );
    };

    const renderDiff = () => {
      const changes = cur.result?.changes || [];
      if (!changes.length) {
        return h('div', { className: 'action-card' },
          h('div', { className: 'action-card-title' }, 'Poin CV kamu sudah kuat dan dipertahankan utuh.'),
          h('div', { className: 'action-card-sub' }, 'Hanya struktur & format template yang dirapikan ke standar ATS.')
        );
      }
      return h('div', {},
        ...changes.map((c) =>
          h('div', { className: 'diff-row' },
            h('div', { className: 'diff-before' }, c.before),
            h('div', { className: 'diff-after' }, c.after),
            h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' } },
              c.reason ? h('span', { className: 'diff-reason' }, c.reason) : h('span'),
              c.bulletId
                ? h('button', { type: 'button', className: 'btn-ghost', style: { fontSize: '12px', height: 'auto', padding: 0 }, onClick: () => revertBullet(c.bulletId) }, 'Kembalikan asli')
                : null
            )
          )
        )
      );
    };

    const atsDelta = cur.scores.ats.after - cur.scores.ats.before;
    const matchDelta = hasMatch ? cur.scores.match.after - cur.scores.match.before : 0;

    const tabs = [
      { id: 'suggestions', label: 'Perbaikan' },
      ...(hasMatch ? [{ id: 'requirements', label: 'Syarat' }] : []),
      { id: 'prep', label: 'Persiapan' },
      { id: 'diff', label: 'Perubahan' },
    ];

    const panelBody = h('div', { className: 'panel-body' },
      activeTab === 'suggestions' ? renderSuggestions()
        : activeTab === 'requirements' ? renderRequirements()
        : activeTab === 'prep' ? renderPrep()
        : renderDiff()
    );

    const panelTabsEl = h(
      'div',
      { className: 'panel-tabs', role: 'tablist' },
      ...tabs.map((t) =>
        h('button', {
          type: 'button',
          role: 'tab',
          'aria-selected': String(activeTab === t.id),
          className: `panel-tab ${activeTab === t.id ? 'active' : ''}`,
          onClick: () => {
            setState({ ui: { ...getState().ui, tab: t.id } });
            panelTabsEl.querySelectorAll('.panel-tab').forEach((btn, idx) => {
              const isAct = tabs[idx]?.id === t.id;
              btn.classList.toggle('active', isAct);
              btn.setAttribute('aria-selected', String(isAct));
            });
            const latest = getState();
            panelBody.classList.remove('motion-enter');
            void panelBody.offsetWidth;
            panelBody.classList.add('motion-enter');
            panelBody.replaceChildren(
              t.id === 'suggestions' ? renderSuggestions()
                : t.id === 'requirements' ? renderRequirements()
                : t.id === 'prep' ? renderPrep()
                : renderDiff()
            );
            if (t.id === 'prep' && !prepLoadedFromAi && !loadingPrep && !latest.usedFallback) {
              maybeFetchAiPrep();
            }
          },
        }, t.label)
      )
    );

    const isMinimalCv = Boolean(
      cur.result?.cv &&
      (cur.result.cv.experiences?.length || 0) === 0 &&
      (cur.result.cv.projects?.length || 0) === 0
    );

    const sidePanel = h(
      'aside',
      { className: `side-panel ${mobilePane !== 'side' ? 'result-pane-hidden' : ''}` },
      isMinimalCv
        ? h(
            'div',
            { className: 'notice-bar bad' },
            h('div', {}, 'CV kamu masih sangat minim atau belum ada pengalaman/proyek. Tolong beritahu lebih banyak hal lagi tentang kamu agar hasilnya maksimal.'),
            h('button', {
              type: 'button',
              className: 'btn btn-outline btn-sm',
              style: { marginTop: '8px', background: 'var(--surface)' },
              onClick: () => go('intake'),
            }, 'Lengkapi data kamu')
          )
        : null,
      cur.usedFallback
        ? h('div', { className: 'notice-bar' },
            `Sedang memakai mode offline${cur.fallbackReason ? ` (${cur.fallbackReason})` : ''}. Format dan skor CV tetap tersedia.`)
        : null,

      h(
        'div',
        { className: 'score-action-head' },
        h(
          'div',
          { className: `score-row ${hasMatch ? '' : 'single'}` },
          createRadialGauge(
            cur.scores.ats.after,
            'Skor ATS',
            atsDelta > 0 ? `naik +${atsDelta} dari ${cur.scores.ats.before}` : 'Standar ATS 5-lapis',
            cur.scores.ats.after >= 75 ? 'good' : 'warn'
          ),
          hasMatch
            ? createRadialGauge(
                cur.scores.match.after,
                'Cocok Lowongan',
                matchDelta > 0 ? `naik +${matchDelta}%` : (cur.job?.title || 'Dari syarat JD'),
                cur.scores.match.after >= 60 ? 'good' : 'warn'
              )
            : null
        ),
        h(
          'div',
          { className: 'download-bar download-bar-inline' },
          h(
            'button',
            {
              type: 'button',
              className: 'btn btn-primary btn-sm',
              disabled: streaming || exportingPdf,
              onClick: async () => {
                if (placeholders > 0) {
                  showToast(`Masih ada ${placeholders} angka [X] yang perlu diisi dulu.`);
                  root.querySelector('.cv-placeholder-pill')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  return;
                }
                exportingPdf = true;
                render();
                try {
                  await exportCvPdf({ cv: cur.result.cv, prefs: cur.prefs, photo: cur.photo });
                  showToast('PDF ATS berhasil diunduh.');
                  openDonationModal();
                } catch {
                  showToast('Gagal membuat PDF. Coba lagi.');
                } finally {
                  exportingPdf = false;
                  render();
                }
              },
            },
            icon(Download, 15),
            placeholders > 0 ? `${placeholders} angka [X]` : exportingPdf ? 'Menyiapkan...' : 'Unduh PDF'
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'btn btn-outline btn-sm',
              disabled: streaming || exportingDocx || placeholders > 0,
              onClick: async () => {
                exportingDocx = true;
                render();
                try {
                  await exportCvDocx({ cv: cur.result.cv, prefs: cur.prefs });
                  showToast('DOCX berhasil diunduh.');
                  openDonationModal();
                } catch {
                  showToast('Gagal membuat DOCX.');
                } finally {
                  exportingDocx = false;
                  render();
                }
              },
            },
            icon(FileText, 15),
            'DOCX'
          )
        )
      ),

      panelTabsEl,
      panelBody
    );

    const mobileTabs = h(
      'div',
      { className: 'segmented result-mobile-tabs' },
      h('button', {
        type: 'button',
        className: `segmented-btn ${mobilePane === 'cv' ? 'active' : ''}`,
        onClick: () => { setState({ ui: { ...getState().ui, mobilePane: 'cv' } }); render(); },
      }, 'Kertas CV'),
      h('button', {
        type: 'button',
        className: `segmented-btn ${mobilePane === 'side' ? 'active' : ''}`,
        onClick: () => { setState({ ui: { ...getState().ui, mobilePane: 'side' } }); render(); },
      }, 'Skor & Saran')
    );

    const el = h(
      'div',
      { className: 'main-wide' },
      mobileTabs,
      h(
        'div',
        { className: 'result-grid' },
        h('div', { className: mobilePane !== 'cv' ? 'result-pane-hidden' : '' }, toolbar, canvasWrap),
        sidePanel
      )
    );

    root.replaceChildren(el);
    requestAnimationFrame(updatePaperScale);
  };

  resizeObs = new ResizeObserver(updatePaperScale);
  resizeObs.observe(root);

  render();
  if (!getState().result) {
    runPipeline();
  }

  return () => {
    clearInterval(progressTimer);
    controller.abort();
    resizeObs?.disconnect();
  };
}
