// apps/web/src/features/children/disa-aktarim.ts — G109 T8: öğrenci listesinin "Dışa aktar"
// tanımı. Tek tanım → Excel / CSV / PDF raporu (components/ui/disa-aktar-menusu.tsx üç çıktıyı
// bu tanımdan türetir); rota yalnız `ogrenciTanimiOlustur`u çağırır, menü üretimi yönetir.
//
// Kapsam: ekrandaki süzgeçlere (arama, sınıf, durum) ve seçili kampüse uyan TÜM öğrenciler —
// yalnız ekranda yüklü sayfalar değil; `satirlariGetir` imleç zincirini sonuna kadar okur
// (tavan: lib/disa-aktarim.ts `DISA_AKTARIM_SATIR_TAVANI`).
//
// Kişisel veri sınırı: veli telefonu ve e-postası BU DOSYADAKİ HİÇBİR sütunda yoktur; birincil
// veli için yalnız adı yazılır. İletişim bilgisi bu listeden dışarı çıkmaz (acil durum
// kişileri ayrı "Acil Durum Listesi" eylemiyle yazdırılır).
import type { ExcelKolon } from '../../lib/excel';
import { tumSayfalariOku, type DisaAktarimTanimi } from '../../lib/disa-aktarim';
import { fetchChildrenPage, childAge, type ChildCursor, type ChildListFilters, type ChildRow } from './api';
import { CHILDREN_METIN } from './messages';

export interface OgrenciTanimArgs {
  orgId: string;
  okulAdi: string;
  logoUrl: string | null;
  filters: ChildListFilters;
  locationId: string | undefined;
  kampusEtiketi: string | undefined;
  kampusGorunur: boolean;
  kampusAdi: (locationId: string | undefined) => string;
  sinifAdi: (classId: string | null) => string | null;
}

// Sütun sırası = CHILDREN_METIN.disaAktar.kolonlar anahtar sırası. Kampüs sütunu yalnız
// "Tüm kampüsler" + 2+ kampüste (ekran tablosuyla aynı kural, `kampusGorunur`).
export function ogrenciKolonlari(
  args: Pick<OgrenciTanimArgs, 'kampusGorunur' | 'kampusAdi'>,
): ExcelKolon<ChildRow>[] {
  const M = CHILDREN_METIN.disaAktar;
  const kolonlar: ExcelKolon<ChildRow>[] = [
    { baslik: M.kolonlar.adSoyad, deger: (s) => `${s.firstName} ${s.lastName}`, tip: 'metin' },
    // 'YYYY-MM-DD' → UTC gece yarısı: Excel ve CSV bunu aynı takvim günü olarak yazar.
    { baslik: M.kolonlar.dogumTarihi, deger: (s) => new Date(s.birthDate), tip: 'tarih' },
    { baslik: M.kolonlar.yas, deger: (s) => childAge(s.birthDate), tip: 'sayi' },
    { baslik: M.kolonlar.sinif, deger: (s) => s.className ?? CHILDREN_METIN.liste.sinifYok, tip: 'metin' },
    {
      baslik: M.kolonlar.birincilVeli,
      deger: (s) => s.primaryGuardian?.fullName ?? CHILDREN_METIN.liste.veliYok,
      tip: 'metin',
    },
    { baslik: M.kolonlar.durum, deger: (s) => CHILDREN_METIN.durum[s.status], tip: 'metin' },
    { baslik: M.kolonlar.fotoRizasi, deger: (s) => (s.photoConsent ? M.evet : M.hayir), tip: 'metin' },
  ];
  if (args.kampusGorunur) {
    kolonlar.push({ baslik: M.kolonlar.kampus, deger: (s) => args.kampusAdi(s.locationId), tip: 'metin' });
  }
  return kolonlar;
}

// Seçili süzgeçler " · " ile birleşir: arama, sınıf, durum, kampüs (yalnız seçili olanlar).
// Sınıf adı çözülemezse (null) parça atlanır — ham sınıf kimliği çıktıya basılmaz.
export function ogrenciFiltreOzeti(
  args: Pick<OgrenciTanimArgs, 'filters' | 'sinifAdi' | 'kampusEtiketi'>,
): string | null {
  const F = CHILDREN_METIN.disaAktar.filtre;
  const parcalar: string[] = [];
  const arama = args.filters.search.trim();
  if (arama) parcalar.push(`${F.arama}: '${arama}'`);
  if (args.filters.classId) {
    const sinif = args.sinifAdi(args.filters.classId);
    if (sinif) parcalar.push(`${F.sinif}: ${sinif}`);
  }
  if (args.filters.status) parcalar.push(`${F.durum}: ${CHILDREN_METIN.durum[args.filters.status]}`);
  if (args.kampusEtiketi) parcalar.push(`${F.kampus}: ${args.kampusEtiketi}`);
  return parcalar.length > 0 ? parcalar.join(' · ') : null;
}

export function ogrenciTanimiOlustur(args: OgrenciTanimArgs): DisaAktarimTanimi<ChildRow> {
  return {
    belgeAdi: CHILDREN_METIN.disaAktar.belgeAdi,
    dosyaAdiGovdesi: CHILDREN_METIN.disaAktar.dosyaAdiGovdesi,
    okulAdi: args.okulAdi,
    logoUrl: args.logoUrl,
    kampusEtiketi: args.kampusEtiketi,
    filtreOzeti: ogrenciFiltreOzeti(args),
    kolonlar: ogrenciKolonlari(args),
    satirlariGetir: () =>
      tumSayfalariOku((imlec: ChildCursor | null) =>
        fetchChildrenPage(args.orgId, args.filters, imlec, args.locationId),
      ),
    ozetOlustur: (satirlar) => [{ etiket: CHILDREN_METIN.disaAktar.ozet.toplam, deger: String(satirlar.length) }],
  };
}
