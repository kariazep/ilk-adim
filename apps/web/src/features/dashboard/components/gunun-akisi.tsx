import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { DASHBOARD_METIN } from '../messages';

// features/dashboard/components/gunun-akisi.tsx — G30 Faz 3 (§2/§3,
// Yönetici): dilimler DASHBOARD_METIN'de SABİT liste (ders/gün programı
// tablosu repoda YOK — devir maddesi). "ŞİMDİ" rozeti gerçek saatten,
// İstanbul saat dilimiyle (features/privacy/messages.ts formatIstanbul İLE
// AYNI `Intl.DateTimeFormat` yöntemi — ham `getHours()` KULLANILMAZ, yerel
// tarayıcı saat dilimi İstanbul'dan FARKLI olabilir). `simdi` prop'u test
// enjeksiyonu içindir (varsayılan gerçek "şimdi") — `vi.useFakeTimers`
// bağımlılığı doğurmaz.
export interface GununAkisiProps {
  simdi?: Date;
}

function dakikayaCevir(saat: string): number {
  const [saatKismi, dakikaKismi] = saat.split(':').map(Number);
  return saatKismi * 60 + dakikaKismi;
}

function istanbulDakika(tarih: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(tarih);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? '0');
  return get('hour') * 60 + get('minute');
}

export function GununAkisi({ simdi = new Date() }: GununAkisiProps) {
  const K = DASHBOARD_METIN.yonetici.akis;
  const suankiDakika = istanbulDakika(simdi);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{K.baslik}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-2">
          {K.dilimler.map((dilim) => {
            const baslangic = dakikayaCevir(dilim.baslangic);
            const bitis = dakikayaCevir(dilim.bitis);
            // Hiçbir dilim eşleşmiyorsa (gece — §3 AYNEN) HİÇBİR rozet
            // render edilmez; her dilim KENDİ aralığını bağımsız kontrol
            // eder, bu yüzden ek bir "eşleşme yok" dalı GEREKMEZ.
            const aktif = suankiDakika >= baslangic && suankiDakika < bitis;
            return (
              <li
                key={dilim.baslik}
                className="flex items-center justify-between gap-2 rounded-xl border border-natural-border-subtle p-3"
              >
                <div>
                  <p className="text-body font-semibold text-natural-text">{dilim.baslik}</p>
                  <p className="tabular-nums text-caption text-natural-text-muted">
                    {dilim.baslangic}–{dilim.bitis}
                  </p>
                </div>
                {aktif ? <Badge tone="success">{K.simdiEtiketi}</Badge> : null}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
