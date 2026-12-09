import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/views.css';
import './styles/features.css';
import './styles/apple.css';

import { REPO_URL, reportIssueUrl } from './config';
import { setTestVersion } from './domain/questions';
import { loadSpanishData } from './ui/translation';
import type { AppView, PersistedState, StudySettings } from './domain/types';
import { applyStaticTranslations, getLang, onLangChange, setLang, t } from './i18n';
import { registerServiceWorker } from './services/pwa';
import { initInstallPrompt, onInstallAvailabilityChange } from './services/install';
import { openWelcome, shouldShowWelcome } from './ui/components/welcomeDialog';
import { renderMoreView } from './ui/views/moreView';
import { mountPathView } from './ui/views/pathView';
import { closeDialogSmoothly, enhanceModalDialog } from './services/dialogHelper';
import { isSpeechSynthesisSupported } from './services/speech';
import {
  addExamRecord,
  loadState,
  markLessonDone,
  markReviewDone,
  markUnitPassed,
  recordEnglishAttempt,
  recordPracticeResult,
  resetProgressOnly,
  restoreBackup,
  setQuestionStatus,
  updateSettings,
} from './services/storage';
import { initThemeSync } from './services/theme';
import { renderSettingsDialogBody } from './ui/components/settingsDialog';
import { mountBankView } from './ui/views/bankView';
import { renderDashboardView } from './ui/views/dashboardView';
import {
  createInitialFlashcardsState,
  mountFlashcardsView,
  type FlashcardFilter,
  type FlashcardsViewState,
} from './ui/views/flashcardsView';
import { mountMockExamView } from './ui/views/mockExamView';
import { mountOralPracticeView } from './ui/views/oralPracticeView';

function viewTitle(view: AppView): string {
  return `${t(`title.${view}`)} | ${t('title.suffix')}`;
}

let appState: PersistedState = loadState();
setTestVersion(appState.settings.testVersion);
// Heavier screens load on demand (and are prefetched once the app is idle).
type EnglishModule = typeof import('./ui/views/englishTestView');
type InterviewModule = typeof import('./ui/views/fullInterviewView');
type AudioModule = typeof import('./ui/views/audioView');
const lazyViews: { english?: EnglishModule; interview?: InterviewModule; audio?: AudioModule } = {};
const loadEnglish = () => import('./ui/views/englishTestView').then((m) => (lazyViews.english = m));
const loadInterview = () => import('./ui/views/fullInterviewView').then((m) => (lazyViews.interview = m));
const loadAudio = () => import('./ui/views/audioView').then((m) => (lazyViews.audio = m));
let mountToken = 0;

/** Mounts a lazily loaded view: at once when its code is ready, otherwise after it loads. */
function mountLazy<M>(ready: M | undefined, load: () => Promise<M>, mount: (m: M) => () => void): void {
  if (ready) {
    cleanupCurrentView = mount(ready);
    return;
  }
  const token = mountToken;
  mainEl.innerHTML = '<div class="view-loading" aria-busy="true"></div>';
  void load().then((m) => {
    if (token !== mountToken) return;
    cleanupCurrentView = mount(m);
    focusViewHeading();
  });
}

let currentView: AppView = 'dashboard';
let cleanupCurrentView: (() => void) | null = null;
let flashcardsState: FlashcardsViewState = createInitialFlashcardsState(appState, 'all');

const mainEl = document.getElementById('app-main') as HTMLElement;
const settingsDialog = document.getElementById('settings-dialog') as HTMLDialogElement;
const settingsBody = document.getElementById('settings-dialog-body') as HTMLElement;
const confirmDialog = document.getElementById('confirm-dialog') as HTMLDialogElement;
const openSettingsBtn = document.getElementById('open-settings-btn') as HTMLButtonElement;

enhanceModalDialog(settingsDialog);
enhanceModalDialog(confirmDialog);

settingsDialog.querySelector('[data-close-dialog]')?.addEventListener('click', () => {
  void closeDialogSmoothly(settingsDialog);
});

function applySettingsPatch(patch: Partial<StudySettings>): void {
  const versionChanged =
    patch.testVersion !== undefined && patch.testVersion !== appState.settings.testVersion;
  appState = updateSettings(appState, patch);
  if (versionChanged) {
    setTestVersion(appState.settings.testVersion);
    flashcardsState = createInitialFlashcardsState(appState, 'all');
  }
  applyAppearance();
  renderCurrentView(false);
}

function showWelcome(): void {
  openWelcome({
    getState: () => appState,
    onUpdateSettings: applySettingsPatch,
    onStartPath: () => navigateTo('path'),
  });
}

function refreshSettingsModal(): void {
  renderSettingsDialogBody(settingsBody, settingsDialog, confirmDialog, {
    getState: () => appState,
    onUpdateSettings: applySettingsPatch,
    onShowWelcome: () => {
      void closeDialogSmoothly(settingsDialog).then(showWelcome);
    },
    onImportBackup: (state) => {
      appState = restoreBackup(state);
      setTestVersion(appState.settings.testVersion);
      flashcardsState = createInitialFlashcardsState(appState, 'all');
      applyAppearance();
      renderCurrentView(false);
    },
    onResetProgress: () => {
      appState = resetProgressOnly(appState);
      flashcardsState = createInitialFlashcardsState(appState, 'all');
      renderCurrentView(false);
    },
  });
}

