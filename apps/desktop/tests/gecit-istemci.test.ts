// Gerçek supabase-js istemcisi ağ geçidine bağlanır (Y6-4 kartı A5, P1 kabul 5). Üst akış testin açtığı sahte HTTP
// sunucusu, program kabuğu bir taklittir. Oturum arayüzdeki gibi özel bir bellek deposundan gelir.
// Dosya uçları (Y7-1 kartı P1-13): sahte üst akış `storage` profilini yardimci/sahte-depolama.ts ile karşılar (izin
// denetimi yok; o gerçek veritabanı testinde); depo gerçektir (os.tmpdir altında geçici klasör).
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dosyaDeposu } from '../src/cekirdek/dosyalar/depo.ts';
import type { Gunluk } from '../src/cekirdek/gunluk.ts';
import { gecidiBaslat, type Gecit } from '../src/cekirdek/gecit/gecit.ts';
import { anahtarlariUret } from '../src/cekirdek/gecit/jwt.ts';
import { oturumYoneticisi, type OturumYoneticisi } from '../src/cekirdek/gecit/oturum.ts';
import { sahteDepolama } from './yardimci/sahte-depolama.ts';

const GIZLI = crypto.randomBytes(36).toString('base64url');
const ANAHTARLAR = anahtarlariUret({ jwtGizlisi: GIZLI });
const KULLANICI = { id: crypto.randomUUID(), eposta: 'yonetici@ornek.test', olusturulma: '2026-01-01T00:00:00+00:00' };
const OTURUM_ANAHTARI = 'ilkadim-oturum';

