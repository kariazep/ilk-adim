import { lazy, Suspense } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import type { AnalyticsChildren } from '@shared/analytics';
import { yuzdeDelta } from '@shared/analytics';
import { StatDelta } from '../../../components/ui/stat-delta';
import { Skeleton } from '../../../components/ui/skeleton';
import { Badge } from '../../../components/ui/badge';
import { VeriTablosu, VeriKarti } from '../../../components/ui/veri-tablosu';
import type { ExcelSayfa } from './excel-aktar-dugmesi';
import { BlokKabugu } from './blok-kabugu';
import { ANALYTICS_METIN } from '../messages';
import { CHILDREN_METIN } from '../../children/messages';

// features/analytics/components/ogrenci-blogu.tsx — G87 Dalga B Sonnet-B.
// Öğrenci hareketi bloğu: 2 StatDelta (aktif · yeni kayıt) + YeniKayitSerisi
// grafiği (lazy) + üç DagilimCubugu (durum/yaş grubu/kampüs) + doluluk
// tablosu (kapasite aşımında Badge tone="danger") + Excel (3 sayfa: seri /
// dağılımlar / doluluk). ANALYTICS_METIN bağımlılık notu:
// yoklama-blogu.tsx başlık yorumuna bkz. (aynı ilke).
export interface OgrenciBloguProps {
  sorgu: UseQueryResult<AnalyticsChildren, Error>;
  aralikOzeti: string;
}

// DÜZELTME TURU 1 (Opus bulgusu, orta — bkz. tests/features/analytics/
// bloklar.test.tsx başlık yorumu): bu bloktaki İKİ farklı `lazy()` sarmalı
// (`YeniKayitSerisi` + `DagilimCubugu`) AYRI AYRI `import('./grafikler')`
// çağırıyordu (diğer üç blok dosyasında yalnız TEK lazy sarmal var, bu
// blok İKİ taşıdığı için ayrık kalıyordu) — kök neden KANITLANDI: aynı
// render içinde AYNI modül belirtecine yapılan İKİNCİ ayrı `import()`
// çağrısı, `vi.mock`'un test ortamındaki sahte modülünü DEĞİL gerçek
// (recharts) modülü çözüyordu (yalnız BİRİNCİ çağrı sahteleniyordu — bkz.
// bloklar.test.tsx §"kanıt"). Modül belirteci TEK bir üst-kapsam
// `import()`ıyla BİR KEZ çağrılıp iki `lazy()` sarmalı AYNI promise'i
// paylaşınca (`.then()` zinciri) tek çağrı kalıyor ve kök neden ORTADAN
// KALKIYOR — üretimde de fazladan bir modül-çözümleme çağrısını önleyen
// meşru bir optimizasyon (ikinci `import()` zaten V8/Vite'ın kendi modül
// önbelleğinden aynı sonucu alırdı, burada bunu AÇIKÇA paylaşıyoruz).
const grafiklerModulu = import('./grafikler');
const YeniKayitSerisi = lazy(() => grafiklerModulu.then((m) => ({ default: m.YeniKayitSerisi })));
const DagilimCubugu = lazy(() => grafiklerModulu.then((m) => ({ default: m.DagilimCubugu })));

type ExcelSatir = Record<string, string | number | null>;

const DURUM_SIRASI = ['active', 'on_leave', 'graduated', 'left'] as const;

