import { Bus, UserRound } from 'lucide-react';
import { SekmeCubugu as OrtakSekmeCubugu, type SekmeTanimi } from '../../../components/ui/sekme-cubugu';
import { TRANSPORT_METIN } from '../messages';
import { DRIVERS_METIN } from '../../drivers/messages';

// G93-B — panel sarmalayıcısının yayacağı öznitelikler ortak bileşenden
// yeniden dışa aktarılır; varsayılan `panelIdOneki` 'servis'.
export { sekmePanelOzellikleri } from '../../../components/ui/sekme-cubugu';

// features/transport/components/servis-sekme-cubugu.tsx — G21 Faz 5-A:
// /transport sayfasının İKİ sekmeli seçicisi (Şoförler/Güzergahlar).
//
// G21 Devir kapanışı B ADIM 2 — render artık `components/ui/sekme-cubugu.tsx`
// (jenerik ortak bileşen) SARMALANIR; bu dosya YALNIZ kendi sekme kümesini/kimlik listesini/
// dışa açık adları taşır.
//
// G100 (2026-10-02, kullanıcı kararı) — sıra hiyerarşiktir: önce Şoförler,
// sonra şoföre bağlanan Güzergahlar. Varsayılan sekme HÂLÂ 'guzergahlar'
// (routes/transport/index.tsx'teki geri dönüş) — bu bilinçli bir karardır.
export type ServisSekmeId = 'guzergahlar' | 'soforler';

const SEKMELER: SekmeTanimi<ServisSekmeId>[] = [
  { id: 'soforler', etiket: DRIVERS_METIN.sekmeler.soforler, icon: UserRound },
  { id: 'guzergahlar', etiket: DRIVERS_METIN.sekmeler.guzergahlar, icon: Bus },
];

// routes/transport/index.tsx'in `?sekme=` URL parametresini doğrulaması
// (geçerli-kimlik kontrolü) İÇİN geçerli kimlik KÜMESİ burada (TEK kaynak —
// `SEKMELER`in KENDİSİNDEN türetilir, ayrı bir liste TEKRARLANMAZ).
export const SERVIS_SEKME_KIMLIKLERI: readonly ServisSekmeId[] = SEKMELER.map((sekme) => sekme.id);

export interface ServisSekmeCubuguProps {
  aktif: ServisSekmeId;
  onSecim: (sekme: ServisSekmeId) => void;
  panelIdOneki?: string;
}

export function ServisSekmeCubugu({ aktif, onSecim, panelIdOneki = 'servis' }: ServisSekmeCubuguProps) {
  return (
    <OrtakSekmeCubugu
      sekmeler={SEKMELER}
      aktif={aktif}
      onSecim={onSecim}
      ariaLabel={TRANSPORT_METIN.sayfa.baslik}
      panelIdOneki={panelIdOneki}
    />
  );
}
