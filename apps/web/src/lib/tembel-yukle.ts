import { lazy, type LazyExoticComponent } from 'react';

// lib/tembel-yukle.ts — G113 dalga 1 · T9. `React.lazy` ile AYNI sözleşme (router.tsx bu dosyayı
// `lazy` adıyla içe aktarır, rota tanımları değişmez); tek fark: ekran parçası indirilemezse sayfa
// bir kez yenilenir.
//
// NEDEN: yeni sürüm yayınlanınca eski sekmenin bildiği parça adları sunucudan silinmiş olur; açık
// duran sekmede başka bir ekrana geçilirken dinamik içe aktarma reddedilir ve kullanıcı boş ya da
// çökmüş bir sayfa görür. İlk hatada sayfa yenilenir (tarayıcı yeni sürümü alır). Yenilemeden sonra
// aynı parça yine indirilemezse (bayrak hâlâ yazılıdır) hata fırlatılır ve kök hata ekranı
// (routes/kok-hata.tsx) yakalar; yenileme döngüsü oluşmaz.
//
// BAYRAK (sessionStorage) BAŞARIDA SİLİNMEZ: silinseydi yenilemeden sonra BAŞKA bir parça başarıyla
// inip bayrağı temizlediğinde aynı bozuk parça tekrar yenileme tetikler ve sonsuz döngüye girerdi.
// Bayrak yalnız hatayı fırlatırken silinir: kullanıcı kök hata ekranından sayfayı elle yenilerse bir
// sonraki hata için bir otomatik yenileme hakkı yeniden doğar.
//
// sessionStorage okunamaz ya da yazılamazsa (gizli pencere, engellenmiş site verisi) yenileme
// YAPILMAZ: bayrağı saklayamayan bir yenileme döngüyü sınırlayamaz. Hata doğrudan fırlatılır.
//
// İkinci parametre yenileme işlevidir; yalnız test edilebilirlik içindir (jsdom'da
// `window.location.reload` yeniden tanımlanamaz). Üretimde varsayılan kullanılır.
const YENILEME_BAYRAGI = 'anaokulu.tembel-yenileme';

// React.lazy'nin kabul ettiği bileşen türü, kütüphanenin KENDİ kısıtından türetilir: tüm çağrı
// noktalarında (bileşen, prop'lu bileşen) çıkarım React.lazy ile birebir aynı kalır. `ComponentType<never>`
// kısıtı derlenmez (React.lazy'nin kısıtını karşılamaz); kısıtı elle yazmak da `any` gerektirirdi.
type TembelBilesen = Awaited<ReturnType<Parameters<typeof lazy>[0]>>['default'];

type YenilemeKarari = 'yenile' | 'firlat';

function yenilemeKarariVer(): YenilemeKarari {
  try {
    if (window.sessionStorage.getItem(YENILEME_BAYRAGI) !== null) {
      window.sessionStorage.removeItem(YENILEME_BAYRAGI);
      return 'firlat';
    }
    window.sessionStorage.setItem(YENILEME_BAYRAGI, '1');
    return 'yenile';
  } catch {
    return 'firlat';
  }
}

export function tembelLazy<T extends TembelBilesen>(
  yukle: () => Promise<{ default: T }>,
  yenile: () => void = () => window.location.reload(),
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await yukle();
    } catch (hata) {
      if (yenilemeKarariVer() === 'firlat') throw hata;
      yenile();
      // Sayfa yenilenirken parça "bekliyor" kalır: kök hata ekranı ve içerik açılmaz.
      return new Promise<{ default: T }>(() => {});
    }
  });
}
