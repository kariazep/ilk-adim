import { forwardRef, lazy, Suspense, useEffect, useState } from 'react';
import type * as React from 'react';
import { Outlet, ScrollRestoration, type Location } from 'react-router';
import { TooltipProvider } from '../ui/tooltip';
import { Toaster } from '../ui/toast';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';
import { cn } from '../../lib/cn';
import { useOrganization } from '../../hooks/use-organization';
import { useSidebar } from '../../hooks/use-sidebar';
import { KabukBaglami, useKabukBilgisi } from '../../hooks/use-document-title';
import { LAYOUT_METIN } from './messages';
import { DiskSifrelemeBildirimi } from '../../features/masaustu/disk-sifreleme-bildirimi';
import { GuncellemeBildirimi } from '../../features/masaustu/guncelleme-bildirimi';
import { ImhaBildirimi } from '../../features/masaustu/imha-bildirimi';
import { YedekBildirimi } from '../../features/masaustu/yedek-bildirimi';
// G73-A — okul tarafı komut kutusu (⌘K/Ctrl+K). Giriş paketi bütçesi:
// YALNIZ `React.lazy` ile bağlanır (statik import YASAK, plan "yasaklar").
const KomutKutusuLazy = lazy(() => import('./komut-kutusu'));

// G113 dalga 1 (T9, §12 S13) — belge kaydırma konumunun anahtarı yalnız pathname'dir (arama ya da
// hash değişimi, ör. sekme geçişi, konumu yeni sayfa saymaz). Modül düzeyinde sabit kimlik:
// ScrollRestoration, işlev kimliği değişince kaydırma kaydını her AppShell çiziminde yeniden kurardı.
const kaydirmaAnahtari = (konum: Location) => konum.pathname;

