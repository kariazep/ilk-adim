import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { PageContainer } from '../../../../components/layout/page-container';
import { Button } from '../../../../components/ui/button';
import { Card, CardContent } from '../../../../components/ui/card';
import { AdimPatikasi } from '../../../../components/ui/adim-patikasi';
import { FileTrigger } from '../../../../components/ui/file-trigger';
import { UyariKutusu } from '../../../../components/ui/uyari-kutusu';
import { Skeleton } from '../../../../components/ui/skeleton';
import { Checkbox } from '../../../../components/ui/checkbox';
import { Label } from '../../../../components/ui/label';
import { DatePicker } from '../../../../components/ui/date-picker';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../../components/ui/select';
import { KaydedilmemisUyari } from '../../../settings/components/kaydedilmemis-uyari';
import { classKeys, fetchClasses } from '../../../classes/api';
import { useLocations } from '../../../../hooks/use-locations';
import { CHILDREN_METIN } from '../../messages';
import { sablonIndir } from '../sablon';
import { useIceAktar } from '../use-ice-aktar';
import { OnizlemeTablosu } from './onizleme-tablosu';
import { SonucAdimi } from './sonuc-adimi';
import type { SinifSecenegi, IceAktarDurumu, DosyaHataKodu } from '../tipler';
import type { IceAktarOzeti, IceAktarKilitSebebi } from '../dogrula';

// features/children/import/components/ice-aktar-sihirbazi.tsx — G64 Dalga C
// Görev C5 (Sonnet-B) + G85-A (T1 güncelle onay kutusu, T2 CSV kabulü, T3
// partili sonuç, T4 kampüs seçimi). Excel/CSV'den öğrenci toplu içe aktarma
// sihirbazı: 3 adım (şablon indir → dosya yükle/önizle → sonuç), durum
// makinesi useIceAktar'da (C4/G85-A). Sınıf listesi (şablonun "Sınıflar"
// sayfası için) yalnız 1. adımda gerekir — bu bileşenin KENDİ sorgusu
// (bileşen içine sorgu yazılmaz ilkesi, teknik-mimari.md §10.2, ama bu
// YALNIZ hook'un sorumluluğundaki dry_run/yazma akışı için geçerli; sınıf
// listesi şablon üretiminin girdisi, içe aktarma DURUMUNUN parçası DEĞİL).
const DOSYA_KABUL = '.xlsx,.csv';

