import { useRef, useState, type ReactElement } from 'react';
import { CircleAlert, Info } from 'lucide-react';
import type { GuncellemeDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { IlerlemeCubugu } from '../../components/ui/ilerleme-cubugu';
import { UyariKutusu } from '../../components/ui/uyari-kutusu';
import { GuncellemeOnayi, guncellemeEngeliMetni } from './guncelleme-onayi';
import { MASAUSTU_METIN } from './messages';
import { yedekTarihi } from './yedek-durumu';

// features/masaustu/guncelleme-karti.tsx — Y8-5 kartı P3-3, G16: Ayarlar → Okul → Güncelleme sayfasının iki kartı
// (sayfa yükleniyor / hata durumlarını kendisi çizer, okunan durumu buraya verir).
// · "Sürüm ve güncelleme" (`#ayar-guncelleme`): kurulu sürüm, son denetimin zamanı ("Henüz denetlenmedi" dahil), durum
//   satırı (güncel / aranıyor / indiriliyor + yüzde / hazır + sürüm), elle denetimin hatası ve "Denetle" (köprüde
//   `guncellemeDenetle`; beklerken meşgul, ikinci basış çağrı üretmez; bitince durum yeniden sorulur). Güncelleme bu
//   çalıştırmada kullanılamıyorsa (`etkin: false`) "Denetle" kapalıdır ve nedeni yazar.
// · "Güncellemeyi kur" (`#ayar-guncelleme-kur`): hazırsa G15'in düğmesi (engel varken kapalı, nedeni yazılı); değilse
//   kurulmayı bekleyen sürüm olmadığı. Boş durum karşılığı "Program güncel."dir.

const U = MASAUSTU_METIN.guncelleme;
const S = U.sayfa;

type GuncellemeKoprusu = Pick<IlkadimKoprusu, 'guncellemeDenetle' | 'guncellemeKur'>;

function durumMetni(d: GuncellemeDurumu): string {
  switch (d.asama) {
    case 'denetleniyor':
      return S.durumlar.denetleniyor;
    case 'indiriliyor':
      return S.durumlar.indiriliyor(d.yeniSurum ?? '', d.yuzde ?? 0);
    case 'hazir':
      return d.yeniSurum ? S.durumlar.hazir(d.yeniSurum) : S.durumlar.guncel;
    case 'bos':
      return S.durumlar.guncel;
  }
}

export function GuncellemeKartlari({
  durum,
  kopru,
  yenile,
}: {
  durum: GuncellemeDurumu;
  kopru: GuncellemeKoprusu;
  yenile: () => Promise<void>;
}): ReactElement {
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <SurumKarti durum={durum} kopru={kopru} yenile={yenile} />
      <KurKarti durum={durum} kopru={kopru} yenile={yenile} />
    </div>
  );
}

function SurumKarti({
  durum,
  kopru,
  yenile,
}: {
  durum: GuncellemeDurumu;
  kopru: GuncellemeKoprusu;
  yenile: () => Promise<void>;
}): ReactElement {
  const [denetleniyor, setDenetleniyor] = useState(false);
  const ucusta = useRef(false);

  const denetle = async () => {
    if (ucusta.current) return;
    ucusta.current = true;
    setDenetleniyor(true);
    try {
      await kopru.guncellemeDenetle();
    } catch {
      // Hata durumu ana süreçten okunur (`sonHata`); köprü fırlatırsa durum yeniden sorulur.
    }
    await yenile();
    ucusta.current = false;
    setDenetleniyor(false);
  };

  const suruyor = durum.asama === 'denetleniyor' || durum.asama === 'indiriliyor';
  return (
    <Card id="ayar-guncelleme" className="scroll-mt-24">
      <CardHeader>
        <CardTitle className="font-display font-bold">{S.surumBaslik}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <p className="text-body text-natural-text-secondary">{S.surumAciklama}</p>
        <dl className="grid grid-cols-2 gap-4 rounded-xl border border-natural-border-subtle bg-natural-surface px-4 py-3">
          <div className="flex flex-col gap-1">
            <dt className="text-caption text-natural-text-muted">{S.kuruluSurum}</dt>
            <dd className="text-subtitle font-semibold tabular-nums text-natural-text-strong">{durum.surum}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-caption text-natural-text-muted">{S.sonDenetim}</dt>
            <dd className="text-subtitle font-semibold tabular-nums text-natural-text-strong">
              {durum.sonDenetim ? yedekTarihi(durum.sonDenetim) : S.henuzDenetlenmedi}
            </dd>
          </div>
        </dl>
        <div role="status" aria-label={S.durumEtiketi} className="flex flex-col gap-2">
          <p className="text-body font-semibold tabular-nums text-natural-text">{durumMetni(durum)}</p>
          {durum.asama === 'indiriliyor' ? (
            <IlerlemeCubugu deger={durum.yuzde ?? 0} etiket={S.durumEtiketi} size="sm" />
          ) : null}
        </div>
        {durum.sonHata ? (
          <UyariKutusu tone="danger" icon={<CircleAlert size={16} />}>
            {S.hatalar[durum.sonHata]}
          </UyariKutusu>
        ) : null}
        {!durum.etkin ? (
          <UyariKutusu tone="info" icon={<Info size={16} />}>
            {S.kapali}
          </UyariKutusu>
        ) : null}
        <div>
          <Button
            variant="secondary"
            loading={denetleniyor}
            disabled={!durum.etkin || suruyor}
            onClick={() => void denetle()}
          >
            {S.denetle}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function KurKarti({
  durum,
  kopru,
  yenile,
}: {
  durum: GuncellemeDurumu;
  kopru: GuncellemeKoprusu;
  yenile: () => Promise<void>;
}): ReactElement {
  const hazir = durum.asama === 'hazir' && durum.yeniSurum !== null;
  return (
    <Card id="ayar-guncelleme-kur" className="scroll-mt-24">
      <CardHeader>
        <CardTitle className="font-display font-bold">{S.kurBaslik}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <p className="text-body text-natural-text-secondary">{S.kurAciklama}</p>
        {hazir && durum.yeniSurum ? (
          <div className="flex flex-col items-start gap-3">
            {durum.engel ? (
              <p className="text-caption text-natural-text-secondary">{guncellemeEngeliMetni(durum.engel)}</p>
            ) : null}
            <GuncellemeOnayi
              yeniSurum={durum.yeniSurum}
              notlar={durum.notlar}
              engel={durum.engel}
              kur={() => kopru.guncellemeKur()}
              yenile={yenile}
            />
          </div>
        ) : (
          <p className="text-body text-natural-text">{S.kurulacakYok}</p>
        )}
      </CardContent>
    </Card>
  );
}
