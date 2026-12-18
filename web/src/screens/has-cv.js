import { ArrowLeft } from 'lucide';
import { h, icon } from '../core/dom.js';

export function mountHasCv(root, { state, setState, go }) {
  const choose = (hasCv) => {
    setState({ hasCv });
    go(hasCv ? 'upload' : 'quickForm');
  };

  const onKeyDown = (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.key === '1') choose(true);
    else if (e.key === '2') choose(false);
    else if (e.key === 'Escape') go('landing');
  };
  window.addEventListener('keydown', onKeyDown);

  const el = h(
    'div',
    { className: 'main-col' },
    h('h1', { className: 'step-title', tabIndex: -1 }, 'Sudah punya CV?'),
    h('p', { className: 'step-sub' }, 'Pilih yang sesuai. Keduanya sama-sama cepat.'),

    h(
      'div',
      { className: 'choice-grid' },
      h(
        'button',
        {
          type: 'button',
          className: `choice-card ${state.hasCv === true ? 'selected' : ''}`,
          onClick: () => choose(true),
        },
        h('div', { className: 'choice-title' }, 'Sudah punya'),
        h('div', { className: 'choice-desc' }, 'Upload PDF, Word, atau foto CV lama kamu. Kami baca dan rapikan otomatis.'),
        h('div', { className: 'choice-key' }, 'tekan 1')
      ),
      h(
        'button',
        {
          type: 'button',
          className: `choice-card ${state.hasCv === false ? 'selected' : ''}`,
          onClick: () => choose(false),
        },
        h('div', { className: 'choice-title' }, 'Belum punya'),
        h('div', { className: 'choice-desc' }, 'Cukup ceritakan singkat tentang dirimu, kami susun jadi CV standar ATS.'),
        h('div', { className: 'choice-key' }, 'tekan 2')
      )
    ),

    h(
      'div',
      { className: 'step-footer' },
      h(
        'button',
        { type: 'button', className: 'btn btn-ghost', onClick: () => go('landing') },
        icon(ArrowLeft, 16),
        'Kembali'
      )
    )
  );

  root.replaceChildren(el);
  el.querySelector('.step-title')?.focus();

  return () => {
    window.removeEventListener('keydown', onKeyDown);
  };
}
