// Ağ geçidinin HS256 belirteçleri (Y6-4 kartı A5).
//
// PostgREST gizliyi PGRST_JWT_SECRET_IS_BASE64=false ile DÜZ dize olarak alır; imza anahtarı da gizli dizenin UTF-8
// baytlarıdır. Doğrulama hiçbir girdide fırlatmaz: sıra üç parça → başlıkta alg HS256 → imza (zaman-sabit
// karşılaştırma) → yük nesnesi → exp. Gizli ve belirteç hiçbir hata mesajına ya da günlüğe yazılmaz.
// İçe aktarmak yan etki üretmez.
import crypto from 'node:crypto';

const ANAHTAR_OMRU_SN = 10 * 365 * 24 * 3600;
const BASLIK = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' }), 'utf8').toString('base64url');

function imza(gizli: string, imzalanacak: string): Buffer {
  return crypto.createHmac('sha256', gizli).update(imzalanacak, 'utf8').digest();
}

function nesneCoz(parca: string): Record<string, unknown> | null {
  if (!/^[A-Za-z0-9_-]+$/.test(parca)) return null;
  const deger: unknown = JSON.parse(Buffer.from(parca, 'base64url').toString('utf8'));
  return deger !== null && typeof deger === 'object' && !Array.isArray(deger) ? (deger as Record<string, unknown>) : null;
}

export function jwtImzala(yuk: Record<string, unknown>, gizli: string): string {
  const govde = `${BASLIK}.${Buffer.from(JSON.stringify(yuk), 'utf8').toString('base64url')}`;
  return `${govde}.${imza(gizli, govde).toString('base64url')}`;
}

export function jwtDogrula(
  belirtec: string,
  gizli: string,
  simdi: () => number = Date.now,
): { gecerli: true; yuk: Record<string, unknown> } | { gecerli: false } {
  try {
    if (typeof belirtec !== 'string' || typeof gizli !== 'string' || gizli === '') return { gecerli: false };
    const parcalar = belirtec.split('.');
    if (parcalar.length !== 3) return { gecerli: false };
    const [baslikMetni, yukMetni, imzaMetni] = parcalar;
    const baslik = nesneCoz(baslikMetni);
    if (baslik === null || baslik.alg !== 'HS256') return { gecerli: false };
    if (!/^[A-Za-z0-9_-]+$/.test(imzaMetni)) return { gecerli: false };
    const gelen = Buffer.from(imzaMetni, 'base64url');
    const beklenen = imza(gizli, `${baslikMetni}.${yukMetni}`);
    if (gelen.length !== beklenen.length || !crypto.timingSafeEqual(gelen, beklenen)) return { gecerli: false };
    const yuk = nesneCoz(yukMetni);
    if (yuk === null) return { gecerli: false };
    if (typeof yuk.exp !== 'number' || !Number.isFinite(yuk.exp) || yuk.exp <= simdi() / 1000) return { gecerli: false };
    return { gecerli: true, yuk };
  } catch {
    return { gecerli: false };
  }
}

// O açılışın anon ve servis anahtarları (10 yıl ömürlü; ağ geçidi onları birebir karşılaştırır).
export function anahtarlariUret(girdi: { jwtGizlisi: string; simdi?: () => number }): { anon: string; servis: string } {
  const iat = Math.floor((girdi.simdi ?? Date.now)() / 1000);
  const yuk = (role: string): Record<string, unknown> => ({ role, iss: 'ilkadim', iat, exp: iat + ANAHTAR_OMRU_SN });
  return { anon: jwtImzala(yuk('anon'), girdi.jwtGizlisi), servis: jwtImzala(yuk('service_role'), girdi.jwtGizlisi) };
}
