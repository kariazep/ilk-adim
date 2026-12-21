// apps/web/src/features/classes/disa-aktarim.ts — G109 T10: sınıf detayındaki öğrenci listesinin
// "Dışa aktar" tanımı (Sınıf Listesi). Tek tanım → Excel / CSV / PDF raporu
// (components/ui/disa-aktar-menusu.tsx üç çıktıyı bu tanımdan türetir); rota yalnız
// `sinifTanimiOlustur`u çağırır, menü üretimi yönetir.
//
// Kapsam: ekran sınıfın yalnız İLK öğrenci sayfasını gösterir; rapor sınıfın TÜM öğrencilerini
// içerir — `satirlariGetir` imleç zincirini sonuna kadar okur (tavan: lib/disa-aktarim.ts
// `DISA_AKTARIM_SATIR_TAVANI`).
//
// Kişisel veri sınırı: veli telefonu ve e-postası BU DOSYADAKİ HİÇBİR sütunda yoktur; birincil
// veli için yalnız adı yazılır. İletişim bilgisi bu listeden dışarı çıkmaz.
import type { ExcelKolon } from '../../lib/excel';
import { dosyaAdiSlug, tumSayfalariOku, type DisaAktarimTanimi } from '../../lib/disa-aktarim';
import { childAge, fetchChildrenPage, type ChildCursor, type ChildRow } from '../children/api';
import { CHILDREN_METIN } from '../children/messages';
import type { ClassSummary } from './api';
import { CLASSES_METIN } from './messages';

export interface SinifTanimArgs {
  orgId: string;
  okulAdi: string;
  logoUrl: string | null;
  kampusEtiketi: string | undefined;
  sinif: ClassSummary;
}

// Sütun sırası = CLASSES_METIN.disaAktar.kolonlar anahtar sırası.
export function sinifKolonlari(): ExcelKolon<ChildRow>[] {
  const M = CLASSES_METIN.disaAktar;
  return [
    { baslik: M.kolonlar.adSoyad, deger: (s) => `${s.firstName} ${s.lastName}`, tip: 'metin' },
    // 'YYYY-MM-DD' → UTC gece yarısı: Excel ve CSV bunu aynı takvim günü olarak yazar.
    { baslik: M.kolonlar.dogumTarihi, deger: (s) => new Date(s.birthDate), tip: 'tarih' },
    { baslik: M.kolonlar.yas, deger: (s) => childAge(s.birthDate), tip: 'sayi' },
    { baslik: M.kolonlar.durum, deger: (s) => CHILDREN_METIN.durum[s.status], tip: 'metin' },
    {
      baslik: M.kolonlar.birincilVeli,
      deger: (s) => s.primaryGuardian?.fullName ?? CHILDREN_METIN.liste.veliYok,
      tip: 'metin',
    },
  ];
}

// Rapor, sınıfın tanımlayıcı bilgisini süzgeç satırı olarak taşır: eğitim yılı ve grup (sınıf
// formunun sözcükleri: "Grup: Sabah Grubu") " · " ile birleşir; değeri olmayan parça atlanır, hiç
// parça yoksa null ("Filtre uygulanmadı").
export function sinifFiltreOzeti(sinif: ClassSummary): string | null {
  const M = CLASSES_METIN.disaAktar;
  const parcalar: string[] = [];
  if (sinif.academicYear) parcalar.push(`${M.filtre.egitimYili}: ${sinif.academicYear}`);
  if (sinif.shift) {
    const grup = CLASSES_METIN.form.alanlar.shift;
    parcalar.push(`${grup.etiket}: ${grup.secenekler[sinif.shift]}`);
  }
  return parcalar.length > 0 ? parcalar.join(' · ') : null;
}

export function sinifTanimiOlustur(args: SinifTanimArgs): DisaAktarimTanimi<ChildRow> {
  const M = CLASSES_METIN.disaAktar;
  const { sinif } = args;
  return {
    belgeAdi: `${M.belgeAdi} — ${sinif.name}`,
    // Ad yalnız simgelerden oluşup sadeleşince boşalırsa dosya adı tire ile bitmez.
    dosyaAdiGovdesi: [M.dosyaAdiGovdesi, dosyaAdiSlug(sinif.name)].filter(Boolean).join('-'),
    okulAdi: args.okulAdi,
    logoUrl: args.logoUrl,
    kampusEtiketi: args.kampusEtiketi,
    filtreOzeti: sinifFiltreOzeti(sinif),
    kolonlar: sinifKolonlari(),
    satirlariGetir: () =>
      tumSayfalariOku((imlec: ChildCursor | null) =>
        fetchChildrenPage(args.orgId, { search: '', classId: sinif.id, status: null }, imlec),
      ),
    ozetOlustur: (satirlar) => [
      { etiket: M.ozet.mevcut, deger: String(satirlar.length) },
      { etiket: M.ozet.kapasite, deger: sinif.capacity === null ? M.kapasiteYok : String(sinif.capacity) },
    ],
  };
}
