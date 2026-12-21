import { Fragment, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ChevronDown, Plus } from 'lucide-react';
import { Button } from '../ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '../ui/dropdown-menu';
import { LAYOUT_METIN } from './messages';
import { GORUNEN_EYLEM_SAYISI, hizliEylemleriSec } from './hizli-eylemler-katalog';

// components/layout/quick-actions.tsx — G30 Faz 2 Görev 3. Hızlı-ekle menüsü.
// G84-A/1 (plan docs/superpowers/plans/2026-09-22-g84-komut-kutusu-
// genisletme.md §0 K1) — dosya-yerel `EYLEMLER` dizisi ve yerel `HizliEylem`
// arayüzü `hizli-eylemler-katalog.ts`'e TAŞINDI (TEK katalog, komut kutusunun
// "Hızlı eylemler" bölümü de aynı seçiciyi tüketir) — etiket/hedef
// gerekçesi artık orada.
// G111 (plan docs/superpowers/plans/2026-10-17-g111-yeni-menusu.md T4) — öğeler
// `hizliEylemleriSec()` ile gelir (Y5-5: rol ve izin sorulmaz). Ardışık iki öğenin `grup`u
// farklıysa araya başlıksız ayraç çizilir (başlık ekran okuyucuya grup olarak
// bağlanmaz ve yer kaplar — spec D3). İçerik yüksekliği YALNIZ Radix'in kullanılabilir
// alan değişkeniyle sınırlıdır; alan yetmezse içerik kendi içinde kayar ve ekrandan
// taşmaz (yatay telefon / kısa ekran — D9). Y4-8 geri gönderim 1: eski sabit 24rem
// tavanı kalktı — "Daha fazla" satırını ve açık durumdaki 15 eylemi kaydırmanın altına
// itiyordu. Sınır yalnız BU menüde durur, ortak `DropdownMenuContent`e konmaz (profil ve
// satır menülerini etkilerdi).
// G112 (K-G112-1) — tetiğin erişilebilir adı görünen metinle AYNIDIR ("Yeni",
// WCAG 2.5.3): ayrı bir ekran okuyucu adı yoktur, düğme `baslik`ı `aria-label`
// olarak taşır. Metin `<span>`ı 640 px altında gizlendiği (`hidden sm:inline`)
// için öznitelik KALIR — kaldırılırsa simge-tek düğme adsız kalır.
// Y4-8 (F4) — eylem sayısı GORUNEN_EYLEM_SAYISI'nı aşınca menü ilk 8'i gösterir; altında ayraç + "Daha
// fazla" menü öğesi durur (düğme değil: ok tuşlarıyla gelinir, Enter seçer, dokunma hedefi öbür öğelerle
// aynı). Seçilince menü KAPANMAZ (`preventDefault`), kalan eylemler aynı menüde açılır, satır kaybolur ve
// odak açılan ilk eyleme geçer; menü kapanınca durum sıfırlanır. Alt menü yok (ortak bileşen dışa aktarmaz).
export function QuickActions() {
  const navigate = useNavigate();
  const eylemler = hizliEylemleriSec();
  const [acik, setAcik] = useState(false);
  const [genis, setGenis] = useState(false);
  const ilkAcilanRef = useRef<HTMLDivElement>(null);

  // Genişleyince odak açılan ilk eyleme: "Daha fazla" satırı DOM'dan kalktığı için odak kaybolmasın.
  useEffect(() => {
    if (genis) ilkAcilanRef.current?.focus();
  }, [genis]);

  const kisalt = !genis && eylemler.length > GORUNEN_EYLEM_SAYISI;
  const gorunen = kisalt ? eylemler.slice(0, GORUNEN_EYLEM_SAYISI) : eylemler;

  return (
    <DropdownMenu
      open={acik}
      onOpenChange={(yeni) => {
        setAcik(yeni);
        if (!yeni) setGenis(false);
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button variant="primary" size="md" aria-label={LAYOUT_METIN.hizliEylem.baslik} className="gap-1.5 whitespace-nowrap">
          <Plus aria-hidden className="size-4" />
          <span className="hidden sm:inline">{LAYOUT_METIN.hizliEylem.baslik}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="max-h-(--radix-dropdown-menu-content-available-height) overflow-y-auto"
      >
        {gorunen.map((eylem, i) => (
          <Fragment key={eylem.to}>
            {i > 0 && gorunen[i - 1].grup && eylem.grup && gorunen[i - 1].grup !== eylem.grup ? (
              <DropdownMenuSeparator />
            ) : null}
            <DropdownMenuItem
              ref={genis && i === GORUNEN_EYLEM_SAYISI ? ilkAcilanRef : undefined}
              onSelect={() => navigate(eylem.to)}
            >
              <eylem.Ikon aria-hidden className="mr-2 size-4 shrink-0" />
              {eylem.etiket}
            </DropdownMenuItem>
          </Fragment>
        ))}
        {kisalt ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-natural-text-muted"
              onSelect={(olay) => {
                olay.preventDefault();
                setGenis(true);
              }}
            >
              <ChevronDown aria-hidden className="mr-2 size-4 shrink-0" />
              {LAYOUT_METIN.hizliEylem.dahaFazla}
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
