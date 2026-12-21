// apps/web/src/features/fees/disa-aktarim.ts — G109 T6: /fees (Aidatlar) "Dışa aktar" menüsünün tanımı.
//
// Tek tanım → üç çıktı (Excel / CSV / PDF raporu): components/ui/disa-aktar-menusu.tsx üç çıktıyı
// bu tanımdan türetir. Bu dosya saf TS'tir (React ve components/ui YOK): sütunlar, süzgeç özeti,
// PDF özeti ve satır kaynağı burada kurulur; ekran (routes/fees/index.tsx) yalnız bağlamı geçirir
// (okul, süzgeç, kampüs, ad çözücüler). Satırlar TEMBEL okunur: menüde bir öğe seçilince
// `satirlariGetir`, ekrandaki süzgeçle AYNI sorguyu imleç zinciriyle sonuna (tavana) kadar sayfalar;
// ekranda yüklü sayfalar ya da `rows` tanıma GİRMEZ (ekran yalnız ilk sayfaları tutar).
// Sütunlarda veli iletişim bilgisi YOKTUR: aidat listesi öğrenci, tutar ve durum bilgisidir.
import { FEE_STATUS_LABEL } from '@shared/fees';
import type { ExcelKolon } from '../../lib/excel';
import {
  parayiBicimle,
  tumSayfalariOku,
  type DisaAktarimOzetSatiri,
  type DisaAktarimTanimi,
} from '../../lib/disa-aktarim';
import { fetchInvoicesPage, invoiceKalan, type InvoiceCursor, type InvoiceFilters, type InvoiceRow } from './api';
import { FEES_METIN } from './messages';

export interface AidatTanimArgs {
  orgId: string;
  okulAdi: string;
  logoUrl: string | null;
  filters: InvoiceFilters;
  locationId: string | undefined;
  kampusEtiketi: string | undefined;
  kampusGorunur: boolean;
  kampusAdi: (locationId: string | undefined) => string;
  sinifAdi: (classId: string | null) => string | null; // null → sütunda `sinifYok`, süzgeç özetinde parça atlanır
  ayEtiketi: (month: string | null) => string | null;
}

export function aidatKolonlari(
  args: Pick<AidatTanimArgs, 'kampusGorunur' | 'kampusAdi' | 'sinifAdi'>,
): ExcelKolon<InvoiceRow>[] {
  const { kolonlar, sinifYok, planYok } = FEES_METIN.disaAktar;
  const sutunlar: ExcelKolon<InvoiceRow>[] = [
    { baslik: kolonlar.ogrenci, tip: 'metin', deger: (s) => `${s.childFirstName} ${s.childLastName}` },
    { baslik: kolonlar.sinif, tip: 'metin', deger: (s) => args.sinifAdi(s.classId) ?? sinifYok },
    { baslik: kolonlar.plan, tip: 'metin', deger: (s) => s.feePlanName ?? planYok },
    { baslik: kolonlar.vadeTarihi, tip: 'tarih', deger: (s) => new Date(s.dueDate) },
    { baslik: kolonlar.tutar, tip: 'para', deger: (s) => s.amount },
    { baslik: kolonlar.odenen, tip: 'para', deger: (s) => s.paidTotal },
    { baslik: kolonlar.kalan, tip: 'para', deger: (s) => invoiceKalan(s) },
    { baslik: kolonlar.durum, tip: 'metin', deger: (s) => FEE_STATUS_LABEL[s.status] },
    { baslik: kolonlar.not, tip: 'metin', deger: (s) => s.note ?? '' },
  ];
  if (args.kampusGorunur) {
    sutunlar.push({ baslik: kolonlar.kampus, tip: 'metin', deger: (s) => args.kampusAdi(s.locationId) });
  }
  return sutunlar;
}

// Seçili süzgeçler " · " ile birleşir; yalnız adı çözülebilen parça yazılır (ham id ASLA basılmaz).
// Hiç parça yoksa null → menü "Filtre uygulanmadı" yazar.
export function aidatFiltreOzeti(
  args: Pick<AidatTanimArgs, 'filters' | 'sinifAdi' | 'ayEtiketi' | 'kampusEtiketi'>,
): string | null {
  const { filtre } = FEES_METIN.disaAktar;
  const parcalar: string[] = [];
  if (args.filters.status) {
    parcalar.push(`${filtre.durum}: ${FEE_STATUS_LABEL[args.filters.status]}`);
  }
  const sinif = args.filters.classId ? args.sinifAdi(args.filters.classId) : null;
  if (sinif) parcalar.push(`${filtre.sinif}: ${sinif}`);
  const ay = args.filters.month ? args.ayEtiketi(args.filters.month) : null;
  if (ay) parcalar.push(`${filtre.ay}: ${ay}`);
  if (args.kampusEtiketi) parcalar.push(`${filtre.kampus}: ${args.kampusEtiketi}`);
  return parcalar.length > 0 ? parcalar.join(' · ') : null;
}

// PDF raporunun özet bloğu: iptal olmayan satırların tutar, ödenen ve kalan toplamı (K-G109-8: iptal
// fatura alacak sayılmaz; satır düzeyindeki Kalan sütunu ekranla aynı kalır). Etiketler bunu
// '(iptal hariç)' notuyla söyler (K-G109-16; `FEES_METIN.disaAktar.ozet`).
// Toplam önce iki haneye yuvarlanır (kayan nokta tozu), sonra para biçimine çevrilir.
export function aidatOzeti(satirlar: InvoiceRow[]): DisaAktarimOzetSatiri[] {
  let toplam = 0;
  let odenen = 0;
  let kalan = 0;
  for (const satir of satirlar) {
    if (satir.status === 'cancelled') continue;
    toplam += satir.amount;
    odenen += satir.paidTotal;
    kalan += invoiceKalan(satir);
  }
  const yuvarla = (n: number) => Math.round(n * 100) / 100;
  const { ozet } = FEES_METIN.disaAktar;
  return [
    { etiket: ozet.toplam, deger: parayiBicimle(yuvarla(toplam)) },
    { etiket: ozet.odenen, deger: parayiBicimle(yuvarla(odenen)) },
    { etiket: ozet.kalan, deger: parayiBicimle(yuvarla(kalan)) },
  ];
}

export function aidatTanimiOlustur(args: AidatTanimArgs): DisaAktarimTanimi<InvoiceRow> {
  return {
    dosyaAdiGovdesi: FEES_METIN.disaAktar.dosyaAdiGovdesi,
    belgeAdi: FEES_METIN.disaAktar.belgeAdi,
    okulAdi: args.okulAdi,
    logoUrl: args.logoUrl,
    kampusEtiketi: args.kampusEtiketi,
    filtreOzeti: aidatFiltreOzeti(args),
    kolonlar: aidatKolonlari(args),
    satirlariGetir: () =>
      tumSayfalariOku((imlec: InvoiceCursor | null) =>
        fetchInvoicesPage(args.orgId, args.filters, imlec, args.locationId),
      ),
    ozetOlustur: aidatOzeti,
  };
}
