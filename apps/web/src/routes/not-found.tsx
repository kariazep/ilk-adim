import { Link } from 'react-router';
import { SearchX } from 'lucide-react';
import { EmptyState } from '../components/ui/empty-state';
import { Button } from '../components/ui/button';
import { Logo } from '../components/brand/Logo';
import { PublicTemaDugmesi } from '../components/layout/public-tema-dugmesi';
import { URUN_ADI } from '../lib/brand';
import { ROTA_METIN } from './route-messages';

// routes/not-found.tsx — Aşama 12 Görev 14a (final triyaj #1): router.tsx'teki
// wildcard `path: '*'` rotasının ekranı. AppShell/RequireAuth/
// RequireOrg ağaçlarının TAMAMEN DIŞINDA — kura.tsx İLE AYNI gerekçe:
// bilinmeyen bir URL'e giden kullanıcı OTURUMLU ya da OTURUMSUZ olsun, AYNI
// basit ekranı görmeli; ekranın kendisi hangi guard zincirine ait olduğunu
// hiç BİLMEK ZORUNDA DEĞİL (en az müdahale — ayrı bir "oturumlu 404"/
// "oturumsuz 404" çifti GEREKMEZ). "Panele Dön" linki her zaman "/"e gider:
// RequireAuth/RequireOrg oradan itibaren doğru ekranı (Genel Durum ya da
// kapının kendi tam sayfa ekranı) çizer — bu sayfa oturum durumunu hiç
// sorgulamaz (useSession/useOrganization YOK); marka başlığı kendi kabuğundadır
// (kura.tsx emsali; Y7-7: giriş kabuğu kalktı).
// Final düzeltme turu (Aşama 12 dal-geneli inceleme F7) — `EmptyState.title`
// yalnız bir `<p>` render eder (§9.3 tasarımı bilerek böyle: sub-mesaj,
// sayfa BAŞLIĞI değil); bu sayfanın ayrı bir görünür
// h1'e AYRIŞTIRILABİLECEK ikinci bir metni yok — tek mesaj hem başlık hem
// EmptyState içeriği. Görsel tasarımı DEĞİŞTİRMEDEN gerçek bir `<h1>`
// landmark'ı eklemek için `sr-only` (button.tsx/label.tsx İLE AYNI, bu kod
// tabanında zaten kurulu Tailwind utility'si) kullanılır.
// G30 Faz 1 — v2 diline hafif çekildi: baş-harf rozeti YERİNE gerçek marka
// logosu (Logo) + sağ üstte
// PublicTemaDugmesi (B1.7). Yapı/metin/guard bağımsızlığı DEĞİŞMEDİ.
export default function NotFoundPage() {
  const { bulunamadi } = ROTA_METIN;
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-natural-surface p-4">
      <div className="flex w-full max-w-sm justify-end">
        <PublicTemaDugmesi />
      </div>
      <h1 className="sr-only">{bulunamadi.baslik}</h1>
      <div className="flex flex-col items-center gap-3">
        <Logo size={56} />
        <p className="text-body font-display font-bold text-natural-text">{URUN_ADI}</p>
      </div>
      <EmptyState
        icon={<SearchX size={32} aria-hidden />}
        title={bulunamadi.baslik}
        description={bulunamadi.aciklama}
        action={
          <Button asChild>
            <Link to="/">{bulunamadi.paneleDon}</Link>
          </Button>
        }
      />
    </div>
  );
}
