import type { ReactElement } from 'react';
import { SettingsShell } from '../../../features/settings/components/settings-shell';
import { ErrorState } from '../../../components/ui/error-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { MASAUSTU_METIN } from '../../../features/masaustu/messages';
import { useYedekDurumu } from '../../../features/masaustu/yedek-durumu';
import { YedekKartlari } from '../../../features/masaustu/yedek-karti';
import { masaustuKoprusu } from '../../../lib/masaustu';

// routes/settings/okul/yedekleme.tsx — Y8-3 kartı P3-3, G16: Ayarlar → Okul → Yedekleme. Durum `useYedekDurumu` ile
// sorulur (sürerken saniyede bir, boşta 5 dakikada bir); kartlar `features/masaustu/yedek-karti.tsx`tedir (son yedek,
// yedek klasörü; Y8-4: yedekten geri yükleme ve bu kopyayı kapatma).
// Durumlar: yükleniyor = iskelet · boş = hiç yedek yok (kartta) · hata = durum okunamadı (Tekrar dene).

const S = MASAUSTU_METIN.yedek.sayfa;

export default function YedeklemeSettingsPage(): ReactElement {
  const kopru = masaustuKoprusu();
  const { durum, yukleniyor, hata, yenile } = useYedekDurumu();

  let icerik: ReactElement;
  if (hata || kopru === null) {
    icerik = <ErrorState baslik={S.okunamadi} onTekrarDene={() => void yenile()} />;
  } else if (yukleniyor || durum === null) {
    icerik = (
      <div role="status" aria-label={S.yukleniyor} className="flex max-w-2xl flex-col gap-4">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  } else {
    icerik = <YedekKartlari durum={durum} kopru={kopru} yenile={yenile} />;
  }
  return <SettingsShell>{icerik}</SettingsShell>;
}
