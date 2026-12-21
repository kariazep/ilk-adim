// apps/web/tests/shared/mask.test.ts
// G26 Bölüm 2 Görev S1 — @shared/mask (merkezi KVKK görsel maskeleme
// yardımcıları) için birim testi. Kalıp: tests/shared/drivers.test.ts /
// tests/shared/contacts.test.ts (sınır değeri testleri + SQL emsaliyle
// bire-bir doğrulama).
import { describe, it, expect } from 'vitest';
import { maskeleTC, maskeleTelefon, maskeleIBAN, maskeleAdres, maskeleEposta } from '@shared/mask';

describe('@shared/mask — maskeleTC', () => {
  it('null girdide boş string döner', () => {
    expect(maskeleTC(null)).toBe('');
  });

  it('undefined girdide boş string döner', () => {
    expect(maskeleTC(undefined)).toBe('');
  });

  it("boş string ('') girdide boş string döner", () => {
    expect(maskeleTC('')).toBe('');
  });

  it('sadece boşluk girdide boş string döner', () => {
    expect(maskeleTC('   ')).toBe('');
  });

  it("normal 11 haneli TC — SQL emsaliyle (20260813120000_g21_sofor_rpc.sql:84-85) BİREBİR aynı çıktı", () => {
    expect(maskeleTC('12345678901')).toBe('123*****01');
  });

  it('biçimlendirilmiş (boşluklu) 11 haneli TC girdide rakamlar ayıklanıp aynı biçimde maskelenir', () => {
    expect(maskeleTC('123 456 789 01')).toBe('123*****01');
  });

  it('10 haneli (eksik) TC tam maskelenir', () => {
    expect(maskeleTC('1234567890')).toBe('**********');
  });

  it('12 haneli (taşkın) TC tam maskelenir', () => {
    expect(maskeleTC('123456789012')).toBe('************');
  });

  it('harf içeren bozuk girdide yalnız rakamlar sayılır ve 11 rakam değilse tam maskelenir', () => {
    expect(maskeleTC('1234567890a')).toBe('**********');
  });

  it('maskelenmiş çıktıda ham değerin orta (gizlenen) haneleri bulunmaz', () => {
    const sonuc = maskeleTC('12345678901');
    expect(sonuc).not.toContain('45678');
  });
});

describe('@shared/mask — maskeleTelefon', () => {
  it('null girdide boş string döner', () => {
    expect(maskeleTelefon(null)).toBe('');
  });

  it('undefined girdide boş string döner', () => {
    expect(maskeleTelefon(undefined)).toBe('');
  });

  it("boş string ('') girdide boş string döner", () => {
    expect(maskeleTelefon('')).toBe('');
  });

  it('sadece boşluk girdide boş string döner', () => {
    expect(maskeleTelefon('   ')).toBe('');
  });

  it('biçimlendirilmiş normal telefon girdisinde son iki hane kalır, gerisi yıldızlanır', () => {
    expect(maskeleTelefon('0532 111 22 33')).toBe('*********33');
  });

  it('+90 ülke kodlu telefon girdisinde de aynı kural uygulanır (12 rakam → 10 yıldız + son 2)', () => {
    expect(maskeleTelefon('+90 532 111 22 33')).toBe(`${'*'.repeat(10)}33`);
  });

  it('3 haneli (sınır altı) girdi tam maskelenir', () => {
    expect(maskeleTelefon('123')).toBe('***');
  });

  it('4 haneli (sınır) girdide son iki hane kalır', () => {
    expect(maskeleTelefon('1234')).toBe('**34');
  });

  it('harf içeren bozuk girdide yalnız rakamlar sayılır (tek rakam → tam maske)', () => {
    expect(maskeleTelefon('abc5')).toBe('*');
  });

  it('maskelenmiş çıktıda ham değerin gizlenen baş haneleri bulunmaz', () => {
    const sonuc = maskeleTelefon('05321112233');
    expect(sonuc).not.toContain('0532111');
  });
});

