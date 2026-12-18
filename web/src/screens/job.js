import { ArrowLeft, Image as ImageIcon, X } from 'lucide';
import { h, icon } from '../core/dom.js';
import { fileToBase64 } from '../parsing/heuristics.js';
import { parseJobLocally } from '../scoring/fallback-engine.js';
import { showToast } from '../components/toast.js';

export function mountJob(root, { getState, setState, go }) {
  const updateJobInput = (patch) => {
    setState({ jobInput: { ...getState().jobInput, ...patch } });
  };

  const handleImageFile = async (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 8 * 1024 * 1024) {
      showToast('Ukuran gambar maksimal 8 MB.');
      return;
    }
    const base64 = await fileToBase64(file);
    updateJobInput({ imageBase64: base64, imageName: file.name || 'poster-lowongan.png' });
    render();
  };

  const render = () => {
    const cur = getState();
    const ji = cur.jobInput;
    const raw = ji.rawText || '';
    const isUrl = /^https?:\/\/\S+$/i.test(raw.trim());
    const hasJob = Boolean(raw.trim().length > 10 || ji.imageBase64);

    const previewParsed = !isUrl && raw.trim().length > 25 ? parseJobLocally(raw) : null;
    const imgInputId = 'job-poster-input';

    const el = h(
      'div',
      { className: 'main-col' },
      h('h1', { className: 'step-title', tabIndex: -1 }, 'Ada lowongan yang kamu incar?'),
      h('p', { className: 'step-sub' }, 'Tempel deskripsi lowongan, link, atau screenshot poster. CV akan disesuaikan dan kamu dapat skor kecocokan.'),

      h(
        'div',
        { className: 'field' },
        h('textarea', {
          className: 'textarea',
          style: { minHeight: '180px' },
          value: raw,
          placeholder: 'Tempel teks lowongan (kualifikasi, tanggung jawab) atau link lowongan di sini...\n\nBisa juga tekan Ctrl+V untuk menempel screenshot poster lowongan.',
          onInput: (e) => {
            const val = e.target.value;
            const looksUrl = /^https?:\/\/\S+$/i.test(val.trim());
            updateJobInput({ rawText: val, url: looksUrl ? val.trim() : '' });
            updatePrimaryBtn();
          },
        }),
        h(
          'div',
          { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' } },
          h(
            'label',
            {
              htmlFor: imgInputId,
              className: 'btn-ghost',
              style: { display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', cursor: 'pointer', height: 'auto', padding: 0 },
            },
            h('input', {
              id: imgInputId,
              type: 'file',
              accept: 'image/*',
              className: 'sr-only',
              onChange: (e) => handleImageFile(e.target.files?.[0]),
            }),
            icon(ImageIcon, 15),
            'Atau upload screenshot poster lowongan'
          ),
          isUrl ? h('span', { className: 'badge badge-info' }, 'Link terdeteksi') : null
        )
      ),

      ji.imageBase64
        ? h(
            'div',
            { className: 'file-card', style: { marginBottom: '16px' } },
            h('div', { className: 'file-meta' },
              h('div', { className: 'file-name' }, ji.imageName || 'Screenshot lowongan'),
              h('div', { className: 'file-info' }, 'Poster akan dibaca otomatis saat diproses.')
            ),
            h('button', {
              type: 'button',
              className: 'btn-ghost',
              'aria-label': 'Hapus gambar lowongan',
              onClick: () => { updateJobInput({ imageBase64: null, imageName: '' }); render(); },
            }, icon(X, 16))
          )
        : null,

      previewParsed?.requirements?.length
        ? h(
            'div',
            { className: 'notice-bar' },
            `Terdeteksi: ${previewParsed.title} · ${previewParsed.requirements.length} syarat skill/tools (${previewParsed.requirements.slice(0, 5).map((r) => r.keyword).join(', ')}).`
          )
        : null,

      h(
        'div',
        { className: 'step-footer' },
        h('button', { type: 'button', className: 'btn btn-ghost', onClick: () => go('confirm') }, icon(ArrowLeft, 16), 'Kembali'),
        h(
          'div',
          { className: 'step-footer-right' },
          h(
            'button',
            {
              type: 'button',
              className: 'btn btn-ghost',
              onClick: () => {
                setState({ jobInput: { rawText: '', url: '', imageBase64: null, imageName: '' }, job: null });
                go('processing');
              },
            },
            'Tidak ada, langsung buat CV'
          ),
          (primaryBtn = h(
            'button',
            {
              type: 'button',
              className: 'btn btn-primary',
              disabled: !hasJob,
              onClick: () => go('processing'),
            },
            'Analisis dan buat CV',
            h('span', { className: 'kbd-hint' }, '↵')
          ))
        )
      )
    );

    root.replaceChildren(el);
  };

  let primaryBtn = null;
  const updatePrimaryBtn = () => {
    const ji = getState().jobInput;
    if (primaryBtn) primaryBtn.disabled = !(ji.rawText.trim().length > 10 || ji.imageBase64);
  };

  const onPaste = (e) => {
    const file = e.clipboardData?.files?.[0];
    if (file && file.type.startsWith('image/')) {
      e.preventDefault();
      handleImageFile(file);
    }
  };
  window.addEventListener('paste', onPaste);

  render();
  root.querySelector('.step-title')?.focus();
  return () => window.removeEventListener('paste', onPaste);
}
