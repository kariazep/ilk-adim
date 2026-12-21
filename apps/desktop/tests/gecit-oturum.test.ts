// Ağ geçidinin oturum yöneticisi ve sahip okuması (Y6-4 kartı A5, G6). Saat ve rastgelelik enjekte edilir.
import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { jwtDogrula, jwtImzala } from '../src/cekirdek/gecit/jwt.ts';
import { oturumYoneticisi, sahibiOku, type OturumKullanicisi } from '../src/cekirdek/gecit/oturum.ts';
import type { PsqlSonucu } from '../src/cekirdek/surec/postgres.ts';

const GIZLI = crypto.randomBytes(36).toString('base64url');
const BASLANGIC_MS = 1_800_000_000_000;
const KULLANICI: OturumKullanicisi = {
  id: '90000000-0000-0000-0000-000000000001',
  eposta: 'yonetici@ornek.test',
  olusturulma: '2026-01-02T03:04:05.000000+00:00',
};

function saat(): { simdi: () => number; ilerlet: (sn: number) => void } {
  let ms = BASLANGIC_MS;
  return { simdi: () => ms, ilerlet: (sn) => (ms += sn * 1000) };
}

function yukOku(belirtec: string, simdi: () => number): Record<string, unknown> {
  const sonuc = jwtDogrula(belirtec, GIZLI, simdi);
  if (!sonuc.gecerli) throw new Error('belirteç doğrulanamadı');
  return sonuc.yuk;
}

