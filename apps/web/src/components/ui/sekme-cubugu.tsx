import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Button } from './button';
import { UI_METIN } from './messages';

// components/ui/sekme-cubugu.tsx — G21 Devir kapanışı B ADIM 2: sekme
// çubuklarının ortak gövdesi. Bu jenerik, durumsuz (forwardRef'siz) sunum
// bileşeni rol/aria özniteliklerini ve sınıf dizilerini TEK yerde tutar;
// sarmalayan bileşenler KENDİ `SEKMELER` dizisini/kimlik kümesini/dışa açık
// adlarını/prop'larını taşır (features/transport/components/
// servis-sekme-cubugu.tsx ve features/announcements/components/
// sekme-cubugu.tsx). Kontrast/tema testleri bu sınıflara bağlıdır.
// G28 Adım 2 Cephe 1 — BİLİNÇLİ TEK istisna: odak halkası hiç yoktu (klavye
// kullanıcısı aktif sekmeyi göremiyordu), kanonik focus-visible dizesi ortak
// (koşulsuz) sınıfa eklendi — başka hiçbir sınıf değişmedi.
//
// G93-B (2026-09-24, spec §1.2 B1 — teknik-mimari.md §9.4 md.13) — sekme
// çubuğu artık gerçek bir `tablist`: her `tab` kendi `id`/`aria-controls`
// taşır, roving tabindex (yalnız aktif sekme `tabIndex=0`) + ok tuşları
// (ArrowRight/ArrowLeft sarmal, Home/End) klavye gezinmesini yönetir. Aktif
// sekme değiştiğinde (mount dahil) görünür alana kaydırılır (`scrollIntoView`
// — jsdom'da yok, bu yüzden optional-call `?.()`). Taşma durumunda kök
// sarmalayıcı `data-tasma="sol|sag|iki|yok"` taşır; iki kenar solması bu
// duruma göre gösterilir/gizlenir (dekoratif, `aria-hidden`). Tüketici panel
// sarmalayıcısına `sekmePanelOzellikleri(oneki, id)` yayar (B-2 — bu koşuda
// tüketiciler henüz DEĞİŞMEDİ). Sekme düğmesinin hap görünümü sınıf dizisi
// BİREBİR korunur (yalnız `snap-start` eklendi — kaydırma çapası).
//
// G97-B2 (2026-09-29, bulgu 9, kullanıcı kararı "Dokunmatikte gizle") —
// telefonda taşan sekme çubuğunun ince kaydırma çubuğu (`[scrollbar-width:
// thin]`, yukarıda) dokunmatik cihazda (kaba işaretçi, `pointer: coarse`
// medya sorgusu) gizlenir; fareli/kalem işaretçili cihazda ince çubuk AYNEN
// görünür kalır (emsal `pointer-coarse:` kullanımı components/ui/button.tsx).
//
// G113 Dalga 1 · T3 (C25 + D7, P16 KT-23) — dokunma hedefi: sekme düğmesi
// `min-h-11` (44 px) taşır; dikey dolgu `py-2`ye indi, yükseklik tabandan gelir
// (görünüm aynı). Şerit taştığında (`tasma !== 'yok'`) iki uca "önceki" /
// "sonraki" ok düğmesi çizilir: Öğretmen Odası'nın 7. sekmesi 1280 px'te bile
// kenar solmasının altında kalıyordu ve fare kullanıcısının kaydıracağı bir
// yer yoktu. Oklar `tablist`in DIŞINDADIR (tablist çocukları yalnız sekmedir),
// taşma yokken DOM'da yoktur; başta "önceki", sonda "sonraki" devre dışıdır.
// Tıklama şerit genişliğinin %80'i kadar kaydırır; hareket azaltma tercihinde
// animasyonsuz (`auto`) kayar. Oklar kenar solmalarının yerine GEÇMEZ, yanında durur.
export interface SekmeTanimi<T extends string> {
  id: T;
  etiket: string;
  icon: LucideIcon;
}

export interface SekmeCubuguProps<T extends string> {
  sekmeler: SekmeTanimi<T>[];
  aktif: T;
  onSecim: (id: T) => void;
  ariaLabel: string;
  /** Sekme/panel id öneki; varsayılan 'sekme'. Tab id: `${oneki}-tab-${id}`,
   * panel id: `${oneki}-panel-${id}`. */
  panelIdOneki?: string;
}

export const sekmeTabId = (oneki: string, id: string): string => `${oneki}-tab-${id}`;
export const sekmePanelId = (oneki: string, id: string): string => `${oneki}-panel-${id}`;

/** Tüketicinin panel sarmalayıcısına yayacağı öznitelikler. */
export function sekmePanelOzellikleri(oneki: string, id: string) {
  return {
    role: 'tabpanel' as const,
    id: sekmePanelId(oneki, id),
    'aria-labelledby': sekmeTabId(oneki, id),
    tabIndex: 0 as const,
  };
}

/** Saf: kaydırma durumundan gösterge yönü. */
export function tasmaYonu(scrollLeft: number, scrollWidth: number, clientWidth: number): 'yok' | 'sol' | 'sag' | 'iki' {
  const sag = scrollLeft + clientWidth < scrollWidth - 1;
  const sol = scrollLeft > 1;
  return sol && sag ? 'iki' : sol ? 'sol' : sag ? 'sag' : 'yok';
}

