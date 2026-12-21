import { URUN_ADI } from '../../../lib/brand';
import { DESTEK_EPOSTA } from '../../../lib/destek';
import { DialogBody } from '../../../components/ui/dialog';
import type { HukukiMetinTuru } from '../surumler';
import { HUKUKI_METINLER } from '../metinler';
import { LEGAL_METIN } from '../messages';

// features/legal/components/platform-metin-govdesi.tsx — G108 (spec §4.7 / §5.1).
// Platform hukuki metninin ORTAK gövdesi: işletmeci bloğu + metin. Tüketicisi
// routes/hukuki/metin.tsx'tir (herkese açık /hukuki/* sayfaları); Y7-7'de giriş ekranıyla
// birlikte "Oku" modalı kalktı.
// `HUKUKI_METINLER` (metinler.ts) STATİK olarak import edilen TEK dosya burasıdır:
// metin gövdesi böylece giriş paketine ASLA karışmaz (bkz. legal-lazy-guard.test.ts).
//
// İşletmeci kimliği (K8 ilkesi) metne GÖMÜLMEZ — canlı sabitlerden (`URUN_ADI`,
// `DESTEK_EPOSTA`) ayrı bir blokta gösterilir; metin gövdesi "işbu metnin
// üstünde belirtilen işletmeci" ifadesiyle bu bloğa atıf yapar.
// G61 D-1 DOM şekli: işletmeci bloğu + gövde TEK sarmalayıcıda (kök `div`),
// başlıktan boşlukla ayrık. Sürüm satırı BİLEREK yok: sayfa başlığın altında
// kendisi basar.
// `govdeSinifi` (isteğe bağlı) iki kipi ayırır. Verilmezse bileşen MODAL gövdesidir
// (G113 T3, Dialog v2): kök `DialogBody`dir — diyalogun azami yüksekliğinde başlık
// yerinde kalır, kaydırma bu kökte olur; eski `mt-4`ün yerini DialogBody'nin üst
// dolgusu alır — ve metin `<p>`si kendi yükseklik sınırı ya da kaydırma kutusu
// taşımaz. Verilirse SAYFA kipidir: kök düz bir `div`dir (DialogBody'nin negatif
// kenar boşluğu ve kaydırma kabı sayfada anlamsızdır) ve verilen sınıf metin
// `<p>`sinin sınıf dizesi olarak varsayılanın YERİNE geçer (birleştirme yok).
// Herkese açık /hukuki/* sayfası kendi kabuğunda tam akış ister (sayfa
// kaydırmasının içinde ikinci bir kaydırma kutusu olmasın) ve kendi sınıfını verir
// (Koşu D bulgusu 8). İki kipte de işletmeci bloğu ile metin `<p>`si AYNI kökün
// doğrudan çocuklarıdır (G61 D-1).
export function PlatformMetinGovdesi({ tur, govdeSinifi }: { tur: HukukiMetinTuru; govdeSinifi?: string }) {
  const M = LEGAL_METIN.modal;
  const icerik = (
    <>
      <div className="flex flex-col gap-0.5 rounded-lg border border-natural-border bg-natural-surface p-3 text-caption">
        <p className="text-natural-text">
          <span className="font-semibold">{M.isletmeci}:</span> {URUN_ADI}
        </p>
        <p className="text-natural-text-secondary">
          <span className="font-semibold text-natural-text">{M.iletisim}:</span> {DESTEK_EPOSTA}
        </p>
      </div>
      <p className={govdeSinifi ?? 'whitespace-pre-wrap text-body text-natural-text'}>{HUKUKI_METINLER[tur]}</p>
    </>
  );

  return govdeSinifi === undefined ? (
    <DialogBody className="flex flex-col gap-4">{icerik}</DialogBody>
  ) : (
    <div className="mt-4 flex flex-col gap-4">{icerik}</div>
  );
}
