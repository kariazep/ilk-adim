// apps/web/src/features/absence/disa-aktarim.ts — Y4-3: Mazeret Kayıtları listesinin "Dışa aktar"
// tanımı. Tek tanım → Excel / CSV / PDF raporu (components/ui/disa-aktar-menusu.tsx üç çıktıyı bu
// tanımdan türetir); rota yalnız `mazeretTanimiOlustur`u çağırır.
//
// Kapsam: ekranda süzülmüş kayıtlar (arama ve durum süzgeci uygulanmış küme). Satırlar ekrandan hazır
// gelir; satır kaynağı ağ çağrısı yapmaz.
import type { ExcelKolon } from '../../lib/excel';
import type { DisaAktarimTanimi } from '../../lib/disa-aktarim';
import type { PendingAbsenceNotice } from './api';
import { ABSENCE_METIN, MAZERET_KAYIT_METIN, absenceReasonEtiket } from './messages';

export interface MazeretTanimArgs {
  okulAdi: string;
  logoUrl: string | null;
  filtreOzeti: string | null;
  kayitlar: PendingAbsenceNotice[];
}

// Sütun sırası = MAZERET_KAYIT_METIN.disaAktar.kolonlar anahtar sırası. Tarihler 'YYYY-AA-GG' takvim
// günüdür ('YYYY-MM-DD' → UTC gece yarısı: Excel ve CSV aynı takvim günü olarak yazar).
export function mazeretKolonlari(): ExcelKolon<PendingAbsenceNotice>[] {
  const M = MAZERET_KAYIT_METIN.disaAktar.kolonlar;
  return [
    { baslik: M.baslangic, deger: (k) => new Date(k.dateFrom), tip: 'tarih' },
    { baslik: M.bitis, deger: (k) => new Date(k.dateTo), tip: 'tarih' },
    { baslik: M.cocuk, deger: (k) => `${k.childFirstName} ${k.childLastName}`.trim(), tip: 'metin' },
    { baslik: M.neden, deger: (k) => absenceReasonEtiket(k.reasonType), tip: 'metin' },
    { baslik: M.aciklama, deger: (k) => k.description, tip: 'metin' },
    { baslik: M.durum, deger: (k) => ABSENCE_METIN.durum[k.status], tip: 'metin' },
  ];
}

export function mazeretTanimiOlustur(args: MazeretTanimArgs): DisaAktarimTanimi<PendingAbsenceNotice> {
  const M = MAZERET_KAYIT_METIN.disaAktar;
  return {
    belgeAdi: M.belgeAdi,
    dosyaAdiGovdesi: M.dosyaAdiGovdesi,
    okulAdi: args.okulAdi,
    logoUrl: args.logoUrl,
    filtreOzeti: args.filtreOzeti,
    kolonlar: mazeretKolonlari(),
    satirlariGetir: async () => ({ satirlar: args.kayitlar }),
    // Özet, PDF tablosuyla çelişmesin diye kendi satırlarından hesaplanır.
    ozetOlustur: (satirlar) => [
      { etiket: M.ozet.toplam, deger: String(satirlar.length) },
      { etiket: M.ozet.bekleyen, deger: String(satirlar.filter((k) => k.status === 'pending').length) },
    ],
  };
}
