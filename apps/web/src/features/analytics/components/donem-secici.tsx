import { ANALITIK_DONEMLER, type AnalitikDonem, type TarihAraligi } from '@shared/analytics';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { DatePicker } from '../../../components/ui/date-picker';
import { UyariKutusu } from '../../../components/ui/uyari-kutusu';
import { Label } from '../../../components/ui/label';
import { ANALYTICS_METIN } from '../messages';

// features/analytics/components/donem-secici.tsx — G87 Dalga B Sonnet-A
// (plan "Arayüzler", spec §0 K3). `/reports/analytics` + Duyurular "Analitik"
// sekmesinin (Dalga C) PAYLAŞTIĞI dönem seçici — 5 sabit seçenek
// (`ANALITIK_DONEMLER` sırası) + `ozel`de iki `DatePicker`; `kirpildi`
// durumunda uyarı satırı (spec §0 K3/K14). Kontrollü bileşen: tüm state
// (`secim`/`aralik`/`kirpildi`) `useDonemSecimi`den (çağıran) gelir, burada
// TUTULMAZ.
export interface DonemSeciciProps {
  secim: AnalitikDonem;
  aralik: TarihAraligi;
  kirpildi: boolean;
  onSecim: (s: AnalitikDonem) => void;
  onOzel: (a: TarihAraligi) => void;
}

// Yerel takvim günü bileşenlerinden 'YYYY-MM-DD' üretir/ayrıştırır — UTC
// PARSE/`toISOString` YOK (@shared/analytics dosya başı yorumu AYNI ilke:
// `toISOString` UTC kayması yapar, DatePicker'ın verdiği yerel `Date`in
// takvim günü BİLEŞENLERİ okunur).
function isoGun(tarih: Date): string {
  const yil = tarih.getFullYear();
  const ay = String(tarih.getMonth() + 1).padStart(2, '0');
  const gun = String(tarih.getDate()).padStart(2, '0');
  return `${yil}-${ay}-${gun}`;
}

function isoTenTarih(iso: string): Date {
  const [yil, ay, gun] = iso.split('-').map(Number);
  return new Date(yil, ay - 1, gun);
}

export function DonemSecici({ secim, aralik, kirpildi, onSecim, onOzel }: DonemSeciciProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="analitik-donem-secici">{ANALYTICS_METIN.donem.etiket}</Label>
          <Select value={secim} onValueChange={(deger) => onSecim(deger as AnalitikDonem)}>
            <SelectTrigger id="analitik-donem-secici" className="w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ANALITIK_DONEMLER.map((donem) => (
                <SelectItem key={donem} value={donem}>
                  {ANALYTICS_METIN.donem.secenek[donem]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {secim === 'ozel' ? (
          <>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="analitik-donem-baslangic">{ANALYTICS_METIN.donem.baslangic}</Label>
              <DatePicker
                id="analitik-donem-baslangic"
                value={isoTenTarih(aralik.from)}
                disableFuture
                onChange={(tarih) => {
                  if (!tarih) return;
                  onOzel({ from: isoGun(tarih), to: aralik.to });
                }}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="analitik-donem-bitis">{ANALYTICS_METIN.donem.bitis}</Label>
              <DatePicker
                id="analitik-donem-bitis"
                value={isoTenTarih(aralik.to)}
                disableFuture
                onChange={(tarih) => {
                  if (!tarih) return;
                  onOzel({ from: aralik.from, to: isoGun(tarih) });
                }}
              />
            </div>
          </>
        ) : null}
        <p className="text-caption text-natural-text-muted">
          {ANALYTICS_METIN.donem.aralikOzeti(aralik.from, aralik.to)}
        </p>
      </div>
      {kirpildi ? <UyariKutusu tone="warning">{ANALYTICS_METIN.donem.kirpildi}</UyariKutusu> : null}
    </div>
  );
}
