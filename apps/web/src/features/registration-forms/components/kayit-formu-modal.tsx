import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldAlert, FileText, FileSignature } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Skeleton } from '../../../components/ui/skeleton';
import { EmptyState } from '../../../components/ui/empty-state';
import { SekmeCubugu, sekmePanelOzellikleri, type SekmeTanimi } from '../../../components/ui/sekme-cubugu';
import { toast } from '../../../components/ui/toast';
import { cn } from '../../../lib/cn';
import { belgeAdiylaYazdir } from '../../../lib/print';
import { logCommunication } from '../../communication/api';
import { documentKeys, generateDocumentPdf, setChildDocument, signGeneratedDocumentView } from '../../documents/api';
import { mapDocumentsError } from '../../documents/messages';
import { fetchRegistrationFormData, logGuardianTcknView, registrationFormKeys, type KayitFormuTuru } from '../api';
import { EK1_SURUM, REGISTRATION_FORMS_METIN, SOZLESME_SURUM, mapRegistrationFormsError } from '../messages';
import { BOS_ELLE_ALANLAR, type SozlesmeElleAlanlar } from '../sozlesme-metin';
import { useSaglikKilidi } from '../../masaustu/saglik-kilidi';
import { SaglikKilitliDurum } from '../../masaustu/disk-sifreleme-bildirimi';
import { Ek1Form } from './ek1-form';
import { OgrenciBilgiFormu } from './ogrenci-bilgi-formu';
import { VeliSozlesmesi } from './veli-sozlesmesi';

// features/registration-forms/components/kayit-formu-modal.tsx — G46 Dalga D
// Görev D1 Adım 2. Kalıp `tebligat-modal.tsx` (Dialog yazdırmada gizli + kardeş
// print alanı, yalnız yazdırma anında DOM'da — print-alanlari KVKK bekçisi) ve
// `resmi-yazi-modal.tsx` (tür sekmeleri). Bu bileşen iki rotada (çocuk detayı,
// evrak matrisi) lazy mount edilir — `features/documents` bu dosyayı import
// ETMEZ (P3), yalnız `onFormuHazirla` callback'iyle state taşır.
export interface KayitFormuModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  childId: string;
  cocukAdi: string;
  baslangicTuru: KayitFormuTuru;
  kampusEtiketi?: string;
}

const M = REGISTRATION_FORMS_METIN.modal;
const SEKMELER: SekmeTanimi<KayitFormuTuru>[] = [
  { id: 'acil-durum-formu', etiket: REGISTRATION_FORMS_METIN.turKisa['acil-durum-formu'], icon: ShieldAlert },
  { id: 'ogrenci-bilgi-formu', etiket: REGISTRATION_FORMS_METIN.turKisa['ogrenci-bilgi-formu'], icon: FileText },
  { id: 'veli-sozlesmesi', etiket: REGISTRATION_FORMS_METIN.turKisa['veli-sozlesmesi'], icon: FileSignature },
];
const SURUMLER: Record<KayitFormuTuru, string> = {
  'acil-durum-formu': EK1_SURUM,
  'ogrenci-bilgi-formu': REGISTRATION_FORMS_METIN.tur['ogrenci-bilgi-formu'],
  'veli-sozlesmesi': SOZLESME_SURUM,
};

