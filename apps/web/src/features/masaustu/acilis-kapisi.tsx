import { useEffect, useEffectEvent, useRef, useState, type ReactElement } from 'react';
import { LockKeyhole } from 'lucide-react';
import type {
  AcilisDurumu,
  AcilisHataNedeni,
  GeriYuklemeAdimi,
  GeriYuklemeGirisi,
  IlkadimKoprusu,
  YedekAdimi,
  YedekAlmaHatasi,
} from '@shared/masaustu-kopru';
import { Button } from '../../components/ui/button';
import { Card, CardContent } from '../../components/ui/card';
import { EmptyState } from '../../components/ui/empty-state';
import { PublicTemaDugmesi } from '../../components/layout/public-tema-dugmesi';
import { SuccessStep } from '../onboarding/components/success-step';
import { AcilisHatasi } from './acilis-hatasi';
import { GeriYuklemeIlerleme } from './geri-yukleme-ilerleme';
import { GeriYuklemeSihirbazi } from './geri-yukleme-sihirbazi';
import { GeriYuklemeSonucu, type GeriYuklemeSonucuBilgisi } from './geri-yukleme-sonucu';
import { IlerlemeEkrani } from './ilerleme-ekrani';
import { KapanisEkrani } from './kapanis-ekrani';
import { KilitEkrani } from './kilit-ekrani';
import { KopyaKapaliEkrani } from './kopya-kapali-ekrani';
import { KopyaKapatmaEkrani } from './kopya-kapatma-ekrani';
import { GeriYuklemeDugmesi, KapiKarti, KurtarmaFormu } from './kurtarma-formu';
import { KurulumSihirbazi } from './kurulum-sihirbazi';
import { MASAUSTU_METIN } from './messages';
import { ParolaBelirleme } from './parola-belirleme';
import { YedekKlasoruAdimi } from './yedek-klasoru-adimi';

// features/masaustu/acilis-kapisi.tsx — Y6-5 kartı A7, G1, G2; Y6-6 kartı A7, G1: masaüstü kapı sayfasının
// (`acilis.html`) kökü. Ana süreç pencereyi arka uçtan ÖNCE bu sayfayla açar; kilitlenince de pencereyi bu sayfaya
// getirir. Sayfa ana süreçle YALNIZ `window.ilkadim` köprüsü üzerinden konuşur (veritabanı istemcisi, yönlendirici,
// sorgu önbelleği ve oturum kancası bu ağaca GİRMEZ).
//
// Aşama → ekran: `aciliyor` → ilerleme ekranı · `sir-kurtarma` → kurtarma formu (yalnız anahtar) · `kurulum-gerekli`
// → sihirbaz · `parola-belirle` → parola belirleme → kurtarma anahtarı (onaydan sonra durum yeniden okunur) ·
// `yedek-klasoru` (Y8-3 kartı P3-1) → yedek klasörü adımı ("Devam" ya da "Şimdilik geç" sonrası durum yeniden okunur)
// · `kapaniyor` (Y8-3 kartı P3-2) → kapanış ekranı (yoklama SÜRER; hata varken de) · `kilitli` → kilit ekranı ·
// `kilit-bozuk` → hata ekranı (tek eylemi geri yükleme girişi) · `hata` (Y8-1 kartı A2) → açılış hata ekranı
// (nedenin metni, tanılama dosyası, "Kapat"; "Tekrar dene" yok) · `geri-yukleme` (Y8-4 kartı P3) → geri yükleme
// sihirbazı · `geri-yukleniyor` → adım ekranı · `geri-yukleme-bitti` → sonuç ekranı · `kopya-kapatiliyor` → kopyayı
// kapatma ekranı (hata varken iki yanıt) · `kopya-kapali` → kapalı kopya ekranı · `guncelleniyor` (Y8-5 kartı G17) →
// düğmesiz "Güncelleme kuruluyor" ekranı (yoklama sürer: kurulum başlatılamazsa kilit ekranı gelir) · `hazir` → `donus ?? '/'` adresine BİR kez geçiş;
// sihirbaz bu oturumda bittiyse geçişten önce bir kez "Okulunuz hazır." (düğmesi geçer)
// (yalnız `/` ile başlayan, `//` ve `/\` ile başlamayan yol; uymayan `/` sayılır).
//
// "Yedekten geri yükle" girişi (G1): kurulum sihirbazının ilk adımı, `sir-kurtarma`, `kilit-bozuk`, `kopya-kapali` ve
// bayrağı doğruysa `hata`. Kilit ekranında YOKTUR (G2). Geçilince durum yeniden okunur; kurulum bitmiş SAYILMAZ.
//
// Durum YOKLANIR yalnız `aciliyor`, `kapaniyor`, `geri-yukleniyor` ve `kopya-kapatiliyor` sürerken: yanıttan sonra
// `yoklamaAraligiMs` (250) bekleyip yeniden çağrılır — istekler üst üste binmez; öbür aşamalarda yoklama DURUR. Sihirbaz
// bitince, bir kilit formu `tamam` dönünce, yedek klasörü adımı ya da geri yükleme ekranı bitince durum BİR kez yeniden
// okunur (yeni aşama yoklananlardan biriyse yoklama yeniden başlar). Köprü reddederse hata ekranı ("Tekrar dene" okumayı yeniden başlatır). Y7-7 (G9) — köprü
// zorunludur: `acilis.tsx` köprü yoksa fırlatır.
//
// Ekran durumları: yükleniyor = ilerleme ekranı (ilk yanıt gelene dek yüzde 0) ve formlarda düğme `loading` · hata =
// durum okunamadı / arka uç açılamadı / form hata metinleri · "boş" durumu yoktur (liste ekranı değil).

