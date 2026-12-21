// Yerel HS256 JWT üretimi ve doğrulaması (deneme D3-B).
//
// Supabase yerel yığınında GoTrue, kullanıcı jetonlarını ve anon / service_role
// anahtarlarını aynı HS256 gizliyle imzalar; PostgREST (PGRST_JWT_SECRET) ve ağ geçidi
// (arac/gecit.mjs) aynı gizliyi kullanır. Bu denemede GoTrue yoktur: jetonları bu modül
// üretir. Gizli değer veri/.jwt-gizli dosyasındadır; yalnız bellekte okunur, hiçbir
// çıktıya, günlüğe ya da dosyaya yazılmaz. PostgREST gizliyi
// PGRST_JWT_SECRET_IS_BASE64=false ile DÜZ dize olarak alır; bu yüzden imza anahtarı da
// dosya içeriğinin (kırpılmış) UTF-8 baytlarıdır.
//
// uret ve kullanici isteğe bağlı bir `ek` iddialar nesnesi alır (GoTrue'nun aal, amr ve
// session_id iddiaları için, D4a-B); ek iss, iat, exp ve role üzerine yazamaz. Komut satırı
// ek göndermez.
//
// İçe aktarmak yan etki üretmez: dosya okunmaz, süreç başlatılmaz.
//
// Komut satırı (spike/yerel-windows klasöründen):
//   node arac/jwt.mjs anon
//   node arac/jwt.mjs servis
//   node arac/jwt.mjs kullanici <sub> <email>
// Çıktı TEK satırdır: jetonun ilk 10 karakteri, bir üç nokta ve iddia özeti. Tam jeton ve
// gizli değer basılmaz. Argümansız ya da bilinmeyen komut: kullanım stderr'e, çıkış 2.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { VERI } from './pg-ortak.mjs';

export const JWT_GIZLI_DOSYASI = path.join(VERI, '.jwt-gizli');
export const ISSUER = 'supabase-yerel';

const VARSAYILAN_OMUR_SN = 3600;
const EN_KISA_GIZLI = 32;

let gizliOnbellek = null;

// Dosyanın kırpılmış içeriği; ilk okumada önbelleğe alınır. Hata iletisi değeri ya da
// uzunluğunu içermez.
export function gizliOku() {
  if (gizliOnbellek === null) {
    const okunan = fs.readFileSync(JWT_GIZLI_DOSYASI, 'utf8').trim();
    if (okunan.length < EN_KISA_GIZLI) {
      throw new Error(`JWT gizlisi en az ${EN_KISA_GIZLI} karakter olmalı (PostgREST koşulu)`);
    }
    gizliOnbellek = okunan;
  }
  return gizliOnbellek;
}

function kodla(nesne) {
  return Buffer.from(JSON.stringify(nesne), 'utf8').toString('base64url');
}

function imzala(imzalanacak) {
  return crypto.createHmac('sha256', gizliOku()).update(imzalanacak, 'utf8').digest('base64url');
}

// Düz nesne: Object.prototype ya da null prototip. Dizi, sınıf örneği ve ilkel değerler değildir.
function duzNesneMi(deger) {
  if (deger === null || typeof deger !== 'object') return false;
  const prototip = Object.getPrototypeOf(deger);
  return prototip === Object.prototype || prototip === null;
}

// ek ile ÜZERİNE YAZILAMAYAN iddialar: imzalayanı, zamanı ve rolü belirleyenler.
const KORUNAN_IDDIALAR = new Set(['iss', 'iat', 'exp', 'role']);

