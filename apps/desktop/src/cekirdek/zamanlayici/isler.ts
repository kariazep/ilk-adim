// Sessiz gece işleri (Y7-3 kartı A1, G8). Sıra bağlayıcıdır. Kalıcı silme yapan işler bu listeye GİRMEZ: onlar yalnız
// kullanıcı onayıyla, imha yöneticisinden koşar. `ad` veritabanındaki `cron.job.jobname`, `islev` ise `public`
// şemasındaki parametresiz çağrılan işlevdir.
export const SESSIZ_ISLER = [
  { ad: 'mark-overdue-invoices', islev: 'mark_overdue_invoices' },
  { ad: 'cleanup-idempotency-keys', islev: 'cleanup_idempotency_keys' },
  { ad: 'scan-attendance-alerts', islev: 'scan_attendance_alerts' },
] as const;

export type SessizIs = (typeof SESSIZ_ISLER)[number]['ad'];

// "en-CA" yerelinin kısa tarihi YYYY-MM-DD biçimindedir.
const ISTANBUL = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Istanbul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// Verilen anın İstanbul takvim günü: 'YYYY-MM-DD'.
export function istanbulGunu(an: number): string {
  return ISTANBUL.format(an);
}
