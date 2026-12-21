import type { AyarSayfasi } from '../ayar-gruplari';
import { SETTINGS_METIN } from '../messages';
import { SayfaSekmeleri } from '../../../components/ui/sayfa-sekmeleri';

// G55 Dalga 2 — grup içi şerit (spec §5.2, ≤3 öğe). Grup şeridinin ALTINDA
// ikinci bir pill satırı hiyerarşiyi silerdi (D-6): burada alt çizgili sekme —
// aktif öğe accent alt çizgi + koyu metin, hairline altta tüm genişlikte.
// Gerçek rota bağlantıları, `end` alt rotalı sayfada (`altRota` alanı) false — alt
// rotada da sayfa sekmesi aktif kalır (bugün alt rotalı kayıt yok; sözleşme geneldir).
// Tek sayfalı grupta kabuk bu bileşeni HİÇ render etmez.
// Mobilde KALIR (spec §5.3); dar ekranda yatay kaydırılır, sayfa taşmaz.
//
// G113 Dalga 1 · T7 — görünüm ve davranış ortak `SayfaSekmeleri` bileşenindedir (components/ui/sayfa-sekmeleri.tsx):
// aynı sınıf dizesi ve aynı "dar ekranda şerit taşarsa aktif sayfa görünür alana kaydırılır" efekti (G93-B, spec
// §1.2 B1; yalnız gerçekten taşarken). Bu bileşen yalnız ayar sayfalarını sekme tanımına çevirir. Bilinçli fark:
// `SayfaSekmeleri`, nav'ın hemen ardından aktif sayfa adını yalnız ekran okuyucuya görünen bir `h2` olarak ekler ve
// SekmeBasligiContext'e yazar (sayfa kabuğu belge başlığına sekme adını ekleyebilsin diye).
export function SayfaSeridi({ sayfalar }: { sayfalar: AyarSayfasi[] }) {
  return (
    <SayfaSekmeleri
      sekmeler={sayfalar.map((sayfa) => ({
        id: sayfa.kimlik,
        etiket: sayfa.ad,
        to: sayfa.rota,
        end: !sayfa.altRota,
      }))}
      ariaLabel={SETTINGS_METIN.kabuk.sayfaSeridi}
    />
  );
}
