import { useRef, useState } from 'react';
import { keepPreviousData, useQuery, type QueryKey } from '@tanstack/react-query';

// features/shared/use-imlecli-liste.ts — imleç tabanlı listelerin ortak hook'u
// (G62-F; Y3-1'de ortak yere taşındı). "İlk sayfa useQuery + ek sayfalar
// useState + filtre değişince/ilk sayfa tazelenince sıfırlama + yarış korumalı
// 'Daha fazla göster'" kalıbı TEK yerde durur; bugünkü tek tüketici
// features/guardians/use-veliler.ts (Veliler ekranı).
//
// `getir` çağıranın (ekranın) sarmalayıcısıdır: RPC'yi bugünkü argümanlarla
// çağırır ve `sonImlec`i domaine özgü formülle ({ts,id} /
// son satırın id'si) TÜRETİR — hook satır şeklinden tamamen bağımsızdır,
// yalnız `ImlecliSayfa.sonImlec`i taşır.

export interface ImlecliSayfa<T, C> {
  satirlar: T[];
  dahaVar: boolean;
  sonImlec?: C;
}

export interface UseImlecliListeArgs<T, C> {
  /** Filtre dahil query-key — değişince ek sayfalar sıfırlanır. */
  anahtar: QueryKey;
  /** imlec verilmezse ilk sayfa. */
  getir: (imlec?: C) => Promise<ImlecliSayfa<T, C>>;
  enabled?: boolean;
  /**
   * Ek sayfa (`dahaFazla`) hatası — hook'un KENDİSİ toast BASMAZ (UI metni
   * hook'a girmez, görev kartı); çağıran ekran bugünkü eşleyiciyle
   * kendi toast'ını basar.
   */
  onHata?: (hata: unknown) => void;
}

export interface UseImlecliListeSonuc<T> {
  /** İlk sayfa + biriken ek sayfaların satırları, sırayla. */
  satirlar: T[];
  dahaVar: boolean;
  /** Kapalıyken ya da imleç yokken no-op — istek AÇILMAZ. */
  dahaFazla: () => Promise<void>;
  dahaFazlaYukleniyor: boolean;
  dahaFazlaKapali: boolean;
  isPending: boolean;
  isError: boolean;
  /** Ek sayfa hatası ?? ilk sayfanın hatası. */
  error: unknown;
  isPlaceholderData: boolean;
  refetch: () => void;
}

export function useImlecliListe<T, C>(args: UseImlecliListeArgs<T, C>): UseImlecliListeSonuc<T> {
  const { anahtar, getir, enabled, onHata } = args;

  // G60 sigortası —
  // `keepPreviousData` filtre değişirken eski sayfayı ekranda tutar; ilk
  // sayfa HER TAZELENDİĞİNDE (kök-invalidate dahil) `dataUpdatedAt` değişir.
  const query = useQuery({
    queryKey: anahtar,
    queryFn: () => getir(),
    placeholderData: keepPreviousData,
    enabled,
  });

  const [ekSayfalar, setEkSayfalar] = useState<ImlecliSayfa<T, C>[]>([]);
  const [dahaFazlaYukleniyor, setDahaFazlaYukleniyor] = useState(false);
  const [ekHata, setEkHata] = useState<unknown>(null);

  // SIFIRLAMA — İKİ tetikleyiciyi de kapsar (anahtar değişimi VEYA ilk
  // sayfanın tazelenmesi), `useEffect` YERİNE render-içi "önceki imza" kalıbı
  // (React'in resmi "adjusting state while rendering" kalıbı — bir sonraki
  // commit'ten ÖNCE bu render içinde bitirir, ek bir re-render/flicker
  // yaratmaz, exhaustive-deps'e takılmaz).
  const imza = `${JSON.stringify(anahtar)}|${query.dataUpdatedAt}`;
  const [oncekiImza, setOncekiImza] = useState(imza);
  if (oncekiImza !== imza) {
    setOncekiImza(imza);
    setEkSayfalar([]);
    setEkHata(null);
  }

  // YARIŞ KORUMASI — bugünkü dört ekranın `guncelFiltreAnahtariRef` kalıbının
  // eşdeğeri: `dahaFazla` çağrı anındaki imzayı yakalar, `await` sonrası
  // ref'teki güncel imza farklıysa (filtre değişti YA DA ilk sayfa bu sırada
  // tazelendi) yanıt state'e YAZILMAZ, `onHata` ÇAĞRILMAZ.
  const guncelImzaRef = useRef(imza);
  guncelImzaRef.current = imza;

  const sonEkSayfa = ekSayfalar[ekSayfalar.length - 1];
  const dahaVar = sonEkSayfa ? sonEkSayfa.dahaVar : (query.data?.dahaVar ?? false);
  const sonImlec = sonEkSayfa ? sonEkSayfa.sonImlec : query.data?.sonImlec;
  const dahaFazlaKapali = !dahaVar || query.isPlaceholderData || dahaFazlaYukleniyor;

  async function dahaFazla() {
    if (dahaFazlaKapali) return;
    if (sonImlec === undefined) return;
    const cagriImza = imza;
    setDahaFazlaYukleniyor(true);
    try {
      const sayfa = await getir(sonImlec);
      if (guncelImzaRef.current !== cagriImza) return;
      setEkSayfalar((prev) => [...prev, sayfa]);
      setEkHata(null);
    } catch (hata: unknown) {
      if (guncelImzaRef.current !== cagriImza) return;
      setEkHata(hata);
      onHata?.(hata);
    } finally {
      setDahaFazlaYukleniyor(false);
    }
  }

  const satirlar = [...(query.data?.satirlar ?? []), ...ekSayfalar.flatMap((sayfa) => sayfa.satirlar)];

  return {
    satirlar,
    dahaVar,
    dahaFazla,
    dahaFazlaYukleniyor,
    dahaFazlaKapali,
    isPending: query.isPending,
    isError: query.isError,
    error: ekHata ?? query.error,
    isPlaceholderData: query.isPlaceholderData,
    refetch: () => {
      void query.refetch();
    },
  };
}
