/** Приводит кыргызстанский номер к +996XXXXXXXXX. Возвращает null, если это не номер. */
export function normalizePhone(input: string): string | null {
  if (/[^\d\s()+.\-–\u00a0]/.test(input)) return null;
  const digits = input.replace(/\D/g, '').replace(/^00(?=996)/, '');
  const national = /^(?:996|0)?([2-9]\d{8})$/.exec(digits)?.[1];
  return national ? `+996${national}` : null;
}

/** +996700123456 → +996 700 123 456 */
export function formatPhone(phone: string): string {
  return phone.replace(/^\+996(\d{3})(\d{3})(\d{3})$/, '+996 $1 $2 $3');
}
