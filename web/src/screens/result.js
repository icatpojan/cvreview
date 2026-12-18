import { Download, FileText, Camera } from 'lucide';
import { h, icon } from '../core/dom.js';
import { renderCvHtml } from '../render/html.js';
import { countPlaceholders } from '../render/templates.js';
import { exportCvPdf } from '../render/pdf.js';
import { exportCvDocx } from '../render/docx.js';
import { computeAtsScore } from '../scoring/ats.js';
import { evaluateRequirements, interpretMatchScore } from '../scoring/match.js';
import { apiGeneratePrep } from '../core/api.js';
import { openPhotoEditor } from '../components/photo-editor.js';
import { showToast } from '../components/toast.js';

const STATUS_BADGE = {
  match: { label: 'Cocok', cls: 'badge-good' },
  hidden_confirmed: { label: 'Cocok', cls: 'badge-good' },
  transferable: { label: 'Serumpun', cls: 'badge-warn' },
  partial: { label: 'Kurang level', cls: 'badge-warn' },
  hidden: { label: 'Perlu konfirmasi', cls: 'badge-info' },
  gap: { label: 'Belum ada', cls: 'badge-bad' },
};

export function mountResult(root, { getState, setState, go }) {
  let exportingPdf = false;
  let exportingDocx = false;
  let prepLoadedFromAi = false;
  let loadingPrep = false;

  const recalcScores = (nextCv, nextPrefs = getState().prefs) => {
    const cur = getState();
    const atsAfter = computeAtsScore({
      profile: nextCv,
      job: cur.job,
      isRenderedTemplate: true,
      lang: nextPrefs.lang,
      withPhoto: nextPrefs.withPhoto,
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

  const applyAnswer = (q, value) => {
    const cur = getState();
    const nextCv = structuredClone(cur.result.cv);

    if (q.skill) {
      if (/ya/i.test(value)) {
        const exists = (nextCv.skills || []).some(
          (s) => (typeof s === 'string' ? s : s.name).toLowerCase() === q.skill.toLowerCase()
        );
        if (!exists) {
          nextCv.skills = [q.skill, ...(nextCv.skills || [])];
        }
        showToast(`${q.skill} ditambahkan ke daftar keahlian.`);
      } else {
        showToast(`${q.skill} dimasukkan ke prioritas belajar di tab Persiapan.`);
      }
    } else if (typeof q.expIndex === 'number' && typeof q.bulletIndex === 'number') {
      const exp = nextCv.experiences?.[q.expIndex];
      const b = exp?.bullets?.[q.bulletIndex];
      if (b) {
        const oldText = typeof b === 'string' ? b : (b.rewritten || b.original);
        const cleaned = oldText.replace(/\.$/, '');
        const updated = `${cleaned} (${value}).`;
        if (typeof b === 'string') exp.bullets[q.bulletIndex] = updated;
        else b.rewritten = updated;
        showToast('Angka ditambahkan ke poin pengalaman.');
      }
    }

    const nextAnswers = { ...cur.answers, [q.id]: value };
    setState({ answers: nextAnswers });
    recalcScores(nextCv);
    render();
  };

  const maybeFetchAiPrep = async () => {
    const cur = getState();
    if (prepLoadedFromAi || loadingPrep || cur.usedFallback || !cur.job) return;
    loadingPrep = true;
    render();
    try {
      const aiPrep = await apiGeneratePrep({
        profile: cur.result.cv,
        job: cur.job,
        gaps: (cur.result.requirements || []).filter((r) => r.status !== 'match'),
      });
      if (aiPrep) {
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

  const renderSuggestionsTab = (cur) => {
    const questions = (cur.result?.questions || []).filter((q) => !cur.answers[q.id]);
    const issues = cur.scores.ats.breakdownAfter?.issues || [];

    if (!questions.length && !issues.length) {
      return h('div', { className: 'action-card' },
        h('div', { className: 'action-card-title' }, 'Semua saran utama sudah diterapkan.'),
        h('div', { className: 'action-card-sub' }, 'Kamu masih bisa klik langsung teks di preview CV untuk mengubah kata-katanya.')
      );
    }

    return h(
      'div',
      {},
      questions.length
        ? h('div', { style: { fontSize: '12.5px', color: 'var(--ink-2)', marginBottom: '8px' } },
            `${questions.length} pertanyaan singkat untuk menaikkan skor:`)
        : null,
      ...questions.slice(0, 5).map((q) => {
        let customInput = null;
        return h(
          'div',
          { className: 'action-card' },
          h('div', { className: 'action-card-title' }, q.text),
          h(
            'div',
            { className: 'chip-row' },
            ...(q.options || []).map((opt) =>
              opt === 'Isi sendiri'
                ? h('button', {
                    type: 'button',
                    className: 'chip',
                    onClick: () => {
                      if (customInput) customInput.hidden = false;
                      customInput?.querySelector('input')?.focus();
                    },
                  }, opt)
                : h('button', {
                    type: 'button',
                    className: 'chip',
                    onClick: () => applyAnswer(q, opt),
                  }, opt)
            )
          ),
          (customInput = h(
            'div',
            { hidden: true, style: { display: 'flex', gap: '6px', marginTop: '8px' } },
            h('input', {
              className: 'input',
              style: { height: '34px', fontSize: '13px' },
              placeholder: 'Misal: 35% lebih cepat',
              onKeyDown: (e) => {
                if (e.key === 'Enter' && e.target.value.trim()) {
                  applyAnswer(q, e.target.value.trim());
                }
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
        );
      }),
      ...issues.slice(0, 4).map((iss) =>
        h(
          'div',
          { className: 'action-card' },
          h('div', { className: 'action-card-title' }, iss.message),
          h('div', { className: 'action-card-sub' }, 'Klik langsung bagian terkait di preview CV sebelah kiri untuk memperbaikinya.')
        )
      )
    );
  };

  const renderRequirementsTab = (cur) => {
    const reqs = cur.result?.requirements || [];
    if (!reqs.length) {
      return h('div', { className: 'action-card' },
        h('div', { className: 'action-card-title' }, 'Belum ada lowongan yang dianalisis.'),
        h('div', { className: 'action-card-sub' }, 'Tempel lowongan untuk melihat kecocokan per syarat.'),
        h('button', {
          type: 'button',
          className: 'btn btn-outline btn-sm',
          style: { marginTop: '10px' },
          onClick: () => go('job'),
        }, 'Tambah lowongan')
      );
    }

    const interp = interpretMatchScore(cur.scores.match?.after);

    return h(
      'div',
      {},
      interp
        ? h('div', { className: `notice-bar ${interp.tone === 'warn' || interp.tone === 'bad' ? 'warn' : ''}` },
            h('strong', {}, `${interp.label}: `),
            interp.advice
          )
        : null,
      ...reqs.map((r) => {
        const b = STATUS_BADGE[r.status] || STATUS_BADGE.gap;
        return h(
          'div',
          { className: 'req-item' },
          h(
            'div',
            { className: 'req-head' },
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

  const renderPrepTab = (cur) => {
    if (loadingPrep) {
      return h('div', { className: 'action-card', style: { display: 'flex', alignItems: 'center', gap: '10px' } },
        h('span', { className: 'spinner' }),
        'Menyusun rencana belajar dan prediksi pertanyaan...'
      );
    }

    const prep = cur.prep;
    if (!prep) return null;

    return h(
      'div',
      {},
      prep.priorities?.length
        ? h(
            'div',
            { className: 'action-card' },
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
        ? h(
            'div',
            { className: 'action-card' },
            h('div', { className: 'action-card-title', style: { marginBottom: '8px' } }, 'Rencana persiapan singkat'),
            ...prep.learningPlan.map((step) =>
              h('div', { style: { fontSize: '13px', marginBottom: '6px' } },
                h('strong', {}, `${step.day}: `),
                step.topic,
                step.output ? h('div', { style: { fontSize: '12px', color: 'var(--ink-3)' } }, `Target: ${step.output}`) : null
              )
            )
          )
        : null,

      prep.predictedTests?.length
        ? h(
            'div',
            { className: 'action-card' },
            h('div', { className: 'action-card-title', style: { marginBottom: '6px' } }, 'Prediksi tahapan tes'),
            h('ul', { style: { margin: 0, paddingLeft: '18px', fontSize: '13px', color: 'var(--ink-2)' } },
              ...prep.predictedTests.map((t) => h('li', { style: { marginBottom: '3px' } }, t))
            )
          )
        : null,

      prep.cvDefense?.length
        ? h(
            'div',
            { className: 'action-card' },
            h('div', { className: 'action-card-title', style: { marginBottom: '8px' } }, 'Bedah CV (siapkan jawaban untuk klaim ini)'),
            ...prep.cvDefense.map((item) =>
              h('div', { style: { marginBottom: '10px', fontSize: '13px' } },
                h('div', { style: { fontWeight: 500, marginBottom: '3px' } }, `"${item.claim.slice(0, 110)}${item.claim.length > 110 ? '...' : ''}"`),
                ...(item.questions || []).map((q) => h('div', { style: { color: 'var(--ink-2)', fontSize: '12.5px' } }, `• ${q}`))
              )
            )
          )
        : null
    );
  };

  const renderDiffTab = (cur) => {
    const changes = cur.result?.changes || [];
    if (!changes.length) {
      return h('div', { className: 'action-card' },
        h('div', { className: 'action-card-title' }, 'Belum ada catatan perubahan teks.'),
        h('div', { className: 'action-card-sub' }, 'CV sudah disusun ke format standar ATS 1 kolom.')
      );
    }
    return h(
      'div',
      {},
      ...changes.map((c) =>
        h(
          'div',
          { className: 'diff-row' },
          h('div', { className: 'diff-before' }, c.before),
          h('div', { className: 'diff-after' }, c.after),
          c.reason ? h('div', { className: 'diff-reason' }, c.reason) : null
        )
      )
    );
  };

  const render = () => {
    const cur = getState();
    const cv = cur.result?.cv;
    if (!cv) {
      go('landing', { replace: true });
      return;
    }

    const placeholders = countPlaceholders(cv);
    const hasMatch = cur.scores.match !== null && cur.scores.match !== undefined;
    const activeTab = cur.ui.tab || 'suggestions';
    const mobilePane = cur.ui.mobilePane || 'cv';

    const photoInputId = 'result-photo-input';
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

    const toolbar = h(
      'div',
      { className: 'preview-toolbar' },
      h(
        'div',
        { className: 'preview-toolbar-group' },
        h(
          'div',
          { className: 'segmented' },
          ...[{ id: 'modern', label: 'Modern' }, { id: 'classic', label: 'Klasik' }].map((t) =>
            h('button', {
              type: 'button',
              className: `segmented-btn ${cur.prefs.template === t.id ? 'active' : ''}`,
              'aria-pressed': String(cur.prefs.template === t.id),
              onClick: () => {
                recalcScores(cv, { ...cur.prefs, template: t.id });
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
            className: `segmented-btn ${!cur.prefs.withPhoto ? 'active' : ''}`,
            'aria-pressed': String(!cur.prefs.withPhoto),
            onClick: () => {
              recalcScores(cv, { ...cur.prefs, withPhoto: false });
              render();
            },
          }, 'Tanpa foto'),
          h('button', {
            type: 'button',
            className: `segmented-btn ${cur.prefs.withPhoto ? 'active' : ''}`,
            'aria-pressed': String(cur.prefs.withPhoto),
            onClick: () => {
              if (!cur.photo) {
                hiddenPhotoInput.click();
              } else {
                recalcScores(cv, { ...cur.prefs, withPhoto: true });
                render();
              }
            },
          }, 'Dengan foto')
        ),
        cur.prefs.withPhoto
          ? h('label', {
              htmlFor: photoInputId,
              className: 'btn btn-outline btn-sm',
              style: { cursor: 'pointer' },
            }, icon(Camera, 14), cur.photo ? 'Ganti foto' : 'Upload foto')
          : null,
        hiddenPhotoInput
      ),
      h(
        'div',
        { style: { fontSize: '12.5px', color: 'var(--ink-3)' } },
        'Klik teks di CV untuk mengedit langsung'
      )
    );

    const atsDelta = cur.scores.ats.after - cur.scores.ats.before;
    const matchDelta = hasMatch ? cur.scores.match.after - cur.scores.match.before : 0;

    const tabs = [
      { id: 'suggestions', label: 'Saran' },
      ...(hasMatch ? [{ id: 'requirements', label: 'Syarat' }] : []),
      { id: 'prep', label: 'Persiapan' },
      { id: 'diff', label: 'Perubahan' },
    ];

    const sidePanel = h(
      'aside',
      { className: `side-panel ${mobilePane !== 'side' ? 'result-pane-hidden' : ''}` },
      cur.usedFallback
        ? h('div', { className: 'notice-bar' }, 'Mode lokal aktif (tanpa koneksi AI). Aturan ATS, skor, dan format tetap penuh.')
        : null,

      h(
        'div',
        { className: `score-row ${hasMatch ? '' : 'single'}` },
        hasMatch
          ? h('div', {},
              h('div', { className: 'score-label' }, 'Cocok dengan lowongan'),
              h('div', { className: 'score-value' }, `${cur.scores.match.after}%`),
              matchDelta > 0
                ? h('div', { className: 'score-delta' }, `naik dari ${cur.scores.match.before}%`)
                : h('div', { className: 'score-label' }, cur.job?.title || '')
            )
          : null,
        h('div', {},
          h('div', { className: 'score-label' }, 'Skor ATS'),
          h('div', { className: 'score-value' }, `${cur.scores.ats.after}`),
          atsDelta > 0
            ? h('div', { className: 'score-delta' }, `naik dari ${cur.scores.ats.before}`)
            : h('div', { className: 'score-label' }, 'dari 100')
        )
      ),

      !hasMatch
        ? h('div', { style: { marginBottom: '14px', fontSize: '13px', color: 'var(--ink-2)' } },
            'Punya lowongan yang diincar? ',
            h('button', {
              type: 'button',
              className: 'btn-ghost',
              style: { height: 'auto', padding: 0, fontSize: '13px', color: 'var(--accent)' },
              onClick: () => go('job'),
            }, 'Tempel di sini untuk skor kecocokan.')
          )
        : null,

      h(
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
              if (t.id === 'prep') maybeFetchAiPrep();
              render();
            },
          }, t.label)
        )
      ),

      h(
        'div',
        { className: 'panel-body' },
        activeTab === 'suggestions' ? renderSuggestionsTab(cur)
          : activeTab === 'requirements' ? renderRequirementsTab(cur)
          : activeTab === 'prep' ? renderPrepTab(cur)
          : renderDiffTab(cur)
      ),

      h(
        'div',
        { className: 'download-bar' },
        h(
          'button',
          {
            type: 'button',
            className: 'btn btn-primary',
            disabled: exportingPdf,
            onClick: async () => {
              if (placeholders > 0) {
                showToast(`Masih ada ${placeholders} angka placeholder [X] yang perlu diisi dulu.`);
                document.querySelector('.cv-placeholder-pill')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
              }
              exportingPdf = true;
              render();
              try {
                await exportCvPdf({ cv, prefs: cur.prefs, photo: cur.photo });
                showToast('PDF berhasil diunduh.');
              } catch (e) {
                showToast('Gagal membuat PDF. Coba lagi.');
              } finally {
                exportingPdf = false;
                render();
              }
            },
          },
          icon(Download, 16),
          placeholders > 0
            ? `${placeholders} angka belum diisi`
            : exportingPdf
              ? 'Menyiapkan PDF...'
              : 'Unduh PDF'
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'btn btn-outline',
            disabled: exportingDocx || placeholders > 0,
            onClick: async () => {
              exportingDocx = true;
              render();
              try {
                await exportCvDocx({ cv, prefs: cur.prefs });
                showToast('DOCX berhasil diunduh.');
              } catch {
                showToast('Gagal membuat DOCX.');
              } finally {
                exportingDocx = false;
                render();
              }
            },
          },
          icon(FileText, 16),
          'DOCX'
        )
      )
    );

    const mobileTabs = h(
      'div',
      { className: 'segmented result-mobile-tabs' },
      h('button', {
        type: 'button',
        className: `segmented-btn ${mobilePane === 'cv' ? 'active' : ''}`,
        onClick: () => { setState({ ui: { ...getState().ui, mobilePane: 'cv' } }); render(); },
      }, 'Preview CV'),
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
        h(
          'div',
          { className: mobilePane !== 'cv' ? 'result-pane-hidden' : '' },
          toolbar,
          renderCvHtml({
            cv,
            prefs: cur.prefs,
            photo: cur.photo,
            onUpdateCv: (nextCv) => {
              recalcScores(nextCv);
              render();
            },
          })
        ),
        sidePanel
      )
    );

    root.replaceChildren(el);
  };

  render();
  return () => {};
}
