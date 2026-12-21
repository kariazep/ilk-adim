// Disk şifrelemesi eşlemesi (Y6-7 kartı A1, G2). Girdi Windows kabuğunun `System.Volume.BitLockerProtection`
// değeridir. Kapalı devre: yalnız tam olarak 1 "açık"tır; tanınmayan sayı, null ve tam sayı olmayan her değer
// "okunamadi" nedeniyle kilitlidir.
export type KilitNedeni = 'kapali' | 'sifreleniyor' | 'cozuluyor' | 'askida' | 'etkin-degil' | 'okunamadi';
export type DiskSifrelemeDurumu = { durum: 'acik' } | { durum: 'kilitli'; neden: KilitNedeni };

const NEDENLER: ReadonlyMap<number, KilitNedeni> = new Map([
  [2, 'kapali'],
  [3, 'sifreleniyor'],
  [4, 'cozuluyor'],
  [5, 'askida'],
  [8, 'etkin-degil'],
]);

export function diskDurumu(ham: number | null): DiskSifrelemeDurumu {
  if (ham === 1) return { durum: 'acik' };
  return { durum: 'kilitli', neden: (ham === null ? undefined : NEDENLER.get(ham)) ?? 'okunamadi' };
}