type Ekran =
  | { tur: 'ilerleme'; yuzde: number; ilkKurulum: boolean }
  | { tur: 'sihirbaz' }
  | { tur: 'parola-belirle' }
  | { tur: 'yedek-klasoru' }
  | { tur: 'kapaniyor'; adim: YedekAdimi | null; hata: YedekAlmaHatasi | null }
  | { tur: 'basari'; donus: string | null }
  | { tur: 'kilitli'; beklemeSn: number }
  | { tur: 'sir-kurtarma'; beklemeSn: number }
  | { tur: 'kilit-bozuk' }
  | { tur: 'acilis-hatasi'; neden: AcilisHataNedeni; geriYuklenebilir: boolean; oncekiVeri: boolean }
  | { tur: 'geri-yukleme'; giris: GeriYuklemeGirisi }
  | { tur: 'geri-yukleniyor'; adim: GeriYuklemeAdimi }
  | { tur: 'geri-yukleme-bitti'; sonuc: GeriYuklemeSonucuBilgisi }
  | { tur: 'kopya-kapatiliyor'; adim: YedekAdimi | null; hata: YedekAlmaHatasi | null }
  | { tur: 'kopya-kapali'; tarih: string | null }
  | { tur: 'guncelleniyor' }
  | { tur: 'hata' };

function adreseGec(yol: string) {
  window.location.replace(yol);
}

// Ana süreçten gelen dönüş yolu yalnız uygulama içi bir yol olabilir; köken dışına çıkan biçimler `/` sayılır.
function guvenliYol(donus: string | null): string {
  if (donus === null || !donus.startsWith('/') || donus.startsWith('//') || donus.startsWith('/\\')) return '/';
  return donus;
}