// role zorunludur. sub, email ve aud verilirse iddialara girer; role 'authenticated' ise
// GoTrue gibi app_metadata ve user_metadata da eklenir. iat ve exp saniye cinsindendir.
//
// ek (isteğe bağlı) düz bir nesnedir; anahtarları varsayılan iddialardan SONRA eklenir (GoTrue'nun
// aal, amr ve session_id iddiaları gibi). iss, iat, exp ve role üzerine YAZILAMAZ: bu anahtarlardan
// birini taşıyan ek açık bir hatayla reddedilir. ek verilmezse (undefined ya da null) çıktı, ek'siz
// çağrıyla birebir aynı biçimdedir.
export function uret({ role, sub, email, aud, expSn = VARSAYILAN_OMUR_SN, ek } = {}) {
  if (typeof role !== 'string' || role === '') throw new Error('uret: role gerekli');
  if (!Number.isInteger(expSn) || expSn <= 0) throw new Error('uret: expSn pozitif tam sayı olmalı');
  const ekVar = ek !== undefined && ek !== null;
  if (ekVar && !duzNesneMi(ek)) throw new Error('uret: ek düz nesne olmalı');
  if (ekVar) {
    const yasakli = Object.keys(ek).filter((anahtar) => KORUNAN_IDDIALAR.has(anahtar));
    if (yasakli.length > 0) {
      throw new Error(`uret: ek şu iddiaların üzerine yazamaz: ${yasakli.join(', ')}`);
    }
  }
  const simdi = Math.floor(Date.now() / 1000);
  const iddialar = { iss: ISSUER, iat: simdi, exp: simdi + expSn, role };
  if (aud !== undefined) iddialar.aud = aud;
  if (sub !== undefined) iddialar.sub = sub;
  if (email !== undefined) iddialar.email = email;
  if (role === 'authenticated') {
    iddialar.app_metadata = { provider: 'email' };
    iddialar.user_metadata = {};
  }
  if (ekVar) {
    for (const [anahtar, deger] of Object.entries(ek)) iddialar[anahtar] = deger;
  }
  const baslik = kodla({ alg: 'HS256', typ: 'JWT' });
  const govde = kodla(iddialar);
  return `${baslik}.${govde}.${imzala(`${baslik}.${govde}`)}`;
}

// Geçerliyse iddia nesnesi, değilse null döner; ASLA fırlatmaz. Sıra: üç parça, başlıkta
// alg HS256, imza (sabit zamanlı karşılaştırma), exp. İmza, beklenen imzanın kanonik
// base64url metniyle karşılaştırılır: sondaki kullanılmayan bitleri değiştirilmiş
// (aynı baytlara çözülen) imza da reddedilir. Başlık ve gövde yalnız imza doğrulandıktan
// sonra çözülür.
export function dogrula(token) {
  try {
    if (typeof token !== 'string') return null;
    const parcalar = token.split('.');
    if (parcalar.length !== 3) return null;
    const [baslikMetni, govdeMetni, imzaMetni] = parcalar;
    const gelen = Buffer.from(imzaMetni, 'utf8');
    const beklenen = Buffer.from(imzala(`${baslikMetni}.${govdeMetni}`), 'utf8');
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

export function anon(expSn) {
  return uret({ role: 'anon', expSn });
}

export function servis(expSn) {
  return uret({ role: 'service_role', expSn });
}

export function kullanici(sub, email, expSn, ek) {
  return uret({ role: 'authenticated', sub, email, aud: 'authenticated', expSn, ek });
}

function kullanimYaz() {
  console.error('Kullanım: node arac/jwt.mjs anon | servis | kullanici <sub> <email>');
}

// Çıkış kodunu döndürür.
function main(argumanlar) {
  const [komut, ...geri] = argumanlar;
  let token;
  if (komut === 'anon' && geri.length === 0) {
    token = anon();
  } else if (komut === 'servis' && geri.length === 0) {
    token = servis();
  } else if (komut === 'kullanici' && geri.length === 2 && geri[0] !== '' && geri[1] !== '') {
    token = kullanici(geri[0], geri[1]);
  } else {
    kullanimYaz();
    return 2;
  }
  const iddialar = dogrula(token);
  if (iddialar === null) throw new Error('üretilen jeton doğrulanamadı');
  const exp = new Date(iddialar.exp * 1000).toISOString();
  console.log(
    `${token.slice(0, 10)}… role=${iddialar.role} sub=${iddialar.sub ?? '-'} email=${iddialar.email ?? '-'} exp=${exp}`,
  );
  return 0;
}

if (import.meta.main) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (hata) {
    console.error(`HATA: ${hata.message}`);
    process.exitCode = 1;
  }
}
