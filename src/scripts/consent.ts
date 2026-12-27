import { rememberAttribution } from '@/lib/analytics/attribution.ts';
import { gtag } from './gtag.js';

type Choice = 'granted' | 'denied';
const KEY = 'consent';

const readChoice = (): Choice | null => {
  const saved = localStorage.getItem(KEY);
  return saved === 'granted' || saved === 'denied' ? saved : null;
};

const signals = (choice: Choice) => ({
  ad_storage: choice,
  ad_user_data: choice,
  ad_personalization: choice,
  analytics_storage: choice,
});

export function initConsent(): void {
  const saved = readChoice();
  gtag('consent', 'default', signals('denied'));
  if (saved === 'granted') gtag('consent', 'update', signals('granted'));
  rememberAttribution(sessionStorage, location.search, saved === 'granted');

  const banner = document.querySelector<HTMLElement>('[data-consent]');
  const openButton = document.querySelector<HTMLElement>('[data-consent-open]');
  if (!banner || !openButton) return;

  if (!saved) banner.hidden = false;
  openButton.hidden = false;
  openButton.addEventListener('click', () => {
    banner.hidden = false;
    banner.querySelector('button')?.focus();
  });
  for (const button of banner.querySelectorAll<HTMLElement>('[data-consent-choice]')) {
    button.addEventListener('click', () => {
      const choice: Choice = button.dataset['consentChoice'] === 'granted' ? 'granted' : 'denied';
      localStorage.setItem(KEY, choice);
      gtag('consent', 'update', signals(choice));
      rememberAttribution(sessionStorage, location.search, choice === 'granted');
      banner.hidden = true;
    });
  }
}
