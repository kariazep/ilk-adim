import { useContext, useEffect, useRef } from 'react';
import { NavLink, matchPath, useLocation } from 'react-router';
import { cn } from '../../lib/cn';
import { SekmeBasligiContext } from './sekme-basligi-baglami';

// G113 Dalga 1 · T5 — aynı konuya ait sayfaları tek başlık altında toplayan sekme şeridi
// (gerçek rotalara giden bağlantılar; yerel sekme durumu DEĞİL). Görünüm, ayarlar
// sayfalarının grup içi şeridiyle (SayfaSeridi, features/settings) aynı sınıf dizesini
// kullanır: aktif öğe accent alt çizgi + koyu metin, hairline altta tam genişlikte,
// dar ekranda yatay kaydırma. İki karar bu bileşende sabittir:
//  - tek (ya da sıfır) sekmede bileşen hiçbir şey çizmez: bir sekmeden oluşan şerit
//    gezinti değil gürültüdür;
//  - nav'ın hemen ardından aktif sekme etiketli, yalnız ekran okuyucuya görünen bir
//    ikinci düzey başlık gelir: sayfa başlığının altında "şu an hangi sekmedeyim"
//    bilgisi başlık dolaşımında da bulunur.
// Aktif sekme, yolu eşleşenler arasında EN UZUN `to`ya sahip olandır; NavLink'e de aynı
// `end` değeri verilir. Aktif etiket SekmeBasligiContext'e yazılır (sağlayıcıyı sayfa
// kabuğu kurar) ve bileşen kaldırılırken temizlenir.
export interface SayfaSekmesi {
  id: string;
  etiket: string;
  to: string;
  end?: boolean;
}

export interface SayfaSekmeleriProps {
  sekmeler: readonly SayfaSekmesi[];
  /** nav landmark'ının erişilebilir adı. */
  ariaLabel: string;
}

const OGE =
  '-mb-px inline-flex h-11 shrink-0 snap-start items-center whitespace-nowrap border-b-2 px-3 text-body font-semibold transition-colors ' +
  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-natural-accent';

function aktifSekmeBul(sekmeler: readonly SayfaSekmesi[], yol: string): SayfaSekmesi | undefined {
  let aktif: SayfaSekmesi | undefined;
  for (const sekme of sekmeler) {
    if (!matchPath({ path: sekme.to, end: sekme.end ?? false }, yol)) continue;
    if (!aktif || sekme.to.length > aktif.to.length) aktif = sekme;
  }
  return aktif;
}

export function SayfaSekmeleri({ sekmeler, ariaLabel }: SayfaSekmeleriProps) {
  // Tüm kancalar erken dönüşten ÖNCE çağrılır (kancalar kuralı).
  const navRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const ayarla = useContext(SekmeBasligiContext)?.ayarla;
  const aktif = aktifSekmeBul(sekmeler, location.pathname);
  const aktifEtiket = aktif?.etiket ?? null;
  const gorunur = sekmeler.length >= 2;

  // Bağımlılık bağlam NESNESİ değil `ayarla`dır: sağlayıcı her render'da yeni değer
  // nesnesi verse de (durum güncelleyicisi kararlıdır) döngü oluşmaz.
  useEffect(() => {
    if (!ayarla) return;
    ayarla(gorunur ? aktifEtiket : null);
    return () => ayarla(null);
  }, [ayarla, gorunur, aktifEtiket]);

  // Dar ekranda şerit taşarsa aktif sekme görünür alana kaydırılır — YALNIZ gerçekten
  // taşarken (`scrollWidth > clientWidth`); koşulsuz kaydırma sayfa kaydırmasıyla
  // çakışırdı. jsdom'da ölçüler hep sıfır olduğundan bu dal testte tetiklenmez.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav || nav.scrollWidth <= nav.clientWidth) return;
    nav
      .querySelector<HTMLElement>('[aria-current="page"]')
      ?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
  }, [location.pathname]);

  if (!gorunur) return null;

  return (
    <>
      <nav
        ref={navRef}
        aria-label={ariaLabel}
        className="flex snap-x snap-proximity gap-1 overflow-x-auto overflow-y-hidden border-b border-natural-border-subtle"
      >
        {sekmeler.map((sekme) => (
          <NavLink
            key={sekme.id}
            to={sekme.to}
            end={sekme.end ?? false}
            className={({ isActive }) =>
              cn(
                OGE,
                isActive
                  ? 'border-natural-accent text-natural-text'
                  : 'border-transparent text-natural-text-secondary hover:text-natural-text',
              )
            }
          >
            {sekme.etiket}
          </NavLink>
        ))}
      </nav>
      {aktif ? <h2 className="sr-only">{aktif.etiket}</h2> : null}
    </>
  );
}
