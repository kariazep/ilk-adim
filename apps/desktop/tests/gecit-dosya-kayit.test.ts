// Dosya kayıtları gerçek gömülü veritabanında (Y7-1 kartı P1-3; yetki yolu ölçümü M0 – M22). Geçici ASCII kök, gerçek
// migration klasörü ve supabase/seed.sql tohumu; PostgREST `public, storage` şemalarıyla açılır. Kullanıcı belirteci
// tohumdaki sahip üyeliğinin kullanıcısı adına oturum yöneticisiyle üretilir. Okul kimliği koda yazılmaz, tohumdan
// okunur. Nesne adı ve belirteç test çıktısına yazılmaz.
import crypto from 'node:crypto';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dosyaKayitlari, type DosyaKayitlari } from '../src/cekirdek/gecit/dosya-kayit.ts';
import { anahtarlariUret } from '../src/cekirdek/gecit/jwt.ts';
import { oturumYoneticisi, sahibiOku } from '../src/cekirdek/gecit/oturum.ts';
import { veritabaniniHazirla } from '../src/cekirdek/goc.ts';
import type { PostgresDenetcisi } from '../src/cekirdek/surec/postgres.ts';
import { postgrestDenetcisi, type PostgrestDenetcisi } from '../src/cekirdek/surec/postgrest.ts';
import { geciciKok, MASAUSTU_KOKU } from './yardimci/gecici-kok.ts';

const UZUN = 900_000;
const TOHUM = path.resolve(MASAUSTU_KOKU, '..', '..', 'supabase', 'seed.sql');
const META = { size: 4, mimetype: 'image/png' };

