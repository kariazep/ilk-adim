import { useMemo } from 'react';
import { Stat } from '../../../components/ui/stat';
import { ANNOUNCEMENTS_METIN, buAyMi } from '../messages';
import type { AnnouncementRow } from '../api';

// features/announcements/components/istatistik-seridi.tsx — Görev 13 Adım 1
// (brief AYNEN): "4 istatistik kartı (toplam/bu ay/hedef-genel/hedef-sınıf
// sayımları)". Kaynağın (4ff0a4c — eski uygulama, silindi —, satır 1138-1182) 4 kartı iletişim-simülasyon
// sayaçlarıydı (kayıtlı veli/SMS-simülasyon/e-posta-simülasyon) — MVP'de
// gönderim simülasyonu YOK (Toplu İletişim Yakında'ya taşındı); yerine
// gerçek `announcements` verisinden türeyen 4 sayım kondu. calendar/index.tsx
// (Görev 11) İLE AYNI kalıp: `Stat` bileşeni, `rows` HER ZAMAN rol-filtresi
// SONRASI (parent'tan staff-hedefli gizlenmiş) liste — arama/hedef-filtresi
// ÖNCESİ (kullanıcının o anki filtre seçimleri toplam sayıları ETKİLEMEZ).
export interface IstatistikSeridiProps {
  rows: AnnouncementRow[];
}

export function IstatistikSeridi({ rows }: IstatistikSeridiProps) {
  const stats = useMemo(
    () => ({
      toplam: rows.length,
      buAy: rows.filter((row) => buAyMi(row.publishedAt)).length,
      hedefGenel: rows.filter((row) => row.audience === 'all').length,
      hedefSinif: rows.filter((row) => row.audience === 'classes').length,
    }),
    [rows],
  );

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="duyuru-istatistik">
      <Stat label={ANNOUNCEMENTS_METIN.istatistik.toplam} value={stats.toplam} />
      <Stat label={ANNOUNCEMENTS_METIN.istatistik.buAy} value={stats.buAy} tone="success" />
      <Stat label={ANNOUNCEMENTS_METIN.istatistik.hedefGenel} value={stats.hedefGenel} />
      <Stat label={ANNOUNCEMENTS_METIN.istatistik.hedefSinif} value={stats.hedefSinif} />
    </div>
  );
}
