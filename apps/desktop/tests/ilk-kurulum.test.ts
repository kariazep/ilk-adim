// İlk kurulum (Y6-5 kartı A4, G3, G4, G16): girdi doğrulama, SQL işlevinin yükü ve gerçek veritabanında kurulum.
// Gerçek bölüm: gerçek ikililer, tohumsuz geçici ASCII kök, 291 migration, PostgREST. Senaryolar AYNI kökte sırayla
// koşar (her biri öncekinin bıraktığı durumdan başlar); kök sonunda silinir.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { veritabaniniHazirla } from '../src/cekirdek/goc.ts';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';
import { girdiyiDogrula, ilkKurulumuYap, kurulumYuku, type IlkKurulumGirdisi } from '../src/cekirdek/ilk-kurulum.ts';
import type { PostgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { postgrestDenetcisi, type PostgrestDenetcisi } from '../src/cekirdek/surec/postgrest.ts';
import { geciciKok } from './yardimci/gecici-kok.ts';

const SURE = 240_000;

function ornek(): IlkKurulumGirdisi {
  return {
    organization: { name: 'Papatya Anaokulu', city: 'İzmir', phone: '0232 000 00 00', address: 'Çiçek Sok. 1' },
    academicYear: '2026-2027',
    classes: [
      { name: 'Papatyalar', ageGroup: '4 yaş', capacity: 20 },
      { name: 'Laleler', ageGroup: '5 yaş', capacity: 18 },
    ],
  };
}

// Örneğin kopyasında noktalı yollarla verilen alanları değiştirir ('classes.0.name' gibi; dizi dizini de anahtardır).
function degistir(degisiklikler: Record<string, unknown>): unknown {
  const g = structuredClone(ornek()) as unknown as Record<string, unknown>;
  for (const [yol, deger] of Object.entries(degisiklikler)) {
    const parcalar = yol.split('.');
    let hedef = g;
    for (const parca of parcalar.slice(0, -1)) hedef = hedef[parca] as Record<string, unknown>;
    hedef[parcalar[parcalar.length - 1]] = deger;
  }
  return g;
}

describe('girdiyiDogrula (G16)', () => {
  it('geçerli örnek aynen döner', () => {
    expect(girdiyiDogrula(ornek())).toEqual(ornek());
  });

  it('isteğe bağlı alanlar yokken geçerli; sonuçta anahtar yok', () => {
    const ham = {
      organization: { name: 'Papatya', city: 'İz' },
      academicYear: '2026-2027',
      classes: [{ name: 'A' }],
    };
    const sonuc = girdiyiDogrula(ham);
    expect(sonuc).toEqual(ham);
    expect(Object.keys(sonuc?.organization ?? {}).sort()).toEqual(['city', 'name']);
    expect(Object.keys(sonuc?.classes[0] ?? {})).toEqual(['name']);
  });

  it('bilinmeyen alan sonuçta YOK (her düzeyde)', () => {
    const ham = degistir({
      fazla: 1,
      'organization.slug': 'x',
      'classes.0.organization_id': 'x',
      invitations: [{ email: 'a@b.c' }],
    });
    const sonuc = girdiyiDogrula(ham) as IlkKurulumGirdisi;
    expect(sonuc).toEqual(ornek());
    expect('fazla' in sonuc).toBe(false);
    expect('invitations' in sonuc).toBe(false);
    expect('slug' in sonuc.organization).toBe(false);
    expect('organization_id' in sonuc.classes[0]).toBe(false);
  });

  it('değerler kırpılır; sınırlar kırpılmış uzunluğa uygulanır', () => {
    const sonuc = girdiyiDogrula(
      degistir({
        'organization.name': '  abc  ',
        'organization.city': ' İz ',
        academicYear: ' 2026-2027 ',
        'classes.0.name': ' A ',
      }),
    );
    expect(sonuc?.organization.name).toBe('abc');
    expect(sonuc?.organization.city).toBe('İz');
    expect(sonuc?.academicYear).toBe('2026-2027');
    expect(sonuc?.classes[0].name).toBe('A');
    expect(girdiyiDogrula(degistir({ 'organization.name': '  ab  ' }))).toBeNull();
  });

  it('okul adı: 2 karakter null, 3 karakter geçer; 200 geçer, 201 null', () => {
    expect(girdiyiDogrula(degistir({ 'organization.name': 'ab' }))).toBeNull();
    expect(girdiyiDogrula(degistir({ 'organization.name': 'abc' }))).not.toBeNull();
    expect(girdiyiDogrula(degistir({ 'organization.name': 'a'.repeat(200) }))).not.toBeNull();
    expect(girdiyiDogrula(degistir({ 'organization.name': 'a'.repeat(201) }))).toBeNull();
  });

  it('şehir: 1 karakter null, 2 geçer; 100 geçer, 101 null; yalnız boşluk null', () => {
    expect(girdiyiDogrula(degistir({ 'organization.city': 'a' }))).toBeNull();
    expect(girdiyiDogrula(degistir({ 'organization.city': 'ab' }))).not.toBeNull();
    expect(girdiyiDogrula(degistir({ 'organization.city': 'a'.repeat(100) }))).not.toBeNull();
    expect(girdiyiDogrula(degistir({ 'organization.city': 'a'.repeat(101) }))).toBeNull();
    expect(girdiyiDogrula(degistir({ 'organization.city': '   ' }))).toBeNull();
  });

  it('telefon en çok 50, adres en çok 500', () => {
    expect(girdiyiDogrula(degistir({ 'organization.phone': '1'.repeat(50) }))).not.toBeNull();
    expect(girdiyiDogrula(degistir({ 'organization.phone': '1'.repeat(51) }))).toBeNull();
    expect(girdiyiDogrula(degistir({ 'organization.address': 'a'.repeat(500) }))).not.toBeNull();
    expect(girdiyiDogrula(degistir({ 'organization.address': 'a'.repeat(501) }))).toBeNull();
  });

  it('sınıf sayısı: 50 geçer, 51 null', () => {
    const siniflar = (adet: number) => Array.from({ length: adet }, (_, i) => ({ name: `S${i}` }));
    expect(girdiyiDogrula(degistir({ classes: siniflar(50) }))).not.toBeNull();
    expect(girdiyiDogrula(degistir({ classes: siniflar(51) }))).toBeNull();
  });

  it('sınıf adı 1 – 100, yaş grubu en çok 50', () => {
    expect(girdiyiDogrula(degistir({ 'classes.0.name': '' }))).toBeNull();
    expect(girdiyiDogrula(degistir({ 'classes.0.name': '  ' }))).toBeNull();
    expect(girdiyiDogrula(degistir({ 'classes.0.name': 'a'.repeat(100) }))).not.toBeNull();
    expect(girdiyiDogrula(degistir({ 'classes.0.name': 'a'.repeat(101) }))).toBeNull();
    expect(girdiyiDogrula(degistir({ 'classes.0.ageGroup': 'a'.repeat(50) }))).not.toBeNull();
    expect(girdiyiDogrula(degistir({ 'classes.0.ageGroup': 'a'.repeat(51) }))).toBeNull();
  });

  it('kapasite: 0 null, 1 geçer, 1000 geçer, 1001 null, kesirli null, dize null', () => {
    expect(girdiyiDogrula(degistir({ 'classes.0.capacity': 0 }))).toBeNull();
    expect(girdiyiDogrula(degistir({ 'classes.0.capacity': 1 }))).not.toBeNull();
    expect(girdiyiDogrula(degistir({ 'classes.0.capacity': 1000 }))).not.toBeNull();
    expect(girdiyiDogrula(degistir({ 'classes.0.capacity': 1001 }))).toBeNull();
    expect(girdiyiDogrula(degistir({ 'classes.0.capacity': 2.5 }))).toBeNull();
    expect(girdiyiDogrula(degistir({ 'classes.0.capacity': '20' }))).toBeNull();
    expect(girdiyiDogrula(degistir({ 'classes.0.capacity': Number.NaN }))).toBeNull();
  });

  it('eğitim yılı: sınıf varken bozuk yıl null; sınıf yokken boş yıl geçerli', () => {
    expect(girdiyiDogrula(degistir({ academicYear: '2026/2027' }))).toBeNull();
    expect(girdiyiDogrula(degistir({ academicYear: '' }))).toBeNull();
    const sinifsiz = girdiyiDogrula(degistir({ academicYear: '', classes: [] }));
    expect(sinifsiz).toEqual({ organization: ornek().organization, academicYear: '', classes: [] });
    expect(girdiyiDogrula(degistir({ academicYear: 'bozuk', classes: [] }))).toBeNull();
  });

  it('dize olmayan alan, null, dizi olmayan classes → null', () => {
    for (const ham of [
      null,
      undefined,
      'metin',
      42,
      [],
      {},
      degistir({ organization: null }),
      degistir({ organization: 'okul' }),
      degistir({ 'organization.name': 123 }),
      degistir({ 'organization.city': null }),
      degistir({ 'organization.phone': 5 }),
      degistir({ 'organization.address': null }),
      degistir({ academicYear: 2026 }),
      degistir({ classes: 'Papatyalar' }),
      degistir({ classes: { 0: { name: 'A' } } }),
      degistir({ classes: null }),
      degistir({ 'classes.0': null }),
      degistir({ 'classes.0': 'A' }),
      degistir({ 'classes.0.name': 7 }),
      degistir({ 'classes.0.ageGroup': 4 }),
    ]) {
      expect(girdiyiDogrula(ham), JSON.stringify(ham) ?? String(ham)).toBeNull();
    }
  });
});

describe('kurulumYuku — SQL işlevinin p parametresi (web dönemi kurulum isteğiyle aynı nesne)', () => {
  it('dolu örnek: name, city, phone, address, academic_year, classes[{ name, age_group, capacity }]', () => {
    expect(kurulumYuku(ornek())).toEqual({
      name: 'Papatya Anaokulu',
      city: 'İzmir',
      phone: '0232 000 00 00',
      address: 'Çiçek Sok. 1',
      academic_year: '2026-2027',
      classes: [
        { name: 'Papatyalar', age_group: '4 yaş', capacity: 20 },
        { name: 'Laleler', age_group: '5 yaş', capacity: 18 },
      ],
    });
  });

  it('boş telefon ve adres anahtarı YOK; sınıfın boş alanları JSON gövdesine girmez', () => {
    const yuk = kurulumYuku({
      organization: { name: 'Papatya', city: 'İzmir', phone: '', address: '' },
      academicYear: '',
      classes: [{ name: 'A' }],
    });
    expect(Object.keys(yuk).sort()).toEqual(['academic_year', 'city', 'classes', 'name']);
    expect(JSON.parse(JSON.stringify(yuk))).toEqual({ name: 'Papatya', city: 'İzmir', academic_year: '', classes: [{ name: 'A' }] });

    const telefonsuz = kurulumYuku({ organization: { name: 'Papatya', city: 'İzmir' }, academicYear: '', classes: [] });
    expect('phone' in telefonsuz).toBe(false);
    expect('address' in telefonsuz).toBe(false);
    expect(telefonsuz.classes).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Gerçek veritabanı

function sahteGunluk(): Gunluk & { satirlar: Array<{ olay: string; ayrinti?: Record<string, unknown> }> } {
  const satirlar: Array<{ olay: string; ayrinti?: Record<string, unknown> }> = [];
  const yaz = (olay: string, ayrinti?: Record<string, unknown>) => void satirlar.push({ olay, ayrinti });
  return { satirlar, bilgi: yaz, uyari: yaz, hata: (olay, _hata, ayrinti) => yaz(olay, ayrinti) };
}

describe('ilkKurulumuYap — gerçek veritabanı (tohumsuz kök)', () => {
  let kok: Awaited<ReturnType<typeof geciciKok>>;
  let postgres: PostgresDenetcisi | undefined;
  let postgrest: PostgrestDenetcisi | undefined;
  let postgrestPortu = 0;
  const YONETICI = 'Yönetici Çağrı Işıl Şükrü İğde';
  const TIRNAKLI_AD = `O'Brien "Çiçek"; drop table organizations;--`;

  beforeAll(async () => {
    kok = await geciciKok();
    const hazir = await veritabaniniHazirla({ yollar: kok.yollar, sirlar: kok.sirlar });
    postgres = hazir.postgres;
    postgrest = postgrestDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    postgrestPortu = await postgrest.baslat(hazir.sonuc.port);
  }, SURE);

  afterAll(async () => {
    await postgrest?.durdur();
    await postgres?.durdur();
    await kok?.temizle();
  }, SURE);

  async function sorgu(sql: string): Promise<string> {
    const sonuc = await (postgres as PostgresDenetcisi).psql(sql);
    expect(sonuc.cikisKodu, sonuc.stderr).toBe(0);
    return sonuc.stdout.trim();
  }

  async function sayilar(): Promise<Record<string, number>> {
    const satir = await sorgu(`select json_build_object(
      'kullanici', (select count(*) from auth.users),
      'okul', (select count(*) from public.organizations),
      'uyelik', (select count(*) from public.organization_members),
      'sahip', (select count(*) from public.organization_members where role = 'owner'),
      'yonetici', (select count(*) from public.organization_members where role = 'admin'),
      'sinif', (select count(*) from public.classes),
      'onay', (select count(*) from public.user_legal_acceptances));`);
    return JSON.parse(satir) as Record<string, number>;
  }

  function yap(ham: unknown, ek: { istek?: typeof fetch; gunluk?: Gunluk } = {}) {
    return ilkKurulumuYap({
      ham,
      psql: (postgres as PostgresDenetcisi).psql,
      postgrestPortu,
      jwtGizlisi: kok.sirlar.jwtGizlisi,
      yoneticiAdi: YONETICI,
      gunluk: ek.gunluk ?? sahteGunluk(),
      istek: ek.istek,
    });
  }

  function girdi(ad = TIRNAKLI_AD): IlkKurulumGirdisi {
    const g = ornek();
    g.organization.name = ad;
    return g;
  }

  it('geçersiz girdi → gecersiz-girdi; veritabanına yazılmaz (auth.users 0)', async () => {
    const gunluk = sahteGunluk();
    expect(await yap({ organization: { name: 'ab', city: 'İzmir' }, academicYear: '', classes: [] }, { gunluk })).toEqual({
      tamam: false,
      hata: 'gecersiz-girdi',
    });
    expect(await sayilar()).toMatchObject({ kullanici: 0, okul: 0 });
    expect(gunluk.satirlar.map((s) => s.olay)).toEqual(['ilk-kurulum-basladi', 'ilk-kurulum-hatasi']);
    expect(gunluk.satirlar[1].ayrinti).toEqual({ tur: 'gecersiz-girdi' });
  }, SURE);

  it('auth.users iki satırken → bilinmeyen; okul yaratılmaz, kullanıcı eklenmez', async () => {
    await sorgu(`insert into auth.users (id, created_at) values (gen_random_uuid(), now()), (gen_random_uuid(), now());`);
    expect(await yap(girdi())).toEqual({ tamam: false, hata: 'bilinmeyen' });
    expect(await sayilar()).toMatchObject({ kullanici: 2, okul: 0, uyelik: 0 });
    await sorgu('delete from auth.users;');
    expect(await sayilar()).toMatchObject({ kullanici: 0 });
  }, SURE);

  it('istek ilk çağrıda ağ hatası → bilinmeyen; auth.users 1, organizations 0', async () => {
    const gunluk = sahteGunluk();
    const agHatasi: typeof fetch = async () => {
      throw new TypeError('fetch failed');
    };
    expect(await yap(girdi(), { istek: agHatasi, gunluk })).toEqual({ tamam: false, hata: 'bilinmeyen' });
    expect(await sayilar()).toMatchObject({ kullanici: 1, okul: 0, uyelik: 0 });
    expect(gunluk.satirlar.at(-1)).toEqual({ olay: 'ilk-kurulum-hatasi', ayrinti: { tur: 'bilinmeyen' } });
  }, SURE);

  it("işlevin gecersiz_girdi hatası (şehir yalnız boşluk; girdiyiDogrula atlatılarak) → gecersiz-girdi", async () => {
    let gorulen = 0;
    const bozan: typeof fetch = async (adres, secenek) => {
      const govde = JSON.parse(String(secenek?.body)) as { p: Record<string, unknown> };
      govde.p.city = '   ';
      const yanit = await fetch(adres, { ...secenek, body: JSON.stringify(govde) });
      gorulen = yanit.status;
      return yanit;
    };
    expect(await yap(girdi(), { istek: bozan })).toEqual({ tamam: false, hata: 'gecersiz-girdi' });
    expect(gorulen).toBe(400);
    expect(await sayilar()).toMatchObject({ kullanici: 1, okul: 0 });
  }, SURE);

  it('yanıt eşlemesi: zaten_uye → zaten-kurulu · yetkisiz, 500 ve JSON olmayan gövde → bilinmeyen', async () => {
    const sahte = (durum: number, govde: string): typeof fetch => async () => new Response(govde, { status: durum });
    const hata = (mesaj: string) => JSON.stringify({ code: 'P0001', message: mesaj, details: null, hint: null });
    expect(await yap(girdi(), { istek: sahte(400, hata('zaten_uye')) })).toEqual({ tamam: false, hata: 'zaten-kurulu' });
    expect(await yap(girdi(), { istek: sahte(400, hata('yetkisiz')) })).toEqual({ tamam: false, hata: 'bilinmeyen' });
    expect(await yap(girdi(), { istek: sahte(500, 'iç hata') })).toEqual({ tamam: false, hata: 'bilinmeyen' });
    expect(await yap(girdi(), { istek: sahte(401, hata('gecersiz_girdi')) })).toEqual({ tamam: false, hata: 'gecersiz-girdi' });
    expect(await sayilar()).toMatchObject({ kullanici: 1, okul: 0 });
  }, SURE);

  it('istek gövdesi { p: kurulumYuku(girdi) }; adres 127.0.0.1 PostgREST rpc; belirteç işlevin kullanıcısına ait', async () => {
    let yakalanan: { adres: string; govde: unknown; yetki: string } | null = null;
    const yakalayan: typeof fetch = async (adres, secenek) => {
      const basliklar = new Headers(secenek?.headers);
      yakalanan = { adres: String(adres), govde: JSON.parse(String(secenek?.body)), yetki: basliklar.get('authorization') ?? '' };
      return new Response(JSON.stringify({ code: 'P0001', message: 'yetkisiz' }), { status: 400 });
    };
    await yap(girdi(), { istek: yakalayan });
    const y = yakalanan as unknown as { adres: string; govde: unknown; yetki: string };
    expect(y.adres).toBe(`http://127.0.0.1:${postgrestPortu}/rpc/create_organization_with_setup`);
    expect(y.govde).toEqual({ p: kurulumYuku(girdi()) });
    expect(y.yetki.startsWith('Bearer ')).toBe(true);
    const yuk = JSON.parse(Buffer.from(y.yetki.slice(7).split('.')[1], 'base64url').toString('utf8')) as Record<string, unknown>;
    expect(yuk.sub).toBe(await sorgu('select id from auth.users;'));
    expect(yuk.role).toBe('authenticated');
  }, SURE);

  it('yeniden deneme başarılı: auth.users hâlâ 1; okul, sahip üyeliği, sınıflar; e-posta yok, onay satırı yok', async () => {
    const gunluk = sahteGunluk();
    const onceki = await sorgu('select id from auth.users;');
    expect(await yap(girdi(), { gunluk })).toEqual({ tamam: true });

    expect(await sayilar()).toEqual({ kullanici: 1, okul: 1, uyelik: 1, sahip: 1, yonetici: 0, sinif: 2, onay: 0 });
    expect(await sorgu('select id from auth.users;')).toBe(onceki);
    expect(await sorgu(`select count(*) from auth.users where email is null;`)).toBe('1');
    // Ad ve yönetici adı JSON içinde okunur (psql çıktısında Türkçe harf ve tırnak bozulmasın).
    const ayrinti = JSON.parse(
      await sorgu(`select json_build_object(
        'okul', (select name from public.organizations),
        'sehir', (select city from public.organizations),
        'yil', (select current_academic_year from public.organization_settings),
        'ad', (select full_name from public.profiles),
        'sahipKullanici', (select m.user_id = u.id from public.organization_members m, auth.users u));`),
    ) as Record<string, unknown>;
    expect(ayrinti).toEqual({ okul: TIRNAKLI_AD, sehir: 'İzmir', yil: '2026-2027', ad: YONETICI, sahipKullanici: true });
    expect(await sorgu(`select count(*) from public.organizations where name = 'drop table organizations';`)).toBe('0');

    expect(gunluk.satirlar.map((s) => s.olay)).toEqual(['ilk-kurulum-basladi', 'ilk-kurulum-tamam']);
    expect(typeof gunluk.satirlar[1].ayrinti?.sureMs).toBe('number');
    const metin = JSON.stringify(gunluk.satirlar);
    for (const gizli of [TIRNAKLI_AD, 'İzmir', 'Papatyalar', '0232', 'Çiçek Sok', 'eyJ', YONETICI]) {
      expect(metin.includes(gizli), 'günlükte kişisel değer').toBe(false);
    }
  }, SURE);

  it('ikinci çağrı → zaten-kurulu; sayılar aynı', async () => {
    const once = await sayilar();
    const gunluk = sahteGunluk();
    expect(await yap(girdi('Başka Okul'), { gunluk })).toEqual({ tamam: false, hata: 'zaten-kurulu' });
    expect(await sayilar()).toEqual(once);
    expect(gunluk.satirlar.at(-1)).toEqual({ olay: 'ilk-kurulum-hatasi', ayrinti: { tur: 'zaten-kurulu' } });
  }, SURE);

  it('sahip varken istek hiç çağrılmaz (sahip okuması zaten-kurulu verir; veritabanına yazılmaz)', async () => {
    let cagri = 0;
    const sayan: typeof fetch = async (...a) => {
      cagri++;
      return fetch(...a);
    };
    expect(await yap(girdi(), { istek: sayan })).toEqual({ tamam: false, hata: 'zaten-kurulu' });
    expect(cagri).toBe(0);
  }, SURE);
});