export function OgrenciBlogu({ sorgu, aralikOzeti }: OgrenciBloguProps) {
  const veri = sorgu.data;
  const bosMu = Boolean(veri) && veri!.ozet.aktif === 0 && veri!.yeni_kayit_seri.length === 0;
  const durum: 'yukleniyor' | 'bos' | 'hata' | 'hazir' = sorgu.isPending
    ? 'yukleniyor'
    : sorgu.isError
      ? 'hata'
      : bosMu
        ? 'bos'
        : 'hazir';

  const K = ANALYTICS_METIN.ogrenci;
  const KE = ANALYTICS_METIN.excel.ogrenci;

  const durumSatirlari = veri
    ? DURUM_SIRASI.map((anahtar) => ({ etiket: CHILDREN_METIN.durum[anahtar], deger: veri.durum[anahtar] }))
    : [];
  const yasGrubuSatirlari = veri
    ? veri.yas_grubu.map((y) => ({
        etiket: y.age_group === 'sinifsiz' ? K.sinifsiz : y.age_group,
        deger: y.sayi,
      }))
    : [];
  const kampusSatirlari = veri ? veri.kampus.map((k) => ({ etiket: k.ad, deger: k.sayi })) : [];

  const excel: { dosyaAdiGovdesi: string; sayfalar: ExcelSayfa[] } | undefined =
    durum === 'hazir' && veri
      ? {
          dosyaAdiGovdesi: KE.dosyaAdiGovdesi,
          sayfalar: [
            {
              sayfaAdi: KE.sayfa.seri,
              baslikSatirlari: [K.baslik, aralikOzeti],
              kolonlar: [
                { baslik: KE.kolon.ay, deger: (r: ExcelSatir) => r.ay, tip: 'metin' },
                { baslik: KE.kolon.sayi, deger: (r: ExcelSatir) => r.sayi, tip: 'sayi' },
              ],
              satirlar: veri.yeni_kayit_seri.map((s) => ({ ay: s.ay, sayi: s.sayi })),
            },
            {
              sayfaAdi: KE.sayfa.dagilim,
              baslikSatirlari: [K.baslik, aralikOzeti],
              kolonlar: [
                { baslik: KE.kolon.etiket, deger: (r: ExcelSatir) => r.etiket, tip: 'metin' },
                { baslik: KE.kolon.sayi, deger: (r: ExcelSatir) => r.sayi, tip: 'sayi' },
              ],
              satirlar: [...durumSatirlari, ...yasGrubuSatirlari, ...kampusSatirlari].map((s) => ({
                etiket: s.etiket,
                sayi: s.deger,
              })),
            },
            {
              sayfaAdi: KE.sayfa.doluluk,
              baslikSatirlari: [K.baslik, aralikOzeti],
              kolonlar: [
                { baslik: K.kolon.sinif, deger: (r: ExcelSatir) => r.name, tip: 'metin' },
                { baslik: K.kolon.kapasite, deger: (r: ExcelSatir) => r.capacity, tip: 'sayi' },
                { baslik: K.kolon.mevcut, deger: (r: ExcelSatir) => r.mevcut, tip: 'sayi' },
              ],
              satirlar: veri.doluluk.map((d) => ({ name: d.name, capacity: d.capacity, mevcut: d.mevcut })),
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatDelta
              label={K.aktif}
              value={veri.ozet.aktif}
              delta={{ yuzde: null, yon: 'yok' }}
              deltaEtiketi={ANALYTICS_METIN.delta.etiket}
              deltaMetinleri={ANALYTICS_METIN.delta}
            />
            <StatDelta
              label={K.yeniKayit}
              value={veri.ozet.yeni_kayit}
              delta={yuzdeDelta(veri.ozet.yeni_kayit, veri.ozet.onceki_yeni_kayit)}
              iyiYon="artis"
              deltaEtiketi={ANALYTICS_METIN.delta.etiket}
              deltaMetinleri={ANALYTICS_METIN.delta}
            />
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-subtitle font-semibold text-natural-text">{K.seriBaslik}</h3>
            <Suspense fallback={<Skeleton className="h-64 w-full" />}>
              <YeniKayitSerisi seri={veri.yeni_kayit_seri} />
            </Suspense>
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="flex flex-col gap-2">
              <h3 className="text-subtitle font-semibold text-natural-text">{K.durumBaslik}</h3>
              <Suspense fallback={<Skeleton className="h-48 w-full" />}>
                <DagilimCubugu satirlar={durumSatirlari} />
              </Suspense>
            </div>
            <div className="flex flex-col gap-2">
              <h3 className="text-subtitle font-semibold text-natural-text">{K.yasGrubuBaslik}</h3>
              <Suspense fallback={<Skeleton className="h-48 w-full" />}>
                <DagilimCubugu satirlar={yasGrubuSatirlari} />
              </Suspense>
            </div>
            <div className="flex flex-col gap-2">
              <h3 className="text-subtitle font-semibold text-natural-text">{K.kampusBaslik}</h3>
              <Suspense fallback={<Skeleton className="h-48 w-full" />}>
                <DagilimCubugu satirlar={kampusSatirlari} />
              </Suspense>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-subtitle font-semibold text-natural-text">{K.dolulukBaslik}</h3>
            {/* G93-C-2 — tablo (≥768px) / kart listesi (<768px), `VeriTablosu`.
                Sütunlar/hücre içerikleri DEĞİŞMEDİ. */}
            <VeriTablosu
              etiket={K.dolulukBaslik}
              kolonlar={[
                K.kolon.sinif,
                K.kolon.kapasite,
                { anahtar: 'mevcut', icerik: K.kolon.mevcut, hizala: 'sag' },
              ]}
              kartlar={veri.doluluk.map((d) => {
                const asim = d.capacity !== null && d.mevcut > d.capacity;
                return (
                  <VeriKarti
                    key={d.class_id}
                    baslik={d.name}
                    alanlar={[
                      {
                        etiket: K.kolon.kapasite,
                        deger: <span className="tabular-nums">{d.capacity === null ? K.kapasiteYok : d.capacity}</span>,
                      },
                      {
                        etiket: K.kolon.mevcut,
                        deger: (
                          <span className="inline-flex items-center gap-2 tabular-nums">
                            {d.mevcut}
                            {asim ? <Badge tone="danger">{K.kapasiteAsimi}</Badge> : null}
                          </span>
                        ),
                      },
                    ]}
                  />
                );
              })}
            >
              {veri.doluluk.map((d) => {
                const asim = d.capacity !== null && d.mevcut > d.capacity;
                return (
                  <tr key={d.class_id} className="border-b border-natural-border-subtle last:border-b-0">
                    <td className="px-4 py-3 text-body text-natural-text">{d.name}</td>
                    <td className="px-4 py-3 text-body text-natural-text">
                      {d.capacity === null ? K.kapasiteYok : d.capacity}
                    </td>
                    <td className="px-4 py-3 text-body text-natural-text">
                      <span className="inline-flex items-center gap-2">
                        {d.mevcut}
                        {asim ? <Badge tone="danger">{K.kapasiteAsimi}</Badge> : null}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </VeriTablosu>
          </div>
        </div>
      ) : null}
    </BlokKabugu>
  );
}
