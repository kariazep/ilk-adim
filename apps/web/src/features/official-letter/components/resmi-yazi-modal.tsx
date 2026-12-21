import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Coins, Copy, FileCheck, Heart, Printer, User } from 'lucide-react';
import { HEALTH_ALLERGIES, HEALTH_ILLNESSES } from '@shared/health';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Textarea } from '../../../components/ui/textarea';
import { Label } from '../../../components/ui/label';
import { Skeleton } from '../../../components/ui/skeleton';
import { EmptyState } from '../../../components/ui/empty-state';
import { toast } from '../../../components/ui/toast';
import { panoyaKopyala } from '../../../lib/clipboard';
import { belgeAdiylaYazdir } from '../../../lib/print';
import { useOrganization } from '../../../hooks/use-organization';
import { useLocations } from '../../../hooks/use-locations';
import { kampusCiktiEtiketi } from '../../locations/filter';
import { organizationKeys, fetchOrganization } from '../../settings/api';
import { childrenKeys, fetchChildDetail, type ChildDetail } from '../../children/api';
import { documentKeys, fetchDocumentCompliance } from '../../documents/api';
import { healthKeys, fetchHealthProfile, fetchHealthSummary } from '../../health/api';
import { feeKeys, fetchChildFees } from '../../fees/api';
import { logCommunication } from '../../communication/api';
import { useSaglikKilidi } from '../../masaustu/saglik-kilidi';
import { SaglikKilitliDurum } from '../../masaustu/disk-sifreleme-bildirimi';
import { MASAUSTU_METIN } from '../../masaustu/messages';
import type { OfficialDocType } from '../api';
import {
  OFFICIAL_LETTER_METIN,
  evrakNo as buildEvrakNo,
  formatTarihUzun,
  formatDonemAdi,
  DOC_TYPE_LOG_BASLIK,
  DOC_TYPE_LOG_HEDEF,
  resmiYaziBelgeAdi,
  CINSIYET_ETIKETLERI,
  YAKINLIK_ETIKETLERI,
  ODEME_SEKLI_ETIKETLERI,
  DURUM_ETIKETLERI,
} from '../messages';
import { BelgeGovde, type BelgeGovdeVeri } from './belge-govde';

// features/official-letter/components/resmi-yazi-modal.tsx — Görev 14 Adım 2:
// OfficialDocumentPrintModal klonu (4ff0a4c). Kaynağın sol "ayarlar paneli"
// (showLogo/showLetterhead/showSignature/showKVKK checkbox'ları, elle evrak
// no/tarih/imzacı düzenleme, receiptMonth/Amount/PaymentMethod alt-formu)
// BURADA YOK — bu ekran GERÇEK veriyle çalışır (brief AYNEN "3 belge türü
// GERÇEK veriyle"): evrak no/tarih/imzacı/tutar TÜRETİLİR, kullanıcı yalnız
// elle yazılan gövde METNİNİ düzenler (kaynağın "Gövde Notları Editörü"
// bölümünün karşılığı, geri kalan ayarlar formu KASITLI OLARAK sadeleştirildi
// — YAGNI, tebligat-modal/hatirlatma-taslak İLE AYNI "gerçek veri + tek
// editable metin alanı" ilkesi).
//
// Prop sözleşmesi brief AYNEN: {orgId, childId, defaultType} + open/
// onOpenChange (plumbing). orgAdi/logo BURADA useOrganization() İLE kendi
// kendine çözülür (health-card.tsx/PhotoSection İLE AYNI self-contained kalıp)
// — tebligat-modal/hatirlatma-taslak'ın AKSİNE orgAdi ayrı bir prop OLARAK
// GEÇİRİLMEZ (brief'in prop listesi bunu içermiyor). Y5-6 — imzalayan adı
// hesabın profilinden DEĞİL: Aidat Makbuzu'nda son ödemenin "Tahsil eden"
// adı, öbür türlerde okul bilgisindeki "Okul müdürü" adı (boşsa ad yok).
//
// Yazdırma — tebligat-modal.tsx İLE AYNI "Dialog'un KARDEŞİ" kalıbı
// (dialog.tsx'in print:hidden Overlay/Content'i print'te TÜM alt ağacı
// gizler, bu yüzden asıl basılan belge Dialog'un DIŞINDA ayrı bir
// `data-print-area` kardeş olarak durur — belge-govde.tsx başlık yorumu).
// Aynı `<BelgeGovde>` bileşeni ekran-önizlemesi İÇİN de (Dialog içinde,
// normal görünür) İKİNCİ KEZ render edilir — SAF sunum bileşeni olduğundan
// iki render arasında davranış FARKI yoktur, yalnız konteyner/görünürlük
// class'ları değişir.
export interface ResmiYaziModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  childId: string;
  defaultType: OfficialDocType;
}

