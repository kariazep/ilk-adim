import type { ReactNode } from 'react';
import type { DocumentDurum } from '@shared/documents';
import { Badge, ROZET_BICIM, type BadgeTone } from '../../../components/ui/badge';
import { UyariKutusu } from '../../../components/ui/uyari-kutusu';
import { cn } from '../../../lib/cn';
import { DOCUMENTS_METIN, BELGE_DURUM_ETIKETLERI, BELGE_DURUM_TONE, formatEvrakTarihi } from '../messages';

// features/documents/components/belge-karti.tsx — G45 Faz 3 Görev 4 (E26).
// Faz 2'nin İKİ dosyada (evrak-satir-detay.tsx:EvrakBelgeKarti,
// cocuk-evrak-karti.tsx:CocukEvrakBelgeKarti) neredeyse birebir kopyalanan
// belge kartının TEK kaynağı — üçüncü kopyayı (Görev 5, veli evrak sayfası)
// bu bileşen önler. `geciken ? 'danger' : BELGE_DURUM_TONE[durum]` kuralı da
// (üç dosyada tekrarlanıyordu) `belgeTone` ile tek yere çıktı; yalnız
// evrak-matrisi.tsx'in AYRI hücre bileşeni BİLİNÇLİ OLARAK dokunulmadı
// (kapsam dışı — orası bir KART değil, farklı bir görsel; görev kartı brief'i
// AYNEN).
//
// Bileşen kasıtlı olarak KENDİ dış sarmalayıcısını (border/rounded/bg/shadow)
// ÇİZMEZ — Fragment döner. Neden: iki kaynak kart farklı sarmalayıcı kullanır
// (evrak-satir-detay.tsx ham bir <div className="... rounded-xl ... p-3">,
// cocuk-evrak-karti.tsx <Card className="... p-3"> — Card `rounded-2xl` +
// `shadow-card` taşır, ham div taşımaz). Bu görsel fark GERÇEKTİR (Adım 1
// diff'inin üçüncü bulgusu — brief'in belirttiği "iki gerçek fark"a
// EKLENDİ, rapora yazıldı). BelgeKarti'ye üçüncü bir prop (className/variant)
// EKLEMEK yerine, sarmalayıcıyı çağıranda BIRAKMAK DOM'u BİREBİR korur —
// mevcut iki test dosyası (documents.test.tsx, children-detail.test.tsx)
// DEĞİŞTİRİLMEDEN yeşil kalır (kabul ölçütü).
export function belgeTone(belge: { durum: DocumentDurum; geciken: boolean }): BadgeTone {
  return belge.geciken ? 'danger' : BELGE_DURUM_TONE[belge.durum];
}

export interface BelgeKartiProps {
  etiket: string;
  kisaEtiket: string;
  durum: DocumentDurum;
  geciken: boolean;
  // Personel sözleşmesinde null OLABİLİR (belge türü için son tarih
  // tanımlanmamış olabilir); veli sözleşmesinde (GuardianBelgeHucresi) bu
  // alan `string` — asla null gelmez, ama bileşen İKİ çağıranı da (Görev 5
  // dahil) tek imzayla karşılamak için `string | null` kabul eder.
  sonTarih: string | null;
  teslimTarihi: string | null;
  notMetni?: string | null;
  // "Görüntüle" düğmesi ya da yükleme widget'ı — çağıran kurar, bileşen
  // yalnız TAŞIR. `readOnly` true iken (veli yüzeyi) YOK SAYILIR.
  aksiyon?: ReactNode;
  readOnly?: boolean;
}

// Görsel çıktı iki kaynak karttan (Adım 1 diff) BİREBİR türetildi — kısa
// etiket accent pill (kategori/kimlik etiketi, SEMANTİK TONE ALMAZ) + durum
// rozeti + son tarih/teslim tarihi satırları + duzeltme_istendi notu
// (UyariKutusu tone="warning") + aksiyon. `Z` son eki BİLİNÇLİ OLARAK
// kullanılmadı (`new Date(`${tarih}T00:00:00`)`) — o tarihte evrak-satir-detay.tsx:70-74
// yorumuyla AYNI gerekçe (Z negatif ofsetli istemcide bir gün kaydırır).
export function BelgeKarti({
  etiket,
  kisaEtiket,
  durum,
  geciken,
  sonTarih,
  teslimTarihi,
  notMetni,
  aksiyon,
  readOnly,
}: BelgeKartiProps) {
  const D = DOCUMENTS_METIN.satirDetay;
  const tone = belgeTone({ durum, geciken });

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {/* Kısa etiket — kategori/kimlik etiketi, semantic tone ALMAZ (accent pill). */}
        <span className={cn(ROZET_BICIM, 'bg-accent-purple-bg text-accent-purple')} title={etiket}>
          {kisaEtiket}
        </span>
        <Badge tone={tone}>{BELGE_DURUM_ETIKETLERI[durum]}</Badge>
      </div>
      <div className="flex flex-col gap-0.5 text-caption text-natural-text-muted">
        <span>
          {sonTarih ? D.sonTarihEtiket(formatEvrakTarihi(new Date(`${sonTarih}T00:00:00`))) : D.sonTarihYok}
        </span>
        {teslimTarihi ? (
          <span>{D.teslimTarihiEtiket(formatEvrakTarihi(new Date(`${teslimTarihi}T00:00:00`)))}</span>
        ) : null}
      </div>
      {durum === 'duzeltme_istendi' && notMetni ? <UyariKutusu tone="warning">{notMetni}</UyariKutusu> : null}
      {!readOnly ? aksiyon : null}
    </>
  );
}
