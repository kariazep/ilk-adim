// Ağ geçidi sağlık kapısı — saf işlev (Y6-7 kartı A2, G5). `yol` /rest/v1 sonrasıdır; `sorgu` soru işaretiyle ya da
// soru işaretsiz verilebilir. Yöntemden bağımsızdır: aynı yol her yöntemde aynı kararı alır (ağ geçidi testi
// yöntemleri tek tek dener).
import { describe, expect, it } from 'vitest';
import {
  SAGLIK_DOSYA_TURLERI,
  SAGLIK_ISLEVLERI,
  SAGLIK_TABLOLARI,
  saglikDosyasiMi,
  saglikIstegiMi,
} from '../src/cekirdek/gecit/saglik-kapisi.ts';

function kapi(yol: string, sorgu = '', govde: string | Buffer | null = null): boolean {
  return saglikIstegiMi({ yol, sorgu, govde: typeof govde === 'string' ? Buffer.from(govde, 'utf8') : govde });
}

const FORM = '/rpc/get_registration_form_data';
const formGovdesi = (form: unknown): string => JSON.stringify({ p: { organization_id: 'o', child_id: 'c', form } });

describe('saglik-kapisi listeleri', () => {
  it('iki tablo ve beş salt sağlık işlevi', () => {
    expect([...SAGLIK_TABLOLARI].sort()).toEqual(['child_health_profiles', 'medication_logs']);
    expect([...SAGLIK_ISLEVLERI].sort()).toEqual([
      'get_child_health_summary',
      'get_org_health_roster',
      'log_health_export',
      'log_medication',
      'save_health_profile',
    ]);
  });
});

describe('saglikIstegiMi — tablolar (G5)', () => {
  it('iki tablonun yolu, sorgulu ve gövdeli biçimleriyle kilitli', () => {
    for (const tablo of SAGLIK_TABLOLARI) {
      expect(kapi(`/${tablo}`), tablo).toBe(true);
      expect(kapi(`/${tablo}`, '?select=*'), tablo).toBe(true);
      expect(kapi(`/${tablo}`, 'id=eq.1'), tablo).toBe(true);
      expect(kapi(`/${tablo}`, '?on_conflict=child_id', '{"allergies":"x"}'), tablo).toBe(true);
    }
  });

  it('yazım farkı kapıyı atlatamaz: sondaki eğik çizgi, çift eğik çizgi, büyük harf, yüzde kodlaması', () => {
    for (const yol of [
      '/child_health_profiles/',
      '//child_health_profiles',
      '/CHILD_HEALTH_PROFILES',
      '/Medication_Logs',
      '/child%5Fhealth%5Fprofiles',
      '/medication%5flogs',
      '/%63hild_health_profiles',
    ]) {
      expect(kapi(yol), yol).toBe(true);
    }
  });

  it('çözülemeyen yüzde kodlaması kapalı devre kilitli', () => {
    expect(kapi('/child_health_profiles%E0%A4%A')).toBe(true);
    expect(kapi('/%ZZ')).toBe(true);
  });

  it('tablo adını İÇEREN her yol kilitli (kapalı devre; geri gönderim 1)', () => {
    for (const yol of ['/child_health_profiles_x', '/x_child_health_profiles', '/medication_logs2', '/MEDICATION_LOGS_v']) {
      expect(kapi(yol), yol).toBe(true);
    }
  });

  it('tablo adını içermeyen sağlık dışı tablolar serbest', () => {
    for (const yol of [
      '/medications',
      '/child_health',
      '/children',
      '/children/',
      '/',
      '',
      '/guardians',
      '/attendance',
    ]) {
      expect(kapi(yol), JSON.stringify(yol)).toBe(false);
    }
  });
});

describe('saglikIstegiMi — işlevler (G5)', () => {
  it('beş salt sağlık işlevi her biçimde kilitli', () => {
    for (const islev of SAGLIK_ISLEVLERI) {
      expect(kapi(`/rpc/${islev}`), islev).toBe(true);
      expect(kapi(`/rpc/${islev}`, '', '{"p_org":"o","p_child":"c"}'), islev).toBe(true);
      expect(kapi(`/rpc/${islev}`, '?p_org=o'), islev).toBe(true);
      expect(kapi(`/rpc/${islev.toUpperCase()}`), islev).toBe(true);
      expect(kapi(`/rpc/${islev}/`), islev).toBe(true);
    }
  });

  it('sağlık dışı işlevler serbest', () => {
    for (const yol of ['/rpc/upsert_child', '/rpc/get_child_health_summary_x', '/rpc/log_medication2', '/rpc', '/rpc/']) {
      expect(kapi(yol, '', '{}'), yol).toBe(false);
    }
  });
});

