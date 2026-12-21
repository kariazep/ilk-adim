import { Link, useRouteError } from 'react-router';
import { Button } from '../components/ui/button';
import { Logo } from '../components/brand/Logo';
import { PublicTemaDugmesi } from '../components/layout/public-tema-dugmesi';
import { URUN_ADI } from '../lib/brand';
import { ROTA_METIN } from './route-messages';

// routes/kok-hata.tsx — G113 dalga 1 · T9. Kök rotanın hata ekranı (router.tsx createAppRouter):
// bir ekran çizilirken hata fırlarsa ya da tembel ekran parçası indirilemezse (lib/tembel-yukle.ts
// bir kez yeniledikten sonra hâlâ başarısızsa) React Router'ın İngilizce ham hata sayfası yerine
// bu ekran görünür. AppShell'in DIŞINDA kendi tam sayfa kabuğunu taşır
// (not-found.tsx emsali); hangi kapı zincirine ait olduğunu bilmek zorunda değildir.
//
// Hata nesnesi kullanıcıya GÖSTERİLMEZ ve konsola yazılmaz (ham hata metni, kişisel veri sızıntısı
// riski): `useRouteError` yalnız bu ekranın bir hata sınırı olarak çağrıldığını belirtir. Uygulama
// hata bilgisini dışarı göndermez (otomatik hata gönderimi Y3-5b'de söküldü).
// Ekran için yalnız giriş paketinde zaten bulunan Button, Logo ve PublicTemaDugmesi kullanılır.
export function KokHataEkrani() {
  useRouteError();
  const { kokHata } = ROTA_METIN;
  return (
    <div
      data-testid="kok-hata"
      className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-natural-surface p-4"
    >
      <div className="flex w-full max-w-sm justify-end">
        <PublicTemaDugmesi />
      </div>
      <div className="flex flex-col items-center gap-3">
        <Logo size={56} />
        <p className="text-body font-display font-bold text-natural-text">{URUN_ADI}</p>
      </div>
      <div className="flex max-w-sm flex-col items-center gap-3 text-center">
        <h1 className="text-title font-bold text-natural-text">{kokHata.baslik}</h1>
        <p className="text-body text-natural-text-secondary">{kokHata.aciklama}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button variant="primary" onClick={() => window.location.reload()}>
          {kokHata.yenidenYukle}
        </Button>
        <Button variant="secondary" asChild>
          <Link to="/">{kokHata.anaSayfa}</Link>
        </Button>
      </div>
    </div>
  );
}
