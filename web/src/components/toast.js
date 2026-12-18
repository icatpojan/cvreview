import { h } from '../core/dom.js';
import { animateRemove } from '../core/motion.js';

export function showToast(message, { actionLabel, onAction, duration = 3200 } = {}) {
  const root = document.getElementById('toast-root');
  if (!root) return;

  const toast = h(
    'div',
    { className: 'toast', role: 'status' },
    h('span', {}, message),
    actionLabel
      ? h(
          'button',
          {
            type: 'button',
            className: 'toast-action',
            onClick: () => {
              onAction?.();
              animateRemove(toast);
            },
          },
          actionLabel
        )
      : null
  );

  root.appendChild(toast);
  setTimeout(() => {
    animateRemove(toast);
  }, duration);
}
