import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Copy, Printer, Sheet } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Card } from '../../../components/ui/card';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import { panoyaKopyala } from '../../../lib/clipboard';
import { belgeAdiylaYazdir } from '../../../lib/print';
import { xlsxIndir, type ExcelKolon } from '../../../lib/excel';
import { YazdirmaAnteti } from '../../../components/ui/yazdirma-anteti';
import { lotteryKeys, getEntryCard, fetchApplicationsByIds, type EntryCardRow, type ApplicationBriefRow } from '../api';
import { LOTTERY_METIN, mapLotteryError } from '../messages';

// features/lottery/components/aday-karti.tsx — G41 Görev 14 (§6.1, E11).
// Kilit sonrası "Aday Kartı": TEKİL (bir başvuru satırından) ya da TOPLU (bir
// kuranın TÜM adayları, A4×4 yazdırma görünümü — .aday-karti-izgara/
// .aday-karti-sayfa-sonu print.css'te tanımlı) + "Kopyala" (tek satır) +
// "Excel'e Aktar" (yalnız TOPLU modda — lib/excel.ts:xlsxIndir kalıbı, kart
// brief'inin "CSV dışa aktarma" istediği yer). `get_entry_card` RPC'si isim
// DÖNDÜRMEZ (TK-I/E2 veri minimizasyonu) — TOPLU moddaki adlar AYRI bir
// sorguyla (fetchApplicationsByIds) eşlenir; TEKİL modda ad zaten çağırandan
// (routes/lottery/applications.tsx satırı) prop olarak gelir.
//
// Düzeltme turu 1 (B1, YÜKSEK — KVKK, G19-B1'in TEKRARI) — ÖNCEDEN basılacak
// içerik `kartlar.length > 0` iken KOŞULSUZ DOM'daydı: dialog KAPANDIKTAN
// SONRA (React Query cache'i hâlâ eski `target`in verisini tutuyorsa) ya da
// dialog AÇIKKEN kullanıcı butona basmadan kendi Ctrl+P'sini tetiklerse, aday
// no gibi kişisel veriler istenmeden basılabiliyordu. İki katmanlı
// düzeltme: (1) `if (!open || !target) return null` — dialog kapalıyken
// bileşen HİÇBİR ŞEY render etmez (basılacak kardeş div DAHİL); (2)
// evrak-ozet.tsx/saglik-tablosu.tsx İLE AYNI "yazdır anlık state" kalıbı —
// basılacak içerik yalnız "Yazdır" tıklanıp `yazdirTetik=true` olduğu KISA
// pencerede (bir `useEffect` DOM commit'ten SONRA `window.print()`i çağırıp
// state'i HEMEN sıfırlar) DOM'a girer; dialog açıkken rastgele bir Ctrl+P
// artık HİÇBİR ŞEY basmaz (yalnız ekran önizlemesi — `DialogContent`in
// KENDİLİĞİNDEN `print:hidden` olması, dialog.tsx G19 Görev 4 yorumu).
export type AdayKartiTarget =
  | { mode: 'tekil'; applicationId: string; childName: string; guardianName: string; guardianPhone: string }
  | { mode: 'toplu'; lotteryId: string };

export interface AdayKartiDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  // Düzeltme turu 1 (B9, kısmi) — CSV başlık satırlarına okul adı (evrak-
  // ozet.tsx:baslikSatirlari kalıbı AYNEN).
  orgAdi: string;
  target: AdayKartiTarget | null;
}

interface KartVeri {
  entry: EntryCardRow;
  childName: string;
}

// Saf içerik — hem ekran önizlemesinde (Dialog içinde) hem basılı sürümde
// (Dialog'un kardeşi) AYNEN kullanılır; hiçbir etkileşim (buton) TAŞIMAZ.
function KartIcerik({ kart }: { kart: KartVeri }) {
  const { adayKarti } = LOTTERY_METIN;
  return (
    <Card className="flex flex-col gap-3 p-6">
      <p className="text-caption font-semibold text-natural-text-muted">{adayKarti.belgeAdi}</p>
      <p className="text-body font-semibold text-natural-text">{kart.childName}</p>
      <dl className="grid grid-cols-2 gap-2 text-body text-natural-text">
        <div>
          <dt className="text-caption text-natural-text-muted">{adayKarti.adayNo}</dt>
          <dd className="font-mono">{kart.entry.candidateNo}</dd>
        </div>
      </dl>
      <p className="text-caption text-natural-text-muted">{adayKarti.torenNotu}</p>
    </Card>
  );
}

