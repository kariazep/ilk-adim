import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldAlert, ShieldLock, FileText } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { belgeAdiylaYazdir } from '../../../lib/print';
import { logCommunication } from '../../communication/api';
import { fetchRegistrationFormData, registrationFormKeys, type KayitFormuTuru } from '../api';
import { EK1_SURUM, REGISTRATION_FORMS_METIN, mapRegistrationFormsError } from '../messages';
import { useSaglikKilidi } from '../../masaustu/saglik-kilidi';
import { MASAUSTU_METIN } from '../../masaustu/messages';
import { Ek1Form } from './ek1-form';
import { OgrenciBilgiFormu } from './ogrenci-bilgi-formu';

// features/registration-forms/components/toplu-baski.tsx — G46 Dalga E Görev
// E1. Kalıp `evrak-ozet.tsx`'in toplu tebligat state kapısı (query → efekt →
// belgeAdiylaYazdir → log_communication, print-alanlari KVKK bekçisi: alan
// yalnız yazdırma anında DOM'da) ile `kayit-formu-modal.tsx`'in "veri + kapı
// → yazdır → logla" iki aşamalı efekt çifti BİRLEŞTİRİLDİ: burada N öğrenci
// için TEK sorguyla EK-1 ya da Öğrenci Bilgi Formu üretilir. Sözleşme
// (`veli-sozlesmesi`) toplu YOK (K-G46-4 — TCKN + elle alanlar tekil akışa
// özgü); bu dosyada o slug `Exclude` ile TİP düzeyinde dışlanır, render
// edilen düğme TAM İKİ'dir.
export const TOPLU_UST_SINIR = 100;

export interface TopluKayitFormuDugmeleriProps {
  orgId: string;
  childIds: readonly string[];
  okulAdi: string;
  kampusEtiketi?: string;
}

type TopluKayitFormuTuru = Exclude<KayitFormuTuru, 'veli-sozlesmesi'>;

const T = REGISTRATION_FORMS_METIN.toplu;

