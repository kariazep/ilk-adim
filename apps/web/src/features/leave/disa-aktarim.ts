// apps/web/src/features/leave/disa-aktarim.ts — G109 T12: izin listesinin "Dışa aktar" tanımı
// (İzin Listesi). Tek tanım → Excel / CSV / PDF raporu (components/ui/disa-aktar-menusu.tsx üç
// çıktıyı bu tanımdan türetir); rota yalnız `izinTanimiOlustur`u çağırır, menü üretimi yönetir.
//
// Kapsam: ekrandaki izin kayıtları (kampüs seçiliyken o kampüsün personeline daraltılmış küme,
// tüm durumlar dahil). İzin dökümü tek sorguda ve sayfalamasız okunduğundan satırlar ekrandan
// HAZIR gelir; satır kaynağı ağ çağrısı yapmaz.
//
// Kişisel veri sınırı: personelin telefonu ve e-postası BU DOSYADAKİ HİÇBİR sütunda yoktur; liste
// yalnız izin kaydını (kim, ne zaman, hangi karar) dışarı çıkarır.
import type { ExcelKolon } from '../../lib/excel';
import type { DisaAktarimTanimi } from '../../lib/disa-aktarim';
import { leaveSureGunSayisi, type StaffLeaveRow } from './api';
import { LEAVE_METIN, izinTuruEtiket } from './messages';

export interface IzinTanimArgs {
  okulAdi: string;
  logoUrl: string | null;
  kampusEtiketi: string | undefined;
  leaves: StaffLeaveRow[];
}

// Sütun sırası = LEAVE_METIN.disaAktar.kolonlar anahtar sırası. İzin tarihleri 'YYYY-AA-GG'
// takvim günüdür ('YYYY-MM-DD' → UTC gece yarısı: Excel ve CSV bunu aynı takvim günü olarak
// yazar); talep tarihi bir zaman damgasıdır ve İstanbul takvim gününe çevrilerek yazılır.
export function izinKolonlari(): ExcelKolon<StaffLeaveRow>[] {
  const M = LEAVE_METIN.disaAktar;
  return [
    { baslik: M.kolonlar.personel, deger: (l) => l.staffName, tip: 'metin' },
    { baslik: M.kolonlar.tur, deger: (l) => izinTuruEtiket(l.type), tip: 'metin' },
    { baslik: M.kolonlar.baslangic, deger: (l) => new Date(l.startDate), tip: 'tarih' },
    { baslik: M.kolonlar.bitis, deger: (l) => new Date(l.endDate), tip: 'tarih' },
    { baslik: M.kolonlar.gun, deger: (l) => leaveSureGunSayisi(l.startDate, l.endDate), tip: 'sayi' },
    { baslik: M.kolonlar.durum, deger: (l) => LEAVE_METIN.durum[l.status], tip: 'metin' },
    { baslik: M.kolonlar.not, deger: (l) => l.note ?? '', tip: 'metin' },
    { baslik: M.kolonlar.kararNotu, deger: (l) => l.resolutionNote ?? '', tip: 'metin' },
    { baslik: M.kolonlar.talepTarihi, deger: (l) => new Date(l.createdAt), tip: 'tarih' },
  ];
}

export function izinTanimiOlustur(args: IzinTanimArgs): DisaAktarimTanimi<StaffLeaveRow> {
  const M = LEAVE_METIN.disaAktar;
  return {
    belgeAdi: M.belgeAdi,
    dosyaAdiGovdesi: M.dosyaAdiGovdesi,
    okulAdi: args.okulAdi,
    logoUrl: args.logoUrl,
    kampusEtiketi: args.kampusEtiketi,
    filtreOzeti: args.kampusEtiketi ? `${M.filtre.kampus}: ${args.kampusEtiketi}` : null,
    kolonlar: izinKolonlari(),
    satirlariGetir: async () => ({ satirlar: args.leaves }),
    // Özet, PDF tablosuyla çelişmesin diye KENDİ satırlarından hesaplanır.
    ozetOlustur: (satirlar) => [
      { etiket: M.ozet.bekleyen, deger: String(satirlar.filter((l) => l.status === 'pending').length) },
      { etiket: M.ozet.onayli, deger: String(satirlar.filter((l) => l.status === 'approved').length) },
      { etiket: M.ozet.reddedilen, deger: String(satirlar.filter((l) => l.status === 'rejected').length) },
    ],
  };
}
