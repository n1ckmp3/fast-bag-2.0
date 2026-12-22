type ClassValue = string | false | null | undefined;

/** Junta classes condicionais sem depender de bibliotecas externas. */
export function cn(...classes: ClassValue[]): string {
  return classes.filter(Boolean).join(' ');
}
