import { User, Plus } from 'lucide';
import { h, icon } from '../core/dom.js';
import { openPhotoEditor } from './photo-editor.js';
import { showToast } from './toast.js';

export function createPhotoSlot({ photo, onChange }) {
  const inputId = `photo-input-${Math.random().toString(36).slice(2, 8)}`;

  const handleFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Pilih file gambar (JPG atau PNG).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Ukuran foto maksimal 10 MB.');
      return;
    }
    const edited = await openPhotoEditor(file);
    if (edited) onChange(edited);
  };

  const fileInput = h('input', {
    id: inputId,
    type: 'file',
    accept: 'image/jpeg,image/png,image/webp',
    className: 'sr-only',
    onChange: (e) => {
      handleFile(e.target.files?.[0]);
      e.target.value = '';
    },
  });

  const slot = h(
    'label',
    {
      htmlFor: inputId,
      className: `photo-slot ${photo ? 'has-photo' : ''} ${photo?.shape === 'round' ? 'round' : ''}`,
      title: photo ? 'Klik untuk ganti foto' : 'Upload foto formal',
      onDragOver: (e) => { e.preventDefault(); },
      onDrop: (e) => {
        e.preventDefault();
        e.stopPropagation();
        handleFile(e.dataTransfer?.files?.[0]);
      },
    },
    fileInput,
    photo
      ? h('img', { src: photo.dataUrl, alt: 'Foto CV' })
      : [icon(User, 24), icon(Plus, 14)]
  );

  return h(
    'div',
    { className: 'photo-section' },
    h('div', { className: 'field-label' }, 'Foto formal terbaru (opsional)'),
    h(
      'div',
      { className: 'photo-row' },
      slot,
      h(
        'div',
        { className: 'photo-help' },
        photo
          ? [
              h('div', {}, 'Foto siap dipasang di CV (rasio 3×4, terkompresi di browser).'),
              h(
                'div',
                { className: 'photo-actions' },
                h('button', {
                  type: 'button',
                  className: 'btn-ghost',
                  style: { height: 'auto', fontSize: '13px', padding: 0 },
                  onClick: async () => {
                    const edited = await openPhotoEditor(photo.dataUrl, photo);
                    if (edited) onChange(edited);
                  },
                }, 'Atur ulang'),
                h('button', {
                  type: 'button',
                  className: 'btn-danger-ghost',
                  style: { height: 'auto', padding: 0 },
                  onClick: () => onChange(null),
                }, 'Hapus foto')
              ),
            ]
          : 'Kami bantu rapikan posisi, pencahayaan, dan latar secara otomatis. Lewati saja jika melamar ke perusahaan multinasional atau luar negeri.'
      )
    )
  );
}
