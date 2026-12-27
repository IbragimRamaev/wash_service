/** Меню работает и без скрипта. Здесь только закрытие по Escape и нажатию мимо. */
export function initMenu(): void {
  const menu = document.querySelector<HTMLDetailsElement>('[data-menu]');
  if (!menu) return;
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !menu.open) return;
    menu.open = false;
    menu.querySelector('summary')?.focus();
  });
  document.addEventListener('click', (event) => {
    const { target } = event;
    if (!(target instanceof Element)) return;
    if (!menu.contains(target) || target.closest('a')) menu.open = false;
  });
}

export function initMap(): void {
  const container = document.querySelector<HTMLElement>('[data-map]');
  container?.querySelector('a')?.addEventListener('click', (event) => {
    event.preventDefault();
    const frame = document.createElement('iframe');
    frame.src =
      'https://www.openstreetmap.org/export/embed.html?bbox=74.48,42.80,74.72,42.94&layer=mapnik';
    frame.title = container.dataset['mapTitle'] ?? '';
    frame.className = 'aspect-[4/3] w-full rounded-md border border-line';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    container.replaceChildren(frame);
  });
}
