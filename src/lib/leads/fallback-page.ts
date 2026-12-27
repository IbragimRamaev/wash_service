import { business } from '../../config/business.ts';
import { localizedPath, ui, type Lang } from '../../i18n/ui.ts';
import { createFacts } from '../facts.ts';
import { escapeHtml as e } from './message.ts';
import { attributionKeys } from './attribution-keys.ts';
import { issueIds, type LeadField, type LeadResponse } from './schema.ts';

interface FallbackInput {
  lang: Lang;
  fields: Record<string, string>;
  result: Extract<LeadResponse, { ok: false }>;
}

/** Ответ формы без JavaScript: ошибка, способы связаться и та же форма с введёнными данными. */
export function renderFallbackPage({ lang, fields, result }: FallbackInput): string {
  const t = ui[lang];
  const facts = createFacts(business, lang);
  const value = (name: string) => e(fields[name] ?? '');
  const errorOf = (name: LeadField) => {
    const code = result.fields?.[name];
    return code ? `<p class="error" id="${name}-error">${e(t.fieldErrors[code])}</p>` : '';
  };
  const invalid = (name: LeadField) =>
    result.fields?.[name] ? ` aria-invalid="true" aria-describedby="${name}-error"` : '';
  const hidden = ['lang', 'page', ...attributionKeys]
    .filter((name) => fields[name])
    .map((name) => `<input type="hidden" name="${name}" value="${value(name)}">`)
    .join('');
  const options = issueIds
    .map(
      (id) =>
        `<option value="${id}"${fields['issue'] === id ? ' selected' : ''}>${e(t.issues[id])}</option>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${e(t.form.errorTitle)}</title>
<link rel="stylesheet" href="/form-fallback.css">
</head>
<body>
<main>
<h1>${e(t.form.errorTitle)}</h1>
<p role="alert">${e(t.formErrors[result.error])}</p>
<p>${e(t.form.helpContact)}</p>
<p><a href="${e(facts.phoneHref)}">${e(t.call)}: ${e(facts.phone)}</a></p>
<p><a href="${e(facts.whatsappHref)}">${e(t.whatsapp)}</a></p>
<form method="post" action="/api/lead">
${hidden}
<label for="phone">${e(t.form.phone)}</label>
${errorOf('phone')}
<input id="phone" name="phone" type="tel" autocomplete="tel" required value="${value('phone')}"${invalid('phone')}>
<label for="name">${e(t.form.name)} (${e(t.form.optional)})</label>
${errorOf('name')}
<input id="name" name="name" autocomplete="name" value="${value('name')}"${invalid('name')}>
<label for="issue">${e(t.form.issue)} (${e(t.form.optional)})</label>
${errorOf('issue')}
<select id="issue" name="issue"${invalid('issue')}><option value="">${e(t.form.issueEmpty)}</option>${options}</select>
<label for="comment">${e(t.form.comment)} (${e(t.form.optional)})</label>
${errorOf('comment')}
<textarea id="comment" name="comment" rows="4"${invalid('comment')}>${value('comment')}</textarea>
<button type="submit">${e(t.form.submit)}</button>
</form>
<p><a href="${localizedPath('/', lang)}">${e(t.form.back)}</a></p>
</main>
</body>
</html>`;
}