function openSettings(): void {
  refreshSettingsModal();
  settingsDialog.showModal();
}

openSettingsBtn.addEventListener('click', openSettings);

// Keep settings theme label in sync if OS scheme or another tab changes it.
initThemeSync(() => {
  if (settingsDialog.open) {
    refreshSettingsModal();
  }
});

// Re-populate English voices when browser finishes loading them asynchronously.
if (isSpeechSynthesisSupported()) {
  window.speechSynthesis.addEventListener('voiceschanged', () => {
    if (settingsDialog.open) {
      refreshSettingsModal();
    }
  });
}

function updateNavActive(): void {
  document.querySelectorAll<HTMLButtonElement>('.nav-btn[data-view]').forEach((btn) => {
    const navView = ['flashcards', 'oral', 'bank', 'audio'].includes(currentView)
      ? 'more'
      : currentView === 'interview'
        ? 'exam'
        : currentView;
    if (btn.dataset.view === navView) {
      btn.setAttribute('aria-current', 'page');
      // On phones the tab row scrolls sideways; keep the active tab visible.
      btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else {
      btn.removeAttribute('aria-current');
    }
  });
}

function mountActiveView(): void {
  mountToken += 1;
  cleanupCurrentView?.();
  cleanupCurrentView = null;

  document.title = viewTitle(currentView);
  updateNavActive();

  if (currentView === 'dashboard') {
    renderDashboardView(mainEl, appState, {
      onNavigate: (view, opts) => {
        if (view === 'flashcards') {
          const filter: FlashcardFilter = opts?.filterMissed
            ? 'missed'
            : opts?.filterDue
            ? 'due'
            : opts?.filterReview
            ? 'review'
            : opts?.filter6520
              ? '65-20'
              : 'all';
          flashcardsState = createInitialFlashcardsState(appState, filter);
        }
        navigateTo(view);
      },
      onOpenSettings: openSettings,
    });
    return;
  }

  if (currentView === 'path') {
    cleanupCurrentView = mountPathView(mainEl, {
      getState: () => appState,
      onRecordResult: (questionId, correct) => {
        appState = recordPracticeResult(appState, questionId, correct);
      },
      onLessonDone: (lessonId) => {
        appState = markLessonDone(appState, lessonId);
      },
      onUnitPassed: (unitId, lessonIds) => {
        appState = markUnitPassed(appState, unitId, lessonIds);
      },
      onReviewDone: () => {
        appState = markReviewDone(appState);
      },
      onNavigate: navigateTo,
      onOpenSettings: openSettings,
    });
    return;
  }

  if (currentView === 'interview') {
    mountLazy(lazyViews.interview, loadInterview, (m) => m.mountFullInterviewView(mainEl, {
      getState: () => appState,
      onRecordAttempt: (part, id, passed) => {
        appState = recordEnglishAttempt(appState, part, id, passed);
      },
      onRecordCivics: (questionId, correct) => {
        appState = recordPracticeResult(appState, questionId, correct);
      },
      onNavigate: navigateTo,
    }));
    return;
  }

  if (currentView === 'audio') {
    mountLazy(lazyViews.audio, loadAudio, (m) => m.mountAudioView(mainEl, { getState: () => appState }));
    return;
  }

  if (currentView === 'more') {
    renderMoreView(mainEl, navigateTo);
    return;
  }

  if (currentView === 'flashcards') {
    cleanupCurrentView = mountFlashcardsView(mainEl, flashcardsState, {
      getState: () => appState,
      onSetStatus: (questionId, status) => {
        appState = setQuestionStatus(appState, questionId, status);
      },
      onOpenSettings: openSettings,
    });
    return;
  }

  if (currentView === 'exam') {
    cleanupCurrentView = mountMockExamView(mainEl, {
      getState: () => appState,
      onRecordQuestionResult: (questionId, correct) => {
        appState = recordPracticeResult(appState, questionId, correct);
      },
      onCompleteExam: (record) => {
        appState = addExamRecord(appState, record);
      },
      onStartFullInterview: () => navigateTo('interview'),
      onPracticeReview: () => {
        flashcardsState = createInitialFlashcardsState(appState, 'review');
        navigateTo('flashcards');
      },
    });
    return;
  }

  if (currentView === 'english') {
    mountLazy(lazyViews.english, loadEnglish, (m) => m.mountEnglishTestView(mainEl, {
      getState: () => appState,
      onRecordAttempt: (part, id, passed) => {
        appState = recordEnglishAttempt(appState, part, id, passed);
      },
      onNavigate: (view) => navigateTo(view),
    }));
    return;
  }

  if (currentView === 'oral') {
    cleanupCurrentView = mountOralPracticeView(mainEl, {
      getState: () => appState,
      onRecordResult: (questionId, correct) => {
        appState = recordPracticeResult(appState, questionId, correct);
      },
    });
    return;
  }

  cleanupCurrentView = mountBankView(mainEl, {
    getState: () => appState,
    onSetStatus: (questionId, status) => {
      appState = setQuestionStatus(appState, questionId, status);
    },
  });
}

function focusViewHeading(): void {
  const heading = document.getElementById('main-heading');
  heading?.focus({ preventScroll: true });
}

function renderCurrentView(withTransition = false): void {
  const docWithVT = document as Document & {
    startViewTransition?: (update: () => void) => {
      finished: Promise<void>;
      ready: Promise<void>;
      updateCallbackDone: Promise<void>;
    };
  };

  if (!withTransition || typeof docWithVT.startViewTransition !== 'function') {
    mountActiveView();
    if (withTransition) focusViewHeading();
    return;
  }

  const transition = docWithVT.startViewTransition(() => {
    mountActiveView();
  });

  // A quick second tap skips the running animation; that is expected, not an error.
  transition.ready.catch(() => undefined);
  transition.updateCallbackDone.catch(() => undefined);

  // Mandatory accessibility routing after same-document view transitions.
  transition.finished
    .catch(() => undefined)
    .finally(() => {
      focusViewHeading();
    });
}

function navigateTo(view: AppView): void {
  if (view === currentView) {
    focusViewHeading();
    return;
  }
  currentView = view;
  window.scrollTo({ top: 0 });
  renderCurrentView(true);
  window.dispatchEvent(new Event('civics:view-change'));
}

document.querySelectorAll<HTMLButtonElement>('.nav-btn[data-view]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const view = btn.dataset.view as AppView;
    navigateTo(view);
  });
});

