import { localizedPath, type Lang } from '../i18n/ui.ts';

export type TextPart =
  | { type: 'text' | 'strong' | 'todo'; text: string }
  | { type: 'link'; text: string; href: string };

const PATTERN = /\[([^\]]+)\]\((\/[^)]*)\)|\*\*([^*]+)\*\*|(TODO_[A-Z0-9_]+)/g;

/** Разбирает короткую разметку текстов: [ссылка](/путь/), **важно** и заглушки TODO_… */
export function parseRichText(source: string, lang: Lang): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of source.matchAll(PATTERN)) {
    if (match.index > last) parts.push({ type: 'text', text: source.slice(last, match.index) });
    const [whole, linkText, path, strong, todo] = match;
    if (linkText && path) {
      parts.push({ type: 'link', text: linkText, href: localizedPath(path, lang) });
    } else if (strong) parts.push({ type: 'strong', text: strong });
    else if (todo) parts.push({ type: 'todo', text: todo });
    last = match.index + whole.length;
  }
  if (last < source.length) parts.push({ type: 'text', text: source.slice(last) });
  return parts;
}
