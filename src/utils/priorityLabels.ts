/**
 * Strips redundant parenthetical priority code suffixes like "(A1)" or "(E1)"
 * from descriptive priority labels without altering stored codes or ranks.
 */
export function stripPriorityCodeSuffix(label: string | undefined | null): string {
  const raw = String(label || '').trim();
  if (!raw) return '';
  return raw.replace(/\s*[（(]\s*[A-Za-z]\d+\s*[)）]\s*$/u, '').trim();
}