/** Text size, test-version subtitle and other settings reflected in the page shell. */
function applyAppearance(): void {
  document.documentElement.style.fontSize = `${Math.round(appState.settings.fontScale * 100)}%`;
  const subtitle = document.getElementById('brand-subtitle');
  if (subtitle) {
    subtitle.textContent = t(
      appState.settings.testVersion === '2008' ? 'app.subtitle2008' : 'app.subtitle2025',
    );
  }
}

// Footer links
const reportLink = document.getElementById('footer-report-link') as HTMLAnchorElement | null;
if (reportLink) reportLink.href = reportIssueUrl();
const codeLink = document.getElementById('footer-code-link') as HTMLAnchorElement | null;
if (codeLink) codeLink.href = REPO_URL;

// Language toggle (English <-> Spanish interface)
const langToggleBtn = document.getElementById('lang-toggle-btn') as HTMLButtonElement | null;
langToggleBtn?.addEventListener('click', () => {
  setLang(getLang() === 'es' ? 'en' : 'es');
});

onLangChange(() => {
  applyStaticTranslations();
  applyAppearance();
  renderCurrentView(false);
  if (settingsDialog.open) refreshSettingsModal();
});

// Offline support + "new version" banner
registerServiceWorker((applyUpdate) => {
  const banner = document.getElementById('update-banner');
  const button = document.getElementById('update-banner-btn');
  if (!banner || !button) return;
  banner.hidden = false;
  button.addEventListener('click', applyUpdate, { once: true });
});

// Spanish helper data loads in parallel with the first render.
void loadSpanishData();

// Initial render
applyStaticTranslations();
applyAppearance();
renderCurrentView(false);

// Prefetch the on-demand screens once the app is idle, so they open instantly (and work offline).
const prefetchViews = () => {
  void loadEnglish();
  void loadInterview();
  void loadAudio();
};
if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(prefetchViews, { timeout: 4000 });
else setTimeout(prefetchViews, 2000);

// "Install the app" card on the home screen follows the browser's install prompt.
initInstallPrompt();
onInstallAvailabilityChange(() => {
  if (currentView === 'dashboard') renderCurrentView(false);
});

// First visit: a short welcome to set the test, the state and the interview date.
if (shouldShowWelcome(appState)) showWelcome();

// iOS-style compact title: when the large title scrolls away, show it small in the bar.
const siteHeader = document.querySelector<HTMLElement>('.site-header');
if (siteHeader) {
  const compactTitle = document.createElement('span');
  compactTitle.className = 'header-title';
  compactTitle.setAttribute('aria-hidden', 'true');
  siteHeader.append(compactTitle);
  let ticking = false;
  const syncHeader = () => {
    ticking = false;
    const heading = document.getElementById('main-heading');
    const visible = heading && !heading.classList.contains('visually-hidden') ? heading.getBoundingClientRect().bottom > siteHeader.offsetHeight : true;
    const scrolled = window.scrollY > 8;
    siteHeader.classList.toggle('is-scrolled', scrolled && !visible);
    if (heading) compactTitle.textContent = heading.textContent?.trim() ?? '';
  };
  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(syncHeader);
    }
  }, { passive: true });
  window.addEventListener('civics:view-change', syncHeader);
}
