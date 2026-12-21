import { describe, expect, it } from 'vitest';
// EF ikizleri — apps/web dışından relative import; document-pdf'teki
// metin.ts/sozlesme-metin.ts SAF TS'tir (rol-mantik.ts / rol-mantik.
// test.ts kalıbı AYNEN). Bu dosya G89-C'nin parite bekçisidir: EF'teki bir
// etiket web kaynağından SAPARSA (Opus mutasyon c) burası KIRMIZI olur.
import {
  BOS_ALAN as EF_BOS_ALAN,
  CINSIYET_LABEL as EF_CINSIYET_LABEL,
  EF_METIN,
  EK1_SURUM as EF_EK1_SURUM,
  FEE_STATUS_LABEL as EF_FEE_STATUS_LABEL,
  HEALTH_ALLERGY_LABEL as EF_HEALTH_ALLERGY_LABEL,
  HEALTH_ILLNESS_LABEL as EF_HEALTH_ILLNESS_LABEL,
  INVOICE_ITEM_TUR_LABEL as EF_INVOICE_ITEM_TUR_LABEL,
  MAKBUZ_DIPNOT,
  MAKBUZ_SURUM,
  PAYMENT_METHOD_LABEL as EF_PAYMENT_METHOD_LABEL,
  SOZLESME_SURUM as EF_SOZLESME_SURUM,
  SURUMLER as EF_SURUMLER,
  YAKINLIK_LABEL as EF_YAKINLIK_LABEL,
  dipnotEgitimYili,
  dipnotSurum,
  dipnotUretim,
  formatTarihTr,
  formatTutarSade as efFormatTutarSade,
  logBaslik,
  logHedef,
  ozelHususlarSurum,
} from '../../../../supabase/functions/document-pdf/metin';
import {
  SOZLESME_MADDELER as EF_SOZLESME_MADDELER,
  sozlesmeMaddeleri as efSozlesmeMaddeleri,
} from '../../../../supabase/functions/document-pdf/sozlesme-metin';
// Web kaynağı — TEK doğru kaynak, EF ikizleri buna karşı ölçülür.
import { CHILDREN_METIN } from '../../src/features/children/messages';
import {
  BOS_ALAN,
  EK1_SURUM,
  REGISTRATION_FORMS_METIN,
  SOZLESME_MADDELER,
  SOZLESME_SURUM,
  formatTutarSade,
} from '../../src/features/registration-forms/messages';
import { sozlesmeMaddeleri } from '../../src/features/registration-forms/sozlesme-metin';
import { FEE_STATUS_LABEL, INVOICE_ITEM_TUR_LABEL, PAYMENT_METHOD_LABEL } from '@shared/fees';
import { HEALTH_ALLERGIES, HEALTH_ILLNESSES } from '@shared/health';

// Web `kayit-formu-modal.tsx`'teki `SURUMLER`in türetimi (bileşen
// dosyası export ETMEDİĞİ için burada AYNI parçalardan yeniden kurulur —
// modal.logBaslik/logHedef için de AYNI kaynak: `REGISTRATION_FORMS_METIN.modal`).
const WEB_SURUMLER = {
  'acil-durum-formu': EK1_SURUM,
  'ogrenci-bilgi-formu': REGISTRATION_FORMS_METIN.tur['ogrenci-bilgi-formu'],
  'veli-sozlesmesi': SOZLESME_SURUM,
};