function KartOnizleme({ kart }: { kart: KartVeri }) {
  const { adayKarti } = LOTTERY_METIN;
  const metin = adayKarti.kopyalananMetin(kart.entry.candidateNo);
  return (
    <div className="flex flex-col gap-2">
      <KartIcerik kart={kart} />
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="self-start"
        onClick={() => void panoyaKopyala(metin, adayKarti.kopyalandi, adayKarti.kopyalanamadi)}
      >
        <Copy size={14} aria-hidden /> {adayKarti.kopyala}
      </Button>
    </div>
  );
}

export function AdayKartiDialog({ open, onOpenChange, orgId, orgAdi, target }: AdayKartiDialogProps) {
  const [csvIndiriliyor, setCsvIndiriliyor] = useState(false);
  // Düzeltme turu 1 (B1) — "yazdır anlık state" (evrak-ozet.tsx:raporYazdir
  // İLE AYNI kalıp): true olduğu KISA pencerede basılacak kardeş div DOM'a
  // girer, effect `window.print()`i çağırıp state'i HEMEN false'a döner.
  const [yazdirTetik, setYazdirTetik] = useState(false);
  const { adayKarti } = LOTTERY_METIN;

  const entryQueryKey =
    target?.mode === 'tekil'
      ? lotteryKeys.entryCardApplication(orgId, target.applicationId)
      : lotteryKeys.entryCardLottery(orgId, target?.lotteryId ?? 'yok');

  const entriesQuery = useQuery({
    queryKey: entryQueryKey,
    queryFn: () =>
      target?.mode === 'tekil'
        ? getEntryCard(orgId, { applicationId: target.applicationId })
        : getEntryCard(orgId, { lotteryId: (target as { lotteryId: string }).lotteryId }),
    enabled: open && target !== null,
  });

  const entries = entriesQuery.data ?? [];
  const topluIds = target?.mode === 'toplu' ? entries.map((e) => e.applicationId) : [];
  const namesQuery = useQuery({
    queryKey: [...(target?.mode === 'toplu' ? lotteryKeys.entryCardLottery(orgId, target.lotteryId) : []), 'names'] as const,
    queryFn: () => fetchApplicationsByIds(orgId, topluIds),
    enabled: open && target?.mode === 'toplu' && topluIds.length > 0,
  });
  const nameByAppId = new Map<string, ApplicationBriefRow>((namesQuery.data ?? []).map((row) => [row.id, row]));

  const kartlar: KartVeri[] =
    target?.mode === 'tekil'
      ? entries.map((entry) => ({ entry, childName: target.childName }))
      : entries.map((entry) => {
          // Düzeltme turu 1 (B5) — isim çözülemezse (namesQuery henüz
          // yüklenmedi/hata verdi) HAM `applicationId` (bir iç uuid) artık
          // GÖSTERİLMEZ, nötr yer tutucu kullanılır.
          const isim = nameByAppId.get(entry.applicationId);
          return { entry, childName: isim ? `${isim.childFirstName} ${isim.childLastName}` : adayKarti.isimBilinmiyor };
        });

  const yukleniyor = entriesQuery.isPending || (target?.mode === 'toplu' && topluIds.length > 0 && namesQuery.isPending);

  const CSV_KOLONLARI: ExcelKolon<KartVeri>[] = [
    { baslik: adayKarti.csvKolonlar.veli, deger: (row) => nameByAppId.get(row.entry.applicationId)?.guardianName ?? '', tip: 'metin' },
    { baslik: adayKarti.csvKolonlar.telefon, deger: (row) => nameByAppId.get(row.entry.applicationId)?.guardianPhone ?? '', tip: 'metin' },
    { baslik: adayKarti.csvKolonlar.adayNo, deger: (row) => row.entry.candidateNo, tip: 'sayi' },
  ];

  async function csvIndir() {
    setCsvIndiriliyor(true);
    try {
      await xlsxIndir({
        dosyaAdiGovdesi: 'aday-kartlari',
        sayfaAdi: adayKarti.csvSayfaAdi,
        // Düzeltme turu 1 (B9, kısmi) — evrak-ozet.tsx:baslikSatirlari kalıbı:
        // rapor adı + okul adı + tarih. KVKK uyarı metni İLE İLGİLİ ekleme
        // (spec'in "ürün kararı" notu) BİLİNÇLİ olarak buraya EKLENMEDİ.
        baslikSatirlari: [adayKarti.belgeAdiTumu, orgAdi, adayKarti.tarihEtiketi(format(new Date(), 'dd.MM.yyyy'))],
        kolonlar: CSV_KOLONLARI,
        satirlar: kartlar,
      });
    } catch {
      toast.error(adayKarti.csvHata);
    } finally {
      setCsvIndiriliyor(false);
    }
  }

  useEffect(() => {
    if (yazdirTetik) {
      belgeAdiylaYazdir(target?.mode === 'tekil' ? adayKarti.belgeAdi : adayKarti.belgeAdiTumu);
      setYazdirTetik(false);
    }
  }, [yazdirTetik, adayKarti.belgeAdi, adayKarti.belgeAdiTumu, target?.mode]);

  // Düzeltme turu 1 (B1) — dialog kapalıyken (ya da hedef yokken) HİÇBİR ŞEY
  // render edilmez; TÜM hook'lar (yukarıda) yine de HER render'da koşulsuz
  // çağrılır (Rules of Hooks) — bu erken dönüş yalnız DÖNEN AĞACI etkiler.
  if (!open || !target) return null;

  const baslik = target.mode === 'tekil' ? adayKarti.baslikTuru(target.childName) : adayKarti.tumunuYazdirBaslik;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className={target.mode === 'toplu' ? 'max-w-3xl' : undefined}>
          <DialogHeader>
            <DialogTitle>{baslik}</DialogTitle>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-end gap-2">
              {target.mode === 'toplu' && kartlar.length > 0 ? (
                <Button type="button" variant="secondary" loading={csvIndiriliyor} onClick={() => void csvIndir()}>
                  <Sheet size={14} aria-hidden /> {adayKarti.csvIndir}
                </Button>
              ) : null}
              {kartlar.length > 0 ? (
                <Button type="button" onClick={() => setYazdirTetik(true)}>
                  <Printer size={14} aria-hidden /> {target.mode === 'tekil' ? adayKarti.yazdir : adayKarti.yazdirTumu}
                </Button>
              ) : null}
            </div>

            {yukleniyor ? (
              <Skeleton className="h-40 w-full" />
            ) : entriesQuery.isError ? (
              <EmptyState
                title={adayKarti.hataBaslik}
                description={mapLotteryError(entriesQuery.error)}
                action={
                  <Button variant="secondary" onClick={() => void entriesQuery.refetch()}>
                    {LOTTERY_METIN.hata.tekrarDene}
                  </Button>
                }
              />
            ) : kartlar.length === 0 ? (
              <EmptyState
                title={target.mode === 'tekil' ? adayKarti.bos.baslik : adayKarti.bosToplu.baslik}
                description={target.mode === 'tekil' ? adayKarti.bos.aciklama : adayKarti.bosToplu.aciklama}
              />
            ) : (
              <>
                {namesQuery.isError ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-semantic-warning-border bg-semantic-warning-bg px-3 py-2 text-caption text-semantic-warning">
                    <span>{adayKarti.isimlerYuklenemedi}</span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => void namesQuery.refetch()}>
                      {LOTTERY_METIN.hata.tekrarDene}
                    </Button>
                  </div>
                ) : null}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {kartlar.map((kart) => (
                    <KartOnizleme key={kart.entry.applicationId} kart={kart} />
                  ))}
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* dialog.tsx başlık yorumu — basılacak içerik Dialog'un KARDEŞİ
          (DialogContent `print:hidden`dir). `yazdirTetik` YALNIZ "Yazdır"
          tıklandığında KISA bir an true olur (B1 yorumu, yukarı bkz.) —
          bu blok o KISA pencere DIŞINDA DOM'da HİÇ YOKTUR. A4×4 ("4'lü
          sayfa") — her 4. karttan sonra sayfa sonu (.aday-karti-sayfa-sonu,
          styles/print.css). */}
      {yazdirTetik && kartlar.length > 0 ? (
        <div className="hidden print:block" data-print-area>
          <YazdirmaAnteti okulAdi={orgAdi} belgeAdi={adayKarti.belgeAdiTumu} />
          <div className="aday-karti-izgara grid grid-cols-2 gap-4 p-6">
            {kartlar.map((kart, index) => (
              <div key={kart.entry.applicationId} className={(index + 1) % 4 === 0 ? 'aday-karti-sayfa-sonu' : undefined}>
                <KartIcerik kart={kart} />
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </>
  );
}
