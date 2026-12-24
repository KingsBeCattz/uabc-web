export type CaretRange = { start: number; end: number };

export function selectionRangeFrom(field: { selectionStart: number | null; selectionEnd: number | null }): CaretRange {
  return { start: field.selectionStart ?? 0, end: field.selectionEnd ?? 0 };
}

export function insertAtRange(value: string, insert: string, range: CaretRange | null, max: number) {
  const start = range ? Math.max(0, Math.min(range.start, value.length)) : value.length;
  const end = range ? Math.max(start, Math.min(range.end, value.length)) : value.length;
  const next = `${value.slice(0, start)}${insert}${value.slice(end)}`;
  const clipped = next.length > max ? next.slice(0, max) : next;
  return { value: clipped, caret: Math.min(start + insert.length, clipped.length) };
}

export function restoreCaret(field: { focus(): void; setSelectionRange(start: number, end: number): void } | null, caret: number) {
  if (!field) return;
  field.focus();
  field.setSelectionRange(caret, caret);
}