describe('document-pdf/metin.ts ↔ registration-forms/messages.ts parite (G89-C)', () => {
  it('EK1_SURUM / SOZLESME_SURUM / BOS_ALAN birebir aynı', () => {
    expect(EF_EK1_SURUM).toBe(EK1_SURUM);
    expect(EF_SOZLESME_SURUM).toBe(SOZLESME_SURUM);
    expect(EF_BOS_ALAN).toBe(BOS_ALAN);
  });

  it('EF_METIN.tur ↔ REGISTRATION_FORMS_METIN.tur birebir aynı', () => {
    expect(EF_METIN.tur).toEqual(REGISTRATION_FORMS_METIN.tur);
  });

  it('EF_METIN.turKisa ↔ REGISTRATION_FORMS_METIN.turKisa birebir aynı', () => {
    expect(EF_METIN.turKisa).toEqual(REGISTRATION_FORMS_METIN.turKisa);
  });

  it('EF_METIN.ek1 ↔ REGISTRATION_FORMS_METIN.ek1 birebir aynı', () => {
    expect(EF_METIN.ek1).toEqual(REGISTRATION_FORMS_METIN.ek1);
    // Kör-tarama sigortası — düz bir '{}' ikizi bu testi yanlışlıkla
    // geçemesin diye anahtar sayısı ayrıca kilitlenir.
    expect(Object.keys(EF_METIN.ek1).length).toBeGreaterThan(5);
  });

  it('EF_METIN.obf ↔ REGISTRATION_FORMS_METIN.obf birebir aynı', () => {
    expect(EF_METIN.obf).toEqual(REGISTRATION_FORMS_METIN.obf);
    expect(Object.keys(EF_METIN.obf).length).toBeGreaterThan(5);
  });

  it('EF_METIN.sozlesme ↔ REGISTRATION_FORMS_METIN.sozlesme (ozelHususlarSurum HARİÇ) birebir aynı', () => {
    const { ozelHususlarSurum, ...sozlesmeStr } = REGISTRATION_FORMS_METIN.sozlesme;
    void ozelHususlarSurum; // yalnız destructure-ile-dışla amaçlı — eslint no-unused-vars sigortası
    expect(EF_METIN.sozlesme).toEqual(sozlesmeStr);
    expect(Object.keys(EF_METIN.sozlesme).length).toBeGreaterThan(5);
    // ozelHususlarSurum EF_METIN.sozlesme İÇİNDE YOK (bağımsız fonksiyon oldu).
    expect('ozelHususlarSurum' in EF_METIN.sozlesme).toBe(false);
  });

  it('SURUMLER ↔ web parçalarından yeniden kurulan nesne birebir aynı', () => {
    expect(EF_SURUMLER).toEqual(WEB_SURUMLER);
  });

  it('SOZLESME_MADDELER ↔ web SOZLESME_MADDELER birebir aynı (19 madde)', () => {
    expect(EF_SOZLESME_MADDELER.length).toBe(19);
    expect(SOZLESME_MADDELER.length).toBe(19);
    expect(EF_SOZLESME_MADDELER).toEqual(SOZLESME_MADDELER);
  });

  it('FEE_STATUS_LABEL / PAYMENT_METHOD_LABEL / INVOICE_ITEM_TUR_LABEL ↔ @shared/fees birebir aynı', () => {
    expect(EF_FEE_STATUS_LABEL).toEqual(FEE_STATUS_LABEL);
    expect(EF_PAYMENT_METHOD_LABEL).toEqual(PAYMENT_METHOD_LABEL);
    expect(EF_INVOICE_ITEM_TUR_LABEL).toEqual(INVOICE_ITEM_TUR_LABEL);
  });

  // DÜZELTME TURU 1 — Opus yüksek bulgusu: cinsiyet/yakınlık/sağlık
  // slug'ları EF'te haritasızdı, belgeler.ts HAM DB değerini basıyordu.
  // Bu üç test o eksikliği kilitler (metin.ts'teki bir etiket değişirse
  // ya da web kaynağından SAPARSA burası KIRMIZI olur).
  it('CINSIYET_LABEL ↔ CHILDREN_METIN.form.cinsiyetSecenekleri birebir aynı', () => {
    expect(EF_CINSIYET_LABEL).toEqual(CHILDREN_METIN.form.cinsiyetSecenekleri);
    expect(Object.keys(EF_CINSIYET_LABEL).length).toBe(3);
  });

  it('YAKINLIK_LABEL ↔ CHILDREN_METIN.yakinlik birebir aynı', () => {
    expect(EF_YAKINLIK_LABEL).toEqual(CHILDREN_METIN.yakinlik);
    expect(Object.keys(EF_YAKINLIK_LABEL).length).toBe(7);
  });

  it('HEALTH_ALLERGY_LABEL / HEALTH_ILLNESS_LABEL ↔ @shared/health slug→etiket birebir aynı', () => {
    const webAllergyLabel = Object.fromEntries(HEALTH_ALLERGIES.map((a) => [a.slug, a.etiket]));
    const webIllnessLabel = Object.fromEntries(HEALTH_ILLNESSES.map((h) => [h.slug, h.etiket]));
    expect(EF_HEALTH_ALLERGY_LABEL).toEqual(webAllergyLabel);
    expect(EF_HEALTH_ILLNESS_LABEL).toEqual(webIllnessLabel);
    expect(Object.keys(EF_HEALTH_ALLERGY_LABEL).length).toBe(8);
    expect(Object.keys(EF_HEALTH_ILLNESS_LABEL).length).toBe(6);
  });

  it('logBaslik / logHedef ↔ web modal.logBaslik/logHedef AYNI çıktı', () => {
    const M = REGISTRATION_FORMS_METIN.modal;
    expect(logBaslik('X')).toBe(M.logBaslik('X'));
    expect(logHedef('S')).toBe(M.logHedef('S'));
  });

  it('dipnotUretim / dipnotEgitimYili / dipnotSurum ↔ web dipnot.* AYNI çıktı', () => {
    const D = REGISTRATION_FORMS_METIN.dipnot;
    expect(dipnotUretim('15.09.2026')).toBe(D.uretim('15.09.2026'));
    expect(dipnotEgitimYili('2026-2027')).toBe(D.egitimYili('2026-2027'));
    expect(dipnotSurum('v1')).toBe(D.surum('v1'));
  });

  it("ozelHususlarSurum('v1') ↔ web sozlesme.ozelHususlarSurum('v1') AYNI çıktı", () => {
    expect(ozelHususlarSurum('v1')).toBe(REGISTRATION_FORMS_METIN.sozlesme.ozelHususlarSurum('v1'));
  });

  it('formatTutarSade(1234.5) ↔ web formatTutarSade(1234.5) AYNI çıktı', () => {
    expect(efFormatTutarSade(1234.5)).toBe(formatTutarSade(1234.5));
    expect(efFormatTutarSade(1234.5)).toBe('1.234,50');
  });

  it('sozlesmeMaddeleri(AYNI girdi) ↔ web sozlesmeMaddeleri(AYNI girdi) AYNI çıktı', () => {
    const girdi = { il: 'İstanbul', egitimYili: '2026-2027', aylik: '5000', ekMaddeler: ['A', 'B'] };
    expect(efSozlesmeMaddeleri(girdi)).toEqual(sozlesmeMaddeleri(girdi));
    expect(efSozlesmeMaddeleri(girdi).length).toBe(21);
  });

  // sozlesme-metin.ts (EF) `BOS_ALAN`/`formatTutarSade`i importsuz disiplin
  // gereği YEREL yineler (metin.ts'ten import ETMEZ — dosya başı yorumu).
  // `il`/`aylik` boş girdiyle BOS_ALAN yolunu tetikleyip web çıktısıyla
  // birebir karşılaştırmak, bu yinelenen değerin metin.ts/web'den SAPMADIĞINI
  // kanıtlar (drift sessiz kalamaz).
  it('sozlesmeMaddeleri boş il/aylik girdisinde BOS_ALAN kullanır (EF yerel kopyası web ile AYNI)', () => {
    const girdi = { il: null, egitimYili: '2026-2027', aylik: null, ekMaddeler: [] };
    const efSonuc = efSozlesmeMaddeleri(girdi);
    const webSonuc = sozlesmeMaddeleri(girdi);
    expect(efSonuc).toEqual(webSonuc);
    expect(efSonuc[0]).toContain(EF_BOS_ALAN);
    expect(efSonuc[0]).toContain(BOS_ALAN);
  });
});

describe('document-pdf/metin.ts — makbuz metinleri (web karşılığı YOK, iç tutarlılık)', () => {
  it('EF_METIN.makbuz 17 anahtar taşıyor, boş DEĞİL', () => {
    const anahtarlar = Object.keys(EF_METIN.makbuz);
    expect(anahtarlar.length).toBe(17);
    for (const k of anahtarlar) {
      expect((EF_METIN.makbuz as Record<string, string>)[k].trim().length).toBeGreaterThan(0);
    }
  });

  it('EF_METIN.makbuz.dipnot === MAKBUZ_DIPNOT sabitiyle AYNI (tekrar tanım DEĞİL)', () => {
    expect(EF_METIN.makbuz.dipnot).toBe(MAKBUZ_DIPNOT);
  });

  it('MAKBUZ_SURUM boş olmayan bir sürüm etiketi', () => {
    expect(MAKBUZ_SURUM.trim().length).toBeGreaterThan(0);
  });

  it('formatTarihTr İstanbul saat diliminde dd.MM.yyyy döner', () => {
    expect(formatTarihTr('2026-09-15')).toBe('15.09.2026');
    expect(formatTarihTr('2026-01-01')).toBe('01.01.2026');
  });
});
