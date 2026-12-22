const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

/** Ex.: 9500 → "R$ 95,00". Valores fictícios do protótipo. */
export function formatBRL(cents: number): string {
  return brlFormatter.format(cents / 100);
}
