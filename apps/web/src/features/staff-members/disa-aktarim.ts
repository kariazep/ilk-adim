// apps/web/src/features/staff-members/disa-aktarim.ts — G109 T9: personel listesinin "Dışa aktar"
// tanımı. Tek tanım → Excel / CSV / PDF raporu (components/ui/disa-aktar-menusu.tsx üç çıktıyı
// bu tanımdan türetir); rota yalnız `personelTanimiOlustur`u çağırır, menü üretimi yönetir.
//
// Kapsam: ekrandaki kadro (seçili kampüsün tüm personeli, arşivlenenler dahil). Kadro tek sorguda
// ve sayfalamasız okunduğundan satırlar ekrandan HAZIR gelir; satır kaynağı ağ çağrısı yapmaz.
//
// Kişisel veri sınırı: personelin telefonu ve e-postası BU DOSYADAKİ HİÇBİR sütunda yoktur; liste
// yalnız ad, görev, vardiya ve durum bilgisini dışarı çıkarır.
import type { ExcelKolon } from '../../lib/excel';
import type { DisaAktarimTanimi } from '../../lib/disa-aktarim';
import { UI_METIN } from '../../components/ui/messages';
import { fullWeeklyShifts, type StaffMemberRow } from './api';
import { GUN_ETIKETLERI, GUN_SIRASI, STAFF_MEMBERS_METIN, personelRolEtiket, vardiyaEtiket } from './messages';

export interface PersonelTanimArgs {
  okulAdi: string;
  logoUrl: string | null;
  kampusEtiketi: string | undefined;
  rows: StaffMemberRow[];
  // null = izin verisi yok (izin sorgusu sürüyor ya da hata verdi). Ekrandaki "Bugün izinli" kartı
  // bu durumda "yok" demez, dürüst bir uyarı gösterir; rapor da sıfır yazmaz, özette "—" basar.
  bugunIzinliSayisi: number | null;
  kampusGorunur: boolean;
  kampusAdi: (locationId: string | undefined) => string;
}

// Sütun sırası: ad · görev · varsayılan vardiya · hafta içi beş gün · durum · (kampüs). Gün sütunları
// ekrandaki vardiya planıyla aynı kuralı izler: yalnız istisna günler farklıdır, kalan günler
// varsayılan vardiyaya düşer (`fullWeeklyShifts`). Kampüs sütunu yalnız "Tüm kampüsler" + 2+
// kampüste (ekran listesiyle aynı kural, `kampusGorunur`).
export function personelKolonlari(
  args: Pick<PersonelTanimArgs, 'kampusGorunur' | 'kampusAdi'>,
): ExcelKolon<StaffMemberRow>[] {
  const M = STAFF_MEMBERS_METIN.disaAktar;
  const kolonlar: ExcelKolon<StaffMemberRow>[] = [
    { baslik: M.kolonlar.adSoyad, deger: (r) => r.name, tip: 'metin' },
    { baslik: M.kolonlar.gorev, deger: (r) => personelRolEtiket(r.role), tip: 'metin' },
    { baslik: M.kolonlar.varsayilanVardiya, deger: (r) => vardiyaEtiket(r.defaultShift), tip: 'metin' },
    ...GUN_SIRASI.map((gun) => ({
      baslik: GUN_ETIKETLERI[gun],
      deger: (r: StaffMemberRow) => vardiyaEtiket(fullWeeklyShifts(r)[gun]),
      tip: 'metin' as const,
    })),
    { baslik: M.kolonlar.durum, deger: (r) => (r.active ? M.durum.aktif : M.durum.arsivli), tip: 'metin' },
  ];
  if (args.kampusGorunur) {
    kolonlar.push({ baslik: M.kolonlar.kampus, deger: (r) => args.kampusAdi(r.locationId), tip: 'metin' });
  }
  return kolonlar;
}

export function personelTanimiOlustur(args: PersonelTanimArgs): DisaAktarimTanimi<StaffMemberRow> {
  const M = STAFF_MEMBERS_METIN.disaAktar;
  return {
    belgeAdi: M.belgeAdi,
    dosyaAdiGovdesi: M.dosyaAdiGovdesi,
    okulAdi: args.okulAdi,
    logoUrl: args.logoUrl,
    kampusEtiketi: args.kampusEtiketi,
    filtreOzeti: args.kampusEtiketi ? `${M.filtre.kampus}: ${args.kampusEtiketi}` : null,
    kolonlar: personelKolonlari(args),
    satirlariGetir: async () => ({ satirlar: args.rows }),
    ozetOlustur: (satirlar) => [
      { etiket: M.ozet.toplam, deger: String(satirlar.length) },
      {
        etiket: M.ozet.bugunIzinli,
        deger: args.bugunIzinliSayisi === null ? UI_METIN.disaAktar.bosDeger : String(args.bugunIzinliSayisi),
      },
    ],
  };
}
