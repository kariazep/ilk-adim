import { Megaphone, FilePlus, Eye } from 'lucide-react';
import { SekmeCubugu as OrtakSekmeCubugu, type SekmeTanimi } from '../../../components/ui/sekme-cubugu';
import { ANNOUNCEMENTS_METIN } from '../messages';

// G93-B — panel sarmalayıcısının yayacağı öznitelikler ortak bileşenden
// yeniden dışa aktarılır; varsayılan `panelIdOneki` 'duyuru'.
export { sekmePanelOzellikleri } from '../../../components/ui/sekme-cubugu';

// features/announcements/components/sekme-cubugu.tsx — Başlangıçta (Görev 13):
// sözleşme (brief Interfaces) 5 sabit sekmeydi; 3 gerçek (pano/olustur/incele)
// + 2 Yakında (Toplu İletişim / Analitik) idi. Kaynak (4ff0a4c
// AnnouncementsPanel — eski uygulama, silindi —, satır 1086-1132) 3 üst-sekmeydi (list/communication/
// analytics — "list"in İÇİNDE create/view alt-durumlardı); o görev list'in 3
// iç durumunu EŞ DÜZEY sekmelere yükseltti (brief AYNEN "3 gerçek + 2
// Yakında"). Güncel durum aşağıdaki G87/G98 paragrafındadır.
//
// Görsel kalıp ortak `components/ui/sekme-cubugu.tsx`ten gelir —
// role=tablist + ikonlu buton + aktifte bg-natural-sage dolgu. Kaynağın
// kendi alt-sekme stili (border-b-2 alt çizgi) BİLEREK KULLANILMAZ — uygulama genelinde TEK bir sekme-çubuğu görsel dili
// (ikon+dolgu) tutarlılığı tercih edildi.
//
// G21 Devir kapanışı B EK ADIM (Opus kararı) — render
// `components/ui/sekme-cubugu.tsx` (jenerik ortak bileşen) SARMALANARAK
// yapılır; transport'un servis-sekme-cubugu.tsx'i de aynı şekilde ona
// bağlanır (`components/ui/` katman-nötrdür). Bu dosya YALNIZ kendi sekme
// kümesini/kimlik tipini/dışa açık `SekmeCubugu` adını taşır — çağıranlara
// (AnnouncementsPanel vb.) HİÇBİR ŞEY DEĞİŞMEZ.
//
// Y4-5a (F1) — tek yöneticili yerel uygulamada "Analitik" ve "Toplu İletişim"
// sekmeleri kalktı; Pano · Oluştur · İncele kalır. Bu iki sekmenin eski
// `?sekme=` yer imleri routes/announcements/index.tsx'teki "geçersiz sekme"
// davranışıyla başlangıç sekmesine düşer.
export type DuyuruSekmeId = 'pano' | 'olustur' | 'incele';

const SEKMELER: SekmeTanimi<DuyuruSekmeId>[] = [
  { id: 'pano', etiket: ANNOUNCEMENTS_METIN.sekmeler.pano, icon: Megaphone },
  { id: 'olustur', etiket: ANNOUNCEMENTS_METIN.sekmeler.olustur, icon: FilePlus },
  { id: 'incele', etiket: ANNOUNCEMENTS_METIN.sekmeler.incele, icon: Eye },
];

export interface SekmeCubuguProps {
  aktif: DuyuruSekmeId;
  onSecim: (sekme: DuyuruSekmeId) => void;
  panelIdOneki?: string;
}

export function SekmeCubugu({ aktif, onSecim, panelIdOneki = 'duyuru' }: SekmeCubuguProps) {
  return (
    <OrtakSekmeCubugu
      sekmeler={SEKMELER}
      aktif={aktif}
      onSecim={onSecim}
      ariaLabel={ANNOUNCEMENTS_METIN.liste.baslik}
      panelIdOneki={panelIdOneki}
    />
  );
}