const ODAK = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent';

// Ok tıklaması şerit genişliğinin bu oranı kadar kaydırır: bir sonraki sekmenin
// bir kısmı hep görünür kalır, sekmeler tek hamlede atlanmaz.
const KAYDIRMA_ORANI = 0.8;

export function SekmeCubugu<T extends string>({
  sekmeler,
  aktif,
  onSecim,
  ariaLabel,
  panelIdOneki = 'sekme',
}: SekmeCubuguProps<T>) {
  const listeRef = useRef<HTMLDivElement>(null);
  const [tasma, setTasma] = useState<ReturnType<typeof tasmaYonu>>('yok');

  useEffect(() => {
    const el = listeRef.current;
    if (!el) return;
    const olc = () => setTasma(tasmaYonu(el.scrollLeft, el.scrollWidth, el.clientWidth));
    olc();
    el.addEventListener('scroll', olc, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(olc) : null;
    ro?.observe(el);
    return () => {
      el.removeEventListener('scroll', olc);
      ro?.disconnect();
    };
  }, [sekmeler.length]);

  useEffect(() => {
    const el = listeRef.current?.querySelector<HTMLElement>(`[id="${sekmeTabId(panelIdOneki, aktif)}"]`);
    el?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
  }, [aktif, panelIdOneki]);

  function klavye(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const son = sekmeler.length - 1;
    let hedef: number | null = null;
    if (e.key === 'ArrowRight') hedef = index === son ? 0 : index + 1;
    else if (e.key === 'ArrowLeft') hedef = index === 0 ? son : index - 1;
    else if (e.key === 'Home') hedef = 0;
    else if (e.key === 'End') hedef = son;
    if (hedef === null) return;
    e.preventDefault();
    const s = sekmeler[hedef];
    onSecim(s.id);
    listeRef.current?.querySelector<HTMLButtonElement>(`[id="${sekmeTabId(panelIdOneki, s.id)}"]`)?.focus();
  }

  // Ok düğmesi: şeridi genişliğinin %80'i kadar kaydırır. `scrollBy` jsdom'da yok
  // (isteğe bağlı çağrı); `matchMedia` da orada yok — hareket azaltma sorgusu
  // yanıtlanamıyorsa animasyonlu kaydırılır.
  function oklaKaydir(yon: -1 | 1) {
    const el = listeRef.current;
    if (!el) return;
    const hareketAzalt = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    el.scrollBy?.({ left: yon * el.clientWidth * KAYDIRMA_ORANI, behavior: hareketAzalt ? 'auto' : 'smooth' });
  }

  const oklarGorunur = tasma !== 'yok';

  return (
    <div className="relative flex min-w-0 max-w-full items-center gap-1" data-tasma={tasma}>
      {oklarGorunur ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="shrink-0"
          aria-label={UI_METIN.sekmeCubugu.onceki}
          disabled={tasma === 'sag'}
          onClick={() => oklaKaydir(-1)}
        >
          <ChevronLeft size={16} aria-hidden />
        </Button>
      ) : null}
      <div className="relative min-w-0 flex-1">
        <div
          ref={listeRef}
          role="tablist"
          aria-label={ariaLabel}
          className="flex snap-x snap-proximity gap-2 overflow-x-auto border-b border-natural-border-subtle pb-1 [scrollbar-width:thin] pointer-coarse:[scrollbar-width:none] pointer-coarse:[&::-webkit-scrollbar]:hidden"
        >
          {sekmeler.map((sekme, index) => {
            const seciliMi = sekme.id === aktif;
            return (
              <button
                key={sekme.id}
                type="button"
                role="tab"
                id={sekmeTabId(panelIdOneki, sekme.id)}
                aria-selected={seciliMi}
                aria-controls={sekmePanelId(panelIdOneki, sekme.id)}
                tabIndex={seciliMi ? 0 : -1}
                onClick={() => onSecim(sekme.id)}
                onKeyDown={(e) => klavye(e, index)}
                className={cn(
                  'flex min-h-11 shrink-0 snap-start items-center gap-2 rounded-t-2xl px-5 py-2 text-caption font-semibold transition-colors',
                  ODAK,
                  seciliMi
                    ? 'bg-natural-sage text-natural-surface-raised shadow-xs'
                    : 'text-natural-accent hover:bg-natural-cream hover:text-natural-text',
                )}
              >
                <sekme.icon size={14} aria-hidden />
                {sekme.etiket}
              </button>
            );
          })}
        </div>
        {/* Kenar solması — yalnız taşma varken; dekoratif */}
        <div
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-natural-surface to-transparent',
            tasma === 'sol' || tasma === 'iki' ? 'block' : 'hidden',
          )}
        />
        <div
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-natural-surface to-transparent',
            tasma === 'sag' || tasma === 'iki' ? 'block' : 'hidden',
          )}
        />
      </div>
      {oklarGorunur ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="shrink-0"
          aria-label={UI_METIN.sekmeCubugu.sonraki}
          disabled={tasma === 'sol'}
          onClick={() => oklaKaydir(1)}
        >
          <ChevronRight size={16} aria-hidden />
        </Button>
      ) : null}
    </div>
  );
}
