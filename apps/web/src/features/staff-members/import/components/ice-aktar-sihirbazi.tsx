import { Link } from 'react-router';
import { PageContainer } from '../../../../components/layout/page-container';
import { Button } from '../../../../components/ui/button';
import { Card, CardContent } from '../../../../components/ui/card';
import { AdimPatikasi } from '../../../../components/ui/adim-patikasi';
import { FileTrigger } from '../../../../components/ui/file-trigger';
import { UyariKutusu } from '../../../../components/ui/uyari-kutusu';
import { Skeleton } from '../../../../components/ui/skeleton';
import { Label } from '../../../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../../components/ui/select';
import { KaydedilmemisUyari } from '../../../settings/components/kaydedilmemis-uyari';
import type { LocationRow } from '../../../locations/api';
import { STAFF_MEMBERS_METIN } from '../../messages';
import { sablonIndir } from '../sablon';
import { useIceAktar } from '../use-ice-aktar';
import { OnizlemeTablosu } from './onizleme-tablosu';
import { SonucAdimi } from './sonuc-adimi';
import type { IceAktarDurumu, DosyaHataKodu } from '../tipler';
import type { IceAktarOzeti, IceAktarKilitSebebi } from '../dogrula';

// features/staff-members/import/components/ice-aktar-sihirbazi.tsx — G85-B
// (Dalga B, görev kartı adım 8). children/import/components/ice-aktar-
// sihirbazi.tsx'in (G64/G85-A) SADELEŞTİRİLMİŞ ikizi — Excel/CSV'den personel
// toplu içe aktarma sihirbazı: 3 adım (şablon indir → dosya yükle/önizle →
// sonuç), durum makinesi useIceAktar'da. Sınıf sorgusu YOK (şablon sınıf
// listesi istemez) — bu yüzden Adım 1'de children'ın AKSİNE ayrı bir veri
// sorgusu (useQuery) YOK, şablon indirme doğrudan tetiklenir.
//
// KAMPÜS (G114 Koşu D, C15 / KK17): birden çok AKTİF kampüslü okulda adım 1 ve adım 2'nin
// üstünde (dosya seçilmeden önce görünür; sonuç adımında çizilmez) kampüs seçici çıkar; seçim
// hook'ta tutulur, önizlemeye ve yazmaya `locationId` olarak gider. Kampüs listesi veri sorgusu
// DEĞİL, LocationContext'ten gelir (useLocations). Tek aktif kampüste seçici çizilmez.
const DOSYA_KABUL = '.xlsx,.csv';

export function IceAktarSihirbazi({ organizationId }: { organizationId: string }) {
  const M = STAFF_MEMBERS_METIN.iceAktar;
  const {
    durum,
    dosyaSec,
    sifirla,
    iceAktar,
    kilit,
    ozet,
    kalanKota,
    denemeYukleniyor,
    denemeHatasi,
    denemeyiYenile,
    yaziliyor,
    adimlar,
    kampusZorunlu,
    kampus,
    setKampus,
    kampusSecenekleri,
    kampusEksik,
  } = useIceAktar(organizationId);

  return (
    <PageContainer
      title={M.baslik}
      actions={
        <Button variant="secondary" asChild>
          <Link to="/staff">{M.geri}</Link>
        </Button>
      }
    >
      <AdimPatikasi adimlar={adimlar} ariaLabel={M.baslik} />
      {kampusZorunlu && durum.adim !== 3 ? (
        <KampusSecici kampus={kampus} setKampus={setKampus} secenekler={kampusSecenekleri} />
      ) : null}
      {durum.adim === 1 ? (
        <Adim1 dosyaSec={dosyaSec} />
      ) : durum.adim === 2 ? (
        <Adim2
          durum={durum}
          dosyaSec={dosyaSec}
          denemeYukleniyor={denemeYukleniyor}
          denemeHatasi={denemeHatasi}
          denemeyiYenile={denemeyiYenile}
          ozet={ozet}
          kalanKota={kalanKota}
          kilit={kilit}
          kampusEksik={kampusEksik}
          yaziliyor={yaziliyor}
          iceAktar={iceAktar}
        />
      ) : durum.sonuc ? (
        <SonucAdimi sonuc={durum.sonuc} sifirla={sifirla} />
      ) : null}
      <KaydedilmemisUyari kirli={durum.adim === 2 && durum.satirlar.length > 0} />
    </PageContainer>
  );
}

