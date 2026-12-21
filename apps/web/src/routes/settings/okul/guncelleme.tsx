import type { ReactElement } from 'react';
import { SettingsShell } from '../../../features/settings/components/settings-shell';
import { ErrorState } from '../../../components/ui/error-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { MASAUSTU_METIN } from '../../../features/masaustu/messages';
import { useGuncellemeDurumu } from '../../../features/masaustu/guncelleme-durumu';
import { GuncellemeKartlari } from '../../../features/masaustu/guncelleme-karti';
import { masaustuKoprusu } from '../../../lib/masaustu';

// routes/settings/okul/guncelleme.tsx — Y8-5 kartı P3-3, G16: Ayarlar → Okul → Güncelleme. Durum
// `useGuncellemeDurumu` ile sorulur (denetlenirken ve indirilirken 2 sn'de bir, öbür durumlarda 5 dakikada bir);
// kartlar `features/masaustu/guncelleme-karti.tsx`tedir (sürüm ve denetim; güncellemeyi kurma).
// Durumlar: yükleniyor = iskelet · boş = "Program güncel." (kartta) · hata = durum okunamadı (Tekrar dene).

const S = MASAUSTU_METIN.guncelleme.sayfa;

export default function GuncellemeSettingsPage(): ReactElement {
  const kopru = masaustuKoprusu();
  const { durum, yukleniyor, hata, yenile } = useGuncellemeDurumu();

  let icerik: ReactElement;
  if (hata || kopru === null) {
    icerik = <ErrorState baslik={S.okunamadi} onTekrarDene={() => void yenile()} />;
  } else if (yukleniyor || durum === null) {
    icerik = (
      <div role="status" aria-label={S.yukleniyor} className="flex max-w-2xl flex-col gap-4">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  } else {
    icerik = <GuncellemeKartlari durum={durum} kopru={kopru} yenile={yenile} />;
  }
  return <SettingsShell>{icerik}</SettingsShell>;
}
