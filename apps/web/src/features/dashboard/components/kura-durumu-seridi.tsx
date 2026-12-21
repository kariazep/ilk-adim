import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { geriSayimBicimle } from '@shared/lottery-ceremony';
import type { LotteryRow, ApplicationRow } from '../../lottery/api';
import { LOTTERY_STATUS_TONE, LOTTERY_METIN } from '../../lottery/messages';
import { APPLICATION_STATUS_TONE } from '../../lottery/messages';
import { DASHBOARD_METIN } from '../messages';
import { KuraHazirlikMaddeleri } from './kura-hazirlik-checklist';

// features/dashboard/components/kura-durumu-seridi.tsx — G30 Faz 3 (§2,
// Kurucu) tabanı; Y4-8 F9 — kurucu ve yönetici panosunun TEK "Kura" kartı:
// dönem + durum rozeti + sayaç + "Kuraya Git" + "Hazırlık" alt başlığıyla beş
// hazırlık maddesi (KuraHazirlikMaddeleri). Dönemin EN GÜNCEL kura satırının durumu + (varsa) son
// başvurular — `<details>` yerel DOM disclosure'ıyla "genişler" (ayrı bir
// expand-tetikli sorgu AÇILMAZ; `basvurular` kura satırı varsa zaten
// ÖNCEDEN yüklenmiştir, dashboard.tsx başlık yorumu — bu bileşen yalnız
// GÖRÜNÜRLÜĞÜ CSS/HTML düzeyinde saklar/gösterir).
//
// G30 Faz 5/D — Faz 3'ün "gerçek bir geri sayım KURULAMAZ" gerekçesi (lotteries
// tablosunda gelecek-tarih kolonu yoktu) artık YALNIZ `planned_date` NULL olan
// kuralar için geçerli: kolon eklendi (20260825190000_g30_kura_planlanan_tarih.sql),
// bu bileşen status='draft' + planned_date DOLU iken GERÇEK bir gün-sayacı
// gösterir. Gün farkı YEREL TAKVİM GÜNÜ üzerinden hesaplanır (`toISOString()`
// KULLANILMAZ — UTC kayması riski, applicationSchema'nın isFutureDate/
// isTenYearsOrOlder kalıbı AYNEN, @shared/lottery).
function gunFarkiHesapla(plannedDate: string): number {
  const [year, month, day] = plannedDate.split('-').map(Number);
  const hedef = new Date(year, month - 1, day);
  hedef.setHours(0, 0, 0, 0);
  const bugun = new Date();
  bugun.setHours(0, 0, 0, 0);
  const GUN_MS = 24 * 60 * 60 * 1000;
  return Math.round((hedef.getTime() - bugun.getTime()) / GUN_MS);
}

export interface KuraDurumuSeridiProps {
  donem: string;
  kura: LotteryRow | undefined;
  basvurular: ApplicationRow[] | undefined;
}

// G41 Kura v2 Görev 15 — `locked` durumunda saat hassasiyetli (canlı tik)
// bir geri sayım gerekir (draft'ın gün-hassasiyetli statik `gunFarki`sinden
// FARKLI — plannedDate henüz kesinleşmemiş bir NİYET, ceremony_at ise
// kilitli/dondurulmuş bir SAATTİR). `useEffect` yalnız status==='locked'
// İKEN saniyede bir tik atar (draft/drawn/approved'ta hiç zamanlayıcı
// KURULMAZ — gereksiz render/interval yok).
function useLockedCountdownNow(aktif: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!aktif) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [aktif]);
  return now;
}

export function KuraDurumuSeridi({ donem, kura, basvurular }: KuraDurumuSeridiProps) {
  const K = DASHBOARD_METIN.kurucu.kura;
  const now = useLockedCountdownNow(kura?.status === 'locked');
  const hazirlikBaslikId = useId();
  // Kart §2 AYNEN: "satır yoksa blok hiç render edilmez."
  if (!kura) return null;

  const hedef = kura.status === 'approved' ? '/lottery/results' : '/lottery/draw';

  // Geri sayım YALNIZ draft'ta + planned_date DOLUYKEN görünür (kart §5):
  // drawn/approved'ta kilitlenmiş bir tarihin geri sayımı artık ANLAMSIZ
  // (çekiliş zaten oldu/onaylandı) — badge DEĞİŞMEZ, satır sadece GİZLENİR.
  const gunFarki = kura.status === 'draft' && kura.plannedDate ? gunFarkiHesapla(kura.plannedDate) : null;

  // G41 Görev 15 — locked → tören geri sayımı (§6.1 son madde AYNEN:
  // "locked → tören geri sayımı (saatli, geriSayimBicimle) + 'Kilitli'
  // rozeti" — rozet zaten LOTTERY_STATUS_TONE/durum sözlüğünden GENEL
  // olarak gelir, aşağıdaki JSX'te AYRICA kodlanmaz).
  const torenGeriSayimi =
    kura.status === 'locked' && kura.ceremonyAt
      ? geriSayimBicimle(Math.max(new Date(kura.ceremonyAt).getTime() - now, 0))
      : null;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <div>
          <CardTitle>{K.baslik}</CardTitle>
          <p className="text-caption text-natural-text-secondary">{K.donem(donem)}</p>
        </div>
        <Badge tone={LOTTERY_STATUS_TONE[kura.status]}>{LOTTERY_METIN.cekim.durum[kura.status]}</Badge>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {gunFarki !== null ? (
          <p
            className={
              gunFarki < 0
                ? 'text-body font-semibold text-semantic-warning'
                : 'text-body font-semibold text-natural-text'
            }
          >
            {gunFarki > 0 ? K.sayac.kalanGun(gunFarki) : gunFarki === 0 ? K.sayac.bugun : K.sayac.tarihGecti}
          </p>
        ) : null}
        {torenGeriSayimi !== null ? (
          <p className="text-body font-semibold text-natural-text">
            {K.torenGeriSayimi(torenGeriSayimi)}
          </p>
        ) : null}
        <Button asChild variant="secondary" className="self-start">
          <Link to={hedef}>{K.goruntule}</Link>
        </Button>

        <section aria-labelledby={hazirlikBaslikId} className="flex flex-col gap-2 border-t border-natural-border-subtle pt-3">
          <h3 id={hazirlikBaslikId} className="text-body font-semibold text-natural-text">
            {K.hazirlikBaslik}
          </h3>
          <KuraHazirlikMaddeleri kura={kura} />
        </section>

        {basvurular ? (
          <details className="group">
            <summary className="cursor-pointer list-none text-caption font-semibold text-natural-accent underline-offset-4 hover:underline">
              <span className="group-open:hidden">{K.basvurulariGoster}</span>
              <span className="hidden group-open:inline">{K.basvurulariGizle}</span>
            </summary>
            <div className="mt-3">
              {basvurular.length === 0 ? (
                <p className="text-caption text-natural-text-muted">{K.basvuruYok}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {basvurular.map((basvuru) => (
                    <li key={basvuru.id} className="flex items-center justify-between gap-2">
                      <span className="text-body text-natural-text">
                        {basvuru.childFirstName} {basvuru.childLastName}
                      </span>
                      <Badge tone={APPLICATION_STATUS_TONE[basvuru.status]}>
                        {LOTTERY_METIN.basvurular.durum[basvuru.status]}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        ) : null}
      </CardContent>
    </Card>
  );
}
