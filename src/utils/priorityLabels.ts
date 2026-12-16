/**
 * Strips redundant parenthetical priority code suffixes like "(A1)" or "(E1)"
 * from descriptive priority labels without altering stored codes or ranks.
 */
export function stripPriorityCodeSuffix(label: string | undefined | null): string {
  const raw = String(label || '').trim();
  if (!raw) return '';
  return raw.replace(/\s*[（(]\s*[A-Za-z]\d+\s*[)）]\s*$/u, '').trim();
}

const CANONICAL_IMPORTANCE_LABELS: Record<string, string> = {
  A1: 'حیاتی',
  A2: 'بسیار مهم',
  A3: 'مهم',
  B1: 'متوسط بالا',
  B2: 'متوسط',
  B3: 'متوسط رو به پایین',
  C1: 'فرعی بالا',
  C2: 'فرعی',
  C3: 'کمترین',
};

/**
 * Formats an importance dropdown option cleanly as "A1 – حیاتی" without
 * repeating the word "اولویت" or trailing parenthetical codes.
 */
export function formatImportanceOptionLabel(
  code: string | undefined | null,
  label: string | undefined | null
): string {
  const cleanCode = String(code || '').trim().toUpperCase();
  const base = stripPriorityCodeSuffix(label)
    .replace(/^اولویت\s+/u, '')
    .replace(/\s+اولویت$/u, '')
    .trim();

  const concise =
    CANONICAL_IMPORTANCE_LABELS[cleanCode] ||
    (base === 'حیاتی و فوری' ? 'حیاتی' : base);

  if (cleanCode && concise) {
    return `${cleanCode} – ${concise}`;
  }
  return concise || cleanCode;
}

