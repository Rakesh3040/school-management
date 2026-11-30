/** "09:00:00" -> "09:00" */
export const hm = (t: string | null | undefined): string => (t ? t.slice(0, 5) : '');
export const inr = (n: number | null | undefined): string => '₹' + Number(n ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const todayIso = (): string => new Date().toISOString().slice(0, 10);
export const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
export const dayLabel = (d: string) => d.charAt(0) + d.slice(1).toLowerCase();
