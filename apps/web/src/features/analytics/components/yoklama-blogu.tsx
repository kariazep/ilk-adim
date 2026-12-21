import { lazy, Suspense } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import type { AnalyticsAttendance } from '@shared/analytics';
import { yuzdeDelta } from '@shared/analytics';
import { StatDelta } from '../../../components/ui/stat-delta';
import { Skeleton } from '../../../components/ui/skeleton';
import { VeriTablosu, VeriKarti } from '../../../components/ui/veri-tablosu';
import type { ExcelSayfa } from './excel-aktar-dugmesi';
import { BlokKabugu } from './blok-kabugu';
import { ANALYTICS_METIN, yuzdeMetni } from '../messages';

// features/analytics/components/yoklama-blogu.tsx — G87 Dalga B Sonnet-B.
// `/reports/analytics` Yoklama bloğu: 3 StatDelta (katılım oranı · işaretli
// gün · bekleyen mazeret) + KatilimSerisi grafiği (lazy — Sonnet-A'nın
// `./grafikler` dosyası, recharts BURADAN İTHAL EDİLMEZ, yalnız lazy
// import()) + sınıf oran tablosu + en çok devamsız listesi + Excel (3 sayfa:
// seri/sınıflar/devamsızlar). ANALYTICS_METIN/ExcelSayfa anahtarları
// Sonnet-A'nın GERÇEK `messages.ts`/`excel-aktar-dugmesi.tsx` dosyaları
// diske düştükten SONRA bu anahtarlarla hizalandı (ilk yazımda `KE.sayfaSeri`
// gibi düz adlar varsayılmıştı — gerçek şekil `KE.sayfa.seri` iç içe).
export interface YoklamaBloguProps {
  sorgu: UseQueryResult<AnalyticsAttendance, Error>;
  aralikOzeti: string;
}

const KatilimSerisi = lazy(() => import('./grafikler').then((m) => ({ default: m.KatilimSerisi })));

type ExcelSatir = Record<string, string | number | null>;

// RPC `gun` alanını 'YYYY-AA-GG' METNİ olarak verir; satırdaki değer metin KALIR
// (`ExcelSayfa.satirlar` Date taşımaz). Excel'de gerçek tarih hücresi (biçim ve tarih
// sıralaması) için kolonun `deger` fonksiyonu bunu UTC gece yarısı bir Date'e çevirir:
// exceljs seri tarihi UTC'den hesaplar, yerel gece yarısı İstanbul'da bir gün geri
// görünürdü. `lib/excel.ts` tarih hücresini İstanbul takvim gününe çevirir; UTC gece
// yarısı girdisi bu dönüşümde DEĞİŞMEZ. Biçim dışı değer boş hücre (null) olur.
function gunTarihi(deger: string | number | null): Date | null {
  if (typeof deger !== 'string') return null;
  const eslesme = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(deger);
  if (!eslesme) return null;
  const [, yil, ay, gun] = eslesme;
  return new Date(Date.UTC(Number(yil), Number(ay) - 1, Number(gun)));
}