describe('saglikIstegiMi — gömülü kaynak (select)', () => {
  it('select içinde iki tablodan birini anan istek kilitli', () => {
    for (const sorgu of [
      '?select=*,child_health_profiles(*)',
      'select=*,child_health_profiles(*)',
      '?select=id,medication_logs(id,medication)',
      '?select=*,hp:child_health_profiles(allergies)',
      '?select=*,child_health_profiles!inner(*)',
      '?select=*,"child_health_profiles"(*)',
      '?select=*,%63hild_health_profiles(*)',
      '?select=*,child_health_profiles%28*%29',
      '?id=eq.1&select=a&select=b,medication_logs(*)',
    ]) {
      expect(kapi('/children', sorgu), sorgu).toBe(true);
    }
  });

  it('select içinde boşluk ve büyük harf kapıyı atlatamaz', () => {
    for (const sorgu of [
      '?select=*, child_health_profiles (*)',
      '?select=*,%20CHILD_HEALTH_PROFILES%20(*)',
      '?select=*,+Medication_Logs+(*)',
      '?select=*,%0Achild_health_profiles(*)',
    ]) {
      expect(kapi('/children', sorgu), sorgu).toBe(true);
    }
  });

  it('gömülü kaynağa süzgeç (sorgu anahtarında tablo adı) kilitli', () => {
    expect(kapi('/children', '?child_health_profiles.allergies=not.is.null')).toBe(true);
    expect(kapi('/children', '?MEDICATION_LOGS.id=eq.1')).toBe(true);
  });

  it('yabancı anahtar kısıtı adıyla ve tablo adını içeren her adla gömme kilitli (geri gönderim 1)', () => {
    for (const sorgu of [
      '?select=*,child_health_profiles_child_id_fkey(*)',
      '?select=*,x:medication_logs_child_id_fkey(*)',
      '?select=*,guardians!child_health_profiles_child_id_fkey(*)',
      '?select=*,child_health_profiles_x(*)',
      '?select=*,x_medication_logs(*)',
      '?child_health_profiles_child_id_fkey.allergies=not.is.null',
    ]) {
      expect(kapi('/children', sorgu), sorgu).toBe(true);
    }
  });

  it('tablo adını içermeyen select serbest', () => {
    for (const sorgu of [
      '?select=*',
      '?select=id,first_name,guardians(*)',
      '?select=*,medications(*)',
      '?select=*,children_location_id_fkey(*)',
      '?id=eq.1',
      '',
    ]) {
      expect(kapi('/children', sorgu), sorgu).toBe(false);
    }
  });
});

