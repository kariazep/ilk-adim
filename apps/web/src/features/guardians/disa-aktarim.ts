// apps/web/src/features/guardians/disa-aktarim.ts — G109 T16: veli listesinin "Dışa aktar" tanımı.
// Tek tanım → Excel / CSV / PDF raporu (components/ui/disa-aktar-menusu.tsx üç çıktıyı bu
// tanımdan türetir); rota yalnız `veliTanimiOlustur`u çağırır, menü üretimi yönetir.
//
// Kapsam: ekrandaki süzgeçlere (arama, sınıf, çok çocuklu) uyan TÜM veliler —
// yalnız ekranda yüklü sayfalar değil; `satirlariGetir` imleç zincirini sonuna kadar okur
// (tavan: lib/disa-aktarim.ts `DISA_AKTARIM_SATIR_TAVANI`). "Diğer kişiler" (child_contacts)
// sekmesi bu tanıma dahil DEĞİLDİR; menü yalnız Veliler sekmesinde görünür.
//
// Kişisel veri: telefon, e-posta ve adres BİLİNÇLİ olarak dosyadadır (spec D7). Bu yüzden menü
// her çıktıdan önce `oncesi` dışa aktarma
// kaydını yazar (`log_organization_export`, paket "veliler"); kayıt reddedilirse (iki aşamalı
// doğrulama yok ya da yetki) menü dosya ÜRETMEZ — kayıtsız çıktı çıkmaz.
//
// Boş sayfa atlama: `fetchGuardiansPage` çok çocuklu süzgecini SAYFA İÇİNDE uygular, imleci ise
// süzülmemiş ham satırlardan kurar; bu yüzden
// süzgece uyan satırı olmayan bir sayfa `rows: []` ile birlikte dolu bir `nextCursor` dönebilir.
// Ortak `tumSayfalariOku` boş sayfada zinciri BİTİRİR — sarmalayıcı (`veliSayfasiGetir`) olmadan
// dışa aktarım sonraki sayfalardaki eşleşmeleri sessizce atlardı.
import type { ExcelKolon } from '../../lib/excel';
import { tumSayfalariOku, type DisaAktarimTanimi } from '../../lib/disa-aktarim';
import {
  fetchGuardiansPage,
  type GuardianCursor,
  type GuardianFilters,
  type GuardianPage,
  type GuardianRow,
} from './api';
import { GUARDIANS_METIN } from './messages';
import { logOrganizationExport } from '../data-export/api';
import { mapDataExportError } from '../data-export/messages';

export interface VeliTanimArgs {
  orgId: string;
  okulAdi: string;
  logoUrl: string | null;
  suzgecler: GuardianFilters;
  sinifAdi: (classId: string | null) => string | null;
}

// Sütun sırası = GUARDIANS_METIN.disaAktar.kolonlar anahtar sırası. Telefon METİN tipindedir
// (baştaki sıfır Excel'de korunur); boş e-posta ve adres boş dize olarak yazılır.
export function veliKolonlari(): ExcelKolon<GuardianRow>[] {
  const K = GUARDIANS_METIN.disaAktar.kolonlar;
  return [
    { baslik: K.adSoyad, deger: (s) => s.fullName, tip: 'metin' },
    { baslik: K.telefon, deger: (s) => s.phone, tip: 'metin' },
    { baslik: K.eposta, deger: (s) => s.email ?? '', tip: 'metin' },
    { baslik: K.adres, deger: (s) => s.address ?? '', tip: 'metin' },
    { baslik: K.cocuklar, deger: (s) => s.cocuklar.map((c) => c.ad).join(', '), tip: 'metin' },
    // ISO zaman damgası → Date; Excel ve CSV İstanbul takvim gününü yazar (lib/excel.ts).
    { baslik: K.kayitTarihi, deger: (s) => new Date(s.createdAt), tip: 'tarih' },
  ];
}

