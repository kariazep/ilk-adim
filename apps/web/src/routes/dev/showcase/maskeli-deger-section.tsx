// apps/web/src/routes/dev/showcase/maskeli-deger-section.tsx
// G26 Bölüm 2 Görev S5 — MaskeliDeger bileşeninin galeri bölümü.
// vasi-section.tsx/sofor-section.tsx anatomisi AYNEN: yerel ExampleCard/
// ControlGroup yardımcıları (o dosyalardan KOPYALANDI, cross-import
// EDİLMEZ — showcase bölümleri birbirinden İZOLE kalır). Örnek veri
// `@shared/mask`'ın GERÇEK çıktılarıyla üretilir (maskeleTelefon/
// maskeleEposta) — showcase kendi maskeleme mantığını İCAT ETMEZ.
import { useState } from 'react';
import { maskeleTelefon, maskeleEposta } from '@shared/mask';
import { MaskeliDeger } from '../../../components/ui/maskeli-deger';
import { MASKELEME_METIN } from '../../../features/privacy/reveal-messages';

function ExampleCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
      <p className="text-caption font-semibold text-natural-text-muted">{title}</p>
      {children}
    </div>
  );
}

function ControlGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">{title}</h3>
      <div className="mt-3">{children}</div>
    </div>
  );
}

const ORNEK_TELEFON_HAM = '05321112233';
const ORNEK_TELEFON_MASKELI = maskeleTelefon(ORNEK_TELEFON_HAM);
const ORNEK_EPOSTA_HAM = 'ayse.yilmaz@ornek.com';
const ORNEK_EPOSTA_MASKELI = maskeleEposta(ORNEK_EPOSTA_HAM);
// S5 Ö3 — gosterAria/gizleAria artık satır-bazlı (`kayit` parametresi); galeri
// sahte bir liste değil, bu yüzden sabit tek bir örnek ad yeterli.
const ORNEK_KAYIT_ADI = 'Ayşe Yılmaz';

// "Hata" örneği — onGoster HER ZAMAN reddeder; MaskeliDeger'in KENDİSİ bir
// toast/hata mesajı basmaz (saf sunum bileşeni), bu yüzden galeri kendi
// yerel state'iyle `onHata` tetiklendiğini gösterir (gerçek tüketicide bu
// genelde bir toast'tır — bkz. features/drivers/components/sofor-detay-
// dialog.tsx:tcToggle emsali, orada revealMutation.onError toast.error
// çağırır).
function HataOrnegi() {
  const [hataGosterildi, setHataGosterildi] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <MaskeliDeger
        maskeli={ORNEK_TELEFON_MASKELI}
        tam={ORNEK_TELEFON_HAM}
        onGoster={() => Promise.reject(new Error('yetkisiz'))}
        onHata={() => setHataGosterildi(true)}
        gosterEtiketi={MASKELEME_METIN.goster}
        gizleEtiketi={MASKELEME_METIN.gizle}
        gosterAriaLabel={MASKELEME_METIN.gosterAria('Telefon', ORNEK_KAYIT_ADI)}
        gizleAriaLabel={MASKELEME_METIN.gizleAria('Telefon', ORNEK_KAYIT_ADI)}
      />
      {hataGosterildi ? <p className="text-caption text-semantic-danger">{MASKELEME_METIN.hata}</p> : null}
    </div>
  );
}

export default function MaskeliDegerSection() {
  return (
    <>
      <ControlGroup title="Maskeli → Açık — @shared/mask:maskeleTelefon çıktısı, onGoster hemen çözülür">
        <p className="mb-3 text-caption text-natural-text-secondary">
          Kapalıyken yalnız maskeli değer DOM'dadır; "{MASKELEME_METIN.goster}" tıklanınca `onGoster`
          çağrılır (burada anında çözülen bir Promise), ardından tam değer görünür. "{MASKELEME_METIN.gizle}"
          değeri DOM'dan tamamen kaldırır — kapatma yeni bir çağrı/log ÜRETMEZ.
        </p>
        <ExampleCard title="Telefon">
          <MaskeliDeger
            maskeli={ORNEK_TELEFON_MASKELI}
            tam={ORNEK_TELEFON_HAM}
            onGoster={() => Promise.resolve()}
            gosterEtiketi={MASKELEME_METIN.goster}
            gizleEtiketi={MASKELEME_METIN.gizle}
            gosterAriaLabel={MASKELEME_METIN.gosterAria('Telefon', ORNEK_KAYIT_ADI)}
            gizleAriaLabel={MASKELEME_METIN.gizleAria('Telefon', ORNEK_KAYIT_ADI)}
          />
        </ExampleCard>
      </ControlGroup>

      <ControlGroup title="Bekleyen — Göster tıklanınca Button'ın `loading` durumu (Promise hiç çözülmez)">
        <p className="mb-3 text-caption text-natural-text-secondary">
          `onGoster` burada BİLİNÇLİ OLARAK hiç çözülmeyen bir Promise döner — dönen ikon (`Loader2`)
          Button bileşeninin `loading` prop'undan gelir, MaskeliDeger kendi spinner'ını İCAT ETMEZ.
        </p>
        <ExampleCard title="E-posta">
          <MaskeliDeger
            maskeli={ORNEK_EPOSTA_MASKELI}
            tam={ORNEK_EPOSTA_HAM}
            onGoster={() => new Promise<void>(() => {})}
            gosterEtiketi={MASKELEME_METIN.goster}
            gizleEtiketi={MASKELEME_METIN.gizle}
            gosterAriaLabel={MASKELEME_METIN.gosterAria('E-posta', ORNEK_KAYIT_ADI)}
            gizleAriaLabel={MASKELEME_METIN.gizleAria('E-posta', ORNEK_KAYIT_ADI)}
          />
        </ExampleCard>
      </ControlGroup>

      <ControlGroup title="Hata — onGoster reddedilirse fail-closed (değer AÇILMAZ)">
        <p className="mb-3 text-caption text-natural-text-secondary">
          `onGoster` reddedilince `acik` state'i false KALIR, yalnız `onHata` çağrılır — burada
          galerinin kendi yerel state'i bunu gösteriyor (gerçek tüketicide bu genelde bir toast'tır).
        </p>
        <ExampleCard title="Telefon (reddeden onGoster)">
          <HataOrnegi />
        </ExampleCard>
      </ControlGroup>

      <ControlGroup title="Boş değer — maskeli='' iken buton hiç render edilmez">
        <p className="mb-3 text-caption text-natural-text-secondary">
          Değer hiç yoksa (`maskeli=''`) MaskeliDeger YALNIZ boş bir gövde döner — çağıran kendi
          boş-hücre metnini ('—' gibi) kendisi basar, bu bileşen o metni İCAT ETMEZ.
        </p>
        <ExampleCard title="Boş alan">
          <MaskeliDeger
            maskeli=""
            tam=""
            gosterEtiketi={MASKELEME_METIN.goster}
            gizleEtiketi={MASKELEME_METIN.gizle}
            gosterAriaLabel={MASKELEME_METIN.gosterAria('Adres', ORNEK_KAYIT_ADI)}
            gizleAriaLabel={MASKELEME_METIN.gizleAria('Adres', ORNEK_KAYIT_ADI)}
          />
          <p className="text-caption text-natural-text-muted">(buton render edilmedi)</p>
        </ExampleCard>
      </ControlGroup>
    </>
  );
}