describe('saglikIstegiMi — get_registration_form_data (form verisi)', () => {
  it('gövdede form ogrenci-bilgi-formu kilitli', () => {
    expect(kapi(FORM, '', formGovdesi('ogrenci-bilgi-formu'))).toBe(true);
  });

  it('işlevin btrim davranışı ve yazım farkı kapıyı atlatamaz', () => {
    expect(kapi(FORM, '', formGovdesi(' ogrenci-bilgi-formu '))).toBe(true);
    expect(kapi(FORM, '', formGovdesi('OGRENCI-BILGI-FORMU'))).toBe(true);
    expect(kapi(FORM, '', '{"p":{"form":"\\u006fgrenci-bilgi-formu"}}')).toBe(true);
    // Aynı anahtar iki kez: hangisi geçerli olursa olsun kilitli.
    expect(kapi(FORM, '', '{"p":{"form":"ogrenci-bilgi-formu","form":"acil-durum-formu"}}')).toBe(true);
    expect(kapi(FORM, '', '{"p":{"form":"acil-durum-formu","form":"ogrenci-bilgi-formu"}}')).toBe(true);
    // Tek nesne kipi (Prefer: params=single-object): gövdenin kendisi p olur.
    expect(kapi(FORM, '', '{"form":"ogrenci-bilgi-formu"}')).toBe(true);
    expect(kapi(`${FORM}/`, '', formGovdesi('ogrenci-bilgi-formu'))).toBe(true);
    expect(kapi('/RPC/Get_Registration_Form_Data', '', formGovdesi('ogrenci-bilgi-formu'))).toBe(true);
    // Form adının geçtiği her değer kapalı devre kilitlenir (işlev tanımadığı formu zaten reddeder).
    expect(kapi(FORM, '', '{"p":{"form":"ogrenci-bilgi-formu-x"}}')).toBe(true);
  });

  it('sorguda (GET çağrısı) form ogrenci-bilgi-formu kilitli', () => {
    const p = encodeURIComponent(JSON.stringify({ organization_id: 'o', child_id: 'c', form: 'ogrenci-bilgi-formu' }));
    expect(kapi(FORM, `?p=${p}`)).toBe(true);
    expect(kapi(FORM, '?p_form=ogrenci-bilgi-formu')).toBe(true);
  });

  it('bozuk gövde kapalı devre kilitli (JSON değil, form-urlencoded, nesne değil)', () => {
    for (const govde of ['{', 'json değil', 'p=%7B%22form%22%3A%22x%22%7D', '[1,2]', '"x"', '42', 'null', Buffer.from([0xff, 0xfe, 0x7b])]) {
      expect(kapi(FORM, '', govde), String(govde)).toBe(true);
    }
  });

  it('öbür formlar ve gövdesiz çağrı serbest', () => {
    expect(kapi(FORM, '', formGovdesi('acil-durum-formu'))).toBe(false);
    expect(kapi(FORM, '', formGovdesi('veli-sozlesmesi'))).toBe(false);
    expect(kapi(FORM)).toBe(false);
    expect(kapi(FORM, '', '')).toBe(false);
    const p = encodeURIComponent(JSON.stringify({ form: 'acil-durum-formu' }));
    expect(kapi(FORM, `?p=${p}`)).toBe(false);
  });

  it('form değeri başka işlevde kapıyı tetiklemez', () => {
    expect(kapi('/rpc/upsert_child', '', formGovdesi('ogrenci-bilgi-formu'))).toBe(false);
  });
});

// Y7-1 kartı G14: `documents` kovasında `<bölüm>/children/<bölüm>/(asi-karti|ram-heyet-raporu)/…` sağlık taramasıdır.
describe('saglikDosyasiMi', () => {
  const ORG = '11111111-1111-4111-8111-111111111111';
  const COCUK = '22222222-2222-4222-8222-222222222222';
  const dosya = (kova: string, ad: string): boolean => saglikDosyasiMi({ kova, ad });

  it('iki sağlık türü listesi', () => {
    expect([...SAGLIK_DOSYA_TURLERI].sort()).toEqual(['asi-karti', 'ram-heyet-raporu']);
  });

  it('documents kovasında aşı kartı ve RAM raporu kilitlidir', () => {
    expect(dosya('documents', `${ORG}/children/${COCUK}/asi-karti/x.pdf`)).toBe(true);
    expect(dosya('documents', `${ORG}/children/${COCUK}/ram-heyet-raporu/x.jpg`)).toBe(true);
    // fazla kilitlemek zararsız: büyük harf, alt klasör, türün kendisi
    expect(dosya('documents', `${ORG}/children/${COCUK}/ASI-KARTI/x.pdf`)).toBe(true);
    expect(dosya('documents', `${ORG}/Children/${COCUK}/asi-karti/a/b.pdf`)).toBe(true);
    expect(dosya('documents', `${ORG}/children/${COCUK}/asi-karti`)).toBe(true);
  });

  it('başka tür, başka kova, children bölümü olmayan yol serbest', () => {
    expect(dosya('documents', `${ORG}/children/${COCUK}/kimlik-fotokopisi/x.pdf`)).toBe(false);
    expect(dosya('child-photos', `${ORG}/children/${COCUK}/asi-karti/x.pdf`)).toBe(false);
    expect(dosya('finance-documents', `${ORG}/children/${COCUK}/asi-karti/x.pdf`)).toBe(false);
    expect(dosya('documents', `${ORG}/kura/${COCUK}/asi-karti/x.pdf`)).toBe(false);
    expect(dosya('documents', `${ORG}/${COCUK}/asi-karti/x.pdf`)).toBe(false);
    expect(dosya('documents', `children/${COCUK}/asi-karti/x.pdf`)).toBe(false);
    expect(dosya('documents', `${ORG}/children/${COCUK}/asi-kartim/x.pdf`)).toBe(false);
  });
});