// Seçili süzgeçler " · " ile birleşir: arama, sınıf, çok çocuklu (yalnız seçili
// olanlar). Sınıf adı çözülemezse (null) parça atlanır — ham sınıf kimliği çıktıya basılmaz.
export function veliFiltreOzeti(args: Pick<VeliTanimArgs, 'suzgecler' | 'sinifAdi'>): string | null {
  const F = GUARDIANS_METIN.disaAktar.filtre;
  const { search, classId, cokCocuk } = args.suzgecler;
  const parcalar: string[] = [];
  const arama = search.trim();
  if (arama) parcalar.push(`${F.arama}: '${arama}'`);
  if (classId) {
    const sinif = args.sinifAdi(classId);
    if (sinif) parcalar.push(`${F.sinif}: ${sinif}`);
  }
  if (cokCocuk) parcalar.push(`${F.cokCocuk}: ${F.evet}`);
  return parcalar.length > 0 ? parcalar.join(' · ') : null;
}

// Menü `oncesi`nin fırlattığı hatayı kullanıcıya gösterir: kodlar (yetki, bilinmeyen) veri dışa
// aktarma ekranlarıyla aynı ortak eşlemeden gelir.
export function veliHataMetni(hata: unknown): string {
  return mapDataExportError(hata);
}

function ayniImlec(a: GuardianCursor, b: GuardianCursor | null): boolean {
  return b !== null && a.createdAt === b.createdAt && a.id === b.id;
}

// Dosya-içi sarmalayıcı (dosya başı yorumundaki "Boş sayfa atlama"): süzülüp boşalan sayfada
// sayfalayıcının verdiği yeni imleçten, aynı süzgeçle devam eder. Satır geldiğinde ya da kaynak
// bittiğinde (imleç null) o sayfa döner; imleç ilerlemiyorsa (aynı imleç yeniden dönerse) döngü
// kırılır ve son sayfa olduğu gibi verilir — ortak okuyucu onu boş sayfa olarak bitirir.
async function veliSayfasiGetir(
  orgId: string,
  suzgecler: GuardianFilters,
  imlec: GuardianCursor | null,
): Promise<GuardianPage> {
  let kullanilan = imlec;
  let sayfa = await fetchGuardiansPage(orgId, suzgecler, kullanilan);
  while (sayfa.rows.length === 0 && sayfa.nextCursor !== null && !ayniImlec(sayfa.nextCursor, kullanilan)) {
    kullanilan = sayfa.nextCursor;
    sayfa = await fetchGuardiansPage(orgId, suzgecler, kullanilan);
  }
  return sayfa;
}

export function veliTanimiOlustur(args: VeliTanimArgs): DisaAktarimTanimi<GuardianRow> {
  const M = GUARDIANS_METIN.disaAktar;
  return {
    belgeAdi: M.belgeAdi,
    dosyaAdiGovdesi: M.dosyaAdiGovdesi,
    okulAdi: args.okulAdi,
    logoUrl: args.logoUrl,
    // Veli listesi kampüse göre süzülmez (veli okul geneli kayıttır) — çıktıda kampüs etiketi yok.
    kampusEtiketi: undefined,
    filtreOzeti: veliFiltreOzeti(args),
    kolonlar: veliKolonlari(),
    satirlariGetir: () =>
      tumSayfalariOku((imlec: GuardianCursor | null) => veliSayfasiGetir(args.orgId, args.suzgecler, imlec)),
    // Her çıktıdan ÖNCE denetim kaydı; fırlatırsa menü dosya üretmez (fail-closed).
    oncesi: () =>
      logOrganizationExport({
        organizationId: args.orgId,
        paketler: ['veliler'],
        hassas: { tckn: false, saglik: false },
      }),
    hataMetni: veliHataMetni,
    ozetOlustur: (satirlar) => [{ etiket: M.ozet.toplam, deger: String(satirlar.length) }],
  };
}
