import { Link } from 'react-router';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import type { PendingCounts } from '../../notifications/api';
import { DASHBOARD_METIN } from '../messages';
import { sayfaRotasi } from '../../settings/ayar-rotalari';

// features/dashboard/components/dikkat-gerektirenler.tsx — G30 Faz 3 (§2):
// kurucu / yönetici panosunun kartı (Y4-9b: öğretmen dalı kalktı) —
// get_pending_counts RPC'sinin (20260825100000_g30_bildirim_sayaclari.sql)
// aynı verisini (features/notifications/api.ts:fetchPendingCounts) TÜKETİR.
//
// ⚠ HREF EŞLEMESİ — zilin satır kataloğu artık features/notifications/satir-katalogu.ts
// saf modülüdür (`satirTanimlariniOlustur`; her satır bir `tur` taşır: 'eylem' | 'suregelen').
// Zil YALNIZ eylem satırlarını çizer ve sayar; bu pano kartı her iki türü de gösterir. Pano
// kendi dizisini (KURUCU_SATIRLARI) BİLİNÇLİ bir kopya olarak tutar:
// kart yalnız pano satırlarını ve kendi etiket metinlerini (DASHBOARD_METIN) taşır. Hedefler
// ve etiketler katalogla BİREBİR aynı kalmalıdır; bunu tests/features/dikkat-href-senkron.test.tsx
// sınar: eylem satırını zilde tıklayarak, süregelen satırı katalog href'i ve zilde yokluğuyla
// karşılaştırır. Biri değişip diğeri unutulursa o test kırılır.
//
// G112 K-G112-4 — kart bir hatırlatma satırı daha taşıyabilir: eğitim yılı ayarı
// bayatsa (`yilDevriGerekli`) sayaç satırlarının SONUNA rozeti sayı değil metin
// olan bir satır eklenir. Bu satır `PendingCounts` anahtarı DEĞİLDİR ve aşağıdaki
// satır dizisine GİRMEZ: zil (notification-bell) ile senkron kopyanın
// BİLİNÇLİ dışındadır (zilde karşılığı yok; tests/features/dikkat-href-senkron
// yalnız bu diziyi zille karşılaştırır). Kart artık yalnız HİÇ satır yokken
// (sayaçlar sıfır VE hatırlatma yok) gizlenir.
export type DikkatAnahtari = keyof PendingCounts;

export interface DikkatSatiriTanimi {
  anahtar: DikkatAnahtari;
  etiket: string;
  href: string;
}

// Kurucu ve yönetici — zil kataloğunun pano kartında gösterilen alt kümesi (katalog Y5-5'ten
// beri rol sormaz).
// EXPORT EDİLİR (G30 Faz 3 inceleme KÜÇÜK-1) — tests/features/dikkat-href-senkron.test.tsx
// bu haritayı zil kataloğuyla karşılaştırır (eylem satırını zilde tıklayarak, süregelen
// satırı katalog href'i ve zilde yokluğuyla); bu dosya donmuş DEĞİL, export serbest.
export const KURUCU_SATIRLARI: DikkatSatiriTanimi[] = [
  { anahtar: 'mazeret', etiket: DASHBOARD_METIN.dikkat.satir.mazeret, href: '/attendance' },
  { anahtar: 'izin', etiket: DASHBOARD_METIN.dikkat.satir.izin, href: '/leave' },
  { anahtar: 'uyari', etiket: DASHBOARD_METIN.dikkat.satir.uyari, href: '/attendance/alerts' },
  { anahtar: 'geciken_fatura', etiket: DASHBOARD_METIN.dikkat.satir.gecikenFatura, href: '/fees' },
  { anahtar: 'bayat_riza', etiket: DASHBOARD_METIN.dikkat.satir.bayatRiza, href: sayfaRotasi('kayit/kvkk').rota },
  // G45 Faz 3 Görev 6 (spec §8, E28) — zil kataloğundaki eksik_evrak
  // satırıyla SENKRON kopya (dosya başı ilkesi AYNEN). Filtre sözleşmesi
  // features/documents/filtreler.ts:filtreleriYaz'ın ürettiği '?durum=eksik'.
  { anahtar: 'eksik_evrak', etiket: DASHBOARD_METIN.dikkat.satir.eksikEvrak, href: '/documents?durum=eksik' },
  // Y4-2 — zil kataloğundaki gorusme_takip satırıyla SENKRON kopya (dosya başı ilkesi).
  { anahtar: 'gorusme_takip', etiket: DASHBOARD_METIN.dikkat.satir.gorusmeTakip, href: '/meeting-notes?takip=bekleyen' },
];

export interface DikkatGerektirenlerProps {
  veri: PendingCounts | undefined;
  /** Eğitim yılı ayarı bayat mı (G112): true ise sayaç satırlarının SONUNA
   * hatırlatma satırı eklenir. */
  yilDevriGerekli?: boolean;
}

// Kartta görünen satır: sayaç satırında rozet sayıdır, hatırlatma satırında metin (G112).
interface GorunenSatir {
  anahtar: string;
  etiket: string;
  href: string;
  rozet: number | string;
}

/** Görünecek satır YOKSA kart HİÇ render edilmez: `veri` henüz çözülmemiş ya da
 * hiçbir sayaç pozitif değil VE eğitim yılı hatırlatması da yok
 * (notification-bell.tsx'in "0 satır gizlenir" ilkesinin kart-düzeyi karşılığı —
 * burada "hepsi 0 → boş-durum metni" YERİNE TAMAMEN gizleme seçildi, kart §2 bunu
 * zorunlu kılmıyor). G112: hatırlatma satırı tek başına da kartı açar (sayaçlar
 * henüz yüklenmemişken bile görünür). */
export function DikkatGerektirenler({ veri, yilDevriGerekli = false }: DikkatGerektirenlerProps) {
  if (!veri && !yilDevriGerekli) return null;
  const satirlar: GorunenSatir[] = [];
  if (veri) {
    for (const t of KURUCU_SATIRLARI) {
      const sayi = veri[t.anahtar] ?? 0;
      if (sayi > 0) satirlar.push({ anahtar: t.anahtar, etiket: t.etiket, href: t.href, rozet: sayi });
    }
  }
  if (yilDevriGerekli) {
    satirlar.push({
      anahtar: 'yil_devri',
      etiket: DASHBOARD_METIN.dikkat.yilDevri.etiket,
      href: sayfaRotasi('okul/egitim-yili').rota,
      rozet: DASHBOARD_METIN.dikkat.yilDevri.rozet,
    });
  }
  if (satirlar.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{DASHBOARD_METIN.dikkat.baslik}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-3">
          {satirlar.map((satir) => (
            <li key={satir.anahtar}>
              <Link
                to={satir.href}
                className="flex items-center justify-between gap-3 rounded-xl border border-natural-border-subtle p-3 hover:bg-natural-hover"
              >
                <span className="text-body text-natural-text">{satir.etiket}</span>
                <Badge tone="warning">{satir.rozet}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
