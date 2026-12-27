const COUNT = 17;
const LEFT = 100;
const STEP = 200 / (COUNT - 1);
const LEVEL = 270;
const BOTTOM = 470;

/** Плавная линия через точки: середины соседних точек соединены квадратичными кривыми. */
export function surfacePath(heights: readonly number[]): string {
  const point = (index: number) => ({
    x: LEFT + index * STEP,
    y: LEVEL + (heights[index] ?? 0),
  });
  const first = point(0);
  let path = `M${first.x} ${first.y.toFixed(1)}`;
  for (let index = 1; index < heights.length - 1; index++) {
    const a = point(index);
    const b = point(index + 1);
    path += `Q${a.x} ${a.y.toFixed(1)} ${(a.x + b.x) / 2} ${((a.y + b.y) / 2).toFixed(1)}`;
  }
  const last = point(heights.length - 1);
  return `${path}L${last.x} ${last.y.toFixed(1)}V${BOTTOM}H${LEFT}Z`;
}

/** Один шаг пружин: каждая точка тянется к уровню покоя и к соседям. */
export function stepWater(heights: number[], speeds: number[]): void {
  const before = [...heights];
  for (const [index, height] of before.entries()) {
    const left = before[index - 1] ?? height;
    const right = before[index + 1] ?? height;
    const speed =
      ((speeds[index] ?? 0) - height * 0.012 + (left + right - 2 * height) * 0.2) * 0.985;
    speeds[index] = speed;
    heights[index] = Math.max(-34, Math.min(34, height + speed));
  }
}

/**
 * Вода в барабане. Качается сама, отвечает на курсор и на прокрутку страницы.
 * Считается, только пока машина на экране. Возвращает включатель движения.
 */
export function startWater(machine: HTMLElement): (moving: boolean) => void {
  const surface = machine.querySelector<SVGPathElement>('[data-water]');
  const drawing = machine.querySelector('svg');
  if (!surface || !drawing) return () => undefined;

  const heights = Array.from({ length: COUNT }, () => 0);
  const speeds = Array.from({ length: COUNT }, () => 0);
  let moving = false;
  let visible = false;
  let frame = 0;
  let lastTime = 0;
  let lastScroll = scrollY;

  const push = (index: number, force: number) => {
    if (index >= 0 && index < COUNT) speeds[index] = (speeds[index] ?? 0) + force;
  };

  const draw = (time: number) => {
    // Скорость не зависит от частоты экрана: физика идёт шагами по 1/60 секунды.
    const steps = Math.min(3, Math.max(1, Math.round((time - lastTime) / 16.7)));
    if (time - lastTime >= 12) {
      lastTime = time;
      const scrolled = Math.max(-40, Math.min(40, scrollY - lastScroll));
      lastScroll = scrollY;
      if (scrolled !== 0) {
        for (let index = 0; index < COUNT; index++)
          push(index, (index / (COUNT - 1) - 0.5) * scrolled * 0.045);
      }
      for (let step = 0; step < steps; step++) {
        push(1, Math.sin(time / 520) * 0.32);
        push(COUNT - 2, Math.sin(time / 610 + 2) * 0.32);
        stepWater(heights, speeds);
      }
      surface.setAttribute('d', surfacePath(heights));
    }
    frame = requestAnimationFrame(draw);
  };

  const update = () => {
    cancelAnimationFrame(frame);
    machine.classList.toggle('live', moving && visible);
    if (!moving || !visible) return;
    lastScroll = scrollY;
    lastTime = performance.now();
    frame = requestAnimationFrame(draw);
  };

  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    update();
  }).observe(machine);

  drawing.addEventListener('pointermove', (event) => {
    if (!moving) return;
    const box = drawing.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 400;
    const index = Math.round((x - LEFT) / STEP);
    const force = Math.max(
      -3,
      Math.min(3, event.movementY * 0.35 + Math.abs(event.movementX) * 0.12),
    );
    push(index - 1, force / 2);
    push(index, force);
    push(index + 1, force / 2);
  });

  return (next) => {
    moving = next;
    update();
  };
}