export function TopluKayitFormuDugmeleri({ orgId, childIds, okulAdi, kampusEtiketi }: TopluKayitFormuDugmeleriProps) {
  const [aktif, setAktif] = useState<TopluKayitFormuTuru | null>(null);
  const [yazdiriliyor, setYazdiriliyor] = useState(false);

  const n = childIds.length;
  const ustSinirAsimi = n > TOPLU_UST_SINIR;
  const disabled = n === 0 || ustSinirAsimi;

  // Y6-7 envanter 7, K-Y6-21 (a) — disk şifrelemesi açık değilken Öğrenci Bilgi Formu toplu baskısı hiç üretilmez:
  // düğme kapalı, altında "kilitli" notu; form verisi istenmez (önbellekteki de basılmaz). EK-1 çalışır.
  const saglikKilidi = useSaglikKilidi();
  const obfKapali = saglikKilidi.yukleniyor || saglikKilidi.kilitli;
  const aktifKapali = aktif === 'ogrenci-bilgi-formu' && obfKapali;

  const query = useQuery({
    queryKey: registrationFormKeys.form(orgId, aktif ?? 'acil-durum-formu', childIds),
    queryFn: () => fetchRegistrationFormData(orgId, aktif as KayitFormuTuru, childIds),
    enabled: aktif !== null && n > 0 && n <= TOPLU_UST_SINIR && !aktifKapali,
  });
  // `query.data` yerel bir `const`e alınır — TS'in ileride bir kapanış
  // (`.map` gövdesi) içinde bir NESNE ÖZELLİĞİNİ (`query.data`) değil, düz bir
  // yerel değişkeni daraltabilmesi için (property-access daraltması kapanış
  // sınırından İÇERİ TAŞINMAZ; yerel `const` taşınır — doğrulandı).
  const veri = aktifKapali ? undefined : query.data;

  // Efekt A — veri gelince yazdırma kapısını AÇAR (kayit-formu-modal.tsx'in
  // İKİ AŞAMALI kalıbı: veri + kapı → print alanı DOM'a girer → Efekt B
  // tetiklenir). Aynı türe ikinci tıklamada `aktif` null'dan türe DÖNDÜĞÜNDE
  // bu efekt yeniden çalışır (veri önbellekten anında gelmiş olsa da).
  useEffect(() => {
    if (veri && aktif && !yazdiriliyor) {
      setYazdiriliyor(true);
    }
    // `yazdiriliyor` bağımlılığa eklenmesi döngü YARATMAZ: true olduğunda
    // `!yazdiriliyor` koşulu kendini kapatır (G62 exhaustive-deps).
  }, [veri, aktif, yazdiriliyor]);

  // Efekt B — print alanı DOM'a girdikten SONRA yazdır + TEK log_communication
  // çağrısı (loglaVeYut ilkesi: log hatası ana eylemi — yazdırma zaten
  // gerçekleşti — BLOKLAMAZ). `yazdiriliyor` false→true olduğunda tetiklenir;
  // gövde sonunda `yazdiriliyor`/`aktif`'i sıfırlaması bu efekti yeniden
  // çalıştırsa da o anda `yazdiriliyor` false olduğundan koşul kendini
  // kapatır — eklenen diğer bağımlılıklar (aktif/orgId/okulAdi/childIds
  // uzunluğu/veri) print penceresi boyunca sabittir, fazladan tetiklemez.
  useEffect(() => {
    if (yazdiriliyor && veri && aktif) {
      belgeAdiylaYazdir(T.belgeAdi(REGISTRATION_FORMS_METIN.tur[aktif], okulAdi));
      setYazdiriliyor(false);
      setAktif(null);
      const surum = aktif === 'acil-durum-formu' ? EK1_SURUM : REGISTRATION_FORMS_METIN.tur['ogrenci-bilgi-formu'];
      void logCommunication(
        orgId,
        'kayit_belgesi',
        'yazdirildi',
        REGISTRATION_FORMS_METIN.tur[aktif],
        T.logHedef(childIds.length, surum),
        childIds.length,
      ).catch(() => toast.error(T.logHata));
    }
  }, [yazdiriliyor, veri, aktif, orgId, okulAdi, childIds.length]);

  // Efekt C — sorgu hata verirse kapıyı KAPATIR; print HİÇ açılmaz.
  // errorUpdatedAt: aynı anahtarla ardışık ikinci hatada isError true→true kalır; zaman damgası her hatada değişir (Opus E denetimi, orta).
  useEffect(() => {
    if (query.isError) {
      toast.error(mapRegistrationFormsError(query.error));
      setAktif(null);
    }
  }, [query.isError, query.errorUpdatedAt, query.error]);

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        variant="secondary"
        onClick={() => setAktif('acil-durum-formu')}
        disabled={disabled}
        loading={aktif === 'acil-durum-formu' && query.isFetching}
      >
        <ShieldAlert size={14} aria-hidden /> {T.ek1(n)}
      </Button>
      <Button
        type="button"
        variant="secondary"
        onClick={() => setAktif('ogrenci-bilgi-formu')}
        disabled={disabled || obfKapali}
        loading={aktif === 'ogrenci-bilgi-formu' && query.isFetching}
      >
        <FileText size={14} aria-hidden /> {T.obf(n)}
      </Button>
      {saglikKilidi.kilitli ? (
        <p className="flex basis-full items-center gap-1.5 text-caption text-natural-text-muted">
          <ShieldLock size={14} aria-hidden className="shrink-0 text-semantic-warning" />
          {MASAUSTU_METIN.diskSifreleme.secenekKilitli}
        </p>
      ) : null}
      {n > TOPLU_UST_SINIR ? (
        <p role="status" data-testid="toplu-kayit-formu-ust-sinir" className="basis-full text-caption text-semantic-danger">
          {T.ustSinir}
        </p>
      ) : null}
      {aktif && query.isFetching ? (
        <p role="status" data-testid="toplu-kayit-formu-hazirlaniyor" className="basis-full text-caption text-natural-text-muted">
          {T.hazirlaniyor}
        </p>
      ) : null}
      {yazdiriliyor && veri && aktif ? (
        <div className="hidden print:block" data-print-area data-testid="toplu-kayit-formu-yazdirma">
          {veri.cocuklar.map((c, i) => (
            <div
              key={c.id}
              data-testid="toplu-kayit-formu-sayfa"
              className={i < veri.cocuklar.length - 1 ? 'break-after-page' : undefined}
            >
              {aktif === 'acil-durum-formu' ? (
                <Ek1Form veri={veri} cocuk={c} kampusEtiketi={kampusEtiketi} />
              ) : (
                <OgrenciBilgiFormu veri={veri} cocuk={c} kampusEtiketi={kampusEtiketi} />
              )}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
