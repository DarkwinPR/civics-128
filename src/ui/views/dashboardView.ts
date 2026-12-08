import { getExamRules } from '../../domain/examEngine';
import { appUrl } from '../../config';
import {
  CATEGORIES,
  CIVICS_QUESTIONS,
  displayNumber,
  findQuestionById,
  getTestVersion,
  isDynamicUnconfigured,
} from '../../domain/questions';
import { getLang, locale, t } from '../../i18n';
import {
  buildPath,
  buildStudyPlan,
  countLessons,
  countLessonsDone,
  findNextStep,
  sectionTitle,
  stepsRemaining,
} from '../../domain/learningPath';
import { mascotSvg } from '../mascot';
import { weeklySummary } from '../../domain/weekly';
import { computeAchievements, longestStreak } from '../../domain/achievements';
import { openDiplomaDialog, type DiplomaInfo } from '../components/diplomaDialog';
import { iconTile, lineIcon, progressRings } from '../icons';
import { requestStartNextLesson, requestStartReview } from './pathView';
import { dismissInstall, installMode, promptInstall } from '../../services/install';
import type { AppView, PersistedState } from '../../domain/types';
import { READING_SENTENCES, WRITING_SENTENCES } from '../../domain/englishTest';
import {
  countEnglishMastered,
  getEnglishProgress,
  getMostMissed,
  getPathProgress,
  localDayKey,
  getQuestionProgress,
  getStreak,
  getTodayCount,
  isDueForReview,
} from '../../services/storage';
import { escapeHtml, ICONS } from '../dom';

export interface DashboardCallbacks {
  onNavigate: (
    view: AppView,
    options?: { filterReview?: boolean; filter6520?: boolean; filterDue?: boolean; filterMissed?: boolean },
  ) => void;
  onOpenSettings: () => void;
}