describe('oturumYoneticisi', () => {
  it('kullanıcı null iken oturumAl() ve yenile() null', () => {
    const y = oturumYoneticisi({ kullanici: null, jwtGizlisi: GIZLI });
    expect(y.oturumAl()).toBeNull();
    expect(y.yenile('herhangi')).toBeNull();
    expect(y.kullaniciyiDogrula(jwtImzala({ role: 'authenticated', exp: 9e9 }, GIZLI))).toBeNull();
  });

  it('erişim belirtecinin iddiaları A5 listesiyle birebir; exp − iat 3 600; oturum alanları', () => {
    const { simdi } = saat();
    const y = oturumYoneticisi({ kullanici: KULLANICI, jwtGizlisi: GIZLI, simdi });
    const oturum = y.oturumAl();
    if (oturum === null) throw new Error('oturum yok');
    const yuk = yukOku(oturum.access_token, simdi);
    expect(Object.keys(yuk).sort()).toEqual(
      ['aal', 'app_metadata', 'aud', 'email', 'exp', 'iat', 'iss', 'role', 'session_id', 'sub', 'user_metadata'].sort(),
    );
    expect(yuk).toMatchObject({
      iss: 'ilkadim',
      aud: 'authenticated',
      role: 'authenticated',
      sub: KULLANICI.id,
      email: KULLANICI.eposta,
      iat: BASLANGIC_MS / 1000,
      aal: 'aal1',
      app_metadata: { provider: 'email' },
      user_metadata: {},
    });
    expect((yuk.exp as number) - (yuk.iat as number)).toBe(3600);
    expect(yuk.session_id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

    expect(oturum.token_type).toBe('bearer');
    expect(oturum.expires_in).toBe(3600);
    expect(oturum.expires_at).toBe(BASLANGIC_MS / 1000 + 3600);
    expect(oturum.refresh_token.length).toBeGreaterThanOrEqual(32);
    expect(oturum.user).toEqual({
      id: KULLANICI.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: KULLANICI.eposta,
      app_metadata: { provider: 'email' },
      user_metadata: {},
      created_at: KULLANICI.olusturulma,
    });
  });

  it('kalan ömür 5 dk altına inince oturumAl() yeni erişim belirteci verir; yenileme belirteci AYNI kalır', () => {
    const { simdi, ilerlet } = saat();
    const y = oturumYoneticisi({ kullanici: KULLANICI, jwtGizlisi: GIZLI, simdi });
    const ilk = y.oturumAl();
    ilerlet(3600 - 300);
    const ayni = y.oturumAl();
    expect(ayni?.access_token).toBe(ilk?.access_token);
    expect(ayni?.expires_in).toBe(300);
    ilerlet(1);
    const yeni = y.oturumAl();
    expect(yeni?.access_token).not.toBe(ilk?.access_token);
    expect(yeni?.refresh_token).toBe(ilk?.refresh_token);
    expect(yeni?.expires_in).toBe(3600);
    expect(yukOku(yeni?.access_token ?? '', simdi).session_id).toBe(yukOku(ilk?.access_token ?? '', () => BASLANGIC_MS).session_id);
  });

  it('yenile: doğru belirteçle yeni erişim belirtecili oturum, yanlış belirteçle null', () => {
    const { simdi, ilerlet } = saat();
    const y = oturumYoneticisi({ kullanici: KULLANICI, jwtGizlisi: GIZLI, simdi });
    const ilk = y.oturumAl();
    if (ilk === null) throw new Error('oturum yok');
    ilerlet(10);
    const yenilenen = y.yenile(ilk.refresh_token);
    expect(yenilenen?.access_token).not.toBe(ilk.access_token);
    expect(yenilenen?.refresh_token).toBe(ilk.refresh_token);
    expect(yenilenen?.expires_at).toBe(BASLANGIC_MS / 1000 + 10 + 3600);
    // Yenilemeden sonra oturumAl aynı (yeni) belirteci verir.
    expect(y.oturumAl()?.access_token).toBe(yenilenen?.access_token);

    for (const yanlis of ['', 'x', `${ilk.refresh_token}x`, ilk.refresh_token.slice(1), ilk.access_token]) {
      expect(y.yenile(yanlis)).toBeNull();
    }
    expect(y.yenile(undefined as unknown as string)).toBeNull();
  });

  it('rastgele kaynağı enjekte edilir: yenileme belirteci ve session_id ondan üretilir', () => {
    const { simdi } = saat();
    const istenen: number[] = [];
    const rastgele = (bayt: number): Buffer => {
      istenen.push(bayt);
      return Buffer.alloc(bayt, 7);
    };
    const a = oturumYoneticisi({ kullanici: KULLANICI, jwtGizlisi: GIZLI, simdi, rastgele }).oturumAl();
    const b = oturumYoneticisi({ kullanici: KULLANICI, jwtGizlisi: GIZLI, simdi, rastgele }).oturumAl();
    expect(istenen.length).toBeGreaterThan(0);
    expect(a?.refresh_token).toBe(b?.refresh_token);
    expect(a?.access_token).toBe(b?.access_token);
  });

  it('kullaniciyiDogrula: geçerli belirteçte kullanıcı; süresi geçmiş, anon, başka gizli ve başka kişi belirtecinde null', () => {
    const { simdi, ilerlet } = saat();
    const y = oturumYoneticisi({ kullanici: KULLANICI, jwtGizlisi: GIZLI, simdi });
    const oturum = y.oturumAl();
    if (oturum === null) throw new Error('oturum yok');
    expect(y.kullaniciyiDogrula(oturum.access_token)).toEqual(oturum.user);

    const iat = BASLANGIC_MS / 1000;
    const anon = jwtImzala({ role: 'anon', iss: 'ilkadim', iat, exp: iat + 3600 }, GIZLI);
    expect(y.kullaniciyiDogrula(anon)).toBeNull();
    const baskaKisi = jwtImzala({ ...yukOku(oturum.access_token, simdi), sub: crypto.randomUUID() }, GIZLI);
    expect(y.kullaniciyiDogrula(baskaKisi)).toBeNull();
    const baskaGizli = jwtImzala(yukOku(oturum.access_token, simdi), crypto.randomBytes(36).toString('base64url'));
    expect(y.kullaniciyiDogrula(baskaGizli)).toBeNull();
    expect(y.kullaniciyiDogrula('bozuk')).toBeNull();

    ilerlet(3600);
    expect(y.kullaniciyiDogrula(oturum.access_token)).toBeNull();
  });

  it('kullaniciyiDogrula: aynı gizli ve aynı kişi ama başka session_id taşıyan belirteçte null (dönem denetimi)', () => {
    const { simdi } = saat();
    const y = oturumYoneticisi({ kullanici: KULLANICI, jwtGizlisi: GIZLI, simdi });
    const oturum = y.oturumAl();
    if (oturum === null) throw new Error('oturum yok');
    const yuk = yukOku(oturum.access_token, simdi);
    expect(y.kullaniciyiDogrula(jwtImzala({ ...yuk, session_id: crypto.randomUUID() }, GIZLI))).toBeNull();
    const kimliksiz = { ...yuk };
    delete kimliksiz.session_id;
    expect(y.kullaniciyiDogrula(jwtImzala(kimliksiz, GIZLI))).toBeNull();
    expect(y.kullaniciyiDogrula(jwtImzala(yuk, GIZLI))).toEqual(oturum.user);
  });

  it('sifirla: eski yenileme ve erişim belirteci düşer; yeni oturum farklı refresh_token ve session_id taşır ve doğrulanır', () => {
    const { simdi } = saat();
    const y = oturumYoneticisi({ kullanici: KULLANICI, jwtGizlisi: GIZLI, simdi });
    const eski = y.oturumAl();
    if (eski === null) throw new Error('oturum yok');
    y.sifirla();
    expect(y.yenile(eski.refresh_token)).toBeNull();
    expect(y.kullaniciyiDogrula(eski.access_token)).toBeNull();
    const yeni = y.oturumAl();
    if (yeni === null) throw new Error('oturum yok');
    expect(yeni.access_token).not.toBe(eski.access_token);
    expect(yeni.refresh_token).not.toBe(eski.refresh_token);
    expect(yukOku(yeni.access_token, simdi).session_id).not.toBe(yukOku(eski.access_token, simdi).session_id);
    expect(y.kullaniciyiDogrula(yeni.access_token)).toEqual(yeni.user);
    expect(y.yenile(yeni.refresh_token)?.refresh_token).toBe(yeni.refresh_token);
  });

  it('sifirla: saklanan erişim belirteci atılır (süresi dolmamış olsa da oturumAl yenisini üretir)', () => {
    const { simdi, ilerlet } = saat();
    const y = oturumYoneticisi({ kullanici: KULLANICI, jwtGizlisi: GIZLI, simdi });
    const eski = y.oturumAl();
    ilerlet(10);
    y.sifirla();
    const yeni = y.oturumAl();
    expect(yeni?.expires_in).toBe(3600);
    expect(yeni?.expires_at).toBe(BASLANGIC_MS / 1000 + 10 + 3600);
    expect(yeni?.access_token).not.toBe(eski?.access_token);
  });

  it('sifirla: kullanıcısız yöneticide hata vermez ve etkisizdir', () => {
    const y = oturumYoneticisi({ kullanici: null, jwtGizlisi: GIZLI });
    expect(() => y.sifirla()).not.toThrow();
    expect(y.oturumAl()).toBeNull();
  });
});

describe('sahibiOku', () => {
  function sahtePsql(sonuc: PsqlSonucu, sorgular: string[] = []): (sql: string) => Promise<PsqlSonucu> {
    return async (sql) => {
      sorgular.push(sql);
      return sonuc;
    };
  }
  const satir = (kullanici: OturumKullanicisi): Record<string, string> => ({ ...kullanici });

  it('0 satır → null; sorgu sahip üyeliğini auth.users ile json_agg olarak okur', async () => {
    const sorgular: string[] = [];
    expect(await sahibiOku(sahtePsql({ cikisKodu: 0, stdout: '[]\n', stderr: '' }, sorgular))).toBeNull();
    expect(sorgular).toHaveLength(1);
    expect(sorgular[0]).toMatch(/json_agg/);
    expect(sorgular[0]).toMatch(/public\.organization_members/);
    expect(sorgular[0]).toMatch(/auth\.users/);
    expect(sorgular[0]).toMatch(/role\s*=\s*'owner'/);
  });

  it('1 satır → kullanıcı', async () => {
    const stdout = `${JSON.stringify([satir(KULLANICI)])}\n`;
    expect(await sahibiOku(sahtePsql({ cikisKodu: 0, stdout, stderr: '' }))).toEqual(KULLANICI);
  });

  it('2 satır → hata', async () => {
    const ikinci = { ...KULLANICI, id: crypto.randomUUID() };
    const stdout = JSON.stringify([satir(KULLANICI), satir(ikinci)]);
    await expect(sahibiOku(sahtePsql({ cikisKodu: 0, stdout, stderr: '' }))).rejects.toThrow();
  });

  it('psql hatası ve okunamayan çıktı → hata; mesajda çıktı (e-posta) geçmez', async () => {
    await expect(sahibiOku(sahtePsql({ cikisKodu: 3, stdout: '', stderr: 'ERROR: yok' }))).rejects.toThrow();
    const bozuk = sahibiOku(sahtePsql({ cikisKodu: 0, stdout: `{"eposta":"${KULLANICI.eposta}"`, stderr: '' }));
    await expect(bozuk).rejects.toThrow();
    const hata = await bozuk.catch((h: unknown) => h);
    expect(String((hata as Error).message)).not.toContain(KULLANICI.eposta);
    const eksikAlan = JSON.stringify([{ id: KULLANICI.id }]);
    await expect(sahibiOku(sahtePsql({ cikisKodu: 0, stdout: eksikAlan, stderr: '' }))).rejects.toThrow();
  });
});
