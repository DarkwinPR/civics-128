import type { AppView } from '../../domain/types';
import { t } from '../../i18n';
import { escapeHtml } from '../dom';
import { iconTile, lineIcon } from '../icons';

/** Secondary study tools, so the main menu stays short. */
export function renderMoreView(container: HTMLElement, onNavigate: (view: AppView) => void): void {
  const items: Array<{ view: AppView; icon: string; color: Parameters<typeof iconTile>[1]; title: string; body: string }> = [
    { view: 'flashcards', icon: 'cards', color: 'blue', title: t('nav.flashcards'), body: t('more.flashcards') },
    { view: 'oral', icon: 'mic', color: 'red', title: t('nav.oral'), body: t('more.oral') },
    { view: 'audio', icon: 'headphones', color: 'purple', title: t('nav.audio'), body: t('more.audio') },
    { view: 'bank', icon: 'list', color: 'gray', title: t('nav.bank'), body: t('more.bank') },
  ];
  container.innerHTML = `
    <div class="home-layout">
    <header class="large-header">
      <div>
        <h1 id="main-heading" class="large-title" tabindex="-1">${escapeHtml(t('nav.more'))}</h1>
      </div>
    </header>
    <ul class="group-list" role="list">
      ${items
        .map(
          (i) => `
        <li>
          <button type="button" class="group-row more-card" data-go="${i.view}">
            ${iconTile(i.icon, i.color)}
            <span class="row-text">${escapeHtml(i.title)}<small>${escapeHtml(i.body)}</small></span>
            <span class="row-chevron">${lineIcon('chevron', 16, 2.4)}</span>
          </button>
        </li>`,
        )
        .join('')}
    </ul>
    </div>`;
  container.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((btn) =>
    btn.addEventListener('click', () => onNavigate(btn.dataset.go as AppView)),
  );
}
