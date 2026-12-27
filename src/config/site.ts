import { isTodo } from './business.schema.ts';
import { business } from './business.ts';

/** Зона .invalid не существует: сайт без домена нельзя случайно принять за готовый. */
export const siteOrigin = isTodo(business.domain)
  ? 'https://todo-domain.invalid'
  : `https://${business.domain}`;
