import { Link } from 'react-router';
import { Button } from '../../components/ui/button';
import { Logo } from '../../components/brand/Logo';
import { PublicTemaDugmesi } from '../../components/layout/public-tema-dugmesi';
import { URUN_ADI } from '../../lib/brand';
import { PlatformMetinGovdesi } from '../../features/legal/components/platform-metin-govdesi';
import { LEGAL_METIN } from '../../features/legal/messages';
import { HUKUKI_METIN_SURUMLERI, type HukukiMetinTuru } from '../../features/legal/surumler';

// routes/hukuki/metin.tsx — G108 (spec §4.7, K-G108-4). `/hukuki/aydinlatma` ve
// `/hukuki/kosullar`: HERKESE AÇIK platform hukuki metin sayfası; oturum kurulmadan da
// açılabilir. Kök düzeyde, guard'sız ve kendi kabuğunu taşır — AppShell / PageContainer
// YOK; bu yüzden başlık ham h1'dir (tests/h1-parite-guard.test.ts tam dosya istisnası).
// Y7-7 — giriş ekranı kalktı: alt bağlantı Genel Durum'a (`/`) döner.
// Gövde + işletmeci bloğu PlatformMetinGovdesi'nden gelir; sürüm
// satırı gövdede yoktur, burada başlığın altında basılır. Bu dosya metinler.ts'i
// doğrudan import ETMEZ — sayfa router'da yalnız lazy() ile yüklenir, metin kendi
// chunk'ındadır (bkz. legal-lazy-guard.test.ts).
// Gövde bu sayfada iç kaydırma kutusu OLMADAN tam akar: yükseklik sınırlı kutu
// yalnız modalın davranışıdır, sayfa ortak bileşene kendi sınıfını geçirir (Koşu D
// bulgusu 8).
// Veri / sorgu / state yok: statik sayfa. Yükleniyor durumu router'ın suspended()
// iskeletidir; boş / hata / yetkisiz durumu yoktur (içerik koda gömülü, herkese açık).
export default function HukukiMetinPage({ tur }: { tur: HukukiMetinTuru }) {
  const digerTur: HukukiMetinTuru = tur === 'platform_aydinlatma' ? 'kullanim_kosullari' : 'platform_aydinlatma';
  const digerYol = digerTur === 'platform_aydinlatma' ? '/hukuki/aydinlatma' : '/hukuki/kosullar';
  return (
    <div className="min-h-dvh bg-natural-surface">
      <header className="border-b border-natural-border-subtle bg-natural-surface-raised">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-6 py-4">
          <span className="inline-flex items-center gap-3">
            <Logo size={32} />
            <p className="text-body font-display font-bold text-natural-text">{URUN_ADI}</p>
          </span>
          <PublicTemaDugmesi />
        </div>
      </header>

      <div className="px-4 py-6 sm:px-6">
        <main className="mx-auto w-full max-w-2xl rounded-2xl border border-natural-border bg-natural-surface-raised p-6 shadow-card">
          <h1 className="text-title font-semibold text-natural-text">{LEGAL_METIN.baslik[tur]}</h1>
          <p className="mt-1 text-caption text-natural-text-muted">{LEGAL_METIN.modal.surum(HUKUKI_METIN_SURUMLERI[tur])}</p>
          <PlatformMetinGovdesi tur={tur} govdeSinifi="whitespace-pre-wrap text-body text-natural-text" />
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-natural-border-subtle pt-4">
            <Button asChild variant="ghost">
              <Link to={digerYol}>
                {LEGAL_METIN.sayfa.digerMetin}: {LEGAL_METIN.baslik[digerTur]}
              </Link>
            </Button>
            <Button asChild variant="ghost">
              <Link to="/">{LEGAL_METIN.sayfa.anaSayfa}</Link>
            </Button>
          </div>
        </main>
      </div>
    </div>
  );
}