export function YoklamaBlogu({ sorgu, aralikOzeti }: YoklamaBloguProps) {
  const veri = sorgu.data;
  const bosMu = Boolean(veri) && veri!.seri.length === 0 && veri!.ozet.isaretli_gun === 0;
  const durum: 'yukleniyor' | 'bos' | 'hata' | 'hazir' = sorgu.isPending
    ? 'yukleniyor'
    : sorgu.isError
      ? 'hata'
      : bosMu
        ? 'bos'
        : 'hazir';

  const K = ANALYTICS_METIN.yoklama;
  const KE = ANALYTICS_METIN.excel.yoklama;

  const excel: { dosyaAdiGovdesi: string; sayfalar: ExcelSayfa[] } | undefined =
    durum === 'hazir' && veri
      ? {
          dosyaAdiGovdesi: KE.dosyaAdiGovdesi,
          sayfalar: [
            {
              sayfaAdi: KE.sayfa.seri,
              baslikSatirlari: [K.baslik, aralikOzeti],
              kolonlar: [
                { baslik: KE.kolon.gun, deger: (r: ExcelSatir) => gunTarihi(r.gun), tip: 'tarih' },
                { baslik: KE.kolon.present, deger: (r: ExcelSatir) => r.present, tip: 'sayi' },
                { baslik: KE.kolon.late, deger: (r: ExcelSatir) => r.late, tip: 'sayi' },
                { baslik: KE.kolon.excused, deger: (r: ExcelSatir) => r.excused, tip: 'sayi' },
                { baslik: KE.kolon.absent, deger: (r: ExcelSatir) => r.absent, tip: 'sayi' },
                { baslik: KE.kolon.oran, deger: (r: ExcelSatir) => r.oran, tip: 'sayi' },
              ],
              satirlar: veri.seri.map((s) => ({
                gun: s.gun,
                present: s.present,
                late: s.late,
                excused: s.excused,
                absent: s.absent,
                oran: s.oran,
              })),
            },
            {
              sayfaAdi: KE.sayfa.siniflar,
              baslikSatirlari: [K.baslik, aralikOzeti],
              kolonlar: [
                { baslik: K.kolon.sinif, deger: (r: ExcelSatir) => r.name, tip: 'metin' },
                { baslik: K.kolon.kayit, deger: (r: ExcelSatir) => r.kayit, tip: 'sayi' },
                { baslik: K.kolon.oran, deger: (r: ExcelSatir) => r.oran, tip: 'sayi' },
              ],
              satirlar: veri.siniflar.map((s) => ({ name: s.name, kayit: s.kayit, oran: s.oran })),
            },
            {
              sayfaAdi: KE.sayfa.devamsizlar,
              baslikSatirlari: [K.baslik, aralikOzeti],
              kolonlar: [
                { baslik: K.kolon.cocuk, deger: (r: ExcelSatir) => r.ad, tip: 'metin' },
                { baslik: K.kolon.devamsiz, deger: (r: ExcelSatir) => r.absent, tip: 'sayi' },
                { baslik: K.kolon.mazeretli, deger: (r: ExcelSatir) => r.excused, tip: 'sayi' },
              ],
              satirlar: veri.devamsizlar.map((d) => ({ ad: d.ad, absent: d.absent, excused: d.excused })),
            },
          ],
        }
      : undefined;

  return (
    <BlokKabugu
      baslik={K.baslik}
      aciklama={K.aciklama}
      durum={durum}
      onTekrar={() => void sorgu.refetch()}
      excel={excel}
    >
      {veri ? (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatDelta
              label={K.katilimOrani}
              value={yuzdeMetni(veri.ozet.oran)}
              delta={yuzdeDelta(veri.ozet.oran, veri.ozet.onceki_oran)}
              iyiYon="artis"
              deltaEtiketi={ANALYTICS_METIN.delta.etiket}
              deltaMetinleri={ANALYTICS_METIN.delta}
            />
            <StatDelta
              label={K.isaretliGun}
              value={`${veri.ozet.isaretli_gun} / ${veri.ozet.okul_gunu}`}
              delta={{ yuzde: null, yon: 'yok' }}
              deltaEtiketi={ANALYTICS_METIN.delta.etiket}
              deltaMetinleri={ANALYTICS_METIN.delta}
            />
            <StatDelta
              label={K.mazeretBekleyen}
              value={veri.mazeret.pending}
              delta={{ yuzde: null, yon: 'yok' }}
              deltaEtiketi={ANALYTICS_METIN.delta.etiket}
              deltaMetinleri={ANALYTICS_METIN.delta}
            />
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-subtitle font-semibold text-natural-text">{K.seriBaslik}</h3>
            <Suspense fallback={<Skeleton className="h-64 w-full" />}>
              <KatilimSerisi seri={veri.seri} />
            </Suspense>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-subtitle font-semibold text-natural-text">{K.siniflarBaslik}</h3>
            {/* G93-C-2 — tablo (≥768px) / kart listesi (<768px), `VeriTablosu`. */}
            <VeriTablosu
              etiket={K.siniflarBaslik}
              kolonlar={[
                K.kolon.sinif,
                { anahtar: 'kayit', icerik: K.kolon.kayit, hizala: 'sag' },
                { anahtar: 'oran', icerik: K.kolon.oran, hizala: 'sag' },
              ]}
              kartlar={veri.siniflar.map((s) => (
                <VeriKarti
                  key={s.class_id}
                  baslik={s.name}
                  alanlar={[
                    { etiket: K.kolon.kayit, deger: <span className="tabular-nums">{s.kayit}</span> },
                    { etiket: K.kolon.oran, deger: <span className="tabular-nums">{yuzdeMetni(s.oran)}</span> },
                  ]}
                />
              ))}
            >
              {veri.siniflar.map((s) => (
                <tr key={s.class_id} className="border-b border-natural-border-subtle last:border-b-0">
                  <td className="px-4 py-3 text-body text-natural-text">{s.name}</td>
                  <td className="px-4 py-3 text-body text-natural-text">{s.kayit}</td>
                  <td className="px-4 py-3 text-body text-natural-text">{yuzdeMetni(s.oran)}</td>
                </tr>
              ))}
            </VeriTablosu>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-subtitle font-semibold text-natural-text">{K.devamsizlarBaslik}</h3>
            <VeriTablosu
              etiket={K.devamsizlarBaslik}
              kolonlar={[
                K.kolon.cocuk,
                { anahtar: 'devamsiz', icerik: K.kolon.devamsiz, hizala: 'sag' },
                { anahtar: 'mazeretli', icerik: K.kolon.mazeretli, hizala: 'sag' },
              ]}
              kartlar={veri.devamsizlar.map((d) => (
                <VeriKarti
                  key={d.child_id}
                  baslik={d.ad}
                  alanlar={[
                    { etiket: K.kolon.devamsiz, deger: <span className="tabular-nums">{d.absent}</span> },
                    { etiket: K.kolon.mazeretli, deger: <span className="tabular-nums">{d.excused}</span> },
                  ]}
                />
              ))}
            >
              {veri.devamsizlar.map((d) => (
                <tr key={d.child_id} className="border-b border-natural-border-subtle last:border-b-0">
                  <td className="px-4 py-3 text-body text-natural-text">{d.ad}</td>
                  <td className="px-4 py-3 text-body text-natural-text">{d.absent}</td>
                  <td className="px-4 py-3 text-body text-natural-text">{d.excused}</td>
                </tr>
              ))}
            </VeriTablosu>
          </div>
        </div>
      ) : null}
    </BlokKabugu>
  );
}
