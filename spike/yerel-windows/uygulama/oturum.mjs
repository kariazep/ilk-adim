// Uygulamanın yerel HS256 jeton üretimi ve doğrulaması (D5a-B). arac/jwt.mjs KULLANILAMAZ: o modül gizli
// değeri deponun sabit yolundaki dosyadan okur; paketli uygulama kendi gizlisini ilk çalıştırmada kendi veri
// kökünde üretir. Burada gizli her işleve PARAMETRE olarak verilir, hiçbir dosyadan okunmaz ve hiçbir
// çıktıya yazılmaz.
//
// PostgREST gizliyi PGRST_JWT_SECRET_IS_BASE64=false ile DÜZ dize olarak alır; bu yüzden imza anahtarı da
// gizli dizenin UTF-8 baytlarıdır.
//
// İçe aktarmak yan etki üretmez.
import crypto from 'node:crypto';
import { API_KOKENI } from './yollar.mjs';

export const ISSUER = 'supabase-yerel';

// Seed'deki demo okul sahibi (kurucu). Ürünün giriş ekranı atlanır: oturum localStorage'a tohumlanır.
export const DEMO_KULLANICI = Object.freeze({
  sub: '90000000-0000-0000-0000-000000000001',
  email: 'demo-mudur@ornek.local',
});

const KULLANICI_OMRU_SN = 8 * 3600;
const ANON_OMRU_SN = 315360000;

function kodla(nesne) {
  return Buffer.from(JSON.stringify(nesne), 'utf8').toString('base64url');
}

function imzala(gizli, imzalanacak) {
  return crypto.createHmac('sha256', gizli).update(imzalanacak, 'utf8').digest('base64url');
}

// role zorunludur. role 'authenticated' ise GoTrue gibi app_metadata ve user_metadata da eklenir.
// ek, varsayılan iddialardan SONRA eklenir ama iss, iat, exp ve role üzerine yazamaz.
export function jetonUret(gizli, { role, sub, email, aud, expSn, ek } = {}) {
  if (typeof gizli !== 'string' || gizli.length < 32) throw new Error('jetonUret: gizli en az 32 karakter olmalı');
  if (typeof role !== 'string' || role === '') throw new Error('jetonUret: role gerekli');
  if (!Number.isInteger(expSn) || expSn <= 0) throw new Error('jetonUret: expSn pozitif tam sayı olmalı');
  const simdi = Math.floor(Date.now() / 1000);
  const iddialar = { iss: ISSUER, iat: simdi, exp: simdi + expSn, role };
  if (aud !== undefined) iddialar.aud = aud;
  if (sub !== undefined) iddialar.sub = sub;
  if (email !== undefined) iddialar.email = email;
  if (role === 'authenticated') {
    iddialar.app_metadata = { provider: 'email' };
    iddialar.user_metadata = {};
  }
  if (ek !== undefined && ek !== null) {
    for (const [anahtar, deger] of Object.entries(ek)) {
      if (['iss', 'iat', 'exp', 'role'].includes(anahtar)) {
        throw new Error(`jetonUret: ek şu iddianın üzerine yazamaz: ${anahtar}`);
      }
      iddialar[anahtar] = deger;
    }
  }
  const baslik = kodla({ alg: 'HS256', typ: 'JWT' });
  const govde = kodla(iddialar);
  return `${baslik}.${govde}.${imzala(gizli, `${baslik}.${govde}`)}`;
}

// Geçerliyse iddia nesnesi, değilse null döner; ASLA fırlatmaz. Sıra: üç parça, başlıkta alg HS256, imza
// (sabit zamanlı karşılaştırma), exp. Başlık ve gövde yalnız imza doğrulandıktan sonra çözülür.
export function dogrula(token, gizli) {
  try {
    if (typeof token !== 'string' || typeof gizli !== 'string') return null;
    const parcalar = token.split('.');
    if (parcalar.length !== 3) return null;
    const [baslikMetni, govdeMetni, imzaMetni] = parcalar;
    const gelen = Buffer.from(imzaMetni, 'utf8');
    const beklenen = Buffer.from(imzala(gizli, `${baslikMetni}.${govdeMetni}`), 'utf8');
    if (gelen.length !== beklenen.length || !crypto.timingSafeEqual(gelen, beklenen)) return null;
    const baslik = JSON.parse(Buffer.from(baslikMetni, 'base64url').toString('utf8'));
    if (baslik === null || typeof baslik !== 'object' || baslik.alg !== 'HS256') return null;
    const iddialar = JSON.parse(Buffer.from(govdeMetni, 'base64url').toString('utf8'));
    if (iddialar === null || typeof iddialar !== 'object') return null;
    if (typeof iddialar.exp !== 'number' || iddialar.exp <= Math.floor(Date.now() / 1000)) return null;
    return iddialar;
  } catch {
    return null;
  }
}

// İmza DOĞRULANMADAN yalnız yük okunur (derleme çıktısına gömülü jetonların rolünü ayırt etmek için).
// Geçersiz biçimde null döner.
export function yukOku(token) {
  try {
    const parcalar = String(token).split('.');
    if (parcalar.length !== 3) return null;
    const yuk = JSON.parse(Buffer.from(parcalar[1], 'base64url').toString('utf8'));
    return yuk !== null && typeof yuk === 'object' ? yuk : null;
  } catch {
    return null;
  }
}

export function anonJetonu(gizli) {
  return jetonUret(gizli, { role: 'anon', expSn: ANON_OMRU_SN });
}

// supabase-js oturum anahtarı: sb-<ağ geçidi adresinin ilk etiketi>-auth-token (127.0.0.1 -> sb-127-auth-token).
export function oturumAnahtari() {
  return `sb-${new URL(API_KOKENI).hostname.split('.')[0]}-auth-token`;
}

// localStorage'a yazılacak oturum değeri (JSON metni) ve anahtarı. Jeton yalnız bellekte tutulur.
export function oturumDegeri(gizli) {
  const jeton = jetonUret(gizli, {
    role: 'authenticated',
    sub: DEMO_KULLANICI.sub,
    email: DEMO_KULLANICI.email,
    aud: 'authenticated',
    expSn: KULLANICI_OMRU_SN,
    ek: {
      aal: 'aal1',
      amr: [{ method: 'password', timestamp: Math.floor(Date.now() / 1000) }],
      session_id: crypto.randomUUID(),
    },
  });
  const iddialar = dogrula(jeton, gizli);
  if (iddialar === null) throw new Error('üretilen kullanıcı jetonu doğrulanamadı');
  const oturum = {
    access_token: jeton,
    token_type: 'bearer',
    expires_in: KULLANICI_OMRU_SN,
    expires_at: iddialar.exp,
    refresh_token: 'yerel-deneme',
    user: {
      id: DEMO_KULLANICI.sub,
      aud: 'authenticated',
      role: 'authenticated',
      email: DEMO_KULLANICI.email,
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: {},
      created_at: new Date(iddialar.iat * 1000).toISOString(),
      factors: [],
    },
  };
  return { anahtar: oturumAnahtari(), deger: JSON.stringify(oturum) };
}