describe('dosyaKayitlari — gerçek veritabanı (M0 – M22)', () => {
  let kok: Awaited<ReturnType<typeof geciciKok>>;
  let pg: PostgresDenetcisi | null = null;
  let rest: PostgrestDenetcisi | null = null;
  let restPort = 0;
  let kayit: DosyaKayitlari;
  let anahtarlar: { anon: string; servis: string };
  let kullanici: string;
  let kullaniciKimligi: string;
  let okul: string;
  let kurulumMs = 0;

  async function dogrudan(yol: string, belirtec: string, istek: RequestInit = {}): Promise<{ durum: number; veri: unknown }> {
    const yanit = await fetch(`http://127.0.0.1:${restPort}${yol}`, {
      ...istek,
      headers: { authorization: `Bearer ${belirtec}`, ...(istek.headers as Record<string, string> | undefined) },
    });
    const metin = await yanit.text();
    return { durum: yanit.status, veri: metin === '' ? null : (JSON.parse(metin) as unknown) };
  }

  async function sayi(sql: string): Promise<number> {
    const s = await pg?.psql(sql);
    expect(s?.cikisKodu, s?.stderr).toBe(0);
    return Number(s?.stdout.trim());
  }

  beforeAll(async () => {
    const bas = performance.now();
    kok = await geciciKok();
    const hazir = await veritabaniniHazirla({ yollar: kok.yollar, sirlar: kok.sirlar, tohumDosyasi: TOHUM });
    pg = hazir.postgres;
    rest = postgrestDenetcisi({ yollar: kok.yollar, sirlar: kok.sirlar });
    restPort = await rest.baslat(hazir.sonuc.port);
    anahtarlar = anahtarlariUret({ jwtGizlisi: kok.sirlar.jwtGizlisi });
    const sahip = await sahibiOku(pg.psql);
    if (sahip === null) throw new Error('tohumda sahip üyeliği yok');
    kullaniciKimligi = sahip.id;
    const o = oturumYoneticisi({ kullanici: sahip, jwtGizlisi: kok.sirlar.jwtGizlisi }).oturumAl();
    if (o === null) throw new Error('oturum üretilemedi');
    kullanici = o.access_token;
    const org = await pg.psql("select organization_id from public.organization_members where role = 'owner';");
    okul = org.stdout.trim();
    expect(okul).toMatch(/^[0-9a-f-]{36}$/);
    kayit = dosyaKayitlari({ postgrestPortu: restPort, servisAnahtari: anahtarlar.servis, psql: pg.psql });
    kurulumMs = Math.round(performance.now() - bas);
  }, UZUN);

  afterAll(async () => {
    process.stdout.write(`DOSYA_KAYIT kurulum=${kurulumMs}ms\n`);
    await rest?.durdur();
    await pg?.durdur();
    await kok?.temizle();
  }, UZUN);

  it('M0: profil başlığı olmadan /objects 404 (varsayılan şema public)', async () => {
    const y = await dogrudan('/objects?select=id', anahtarlar.servis);
    expect(y.durum).toBe(404);
  });

  it('M1 – M3: yönetici belirteciyle child-photos, report-photos, org-logos kaydı yazılır; sahip alanı oturum kullanıcısı', async () => {
    for (const [kova, ad] of [
      ['child-photos', `${okul}/${crypto.randomUUID()}/foto.png`],
      ['report-photos', `${okul}/${crypto.randomUUID()}/rapor.png`],
      ['org-logos', `${okul}/logo.png`],
    ]) {
      const sonuc = await kayit.ekle(kullanici, { kova, ad, sahip: kullaniciKimligi, metadata: META });
      expect(sonuc.tamam, kova).toBe(true);
      if (sonuc.tamam) {
        expect(sonuc.deger.bucket_id).toBe(kova);
        expect(sonuc.deger.name).toBe(ad);
        expect(sonuc.deger.owner).toBe(kullaniciKimligi);
        expect(sonuc.deger.owner_id).toBe(kullaniciKimligi);
        expect(sonuc.deger.metadata).toEqual(META);
        expect(sonuc.deger.id).toMatch(/^[0-9a-f-]{36}$/);
      }
    }
  });

  it('M4 – M6: başka okulun yolu, documents ve payment-receipts yönetici belirteciyle 403 42501', async () => {
    for (const [kova, ad] of [
      ['child-photos', `${crypto.randomUUID()}/${crypto.randomUUID()}/foto.png`],
      ['documents', `${okul}/children/${crypto.randomUUID()}/kimlik/a.pdf`],
      ['payment-receipts', `${okul}/dekont.pdf`],
    ]) {
      const sonuc = await kayit.ekle(kullanici, { kova, ad, sahip: kullaniciKimligi, metadata: META });
      expect(sonuc, kova).toEqual({ tamam: false, durum: 403, kod: '42501' });
    }
  });

  it('M7, M11: oturumsuz (anon) kayıt ve okuma 401 42501', async () => {
    const ad = `${okul}/${crypto.randomUUID()}/anon.png`;
    expect(await kayit.ekle(anahtarlar.anon, { kova: 'child-photos', ad, sahip: null, metadata: META })).toEqual({
      tamam: false,
      durum: 401,
      kod: '42501',
    });
    expect(await kayit.bul(anahtarlar.anon, 'child-photos', ad)).toEqual({ tamam: false, durum: 401, kod: '42501' });
  });

  it('M8, M9: aynı ada ikinci kayıt 409 23505; güncelleme aynı kimliği ve yeni metadata ile döner', async () => {
    const ad = `${okul}/${crypto.randomUUID()}/ust.png`;
    const ilk = await kayit.ekle(kullanici, { kova: 'child-photos', ad, sahip: kullaniciKimligi, metadata: META });
    expect(ilk.tamam).toBe(true);
    const ikinci = await kayit.ekle(kullanici, { kova: 'child-photos', ad, sahip: kullaniciKimligi, metadata: META });
    expect(ikinci).toEqual({ tamam: false, durum: 409, kod: '23505' });
    const yeniMeta = { size: 9, mimetype: 'image/jpeg' };
    const guncel = await kayit.guncelle(kullanici, { kova: 'child-photos', ad, sahip: kullaniciKimligi, metadata: yeniMeta });
    expect(guncel.tamam).toBe(true);
    if (guncel.tamam && ilk.tamam) {
      expect(guncel.deger?.id).toBe(ilk.deger.id);
      expect(guncel.deger?.metadata).toEqual(yeniMeta);
    }
  });

  it('M10, M13: yönetici kendi nesnesini ve documents nesnesini okur', async () => {
    const ad = `${okul}/${crypto.randomUUID()}/oku.png`;
    const eklenen = await kayit.ekle(kullanici, { kova: 'child-photos', ad, sahip: kullaniciKimligi, metadata: META });
    expect(eklenen.tamam).toBe(true);
    const bulunan = await kayit.bul(kullanici, 'child-photos', ad);
    expect(bulunan.tamam && bulunan.deger?.name).toBe(ad);

    const belge = `${okul}/children/${crypto.randomUUID()}/kimlik/b.pdf`;
    expect((await kayit.ekle(anahtarlar.servis, { kova: 'documents', ad: belge, sahip: null, metadata: META })).tamam).toBe(true);
    const okunan = await kayit.bul(kullanici, 'documents', belge);
    expect(okunan.tamam && okunan.deger?.name).toBe(belge);
    expect(okunan.tamam && okunan.deger?.owner).toBeNull();
  });

  it('M12, M14, M16: servis belirteciyle kayıt ve önekle listeleme; M15: yönetici payment-receipts nesnesini göremez', async () => {
    const klasor = `${okul}/${crypto.randomUUID()}`;
    for (const ad of [`${klasor}/a.pdf`, `${klasor}/b.pdf`, `${klasor}/alt/c.pdf`]) {
      expect((await kayit.ekle(anahtarlar.servis, { kova: 'payment-receipts', ad, sahip: null, metadata: META })).tamam).toBe(true);
    }
    const liste = await kayit.listele(anahtarlar.servis, 'payment-receipts', klasor);
    expect(liste.tamam && liste.deger.map((s) => s.name).sort()).toEqual([`${klasor}/a.pdf`, `${klasor}/alt/c.pdf`, `${klasor}/b.pdf`]);
    expect(await kayit.bul(kullanici, 'payment-receipts', `${klasor}/a.pdf`)).toEqual({ tamam: true, deger: null });
    const yonetici = await kayit.listele(kullanici, 'payment-receipts', klasor);
    expect(yonetici).toEqual({ tamam: true, deger: [] });
  });

  it('M17, M18: PostgREST üzerinden silme servis ve yönetici belirteciyle 403 42501', async () => {
    for (const belirtec of [anahtarlar.servis, kullanici]) {
      const y = await dogrudan(`/objects?bucket_id=eq.child-photos`, belirtec, {
        method: 'DELETE',
        headers: { 'content-profile': 'storage' },
      });
      expect(y.durum).toBe(403);
      expect((y.veri as { code?: string }).code).toBe('42501');
    }
  });

  it('M19: psql ile silme — özel karakterli adlar doğru silinir, başka satır silinmez', async () => {
    const klasor = `${okul}/${crypto.randomUUID()}`;
    const ozel = [
      `${klasor}/tek'tırnak.pdf`,
      `${klasor}/ters\\bölü.pdf`,
      `${klasor}/$$dolar$$.pdf`,
      `${klasor}/satır\nsonu.pdf`,
      `${klasor}/Çocuğun Öğretmeni şİ.pdf`,
      `${klasor}/'); delete from storage.objects; --.pdf`,
    ];
    const kalan = [`${klasor}/kalan.pdf`, `${klasor}/tek.pdf`];
    const kimlikler = new Map<string, string>();
    for (const ad of [...ozel, ...kalan]) {
      const s = await kayit.ekle(anahtarlar.servis, { kova: 'finance-documents', ad, sahip: null, metadata: META });
      expect(s.tamam).toBe(true);
      if (s.tamam) kimlikler.set(ad, s.deger.id);
    }
    // Aynı adlar PostgREST süzgecinden (bul, guncelle) de birebir bulunur.
    for (const ad of ozel) {
      const b = await kayit.bul(anahtarlar.servis, 'finance-documents', ad);
      expect(b.tamam && b.deger?.id).toBe(kimlikler.get(ad));
      const g = await kayit.guncelle(anahtarlar.servis, { kova: 'finance-documents', ad, sahip: null, metadata: { size: 7 } });
      expect(g.tamam && g.deger?.id).toBe(kimlikler.get(ad));
    }
    const once = await sayi('select count(*) from storage.objects;');
    const silinen = await kayit.adlarlaSil('finance-documents', ozel);
    expect(silinen.map((s) => s.name).sort()).toEqual([...ozel].sort());
    expect(silinen.every((s) => s.bucket_id === 'finance-documents' && kimlikler.get(s.name) === s.id)).toBe(true);
    expect(await sayi('select count(*) from storage.objects;')).toBe(once - ozel.length);
    for (const ad of kalan) {
      const b = await kayit.bul(anahtarlar.servis, 'finance-documents', ad);
      expect(b.tamam && b.deger?.name).toBe(ad);
    }
    // Aynı ad başka kovada silinmez; olmayan ad sıfır döner.
    expect(await kayit.adlarlaSil('documents', kalan)).toEqual([]);
    expect(await kayit.kimlikleSil('finance-documents', [kimlikler.get(kalan[0]) ?? ''])).toBe(1);
    expect(await kayit.kimlikleSil('documents', [kimlikler.get(kalan[1]) ?? ''])).toBe(0);
    expect((await kayit.bul(anahtarlar.servis, 'finance-documents', kalan[1])).tamam).toBe(true);
    await expect(kayit.kimlikleSil('finance-documents', ["x'; drop table storage.objects; --"])).rejects.toThrow();
    expect(await kayit.kimlikleSil('finance-documents', [])).toBe(0);
  });

  it('M21: yönetici storage.buckets satırı görmez; servis sekiz kovayı sınır ve tür listesiyle okur', async () => {
    const y = await dogrudan('/buckets?select=id', kullanici, { headers: { 'accept-profile': 'storage' } });
    expect(y).toEqual({ durum: 200, veri: [] });
    const kovalar = await kayit.kovalar();
    expect(kovalar.map((k) => k.id).sort()).toEqual([
      'bulletin-photos',
      'child-photos',
      'class-media',
      'documents',
      'finance-documents',
      'org-logos',
      'payment-receipts',
      'report-photos',
    ]);
    // Sınır ve tür listesi katalogdakiyle birebir (değerler migration'dan gelir, testte sabitlenmez).
    const katalog = await pg?.psql(
      "select json_agg(json_build_object('id', id, 'public', public, 'file_size_limit', file_size_limit, " +
        "'allowed_mime_types', allowed_mime_types) order by id) from storage.buckets;",
    );
    expect(katalog?.cikisKodu, katalog?.stderr).toBe(0);
    expect([...kovalar].sort((a, b) => a.id.localeCompare(b.id))).toEqual(JSON.parse(katalog?.stdout.trim() ?? '[]'));
    for (const k of kovalar) {
      expect(k.file_size_limit, k.id).toBeGreaterThan(0);
      expect(k.allowed_mime_types?.length, k.id).toBeGreaterThan(0);
    }
    expect(kovalar.find((k) => k.id === 'org-logos')?.public).toBe(true);
  });

  it('M22: yönetici belirteciyle storage.migrations 403', async () => {
    const y = await dogrudan('/migrations?select=*', kullanici, { headers: { 'accept-profile': 'storage' } });
    expect(y.durum).toBe(403);
  });

  it('1 000 satırı aşan kayıt tumu() ve listele() ile sayfalanır', async () => {
    const klasor = `${okul}/${crypto.randomUUID()}`;
    const ek = await pg?.psql(
      'insert into storage.objects (bucket_id, name, metadata) ' +
        `select 'class-media', '${klasor}/' || g || '.jpg', jsonb_build_object('size', g) from generate_series(1, 1005) g;`,
    );
    expect(ek?.cikisKodu, ek?.stderr).toBe(0);
    const toplam = await sayi('select count(*) from storage.objects;');
    const tumu = await kayit.tumu();
    expect(tumu).toHaveLength(toplam);
    expect(new Set(tumu.map((t) => t.kimlik)).size).toBe(toplam);
    const sinif = tumu.filter((t) => t.kova === 'class-media');
    expect(sinif).toHaveLength(1005);
    expect(sinif.map((t) => t.boyut).sort((a, b) => (a ?? 0) - (b ?? 0))[1004]).toBe(1005);
    const liste = await kayit.listele(anahtarlar.servis, 'class-media', klasor);
    expect(liste.tamam && liste.deger.length).toBe(1005);
  });
});
