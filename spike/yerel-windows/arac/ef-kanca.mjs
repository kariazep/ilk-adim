// Edge Function'ların `npm:` belirteçleri için Node çözümleme kancası (deneme D4a; D4c'de iki kök).
//
// supabase/functions/* dosyaları Deno için yazılmıştır ve paketleri `npm:<paket>@<sürüm>[/<alt yol>]`
// belirteciyle içe aktarır (ör. npm:@supabase/supabase-js@2.118.0). Node bu belirteci çözemez.
// Bu modül `module.register()` ile arac/ef-kabuk.mjs tarafından kaydedilen bir `resolve` kancasıdır:
//   - `npm:` önekini soyar ve sürümü atar: npm:@supabase/supabase-js@2.118.0 -> @supabase/supabase-js,
//     npm:ad@^1.2/alt -> ad/alt. Sürüm denetlenmez: KURULU kopya kullanılır (ağdan bir şey indirilmez).
//   - Çıplak paket adı iki kökten SIRAYLA çözülür (KOKLER; her kök parentURL olarak verilir, böylece
//     Node'un normal çözümü o kökün node_modules klasöründe arar ve paketin `exports` alanındaki ESM
//     koşulunu seçer):
//       1. apps/web/package.json'un klasörü: supabase-js ve ürünün öbür paketleri burada kuruludur.
//       2. spike/yerel-windows/package.json'un klasörü (D4c, K-YW-23): pdf-lib ve @pdf-lib/fontkit
//          yalnız deneme klasöründe kuruludur (document-pdf Edge Function'ı bunları ister). supabase-js
//          yine apps/web kopyasından çözülür: birinci kök önce denenir.
//     Birinci kökte paket yoksa (ERR_MODULE_NOT_FOUND ya da ERR_PACKAGE_PATH_NOT_EXPORTED) sıradaki kök
//     denenir; başka bir hata kodu hemen fırlatılır; hiçbir kökte yoksa İLK hata fırlatılır.
//   - `jsr:` ve `http(s):` belirteçleri açık bir hatayla reddedilir (bu denemede ağdan modül yok).
//   - Diğer her belirteç (göreli `.ts` içe aktarmaları, `node:` modülleri) olduğu gibi Node'a gider.
//
// Kanca ayrı bir iş parçacığında koşar: `Deno` global'ine ya da ortam değişkenlerine dokunmaz.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// arac -> yerel-windows -> spike -> depo kökü
const DEPO = path.resolve(import.meta.dirname, '..', '..', '..');
const WEB_PAKETI = pathToFileURL(path.join(DEPO, 'apps', 'web', 'package.json')).href;
const DENEME_PAKETI = pathToFileURL(path.join(DEPO, 'spike', 'yerel-windows', 'package.json')).href;

// Çözüm kökleri, bu sırayla denenir (sıra sabit: önce apps/web, sonra deneme klasörü).
export const KOKLER = Object.freeze([WEB_PAKETI, DENEME_PAKETI]);

// Bu kodlarda paket o kökte yoktur: sıradaki kök denenir. Başka her hata gerçek hatadır.
const SONRAKI_KOKE_GECEN_KODLAR = new Set(['ERR_MODULE_NOT_FOUND', 'ERR_PACKAGE_PATH_NOT_EXPORTED']);

// [@kapsam/]ad[@sürüm][/alt yol] -> [@kapsam/]ad[/alt yol]
const NPM_DESENI = /^(@[^/@]+\/[^/@]+|[^/@]+)(?:@[^/]+)?(\/.*)?$/;

export function npmBelirteciniCoz(belirtec) {
  const eslesme = NPM_DESENI.exec(belirtec.slice('npm:'.length));
  if (!eslesme) throw new Error(`ef-kanca: geçersiz npm belirteci: ${belirtec.slice(0, 80)}`);
  return `${eslesme[1]}${eslesme[2] ?? ''}`;
}

export async function resolve(belirtec, baglam, sonraki) {
  if (belirtec.startsWith('npm:')) {
    const ad = npmBelirteciniCoz(belirtec);
    let ilkHata = null;
    for (const kok of KOKLER) {
      try {
        return await sonraki(ad, { ...baglam, parentURL: kok });
      } catch (hata) {
        if (!SONRAKI_KOKE_GECEN_KODLAR.has(hata?.code)) throw hata;
        ilkHata ??= hata;
      }
    }
    throw ilkHata;
  }
  if (belirtec.startsWith('jsr:') || /^https?:/i.test(belirtec)) {
    throw new Error(`ef-kanca: bu belirteç türü desteklenmiyor (yalnız npm:, göreli ve node:): ${belirtec.split(':')[0]}:`);
  }
  return sonraki(belirtec, baglam);
}