const TUR_LISTESI: OfficialDocType[] = ['ogrenci_kayit', 'saglik_bilgi', 'aidat_makbuzu', 'kvkk_acik_riza'];

const TUR_IKON: Record<OfficialDocType, typeof User> = {
  ogrenci_kayit: User,
  saglik_bilgi: Heart,
  aidat_makbuzu: Coins,
  kvkk_acik_riza: FileCheck,
};

// G22 Faz 5 (task-5-brief §4) — documents/api.ts:selectTebligatGuardian İLE
// AYNI zincir (yasal temsilci [birincil öncelikli] → birincil → yok), yalnız
// BURADA `ChildDetail.guardians`ın (fetchChildDetail'in ZATEN çektiği veri)
// üzerinde çalışır — documents/api.ts'in KENDİSİ farklı bir sorgu/embed
// şekli (child_guardians→guardians ham satırları) üzerinde çalıştığından
// fonksiyonun KENDİSİ paylaşılamaz (kopyalanamaz — girdi tipleri FARKLI),
// yalnız MANTIK aynı kalır.
function veliAdiZinciri(guardians: ChildDetail['guardians']): string {
  const legalReps = guardians.filter((g) => g.isLegalRepresentative);
  const legalPrimary = legalReps.find((g) => g.isPrimary);
  const chosen = legalPrimary ?? legalReps[0] ?? guardians.find((g) => g.isPrimary);
  return chosen?.fullName ?? '—';
}

