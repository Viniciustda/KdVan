/** Endereço curto para listas: "Rua Augusta, 1500" (o Nominatim às vezes devolve o número antes da rua). */
export function shortAddress(a: string | null | undefined): string {
  const parts = (a ?? '').split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2 && /^\d+[a-z]?$/i.test(parts[0])) return `${parts[1]}, ${parts[0]}`;
  return parts.slice(0, 2).join(', ');
}

/** Primeiro nome ("Ana Clara Souza" → "Ana"). */
export const firstName = (n: string | null | undefined) => (n ?? '').trim().split(/\s+/)[0] ?? '';

/** "1 aluno" / "3 alunos". */
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
