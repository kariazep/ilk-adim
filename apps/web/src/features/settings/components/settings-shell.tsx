import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Search } from 'lucide-react';
import { PageContainer } from '../../../components/layout/page-container';
import { PageHeader } from '../../../components/ui/page-header';
import { Input } from '../../../components/ui/input';
import { EmptyState } from '../../../components/ui/empty-state';
import { KonumCubugu } from './konum-cubugu';
import { GrupSeridi } from './grup-seridi';
import { SayfaSeridi } from './sayfa-seridi';
import { SETTINGS_METIN } from '../messages';
import { aramaEslesenler, type AramaSonucu } from '../ayar-dizini';
import { konumBul } from '../ayar-rotalari';
import { gorunurGruplar, grupBul } from '../ayar-gruplari';
import { useLocations } from '../../../hooks/use-locations';

// features/settings/components/settings-shell.tsx — G55 Dalga 2: 12 /settings/*
// rotasının ORTAK kabuğu. Konum URL'den türer (konumBul): breadcrumb + H1 = GRUP
// ADI (KARAR-018) + arama + grup şeridi (≤5, md+) + grup içi şerit (≤3, grup
// tek sayfalıysa HİÇ render edilmez). Hub'da (/settings) konum yok: H1 "Ayarlar",
// şerit yok. Şeritler yalnız görünür grupları listeler.
//
// Layout route (Outlet) YOKTUR: kabuk bileşen kompozisyonuyla her sayfada
// kullanılır.
//
// Arama: AYAR_DIZINI üzerinde ad+açıklama araması; sonuç satırı "Okul › Kampüsler"
// konumunu gösterir (spec §7.1); tıklanınca hedef rotaya #çıpa ile gidilir, effect
// ilgili ayara kaydırır.
export function SettingsShell({ children }: { children: ReactNode }) {
  // Y4-8 (F10) — "Kampüsler" sayfası şeritte ve ayar içi aramada yalnız kampüs sayısı 1'den büyükken listelenir.
  const kampusSayisi = useLocations().locations.length;
  const navigate = useNavigate();
  const location = useLocation();
  const [aranan, setAranan] = useState('');

  const konum = useMemo(() => konumBul(location.pathname), [location.pathname]);
  const gruplar = useMemo(() => gorunurGruplar(kampusSayisi), [kampusSayisi]);
  const grup = konum ? grupBul(konum.grup) : null;
  const gorunurGrup = konum ? gruplar.find((g) => g.slug === konum.grup) : undefined;

  const sonuclar = useMemo(() => aramaEslesenler(aranan, kampusSayisi), [aranan, kampusSayisi]);
  const aramada = aranan.trim() !== '';

  // #çıpa hedefine kaydırma + odak taşıma (G16; 20 deneme × 200 ms, reduced-motion
  // duyarlı; location.key bağımlılığı aynı çıpaya ikinci gidişte yeniden dener).
  useEffect(() => {
    const id = location.hash.slice(1);
    if (!id) return;
    const azaltilmisHareket = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let deneme = 0;
    const zamanlayici = window.setInterval(() => {
      deneme += 1;
      const hedef = document.getElementById(id);
      if (hedef) {
        // G55 Dalga 3 (spec §5.4) — hedef katlı bir bölümün içindeyse (ya da
        // bölümün kendisiyse) önce AÇ, kaydırmayı sonraki tike bırak (React
        // state güncellemesi asenkron; 200 ms sonra `hidden` kalkmış olur).
        // Deneme sayacı ilerler — 20 tavanı korunur. Bu adım olmadan arama
        // sonucu sessizce ölürdü (hidden öğeye scrollIntoView etkisiz).
        const kapaliDugme = hedef
          .closest('[data-katlanir-bolum]')
          ?.querySelector<HTMLButtonElement>('[data-katlanir-dugme][aria-expanded="false"]');
        if (kapaliDugme) {
          kapaliDugme.click();
          return;
        }
        if (!hedef.hasAttribute('tabindex')) hedef.setAttribute('tabindex', '-1');
        hedef.focus({ preventScroll: true });
        hedef.scrollIntoView({ behavior: azaltilmisHareket ? 'auto' : 'smooth', block: 'start' });
        window.clearInterval(zamanlayici);
      } else if (deneme >= 20) {
        window.clearInterval(zamanlayici);
      }
    }, 200);
    return () => window.clearInterval(zamanlayici);
  }, [location.key, location.hash]);

  const sonucSec = (ayar: AramaSonucu) => {
    setAranan('');
    void navigate(`${ayar.rota}#${ayar.cipa}`);
  };

  // Kabuk H1'i kendi PageHeader'ıyla çizer (PageContainer başlıksızdır); belge başlığı (sekme adı) H1 ile
  // AYNI değerden `belgeBasligi` olarak gelir, aksi hâlde tüm Ayarlar sayfaları yalnız ürün adını yazardı.
  return (
    <PageContainer belgeBasligi={grup ? grup.ad : SETTINGS_METIN.baslik}>
      {grup ? <KonumCubugu grup={grup} /> : null}
      <PageHeader title={grup ? grup.ad : SETTINGS_METIN.baslik} />
      <div className="flex flex-col gap-4">
        <div className="relative max-w-sm">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-natural-text-muted" />
          <Input
            type="search"
            value={aranan}
            onChange={(e) => setAranan(e.target.value)}
            aria-label={SETTINGS_METIN.arama.etiket}
            placeholder={SETTINGS_METIN.arama.placeholder}
            className="pl-10"
          />
        </div>
        {konum ? <GrupSeridi gruplar={gruplar} aktif={konum.grup} /> : null}
        {gorunurGrup && gorunurGrup.sayfalar.length > 1 ? <SayfaSeridi sayfalar={gorunurGrup.sayfalar} /> : null}
      </div>
      {aramada ? (
        sonuclar.length === 0 ? (
          <EmptyState title={SETTINGS_METIN.arama.sonucYok.baslik} description={SETTINGS_METIN.arama.sonucYok.aciklama} />
        ) : (
          <ul className="max-w-2xl divide-y divide-natural-border-subtle rounded-xl border border-natural-border-subtle bg-natural-surface-raised">
            {sonuclar.map((ayar) => (
              <li key={`${ayar.cipa}-${ayar.ad}`}>
                <button
                  type="button"
                  onClick={() => sonucSec(ayar)}
                  className="flex min-h-touch w-full flex-col gap-0.5 px-4 py-3 text-left transition-colors hover:bg-natural-cream focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-natural-accent"
                >
                  <span className="text-body font-semibold text-natural-text">{ayar.ad}</span>
                  <span className="text-caption text-natural-text-secondary">{ayar.aciklama}</span>
                  <span className="text-caption text-natural-text-muted">{ayar.konum}</span>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : (
        children
      )}
    </PageContainer>
  );
}
