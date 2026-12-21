// supabase/functions/document-pdf/makbuz.ts — G89 Dalga C (Sonnet-B). Tahsilat
// makbuzu PDF çizimi. `get_receipt_data` SQL RPC'sinin (20260924160000_g89_
// uretilen_belgeler.sql) BİREBİR JSON karşılığını (`MakbuzVerisi`) `_shared/
// pdf-yazici.ts`nin `PdfYazici` API'siyle sayfaya döker. `finishWithPageNumbers()`/
// `doc.save()` ÇAĞIRMAZ — bunlar çağıranın (document-pdf/index.ts, Sonnet-A)
// işidir. Yalnız `_shared/pdf-yazici.ts` (tip-only) + `./metin.ts` (değer)
// import eder — `packages/shared`/`apps/web` import ETMEZ.
import type { PdfYazici } from '../_shared/pdf-yazici.ts';
import type { PDFImage } from 'npm:pdf-lib@^1.17.1';
import { EF_METIN, INVOICE_ITEM_TUR_LABEL, MAKBUZ_DIPNOT, PAYMENT_METHOD_LABEL, formatTarihTr, formatTutarSade } from './metin.ts';

// `get_receipt_data(p jsonb)`nin dönüş şeklinin BİREBİR TS karşılığı
// (20260924160000_g89_uretilen_belgeler.sql — anahtar adları snake_case,
// SQL'deki `jsonb_build_object` çağrılarıyla AYNI).
export interface MakbuzVerisi {
  okul: { ad: string; adres: string | null; sehir: string | null; telefon: string | null; logo_yolu: string | null };
  cocuk: { id: string; ad_soyad: string; sinif: string | null };
  fatura: {
    id: string;
    plan_adi: string | null;
    vade: string;
    tutar: number;
    kalemler: { tur: 'aidat' | 'indirim' | 'ek_kalem'; ad: string; tutar: number }[];
  };
  odeme: { id: string; tutar: number; tarih: string; yontem: 'cash' | 'transfer' | 'card'; alan_kisi: string; not: string | null };
  kalan: number;
}

export async function cizMakbuz(yazici: PdfYazici, veri: MakbuzVerisi, logo: PDFImage | null): Promise<void> {
  const M = EF_METIN.makbuz;

  if (logo) {
    try {
      yazici.image(logo, { height: 40, gapAfter: 8 });
    } catch (e) {
      // Fail-open (pdf-yazici.ts'in `logoGom` disiplini AYNEN) — logo
      // çizilemezse makbuz logosuz üretilmeye devam eder, ASLA başarısız olmaz.
      console.error('document-pdf/makbuz: logo cizim hatasi (yutuldu, logosuz devam)', e instanceof Error ? e.message : String(e));
    }
  }

  yazici.heading(veri.okul.ad);
  const adresSatiri = [veri.okul.adres, veri.okul.sehir].filter((v): v is string => Boolean(v && v.trim())).join(', ');
  if (adresSatiri) yazici.text(adresSatiri, { size: 9.5, gapAfter: 2 });
  if (veri.okul.telefon) yazici.text(veri.okul.telefon, { size: 9.5, gapAfter: 8 });

  yazici.heading(M.baslik, 12);

  const makbuzNo = `MKB-${veri.odeme.tarih.replaceAll('-', '')}-${veri.odeme.id.slice(0, 8)}`;
  yazici.keyValue(M.makbuzNo, makbuzNo);
  yazici.keyValue(M.tarih, formatTarihTr(veri.odeme.tarih));
  yazici.keyValue(M.ogrenci, veri.cocuk.ad_soyad);
  yazici.keyValue(M.sinif, veri.cocuk.sinif ?? '—', { gapAfter: 8 });

  yazici.heading(M.fatura, 11);
  yazici.table([M.plan, M.vade, M.tutar], [[veri.fatura.plan_adi ?? '—', formatTarihTr(veri.fatura.vade), formatTutarSade(veri.fatura.tutar)]]);
  yazici.spacer(4);
  const kalemSatirlari = veri.fatura.kalemler.map((k) => [
    `${INVOICE_ITEM_TUR_LABEL[k.tur]} — ${k.ad}`,
    `${k.tur === 'indirim' ? '−' : ''}${formatTutarSade(k.tutar)}`,
  ]);
  yazici.table([M.kalemler, M.tutar], kalemSatirlari);
  yazici.spacer(8);

  yazici.heading(M.odeme, 11);
  yazici.keyValue(M.tutar, formatTutarSade(veri.odeme.tutar));
  yazici.keyValue(M.tarih, formatTarihTr(veri.odeme.tarih));
  // Y5-6: tahsil edenin adı isteğe bağlı serbest metindir; boşsa satır
  // çizilmez ve alt boşluk "Yöntem" satırına geçer.
  const alanKisi = veri.odeme.alan_kisi.trim();
  if (alanKisi) {
    yazici.keyValue(M.yontem, PAYMENT_METHOD_LABEL[veri.odeme.yontem]);
    yazici.keyValue(M.alanKisi, veri.odeme.alan_kisi, { gapAfter: 8 });
  } else {
    yazici.keyValue(M.yontem, PAYMENT_METHOD_LABEL[veri.odeme.yontem], { gapAfter: 8 });
  }

  yazici.keyValue(M.kalan, formatTutarSade(veri.kalan), { gapAfter: 8 });

  if (veri.odeme.not && veri.odeme.not.trim()) {
    yazici.keyValue(M.not, veri.odeme.not, { gapAfter: 8 });
  }

  yazici.signatureLine(M.imza);
  yazici.paragraph(MAKBUZ_DIPNOT, 8.5);
}
