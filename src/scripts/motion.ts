import { local } from './storage.ts';
import { startWater } from './water.ts';

const KEY = 'motion';

/** Место курсора в долях элемента: отсюда вода заливает кнопку или карточку. */
function trackPointer(): void {
  document.addEventListener('pointerover', (event) => {
    if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
    const target = event.target.closest<HTMLElement>('.btn, .tile');
    if (!target || (event.relatedTarget instanceof Node && target.contains(event.relatedTarget)))
      return;
    const box = target.getBoundingClientRect();
    target.style.setProperty('--x', `${event.clientX - box.left}px`);
    target.style.setProperty('--y', `${event.clientY - box.top}px`);
  });
}

/** Карточки ниже экрана поднимаются, когда до них долистали. Прозрачными они не бывают. */
function riseOnScroll(): void {
  const items = [...document.querySelectorAll<HTMLElement>('[data-rise] > *')].filter(
    (item) => item.getBoundingClientRect().top > innerHeight,
  );
  const observer = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      target.classList.remove('rise-later');
      observer.unobserve(target);
    }
  });
  for (const item of items) {
    item.classList.add('rise-later');
    observer.observe(item);
  }
}

/** Шланг между шагами наполняется водой по мере прокрутки. */
function fillHose(): void {
  const hose = document.querySelector<HTMLElement>('[data-hose]');
  if (!hose) return;
  let queued = false;
  const update = () => {
    queued = false;
    const { top, height } = hose.getBoundingClientRect();
    const passed = (innerHeight * 0.8 - top) / (height + innerHeight * 0.2);
    hose.style.setProperty('--p', String(Math.min(1, Math.max(0, passed))));
  };
  const request = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  };
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', request, { passive: true });
  update();
}

export function initMotion(): void {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const button = document.querySelector<HTMLButtonElement>('[data-motion-toggle]');
  const machine = document.querySelector<HTMLElement>('[data-machine]');
  const setWater = machine ? startWater(machine) : undefined;
  const pauseText = button?.textContent.trim() ?? '';

  const apply = () => {
    const moving = !reduced.matches && local.getItem(KEY) !== 'off';
    root.classList.toggle('motion', moving);
    setWater?.(moving);
    if (!button) return;
    button.hidden = reduced.matches;
    button.textContent = moving ? pauseText : (button.dataset['play'] ?? '');
  };
  button?.addEventListener('click', () => {
    local.setItem(KEY, root.classList.contains('motion') ? 'off' : 'on');
    apply();
  });
  reduced.addEventListener('change', apply);
  apply();

  if (!root.classList.contains('motion')) return;
  trackPointer();
  riseOnScroll();
  fillHose();
}
