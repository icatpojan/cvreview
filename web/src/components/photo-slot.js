import { User, Plus, Camera } from 'lucide';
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
    },
    fileInput,
    photo
      ? h('img', { src: photo.dataUrl, alt: 'Foto CV' })
      : [icon(User, 22), icon(Plus, 13)]
  );

  const card = h(
    'div',
    {
      className: 'photo-card',
      onDragOver: (e) => {
        e.preventDefault();
        card.classList.add('dragover');
      },
      onDragLeave: () => card.classList.remove('dragover'),
      onDrop: (e) => {
        e.preventDefault();
        e.stopPropagation();
        card.classList.remove('dragover');
        handleFile(e.dataTransfer?.files?.[0]);
      },
    },
    slot,
    h(
      'div',
      { className: 'photo-info' },
      h(
        'div',
        { className: 'photo-head' },
        h('span', { className: 'photo-title' }, 'Foto formal 3×4'),
        h('span', { className: 'photo-badge' }, 'Opsional')
      ),
      h(
        'div',
        { className: 'photo-help' },
        photo
          ? 'Foto siap dipasang di CV (rasio 3×4, tersimpan lokal di browser).'
          : 'Otomatis rapikan crop, pencahayaan, dan warna latar. Lewati jika melamar ke perusahaan multinasional atau luar negeri.'
      ),
      h(
        'div',
        { className: 'photo-actions' },
        photo
          ? [
              h('button', {
                type: 'button',
                className: 'btn btn-outline btn-sm',
                onClick: async () => {
                  const edited = await openPhotoEditor(photo.dataUrl, photo);
                  if (edited) onChange(edited);
                },
              }, 'Atur ulang'),
              h('button', {
                type: 'button',
                className: 'btn-danger-ghost',
                style: { height: 'auto', fontSize: '12.5px', padding: '0 4px' },
                onClick: () => onChange(null),
              }, 'Hapus'),
            ]
          : h(
              'label',
              {
                htmlFor: inputId,
                className: 'btn btn-outline btn-sm',
              },
              icon(Camera, 14),
              'Pilih foto'
            )
      )
    )
  );

  return h('div', { className: 'photo-section' }, card);
}
