import { useEffect } from 'react';
import { useBlocker } from 'react-router';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { SETTINGS_METIN } from '../messages';

// features/settings/components/kaydedilmemis-uyari.tsx — G16 (görev kartı
// Adım 6): metin girişli ayar formlarında (Okul Bilgileri, Profilim)
// kaydedilmemiş değişiklik varken sayfadan çıkışta uyarı.
//
// İki katman:
// 1. Uygulama-içi gezinme: react-router `useBlocker` (repodaki İLK kullanım —
//    keşifte başka örnek bulunamadı; createBrowserRouter data router'ı şart,
//    main.tsx zaten öyle). Kirliyken rota değişimi durdurulur, ConfirmDialog
//    sorar; "Yine de ayrıl" blocker.proceed() ile gezinmeyi sürdürür,
//    Vazgeç/ESC blocker.reset() ile sayfada bırakır.
// 2. Sekme/pencere kapatma ve tam yenileme: `beforeunload` — tarayıcının
//    KENDİ standart onayı çıkar (özel metin modern tarayıcılarda zaten
//    gösterilmez).
export function KaydedilmemisUyari({ kirli }: { kirli: boolean }) {
  // Düz boolean DEĞİL, fonksiyon: react-router her navigate()'te (hash-only
  // dahil) blocker'ı sorguluyor — arama sonucundan AYNI sayfadaki bir çıpaya
  // atlamak (#ayar-*) pathname'i değiştirmez, form unmount olmaz, veri kaybı
  // yoktur; yalnız pathname gerçekten değişiyorsa sorarız (inceleme KRİTİK 1).
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      kirli && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!kirli) return;
    const uyar = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // Eski Chromium sürümleri onay penceresi için returnValue ister.
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', uyar);
    return () => window.removeEventListener('beforeunload', uyar);
  }, [kirli]);

  return (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      onOpenChange={(open) => {
        if (!open && blocker.state === 'blocked') blocker.reset?.();
      }}
      title={SETTINGS_METIN.kaydedilmemis.baslik}
      description={SETTINGS_METIN.kaydedilmemis.aciklama}
      confirmLabel={SETTINGS_METIN.kaydedilmemis.onayla}
      tone="danger"
      onConfirm={() => {
        if (blocker.state === 'blocked') blocker.proceed?.();
      }}
    />
  );
}
