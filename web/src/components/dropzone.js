import { FileUp, FileText } from 'lucide';
import { h, icon, formatBytes } from '../core/dom.js';

const ACCEPTED_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png',
  'image/webp',
];
const ACCEPTED_EXT = ['.pdf', '.docx', '.jpg', '.jpeg', '.png', '.webp'];
const MAX_SIZE = 10 * 1024 * 1024;

export function validateCvFile(file) {
  if (!file) return 'File tidak ditemukan.';
  const ext = '.' + (file.name.split('.').pop() || '').toLowerCase();
  if (!ACCEPTED_TYPES.includes(file.type) && !ACCEPTED_EXT.includes(ext)) {
    return 'Format tidak didukung. Gunakan PDF, DOCX, JPG, atau PNG.';
  }
  if (file.size > MAX_SIZE) {
    return 'Ukuran file terlalu besar (maksimal 10 MB).';
  }
  return null;
}

export function createCvDropzone({ cvFile, loading, error, onFile, onClear }) {
  const inputId = `cv-input-${Math.random().toString(36).slice(2, 8)}`;

  if (cvFile) {
    return h(
      'div',
      { className: 'file-card' },
      cvFile.thumbDataUrl
        ? h('img', { className: 'file-thumb', src: cvFile.thumbDataUrl, alt: 'Halaman pertama CV' })
        : h('div', { className: 'file-thumb' }, icon(FileText, 22)),
      h(
        'div',
        { className: 'file-meta' },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } },
          h('div', { className: 'file-name' }, cvFile.name),
          h('button', {
            type: 'button',
            className: 'btn-ghost',
            style: { height: 'auto', fontSize: '13px', padding: 0 },
            onClick: onClear,
          }, 'Ganti')
        ),
        h('div', { className: 'file-info' },
          [
            cvFile.pages && !cvFile.type?.startsWith('image/') ? `${cvFile.pages} halaman` : null,
            formatBytes(cvFile.size),
          ].filter(Boolean).join(' · ')
        ),
        cvFile.detectedSummary
          ? h('div', { className: 'file-detected' }, cvFile.detectedSummary)
          : null
      ),
      loading
        ? h('div', { className: 'file-progress' }, h('div', { className: 'file-progress-bar' }))
        : null
    );
  }

  const input = h('input', {
    id: inputId,
    type: 'file',
    accept: '.pdf,.docx,image/jpeg,image/png,image/webp',
    className: 'sr-only',
    onChange: (e) => {
      const f = e.target.files?.[0];
      if (f) onFile(f);
      e.target.value = '';
    },
  });

  const zone = h(
    'label',
    {
      htmlFor: inputId,
      className: `dropzone ${error ? 'shake' : ''}`,
      onDragOver: (e) => {
        e.preventDefault();
        zone.classList.add('dragover');
      },
      onDragLeave: () => zone.classList.remove('dragover'),
      onDrop: (e) => {
        e.preventDefault();
        zone.classList.remove('dragover');
        const f = e.dataTransfer?.files?.[0];
        if (f) onFile(f);
      },
    },
    input,
    h('div', { className: 'dropzone-icon' }, icon(FileUp, 26)),
    h('div', { className: 'dropzone-title' }, 'Tarik file CV ke sini, atau klik untuk pilih'),
    h('div', { className: 'dropzone-sub' }, 'PDF, DOCX, JPG, atau PNG · maks 10 MB · bisa juga Ctrl+V')
  );

  return h(
    'div',
    {},
    zone,
    error ? h('div', { className: 'field-error', role: 'alert' }, error) : null
  );
}
