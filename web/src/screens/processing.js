import { Check } from 'lucide';
import { h, icon } from '../core/dom.js';
import { apiExtractCV, apiParseJob, apiTailorStream } from '../core/api.js';
import { computeAtsScore } from '../scoring/ats.js';
import { evaluateRequirements } from '../scoring/match.js';
import {
  extractProfileLocally,
  parseJobLocally,
  runFallbackTailor,
  buildFallbackPrepPack,
} from '../scoring/fallback-engine.js';

export function mountProcessing(root, { getState, setState, go }) {
  const controller = new AbortController();
  const state = getState();
  const hasJobInput = Boolean(state.jobInput?.rawText?.trim() || state.jobInput?.imageBase64);

  const stages = [
    { id: 'extract', label: state.hasCv ? 'Membaca dan menyusun data CV' : 'Menyusun data profil kamu', status: 'active' },
    ...(hasJobInput ? [{ id: 'job', label: 'Membaca syarat lowongan', status: 'pending' }] : []),
    { id: 'tailor', label: 'Menulis ulang poin agar fokus dampak terukur', status: 'pending' },
    { id: 'score', label: 'Menghitung skor ATS & kecocokan', status: 'pending' },
  ];

  let errorMsg = null;

  const setStage = (id, status) => {
    const s = stages.find((x) => x.id === id);
    if (s) s.status = status;
    render();
  };

  const render = () => {
    const el = h(
      'div',
      { className: 'main-col' },
      h('h1', { className: 'step-title', tabIndex: -1 }, 'Menyusun CV kamu'),
      h('p', { className: 'step-sub' }, 'Sebentar lagi selesai. Kamu tidak perlu melakukan apa pun.'),

      h(
        'ul',
        { className: 'stage-list', 'aria-live': 'polite' },
        ...stages.map((s) =>
          h(
            'li',
            { className: `stage-item ${s.status}` },
            h(
              'span',
              { className: 'stage-dot' },
              s.status === 'done'
                ? icon(Check, 15)
                : s.status === 'active'
                  ? h('span', { className: 'spinner' })
                  : '○'
            ),
            h('span', {}, s.label)
          )
        )
      ),

      errorMsg
        ? h(
            'div',
            { className: 'notice-bar warn' },
            h('div', {}, errorMsg),
            h(
              'div',
              { style: { marginTop: '10px', display: 'flex', gap: '10px' } },
              h('button', { type: 'button', className: 'btn btn-primary btn-sm', onClick: () => runPipeline() }, 'Coba lagi'),
              h('button', { type: 'button', className: 'btn btn-ghost btn-sm', onClick: () => go('job') }, 'Kembali')
            )
          )
        : null
    );

    root.replaceChildren(el);
  };

  const runPipeline = async () => {
    errorMsg = null;
    stages.forEach((s, i) => { s.status = i === 0 ? 'active' : 'pending'; });
    render();

    const cur = getState();
    let usedFallback = false;
    let profile = cur.profile;
    let job = cur.job;

    const rawCvText = cur.hasCv
      ? cur.cvFile?.text || ''
      : cur.quickInput?.mode === 'freeform'
        ? [cur.quickInput.name, cur.quickInput.email, cur.quickInput.phone, cur.quickInput.location, cur.quickInput.freeText].filter(Boolean).join('\n')
        : '';

    // 1. Extract CV + Parse Job (try Worker AI, fallback seamlessly if offline/no key)
    const extractTask = (async () => {
      if (profile) return profile;
      try {
        if (cur.hasCv && cur.cvFile?.base64) {
          return await apiExtractCV({ file_base64: cur.cvFile.base64, mime: cur.cvFile.type, prefs: cur.prefs }, controller.signal);
        }
        if (rawCvText.trim().length > 20) {
          return await apiExtractCV({ text: rawCvText, prefs: cur.prefs }, controller.signal);
        }
      } catch {
        usedFallback = true;
      }
      return extractProfileLocally(rawCvText, cur.hasCv ? null : cur.quickInput, cur.prefs);
    })();

    const jobTask = (async () => {
      if (!hasJobInput) return null;
      try {
        const payload = cur.jobInput.imageBase64
          ? { image_base64: cur.jobInput.imageBase64 }
          : cur.jobInput.url
            ? { url: cur.jobInput.url, text: cur.jobInput.rawText }
            : { text: cur.jobInput.rawText };
        return await apiParseJob(payload, controller.signal);
      } catch {
        usedFallback = true;
        return parseJobLocally(cur.jobInput.rawText);
      }
    })();

    try {
      [profile, job] = await Promise.all([extractTask, jobTask]);
      if (controller.signal.aborted) return;

      setStage('extract', 'done');
      if (hasJobInput) setStage('job', 'done');
      setStage('tailor', 'active');

      // 2. Tailor CV
      let tailorResult = null;
      if (!usedFallback) {
        try {
          tailorResult = await apiTailorStream(
            { profile, job, prefs: cur.prefs },
            (evt) => {
              if (evt.type === 'stage' && evt.label) {
                const t = stages.find((x) => x.id === 'tailor');
                if (t) { t.label = evt.label; render(); }
              }
            },
            controller.signal
          );
        } catch {
          usedFallback = true;
        }
      }

      if (!tailorResult || !tailorResult.cv) {
        usedFallback = true;
        tailorResult = runFallbackTailor({ profile, job, prefs: cur.prefs });
      }

      if (controller.signal.aborted) return;
      setStage('tailor', 'done');
      setStage('score', 'active');

      // 3. Deterministic scoring (always computed in code for consistency)
      const atsBefore = computeAtsScore({
        rawText: rawCvText,
        profile,
        structure: cur.cvFile?.structure || null,
        job,
        isRenderedTemplate: false,
        lang: cur.prefs.lang,
        withPhoto: cur.prefs.withPhoto,
      });

      const atsAfter = computeAtsScore({
        profile: tailorResult.cv,
        job,
        isRenderedTemplate: true,
        lang: cur.prefs.lang,
        withPhoto: cur.prefs.withPhoto,
      });

      let matchScores = null;
      let requirements = tailorResult.requirements || [];
      if (job?.requirements?.length) {
        const beforeMatch = evaluateRequirements(profile, job);
        const afterMatch = evaluateRequirements(tailorResult.cv, job);
        matchScores = {
          before: beforeMatch.score,
          after: Math.max(beforeMatch.score, afterMatch.score),
        };
        if (!requirements.length) requirements = afterMatch.items;
      }

      const prep = buildFallbackPrepPack(tailorResult.cv, job, requirements);

      setStage('score', 'done');

      setState({
        profile,
        job,
        usedFallback,
        result: { ...tailorResult, requirements },
        scores: {
          ats: {
            before: atsBefore.total,
            after: Math.max(atsBefore.total, atsAfter.total),
            breakdownBefore: atsBefore,
            breakdownAfter: atsAfter,
          },
          match: matchScores,
        },
        prep,
        ui: { ...cur.ui, tab: 'suggestions', mobilePane: 'cv' },
      });

      setTimeout(() => {
        if (!controller.signal.aborted) go('result', { replace: true });
      }, 280);
    } catch (err) {
      if (controller.signal.aborted) return;
      errorMsg = 'Terjadi kendala saat menyusun CV. Coba lagi sebentar.';
      render();
    }
  };

  render();
  runPipeline();

  return () => controller.abort();
}
