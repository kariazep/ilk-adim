// apps/web/src/features/meeting-notes/disa-aktarim.ts — Y4-2: Görüşme Notları listesinin
// "Dışa aktar" tanımı. Tek tanım → Excel / CSV / PDF raporu (components/ui/disa-aktar-menusu.tsx
// üç çıktıyı bu tanımdan türetir); rota yalnız `gorusmeTanimiOlustur`u çağırır.
//
// Kapsam: ekranda süzülmüş notlar (arama, çocuk ve takip süzgeçleri uygulanmış küme). Liste tek
// sorguda okunduğundan satırlar ekrandan hazır gelir; satır kaynağı ağ çağrısı yapmaz.
import type { ExcelKolon } from '../../lib/excel';
import type { DisaAktarimTanimi } from '../../lib/disa-aktarim';
import { takipDurumu, type GorusmeNotuRow } from './api';
import { GORUSME_METIN, KANAL_ETIKETI, TAKIP_ETIKETI } from './messages';

export interface GorusmeTanimArgs {
  okulAdi: string;
  logoUrl: string | null;
  bugunIso: string;
  filtreOzeti: string | null;
  notlar: GorusmeNotuRow[];
}

// Sütun sırası = GORUSME_METIN.disaAktar.kolonlar anahtar sırası. Tarihler 'YYYY-AA-GG' takvim
// günüdür ('YYYY-MM-DD' → UTC gece yarısı: Excel ve CSV aynı takvim günü olarak yazar).
export function gorusmeKolonlari(bugunIso: string): ExcelKolon<GorusmeNotuRow>[] {
  const M = GORUSME_METIN.disaAktar.kolonlar;
  return [
    { baslik: M.tarih, deger: (n) => new Date(n.meetingDate), tip: 'tarih' },
    { baslik: M.cocuk, deger: (n) => n.childName, tip: 'metin' },
    { baslik: M.kanal, deger: (n) => KANAL_ETIKETI[n.channel], tip: 'metin' },
    { baslik: M.ozet, deger: (n) => n.summary, tip: 'metin' },
    { baslik: M.takipGunu, deger: (n) => (n.followUpDate ? new Date(n.followUpDate) : null), tip: 'tarih' },
    {
      baslik: M.takipDurumu,
      deger: (n) => {
        const durum = takipDurumu(n, bugunIso);
        return durum === 'yok' ? '' : TAKIP_ETIKETI[durum];
      },
      tip: 'metin',
    },
  ];
}

export function gorusmeTanimiOlustur(args: GorusmeTanimArgs): DisaAktarimTanimi<GorusmeNotuRow> {
  const M = GORUSME_METIN.disaAktar;
  return {
    belgeAdi: M.belgeAdi,
    dosyaAdiGovdesi: M.dosyaAdiGovdesi,
    okulAdi: args.okulAdi,
    logoUrl: args.logoUrl,
    filtreOzeti: args.filtreOzeti,
    kolonlar: gorusmeKolonlari(args.bugunIso),
    satirlariGetir: async () => ({ satirlar: args.notlar }),
    // Özet, PDF tablosuyla çelişmesin diye kendi satırlarından hesaplanır.
    ozetOlustur: (satirlar) => [
      { etiket: M.ozet.toplam, deger: String(satirlar.length) },
      {
        etiket: M.ozet.takipBekleyen,
        deger: String(satirlar.filter((n) => takipDurumu(n, args.bugunIso) === 'bekliyor').length),
      },
    ],
  };
}
