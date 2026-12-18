import i18n from '@/i18n';

// A tiny form system for the admin area: describe the fields once,
// the editor renders inputs and converts the values for the server.

export type SelectOption = { value: string; label: string };

export type Field =
  | { key: string; label: string; type: 'text' | 'multiline' | 'url'; hint?: string; required?: boolean }
  | { key: string; label: string; type: 'number'; hint?: string; required?: boolean; decimal?: boolean }
  | { key: string; label: string; type: 'switch'; hint?: string }
  | { key: string; label: string; type: 'localized'; hint?: string; multiline?: boolean; required?: boolean }
  | { key: string; label: string; type: 'datetime' | 'date'; hint?: string; required?: boolean }
  | { key: string; label: string; type: 'select'; options: SelectOption[]; hint?: string; allowEmpty?: boolean }
  | { key: string; label: string; type: 'list'; hint?: string }
  | { key: string; label: string; type: 'json'; hint?: string };

export const LANGS = ['de', 'en'] as const;

// Draft = what the inputs show (strings, booleans, {de, en}).
export type Draft = Record<string, unknown>;

function pad(n: number) {
  return String(n).padStart(2, '0');
}

// Local time "2026-12-24 18:00" (the phone's time zone).
export function toLocalDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function parseLocalDateTime(text: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?$/.exec(text.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function todayString(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function toDraft(fields: Field[], record: Record<string, unknown> | null | undefined): Draft {
  const draft: Draft = {};
  for (const f of fields) {
    const value = record?.[f.key];
    switch (f.type) {
      case 'switch':
        draft[f.key] = value === undefined || value === null ? true : !!value;
        break;
      case 'localized': {
        const obj = (value ?? {}) as Record<string, string>;
        draft[f.key] = Object.fromEntries(LANGS.map((l) => [l, obj[l] ?? '']));
        break;
      }
      case 'datetime':
        draft[f.key] = toLocalDateTime(value as string | null);
        break;
      case 'list':
        draft[f.key] = Array.isArray(value) ? value.join(', ') : '';
        break;
      case 'json':
        draft[f.key] = value === undefined ? '' : JSON.stringify(value, null, 2);
        break;
      case 'number':
        draft[f.key] = value === undefined || value === null ? '' : String(value);
        break;
      default:
        draft[f.key] = value === undefined || value === null ? '' : String(value);
    }
  }
  return draft;
}

export class FormError extends Error {}

function invalid(field: Field): never {
  throw new FormError(i18n.t('admin.form.invalid', { field: field.label }));
}

// Turns the draft into the payload for the server. Throws FormError with a readable message.
export function fromDraft(fields: Field[], draft: Draft): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const raw = draft[f.key];
    switch (f.type) {
      case 'switch':
        out[f.key] = !!raw;
        break;
      case 'localized': {
        const obj = (raw ?? {}) as Record<string, string>;
        const clean = Object.fromEntries(
          Object.entries(obj)
            .map(([k, v]) => [k, (v ?? '').trim()])
            .filter(([, v]) => v !== ''),
        );
        if (f.required && Object.keys(clean).length === 0) invalid(f);
        out[f.key] = clean;
        break;
      }
      case 'number': {
        const text = String(raw ?? '').trim().replace(',', '.');
        if (text === '') {
          if (f.required) invalid(f);
          out[f.key] = null;
          break;
        }
        const n = Number(text);
        if (!Number.isFinite(n) || (!f.decimal && !Number.isInteger(n))) invalid(f);
        out[f.key] = n;
        break;
      }
      case 'datetime': {
        const text = String(raw ?? '').trim();
        if (text === '') {
          if (f.required) invalid(f);
          out[f.key] = null;
          break;
        }
        const iso = parseLocalDateTime(text);
        if (!iso) invalid(f);
        out[f.key] = iso;
        break;
      }
      case 'date': {
        const text = String(raw ?? '').trim();
        if (text === '') {
          if (f.required) invalid(f);
          out[f.key] = null;
          break;
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) invalid(f);
        out[f.key] = text;
        break;
      }
      case 'list': {
        const items = String(raw ?? '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        out[f.key] = items.length ? items : null;
        break;
      }
      case 'json': {
        const text = String(raw ?? '').trim();
        if (text === '') invalid(f);
        try {
          out[f.key] = JSON.parse(text);
        } catch {
          invalid(f);
        }
        break;
      }
      case 'select': {
        const v = String(raw ?? '');
        out[f.key] = v === '' ? null : v;
        break;
      }
      default: {
        const text = String(raw ?? '').trim();
        if (f.required && text === '') invalid(f);
        out[f.key] = text === '' ? null : text;
      }
    }
  }
  return out;
}

// "{de: 'Hallo', en: 'Hi'}" -> the text in the app language (for lists).
export function pickLang(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  const obj = value as Record<string, string>;
  return obj[i18n.language] || obj.de || obj.en || Object.values(obj)[0] || '';
}
