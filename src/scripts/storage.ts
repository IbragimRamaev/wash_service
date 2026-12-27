import { safeStorage } from '@/lib/analytics/storage.ts';

export const local = safeStorage(() => localStorage);
export const session = safeStorage(() => sessionStorage);
