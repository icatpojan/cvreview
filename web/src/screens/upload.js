import { ArrowLeft } from 'lucide';
import { h, icon } from '../core/dom.js';
import { createCvDropzone, validateCvFile } from '../components/dropzone.js';
import { createPhotoSlot } from '../components/photo-slot.js';
import { parsePdfFile } from '../parsing/pdf.js';
import { parseDocxFile } from '../parsing/docx.js';
import { detectHeuristics, fileToBase64, COMMON_FIELDS } from '../parsing/heuristics.js';
import { showToast } from '../components/toast.js';

export async function processUploadedCvFile(file, setState, getState) {
  const validationErr = validateCvFile(file);
  if (validationErr) {
    return { error: validationErr };
  }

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

  setState({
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
      detectedSummary: parsed.structure.isScan
        ? 'CV berupa gambar/scan — teks akan diekstrak otomatis saat diproses.'
        : `Terbaca: ${heur.detectedSummary}`,
    },
    prefs: {
      ...current.prefs,
      field: current.prefs.field || heur.field || '',
      lang: heur.lang || current.prefs.lang,
      level: heur.level || current.prefs.level,
    },
    profile: null,
  });

  if (parsed.structure.isScan) {
    showToast('CV kamu berupa hasil scan. Versi baru nanti akan dibuat agar bisa dibaca ATS.');
  }

  return { error: null };
}

export function mountUpload(root, { state, getState, setState, go }) {
  let loading = false;
  let error = null;

  const render = () => {
    const cur = getState();
    const fieldListId = 'field-datalist';

    const el = h(
      'div',
      { className: 'main-col' },
      h('h1', { className: 'step-title', tabIndex: -1 }, 'Upload CV kamu'),
      h('p', { className: 'step-sub' }, 'File dibaca langsung di browser. Foto dan bidang kerja boleh diisi sekarang.'),

      createCvDropzone({
        cvFile: cur.cvFile,
        loading,
        error,
        onFile: async (file) => {
          loading = true;
          error = null;
          render();
          try {
            const res = await processUploadedCvFile(file, setState, getState);
            error = res.error;
          } catch (e) {
            error = 'File tidak bisa dibaca. Pastikan PDF tidak dikunci password.';
          } finally {
            loading = false;
            render();
          }
        },
        onClear: () => {
          setState({ cvFile: null, profile: null });
          render();
        },
      }),

      h(
        'div',
        { className: 'field', style: { marginTop: '20px' } },
        h('label', { className: 'field-label', htmlFor: 'upload-field-input' }, 'Bidang pekerjaan (opsional, terisi otomatis jika terbaca)'),
        h('input', {
          id: 'upload-field-input',
          className: 'input',
          list: fieldListId,
          value: cur.prefs.field || '',
          placeholder: 'Contoh: Web Developer, Finance, Digital Marketing',
          onInput: (e) => {
            setState({ prefs: { ...getState().prefs, field: e.target.value } });
          },
        }),
        h('datalist', { id: fieldListId }, ...COMMON_FIELDS.map((f) => h('option', { value: f })))
      ),

      createPhotoSlot({
        photo: cur.photo,
        onChange: (photo) => {
          setState({
            photo,
            prefs: { ...getState().prefs, withPhoto: Boolean(photo) },
          });
          render();
        },
      }),

      h(
        'div',
        { className: 'step-footer' },
        h(
          'button',
          { type: 'button', className: 'btn btn-ghost', onClick: () => go('hasCv') },
          icon(ArrowLeft, 16),
          'Kembali'
        ),
        h(
          'button',
          {
            type: 'button',
            className: 'btn btn-primary',
            disabled: !cur.cvFile || loading,
            onClick: () => go('confirm'),
          },
          'Lanjut',
          h('span', { className: 'kbd-hint' }, '↵')
        )
      )
    );

    root.replaceChildren(el);
  };

  const onPaste = async (e) => {
    const file = e.clipboardData?.files?.[0];
    if (!file) return;
    e.preventDefault();
    loading = true;
    error = null;
    render();
    try {
      const res = await processUploadedCvFile(file, setState, getState);
      error = res.error;
    } catch {
      error = 'Gagal membaca file dari clipboard.';
    } finally {
      loading = false;
      render();
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && e.target.tagName !== 'INPUT' && getState().cvFile && !loading) {
      go('confirm');
    } else if (e.key === 'Escape') {
      go('hasCv');
    }
  };

  window.addEventListener('paste', onPaste);
  window.addEventListener('keydown', onKeyDown);
  render();
  root.querySelector('.step-title')?.focus();

  return () => {
    window.removeEventListener('paste', onPaste);
    window.removeEventListener('keydown', onKeyDown);
  };
}