export function renderDashboardView(
  container: HTMLElement,
  state: PersistedState,
  callbacks: DashboardCallbacks,
): void {
  const total = CIVICS_QUESTIONS.length;
  let mastered = 0;
  let review = 0;
  let mastered6520 = 0;
  let total6520 = 0;
  let unconfiguredStateCount = 0;

  for (const q of CIVICS_QUESTIONS) {
    const p = getQuestionProgress(state, q.id);
    if (p.status === 'mastered') mastered += 1;
    if (p.status === 'review') review += 1;
    if (q.is6520) {
      total6520 += 1;
      if (p.status === 'mastered') mastered6520 += 1;
    }
    if (isDynamicUnconfigured(q, state.settings.officials)) {
      unconfiguredStateCount += 1;
    }
  }

  const readinessPct = Math.round((mastered / total) * 100);
  const version = getTestVersion();
  const examRules = getExamRules('standard');
  const streak = getStreak(state);
  const todayCount = getTodayCount(state);
  const goal = state.settings.dailyGoal;
  const dueCount = CIVICS_QUESTIONS.filter((q) =>
    isDueForReview(getQuestionProgress(state, q.id)),
  ).length;
  const shareHref = `https://wa.me/?text=${encodeURIComponent(t('share.message', { url: appUrl() }))}`;
  const examsTaken = state.examHistory.length;
  const examsPassed = state.examHistory.filter((e) => e.passed).length;

  const missed = getMostMissed(state, CIVICS_QUESTIONS.map((q) => q.id), 5);
  const englishRead = countEnglishMastered(state, 'reading');
  const englishWrite = countEnglishMastered(state, 'writing');

  const categoryStats = CATEGORIES.map((cat) => {
    const items = CIVICS_QUESTIONS.filter((q) => q.category === cat);
    const done = items.filter((q) => getQuestionProgress(state, q.id).status === 'mastered').length;
    return { category: cat, done, total: items.length };
  });

  const install = installMode();
  const allUnits = buildPath(CIVICS_QUESTIONS, version);
  const pathProgress = getPathProgress(state);
  const next = findNextStep(allUnits, pathProgress);
  const nextUnit = next ? allUnits[next.unitIndex] : undefined;
  const plan = buildStudyPlan(state.settings.interviewDate, stepsRemaining(allUnits, pathProgress));
  const totalLessons = countLessons(allUnits);
  const lessonsDone = countLessonsDone(allUnits, pathProgress);
  const englishTotal = READING_SENTENCES.length + WRITING_SENTENCES.length;
  const english = getEnglishProgress(state);
  const today = localDayKey();
  const unitsPassedCount = allUnits.filter((u) => pathProgress.unitsPassed[u.id]).length;
  const achievements = computeAchievements({
    lessonsDone,
    totalLessons,
    unitsPassed: unitsPassedCount,
    totalUnits: allUnits.length,
    mastered,
    totalQuestions: total,
    bestStreak: Math.max(streak, longestStreak(state.activity)),
    examsPassed,
    englishMastered: englishRead + englishWrite,
  });
  const diploma: DiplomaInfo | null =
    allUnits.length > 0 && unitsPassedCount === allUnits.length
      ? {
          questions: CIVICS_QUESTIONS.length,
          units: allUnits.length,
          version,
          completedAt: Object.values(pathProgress.unitsPassed).sort().at(-1) ?? new Date().toISOString(),
        }
      : null;
  const englishToday = [english.reading, english.writing, english.interview].some((part) =>
    Object.values(part).some((p) => p.lastPracticedAt && localDayKey(new Date(p.lastPracticedAt)) === today),
  );
  const reviewDone = pathProgress.reviewDoneOn === today || dueCount === 0;
  const unitLessonsDone = nextUnit ? nextUnit.lessons.filter((l) => pathProgress.lessonsDone[l.id]).length : 0;
  const dateLabel = new Date().toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });
  const chevron = `<span class="row-chevron">${lineIcon('chevron', 16, 2.4)}</span>`;
  const doneMark = `<span class="row-done">${lineIcon('check', 18, 2.6)}</span>`;
  const planText = plan
    ? plan.status === 'done'
      ? t('path.planDone', { days: plan.daysLeft })
      : plan.status === 'past'
        ? t('path.planPast')
        : plan.perDay === 1
          ? t('home.planShortOne')
          : t('home.planShort', { days: plan.daysLeft, perDay: plan.perDay })
    : t('home.planNone');

  container.innerHTML = `
    <div class="home-layout">
    <header class="large-header">
      <div>
        <p class="large-eyebrow">${escapeHtml(dateLabel)}</p>
        <h1 id="main-heading" class="large-title" tabindex="-1">${escapeHtml(t('title.dashboard'))}</h1>
      </div>
      <span class="avatar-eagle" aria-hidden="true">${mascotSvg(todayCount >= goal ? 'flag' : 'stand', 40)}</span>
    </header>

    <section class="card ring-card" aria-label="${escapeHtml(t('home.ringsAria'))}">
      ${progressRings([
        { value: goal ? todayCount / goal : 0, color: 'var(--ring-goal)' },
        { value: totalLessons ? lessonsDone / totalLessons : 0, color: 'var(--ring-path)' },
        { value: englishTotal ? (englishRead + englishWrite) / englishTotal : 0, color: 'var(--ring-english)' },
      ])}
      <dl class="ring-legend">
        <div><dt class="ring-goal">${escapeHtml(t('home.ringGoal'))}</dt><dd>${Math.min(todayCount, goal)}<small>/${goal} ${escapeHtml(t('home.ringGoalUnit'))}</small></dd></div>
        <div><dt class="ring-path">${escapeHtml(t('home.ringPath'))}</dt><dd>${totalLessons ? Math.round((lessonsDone / totalLessons) * 100) : 0}<small>%</small></dd></div>
        <div><dt class="ring-english">${escapeHtml(t('home.ringEnglish'))}</dt><dd>${englishRead + englishWrite}<small>/${englishTotal} ${escapeHtml(t('home.ringEnglishUnit'))}</small></dd></div>
      </dl>
    </section>

    <section class="card continue-card" aria-labelledby="continue-title">
      <p class="card-eyebrow">${escapeHtml(next ? t('home.continue') : t('home.pathDoneShort'))}</p>
      <h2 id="continue-title">${escapeHtml(nextUnit ? sectionTitle(nextUnit.section, getLang()) : t('home.pathDone'))}</h2>
      ${
        next && nextUnit
          ? `<p class="card-sub">${escapeHtml(
              next.lessonIndex === -1
                ? t('home.continueExam')
                : t('home.continueLesson', { n: next.lessonIndex + 1, total: nextUnit.lessons.length }),
            )}</p>
            <progress class="thin-progress" max="${nextUnit.lessons.length}" value="${unitLessonsDone}" aria-label="${escapeHtml(t('home.unitProgress', { done: unitLessonsDone, total: nextUnit.lessons.length }))}"></progress>`
          : ''
      }
      <button type="button" class="btn btn--primary btn--block home-cta" data-continue>${escapeHtml(next ? (next.lessonIndex === -1 ? t('home.continueExamBtn') : t('home.continueBtn')) : t('home.reviewBtn'))}</button>
    </section>

    <h2 class="group-title">${escapeHtml(t('home.todayTitle'))}</h2>
    <ul class="group-list" role="list">
      <li>
        <button type="button" class="group-row" id="smart-review-btn" ${dueCount === 0 ? 'disabled' : ''}>
          ${iconTile('repeat', 'green')}
          <span class="row-text">${escapeHtml(t('path.todayReview'))}<small>${escapeHtml(dueCount ? t('path.todayReviewDetail', { n: Math.min(dueCount, 10) }) : t('path.todayReviewNone'))}</small></span>
          ${reviewDone ? doneMark : chevron}
        </button>
      </li>
      <li>
        <button type="button" class="group-row" data-go="path">
          ${iconTile('book', 'blue')}
          <span class="row-text">${escapeHtml(t('home.rowPath'))}<small>${escapeHtml(t('path.summary', { done: lessonsDone, total: totalLessons }))}</small></span>
          ${chevron}
        </button>
      </li>
      <li>
        <button type="button" class="group-row" data-go="english">
          ${iconTile('chat', 'orange')}
          <span class="row-text">${escapeHtml(t('path.todayEnglish'))}<small>${escapeHtml(t('path.todayEnglishDetail'))}</small></span>
          ${englishToday ? doneMark : chevron}
        </button>
      </li>
    </ul>

    <ul class="group-list" role="list">
      <li>
        <button type="button" class="group-row" id="dashboard-plan-settings">
          ${iconTile('calendar', 'red')}
          <span class="row-text">${escapeHtml(plan ? t('home.interviewIn', { days: Math.max(0, plan.daysLeft) }) : t('settings.interviewDate'))}<small>${escapeHtml(planText)}</small></span>
          ${chevron}
        </button>
      </li>
      <li>
        <button type="button" class="group-row" data-go="exam">
          ${iconTile('person', 'purple')}
          <span class="row-text">${escapeHtml(t('mock.fullCardTitle'))}<small>${escapeHtml(t('home.interviewSub'))}</small></span>
          ${chevron}
        </button>
      </li>
    </ul>

    ${
      install !== 'none'
        ? `<section class="card install-card" aria-labelledby="install-heading">
            ${iconTile('phone', 'blue')}
            <div>
              <h2 id="install-heading">${escapeHtml(t('install.title'))}</h2>
              <p>${escapeHtml(install === 'ios' ? t('install.iosSteps') : t('install.lead'))}</p>
              <div class="install-actions">
                ${install === 'prompt' ? `<button type="button" class="btn btn--primary" id="install-btn">${escapeHtml(t('install.button'))}</button>` : ''}
                <button type="button" class="btn btn--ghost" id="install-later">${escapeHtml(t('install.later'))}</button>
              </div>
            </div>
          </section>`
        : ''
    }

    ${
      unconfiguredStateCount > 0
        ? `
      <div class="notice notice--gold home-notice">
        <span>
          <strong>${escapeHtml(t('dashboard.personalizeTitle'))}</strong> ${escapeHtml(t('dashboard.personalizeBody', { count: unconfiguredStateCount }))}
        </span>
        <button type="button" id="dashboard-open-settings" class="btn btn--secondary">
          ${escapeHtml(t('dashboard.setOfficials'))}
        </button>
      </div>
    `
        : ''
    }

    <p class="streak-line">${lineIcon('star', 16, 2)} ${escapeHtml(t('home.streakLine', { n: streak, pct: readinessPct }))}</p>
    </div>

    <h2 class="home-section-title">${escapeHtml(t('home.progressTitle'))}</h2>
    ${diploma ? renderDiplomaCard() : ''}
    ${renderWeekChart(state)}
    ${renderAchievements(achievements)}
    <section class="stats-grid" aria-label="${escapeHtml(t('dashboard.statsAria'))}">
      <div class="stat-card stat-card--blue">
        <span class="stat-icon">${ICONS.target}</span>
        <span class="stat-label">${escapeHtml(t('dashboard.statMastered'))}</span>
        <span class="stat-number">${mastered} <span style="font-size:1rem;font-weight:600;color:var(--text-muted)">/ ${total}</span></span>
        <span class="stat-sub">${escapeHtml(t('dashboard.remaining', { n: total - mastered }))}</span>
      </div>

      <div class="stat-card stat-card--red">
        <span class="stat-icon">${ICONS.flag}</span>
        <span class="stat-label">${escapeHtml(t('dashboard.statReview'))}</span>
        <span class="stat-number" style="color:${review > 0 ? 'var(--crimson)' : 'inherit'}">${review}</span>
        <span class="stat-sub">
          ${
            review > 0
              ? `<button type="button" class="btn btn--ghost" id="drill-review-btn" style="padding:0;min-block-size:auto;color:var(--brand);text-decoration:underline;">${escapeHtml(t('dashboard.practiceFlagged'))}</button>`
              : escapeHtml(t('dashboard.noFlagged'))
          }
        </span>
      </div>

      <div class="stat-card stat-card--gold">
        <span class="stat-icon">${ICONS.star}</span>
        <span class="stat-label">${escapeHtml(t('dashboard.stat6520'))}</span>
        <span class="stat-number">${mastered6520} <span style="font-size:1rem;font-weight:600;color:var(--text-muted)">/ ${total6520}</span></span>
        <span class="stat-sub">
          <button type="button" class="btn btn--ghost" id="drill-6520-btn" style="padding:0;min-block-size:auto;color:var(--brand);text-decoration:underline;">${escapeHtml(t('dashboard.study6520'))}</button>
        </span>
      </div>

      <div class="stat-card stat-card--green">
        <span class="stat-icon">${ICONS.trophy}</span>
        <span class="stat-label">${escapeHtml(t('dashboard.statExams'))}</span>
        <span class="stat-number">${examsPassed} <span style="font-size:1rem;font-weight:600;color:var(--text-muted)">/ ${examsTaken}</span></span>
        <span class="stat-sub">${escapeHtml(examsTaken === 0 ? t('dashboard.firstExam', { n: examRules.maxQuestions }) : t('dashboard.passedThreshold'))}</span>
      </div>
    </section>

    ${
      missed.length > 0
        ? `
    <section class="surface-card missed-card" aria-labelledby="missed-heading">
      <div class="missed-card-head">
        <div>
          <h2 id="missed-heading">${escapeHtml(t('dashboard.missedHeading'))}</h2>
          <p class="field-hint" style="margin:0;">${escapeHtml(t('dashboard.missedHelp'))}</p>
        </div>
        <button type="button" class="btn btn--primary" id="drill-missed-btn">${escapeHtml(t('dashboard.missedPractice'))}</button>
      </div>
      <ol class="missed-list" role="list">
        ${missed
          .map((m) => {
            const q = findQuestionById(m.id);
            if (!q) return '';
            return `<li>
              <span class="missed-number">${displayNumber(q)}</span>
              <span class="missed-text" lang="en">${escapeHtml(q.question)}</span>
              <span class="missed-count">${escapeHtml(t('dashboard.missedCount', { n: m.misses, total: m.attempts }))}</span>
            </li>`;
          })
          .join('')}
      </ol>
    </section>`
        : ''
    }

    <section class="surface-card english-mini" aria-labelledby="english-mini-heading">
      ${iconTile('chat', 'green')}
      <div>
        <h2 id="english-mini-heading">${escapeHtml(t('dashboard.englishHeading'))}</h2>
        <p class="field-hint" style="margin:0;">${escapeHtml(t('dashboard.englishSummary', { r: englishRead, rt: READING_SENTENCES.length, w: englishWrite, wt: WRITING_SENTENCES.length }))}</p>
      </div>
      <button type="button" class="btn btn--secondary" data-go="english">${escapeHtml(t('dashboard.englishGo'))}</button>
    </section>

    <div class="dashboard-columns">
      <section class="surface-card" aria-labelledby="cat-heading">
        <h2 id="cat-heading" style="margin:0 0 1rem;font-size:1.15rem;">${escapeHtml(t('dashboard.categoryHeading'))}</h2>
        <ul class="category-list" role="list">
          ${categoryStats
            .map(
              (c) => `
            <li>
              <div class="category-row-head">
                <strong>${escapeHtml(t(`category.${c.category}`))}</strong>
                <span>${c.done} / ${c.total}</span>
              </div>
              <progress class="progress-track progress-track--success" max="${c.total}" value="${c.done}" aria-label="${escapeHtml(t('dashboard.categoryAria', { category: t(`category.${c.category}`), done: c.done, total: c.total }))}"></progress>
            </li>
          `,
            )
            .join('')}
        </ul>
      </section>

      <section class="surface-card" aria-labelledby="history-heading">
        <h2 id="history-heading" style="margin:0 0 1rem;font-size:1.15rem;">${escapeHtml(t('dashboard.historyHeading'))}</h2>
        ${
          state.examHistory.length === 0
            ? `<p style="margin:0;color:var(--text-secondary);">${escapeHtml(t('dashboard.noExams', { year: version, max: examRules.maxQuestions, pass: examRules.passThreshold, fail: examRules.failThreshold }))}</p>`
            : `
          <ul class="history-list" role="list">
            ${state.examHistory
              .slice(0, 5)
              .map((rec) => {
                const dateStr = new Date(rec.date).toLocaleDateString(locale(), {
                  month: 'short',
                  day: 'numeric',
                });
                return `
                  <li class="history-item">
                    <div>
                      <strong>${escapeHtml(rec.mode === '65-20' ? t('dashboard.exam6520') : t('dashboard.examStandard', { year: rec.version ?? '2025' }))}</strong>
                      <div style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(t('dashboard.historyMeta', { date: dateStr, n: rec.asked }))}</div>
                    </div>
                    <div class="badge-row">
                      <span style="font-weight:700;font-variant-numeric:tabular-nums;">${rec.correct}/${rec.asked}</span>
                      <span class="badge ${rec.passed ? 'badge--mastered' : 'badge--review'}">
                        ${escapeHtml(rec.passed ? t('dashboard.passed') : t('dashboard.notPassed'))}
                      </span>
                    </div>
                  </li>
                `;
              })
              .join('')}
          </ul>
        `
        }
      </section>
    </div>
    <p class="home-share"><a class="btn btn--secondary" href="${shareHref}" target="_blank" rel="noopener noreferrer">${lineIcon('share', 18, 2)} ${escapeHtml(t('share.whatsapp'))}</a> <span class="field-hint">${escapeHtml(t('dashboard.shareHelp'))}</span></p>
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.go as AppView;
      callbacks.onNavigate(target);
    });
  });

  container.querySelector('#dashboard-open-settings')?.addEventListener('click', () => {
    callbacks.onOpenSettings();
  });

  container.querySelector('[data-continue]')?.addEventListener('click', () => {
    if (next) requestStartNextLesson();
    callbacks.onNavigate(next ? 'path' : 'flashcards', next ? undefined : { filterDue: true });
  });

  container.querySelector('#install-btn')?.addEventListener('click', () => {
    void promptInstall();
  });
  container.querySelector('#install-later')?.addEventListener('click', () => dismissInstall());
  container.querySelector('[data-diploma]')?.addEventListener('click', () => {
    if (diploma) openDiplomaDialog(diploma);
  });

  container.querySelector('#dashboard-plan-settings')?.addEventListener('click', () => {
    if (plan) callbacks.onNavigate('path');
    else callbacks.onOpenSettings();
  });

  container.querySelector('#smart-review-btn')?.addEventListener('click', () => {
    requestStartReview();
    callbacks.onNavigate('path');
  });

  container.querySelector('#drill-review-btn')?.addEventListener('click', () => {
    callbacks.onNavigate('flashcards', { filterReview: true });
  });

  container.querySelector('#drill-missed-btn')?.addEventListener('click', () => {
    callbacks.onNavigate('flashcards', { filterMissed: true });
  });

  container.querySelector('#drill-6520-btn')?.addEventListener('click', () => {
    callbacks.onNavigate('flashcards', { filter6520: true });
  });
}

function renderWeekChart(state: PersistedState): string {
  const week = weeklySummary(state.activity);
  const peak = Math.max(1, ...week.days.map((d) => d.count), week.previousAverage);
  const scale = peak * 1.1;
  const change =
    week.changePct === null
      ? t('home.weekFirst')
      : week.changePct > 0
        ? t('home.weekUp', { pct: week.changePct })
        : week.changePct < 0
          ? t('home.weekDown', { pct: Math.abs(week.changePct) })
          : t('home.weekSame');
  const trend = week.changePct === null ? '' : week.changePct >= 0 ? 'is-up' : 'is-down';
  const bars = week.days
    .map((d) => {
      const short = d.date.toLocaleDateString(locale(), { weekday: 'narrow' });
      const long = d.date.toLocaleDateString(locale(), { weekday: 'long' });
      const h = d.count ? Math.max(4, (d.count / scale) * 100) : 0;
      return `<li class="week-bar${d.isToday ? ' is-today' : ''}" aria-label="${escapeHtml(t('home.weekDay', { day: long, n: d.count }))}">
          <span class="week-bar-track"><span class="week-bar-fill" style="block-size:${h.toFixed(1)}%"></span></span>
          <span class="week-bar-day" aria-hidden="true">${escapeHtml(short)}</span>
        </li>`;
    })
    .join('');
  const avgLine =
    week.previousAverage > 0
      ? `<span class="week-avg" style="--avg:${(week.previousAverage / scale).toFixed(3)}"><span>${escapeHtml(t('home.weekAvg'))}</span></span>`
      : '';
  return `
    <section class="surface-card week-card" aria-labelledby="week-heading">
      <div class="week-head">
        <div>
          <h3 id="week-heading" class="week-eyebrow">${escapeHtml(t('home.weekTitle'))}</h3>
          <p class="week-total">${escapeHtml(t('home.weekTotal', { n: week.total }))}</p>
          <p class="week-change ${trend}">${escapeHtml(change)}</p>
          <p class="week-active">${escapeHtml(t('home.weekActive', { n: week.activeDays }))}</p>
        </div>
      </div>
      <div class="week-plot">
        <ol class="week-bars" aria-label="${escapeHtml(t('home.weekAria'))}">${bars}</ol>
        ${avgLine}
      </div>
    </section>`;
}

function renderDiplomaCard(): string {
  return `
    <section class="surface-card diploma-card" aria-labelledby="diploma-card-title">
      ${iconTile('trophy', 'orange')}
      <div>
        <h3 id="diploma-card-title">${escapeHtml(t('diploma.cardTitle'))}</h3>
        <p class="field-hint">${escapeHtml(t('diploma.cardBody'))}</p>
        <button type="button" class="btn btn--primary" data-diploma>${escapeHtml(t('diploma.open'))}</button>
      </div>
    </section>`;
}

function renderAchievements(list: ReturnType<typeof computeAchievements>): string {
  const earned = list.filter((a) => a.done).length;
  const items = list
    .map((a) => {
      const name = t(`ach.${a.id}`, { n: a.goal });
      const aria = a.done ? t('ach.doneAria', { name }) : t('ach.progressAria', { name, value: a.value, goal: a.goal });
      const pct = a.goal ? a.value / a.goal : 0;
      return `<li class="ach${a.done ? ' is-done' : ''}" aria-label="${escapeHtml(aria)}">
          <span class="ach-medal icon-tile--${a.done ? a.color : 'gray'}" style="--p:${pct.toFixed(3)}" aria-hidden="true">${lineIcon(a.icon, 22, 2)}</span>
          <span class="ach-name" aria-hidden="true">${escapeHtml(name)}</span>
          <span class="ach-sub" aria-hidden="true">${a.done ? lineIcon('check', 12, 3) : `${a.value}/${a.goal}`}</span>
        </li>`;
    })
    .join('');
  return `
    <section class="surface-card ach-card" aria-labelledby="ach-heading">
      <div class="ach-head">
        <h3 id="ach-heading">${escapeHtml(t('ach.title'))}</h3>
        <span class="field-hint">${escapeHtml(t('ach.count', { n: earned, total: list.length }))}</span>
      </div>
      <ul class="ach-row">${items}</ul>
    </section>`;
}