export function AcilisKapisi({
  kopru,
  hazirOlunca = adreseGec,
  yoklamaAraligiMs = 250,
}: {
  kopru: IlkadimKoprusu;
  hazirOlunca?: (yol: string) => void;
  yoklamaAraligiMs?: number;
}): ReactElement {
  const [ekran, setEkran] = useState<Ekran>({ tur: 'ilerleme', yuzde: 0, ilkKurulum: false });
  const [okuma, setOkuma] = useState(0);
  const gecildi = useRef(false);
  // Sihirbaz bu oturumda tamamlandıysa parola onayından sonra "Okulunuz hazır." gösterilir (A7).
  const sihirbazBitti = useRef(false);
  const basariGosterildi = useRef(false);

  // Ana uygulamaya geçiş tek seferliktir.
  const hazirOl = useEffectEvent((yol: string) => {
    if (gecildi.current) return;
    gecildi.current = true;
    hazirOlunca(yol);
  });

  // "Okulunuz hazır." ekranının düğmesi (olay işleyicisi; tek seferlik geçiş kuralı aynı).
  const paneleGec = (yol: string) => {
    if (gecildi.current) return;
    gecildi.current = true;
    hazirOlunca(yol);
  };

  // Durumu bir kez yeniden okutur (yanıt `aciliyor` ise yoklama sürer).
  const yenidenOku = () => setOkuma((o) => o + 1);

  const durumuIsle = useEffectEvent((durum: AcilisDurumu): boolean => {
    switch (durum.asama) {
      case 'hazir':
        // Sihirbaz bu oturumda bittiyse son adımdan (yedek klasörü) sonra önce "Okulunuz hazır." gösterilir.
        if (sihirbazBitti.current && !basariGosterildi.current) {
          basariGosterildi.current = true;
          setEkran({ tur: 'basari', donus: durum.donus });
          return false;
        }
        hazirOl(guvenliYol(durum.donus));
        return false;
      case 'yedek-klasoru':
        setEkran({ tur: 'yedek-klasoru' });
        return false;
      case 'kapaniyor':
        setEkran({ tur: 'kapaniyor', adim: durum.adim, hata: durum.hata });
        return true;
      case 'kurulum-gerekli':
        setEkran({ tur: 'sihirbaz' });
        return false;
      case 'parola-belirle':
        setEkran({ tur: 'parola-belirle' });
        return false;
      case 'kilitli':
        setEkran({ tur: 'kilitli', beklemeSn: durum.beklemeSn });
        return false;
      case 'sir-kurtarma':
        setEkran({ tur: 'sir-kurtarma', beklemeSn: durum.beklemeSn });
        return false;
      case 'kilit-bozuk':
        setEkran({ tur: 'kilit-bozuk' });
        return false;
      case 'hata':
        setEkran({
          tur: 'acilis-hatasi',
          neden: durum.neden,
          geriYuklenebilir: durum.geriYuklenebilir,
          oncekiVeri: durum.oncekiVeri,
        });
        return false;
      case 'geri-yukleme':
        setEkran({ tur: 'geri-yukleme', giris: durum.giris });
        return false;
      case 'geri-yukleniyor':
        setEkran({ tur: 'geri-yukleniyor', adim: durum.adim });
        return true;
      case 'geri-yukleme-bitti':
        setEkran({ tur: 'geri-yukleme-bitti', sonuc: durum.sonuc });
        return false;
      case 'kopya-kapatiliyor':
        setEkran({ tur: 'kopya-kapatiliyor', adim: durum.adim, hata: durum.hata });
        return true;
      case 'kopya-kapali':
        setEkran({ tur: 'kopya-kapali', tarih: durum.tarih });
        return false;
      case 'aciliyor':
        setEkran({ tur: 'ilerleme', yuzde: durum.yuzde, ilkKurulum: durum.ilkKurulum });
        return true;
      case 'guncelleniyor':
        // Kurulum başlatılamazsa ana süreç arka ucu yeniden açar: yoklama sürer, gelen aşama (kilit) çizilir.
        setEkran({ tur: 'guncelleniyor' });
        return true;
    }
  });

  useEffect(() => {
    let iptal = false;
    let zamanlayici: ReturnType<typeof setTimeout> | undefined;
    const yokla = async () => {
      let durum: AcilisDurumu;
      try {
        durum = await kopru.acilisDurumu();
      } catch {
        if (!iptal) setEkran({ tur: 'hata' });
        return;
      }
      if (iptal) return;
      if (durumuIsle(durum)) zamanlayici = setTimeout(() => void yokla(), yoklamaAraligiMs);
    };
    void yokla();
    return () => {
      iptal = true;
      if (zamanlayici !== undefined) clearTimeout(zamanlayici);
    };
  }, [kopru, yoklamaAraligiMs, okuma]);

  return (
    <div className="flex min-h-dvh flex-col items-center gap-4 bg-natural-surface p-4 sm:justify-center">
      <div className="flex w-full max-w-2xl justify-end">
        <PublicTemaDugmesi />
      </div>
      {kapiEkrani(ekran, kopru)}
    </div>
  );

  // Bileşen DEĞİL, düz işlev: her çizimde yeni bileşen türü doğup formların durumu sıfırlanmasın.
  function kapiEkrani(e: Ekran, k: IlkadimKoprusu): ReactElement {
    const geriYukleme = { gec: () => k.geriYuklemeyeGec(), onGecildi: yenidenOku };
    switch (e.tur) {
      case 'sihirbaz':
        return (
          <KurulumSihirbazi
            onGonder={(girdi) => k.ilkKurulum(girdi)}
            onBitti={() => {
              sihirbazBitti.current = true;
              yenidenOku();
            }}
            geriYukleme={geriYukleme}
          />
        );
      case 'parola-belirle':
        return (
          <ParolaBelirleme
            hazirla={(parola) => k.parolaHazirla(parola)}
            onayla={() => k.parolaOnayla()}
            onOnaylandi={yenidenOku}
          />
        );
      case 'yedek-klasoru':
        return <YedekKlasoruAdimi kopru={k} onBitti={yenidenOku} />;
      case 'kapaniyor':
        return <KapanisEkrani adim={e.adim} hata={e.hata} kopru={k} />;
      case 'basari':
        return (
          <Card className="w-full max-w-lg">
            <CardContent className="flex flex-col gap-6 p-8">
              <img src="/favicon.svg" alt="" aria-hidden className="size-12" />
              <SuccessStep onGoToDashboard={() => paneleGec(guvenliYol(e.donus))} />
            </CardContent>
          </Card>
        );
      case 'kilitli':
        return (
          <KilitEkrani
            ac={(parola) => k.kilidiAc(parola)}
            kurtar={(girdi) => k.kurtarmaIleYenile(girdi)}
            onAcildi={yenidenOku}
            beklemeSn={e.beklemeSn}
          />
        );
      case 'sir-kurtarma':
        return (
          <KurtarmaFormu
            kip="sir"
            gonder={(anahtar) => k.sirlariKurtar(anahtar)}
            onTamam={yenidenOku}
            beklemeSn={e.beklemeSn}
            geriYukleme={geriYukleme}
          />
        );
      case 'kilit-bozuk':
        return (
          <EmptyState
            icon={<LockKeyhole aria-hidden className="size-6" />}
            tone="warning"
            title={MASAUSTU_METIN.kilitBozuk.baslik}
            description={MASAUSTU_METIN.kilitBozuk.aciklama}
            titleAs="h1"
            action={<GeriYuklemeDugmesi {...geriYukleme} aciklama={MASAUSTU_METIN.geriYukleme.kilitBozukNotu} />}
          />
        );
      case 'acilis-hatasi':
        return (
          <AcilisHatasi
            neden={e.neden}
            geriYuklenebilir={e.geriYuklenebilir}
            oncekiVeri={e.oncekiVeri}
            kopru={k}
            onGecildi={yenidenOku}
          />
        );
      case 'geri-yukleme':
        return <GeriYuklemeSihirbazi giris={e.giris} kopru={k} onBitti={yenidenOku} />;
      case 'geri-yukleniyor':
        return <GeriYuklemeIlerleme adim={e.adim} />;
      case 'geri-yukleme-bitti':
        return <GeriYuklemeSonucu sonuc={e.sonuc} kopru={k} onBitti={yenidenOku} />;
      case 'kopya-kapatiliyor':
        return <KopyaKapatmaEkrani adim={e.adim} hata={e.hata} kopru={k} />;
      case 'kopya-kapali':
        return <KopyaKapaliEkrani tarih={e.tarih} {...geriYukleme} />;
      case 'hata':
        return (
          <EmptyState
            title={MASAUSTU_METIN.acilis.hataBaslik}
            description={MASAUSTU_METIN.acilis.hataAciklama}
            titleAs="h1"
            action={
              <Button
                onClick={() => {
                  setEkran({ tur: 'ilerleme', yuzde: 0, ilkKurulum: false });
                  yenidenOku();
                }}
              >
                {MASAUSTU_METIN.acilis.tekrarDene}
              </Button>
            }
          />
        );
      case 'ilerleme':
        return <IlerlemeEkrani yuzde={e.yuzde} ilkKurulum={e.ilkKurulum} />;
      case 'guncelleniyor':
        return (
          <KapiKarti baslik={MASAUSTU_METIN.guncelleme.kuruluyor.baslik} aciklama={MASAUSTU_METIN.guncelleme.kuruluyor.aciklama}>
            <div
              role="status"
              aria-label={MASAUSTU_METIN.guncelleme.kuruluyor.etiket}
              className="h-1.5 animate-pulse rounded-full bg-natural-accent motion-reduce:animate-none"
            />
          </KapiKarti>
        );
    }
  }
}
