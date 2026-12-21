// Ağ geçidi sağlık kapısı (Y6-7 kartı A2, G5; Y7-1 kartı G14 dosya kapısı) — saf işlevler; Electron ve ağ ithali yok.
// Disk şifrelemesi açık değilken ağ geçidi `saglikIstegiMi`nin "sağlık isteği" dediği her /rest/v1 isteğini
// PostgREST'e göndermeden, `saglikDosyasiMi`nin "sağlık taraması" dediği nesnenin okuma ve yükleme isteklerini dosya
// deposuna ve kayda dokunmadan reddeder.
//
// Sağlık isteği (yöntemden bağımsız; `yol` /rest/v1 sonrasıdır):
//   · yolun ilk parçası iki sağlık tablosundan birinin adını İÇERİYOR;
//   · /rpc/<beş salt sağlık işlevinden biri>;
//   · `select` değeri ya da herhangi bir sorgu anahtarı iki tablodan birinin adını İÇERİYOR (gömülü kaynak, ona
//     süzgeç ve yabancı anahtar kısıtı adıyla gömme, ör. `child_health_profiles_child_id_fkey`; katalog bekçisi
//     kısıt adlarının tablo adını içerdiğini ölçer). Fazla kilitlemek zararsızdır;
//   · /rpc/get_registration_form_data: gövde çözülemiyorsa (JSON nesnesi değilse) ya da gövdede veya sorgu değerinde
//     `ogrenci-bilgi-formu` geçiyorsa (işlev sağlık alanını yalnız bu formda döndürür).
// Karşılaştırma kapalı devredir: yol yüzde kodlamasından çözülür (çözülemiyorsa sağlık isteği sayılır), büyük / küçük
// harf ve boş yol parçaları yok sayılır; gövdedeki JSON \u kaçışları açılarak aranır.
export const SAGLIK_TABLOLARI: readonly string[] = ['child_health_profiles', 'medication_logs'];
export const SAGLIK_ISLEVLERI: readonly string[] = [
  'get_child_health_summary',
  'get_org_health_roster',
  'save_health_profile',
  'log_medication',
  'log_health_export',
];

const KARMA_ISLEV = 'get_registration_form_data';
const SAGLIKLI_FORM = 'ogrenci-bilgi-formu';
const ISLEVLER = new Set(SAGLIK_ISLEVLERI);

function tabloAnarMi(metin: string): boolean {
  const kucuk = metin.toLowerCase();
  return SAGLIK_TABLOLARI.some((tablo) => kucuk.includes(tablo));
}

// JSON \uXXXX kaçışları açılır, küçük harfe çevrilir; form adı geçiyor mu.
function formAnarMi(metin: string): boolean {
  const acik = metin.replace(/\\u([0-9a-fA-F]{4})/g, (_, kod: string) => String.fromCharCode(parseInt(kod, 16)));
  return acik.toLowerCase().includes(SAGLIKLI_FORM);
}

function formGovdesiSaglikliMi(govde: Buffer): boolean {
  const metin = govde.toString('utf8');
  let cozulen: unknown;
  try {
    cozulen = JSON.parse(metin);
  } catch {
    return true;
  }
  if (cozulen === null || typeof cozulen !== 'object' || Array.isArray(cozulen)) return true;
  return formAnarMi(metin);
}

// Dosya kapısı (Y7-1 kartı G14): `documents` kovasında adı `<bölüm>/children/<bölüm>/<tür>/…` kalıbına uyan ve türü
// iki sağlık türünden biri olan nesne sağlık taramasıdır. Karşılaştırma büyük / küçük harf duyarsızdır (fazla kilitlemek
// zararsızdır). Tür listesi sunucu programının `RIZA_GEREKEN_TURLER` ve arayüzün `SAGLIK_RIZASI_TURLERI` kümesiyle
// aynıdır (bekçi: saglik-katalog-bekcisi.test.ts).
export const SAGLIK_DOSYA_TURLERI: readonly string[] = ['asi-karti', 'ram-heyet-raporu'];
const SAGLIK_KOVASI = 'documents';

export function saglikDosyasiMi(girdi: { kova: string; ad: string }): boolean {
  if (girdi.kova !== SAGLIK_KOVASI) return false;
  const parcalar = girdi.ad.toLowerCase().split('/');
  return parcalar.length >= 4 && parcalar[1] === 'children' && SAGLIK_DOSYA_TURLERI.includes(parcalar[3]);
}

export function saglikIstegiMi(girdi: { yol: string; sorgu: string; govde: Buffer | null }): boolean {
  let yol: string;
  try {
    yol = decodeURIComponent(girdi.yol).toLowerCase();
  } catch {
    return true;
  }
  const parcalar = yol.split('/').filter((p) => p !== '');
  if (parcalar.length > 0 && tabloAnarMi(parcalar[0])) return true;
  const rpc = parcalar[0] === 'rpc' ? (parcalar[1] ?? null) : null;
  if (rpc !== null && ISLEVLER.has(rpc)) return true;

  const sorgu = new URLSearchParams(girdi.sorgu.startsWith('?') ? girdi.sorgu.slice(1) : girdi.sorgu);
  for (const [anahtar, deger] of sorgu) {
    if (tabloAnarMi(anahtar)) return true;
    if (anahtar.trim().toLowerCase() === 'select' && tabloAnarMi(deger)) return true;
  }

  if (rpc === KARMA_ISLEV) {
    for (const deger of sorgu.values()) if (formAnarMi(deger)) return true;
    if (girdi.govde !== null && girdi.govde.length > 0 && formGovdesiSaglikliMi(girdi.govde)) return true;
  }
  return false;
}
