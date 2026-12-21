import { BOS_ALAN, REGISTRATION_FORMS_METIN, SOZLESME_MADDELER, formatTutarSade } from './messages';

// features/registration-forms/sozlesme-metin.ts — G46 Dalga B Görev B1 Adım 5.
// Saf TS — sözleşme çıktısının madde 1'inin altındaki elle alanlar ve
// resmi+ek madde birleştirmesi (spec §5.3, E13). Yazdırma anı verisidir,
// KAYDEDİLMEZ (veri minimizasyonu — plan Küresel Kısıtlar).
//
// G89-A (K5, kullanıcı kararı 2026-09-23) — "Ödeme planı" artık MODELDEN
// dolar (plan satırı + `ucret.duzeltmeler`, bkz. `components/veli-sozlesmesi.tsx`
// `OdemePlani`): eski indirim/yemek/servis ELLE alanları (iki kaynak
// tutarsızlığı yaratıyordu) KALKTI. Yazdırma anında elle girilen TEK alan
// "Ek not" olarak kaldı (`elleBaslik` AYNEN korunur — bu alan hâlâ
// kaydedilmez).

export interface SozlesmeElleAlanlar {
  ekNot: string;
}

export const BOS_ELLE_ALANLAR: SozlesmeElleAlanlar = {
  ekNot: '',
};

// G89-A — bu fonksiyonun ÖNCEKİ tüketicisi (kayit-formu-modal.tsx'in
// `elleGecerli` kapısı) KALKTI, ama `tests/features/registration-forms-
// secim.test.ts` (KAPSAM DIŞI, bu görev kartında DOKUNULMAZ) HÂLÂ tüketiyor
// — bu yüzden fonksiyon SİLİNMEDİ (grep kanıtı raporda). Yeni kod bunu
// ÇAĞIRMAZ; yalnız geriye uyum için burada kalır.
const TUTAR_DESENI = /^\d{1,7}([.,]\d{1,2})?$/;

export function tutarGecerliMi(deger: string): boolean {
  return deger.trim() === '' || TUTAR_DESENI.test(deger.trim());
}

export function ekMaddeler(icerik: string | null | undefined): string[] {
  return (icerik ?? '').split(/\r?\n/).map((s) => s.trim()).filter((s) => s.length > 0);
}

export function maddeSayisi(ekMaddeSayisi: number): number {
  return SOZLESME_MADDELER.length + ekMaddeSayisi;
}

export function sozlesmeMaddeleri(girdi: {
  il: string | null;
  egitimYili: string;
  aylik: string | null;
  ekMaddeler: string[];
}): string[] {
  const il = girdi.il?.trim() ? girdi.il.trim() : BOS_ALAN;
  const yil = girdi.egitimYili.replace('-', '/');
  const aylik = girdi.aylik ? formatTutarSade(girdi.aylik) : BOS_ALAN;
  const resmi = SOZLESME_MADDELER.map((m) =>
    m.replaceAll('{il}', il).replaceAll('{egitimYili}', yil).replaceAll('{aylikKatkiPayi}', aylik),
  );
  const ek = girdi.ekMaddeler.map((m, i) => `${SOZLESME_MADDELER.length + i + 1}-${m}`);
  return [...resmi, ...ek];
}

// G89-A — yalnız "Ek not" satırı kalır (indirim/yemek/servis KALKTI, dosya
// başı yorumu). Boşsa satır hiç basılmaz — ÖNCEKİ davranışla AYNI kural.
export function elleAlanSatirlari(alanlar: SozlesmeElleAlanlar): { etiket: string; deger: string }[] {
  const E = REGISTRATION_FORMS_METIN.sozlesme.elle;
  const deger = alanlar.ekNot.trim();
  return deger === '' ? [] : [{ etiket: E.ekNot, deger }];
}
