export function toDateStr(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}
export const today = () => toDateStr(new Date());

export function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export const weekdayShort = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDay(s: string): string {
  const d = parseDate(s);
  return `${weekdayShort[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatTime(iso: string | null): string {
  if (!iso) return '--:--';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** "em ~8 min (18:34)" para horários futuros próximos; só o horário nos demais casos. */
export function etaText(iso: string | null, now: number = Date.now()): string {
  if (!iso) return '';
  const mins = Math.round((new Date(iso).getTime() - now) / 60000);
  const clock = formatTime(iso);
  if (mins <= 0) return `agora (${clock})`;
  if (mins < 60) return `em ~${mins} min (${clock})`;
  return clock;
}

const weekdayLong = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const monthLong = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "quarta-feira, 7 de outubro" */
export function formatLongDay(s: string): string {
  const d = parseDate(s);
  return `${weekdayLong[d.getDay()]}, ${d.getDate()} de ${monthLong[d.getMonth()]}`;
}

/** Saudação pela hora do dia. */
export function greeting(now: Date = new Date()): string {
  const h = now.getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}