export function ResmiYaziModal({ open, onOpenChange, orgId, childId, defaultType }: ResmiYaziModalProps) {
  const M = OFFICIAL_LETTER_METIN.modal;
  const { organization } = useOrganization();
  const { locations, activeLocationId } = useLocations();
  const orgAdi = organization?.organization.name ?? '';
  const logoUrl = organization?.organization.logoUrl ?? null;
  // G20 Faz 6 (ön adım) — belge-govde.tsx'in 5C'de eklenen kampusEtiketi
  // prop'u BURADA hiç beslenmiyordu (resmi yazı, kampüs bilgisi taşımayan
  // TEK çıktıydı). documents/health/finance/announcements/reminders'ın
  // AYNI kampusCiktiEtiketi tek-kaynak yardımcısı.
  const kampusEtiketi = kampusCiktiEtiketi(locations, activeLocationId);

  const [docType, setDocType] = useState<OfficialDocType>(defaultType);
  const [govdeMetni, setGovdeMetni] = useState('');

  // Mount'ta (ya da hedef çocuk/varsayılan tür değiştiğinde) oturum
  // sıfırlanır — hatirlatma-taslak.tsx:handleOgrenciChange İLE AYNI ilke
  // (aksi halde Kopyala/Yazdır önceki öğrencinin taslağını taşıyabilir).
  // `open` guard'ı GEREKMEZ: üç çağıran da (saglik-tablosu/fees/detail) bu
  // bileşeni yalnız açıkken mount eder — kapanışta unmount olur, `open` hiç
  // false OLARAK render EDİLMEZ (Dialog'un kendi `open` prop'u AŞAĞIDA KALIR).
  useEffect(() => {
    setDocType(defaultType);
    setGovdeMetni('');
  }, [defaultType, childId]);

  const childQuery = useQuery({
    queryKey: childrenKeys.detail(orgId, childId),
    queryFn: () => fetchChildDetail(orgId, childId),
    enabled: open && Boolean(orgId) && Boolean(childId),
  });

  // G45 E13 — fetchChildDocuments (children+child_documents istemci-birleşimi)
  // KALDIRILDI; bu bileşen veli iletişim bilgisine hiç ihtiyaç duymadığından
  // (ChildDetail.guardians zaten yeterli — dosya başı yorumu veliAdiZinciri)
  // KANONİK fetchDocumentCompliance yeterli, features/documents/api.ts'in
  // ekran-özel birleşim katmanı (fetchDocumentMatrix) GEREKMEZ.
  const documentsQuery = useQuery({
    queryKey: documentKeys.compliance(orgId),
    queryFn: () => fetchDocumentCompliance(orgId),
    enabled: open && docType === 'ogrenci_kayit' && Boolean(orgId),
  });

  // Y6-7 envanter 6 (G8) — disk şifrelemesi açık değilken "Sağlık Bilgi Formu" seçilemez; bu türle açılırsa
  // önizleme "kilitli" durumunu gösterir. Sağlık sorguları köprü yanıtı gelene dek ve kilitliyken atılmaz;
  // önbellekte kalmış sağlık verisi de önizlemeye ve çıktıya girmez.
  const saglikKilidi = useSaglikKilidi();
  const saglikKapali = saglikKilidi.yukleniyor || saglikKilidi.kilitli;

  const healthProfileQuery = useQuery({
    queryKey: healthKeys.profile(orgId, childId),
    queryFn: () => fetchHealthProfile(orgId, childId),
    enabled: open && docType === 'saglik_bilgi' && Boolean(orgId) && Boolean(childId) && !saglikKapali,
  });

  const healthSummaryQuery = useQuery({
    queryKey: healthKeys.summary(orgId, childId),
    queryFn: () => fetchHealthSummary(orgId, childId),
    enabled: open && docType === 'saglik_bilgi' && Boolean(orgId) && Boolean(childId) && !saglikKapali,
  });

  const feesQuery = useQuery({
    queryKey: feeKeys.childFees(orgId, childId),
    queryFn: () => fetchChildFees(orgId, childId),
    enabled: open && docType === 'aidat_makbuzu' && Boolean(orgId) && Boolean(childId),
  });

  // Y5-6 — "Okul müdürü" adı (Aidat Makbuzu dışındaki üç türün imza adı).
  const organizationQuery = useQuery({
    queryKey: organizationKeys.detail(orgId),
    queryFn: () => fetchOrganization(orgId),
    enabled: open && docType !== 'aidat_makbuzu' && Boolean(orgId),
  });

  async function logla(action: 'kopyalandi' | 'yazdirildi') {
    try {
      await logCommunication(orgId, 'resmi_yazi', action, DOC_TYPE_LOG_BASLIK[docType], DOC_TYPE_LOG_HEDEF[docType], 1);
    } catch {
      toast.error(M.logHata);
    }
  }

  async function handleKopyala() {
    const basarili = await panoyaKopyala(govdeMetni, M.kopyalandiBanner, M.kopyalanamadi);
    if (basarili) void logla('kopyalandi');
  }

  function tekrarDene() {
    void childQuery.refetch();
    if (docType === 'ogrenci_kayit') void documentsQuery.refetch();
    if (docType === 'saglik_bilgi') {
      void healthProfileQuery.refetch();
      void healthSummaryQuery.refetch();
    }
    if (docType === 'aidat_makbuzu') void feesQuery.refetch();
    else void organizationQuery.refetch();
  }

  const child = childQuery.data;

  const isPending =
    childQuery.isPending ||
    (docType === 'ogrenci_kayit' && documentsQuery.isPending) ||
    (docType === 'saglik_bilgi' && (healthProfileQuery.isPending || healthSummaryQuery.isPending)) ||
    (docType === 'aidat_makbuzu' && feesQuery.isPending) ||
    (docType !== 'aidat_makbuzu' && organizationQuery.isPending);

  const isError =
    childQuery.isError ||
    (docType === 'ogrenci_kayit' && documentsQuery.isError) ||
    (docType === 'saglik_bilgi' && (healthProfileQuery.isError || healthSummaryQuery.isError)) ||
    (docType === 'aidat_makbuzu' && feesQuery.isError) ||
    (docType !== 'aidat_makbuzu' && organizationQuery.isError);

  const veri: BelgeGovdeVeri | null = (() => {
    if (!child) return null;

    if (docType === 'ogrenci_kayit') {
      if (!documentsQuery.data) return null;
      // İnceleme düzeltmesi (Important #1, Round 2) — kök neden `!b.eksik`in
      // KENDİSİ değil, FİLTRESİZ kullanılmasıydı: `gerekli=false` satırlarda
      // SQL `eksik`i HER ZAMAN false yazıyor (özel-eğitimli OLMAYAN bir çocukta
      // ram-heyet-raporu gibi kosullu türler), bu yüzden filtresiz `!eksik`
      // yanlışlıkla "teslim edildi" okunuyordu. Round 1'in düzeltmesi (`durum`
      // alanına bakmak) YENİ bir hata AÇTI: SQL'in tanımı `eksik = gerekli AND
      // (durum not in ('teslim_edildi','onaylandi') OR yenilenmeli)`
      // (20260903140000_g45_uyum_duzeltme.sql:121) — `yenilenmeli` (yıllık bir
      // belge önceki eğitim yılından kalmışsa) `durum='teslim_edildi'` OLSA
      // BİLE `eksik=true` yapar; yalnız `durum`a bakan kod bunu gözden kaçırıp
      // yenilenmesi gereken bir belgeyi de "Teslim Edildi ✓" basıyordu.
      //
      // Doğru çözüm: `gerekli` filtresi KALIR (bu kısım doğruydu — çizelge
      // yalnız bu çocuk için zorunlu türleri listeler); `teslimEdildi` `!b.eksik`e GERİ DÖNER. Filtre
      // uygulandıktan SONRA her satırda `gerekli=true` olduğundan SQL'in
      // tanımı sadeleşir: `eksik = durum not in (...) OR yenilenmeli` ⇒
      // `!eksik = durum in (...) AND NOT yenilenmeli` — tam istenen anlam
      // (teslim edilmiş VE yenilenmeye ihtiyacı olmayan). `gerekli=false`
      // satırlar filtreyle zaten elendiği için `!eksik`in oradaki YANILTICI
      // (her zaman true) davranışı bir daha hiç devreye girmez.
      const row = documentsQuery.data.satirlar.find((r) => r.childId === childId) ?? null;
      return {
        kind: 'ogrenci_kayit',
        cinsiyetLabel: (child.gender && CINSIYET_ETIKETLERI[child.gender]) ?? '—',
        dogumTarihi: formatTarihUzun(new Date(`${child.birthDate}T00:00:00`)),
        subeAdi: child.className,
        kayitTarihi: formatTarihUzun(new Date(`${child.enrollmentDate}T00:00:00`)),
        durumLabel: DURUM_ETIKETLERI[child.status] ?? child.status,
        guardians: child.guardians.map((g) => ({
          fullName: g.fullName,
          relationLabel: YAKINLIK_ETIKETLERI[g.relation] ?? g.relation,
          phone: g.phone,
          email: g.email,
          isPrimary: g.isPrimary,
        })),
        belgeler: (row?.belgeler ?? [])
          .filter((b) => b.gerekli)
          .map((b) => ({
            label: b.etiket,
            teslimEdildi: !b.eksik,
          })),
      };
    }

    if (docType === 'saglik_bilgi') {
      if (saglikKapali || healthProfileQuery.data === undefined || healthSummaryQuery.data === undefined) return null;
      const profile = healthProfileQuery.data;
      return {
        kind: 'saglik_bilgi',
        subeAdi: child.className,
        rizaVar: healthSummaryQuery.data.rizaVar,
        alerjiler: (profile.allergies ?? []).map(
          (slug) => HEALTH_ALLERGIES.find((a) => a.slug === slug)?.etiket ?? slug,
        ),
        hastaliklar: (profile.illnesses ?? []).map(
          (slug) => HEALTH_ILLNESSES.find((i) => i.slug === slug)?.etiket ?? slug,
        ),
        diyetNotu: profile.dietNotes,
        ilacNotu: profile.medicationNotes,
        acilNotu: profile.emergencyNotes,
      };
    }

    if (docType === 'aidat_makbuzu') {
      if (!feesQuery.data) return null;
      const sonOdeme = feesQuery.data.recentPayments[0] ?? null;
      return {
        kind: 'aidat_makbuzu',
        subeAdi: child.className,
        donem: sonOdeme ? formatDonemAdi(sonOdeme.paidAt) : null,
        odemeSekliLabel: sonOdeme ? (ODEME_SEKLI_ETIKETLERI[sonOdeme.method] ?? sonOdeme.method) : null,
        tutar: sonOdeme?.amount ?? 0,
        odemeYok: sonOdeme === null,
      };
    }

    // kvkk_acik_riza (T4) — child ZATEN yeterli (child.className), EK bir
    // sorgu gerekmez (documentsQuery/healthProfileQuery/feesQuery'nin
    // hiçbiri bu tür için `enabled` DEĞİL — aşağıdaki isPending/isError
    // hesaplarında da bu tür yalnız `childQuery`ye bakar).
    return { kind: 'kvkk_acik_riza', subeAdi: child.className };
  })();

  const ogrenciAdi = child ? `${child.firstName} ${child.lastName}` : '';
  // G22 Faz 5 (task-5-brief §4) — alıcı zinciri documents/api.ts:
  // selectTebligatGuardian İLE AYNI öncelik: yasal temsilci (birincil
  // öncelikli) → birincil → '—'. ÖNCEDEN yalnız `isPrimary` kullanılıyordu
  // (vasi/veli mevzuatı sonrası tebligatın hukuki muhatabı birincil veliden
  // AYRI bir kişi olabilir — documents/api.ts'in AYNI gerekçesi).
  const veliAdi = veliAdiZinciri(child?.guardians ?? []);
  // Y5-6 — boş ya da yalnız boşluk olan ad null'a iner (ad satırı çizilmez).
  const hamYetkiliAdi =
    docType === 'aidat_makbuzu'
      ? (feesQuery.data?.recentPayments[0]?.receivedByName ?? null)
      : (organizationQuery.data?.principalName ?? null);
  const imzaYetkiliAdi = hamYetkiliAdi?.trim() || null;

  // G19 Görev 6 (A4/B7) — PDF olarak kaydet önerisi anlamlı bir ad taşır;
  // ogrenciAdi'nin tanımlı olması için handleYazdir BURADAN SONRA tanımlanır.
  function handleYazdir() {
    belgeAdiylaYazdir(resmiYaziBelgeAdi(docType, ogrenciAdi));
    void logla('yazdirildi');
  }

  const belgeGovdeProps =
    veri && child
      ? {
          orgAdi,
          logoUrl,
          ogrenciAdi,
          docType,
          evrakNo: buildEvrakNo(docType, childId),
          tarih: formatTarihUzun(),
          govdeMetni,
          veliAdi,
          imzaYetkiliAdi,
          veri,
          kampusEtiketi,
        }
      : null;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        {/* print:hidden burada elle eklenmişti (bkz. dosya başı yorumu); G19
            Görev 4 itibarıyla dialog.tsx'in DialogContent'i VARSAYILAN olarak
            print:hidden ekliyor — varsayılan artık dialog.tsx'te, zararsız
            yineleme, dokunuş küçük kalsın diye kaldırılmadı. */}
        <DialogContent className="max-w-3xl print:hidden">
          <DialogHeader>
            <DialogTitle>{M.baslik}</DialogTitle>
            <DialogDescription>{M.aciklama(ogrenciAdi || '…')}</DialogDescription>
          </DialogHeader>

          <DialogBody className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <span className="text-caption font-semibold uppercase text-natural-text-muted">{M.turBaslik}</span>
              {/* G31 (T4) — 3'ten 4 türe çıktı (kvkk_acik_riza eklendi);
                  sm:grid-cols-3 4. öğeyi tek başına yeni bir satıra düşürürdü
                  — sm:grid-cols-2 (2x2) dört öğeyi eşit dağıtır. */}
              <div role="group" aria-label={M.turBaslik} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {TUR_LISTESI.map((t) => {
                  const Icon = TUR_IKON[t];
                  const turKilitli = t === 'saglik_bilgi' && saglikKilidi.kilitli;
                  return (
                    <Button
                      key={t}
                      type="button"
                      variant={docType === t ? 'primary' : 'secondary'}
                      aria-pressed={docType === t}
                      disabled={turKilitli}
                      className="h-auto flex-col items-start gap-0.5 whitespace-normal px-3 py-2.5 text-left"
                      onClick={() => setDocType(t)}
                    >
                      <span className="flex items-center gap-1.5 text-body font-semibold">
                        <Icon size={14} aria-hidden /> {M.tur[t].etiket}
                      </span>
                      <span className="text-caption font-normal opacity-80">
                        {turKilitli ? MASAUSTU_METIN.diskSifreleme.secenekKilitli : M.tur[t].aciklama}
                      </span>
                    </Button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="resmi-yazi-govde">{M.govdeEtiket}</Label>
              {/* Elle yazma HER ZAMAN açık: bu alan HİÇ disabled OLMAZ
                  (brief AYNEN). */}
              <Textarea
                id="resmi-yazi-govde"
                value={govdeMetni}
                onChange={(e) => setGovdeMetni(e.target.value)}
                placeholder={M.govdeYerTutucu}
                rows={4}
              />
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-caption font-semibold uppercase text-natural-text-muted">{M.onizlemeBaslik}</span>
              <div
                data-testid="belge-onizleme"
                className="rounded-2xl border border-natural-border-subtle bg-natural-cream/30 p-2"
              >
                {docType === 'saglik_bilgi' && saglikKilidi.kilitli ? (
                  <SaglikKilitliDurum />
                ) : isPending ? (
                  <div className="flex flex-col gap-2 p-6">
                    <Skeleton className="h-6 w-48" />
                    <Skeleton className="h-32 w-full" />
                    <Skeleton className="h-16 w-full" />
                  </div>
                ) : isError ? (
                  <EmptyState
                    title={M.hataBaslik}
                    description={M.hataAciklama}
                    action={
                      <Button type="button" onClick={tekrarDene}>
                        {M.tekrarDene}
                      </Button>
                    }
                  />
                ) : belgeGovdeProps ? (
                  <BelgeGovde {...belgeGovdeProps} />
                ) : null}
              </div>
            </div>
          </DialogBody>

          <DialogFooter className="justify-between">
            <Button type="button" variant="secondary" onClick={handleYazdir} disabled={!belgeGovdeProps}>
              <Printer size={13} aria-hidden /> {M.yazdirButon}
            </Button>
            <Button type="button" onClick={() => void handleKopyala()} disabled={!govdeMetni.trim()}>
              <Copy size={13} aria-hidden /> {M.kopyalaButon}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {belgeGovdeProps ? (
        <div className="hidden print:block" data-print-area data-testid="belge-yazdirma">
          <BelgeGovde {...belgeGovdeProps} />
        </div>
      ) : null}
    </>
  );
}

export default ResmiYaziModal;