// G114 Koşu D (C15 / KK17) — içe aktarılan personelin kampüsü. Yalnız aktif kampüsler sunulur;
// seçilmemişken placeholder görünür ve "İçe aktar" kapalı kalır (Adim2 kilit metni).
function KampusSecici({
  kampus,
  setKampus,
  secenekler,
}: {
  kampus: string;
  setKampus: (kampusId: string) => void;
  secenekler: LocationRow[];
}) {
  const M = STAFF_MEMBERS_METIN.iceAktar;

  return (
    <div className="flex max-w-xs flex-col gap-1">
      <Label htmlFor="personel-ice-aktar-kampus" required>
        {M.kampusSecimi.etiket}
      </Label>
      <Select value={kampus} onValueChange={setKampus}>
        <SelectTrigger id="personel-ice-aktar-kampus">
          <SelectValue placeholder={M.kampusSecimi.secilmedi} />
        </SelectTrigger>
        <SelectContent>
          {secenekler.map((location) => (
            <SelectItem key={location.id} value={location.id}>
              {location.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-caption text-natural-text-muted">{M.kampusSecimi.aciklama}</p>
    </div>
  );
}

function Adim1({ dosyaSec }: { dosyaSec: (file: File) => Promise<void> }) {
  const M = STAFF_MEMBERS_METIN.iceAktar;

  return (
    <Card>
      <CardContent className="flex flex-col items-start gap-4 pt-6">
        <p className="text-body text-natural-text-secondary">{M.sablon.aciklama}</p>
        <div className="flex flex-col items-start gap-1">
          <Button variant="secondary" onClick={() => void sablonIndir()}>
            {M.sablon.indir}
          </Button>
          <p className="text-caption text-natural-text-muted">{M.csvIpucu}</p>
        </div>
        <FileTrigger accept={DOSYA_KABUL} onFileSelect={(file) => void dosyaSec(file)}>
          {M.yukle.sec}
        </FileTrigger>
      </CardContent>
    </Card>
  );
}

function Adim2({
  durum,
  dosyaSec,
  denemeYukleniyor,
  denemeHatasi,
  denemeyiYenile,
  ozet,
  kalanKota,
  kilit,
  kampusEksik,
  yaziliyor,
  iceAktar,
}: {
  durum: IceAktarDurumu;
  dosyaSec: (file: File) => Promise<void>;
  denemeYukleniyor: boolean;
  denemeHatasi: boolean;
  denemeyiYenile: () => void;
  ozet: IceAktarOzeti;
  kalanKota: number | null;
  kilit: IceAktarKilitSebebi | null;
  kampusEksik: boolean;
  yaziliyor: boolean;
  iceAktar: () => void;
}) {
  const M = STAFF_MEMBERS_METIN.iceAktar;

  return (
    <div className="flex flex-col gap-4">
      {durum.dosyaAdi ? (
        <p className="text-caption text-natural-text-muted">{M.yukle.secili(durum.dosyaAdi)}</p>
      ) : null}
      {durum.dosyaHatasi ? (
        <>
          <UyariKutusu tone="danger">{dosyaHatasiMetni(durum.dosyaHatasi)}</UyariKutusu>
          <div>
            <FileTrigger accept={DOSYA_KABUL} onFileSelect={(file) => void dosyaSec(file)}>
              {M.yukle.sec}
            </FileTrigger>
          </div>
        </>
      ) : denemeYukleniyor ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-40 w-full" />
          <p role="status" className="text-caption text-natural-text-muted">
            {M.yukle.yenileniyor}
          </p>
        </div>
      ) : denemeHatasi ? (
        <UyariKutusu tone="danger">
          {STAFF_MEMBERS_METIN.hata.aciklama}
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={denemeyiYenile}>
              {STAFF_MEMBERS_METIN.hata.tekrarDene}
            </Button>
            <FileTrigger variant="secondary" accept={DOSYA_KABUL} onFileSelect={(file) => void dosyaSec(file)}>
              {M.yukle.yeniDosya}
            </FileTrigger>
          </div>
        </UyariKutusu>
      ) : (
        <>
          <dl className="flex flex-wrap gap-6">
            <OzetOgesi etiket={M.yukle.ozet.toplam} deger={ozet.toplam} />
            <OzetOgesi etiket={M.yukle.ozet.hazir} deger={ozet.hazir} />
            <OzetOgesi etiket={M.yukle.ozet.hatali} deger={ozet.hatali} />
            <OzetOgesi etiket={M.yukle.ozet.zatenKayitli} deger={ozet.zatenKayitli} />
            <OzetOgesi
              etiket={M.yukle.ozet.kalanKota}
              deger={kalanKota === null ? M.yukle.ozet.sinirsiz : kalanKota}
            />
          </dl>
          <OnizlemeTablosu satirlar={durum.satirlar} />
          <div className="flex flex-col items-start gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <Button loading={yaziliyor} disabled={kilit !== null || kampusEksik} onClick={iceAktar}>
                {M.yukle.iceAktar}
              </Button>
              <FileTrigger variant="secondary" accept={DOSYA_KABUL} onFileSelect={(file) => void dosyaSec(file)}>
                {M.yukle.yeniDosya}
              </FileTrigger>
            </div>
            {kilit ? (
              <p role="status" className="text-caption text-natural-text-muted">
                {M.yukle.kilit[kilit]}
              </p>
            ) : kampusEksik ? (
              <p role="status" className="text-caption text-natural-text-muted">
                {M.yukle.kilit.kampus}
              </p>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

function OzetOgesi({ etiket, deger }: { etiket: string; deger: number | string }) {
  return (
    <div className="flex flex-col">
      <dt className="text-caption text-natural-text-muted">{etiket}</dt>
      <dd className="text-subtitle font-semibold text-natural-text">{deger}</dd>
    </div>
  );
}

function dosyaHatasiMetni(dosyaHatasi: { kod: DosyaHataKodu; eksikBasliklar?: string[] }): string {
  const M = STAFF_MEMBERS_METIN.iceAktar.dosyaHatalari;
  if (dosyaHatasi.kod === 'sutunEksik') return M.sutunEksik(dosyaHatasi.eksikBasliklar ?? []);
  return M[dosyaHatasi.kod];
}