const sessizGunluk: Gunluk = { bilgi: () => undefined, uyari: () => undefined, hata: () => undefined };
const MB = 1024 * 1024;
const KOVALAR = [
  { id: 'child-photos', public: false, file_size_limit: 2 * MB, allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp'] },
  { id: 'org-logos', public: true, file_size_limit: 2 * MB, allowed_mime_types: ['image/png', 'image/jpeg'] },
  { id: 'documents', public: false, file_size_limit: 10 * MB, allowed_mime_types: ['application/pdf', 'image/*'] },
];

describe('supabase-js istemcisi ağ geçidinde', () => {
  let ust: http.Server;
  let gecit: Gecit;
  let oturum: OturumYoneticisi;
  let istemci: SupabaseClient;
  let servisIstemci: SupabaseClient;
  let depoKoku = '';
  let saatKaymasi = 0;
  const ustIstekleri: Array<{ yol: string; prefer: string | undefined; yetki: string | undefined }> = [];
  const programCagrilari: Array<{ ad: string; yetki: string | null }> = [];
  const depolama = sahteDepolama(KOVALAR);

  beforeAll(async () => {
    ust = http.createServer((istek, yanit) => {
      const parcalar: Buffer[] = [];
      istek.on('data', (p: Buffer) => parcalar.push(p));
      istek.on('end', () => {
        if (depolama.isle(istek, Buffer.concat(parcalar).toString('utf8'), yanit)) return;
        ustYaniti(istek, yanit);
      });
    });
    const ustYaniti = (istek: http.IncomingMessage, yanit: http.ServerResponse): void => {
      ustIstekleri.push({
        yol: istek.url ?? '',
        prefer: istek.headers.prefer as string | undefined,
        yetki: istek.headers.authorization,
      });
      yanit.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'content-range': '0-1/42' });
      yanit.end('[{"id":1},{"id":2}]');
    };
    await new Promise<void>((coz) => ust.listen({ host: '127.0.0.1', port: 0 }, () => coz()));
    depoKoku = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-istemci-'));

    oturum = oturumYoneticisi({ kullanici: KULLANICI, jwtGizlisi: GIZLI, simdi: () => Date.now() + saatKaymasi });
    gecit = await gecidiBaslat({
      tercihPort: 0,
      izinliKoken: 'app://ilkadim',
      postgrestPortu: (ust.address() as net.AddressInfo).port,
      anahtarlar: ANAHTARLAR,
      oturum,
      efCagir: async (ad, istek) => {
        programCagrilari.push({ ad, yetki: istek.headers.get('authorization') });
        return Response.json({ merhaba: 'dünya' });
      },
      gunluk: sessizGunluk,
      acikMi: () => true,
      saglikKilitliMi: () => false,
      dosyalar: { depo: dosyaDeposu({ dosyalarDizini: depoKoku }), psql: depolama.psql },
    });
    // Sunucu programlarının istemcisi gibi: servis anahtarı, oturum yok, Origin yok.
    servisIstemci = createClient(gecit.adres, ANAHTARLAR.servis, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    // Arayüzün bellek deposu: oturum anahtarı ilk okunuşta ana süreçten (burada oturumAl) gelir.
    const bellek = new Map<string, string>();
    const depo = {
      getItem: async (anahtar: string): Promise<string | null> => {
        if (bellek.has(anahtar)) return bellek.get(anahtar) ?? null;
        if (anahtar !== OTURUM_ANAHTARI) return null;
        const o = oturum.oturumAl();
        if (o === null) return null;
        const metin = JSON.stringify(o);
        bellek.set(anahtar, metin);
        return metin;
      },
      setItem: async (anahtar: string, deger: string): Promise<void> => {
        bellek.set(anahtar, deger);
      },
      removeItem: async (anahtar: string): Promise<void> => {
        bellek.delete(anahtar);
      },
    };
    istemci = createClient(gecit.adres, ANAHTARLAR.anon, {
      auth: { storage: depo, storageKey: OTURUM_ANAHTARI, detectSessionInUrl: false, autoRefreshToken: false },
    });
  });

  afterAll(async () => {
    await istemci?.auth.stopAutoRefresh();
    await gecit?.kapat();
    await new Promise<void>((coz) => {
      if (ust === undefined) coz();
      else {
        ust.close(() => coz());
        ust.closeAllConnections();
      }
    });
    if (depoKoku !== '') fs.rmSync(depoKoku, { recursive: true, force: true });
  });

  it('auth.getSession() köprünün oturumunu verir', async () => {
    const { data, error } = await istemci.auth.getSession();
    expect(error).toBeNull();
    expect(data.session?.user.id).toBe(KULLANICI.id);
    expect(data.session?.access_token).toBe(oturum.oturumAl()?.access_token);
  });

  it('auth.getUser() kullanıcıyı ağ geçidinden doğrulayarak verir', async () => {
    const { data, error } = await istemci.auth.getUser();
    expect(error).toBeNull();
    expect(data.user?.id).toBe(KULLANICI.id);
    expect(data.user?.email).toBe(KULLANICI.eposta);
  });

  it("from('x').select('*', { count: 'exact' }) sahte üst akışın sayısını okur; istek oturum belirteciyle gider", async () => {
    const { data, count, error } = await istemci.from('x').select('*', { count: 'exact' });
    expect(error).toBeNull();
    expect(count).toBe(42);
    expect(data).toEqual([{ id: 1 }, { id: 2 }]);
    const son = ustIstekleri.at(-1);
    expect(son?.yol).toBe('/x?select=*');
    expect(son?.prefer).toContain('count=exact');
    expect(son?.yetki).toBe(`Bearer ${oturum.oturumAl()?.access_token}`);
  });

  it("functions.invoke('a') kabuk taklidinin yanıtını alır", async () => {
    const { data, error } = await istemci.functions.invoke('a', { body: { action: 'list' } });
    expect(error).toBeNull();
    expect(data).toEqual({ merhaba: 'dünya' });
    expect(programCagrilari.at(-1)).toEqual({ ad: 'a', yetki: `Bearer ${oturum.oturumAl()?.access_token}` });
  });

  it('auth.refreshSession() yeni erişim belirteci getirir; yenileme belirteci aynı kalır', async () => {
    const onceki = (await istemci.auth.getSession()).data.session;
    saatKaymasi += 10_000;
    const { data, error } = await istemci.auth.refreshSession();
    expect(error).toBeNull();
    expect(data.session?.access_token).toBeTruthy();
    expect(data.session?.access_token).not.toBe(onceki?.access_token);
    expect(data.session?.refresh_token).toBe(onceki?.refresh_token);
    expect(oturum.kullaniciyiDogrula(data.session?.access_token ?? '')?.id).toBe(KULLANICI.id);
    expect((await istemci.auth.getSession()).data.session?.access_token).toBe(data.session?.access_token);
  });

  describe('storage (Y7-1 P1-13)', () => {
    const OKUL = crypto.randomUUID();
    const klasor = `${OKUL}/${crypto.randomUUID()}`;
    const foto = `${klasor}/Çocuk foto.png`;
    const fotoBayt = crypto.randomBytes(200);

    it('upload: data { path, id, fullPath }; sahip oturum kullanıcısı', async () => {
      const { data, error } = await istemci.storage
        .from('child-photos')
        .upload(foto, new Blob([fotoBayt], { type: 'image/png' }), { cacheControl: '3600', upsert: false });
      expect(error).toBeNull();
      expect(data?.path).toBe(foto);
      expect(data?.fullPath).toBe(`child-photos/${foto}`);
      expect(data?.id).toMatch(/^[0-9a-f-]{36}$/);
      const satir = depolama.satirlar.find((s) => s.name === foto);
      expect(satir?.owner).toBe(KULLANICI.id);
      expect(satir?.metadata).toMatchObject({ size: 200, mimetype: 'image/png', cacheControl: 'max-age=3600' });
    });

    it('download: data Blob, baytlar aynı', async () => {
      const { data, error } = await istemci.storage.from('child-photos').download(foto);
      expect(error).toBeNull();
      expect(Buffer.from(await (data as Blob).arrayBuffer()).equals(fotoBayt)).toBe(true);
    });

    it('createSignedUrl + fetch: 200 ve aynı baytlar; Range bytes=0-31 → 206, 32 bayt (programların imza denetimi)', async () => {
      const { data, error } = await istemci.storage.from('child-photos').createSignedUrl(foto, 60);
      expect(error).toBeNull();
      expect(data?.signedUrl.startsWith(`${gecit.adres}/storage/v1/object/sign/child-photos/`)).toBe(true);
      const tam = await fetch(data?.signedUrl ?? '');
      expect(tam.status).toBe(200);
      expect(Buffer.from(await tam.arrayBuffer()).equals(fotoBayt)).toBe(true);
      const parca = await fetch(data?.signedUrl ?? '', { headers: { Range: 'bytes=0-31' } });
      expect(parca.status).toBe(206);
      expect(Buffer.from(await parca.arrayBuffer()).equals(fotoBayt.subarray(0, 32))).toBe(true);
      const indir = await istemci.storage.from('child-photos').createSignedUrl(foto, 60, { download: 'Türkçe ad.png' });
      const ek = await fetch(indir.data?.signedUrl ?? '');
      expect(ek.headers.get('content-disposition')).toBe("attachment; filename*=UTF-8''T%C3%BCrk%C3%A7e%20ad.png");
    });

    it('getPublicUrl + fetch: org-logos 200', async () => {
      const logo = `${OKUL}/logo.png`;
      const yukle = await istemci.storage.from('org-logos').upload(logo, new Blob([Buffer.from('LOGO')], { type: 'image/png' }), { upsert: true });
      expect(yukle.error).toBeNull();
      const { data } = istemci.storage.from('org-logos').getPublicUrl(logo);
      expect(data.publicUrl).toBe(`${gecit.adres}/storage/v1/object/public/org-logos/${logo}`);
      const y = await fetch(data.publicUrl);
      expect(y.status).toBe(200);
      expect(await y.text()).toBe('LOGO');
    });

    it('createSignedUploadUrl (servis) + uploadToSignedUrl: data { signedUrl, token, path } ve { path, fullPath }', async () => {
      const belge = `${OKUL}/children/${crypto.randomUUID()}/kimlik/belge.pdf`;
      const adres = await servisIstemci.storage.from('documents').createSignedUploadUrl(belge);
      expect(adres.error).toBeNull();
      expect(adres.data?.path).toBe(belge);
      expect(adres.data?.token).toBeTruthy();
      expect(adres.data?.signedUrl.startsWith(`${gecit.adres}/storage/v1/object/upload/sign/documents/`)).toBe(true);
      const pdf = Buffer.from('%PDF-1.4 imzalı yükleme');
      const { data, error } = await istemci.storage
        .from('documents')
        .uploadToSignedUrl(belge, adres.data?.token ?? '', new Blob([pdf], { type: 'application/pdf' }));
      expect(error).toBeNull();
      expect(data?.path).toBe(belge);
      expect(data?.fullPath).toBe(`documents/${belge}`);
      const indir = await servisIstemci.storage.from('documents').download(belge);
      expect(Buffer.from(await (indir.data as Blob).arrayBuffer()).equals(pdf)).toBe(true);
    });

    it("list(klasör, { search }): programların kullandığı biçim — ad ve metadata.size", async () => {
      const ikinci = await istemci.storage.from('child-photos').upload(`${klasor}/baska.png`, new Blob([Buffer.from('b')], { type: 'image/png' }));
      expect(ikinci.error).toBeNull();
      const { data, error } = await servisIstemci.storage.from('child-photos').list(klasor, { search: 'Çocuk' });
      expect(error).toBeNull();
      expect(data?.map((f) => f.name)).toEqual(['Çocuk foto.png']);
      const bulunan = data?.find((f) => f.name === 'Çocuk foto.png');
      expect((bulunan?.metadata as { size?: number } | null)?.size).toBe(200);
      const hepsi = await istemci.storage.from('child-photos').list(klasor);
      expect(hepsi.data?.map((f) => f.name)).toEqual(['baska.png', 'Çocuk foto.png']);
    });

    it('remove (servis): data silinen nesneler; dosya ve kayıt gider', async () => {
      const { data, error } = await servisIstemci.storage.from('child-photos').remove([foto]);
      expect(error).toBeNull();
      expect(data?.map((d) => d.name)).toEqual([foto]);
      expect(depolama.satirlar.some((s) => s.name === foto)).toBe(false);
      const sonra = await istemci.storage.from('child-photos').download(foto);
      expect(sonra.data).toBeNull();
      expect(sonra.error).not.toBeNull();
    });
  });
});
