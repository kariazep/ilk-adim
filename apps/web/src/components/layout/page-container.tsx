import { forwardRef, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type * as React from 'react';
import { NavigationType } from 'react-router';
import { PageHeader } from '../ui/page-header';
import { SekmeBasligiContext } from '../ui/sekme-basligi-baglami';
import { KabukBaglami, useDocumentTitle } from '../../hooks/use-document-title';
import { cn } from '../../lib/cn';

// teknik-mimari.md §10.1 — sayfa içerik genişlik/boşluk standardı: her
// ekran AppShell'in <Outlet/>'i içinde bu bileşenle sarılır. `title`
// verilirse üstte PageHeader (başlık + opsiyonel açıklama + eylemler)
// render edilir; verilmezse yalnız içerik alanı (ör. tam-genişlik akış
// gerektiren ekranlar için opsiyonel kaçış kapısı).
//
// G113 Dalga 1 · T8 — `sekmeler` ve `baglam` PageHeader'ın aynı adlı yuvalarına geçer (kök div'e
// yayılmaz); `title` yoksa PageHeader hiç çizilmediğinden ikisi de çizilmez.
//
// G113 Dalga 1 · T9 — üç ek sorumluluk:
//  1) Genişlik: `max-w-icerik` (app.css @theme içerik genişliği tokeni; rastgele px yok).
//  2) Belge başlığı (sekme adı): "{sekme} · {sayfa} · {okul} · İLK ADIM PORTAL". Sayfa kısmı
//     `belgeBasligi`, yoksa dize `title`dır. `title` JSX ise (avatar, rozet, sınıf etiketi) `belgeBasligi`
//     TİP DÜZEYİNDE zorunludur (ayrık birleşim): kişi ya da sınıf adı belge başlığına YAZILMAZ, yalnız sayfa
//     türü yazılır ("Öğrenci"). Sekme kısmı SayfaSekmeleri'nin yazdığı etikettir; bu yüzden kapsayıcı
//     SekmeBasligiContext sağlayıcısını kurar (`ayarla` durum güncelleyicisidir, kimliği kararlıdır).
//     Okul adı AppShell'in KabukBaglami'sından gelir; kapsayıcı üyelik ya da yönlendirici kancası ÇAĞIRMAZ
//     (kabuk ve yönlendirici dışında da çizilebilir, bağlamsız render hata atmaz).
//  3) Odak ve kaydırma: konumun İLK yol segmenti değişince (yeni sayfa) H1'e odaklanır; geri / ileri
//     gezinme (POP) dışındaki gezinmelerde belge ayrıca sayfa başına kaydırılır — ekran okuyucu yeni
//     sayfayı duyar, kayıt sonrası yönlendirmede sayfa önceki kaydırma konumunda açılmaz. POP'ta kaydırma
//     YAPILMAZ: kayıtlı konumu AppShell'deki ScrollRestoration geri yükler (liste → detay → geri dönüşte
//     liste konumu korunur), burada sıfırlamak onu bozardı. Arama ve hash değişimi (?sekme=) HİÇBİR şey
//     yapmaz. Önceki segment AppShell'deki ref'te durur: sayfalar her rotada yeniden kurulduğundan
//     kapsayıcı düzeyinde tutulamaz.
type BaslikOzellikleri =
  | { title?: string; belgeBasligi?: string }
  | { title: Exclude<React.ReactNode, string>; belgeBasligi: string };

export type PageContainerProps = Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> & {
  description?: string;
  actions?: React.ReactNode;
  sekmeler?: React.ReactNode;
  baglam?: React.ReactNode;
  children: React.ReactNode;
} & BaslikOzellikleri;

export const PageContainer = forwardRef<HTMLDivElement, PageContainerProps>(
  ({ className, title, belgeBasligi, description, actions, sekmeler, baglam, children, ...props }, ref) => {
    // Dış ref ile iç ref birleşir: odak için kök düğüme ihtiyaç var, dışarıya ref verme sözleşmesi korunur.
    const kokRef = useRef<HTMLDivElement | null>(null);
    const kokuBagla = useCallback(
      (dugum: HTMLDivElement | null) => {
        kokRef.current = dugum;
        if (typeof ref === 'function') ref(dugum);
        else if (ref) ref.current = dugum;
      },
      [ref],
    );

    // Sekme etiketi bağlamı: SayfaSekmeleri aktif sekmenin etiketini buraya yazar.
    const [sekmeEtiketi, setSekmeEtiketi] = useState<string | null>(null);
    const sekmeDegeri = useMemo(() => ({ etiket: sekmeEtiketi, ayarla: setSekmeEtiketi }), [sekmeEtiketi]);

    // Belge başlığı: JSX başlıkta yalnız `belgeBasligi` kullanılır (S10), başlıksız kapsayıcı ürün adına düşer.
    const sayfaBasligi = belgeBasligi ?? (typeof title === 'string' ? title : undefined);
    useDocumentTitle(sayfaBasligi ? (sekmeEtiketi ? `${sekmeEtiketi} · ${sayfaBasligi}` : sayfaBasligi) : undefined);

    // Odak ve kaydırma: yalnız kabuk bağlamının değeri değişince çalışır (okul adı, ilk segment ya da
    // gezinme türü); arama ve hash değişimi ilk segmenti değiştirmez, etki erken çıkar (S11). İlk yükleme
    // (önceki segment null) odak çalmaz. Geri / ileri gezinmede (POP) H1 yine odak alır ama sayfa başa
    // kaydırılmaz: ScrollRestoration kayıtlı konumu geri yükler, burada sıfırlamak onu bozardı.
    const kabuk = useContext(KabukBaglami);
    useEffect(() => {
      if (!kabuk) return;
      const onceki = kabuk.oncekiIlkSegment.current;
      kabuk.oncekiIlkSegment.current = kabuk.ilkSegment;
      if (onceki === null || onceki === kabuk.ilkSegment) return;
      const baslik = kokRef.current?.querySelector('h1');
      if (baslik) {
        if (!baslik.hasAttribute('tabindex')) baslik.setAttribute('tabindex', '-1');
        baslik.focus({ preventScroll: true });
      }
      if (kabuk.gezinmeTuru !== NavigationType.Pop) window.scrollTo(0, 0);
    }, [kabuk]);

    return (
      <SekmeBasligiContext.Provider value={sekmeDegeri}>
        <div
          ref={kokuBagla}
          // G28 Adım 3 Kalem 4 (kullanıcı kararı md.2) — mobil dolgu p-6→p-4
          // md:p-6: 360px'te kenar 24→16px, mobilde nefes alanı açılır.
          className={cn('mx-auto flex max-w-icerik flex-col gap-6 p-4 md:p-6 animate-fadeIn', className)}
          {...props}
        >
          {title ? (
            <PageHeader title={title} description={description} actions={actions} sekmeler={sekmeler} baglam={baglam} />
          ) : null}
          {children}
        </div>
      </SekmeBasligiContext.Provider>
    );
  },
);
PageContainer.displayName = 'PageContainer';
