// Ağ geçidinin CORS başlıkları (Y6-4 kartı A5 "CORS"). Yalnız kökeni izinli kökenle eşleşen yanıtlara eklenir;
// kararı ağ geçidi verir, üst akışın access-control-* başlıkları düşürülür. İçe aktarmak yan etki üretmez.

const YONTEMLER = 'GET, POST, PATCH, PUT, DELETE, HEAD, OPTIONS';
const VARSAYILAN_BASLIKLAR =
  'authorization, apikey, content-type, x-client-info, prefer, range, accept-profile, content-profile';
const ACIGA_CIKAN = 'content-range, preference-applied, content-profile, location';

export function corsBasliklari(girdi: {
  izinliKoken: string;
  istenenBasliklar: string | undefined;
}): Record<string, string> {
  const istenen = girdi.istenenBasliklar;
  return {
    'Access-Control-Allow-Origin': girdi.izinliKoken,
    Vary: 'Origin',
    'Access-Control-Allow-Methods': YONTEMLER,
    'Access-Control-Allow-Headers': istenen !== undefined && istenen.trim() !== '' ? istenen : VARSAYILAN_BASLIKLAR,
    'Access-Control-Expose-Headers': ACIGA_CIKAN,
    'Access-Control-Max-Age': '600',
    'Access-Control-Allow-Private-Network': 'true',
  };
}
