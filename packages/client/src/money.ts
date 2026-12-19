const formatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

/** 150000 → "1 500 ₽" */
export function formatRub(cents: number): string {
  return `${formatter.format(Math.round(cents / 100))} ₽`;
}
