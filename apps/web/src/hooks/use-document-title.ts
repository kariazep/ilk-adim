import { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigationType, type NavigationType } from 'react-router';
import { URUN_ADI } from '../lib/brand';

// hooks/use-document-title.ts — G113 dalga 1 · T9. Belge başlığı (sekme adı) ve kabuk bilgisi.
//
// KabukBaglami'nı AppShell kurar (`useKabukBilgisi`); tüketici PageContainer'dır. Böylece
// PageContainer yönlendirici ya da üyelik kancası çağırmaz: kabuk dışında (birim testler, yazdırma
// önizlemesi) bağlamsız çizilebilir ve okul adı olmadan da başlık üretir.
//
// - `okulAdi`: belge başlığına eklenen okul adı (üyelik yoksa null).
// - `ilkSegment`: konumun ilk yol parçası ('/children/ab' için 'children', kök için ''). PageContainer
//   sayfa odağını ve kaydırmayı YALNIZ bu değer değişince yönetir; arama ya da hash değişimi
//   (?sekme=) değeri değiştirmez.
// - `gezinmeTuru`: son gezinmenin türü (PUSH, REPLACE, POP). PageContainer geri / ileri gezinmede (POP)
//   sayfayı başa KAYDIRMAZ: kayıtlı konumu AppShell'deki ScrollRestoration geri yükler (liste → detay →
//   geri dönüşte liste konumu korunur); odak her türde yönetilir.
// - `oncekiIlkSegment`: son odak kararında görülen ilk segment. Ref kabukta durur: sayfa her
//   rotada yeniden kurulduğundan sayfa düzeyinde bir ref bu bilgiyi taşıyamazdı. İlk yüklemede null
//   olduğundan sayfa açılışı odak çalmaz.
export interface KabukBilgisi {
  okulAdi: string | null;
  ilkSegment: string;
  gezinmeTuru: NavigationType;
  oncekiIlkSegment: { current: string | null };
}

export const KabukBaglami = createContext<KabukBilgisi | null>(null);

export function useKabukBilgisi(okulAdi: string | null): KabukBilgisi {
  const { pathname } = useLocation();
  const gezinmeTuru = useNavigationType();
  const ilkSegment = pathname.split('/')[1] ?? '';
  const oncekiIlkSegment = useRef<string | null>(null);
  // Değer yalnız okul adı, ilk segment ya da gezinme türü değişince yenilenir: arama ve hash değişimi
  // yeni bir gezinme türü getirmedikçe bağlam tüketicilerini (PageContainer etkisi) tetiklemez; tür
  // değişse de ilk segment aynıysa etki hiçbir şey yapmaz.
  return useMemo(
    () => ({ okulAdi, ilkSegment, gezinmeTuru, oncekiIlkSegment }),
    [okulAdi, ilkSegment, gezinmeTuru],
  );
}

// `baslik` verilmişse "{baslik} · {okul} · İLK ADIM PORTAL" (okul adı yoksa o parça düşer), verilmemişse
// yalnız ürün adı. Temizlikte ÖNCEKİ başlık geri yazılır (print.ts belgeAdiylaYazdir kendi geçici
// başlığını yazıp geri yüklediğinden bu hook ile çakışmaz).
export function useDocumentTitle(baslik?: string): void {
  const okulAdi = useContext(KabukBaglami)?.okulAdi ?? null;
  useEffect(() => {
    const onceki = document.title;
    document.title = baslik ? [baslik, okulAdi, URUN_ADI].filter(Boolean).join(' · ') : URUN_ADI;
    return () => {
      document.title = onceki;
    };
  }, [baslik, okulAdi]);
}
