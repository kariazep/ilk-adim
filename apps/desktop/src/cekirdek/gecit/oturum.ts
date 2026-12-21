// Tek yöneticinin oturumu (Y6-4 kartı A5, G6; Y6-6 kartı A5 oturum dönemi).
//
// Oturum veritabanındaki `role = 'owner'` üyeliğinin kullanıcısı adına ana süreçte üretilir; arayüz parola sormaz.
// Erişim belirteci 3 600 sn ömürlüdür ve kalan ömrü 5 dk'nın altına inince yenisi üretilir. Yenileme belirteci ve
// `session_id` bir oturum DÖNEMİ boyunca DEĞİŞMEZ (iki pencere aynı belirteci taşır; döndürme birini düşürürdü).
// `sifirla()` yeni dönem açar (uygulama kilitlenince): yeni yenileme belirteci, yeni `session_id`, saklanan erişim
// belirteci atılır; `kullaniciyiDogrula` yalnız geçerli dönemin `session_id`ini taşıyan belirteci kabul eder.
// Belirteçler yalnız bellekte yaşar: diske, günlüğe ve hata mesajına yazılmaz. İçe aktarmak yan etki üretmez.
import crypto from 'node:crypto';
import type { PostgresDenetcisi } from '../surec/postgres.ts';
import { jwtDogrula, jwtImzala } from './jwt.ts';

export interface OturumKullanicisi {
  id: string;
  eposta: string;
  olusturulma: string;
}

export interface Oturum {
  access_token: string;
  refresh_token: string;
  token_type: 'bearer';
  expires_in: number;
  expires_at: number;
  user: {
    id: string;
    aud: 'authenticated';
    role: 'authenticated';
    email: string;
    app_metadata: Record<string, unknown>;
    user_metadata: Record<string, unknown>;
    created_at: string;
  };
}

export interface OturumYoneticisi {
  oturumAl(): Oturum | null;
  yenile(yenilemeBelirteci: string): Oturum | null;
  kullaniciyiDogrula(erisimBelirteci: string): Oturum['user'] | null;
  sifirla(): void;
}

const ERISIM_OMRU_SN = 3600;
const YENILEME_ESIGI_SN = 300;

// 16 rastgele bayttan sürüm 4 UUID metni.
function uuid(bayt: Buffer): string {
  const b = Buffer.from(bayt.subarray(0, 16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = b.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function esitMi(a: string, b: string): boolean {
  const ozet = (m: string): Buffer => crypto.createHash('sha256').update(m, 'utf8').digest();
  return crypto.timingSafeEqual(ozet(a), ozet(b));
}

export function oturumYoneticisi(girdi: {
  kullanici: OturumKullanicisi | null;
  jwtGizlisi: string;
  simdi?: () => number;
  rastgele?: (bayt: number) => Buffer;
}): OturumYoneticisi {
  const { kullanici, jwtGizlisi } = girdi;
  const simdi = girdi.simdi ?? Date.now;
  const rastgele = girdi.rastgele ?? crypto.randomBytes;
  if (kullanici === null) {
    return { oturumAl: () => null, yenile: () => null, kullaniciyiDogrula: () => null, sifirla: () => undefined };
  }

  let yenilemeBelirteci = rastgele(32).toString('base64url');
  let oturumKimligi = uuid(rastgele(16));
  const kullaniciOzeti: Oturum['user'] = {
    id: kullanici.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: kullanici.eposta,
    app_metadata: { provider: 'email' },
    user_metadata: {},
    created_at: kullanici.olusturulma,
  };
  let erisim: { belirtec: string; exp: number } | null = null;

  const simdiSn = (): number => Math.floor(simdi() / 1000);

  function yeniErisim(): { belirtec: string; exp: number } {
    const iat = simdiSn();
    const exp = iat + ERISIM_OMRU_SN;
    const belirtec = jwtImzala(
      {
        iss: 'ilkadim',
        aud: 'authenticated',
        role: 'authenticated',
        sub: kullaniciOzeti.id,
        email: kullaniciOzeti.email,
        iat,
        exp,
        aal: 'aal1',
        session_id: oturumKimligi,
        app_metadata: { provider: 'email' },
        user_metadata: {},
      },
      jwtGizlisi,
    );
    return { belirtec, exp };
  }

  function oturum(e: { belirtec: string; exp: number }): Oturum {
    return {
      access_token: e.belirtec,
      refresh_token: yenilemeBelirteci,
      token_type: 'bearer',
      expires_in: e.exp - simdiSn(),
      expires_at: e.exp,
      user: { ...kullaniciOzeti, app_metadata: { provider: 'email' }, user_metadata: {} },
    };
  }

  return {
    oturumAl() {
      if (erisim === null || erisim.exp - simdiSn() < YENILEME_ESIGI_SN) erisim = yeniErisim();
      return oturum(erisim);
    },
    yenile(belirtec) {
      if (typeof belirtec !== 'string' || !esitMi(belirtec, yenilemeBelirteci)) return null;
      erisim = yeniErisim();
      return oturum(erisim);
    },
    kullaniciyiDogrula(belirtec) {
      const sonuc = jwtDogrula(belirtec, jwtGizlisi, simdi);
      if (!sonuc.gecerli) return null;
      const { yuk } = sonuc;
      if (yuk.role !== 'authenticated' || yuk.aud !== 'authenticated' || yuk.sub !== kullaniciOzeti.id) return null;
      if (yuk.session_id !== oturumKimligi) return null;
      return { ...kullaniciOzeti, app_metadata: { provider: 'email' }, user_metadata: {} };
    },
    sifirla() {
      yenilemeBelirteci = rastgele(32).toString('base64url');
      oturumKimligi = uuid(rastgele(16));
      erisim = null;
    },
  };
}

const SAHIP_SORGUSU = `select coalesce(json_agg(json_build_object(
  'id', u.id, 'eposta', coalesce(u.email, ''), 'olusturulma', u.created_at)), '[]'::json)
from public.organization_members m
join auth.users u on u.id = m.user_id
where m.role = 'owner';`;

// Sahip üyeliğinin kullanıcısı; yoksa null. 1'den çok satır, psql hatası ya da okunamayan çıktı hata fırlatır
// (mesaj çıktıyı taşımaz: e-posta adresi içerebilir).
export async function sahibiOku(psql: PostgresDenetcisi['psql']): Promise<OturumKullanicisi | null> {
  const sonuc = await psql(SAHIP_SORGUSU);
  if (sonuc.cikisKodu !== 0) throw new Error(`sahip okunamadı (psql çıkış kodu ${sonuc.cikisKodu})`);
  let satirlar: unknown;
  try {
    satirlar = JSON.parse(sonuc.stdout.trim());
  } catch {
    throw new Error('sahip okunamadı (çıktı JSON değil)');
  }
  if (!Array.isArray(satirlar)) throw new Error('sahip okunamadı (çıktı dizi değil)');
  if (satirlar.length === 0) return null;
  if (satirlar.length > 1) throw new Error(`birden çok sahip üyeliği var (${satirlar.length})`);
  const satir = satirlar[0] as Record<string, unknown>;
  const { id, eposta, olusturulma } = satir ?? {};
  if (typeof id !== 'string' || typeof eposta !== 'string' || typeof olusturulma !== 'string') {
    throw new Error('sahip okunamadı (eksik alan)');
  }
  return { id, eposta, olusturulma };
}
