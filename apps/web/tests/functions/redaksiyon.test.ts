// apps/web/tests/functions/redaksiyon.test.ts
// Sunucu modülü `supabase/functions/_shared/redaksiyon.ts` — `redakteEt` davranış testi:
// kişisel veri desenleri (kimlik no, telefon, IBAN, e-posta) maskelenir, temiz metin değişmez,
// kelime sınırı ölçütü korunur, işlev tekrar uygulandığında sonuç aynı kalır. Modül saf TS'tir
// (içe aktarma satırı yok), bu yüzden vitest'ten doğrudan ithal edilir; yerel hata günlüğü
// (`_shared/hata-gunlugu.ts`) hata iletisini bu işlevden geçirir.
import { describe, it, expect } from 'vitest';
import { redakteEt } from '../../../../supabase/functions/_shared/redaksiyon.ts';

// ════════════════════════════════════════════════════════════════════
// redakteEt — pozitifler
// ════════════════════════════════════════════════════════════════════
describe('redakteEt — pozitifler (kişisel veri desenleri maskelenir)', () => {
  it('TCKN (11 hane) [TCKN] olur', () => {
    expect(redakteEt('TC kimlik no: 12345678901')).toBe('TC kimlik no: [TCKN]');
  });

  it('telefon "0555 111 11 11" [TELEFON] olur', () => {
    expect(redakteEt('Ara: 0555 111 11 11')).toBe('Ara: [TELEFON]');
  });

  it('telefon "+90 555 111 11 11" [TELEFON] olur (ülke kodu öneki DE maskelenir)', () => {
    expect(redakteEt('Ara: +90 555 111 11 11')).toBe('Ara: [TELEFON]');
  });

  it('telefon "05551111111" (ayraçsız) MASKELENİR — sıra gereği [TCKN] etiketiyle (bkz. modül üstü not)', () => {
    // Ayraçsız tam 11 hane, TCKN deseninden ÖNCE telefon deseni çalışsaydı bile
    // aynı 11 haneli diziye denk gelirdi; sıra ZORUNLU olarak TCKN önce
    // çalıştığından etiket [TCKN] çıkar — kritik olan HİÇBİR ham hanenin
    // metinde KALMAMASIDIR, etiketin kategorisi değil (fail-closed).
    const sonuc = redakteEt('Ara: 05551111111');
    expect(sonuc).not.toContain('05551111111');
    expect(sonuc).toBe('Ara: [TCKN]');
  });

  it('IBAN (boşluklu) [IBAN] olur', () => {
    expect(redakteEt('IBAN: TR33 0006 1005 1978 6457 8413 26')).toBe('IBAN: [IBAN]');
  });

  it('e-posta [EPOSTA] olur', () => {
    expect(redakteEt('Yaz: ali@ornek.com')).toBe('Yaz: [EPOSTA]');
  });

  it('birden fazla desen AYNI metinde hepsi maskelenir', () => {
    // E-posta EN SONA konur — bilinen kenar durumu (modüldeki EPOSTA_REGEX
    // yorumu): hemen ardından boşluksuz gelen bir noktalama işareti de
    // maskeye dahil olur, bu yüzden test cümlesi bu tuzağa DÜŞMEYECEK
    // şekilde kurulur.
    const girdi = 'IBAN TR33 0006 1005 1978 6457 8413 26, tel 0555 111 11 11, eposta ali@ornek.com';
    const sonuc = redakteEt(girdi);
    expect(sonuc).toBe('IBAN [IBAN], tel [TELEFON], eposta [EPOSTA]');
  });
});

// ════════════════════════════════════════════════════════════════════
// redakteEt — negatif (aşırı-maskelemenin bekçisi — ATLANAMAZ)
// ════════════════════════════════════════════════════════════════════
describe('redakteEt — negatif (temiz metin DEĞİŞMEZ)', () => {
  it('kişisel veri içermeyen normal Türkçe cümle birebir aynı döner', () => {
    const temiz = 'Bugün hava çok güzel, çocuklar bahçede oyun oynadı ve çok eğlendiler.';
    expect(redakteEt(temiz)).toBe(temiz);
  });

  it('rakamsız ad/soyad geçen serbest anlatı DEĞİŞMEZ (bu modülün BİLİNÇLİ sınırı)', () => {
    // Ad/soyad ve serbest anlatı DESENLE YAKALANAMAZ — modül başlık yorumu +
    // kvkkUyari şerit metni bu sınırı AÇIKÇA söyler (Görev 6 §3.3).
    const cumle = 'Ayşe Yılmaz bugün çok mutluydu, arkadaşlarıyla iyi oynadı.';
    expect(redakteEt(cumle)).toBe(cumle);
  });
});

// ════════════════════════════════════════════════════════════════════
// redakteEt — sınır (10/12 hane TCKN sayılmaz, yıl bozulmaz)
// ════════════════════════════════════════════════════════════════════
describe('redakteEt — sınır (kelime sınırı ölçütü)', () => {
  it('10 haneli sayı [TCKN] SAYILMAZ', () => {
    expect(redakteEt('Sipariş no: 1234567890 kaydedildi')).not.toContain('[TCKN]');
  });

  it('12 haneli sayı [TCKN] SAYILMAZ — hiçbir desenle eşleşmez, DEĞİŞMEDEN kalır', () => {
    const girdi = 'Kayıt no: 123456789012 kaydedildi';
    expect(redakteEt(girdi)).toBe(girdi);
  });

  it('yıl (2026) bozulmaz', () => {
    const girdi = '2026 yılı çok güzel geçti.';
    expect(redakteEt(girdi)).toBe(girdi);
  });
});

// ════════════════════════════════════════════════════════════════════
// redakteEt — idempotans
// ════════════════════════════════════════════════════════════════════
describe('redakteEt — idempotans', () => {
  it('redakteEt(redakteEt(x)) === redakteEt(x) (karma metin)', () => {
    const girdi =
      'Veli Ayşe Yılmaz (TC: 12345678901, tel: 0532 111 22 33, ' +
      'IBAN: TR33 0006 1005 1978 6457 8413 26, eposta: ayse@ornek.com) iletişime geçti.';
    const bir = redakteEt(girdi);
    const iki = redakteEt(bir);
    expect(iki).toBe(bir);
  });

  it('çıktı belirteçlerinin hiçbiri ikinci geçişte YENİDEN yazılmaz (öz-test)', () => {
    const zatenMaskeli = '[TCKN] [TELEFON] [IBAN] [EPOSTA]';
    expect(redakteEt(zatenMaskeli)).toBe(zatenMaskeli);
  });
});