// G88-B (K3) — DatePicker/YYYY-MM-DD dönüşümü YEREL takvim bileşenleriyle
// (`new Date(y,m-1,d)` / `${y}-${pad(m)}-${pad(d)}`); `toISOString()`
// KULLANILMAZ — saat dilimi bir gün kaydırabilir (children/api.ts:childAge
// İLE AYNI gerekçe).
const ISO_TARIH = /^\d{4}-\d{2}-\d{2}$/;
function ikiHane(n: number): string {
  return String(n).padStart(2, '0');
}
function vadeToPickerDate(value: string | null): Date | undefined {
  if (!value || !ISO_TARIH.test(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}
function vadeToString(date: Date): string {
  return `${date.getFullYear()}-${ikiHane(date.getMonth() + 1)}-${ikiHane(date.getDate())}`;
}

export function IceAktarSihirbazi({ organizationId }: { organizationId: string }) {
  const M = CHILDREN_METIN.iceAktar;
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
    guncelle,
    setGuncelle,
    kampus,
    setKampus,
    guncellenecek,
    partiler,
    // G88-B (K3) — aidat vade alanı + planlı satır/fatura/özellik türevleri
    // (mevcut alanlar AYNEN korunur, hook sözleşmesi Sonnet-A/Dalga B).
    aidatVade,
    setAidatVade,
    planliSatirVar,
    aidatFatura,
    aidatOzellikKapali,
  } = useIceAktar(organizationId);

  const { locations, activeLocationId } = useLocations();

  // G85-A (T4) — çok kampüslü okulda varsayılan seçim aktif kampüs
  // (kullanıcı sihirbaza girdiğinde "içinde bulunduğu" kampüs önerilir);
  // 'all' (Tüm kampüsler görünümü) iken önerilecek TEK bir kampüs yoktur,
  // kampus null kalır (M.kampusSecimi.secilmedi yer tutucusu görünür).
  // `locations.length > 1` şartı BİLİNÇLİ: tek kampüslü okulda Select zaten
  // gizlidir (aşağıdaki Adim2) ve K4'e göre sunucu location_id'yi YOK SAYAR
  // — kampus'u gereksiz yere doldurmak (görünmeyen bir Select için) yalnız
  // fazladan bir alanı gövdeye taşırdı, hiçbir işlevi olmazdı. Kullanıcı
  // Select'ten AÇIKÇA bir kampüs seçtikten sonra (kampus !== null) bu efekt
  // BİR DAHA dokunmaz.
  useEffect(() => {
    if (kampus === null && locations.length > 1 && activeLocationId !== 'all') {
      setKampus(activeLocationId);
    }
  }, [activeLocationId, kampus, locations.length, setKampus]);

  return (
    <PageContainer
      title={M.baslik}
      actions={
        <Button variant="secondary" asChild>
          <Link to="/children">{M.geri}</Link>
        </Button>
      }
    >
      <AdimPatikasi adimlar={adimlar} ariaLabel={M.baslik} />
      {durum.adim === 1 ? (
        <Adim1 organizationId={organizationId} dosyaSec={dosyaSec} />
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
          yaziliyor={yaziliyor}
          iceAktar={iceAktar}
          guncelle={guncelle}
          setGuncelle={setGuncelle}
          kampus={kampus}
          setKampus={setKampus}
          guncellenecek={guncellenecek}
          aidatVade={aidatVade}
          setAidatVade={setAidatVade}
          planliSatirVar={planliSatirVar}
          aidatFatura={aidatFatura}
          aidatOzellikKapali={aidatOzellikKapali}
        />
      ) : durum.sonuc ? (
        <SonucAdimi sonuc={durum.sonuc} partiler={partiler} sifirla={sifirla} />
      ) : null}
      <KaydedilmemisUyari kirli={durum.adim === 2 && durum.satirlar.length > 0} />
    </PageContainer>
  );
}

function Adim1({
  organizationId,
  dosyaSec,
}: {
  organizationId: string;
  dosyaSec: (file: File) => Promise<void>;
}) {
  const M = CHILDREN_METIN.iceAktar;
  const classesQuery = useQuery({
    queryKey: classKeys.list(organizationId),
    queryFn: () => fetchClasses(organizationId),
    // Manuel "Tekrar dene" düğmesi zaten var — otomatik yeniden deneme
    // beklemeden hemen hata durumuna düşer (kura.tsx'teki
    // AYNI kalıp).
    retry: false,
  });

  const siniflar: SinifSecenegi[] = (classesQuery.data ?? []).map((c) => ({
    id: c.id,
    ad: c.name,
    academicYear: c.academicYear,
  }));

  return (
    <Card>
      <CardContent className="flex flex-col items-start gap-4 pt-6">
        <p className="text-body text-natural-text-secondary">{M.sablon.aciklama}</p>
        {classesQuery.isPending ? (
          <Skeleton className="h-11 w-48" />
        ) : classesQuery.isError ? (
          <UyariKutusu tone="danger">
            {CHILDREN_METIN.hata.aciklama}
            <div className="mt-2">
              <Button variant="secondary" onClick={() => void classesQuery.refetch()}>
                {CHILDREN_METIN.hata.tekrarDene}
              </Button>
            </div>
          </UyariKutusu>
        ) : (
          <div className="flex flex-col items-start gap-1">
            <Button variant="secondary" onClick={() => void sablonIndir(siniflar)}>
              {M.sablon.indir}
            </Button>
            <p className="text-caption text-natural-text-muted">{M.csvIpucu}</p>
          </div>
        )}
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
  yaziliyor,
  iceAktar,
  guncelle,
  setGuncelle,
  kampus,
  setKampus,
  guncellenecek,
  aidatVade,
  setAidatVade,
  planliSatirVar,
  aidatFatura,
  aidatOzellikKapali,
}: {
  durum: IceAktarDurumu;
  dosyaSec: (file: File) => Promise<void>;
  denemeYukleniyor: boolean;
  denemeHatasi: boolean;
  denemeyiYenile: () => void;
  ozet: IceAktarOzeti;
  kalanKota: number | null;
  kilit: IceAktarKilitSebebi | null;
  yaziliyor: boolean;
  iceAktar: () => void;
  guncelle: boolean;
  setGuncelle: (v: boolean) => void;
  kampus: string | null;
  setKampus: (v: string | null) => void;
  guncellenecek: number;
  aidatVade: string | null;
  setAidatVade: (v: string | null) => void;
  planliSatirVar: boolean;
  aidatFatura: number;
  aidatOzellikKapali: boolean;
}) {
  const M = CHILDREN_METIN.iceAktar;
  const { locations } = useLocations();
  // G85-A (T3) — birden çok parti varsa (dosya IMPORT_SATIR_TAVAN'ı aştıysa)
  // önizleme tablosu parti sütununu gösterir (tipler.ts:OnizlemeSatiri.parti,
  // use-ice-aktar.ts:dosyaSec damgalar).
  const partiSayisi = durum.satirlar.reduce((maks, satir) => Math.max(maks, satir.parti ?? 1), 1);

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
          {CHILDREN_METIN.hata.aciklama}
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={denemeyiYenile}>
              {CHILDREN_METIN.hata.tekrarDene}
            </Button>
            <FileTrigger variant="secondary" accept={DOSYA_KABUL} onFileSelect={(file) => void dosyaSec(file)}>
              {M.yukle.yeniDosya}
            </FileTrigger>
          </div>
        </UyariKutusu>
      ) : (
        <>
          <div className="flex flex-col gap-3 rounded-lg border border-natural-border-subtle p-4">
            <div className="flex items-start gap-2">
              <Checkbox
                id="ice-aktar-guncelle"
                checked={guncelle}
                onCheckedChange={(checked) => setGuncelle(checked === true)}
              />
              <div className="flex flex-col gap-1">
                <Label htmlFor="ice-aktar-guncelle">{M.guncelle.etiket}</Label>
                <p className="text-caption text-natural-text-muted">{M.guncelle.aciklama}</p>
              </div>
            </div>
            {locations.length > 1 ? (
              <div className="flex max-w-xs flex-col gap-1">
                <Label htmlFor="ice-aktar-kampus">{M.kampusSecimi.etiket}</Label>
                <Select value={kampus ?? undefined} onValueChange={(value) => setKampus(value)}>
                  <SelectTrigger id="ice-aktar-kampus">
                    <SelectValue placeholder={M.kampusSecimi.secilmedi} />
                  </SelectTrigger>
                  <SelectContent>
                    {locations.map((location) => (
                      <SelectItem key={location.id} value={location.id}>
                        {location.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-caption text-natural-text-muted">{M.kampusSecimi.aciklama}</p>
              </div>
            ) : null}
            {/* G88-B (K3) — "İlk vade tarihi" YALNIZ planlı (aidatPlani dolu)
                satır varken VE aidat özelliği açıkken görünür; özellik
                kapalıysa bunun yerine bir uyarı gösterilir (plan sütunu
                yok sayılır — satır hatası DEĞİL). */}
            {planliSatirVar && !aidatOzellikKapali ? (
              <div className="flex max-w-xs flex-col gap-1">
                <Label htmlFor="ice-aktar-aidat-vade">{M.aidatVade.etiket}</Label>
                <DatePicker
                  id="ice-aktar-aidat-vade"
                  value={vadeToPickerDate(aidatVade)}
                  onChange={(date) => setAidatVade(date ? vadeToString(date) : null)}
                  placeholder={M.aidatVade.secilmedi}
                />
                <p className="text-caption text-natural-text-muted">{M.aidatVade.aciklama}</p>
              </div>
            ) : null}
            {aidatOzellikKapali ? <UyariKutusu tone="warning">{M.aidatOzellikKapali}</UyariKutusu> : null}
          </div>
          <dl className="flex flex-wrap gap-6">
            <OzetOgesi etiket={M.yukle.ozet.toplam} deger={ozet.toplam} />
            <OzetOgesi etiket={M.yukle.ozet.hazir} deger={ozet.hazir} />
            <OzetOgesi etiket={M.yukle.ozet.guncellenecek} deger={guncellenecek} />
            <OzetOgesi etiket={M.yukle.ozet.hatali} deger={ozet.hatali} />
            <OzetOgesi etiket={M.yukle.ozet.zatenKayitli} deger={ozet.zatenKayitli} />
            <OzetOgesi
              etiket={M.yukle.ozet.kalanKota}
              deger={kalanKota === null ? M.yukle.ozet.sinirsiz : kalanKota}
            />
          </dl>
          {/* G88-B (K3) — özet şeridinin altında, ayrı bir paragraf: yalnız
              sunucu dry_run'da plan eşleşen yeni satır sayısı > 0 iken. */}
          {aidatFatura > 0 ? (
            <p className="text-body text-natural-text-secondary">{M.yukle.faturaOzeti(aidatFatura)}</p>
          ) : null}
          <OnizlemeTablosu satirlar={durum.satirlar} partiSayisi={partiSayisi} />
          <div className="flex flex-col items-start gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <Button loading={yaziliyor} disabled={kilit !== null} onClick={iceAktar}>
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
  const M = CHILDREN_METIN.iceAktar.dosyaHatalari;
  if (dosyaHatasi.kod === 'sutunEksik') return M.sutunEksik(dosyaHatasi.eksikBasliklar ?? []);
  return M[dosyaHatasi.kod];
}