export function KayitFormuModal({
  open,
  onOpenChange,
  orgId,
  childId,
  cocukAdi,
  baslangicTuru,
  kampusEtiketi,
}: KayitFormuModalProps) {
  const queryClient = useQueryClient();
  const [tur, setTur] = useState<KayitFormuTuru>(baslangicTuru);
  const [elle, setElle] = useState<SozlesmeElleAlanlar>(BOS_ELLE_ALANLAR);
  const [yazdiriliyor, setYazdiriliyor] = useState(false);
  const [yazdirildi, setYazdirildi] = useState(false);
  const loglananVeliler = useRef(new Set<string>());

  // Açılışta / çocuk değişince sıfırla — elle alanlar yalnız bellekte (K-G46-3).
  useEffect(() => {
    if (open) {
      setTur(baslangicTuru);
      setElle(BOS_ELLE_ALANLAR);
      setYazdirildi(false);
      loglananVeliler.current = new Set();
    }
  }, [open, baslangicTuru, childId]);

  // Y6-7 envanter 7, K-Y6-21 (a) — disk şifrelemesi açık değilken Öğrenci Bilgi Formu hiç üretilmez: veri
  // istenmez (önbellekteki de kullanılmaz), önizleme "kilitli", Yazdır ve PDF kapalı. Öbür iki form çalışır.
  const saglikKilidi = useSaglikKilidi();
  const obfKapali = tur === 'ogrenci-bilgi-formu' && (saglikKilidi.yukleniyor || saglikKilidi.kilitli);

  const query = useQuery({
    queryKey: registrationFormKeys.form(orgId, tur, [childId]),
    queryFn: () => fetchRegistrationFormData(orgId, tur, [childId]),
    enabled: open && Boolean(orgId) && Boolean(childId) && !obfKapali,
  });
  const veri = obfKapali ? null : (query.data ?? null);
  const cocuk = veri?.cocuklar[0] ?? null;

  // E4: sözleşme verisi geldiği an, TCKN'si dönen her veli için pii.viewed
  // (bir kez — veli başına, bkz. loglananVeliler ref'i).
  useEffect(() => {
    if (!veri || veri.form !== 'veli-sozlesmesi') return;
    for (const c of veri.cocuklar) {
      for (const v of c.veliler) {
        if (v.tckn && !loglananVeliler.current.has(v.id)) {
          loglananVeliler.current.add(v.id);
          void logGuardianTcknView(orgId, v.id).catch(() => undefined);
        }
      }
    }
  }, [veri, orgId]);

  // Yazdırma: state kapısı → effect → belgeAdiylaYazdir (yazdırma tarayıcı
  // API'sini kendi içinde tetikler) → log (tebligat-modal loglaVeYut ilkesi:
  // log hatası akışı BLOKLAMAZ). `yazdiriliyor` false→true olunca tetiklenir
  // (yalnız "yazdır" düğmesi bunu true yapar, o an `cocuk` her zaman
  // doludur); gövde sonunda `yazdiriliyor`'u false'a çeken satır bu efekti
  // yeniden çalıştırsa da `!yazdiriliyor` koşulu hemen döner — eklenen
  // `cocuk`/`cocukAdi`/`orgId`/`tur` yazdırma penceresinde sabittir.
  useEffect(() => {
    if (!yazdiriliyor || !cocuk) return;
    belgeAdiylaYazdir(M.belgeAdi(REGISTRATION_FORMS_METIN.tur[tur], cocukAdi));
    setYazdiriliyor(false);
    setYazdirildi(true);
    void logCommunication(
      orgId,
      'kayit_belgesi',
      'yazdirildi',
      M.logBaslik(REGISTRATION_FORMS_METIN.tur[tur]),
      M.logHedef(SURUMLER[tur]),
      1,
    ).catch(() => toast.error(M.logHata));
  }, [yazdiriliyor, cocuk, cocukAdi, orgId, tur]);

  const teslim = useMutation({
    mutationFn: () => setChildDocument(orgId, childId, { docType: tur, durum: 'teslim_edildi' }),
    onSuccess: () => {
      toast.success(M.teslimBasari);
      void queryClient.invalidateQueries({ queryKey: documentKeys.all(orgId) });
      onOpenChange(false);
    },
    onError: (e) => toast.error(mapDocumentsError(e)),
  });

  // G89-D — Yazdırma akışından BAĞIMSIZ ikinci mutasyon: sunucu tarafında
  // `document-pdf` EF'i formu PDF olarak üretir ve `generated_documents`e
  // kaydeder (kayıt evrakının kalıcı, indirilebilir kopyası). Yazdırma
  // state kapısı (yazdiriliyor/yazdirildi) ve teslim mutasyonu BUNDAN
  // ETKİLENMEZ — iki akış birbirinden bağımsız.
  const pdfUret = useMutation({
    mutationFn: () => generateDocumentPdf(orgId, childId, tur),
    onSuccess: (sonuc) => {
      toast.success(M.pdf.basarili, {
        action: {
          label: M.pdf.indir,
          onClick: () => {
            void signGeneratedDocumentView(orgId, sonuc.id)
              .then((url) => window.open(url, '_blank', 'noopener,noreferrer'))
              .catch(() => toast.error(M.pdf.hata));
          },
        },
      });
      void queryClient.invalidateQueries({ queryKey: documentKeys.generated(orgId, childId) });
    },
    onError: (e) => toast.error(mapRegistrationFormsError(e)),
  });

  const form =
    veri && cocuk ? (
      tur === 'acil-durum-formu' ? (
        <Ek1Form veri={veri} cocuk={cocuk} kampusEtiketi={kampusEtiketi} />
      ) : tur === 'ogrenci-bilgi-formu' ? (
        <OgrenciBilgiFormu veri={veri} cocuk={cocuk} kampusEtiketi={kampusEtiketi} />
      ) : (
        <VeliSozlesmesi veri={veri} cocuk={cocuk} elleAlanlar={elle} kampusEtiketi={kampusEtiketi} />
      )
    ) : null;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-5xl print:hidden">
          <DialogHeader>
            <DialogTitle>{M.baslik(cocukAdi)}</DialogTitle>
            <DialogDescription>{M.aciklama}</DialogDescription>
          </DialogHeader>
          <div data-testid="kayit-formu-sekmeler">
            <SekmeCubugu
              sekmeler={SEKMELER}
              aktif={tur}
              onSecim={(id) => {
                setTur(id);
                setYazdirildi(false);
              }}
              ariaLabel={M.sekmelerAria}
              panelIdOneki="kayit-formu"
            />
          </div>
          {/* Sağ sütun yalnız sözleşme sekmesinde `aside` render edilir — aksi halde EK-1/ÖBF önizlemesi boş bir sütunla paylaşılırdı. */}
          <div
            className={cn('grid grid-cols-1 gap-4', tur === 'veli-sozlesmesi' && 'lg:grid-cols-[1fr_16rem]')}
            {...sekmePanelOzellikleri('kayit-formu', tur)}
          >
            <div
              data-testid="kayit-formu-onizleme"
              className="max-h-96 overflow-y-auto rounded-lg border border-natural-border-subtle"
            >
              {tur === 'ogrenci-bilgi-formu' && saglikKilidi.kilitli ? (
                <SaglikKilitliDurum />
              ) : query.isPending ? (
                <div className="flex flex-col gap-3 p-6">
                  <Skeleton className="h-8 w-1/2" />
                  <Skeleton className="h-40 w-full" />
                </div>
              ) : query.isError ? (
                <EmptyState
                  title={M.hata.baslik}
                  description={mapRegistrationFormsError(query.error)}
                  action={<Button onClick={() => void query.refetch()}>{M.hata.tekrarDene}</Button>}
                />
              ) : (
                form
              )}
            </div>
            {tur === 'veli-sozlesmesi' ? (
              <aside className="flex flex-col gap-3">
                <p className="text-caption font-semibold text-natural-text-muted">{M.elleBaslik}</p>
                <ElleAlanlar elle={elle} onChange={setElle} />
              </aside>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {M.kapat}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!yazdirildi || teslim.isPending}
              loading={teslim.isPending}
              title={!yazdirildi ? M.teslimIpucu : undefined}
              onClick={() => teslim.mutate()}
            >
              {M.teslim}
            </Button>
            <Button
              type="button"
              variant="secondary"
              data-testid="pdf-uret"
              disabled={!cocuk}
              loading={pdfUret.isPending}
              onClick={() => pdfUret.mutate()}
            >
              {M.pdf.dugme}
            </Button>
            <Button type="button" disabled={!cocuk} onClick={() => setYazdiriliyor(true)}>
              {M.yazdir}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Yazdırma kopyası — Dialog'un KARDEŞİ, yalnız yazdırma anında DOM'da
          (print-alanlari KVKK bekçisi: koşulsuz print alanı YASAK). */}
      {yazdiriliyor && form ? (
        <div className="hidden print:block" data-print-area data-testid="kayit-formu-yazdirma">
          {form}
        </div>
      ) : null}
    </>
  );
}

