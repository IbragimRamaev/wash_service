import { takeSuccess, track, trackLink } from '@/lib/analytics/events.ts';
import { session } from './storage.ts';

const GTM_DELAY_MS = 3500;

function loadGtm(id: string): void {
  window.dataLayer ??= [];
  window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(id)}`;
  document.head.append(script);
}

/** GTM ждёт первого действия или паузы после загрузки, чтобы не мешать показу страницы. */
function scheduleGtm(id: string, immediately: boolean): void {
  if (immediately) {
    loadGtm(id);
    return;
  }
  const events = ['pointerdown', 'keydown', 'scroll'] as const;
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    for (const name of events) window.removeEventListener(name, start);
    loadGtm(id);
  };
  for (const name of events) window.addEventListener(name, start, { passive: true });
  window.addEventListener('load', () => setTimeout(start, GTM_DELAY_MS));
}

export function initTracking(): void {
  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element && event.target.closest('[data-track]');
    if (link instanceof HTMLElement) trackLink(link);
  });

  const isThanksPage = document.body.dataset['pageType'] === 'thanks';
  if (isThanksPage) {
    const success = takeSuccess(session);
    if (success) track('lead_success', success);
  }

  const gtmId = document.body.dataset['gtm'];
  if (gtmId) scheduleGtm(gtmId, isThanksPage);
}