// teknik-mimari.md §10.1 — uygulama iskeleti: masaüstünde solda sabit
// Sidebar (`w-64`, `lg:` altında gizli — Topbar'daki Sheet devralır), sağda
// Topbar + <Outlet/> içerik alanı. <Toaster/> burada
// KALICI TEK mount (§9.3) — /dev/showcase kendi yerel örneğini AYRI, AppShell
// ağacının DIŞINDAKİ top-level rotada mount ediyor (main.tsx), bu yüzden çift
// mount OLUŞMAZ (Görev 14 brief — çift-mount kontrolü, rapora işlenir).
//
// Aşama 16 Dalga 0 Görev 4 — İlkadım kabuk davranışı: masaüstü Sidebar artık
// Topbar'daki YENİ menü düğmesiyle TAM gizlenebilir (`lg:w-0 overflow-hidden`
// — ikon-only DEĞİL). Tercih `useSidebar()` (localStorage `anaokulu_sidebar_
// gizli`) burada tutulur, `gizli`/`degistir` Topbar'a prop olarak geçirilir
// (mobil Sheet düğmesi KORUNDU, bu YENİ düğme yalnız masaüstünde görünür).
export const AppShell = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => {
    const { gizli, degistir } = useSidebar();
    const { organization } = useOrganization();
    // G113 dalga 1 (T9) — kabuk bilgisi: PageContainer belge başlığına okul adını ekler ve ilk yol
    // segmenti değişince sayfa başlığına odaklanır (hooks/use-document-title.ts). Önceki segment
    // ref'i burada durur: sayfalar her rotada yeniden kurulduğundan sayfa düzeyinde tutulamaz.
    const kabuk = useKabukBilgisi(organization?.organization.name ?? null);
    // G73-A — komut kutusu açma durumu + Ctrl/⌘+K kısayolu (`handleKeyDown`
    // dinleyicisi — yalnız `e.key.toLowerCase() === 'k'`, Türkçe klavyede
    // Shift'siz 'k' de yakalanır).
    const [aramaAcik, setAramaAcik] = useState(false);
    useEffect(() => {
      function handleKeyDown(e: KeyboardEvent) {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          setAramaAcik(true);
        }
      }
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);
    return (
      <KabukBaglami.Provider value={kabuk}>
        <TooltipProvider>
          <div ref={ref} className={cn('flex min-h-dvh bg-natural-surface', className)} {...props}>
            {/* G93-E (Görev B1, WCAG 2.4.1) — atlama bağlantısı: kök div'in İLK
                çocuğu, normalde ekran-dışı (`sr-only`), ilk Tab'da görünür
                olur ve `main`e (aşağıda `id="icerik"`) odaklanır. Ham <a> —
                react-router `Link` DEĞİL: aynı sayfa içi çapa (`#icerik`),
                istemci-taraflı yönlendirme gerekmez. */}
            <a
              href="#icerik"
              className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-natural-surface-raised focus:px-4 focus:py-2 focus:text-body focus:text-natural-text focus:outline-2 focus:outline-natural-accent"
            >
              {LAYOUT_METIN.menu.atla}
            </a>
            {/* Düzeltme turu 1 (kontrolör canlı Chromium incelemesi — Important,
                WCAG 2.4.3/2.4.7): `lg:w-0 overflow-hidden` yalnız BOYAMAYI
                kırpar — içindeki Sidebar kendi `w-64`'ünü koruduğundan
                linkler/düğmeler DOM'da ve tab sırasında KALIRDI, sighted-
                klavye kullanıcısı sidebar'ı gizleyip Tab'a basınca odak
                görünmez öğelere kaybolurdu (mobil Sheet bu sorunu yaşamıyor —
                Radix kapalıyken navı DOM'dan tamamen çıkarıyor). `inert`
                (React 19) hem odağı hem pointer'ı hem erişilebilirlik ağacını
                TEK prop'ta kapatır — `inert={false}` attribute'u hiç basmaz.

                G113 dalga 1 (T9, K-G113-12 a — kullanıcı kararı 2026-10-21): yalnız masaüstünde
                (`lg:`) kenar çubuğu yapışkandır — uzun listede sayfa sonuna inildiğinde menü
                ekran dışında kalmaz. Üst çubuk DEĞİŞMEZ. Sidebar nav'ı `h-full` olduğundan
                kendi içindeki liste kayar (`overflow-y-auto` yalnız güvence). */}
            <aside
              inert={gizli}
              className={cn(
                'hidden shrink-0 overflow-hidden transition-all duration-300 ease-in-out lg:block',
                'lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto',
                gizli ? 'lg:w-0' : 'lg:w-64',
              )}
            >
              <Sidebar />
            </aside>
            <div className="flex min-w-0 flex-1 flex-col">
              <Topbar gizli={gizli} degistir={degistir} onAramaAc={() => setAramaAcik(true)} />
              {/* G113 dalga 1 (T9, §12 S13) — belge kaydırması: anahtar yalnız pathname
                  (`kaydirmaAnahtari`). Data router gerektirir (RouterProvider); çıktısı
                  yoktur, `main` kaydırma kabı DEĞİLDİR (belge kayar). */}
              <ScrollRestoration getKey={kaydirmaAnahtari} />
              {/* Y6-7 (K-Y6-23) — disk şifrelemesi uyarı şeridi: içerik alanının üstünde, her ekranda;
                  kapatılamaz, köprü yoksa ya da şifreleme açıkken hiç çizilmez. */}
              <DiskSifrelemeBildirimi />
              {/* Y7-3 (G13) — bekleyen imha şeridi: yalnız masaüstünde, onay bekleyen kayıt varken. */}
              <ImhaBildirimi />
              {/* Y8-3 (G14) — yedek uyarı şeridi: yalnız ana süreç bir uyarı verdiğinde (tek şerit, öncelikli olanı). */}
              <YedekBildirimi />
              {/* Y8-5 (G14) — güncelleme şeridi: yalnız yeni sürüm indirilip kurulmaya hazırken. */}
              <GuncellemeBildirimi />
              {/* G93-E (Görev B1) — atlama bağlantısının hedefi: `id="icerik"` +
                  `tabIndex={-1}` programatik odağa izin verir (link tıklanınca
                  tarayıcı kaydırır, `tabIndex={-1}` ile klavye odağı da buraya
                  gelir — normal Tab sırasına eklenmez). */}
              <main id="icerik" tabIndex={-1} className="flex-1 outline-none">
                <Outlet />
              </main>
            </div>
            <Suspense fallback={null}>
              {aramaAcik ? <KomutKutusuLazy open onOpenChange={setAramaAcik} /> : null}
            </Suspense>
            <Toaster />
          </div>
        </TooltipProvider>
      </KabukBaglami.Provider>
    );
  },
);
AppShell.displayName = 'AppShell';