describe('@shared/mask — maskeleIBAN', () => {
  it('null girdide boş string döner', () => {
    expect(maskeleIBAN(null)).toBe('');
  });

  it('undefined girdide boş string döner', () => {
    expect(maskeleIBAN(undefined)).toBe('');
  });

  it("boş string ('') girdide boş string döner", () => {
    expect(maskeleIBAN('')).toBe('');
  });

  it('sadece boşluk girdide boş string döner', () => {
    expect(maskeleIBAN('   ')).toBe('');
  });

  it('normal 26 haneli IBAN — ilk 4 + son 4 kalır, arası yıldızlanır', () => {
    expect(maskeleIBAN('TR330006100519786457841326')).toBe('TR33******************1326');
  });

  it('küçük harf + boşluklu girdi normalize edilip (büyük harf, boşluksuz) aynı kurala göre maskelenir', () => {
    expect(maskeleIBAN('tr33 0006 1005 1978 6457 8413 26')).toBe('TR33******************1326');
  });

  it('7 haneli (sınır altı) girdi tam maskelenir', () => {
    expect(maskeleIBAN('TR33000')).toBe('*******');
  });

  it('8 haneli (sınır) girdide ilk4 + son4, ortada 0 yıldız kalır', () => {
    expect(maskeleIBAN('TR330006')).toBe('TR330006');
  });

  it('maskelenmiş çıktıda ham değerin orta (gizlenen) hanesi bulunmaz', () => {
    const sonuc = maskeleIBAN('TR330006100519786457841326');
    expect(sonuc).not.toContain('0051978645784');
  });
});

describe('@shared/mask — maskeleAdres', () => {
  it('null girdide boş string döner', () => {
    expect(maskeleAdres(null)).toBe('');
  });

  it('undefined girdide boş string döner', () => {
    expect(maskeleAdres(undefined)).toBe('');
  });

  it("boş string ('') girdide boş string döner", () => {
    expect(maskeleAdres('')).toBe('');
  });

  it('sadece boşluk girdide boş string döner', () => {
    expect(maskeleAdres('   ')).toBe('');
  });

  it('normal adres girdisinde her zaman sabit 8 yıldız döner', () => {
    expect(maskeleAdres('Atatürk Cd. No:5 Kadıköy')).toBe('********');
  });

  it('çok kısa adres girdisinde de aynı sabit 8 yıldız döner (uzunluk sızmaz)', () => {
    expect(maskeleAdres('Ev')).toBe('********');
  });

  it('çok uzun adres girdisinde de aynı sabit 8 yıldız döner (uzunluk sızmaz)', () => {
    expect(maskeleAdres('a'.repeat(500))).toBe('********');
  });

  it('maskelenmiş çıktı ham adres metnini hiç içermez', () => {
    const ham = 'Atatürk Cd. No:5 Kadıköy';
    const sonuc = maskeleAdres(ham);
    expect(sonuc).not.toContain('Atatürk');
    expect(sonuc).not.toContain('Kadıköy');
  });
});

describe('@shared/mask — maskeleEposta', () => {
  it('null girdide boş string döner', () => {
    expect(maskeleEposta(null)).toBe('');
  });

  it('undefined girdide boş string döner', () => {
    expect(maskeleEposta(undefined)).toBe('');
  });

  it("boş string ('') girdide boş string döner", () => {
    expect(maskeleEposta('')).toBe('');
  });

  it('sadece boşluk girdide boş string döner', () => {
    expect(maskeleEposta('   ')).toBe('');
  });

  it('normal e-posta girdisinde yerel kısmın ilk harfi kalır, gerisi yıldızlanır, alan adı değişmez', () => {
    expect(maskeleEposta('ayse.yilmaz@ornek.com')).toBe('a**********@ornek.com');
  });

  it('tek karakterli yerel kısımda en az 1 yıldız kalır', () => {
    expect(maskeleEposta('a@ornek.com')).toBe('a*@ornek.com');
  });

  it("'@' içermeyen bozuk girdi tam maskelenir (sabit 8 yıldız)", () => {
    expect(maskeleEposta('gecersiz-eposta')).toBe('********');
  });

  it("'@' başta olan (yerel kısım boş) bozuk girdi tam maskelenir", () => {
    expect(maskeleEposta('@ornek.com')).toBe('********');
  });

  it("'@' sonda olan (alan adı boş) bozuk girdi tam maskelenir", () => {
    expect(maskeleEposta('ayse@')).toBe('********');
  });

  it('maskelenmiş çıktıda ham yerel kısmın gizlenen bölümü bulunmaz', () => {
    const sonuc = maskeleEposta('ayse.yilmaz@ornek.com');
    expect(sonuc).not.toContain('yse.yilmaz');
  });
});
