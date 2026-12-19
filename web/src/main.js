import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';

import { Users } from 'lucide';
import { h, icon } from './core/dom.js';
import { getState, setState, hydrateStore, resetSession, subscribe } from './core/store.js';
import { go, stepFromPath, STEP_PROGRESS, canEnterStep } from './core/router.js';
import { setupMotionFeedback, animateRemove, setHiddenAnimated } from './core/motion.js';
import { apiRecordVisit } from './core/api.js';
import { mountThreeBackground } from './components/bg-canvas.js';
import { mountIntake, processUploadedCvFile } from './screens/intake.js';
import { mountStudio } from './screens/studio.js';
import { showToast } from './components/toast.js';

const SCREENS = {
  intake: mountIntake,
  studio: mountStudio,
};

let cleanupScreen = null;
let currentMountedStep = null;

function openPrivacyModal() {
  const modalRoot = document.getElementById('modal-root');
  if (!modalRoot) return;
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
      h('h2', { className: 'modal-title' }, 'Privasi & Data Kamu'),
      h('p', { style: { fontSize: '14px', color: 'var(--ink-2)', marginTop: 0 } },
        'CVHelper tidak memiliki akun dan tidak menyimpan CV kamu di server. Semua sesi dan foto tersimpan secara lokal di browser kamu (IndexedDB).'
      ),
      h('p', { style: { fontSize: '14px', color: 'var(--ink-2)' } },
        'Saat mode AI aktif, hanya ringkasan padat teks CV yang dikirim sementara ke Google Gemini API untuk perbaikan kalimat lalu langsung dibuang tanpa dicatat.'
      ),
      h(
        'div',
        { className: 'modal-footer' },
        h('button', {
          type: 'button',
          className: 'btn btn-danger-ghost',
          onClick: async () => {
            await resetSession();
            close();
            go('intake', { replace: true });
            showToast('Semua data lokal kamu sudah dihapus.');
          },
        }, 'Hapus semua data saya'),
        h('button', { type: 'button', className: 'btn btn-primary btn-sm', onClick: close }, 'Tutup')
      )
    )
  );
  modalRoot.appendChild(backdrop);
}

function renderShell(appRoot) {
  const state = getState();
  const progress = STEP_PROGRESS[state.step];
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  let shell = appRoot.querySelector('.shell');
  if (!shell) {
    shell = h(
      'div',
      { className: 'shell' },
      h('div', { id: 'offline-slot' }),
      h(
        'header',
        { className: 'topbar' },
        h(
          'div',
          { className: 'topbar-inner' },
          h(
            'button',
            { type: 'button', className: 'brand', onClick: () => go('intake') },
            h('img', { src: '/favicon.svg', alt: '', width: 22, height: 22, style: { display: 'block', flexShrink: 0 } }),
            'CVHelper'
          ),
          h(
            'div',
            { className: 'topbar-right' },
            h('span', { id: 'step-indicator', className: 'step-indicator' }),
            h('button', {
              type: 'button',
              className: 'btn-ghost',
              style: { height: 'auto', padding: 0, fontSize: '13px' },
              onClick: openPrivacyModal,
            }, 'Privasi')
          )
        ),
        h('div', { id: 'progress-track', className: 'progress-track' },
          h('div', { id: 'progress-fill', className: 'progress-fill', style: { width: '0%' } })
        )
      ),
      h('main', { id: 'screen-root' }),
      h(
        'footer',
        { className: 'app-footer' },
        h('span', {}, 'CVHelper · Gratis tanpa daftar · Data tersimpan di browser'),
        h('span', { id: 'visit-counter', className: 'visit-pill', hidden: true })
      )
    );
    appRoot.replaceChildren(shell);
  }

  const offlineSlot = shell.querySelector('#offline-slot');
  if (isOffline) {
    offlineSlot.replaceChildren(
      h('div', { className: 'offline-banner' }, 'Kamu sedang offline. Upload, olah foto, edit, dan unduh tetap berjalan.')
    );
  } else {
    offlineSlot.replaceChildren();
  }

  const ind = shell.querySelector('#step-indicator');
  const track = shell.querySelector('#progress-track');
  const fill = shell.querySelector('#progress-fill');
  if (progress) {
    ind.textContent = `${progress.index}/${progress.total}`;
    track.style.display = 'block';
    fill.style.width = `${Math.round((progress.index / progress.total) * 100)}%`;
  } else {
    ind.textContent = '';
    track.style.display = 'none';
  }

  if (currentMountedStep !== state.step) {
    if (typeof cleanupScreen === 'function') cleanupScreen();
    currentMountedStep = state.step;
    const mountFn = SCREENS[state.step] || mountIntake;
    const screenRoot = shell.querySelector('#screen-root');
    screenRoot.classList.remove('screen-enter');
    void screenRoot.offsetWidth;
    screenRoot.classList.add('screen-enter');
    cleanupScreen = mountFn(screenRoot, { state, getState, setState, go });
  }
}

function setupGlobalDragAndDrop() {
  const overlay = document.getElementById('global-drop-overlay');
  let dragDepth = 0;

  window.addEventListener('dragenter', (e) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    dragDepth++;
    if (getState().step === 'intake') {
      setHiddenAnimated(overlay, false);
    }
  });

  window.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) setHiddenAnimated(overlay, true);
  });

  window.addEventListener('dragover', (e) => {
    if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
  });

  window.addEventListener('drop', async (e) => {
    dragDepth = 0;
    setHiddenAnimated(overlay, true);
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    if (getState().step === 'intake') {
      e.preventDefault();
      const res = await processUploadedCvFile(file, setState, getState);
      if (res.error) showToast(res.error);
      else {
        // Trigger re-mount or store update
        setState({ intakeMode: 'upload' });
      }
    }
  });
}

async function bootstrap() {
  const appRoot = document.getElementById('app');
  await hydrateStore();

  const initialStep = stepFromPath(window.location.pathname);
  const resolvedStep = canEnterStep(initialStep) ? initialStep : 'intake';
  setState({ step: resolvedStep }, { skipPersist: true });

  subscribe(() => renderShell(appRoot));
  renderShell(appRoot);

  window.addEventListener('popstate', () => {
    const target = stepFromPath(window.location.pathname);
    setState({ step: canEnterStep(target) ? target : 'intake' }, { skipPersist: true });
  });

  window.addEventListener('online', () => renderShell(appRoot));
  window.addEventListener('offline', () => renderShell(appRoot));

  setupGlobalDragAndDrop();
  setupMotionFeedback();
  mountThreeBackground();

  // Record & display visitor count
  try {
    const alreadyCounted = sessionStorage.getItem('cvh_visited') === '1';
    const data = await apiRecordVisit(!alreadyCounted);
    if (data && typeof data.visits === 'number') {
      if (!alreadyCounted) sessionStorage.setItem('cvh_visited', '1');
      const pill = document.getElementById('visit-counter');
      if (pill) {
        pill.replaceChildren(
          icon(Users, 13),
          `${new Intl.NumberFormat('id-ID').format(data.visits)} pengunjung`
        );
        setHiddenAnimated(pill, false);
      }
    }
  } catch {
    // non-blocking
  }
}

bootstrap();
