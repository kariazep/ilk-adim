import { createContext, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';

// components/layout/yukleme-kapisi.tsx — G113 dalga 1 · T9. Tek tam sayfa yükleme kaplaması.
//
// SORUN: soğuk açılışta kapı zinciri (oturum, üyelik, giriş sonrası kapı; o tarihte abonelik ve iki aşamalı doğrulama kapıları da vardı) ve tembel
// parçalar sırayla bekler; her halka kendi tam sayfa iskeletini döndürdüğünden `role=status` öğesi
// DOM'a 7-8 kez eklenir (P16 KP05) ve görünür iskelet birkaç kez yer değiştirir.
//
// ÇÖZÜM: bekleyen kapı iskelet DÖNDÜRMEZ, `useKapiYukleniyor(bekliyor)` ile sayaca yazılır ve
// `null` döner; tembel parça fallback'i `KapiYukleniyorTetik`tir. Kök rotadaki sağlayıcı sayaç
// sıfırdan büyükken `kaplama` düğümünü TEK kez çizer. Bir halka bitip sıradaki başladığında
// azaltma ve artırma AYNI işlemde birleşir: sayaç hiç sıfıra inmez, kaplama DOM'dan kalkmaz ve
// yeniden kurulmaz (yanıp sönme ve düzen sıçraması yok).
//
// `useLayoutEffect`: kapı ilk karede boş ekran bırakmasın diye sayaç boyamadan önce güncellenir.
// Sağlayıcı yoksa (sağlayıcısız render eden birim testler) kanca etkisizdir.
//
// Bu dosya routes/guards.tsx'i İÇE AKTARMAZ (guards.tsx onu içe aktarır, döngü olurdu); kaplama
// içeriği sağlayıcıya prop olarak verilir.
interface YuklemeKapisiBaglami {
  artir: () => void;
  azalt: () => void;
}

const YuklemeKapisiContext = createContext<YuklemeKapisiBaglami | null>(null);

export function YuklemeKapisiProvider({ kaplama, children }: { kaplama: ReactNode; children: ReactNode }) {
  const [sayac, setSayac] = useState(0);
  // Kararlı kimlik: bağlam değeri değişmez, tüketiciler sayaç değişince yeniden çizilmez.
  const deger = useMemo<YuklemeKapisiBaglami>(
    () => ({
      artir: () => setSayac((n) => n + 1),
      azalt: () => setSayac((n) => Math.max(0, n - 1)),
    }),
    [],
  );
  return (
    <YuklemeKapisiContext.Provider value={deger}>
      {children}
      {sayac > 0 ? (
        <div data-testid="yukleme-kaplamasi" className="fixed inset-0 z-50">
          {kaplama}
        </div>
      ) : null}
    </YuklemeKapisiContext.Provider>
  );
}

export function useKapiYukleniyor(aktif: boolean): void {
  const kapi = useContext(YuklemeKapisiContext);
  useLayoutEffect(() => {
    if (!kapi || !aktif) return;
    kapi.artir();
    return () => kapi.azalt();
  }, [kapi, aktif]);
}

/** Suspense fallback'i: bu bileşen bağlı olduğu sürece yükleme kaplaması açık kalır. */
export function KapiYukleniyorTetik(): null {
  useKapiYukleniyor(true);
  return null;
}
