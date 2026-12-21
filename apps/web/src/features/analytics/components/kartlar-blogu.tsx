import type { UseQueryResult } from '@tanstack/react-query';
import { Link } from 'react-router';
import type { AnalyticsCards } from '@shared/analytics';
import { yuzdeDelta } from '@shared/analytics';
import { formatTutar } from '@shared/fees';
import type { LotteryStatus } from '@shared/lottery';
import { StatDelta } from '../../../components/ui/stat-delta';
import { Stat } from '../../../components/ui/stat';
import { Badge } from '../../../components/ui/badge';
import { EmptyState } from '../../../components/ui/empty-state';
import type { ExcelSayfa } from './excel-aktar-dugmesi';
import { BlokKabugu } from './blok-kabugu';
import { ANALYTICS_METIN, yuzdeMetni } from '../messages';
import { LOTTERY_STATUS_TONE, LOTTERY_METIN } from '../../lottery/messages';

// features/analytics/components/kartlar-blogu.tsx — G87 Dalga B Sonnet-B.
// Finans/kura kartları bloğu: tahsilat StatDelta + gecikmiş Stat(tone=
// warning) + kura kartı (yoksa EmptyState) + "Finans analitiğine git"/"Kura
// sonuçlarına git" bağlantıları (rotalar router.tsx'te DOĞRULANDI:
// /finance/analytics, /lottery/results) + Excel (tek 'Özet' sayfası).
// ANALYTICS_METIN anahtarları Sonnet-A'nın GERÇEK `messages.ts` dosyasıyla
// hizalandı (bkz. yoklama-blogu.tsx başlık yorumu). `durumBilinmiyor` diye
// bir anahtar YOK — bu yüzden tanınmayan bir `status` için (RPC'nin
// `lotteries.status` CHECK kısıtı yüzünden pratikte OLMAMASI beklenen,
// yalnız savunma amaçlı bir dal) ham `status` yazmak yerine Badge'in
// KENDİSİ HİÇ RENDER EDİLMEZ (`kuraDurumuGecerliMi` false ise) — yeni bir
// metin anahtarı UYDURULMAZ.
export interface KartlarBloguProps {
  sorgu: UseQueryResult<AnalyticsCards, Error>;
  aralikOzeti: string;
}

type ExcelSatir = Record<string, string | number | null>;

function kuraDurumuGecerliMi(status: string): status is LotteryStatus {
  return status in LOTTERY_STATUS_TONE;
}

export function KartlarBlogu({ sorgu, aralikOzeti }: KartlarBloguProps) {
  const veri = sorgu.data;
  const bosMu =
    Boolean(veri) && veri!.tahsilat.faturalanan === 0 && veri!.tahsilat.gecikmis === 0 && veri!.kura === null;
  const durum: 'yukleniyor' | 'bos' | 'hata' | 'hazir' = sorgu.isPending
    ? 'yukleniyor'
    : sorgu.isError
      ? 'hata'
      : bosMu
        ? 'bos'
        : 'hazir';

  const K = ANALYTICS_METIN.kartlar;
  const KE = ANALYTICS_METIN.excel.kartlar;

  const excel: { dosyaAdiGovdesi: string; sayfalar: ExcelSayfa[] } | undefined =
    durum === 'hazir' && veri
      ? {
          dosyaAdiGovdesi: KE.dosyaAdiGovdesi,
          sayfalar: [
            {
              sayfaAdi: KE.sayfa.ozet,
              baslikSatirlari: [K.baslik, aralikOzeti],
              kolonlar: [
                { baslik: KE.kolon.olcut, deger: (r: ExcelSatir) => r.olcut, tip: 'metin' },
                { baslik: KE.kolon.deger, deger: (r: ExcelSatir) => r.deger, tip: 'sayi' },
              ],
              satirlar: [
                { olcut: K.tahsilat, deger: veri.tahsilat.oran },
                { olcut: K.gecikmis, deger: veri.tahsilat.gecikmis },
                { olcut: K.kuraBasvuru, deger: veri.kura?.basvuru ?? null },
                { olcut: K.kuraKontenjan, deger: veri.kura?.kontenjan ?? null },
                { olcut: K.kuraYerlesen, deger: veri.kura?.yerlesen ?? null },
              ],
            },
          ],
        }
      : undefined;

  const kuraTanindi = Boolean(veri?.kura) && kuraDurumuGecerliMi(veri!.kura!.status);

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
              label={K.tahsilat}
              value={yuzdeMetni(veri.tahsilat.oran)}
              hint={`${formatTutar(veri.tahsilat.tahsil)} / ${formatTutar(veri.tahsilat.faturalanan)}`}
              delta={yuzdeDelta(veri.tahsilat.oran, veri.tahsilat.onceki_oran)}
              iyiYon="artis"
              deltaEtiketi={ANALYTICS_METIN.delta.etiket}
              deltaMetinleri={ANALYTICS_METIN.delta}
            />
            <Stat tone="warning" label={K.gecikmis} value={veri.tahsilat.gecikmis} />
          </div>
          {veri.kura === null ? (
            <EmptyState title={K.kuraYok} />
          ) : (
            <div className="flex flex-col gap-4 rounded-2xl border border-natural-border-subtle p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <p className="text-caption text-natural-text-secondary">{K.kuraBaslik}</p>
                  <h3 className="text-subtitle font-semibold text-natural-text">{veri.kura.title}</h3>
                </div>
                {kuraTanindi ? (
                  <Badge tone={LOTTERY_STATUS_TONE[veri.kura.status as LotteryStatus]}>
                    {LOTTERY_METIN.cekim.durum[veri.kura.status as LotteryStatus]}
                  </Badge>
                ) : null}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Stat label={K.kuraBasvuru} value={veri.kura.basvuru} />
                <Stat label={K.kuraKontenjan} value={veri.kura.kontenjan} />
                <Stat label={K.kuraYerlesen} value={veri.kura.yerlesen} />
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-4">
            <Link to="/finance/analytics" className="text-caption font-semibold text-natural-accent hover:underline">
              {K.finansBag}
            </Link>
            <Link to="/lottery/results" className="text-caption font-semibold text-natural-accent hover:underline">
              {K.kuraBag}
            </Link>
          </div>
        </div>
      ) : null}
    </BlokKabugu>
  );
}