interface ElleAlanlarProps {
  elle: SozlesmeElleAlanlar;
  onChange: (updater: (onceki: SozlesmeElleAlanlar) => SozlesmeElleAlanlar) => void;
}

// G89-A (K5) — Sözleşme sekmesindeki TEK elle alan ("Ek not"): yalnız
// bellekte tutulur, hiçbir API çağrısına/query key'e/log'a girmez — yalnız
// `VeliSozlesmesi` bileşenine `elleAlanlar` prop'u olarak akar. İndirim/
// yemek/servis alanları (eski beş alandan üçü) KALKTI — "Ödeme planı"
// artık modelden dolar (`ucret.duzeltmeler`, `veli-sozlesmesi.tsx`
// `OdemePlani`); tutar doğrulaması (eski `tutarGecerliMi` kapısı) bu
// yüzden BURADA GEREKMEZ, "Ek not" serbest metindir.
function ElleAlanlar({ elle, onChange }: ElleAlanlarProps) {
  const E = REGISTRATION_FORMS_METIN.sozlesme.elle;
  const id = 'kayit-formu-elle-ekNot';
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{E.ekNot}</Label>
      <Input
        id={id}
        value={elle.ekNot}
        onChange={(e) => onChange((onceki) => ({ ...onceki, ekNot: e.target.value }))}
      />
    </div>
  );
}
