import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { SettingsShell } from '../../../features/settings/components/settings-shell';
import { KaydedilmemisUyari } from '../../../features/settings/components/kaydedilmemis-uyari';
import { BuSayfada } from '../../../features/settings/components/bu-sayfada';
import { Badge, type BadgeTone } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { VeriTablosu, VeriKarti } from '../../../components/ui/veri-tablosu';
import { KatlanirBolum } from '../../../components/ui/katlanir-bolum';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { ConsentBadge } from '../../../components/ui/consent-badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '../../../components/ui/dialog';
import { EmptyState } from '../../../components/ui/empty-state';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Skeleton } from '../../../components/ui/skeleton';
import { Textarea } from '../../../components/ui/textarea';
import { toast } from '../../../components/ui/toast';
import {
  privacyKeys,
  fetchConsentChildren,
  fetchChildConsents,
  consentStatusFor,
  grantConsent,
  revokeConsent,
  useKvkkTalepleri,
  resolveKvkkRequest,
  softDeleteGuardian,
  processPurgeQueue,
  fetchLegalTexts,
  aktifLegalText,
  fetchStaleConsents,
  fetchRetentionSummary,
  saveRetentionPolicy,
  CONSENT_TYPES,
  type ConsentType,
  type KvkkRequestRow,
  type KvkkRequestStatus,
  type RetentionDataCategory,
} from '../../../features/privacy/api';
import { HukukiMetinDuzenleyici } from '../../../features/privacy/components/hukuki-metin-duzenleyici';
import { ErisimKayitlari } from '../../../features/privacy/components/erisim-kayitlari';
import { RizaFormuModal } from '../../../features/privacy/components/riza-formu-modal';
import { KvkkTalepKaydiDialog } from '../../../features/privacy/components/kvkk-talep-kaydi-dialog';
import { PRIVACY_METIN, mapPrivacyError, formatIstanbul } from '../../../features/privacy/messages';
import { IMHA_DURUMU_ANAHTARI } from '../../../features/masaustu/imha-durumu';
import { ImhaKarti } from '../../../features/masaustu/imha-karti';
import { useProfile } from '../../../features/auth/hooks/use-profile';
import { useOkulPaketi } from '../../../features/data-export/use-okul-paketi';
import { OkulVeriPaketiBolumu } from '../../../features/data-export/components/okul-veri-paketi-bolumu';
import { DATA_EXPORT_METIN } from '../../../features/data-export/messages';
import { useOrganization } from '../../../hooks/use-organization';
import { cn } from '../../../lib/cn';

// Görev 9 (Dalga 1) — "Veli Talepleri" bölümü rozet tonu (bekliyor/islendi/
// reddedildi), kvkk-karti.tsx'teki (veli tarafı) TALEP_DURUM_TONE İLE AYNI
// eşleme (task-9-brief AYNEN).
const TALEP_DURUM_TONE: Record<KvkkRequestStatus, BadgeTone> = {
  bekliyor: 'warning',
  islendi: 'success',
  reddedildi: 'danger',
};

// G26 Bölüm 5 Görev 4 — "Saklama ve İmha" kartındaki İmha Açık/Kapalı
// rozeti. routes/settings/okul/kampusler.tsx:DurumPill İLE AYNI accent-pill
// kalıbı (§9.4 kategori/kimlik ilkesi — kart §3.3 uyarısı AYNEN: bu bir
// kategori/durum etiketidir, Badge semantic tone ALMAZ).
const SAKLAMA_ROZET_SINIFLARI = {
  acik: 'bg-accent-amber-bg text-accent-amber',
  kapali: 'bg-natural-accent/10 text-natural-accent',
} as const;

function SaklamaRozeti({ acik }: { acik: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
        acik ? SAKLAMA_ROZET_SINIFLARI.acik : SAKLAMA_ROZET_SINIFLARI.kapali,
      )}
    >
      {acik ? PRIVACY_METIN.saklama.acikRozet : PRIVACY_METIN.saklama.kapaliRozet}
    </span>
  );
}

// G55 Dalga 3 (spec §5.4) — "Bu sayfada" bölüm listesi + D-4 sırasının SABİT
// kaynağı. `BuSayfada`'nın id'leri, aşağıdaki JSX'teki `KatlanirBolum`/`Card`
// id'leriyle (ve mevcut ayar-riza-* çıpalarıyla) BİREBİR eşleşir — mevcut
// arama sözleşmesi (ayar-dizini.ts) hiçbiri SİLİNMEDEN/yeniden adlandırılmadan
// aynen korunur.
const KVKK_BU_SAYFADA_BOLUMLERI = [
  { id: 'ayar-guncel-durum', ad: PRIVACY_METIN.guncelDurum.baslik },
  { id: 'ayar-riza-tarihcesi', ad: PRIVACY_METIN.tarihce.baslik },
  { id: 'ayar-veli-talepleri', ad: PRIVACY_METIN.veliTalepleri.baslik },
  { id: 'ayar-hukuki-metinler', ad: PRIVACY_METIN.hukukiMetin.bolumBaslik },
  { id: 'ayar-yeniden-onay', ad: PRIVACY_METIN.hukukiMetin.yenidenOnay.baslik },
  { id: 'ayar-saklama', ad: PRIVACY_METIN.saklama.baslik },
  // G69-C (Sonnet-A) — "Okul Veri Paketi" bölümü, denetim kayıtlarının
  // HEMEN ÖNÜNDE.
  { id: 'ayar-okul-veri-paketi', ad: DATA_EXPORT_METIN.okulPaketi.baslik },
  { id: 'ayar-erisim-kayitlari', ad: PRIVACY_METIN.erisimKayitlari.baslik },
  { id: 'ayar-disa-aktarma-silme', ad: PRIVACY_METIN.disaAktarmaSilme.baslik },
];

// routes/settings/kayit/kvkk.tsx (eski /settings/privacy, G55 Dalga 1
// taşıması) — Görev 8 (§11.1 #36): eski /settings/privacy.
// Üç durum (§10.3): yükleniyor (childrenQuery pending — iskelet) / hata
// (childrenQuery hata — + Tekrar dene) / boş (organizasyonda HİÇ çocuk
// yoksa) — üçünün DIŞINDAKİ normal yol "içerik" (çocuk seçici + seçili
// çocuğun güncel durumu/tarihçesi). Guardian rızaları MVP'de EKRAN DIŞI
// (brief AYNEN) — yalnız subject_type='child'.
//
// "Okul Veri Paketi" ve "İşlem ve Erişim Kayıtları" bölümleri koşulsuz
// görünür (Y5-5b, K-Y5-16 (a): kurucu / yönetici ayrımı arayüzde kalktı).
//
// Çocuk seçimi reports/new.tsx'teki "tek sınıf varsa otomatik seçili"
// kalıbıyla AYNI: yalnız TEK çocuk varsa otomatik seçilir, birden fazla
// çocukta kullanıcı elle seçer (seçilmeden önce kısa bir yönlendirme metni
// gösterilir — ayrı bir üst-seviye "durum" DEĞİL, reports/new.tsx'teki
// `!classId` dalıyla AYNI iç-içerik kalıbı).
//
// Düzeltme turu 1 (I1) — süresi bitmiş okulda bile owner bu sayfaya erişebilir
// (`set_consent` RPC'sinin ÜÇ KAPI'sız tasarımının UI karşılığı); sayfa için
// ayrı bir istemci kapısı ya da muafiyet listesi yoktur.
export default function PrivacySettingsPage() {
  const { organization } = useOrganization();
  const queryClient = useQueryClient();

  const orgId = organization?.organizationId;

  // G69-C (Sonnet-A) — "Okul Veri Paketi" bölümünün durum makinesi.
  // use-devir.ts kalıbı AYNEN: hook KOŞULSUZ (Rules of Hooks) çağrılır;
  // koşullu hook YAZILMAZ.
  const profil = useProfile();
  const okulPaketi = useOkulPaketi(
    orgId ?? '',
    organization?.organization.name ?? '',
    profil.fullName ?? '',
  );

  const [childId, setChildId] = useState<string | null>(null);

  const [dialog, setDialog] = useState<{ type: ConsentType; action: 'grant' | 'revoke' } | null>(null);
  const [talepDialog, setTalepDialog] = useState<{ request: KvkkRequestRow; action: Exclude<KvkkRequestStatus, 'bekliyor'> } | null>(
    null,
  );
  const [sonucNotu, setSonucNotu] = useState('');
  // G57 Dalga C Görev C1 (2.4, D4) — "Veli kaydını sil" onay diyaloğu; talep
  // dialog'undan BAĞIMSIZ, ConfirmDialog'un sabit title/description/
  // confirmLabel biçimini kullanır (talepDialog'un ham Dialog kalıbından
  // FARKLI — bu eylem bir metin girişi TAŞIMAZ).
  const [veliSilDialog, setVeliSilDialog] = useState<KvkkRequestRow | null>(null);
  // Y4-3 F4 / F6 — rıza formu penceresinin türü ve talep kaydı penceresi.
  const [rizaFormuTuru, setRizaFormuTuru] = useState<ConsentType | null>(null);
  const [talepKaydiAcik, setTalepKaydiAcik] = useState(false);

  const childrenQuery = useQuery({
    queryKey: privacyKeys.children(orgId ?? 'yok'),
    queryFn: () => fetchConsentChildren(orgId as string),
    enabled: Boolean(orgId),
  });
  const children = useMemo(() => childrenQuery.data ?? [], [childrenQuery.data]);

  useEffect(() => {
    if (childId === null && children.length === 1) {
      setChildId(children[0].id);
    }
  }, [children, childId]);

  const consentsQuery = useQuery({
    queryKey: privacyKeys.consents(orgId ?? 'yok', childId ?? 'yok'),
    queryFn: () => fetchChildConsents(orgId as string, childId as string),
    enabled: Boolean(orgId) && Boolean(childId),
  });
  const consents = consentsQuery.data ?? [];

  // G56-D3 Task 5 — "Bu sayfada" listesinde rıza tarihçesi çıpası seçili
  // çocuğa bağlı: `childId` boşken "Rıza Tarihçesi" çıpası hiç gösterilmez
  // (bölümü render edilmediği için). Sabit sıra KVKK_BU_SAYFADA_BOLUMLERI'nden
  // AYNEN korunur. Rules of Hooks — erken dönüşlerden (yükleniyor/hata) ÖNCE,
  // koşulsuz çağrılır; `consentsQuery` TANIMINDAN SONRA konumlanır
  // (bağımlılığı olduğu için).
  // G76 — çıpa artık bölüm render koşuluyla BİREBİR: rıza sorgusu sürerken
  // ya da hata verirken de gizlenir (rapor 56 §6 #2).
  const buSayfadaBolumleri = useMemo(
    () =>
      KVKK_BU_SAYFADA_BOLUMLERI.filter(
        (b) =>
          b.id !== 'ayar-riza-tarihcesi' ||
          (Boolean(childId) && !consentsQuery.isPending && !consentsQuery.isError),
      ),
    [childId, consentsQuery.isPending, consentsQuery.isError],
  );

  // Görev 9 — "Veli Talepleri" bölümü. Rules of Hooks: erken dönüşlerden
  // ÖNCE, KOŞULSUZ çağrılır (childrenQuery İLE AYNI kalıp).
  const kvkkTalepleriQuery = useKvkkTalepleri();
  const kvkkTalepleri = kvkkTalepleriQuery.talepler;

  // G26 Bölüm 4 Görev 5 — "Hukuki Metinler" + "Yeniden Onay Bekleyenler"
  // bölümleri org-geneli (çocuk seçimine BAĞLI DEĞİL) — çocuk hiç yokken
  // (org kurulumunun ilk günü) bile owner aydınlatma metnini yayımlayabilmeli;
  // bu yüzden `childrenQuery`nin `boş` dalına BAĞLANMAZ (aşağıdaki render).
  const legalTextsQuery = useQuery({
    queryKey: privacyKeys.legalTexts(orgId ?? 'yok'),
    queryFn: () => fetchLegalTexts(orgId as string),
    enabled: Boolean(orgId),
  });
  const legalTexts = legalTextsQuery.data ?? [];

  const staleConsentsQuery = useQuery({
    queryKey: privacyKeys.staleConsents(orgId ?? 'yok'),
    queryFn: () => fetchStaleConsents(orgId as string),
    enabled: Boolean(orgId),
  });
  const staleConsents = staleConsentsQuery.data ?? [];

  // G26 Bölüm 5 Görev 4 — "Saklama ve İmha" kartı. Org-geneli, çocuk
  // seçiminden BAĞIMSIZ (legalTextsQuery/staleConsentsQuery İLE AYNI ilke).
  const retentionSummaryQuery = useQuery({
    queryKey: privacyKeys.retentionSummary(orgId ?? 'yok'),
    queryFn: () => fetchRetentionSummary(orgId as string),
    enabled: Boolean(orgId),
  });
  const retentionSummary = retentionSummaryQuery.data;

  // İnceleme turu 1 (Important, kullanıcı kararı) — giriş alanı KAYITLI
  // politikayla (retentionSummary.retentionMonths) DOLU gelir; sistem
  // hiçbir zaman kendiliğinden bir sayı ÖNERMEZ (yalnız kullanıcının kendi
  // kaydettiği değer geri gösterilir — politika yokken alan boş). Alanı
  // ELLE boşaltmak imhayı kapatmanın KASITLI yoludur. `retentionSummaryQuery.
  // data` her değiştiğinde (İLK yükleme VEYA kaydettikten sonraki
  // invalidate+refetch) alan sunucu gerçeğiyle yeniden senkronlanır — bu
  // yüzden kaydetme sonrası ELLE `setSureGirdisi('')` ÇAĞRILMAZ (aşağıdaki
  // saveRetentionMutation.onSuccess).
  const [sureGirdisi, setSureGirdisi] = useState('');
  const [saklamaDialogAcik, setSaklamaDialogAcik] = useState(false);

  useEffect(() => {
    if (retentionSummaryQuery.data) {
      setSureGirdisi(
        retentionSummaryQuery.data.retentionMonths === null ? '' : String(retentionSummaryQuery.data.retentionMonths),
      );
    }
  }, [retentionSummaryQuery.data]);

  const sureTrim = sureGirdisi.trim();
  const sureSayi = sureTrim === '' ? null : Number(sureTrim);
  const sureGecerli = sureTrim === '' || (Number.isInteger(sureSayi) && (sureSayi as number) >= 1 && (sureSayi as number) <= 120);

  // G26 Bölüm 7 Görev 4 (D6) — "İşlem günlüğü (audit)" kaydının saklama
  // süresi (`islem_kaydi` kategorisi). K5 kalıbı AYNEN (yukarıdaki
  // `sureGirdisi`/`saklamaDialogAcik` çifti) — ikinci, BAĞIMSIZ bir alan ve
  // onay diyaloğu. Sistem yine hiçbir zaman bir sayı ÖNERMEZ.
  const [islemSureGirdisi, setIslemSureGirdisi] = useState('');
  const [islemDialogAcik, setIslemDialogAcik] = useState(false);

  useEffect(() => {
    if (retentionSummaryQuery.data) {
      setIslemSureGirdisi(
        retentionSummaryQuery.data.islemKaydiAy === null ? '' : String(retentionSummaryQuery.data.islemKaydiAy),
      );
    }
  }, [retentionSummaryQuery.data]);

  const islemSureTrim = islemSureGirdisi.trim();
  const islemSureSayi = islemSureTrim === '' ? null : Number(islemSureTrim);
  const islemSureGecerli =
    islemSureTrim === '' || (Number.isInteger(islemSureSayi) && (islemSureSayi as number) >= 1 && (islemSureSayi as number) <= 120);

  // Üç düzenleyicinin (photo/health_data/kvkk_aydinlatma) kaydedilmemiş
  // değişiklik bayrakları — isleyis/devamsizlik.tsx'teki "kurallarKirli ||
  // resmiKirli" kalıbı AYNEN, yalnız CONSENT_TYPES ile ölçekli
  // TEK bir Record (üç ayrı useState yerine).
  const [editorKirli, setEditorKirli] = useState<Record<ConsentType, boolean>>({
    photo: false,
    health_data: false,
    kvkk_aydinlatma: false,
  });
  const hukukiMetinKirli = Object.values(editorKirli).some(Boolean);

  // ⚠ KRİTİK — sonsuz render döngüsü sigortası: isleyis/devamsizlik.tsx'teki
  // `onDirtyChange={setResmiKirli}` STABİL bir referanstır (çıplak setState).
  // Burada tip-başına bir SARMALAYICI gerekiyor (`setEditorKirli((prev) =>
  // ({...prev, [type]: dirty}))`) — CONSENT_TYPES.map İÇİNDE satır-içi
  // (inline) bir ok fonksiyonu yazılsaydı HER render'da YENİ bir referans
  // doğardı; HukukiMetinDuzenleyici'nin `useEffect(() => onDirtyChange(kirli),
  // [kirli, onDirtyChange])`si (sablon-duzenleyici.tsx'in AYNI kalıbı) bu
  // durumda HER render'da yeniden tetiklenir → setEditorKirli çağrılır →
  // ebeveyn yeniden render olur → YENİ bir inline referans doğar → sonsuz
  // döngü (ampirik doğrulandı — ilk sürüm vitest'i asıyordu). Çözüm: tip
  // başına STABİL bir callback `useMemo([])` ile BİR KEZ üretilir.
  const editorDirtyHandlers = useMemo(() => {
    const handlers = {} as Record<ConsentType, (dirty: boolean) => void>;
    for (const type of CONSENT_TYPES) {
      handlers[type] = (dirty: boolean) =>
        setEditorKirli((prev) => (prev[type] === dirty ? prev : { ...prev, [type]: dirty }));
    }
    return handlers;
  }, []);

  // Grant/revoke sonrası hem BU çocuğun tarihçesi (privacyKeys.consents)
  // hem de /children listesindeki hızlı-erişim `photo_consent` kolonu
  // (routes/children/index.tsx, Görev 8 aynı devir) tazelenir — ÖNEK
  // (prefix) anahtar kalıbı children/detail.tsx'teki silme mutasyonuyla
  // AYNI (childrenKeys'i BURADAN içe aktarmak yerine ham dizi — cross-
  // feature import YOK, iki feature dosyası birbirine bağımlı olmasın diye).
  function invalidateAfterChange() {
    if (orgId && childId) {
      void queryClient.invalidateQueries({ queryKey: privacyKeys.consents(orgId, childId) });
    }
    if (orgId) {
      void queryClient.invalidateQueries({ queryKey: ['org', orgId, 'children'] });
    }
  }

  const grantMutation = useMutation({
    mutationFn: (consentType: ConsentType) =>
      grantConsent({ organizationId: orgId as string, childId: childId as string, consentType }),
    onSuccess: () => {
      toast.success(PRIVACY_METIN.basari.verildi);
      setDialog(null);
      invalidateAfterChange();
    },
    onError: (error: unknown) => {
      toast.error(mapPrivacyError(error));
      setDialog(null);
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (consentType: ConsentType) =>
      revokeConsent({ organizationId: orgId as string, childId: childId as string, consentType }),
    onSuccess: () => {
      toast.success(PRIVACY_METIN.basari.geriCekildi);
      setDialog(null);
      invalidateAfterChange();
    },
    onError: (error: unknown) => {
      toast.error(mapPrivacyError(error));
      setDialog(null);
    },
  });

  // Görev 9 — İşle/Reddet. `sonucNotu` mutationFn İÇİNDE OKUNMAZ (parametre
  // olarak GEÇİRİLİR) — talepDialog kapanıp state sıfırlanmadan ÖNCEKİ
  // render'ın closure'ı yerine, çağrı ANINDAKİ güncel değer garanti edilsin
  // diye (Button onClick'i zaten güncel render'dan tetiklenir, ama açık
  // parametre burada daha okunur/test edilebilir).
  const resolveMutation = useMutation({
    mutationFn: (input: { requestId: string; status: Exclude<KvkkRequestStatus, 'bekliyor'>; resolutionNote: string }) =>
      resolveKvkkRequest({
        organizationId: orgId as string,
        requestId: input.requestId,
        status: input.status,
        resolutionNote: input.resolutionNote,
      }),
    onSuccess: (_data, variables) => {
      toast.success(
        variables.status === 'islendi' ? PRIVACY_METIN.veliTalepleri.basari.islendi : PRIVACY_METIN.veliTalepleri.basari.reddedildi,
      );
      setTalepDialog(null);
      setSonucNotu('');
      if (orgId) void queryClient.invalidateQueries({ queryKey: privacyKeys.kvkkTalepleri(orgId) });
    },
    onError: (error: unknown) => {
      toast.error(mapPrivacyError(error));
    },
  });

  // G57 Dalga C Görev C1 (2.4, D4) — "Veli kaydını sil". resolveMutation İLE
  // AYNI kalıp (talep listesini invalidate eden anahtar AYNI —
  // privacyKeys.kvkkTalepleri); talep dialog'undan BAĞIMSIZ kendi state'i.
  const veliSilMutation = useMutation({
    mutationFn: (talep: KvkkRequestRow) => softDeleteGuardian(orgId as string, talep.guardianId),
    onSuccess: () => {
      toast.success(PRIVACY_METIN.veliTalepleri.basari.veliSilindi);
      setVeliSilDialog(null);
      if (orgId) void queryClient.invalidateQueries({ queryKey: privacyKeys.kvkkTalepleri(orgId) });
    },
    onError: (error: unknown) => {
      toast.error(mapPrivacyError(error));
    },
  });

  // G26 Bölüm 5 Görev 4 — "Saklama ve İmha" kaydetme. Kaydet her zaman
  // ConfirmDialog (tone="danger") ile onaylanır — süre girmek imhayı AÇAR,
  // boş bırakmak KAPATIR (kart §3.3 (a) AYNEN). Süreyi kaydetmek hiçbir
  // kaydı silmez (Y7-3): süresi dolanlar "Bekleyen imha" kartından onaylanır;
  // sayıları süreye bağlı olduğundan kaydetme o sorguyu da geçersiz kılar.
  // İnceleme turu 1 — kaydetme sonrası alan ELLE sıfırlanmaz: `invalidateQueries` ile
  // tetiklenen refetch, yukarıdaki prefill `useEffect`'i üzerinden alanı
  // sunucudaki YENİ değerle senkron tutar (form durumu sunucu gerçeğiyle
  // senkron kalır — kullanıcı kararı).
  //
  // G26 Bölüm 7 Görev 4 — TEK mutation İKİ kategori için paylaşılır (kart
  // §3.3 AYNEN yasağı: "İkinci bir saveRetentionPolicy mutation'ı/RPC'si
  // YAZMA" — aynı RPC, `dataCategory` parametresiyle dallanır). `onSuccess`/
  // `onError` hangi diyaloğu kapatacağını VE hangi başarı metnini
  // göstereceğini `variables.dataCategory`'den okur.
  const saveRetentionMutation = useMutation({
    mutationFn: (input: { retentionMonths: number | null; dataCategory: RetentionDataCategory }) =>
      saveRetentionPolicy({ organizationId: orgId as string, retentionMonths: input.retentionMonths, dataCategory: input.dataCategory }),
    onSuccess: (_data, variables) => {
      toast.success(
        variables.dataCategory === 'ayrilan_cocuk' ? PRIVACY_METIN.saklama.basari : PRIVACY_METIN.saklama.islemBasari,
      );
      if (variables.dataCategory === 'ayrilan_cocuk') setSaklamaDialogAcik(false);
      else setIslemDialogAcik(false);
      if (orgId) void queryClient.invalidateQueries({ queryKey: privacyKeys.retentionSummary(orgId) });
      void queryClient.invalidateQueries({ queryKey: IMHA_DURUMU_ANAHTARI });
    },
    onError: (error: unknown, variables) => {
      toast.error(mapPrivacyError(error));
      if (variables.dataCategory === 'ayrilan_cocuk') setSaklamaDialogAcik(false);
      else setIslemDialogAcik(false);
    },
  });

  // G57 Dalga D Görev D3 (2.1, D1) — "Bekleyen dosyaları sil" düğmesi:
  // saveRetentionMutation'ın hemen altında konumlanır (Rules of Hooks,
  // erken dönüşlerden ÖNCE) — retentionSummary'nin `kuyrukBekleyen` sayacını
  // güncelleyen `purge-storage` Edge Function'ını çağırır (yönetici
  // tetikler, cron/pg_net YOK). Y7-3 — imha onayı da aynı işlevi çağırır;
  // düğme, o adım yarıda kaldıysa kalan dosyalar içindir.
  // saveRetentionMutation İLE AYNI invalidate anahtarı (privacyKeys.retentionSummary) — sayaçlar aynı RPC'den gelir.
  const kuyrukMutation = useMutation({
    mutationFn: () => processPurgeQueue(orgId as string),
    onSuccess: (r) => {
      toast.success(PRIVACY_METIN.saklama.kuyruk.sonuc(r.silinen, r.kalan));
      if (orgId) void queryClient.invalidateQueries({ queryKey: privacyKeys.retentionSummary(orgId) });
    },
    onError: () => {
      toast.error(PRIVACY_METIN.saklama.kuyruk.hata);
    },
  });

  if (childrenQuery.isPending) {
    return (
      <SettingsShell>
        <div className="flex flex-col gap-3">
          <Skeleton className="h-11 w-full sm:w-64" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      </SettingsShell>
    );
  }

  if (childrenQuery.isError) {
    return (
      <SettingsShell>
        <EmptyState
          title={PRIVACY_METIN.hata.baslik}
          description={PRIVACY_METIN.hata.aciklama}
          action={<Button onClick={() => void childrenQuery.refetch()}>{PRIVACY_METIN.hata.tekrarDene}</Button>}
        />
      </SettingsShell>
    );
  }

  // Y4-3 F4 — rıza formunun çocuğu ve o türün yürürlükteki metni (hook değil, düz türetim).
  const rizaFormuCocugu = children.find((c) => c.id === childId) ?? null;
  const rizaFormuMetni = rizaFormuTuru ? aktifLegalText(legalTexts, rizaFormuTuru) : null;

  // G26 Bölüm 4 Görev 5 — `children.length === 0` artık TÜM sayfayı erken
  // döndürmez (ÖNCEKİ davranış): "Hukuki Metinler" org kurulumunun İLK
  // GÜNÜNDE, hiç öğrenci yokken bile yayımlanabilmeli olmalı — bu yüzden bu
  // dal aşağıda çocuk-seçici bölgesinin İÇİNDE yerel bir boş-durum haline
  // geldi; dışaAktarma/Hukuki Metinler/Yeniden Onay/Veli Talepleri kartları
  // çocuk sayısından BAĞIMSIZ her zaman render edilir.
  return (
    <SettingsShell>
      <KaydedilmemisUyari kirli={hukukiMetinKirli} />
      <BuSayfada bolumler={buSayfadaBolumleri} />

      {children.length === 0 ? (
        <EmptyState title={PRIVACY_METIN.cocukYok.baslik} description={PRIVACY_METIN.cocukYok.aciklama} />
      ) : (
      <>
      {/* G55 Dalga 3 (D-4) — Çocuk seçici + Güncel Durum artık TEK, AÇIK kart
          (`ayar-guncel-durum`): seçici + skeleton/hata/boş dalları hepsi bu
          kartın içinde, sıkça bakılan bilgi bu yüzden katlanmaz. */}
      <Card id="ayar-guncel-durum" className="scroll-mt-24">
        <CardHeader>
          {/* G30 Faz 4d (§0.B) — kart başlığı v2 diline geçti. */}
          <CardTitle className="font-display font-bold">{PRIVACY_METIN.guncelDurum.baslik}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex max-w-xs flex-col gap-1">
            <Label htmlFor="kvkk-cocuk-secici">{PRIVACY_METIN.cocukSecici.etiket}</Label>
            <Select value={childId ?? ''} onValueChange={setChildId}>
              <SelectTrigger id="kvkk-cocuk-secici" aria-label={PRIVACY_METIN.cocukSecici.etiket}>
                <SelectValue placeholder={PRIVACY_METIN.cocukSecici.placeholder} />
              </SelectTrigger>
              <SelectContent>
                {children.map((child) => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.firstName} {child.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {!childId ? (
            <EmptyState title={PRIVACY_METIN.cocukSecici.secilmedi} />
          ) : consentsQuery.isPending ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : consentsQuery.isError ? (
            <EmptyState
              title={PRIVACY_METIN.hata.baslik}
              description={PRIVACY_METIN.hata.aciklama}
              action={<Button onClick={() => void consentsQuery.refetch()}>{PRIVACY_METIN.hata.tekrarDene}</Button>}
            />
          ) : (
            <div className="flex flex-col gap-4">
              {CONSENT_TYPES.map((type) => {
                const status = consentStatusFor(consents, type);
                // Y4-3 F4 — form okulun bu tür için yürürlükteki metniyle basılır; metin
                // yoksa düğme kapalıdır ve nedeni satırın altında yazar.
                const metinYok = legalTextsQuery.isSuccess && aktifLegalText(legalTexts, type) === null;
                return (
                  <div
                    key={type}
                    id={`ayar-riza-${type}`}
                    className="flex scroll-mt-24 flex-wrap items-center justify-between gap-3 rounded-lg border border-natural-border-subtle p-4"
                  >
                    <div className="flex flex-col gap-1">
                      <span className="text-body font-semibold text-natural-text">{PRIVACY_METIN.turler[type]}</span>
                      <span className="text-caption text-natural-text-secondary">
                        {PRIVACY_METIN.turAciklamalari[type]}
                      </span>
                      <ConsentBadge granted={status.granted} revokedAt={status.revokedAt} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="secondary"
                        disabled={!legalTextsQuery.isSuccess || metinYok}
                        aria-describedby={metinYok ? `riza-formu-neden-${type}` : undefined}
                        onClick={() => setRizaFormuTuru(type)}
                      >
                        {PRIVACY_METIN.rizaFormu.dugme}
                      </Button>
                      {status.granted ? (
                        <Button variant="dangerSecondary" onClick={() => setDialog({ type, action: 'revoke' })}>
                          {PRIVACY_METIN.eylem.geriCek}
                        </Button>
                      ) : (
                        <Button onClick={() => setDialog({ type, action: 'grant' })}>
                          {PRIVACY_METIN.eylem.rizaVer}
                        </Button>
                      )}
                    </div>
                    <div className="flex w-full flex-wrap items-center justify-between gap-2">
                      {metinYok ? (
                        <p id={`riza-formu-neden-${type}`} className="text-caption text-natural-text-muted">
                          {PRIVACY_METIN.rizaFormu.metinYok}
                        </p>
                      ) : (
                        <span />
                      )}
                      <Button asChild variant="ghost" size="sm">
                        <Link to={`/children/${childId}?sekme=evrak`}>{PRIVACY_METIN.rizaFormu.evrakBaglantisi}</Link>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* G55 Dalga 3 (D-4) — Tarihçe artık katlı bölüm (`ayar-riza-tarihcesi`),
          Güncel Durum'un hemen altında; yalnız çocuk seçilip rıza verisi
          başarıyla yüklendiğinde render edilir (Güncel Durum kartıyla AYNI
          veri koşulu). */}
      {childId && !consentsQuery.isPending && !consentsQuery.isError ? (
        <KatlanirBolum id="ayar-riza-tarihcesi" baslik={PRIVACY_METIN.tarihce.baslik}>
          {consents.length === 0 ? (
            <p className="text-body text-natural-text-secondary">{PRIVACY_METIN.tarihce.bos}</p>
          ) : (
            // G93-C-2 — tablo (≥768px) / kart listesi (<768px), `VeriTablosu`.
            // Sütunlar/hücre içerikleri DEĞİŞMEDİ; kart baslik = rıza türü,
            // alanlar = Durum/Metin sürümü/Kanal/Tarih.
            <VeriTablosu
              etiket={PRIVACY_METIN.tarihce.baslik}
              kolonlar={[
                PRIVACY_METIN.tarihce.kolonlar.tur,
                PRIVACY_METIN.tarihce.kolonlar.durum,
                PRIVACY_METIN.tarihce.kolonlar.metinSurumu,
                PRIVACY_METIN.tarihce.kolonlar.kanal,
                PRIVACY_METIN.tarihce.kolonlar.tarih,
              ]}
              kartlar={consents.map((row) => (
                <VeriKarti
                  key={row.id}
                  baslik={PRIVACY_METIN.turler[row.consentType]}
                  alanlar={[
                    {
                      etiket: PRIVACY_METIN.tarihce.kolonlar.durum,
                      deger: row.revokedAt
                        ? PRIVACY_METIN.tarihce.durumEtiketi.geriCekildi
                        : PRIVACY_METIN.tarihce.durumEtiketi.verildi,
                    },
                    { etiket: PRIVACY_METIN.tarihce.kolonlar.metinSurumu, deger: row.textVersion },
                    { etiket: PRIVACY_METIN.tarihce.kolonlar.kanal, deger: PRIVACY_METIN.kanal[row.channel] },
                    { etiket: PRIVACY_METIN.tarihce.kolonlar.tarih, deger: formatIstanbul(row.grantedAt) },
                  ]}
                />
              ))}
            >
              {consents.map((row) => (
                <tr key={row.id} className="border-b border-natural-border-subtle last:border-0">
                  <td className="h-11 px-4 text-body text-natural-text">{PRIVACY_METIN.turler[row.consentType]}</td>
                  <td className="h-11 px-4 text-body text-natural-text">
                    {row.revokedAt
                      ? PRIVACY_METIN.tarihce.durumEtiketi.geriCekildi
                      : PRIVACY_METIN.tarihce.durumEtiketi.verildi}
                  </td>
                  <td className="h-11 px-4 text-body text-natural-text">{row.textVersion}</td>
                  <td className="h-11 px-4 text-body text-natural-text">{PRIVACY_METIN.kanal[row.channel]}</td>
                  <td className="h-11 px-4 text-body text-natural-text">{formatIstanbul(row.grantedAt)}</td>
                </tr>
              ))}
            </VeriTablosu>
          )}
        </KatlanirBolum>
      ) : null}
      </>
      )}

      <Card id="ayar-veli-talepleri" className="scroll-mt-24">
        <CardHeader>
          {/* G30 Faz 4d (§0.B) — kart başlığı v2 diline geçti. */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <CardTitle className="font-display font-bold">{PRIVACY_METIN.veliTalepleri.baslik}</CardTitle>
              <p className="text-caption text-natural-text-muted">{PRIVACY_METIN.veliTalepleri.aciklama}</p>
            </div>
            {/* Y4-3 F6 — velinin ilettiği talebi yönetici kaydeder. */}
            <Button size="sm" variant="secondary" disabled={!orgId} onClick={() => setTalepKaydiAcik(true)}>
              {PRIVACY_METIN.veliTalepleri.talepKaydi.dugme}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {kvkkTalepleriQuery.status === 'loading' ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : kvkkTalepleriQuery.status === 'error' ? (
            <EmptyState
              title={PRIVACY_METIN.hata.baslik}
              description={PRIVACY_METIN.hata.aciklama}
              action={<Button onClick={kvkkTalepleriQuery.refetch}>{PRIVACY_METIN.hata.tekrarDene}</Button>}
            />
          ) : kvkkTalepleri.length === 0 ? (
            <EmptyState title={PRIVACY_METIN.veliTalepleri.bos.baslik} description={PRIVACY_METIN.veliTalepleri.bos.aciklama} />
          ) : (
            <ul className="flex flex-col gap-3">
              {kvkkTalepleri.map((talep) => (
                <li key={talep.id} className="rounded-lg border border-natural-border-subtle p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <span className="text-body font-semibold text-natural-text">
                        {talep.childId
                          ? PRIVACY_METIN.veliTalepleri.ozne.cocuk(`${talep.childFirstName} ${talep.childLastName}`)
                          : PRIVACY_METIN.veliTalepleri.ozne.veli(talep.guardianFullName)}
                        {' — '}
                        {PRIVACY_METIN.veliTalepleri.turler[talep.requestType]}
                      </span>
                      <span className="text-caption text-natural-text-secondary">{formatIstanbul(talep.createdAt)}</span>
                      {talep.topic ? (
                        <span className="inline-flex h-5 w-fit items-center rounded-lg bg-accent-blue-bg px-1.5 text-caption font-semibold text-accent-blue">
                          {PRIVACY_METIN.veliTalepleri.konular[talep.topic]}
                        </span>
                      ) : null}
                      {talep.note ? <span className="text-caption text-natural-text-secondary">{talep.note}</span> : null}
                      {talep.resolutionNote ? (
                        <span className="text-caption text-natural-text-secondary">
                          {PRIVACY_METIN.veliTalepleri.sonucNotuEtiketi}: {talep.resolutionNote}
                        </span>
                      ) : null}
                    </div>
                    <Badge tone={TALEP_DURUM_TONE[talep.status]}>{PRIVACY_METIN.veliTalepleri.durum[talep.status]}</Badge>
                  </div>
                  {talep.status === 'bekliyor' ? (
                    <div className="mt-3 flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => {
                          setSonucNotu('');
                          setTalepDialog({ request: talep, action: 'islendi' });
                        }}
                      >
                        {PRIVACY_METIN.veliTalepleri.eylem.isle}
                      </Button>
                      <Button
                        size="sm"
                        variant="dangerSecondary"
                        onClick={() => {
                          setSonucNotu('');
                          setTalepDialog({ request: talep, action: 'reddedildi' });
                        }}
                      >
                        {PRIVACY_METIN.veliTalepleri.eylem.reddet}
                      </Button>
                      {/* G57 Dalga C Görev C1 (2.4, D4) — üçüncü düğme:
                          YALNIZ "silme" tipinde VE kendi-veri talebinde
                          (childId null) görünür — çocuk-bazlı silme talebi
                          çocuğun KENDİSİNİN silinmesini ister, veli kaydını
                          DEĞİL. */}
                      {talep.requestType === 'silme' && talep.childId === null ? (
                        <Button size="sm" variant="dangerSecondary" onClick={() => setVeliSilDialog(talep)}>
                          {PRIVACY_METIN.veliTalepleri.eylem.veliSil}
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* G26 Bölüm 4 Görev 5 — "Hukuki Metinler": owner+admin (org.privacy,
          G55) bölümü. Çocuk sayısından BAĞIMSIZ (yukarıdaki `children.length===0`
          dalının DIŞINDA) — org kurulumunun İLK GÜNÜNDE bile aydınlatma
          metni yayımlanabilmeli. `tip` prop'una göre CONSENT_TYPES.map ile
          ÜÇ KEZ render edilir (kart §3.3 AYNEN; sablon-duzenleyici.tsx'in
          eski iki tipli çizim kalıbının üç tipli hâli — o bileşen artık tek
          şablonludur). G55 Dalga 3
          (D-4) — Card yerine katlı bölüm (`ayar-hukuki-metinler`), D-4
          sırasında Veli Talepleri'nin hemen ardında. */}
      <KatlanirBolum
        id="ayar-hukuki-metinler"
        baslik={PRIVACY_METIN.hukukiMetin.bolumBaslik}
        aciklama={PRIVACY_METIN.hukukiMetin.bolumAciklama}
      >
        <div className="flex flex-col gap-8">
          {legalTextsQuery.isPending ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : legalTextsQuery.isError ? (
            <EmptyState
              title={PRIVACY_METIN.hata.baslik}
              description={PRIVACY_METIN.hata.aciklama}
              action={<Button onClick={() => void legalTextsQuery.refetch()}>{PRIVACY_METIN.hata.tekrarDene}</Button>}
            />
          ) : (
            CONSENT_TYPES.map((type, index) => (
              <div key={type} className={index === 0 ? '' : 'border-t border-natural-border-subtle pt-8'}>
                <HukukiMetinDuzenleyici
                  tip={type}
                  orgId={orgId as string}
                  metinler={legalTexts.filter((row) => row.consentType === type)}
                  onDirtyChange={editorDirtyHandlers[type]}
                />
              </div>
            ))
          )}
        </div>
      </KatlanirBolum>

      {/* G26 Bölüm 4 Görev 5 — "Yeniden Onay Bekleyenler" (D3): get_stale_
          consents çalışma listesi, BİLGİ amaçlı — otomatik kapama/toplu
          geçersiz sayma YOK (kart §3.6 yasağı), ekranda bunu açıkça yazan
          bir bilgi metni var (yenidenOnay.aciklama). G55 Dalga 3 (D-4) —
          Card yerine katlı bölüm (`ayar-yeniden-onay`); kapalıyken başlığın
          yanında bekleyen sayısı özet olarak görünür (yalnız >0 iken). */}
      <KatlanirBolum
        id="ayar-yeniden-onay"
        baslik={PRIVACY_METIN.hukukiMetin.yenidenOnay.baslik}
        aciklama={PRIVACY_METIN.hukukiMetin.yenidenOnay.aciklama}
        ozet={
          staleConsentsQuery.isSuccess && staleConsents.length > 0
            ? PRIVACY_METIN.hukukiMetin.yenidenOnay.bekleyenOzet(staleConsents.length)
            : undefined
        }
      >
        {staleConsentsQuery.isPending ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : staleConsentsQuery.isError ? (
          <EmptyState
            title={PRIVACY_METIN.hata.baslik}
            description={PRIVACY_METIN.hata.aciklama}
            action={<Button onClick={() => void staleConsentsQuery.refetch()}>{PRIVACY_METIN.hata.tekrarDene}</Button>}
          />
        ) : staleConsents.length === 0 ? (
          <EmptyState
            title={PRIVACY_METIN.hukukiMetin.yenidenOnay.bos.baslik}
            description={PRIVACY_METIN.hukukiMetin.yenidenOnay.bos.aciklama}
          />
        ) : (
          // G93-C-2 — tablo (≥768px) / kart listesi (<768px), `VeriTablosu`.
          // Sütunlar/hücre içerikleri DEĞİŞMEDİ; kart baslik = rıza türü,
          // alanlar = Eski sürüm/Aktif sürüm/Tarih.
          <VeriTablosu
            etiket={PRIVACY_METIN.hukukiMetin.yenidenOnay.baslik}
            kolonlar={[
              PRIVACY_METIN.hukukiMetin.yenidenOnay.kolonlar.tur,
              PRIVACY_METIN.hukukiMetin.yenidenOnay.kolonlar.eskiSurum,
              PRIVACY_METIN.hukukiMetin.yenidenOnay.kolonlar.aktifSurum,
              PRIVACY_METIN.hukukiMetin.yenidenOnay.kolonlar.tarih,
            ]}
            kartlar={staleConsents.map((row) => (
              <VeriKarti
                key={row.consentId}
                baslik={PRIVACY_METIN.turler[row.consentType]}
                alanlar={[
                  { etiket: PRIVACY_METIN.hukukiMetin.yenidenOnay.kolonlar.eskiSurum, deger: row.textVersion },
                  { etiket: PRIVACY_METIN.hukukiMetin.yenidenOnay.kolonlar.aktifSurum, deger: row.aktifSurum },
                  { etiket: PRIVACY_METIN.hukukiMetin.yenidenOnay.kolonlar.tarih, deger: formatIstanbul(row.grantedAt) },
                ]}
              />
            ))}
          >
            {staleConsents.map((row) => (
              <tr key={row.consentId} className="border-b border-natural-border-subtle last:border-0">
                <td className="h-11 px-4 text-body text-natural-text">{PRIVACY_METIN.turler[row.consentType]}</td>
                <td className="h-11 px-4 text-body text-natural-text">{row.textVersion}</td>
                <td className="h-11 px-4 text-body text-natural-text">{row.aktifSurum}</td>
                <td className="h-11 px-4 text-body text-natural-text">{formatIstanbul(row.grantedAt)}</td>
              </tr>
            ))}
          </VeriTablosu>
        )}
      </KatlanirBolum>

      {/* G26 Bölüm 5 Görev 4 — "Saklama ve İmha": owner+admin (org.privacy,
          G55) saklama süresi + imha özet bilgisi + statik kategori envanteri.
          Y7-3 — süresi dolan kayıtlar kendiliğinden silinmez: yönetici
          `ImhaKarti`nda sayıları görür ve onaylar (yalnız masaüstünde;
          köprü yoksa kart çizilmez). Kart en üsttedir, uyarı şeridinin
          "İncele" bağlantısı bu bölümü açar; altındaki alanlar politika ve
          BİLGİ amaçlı sayaçlardır. G55 Dalga 3 (D-4) — Card yerine katlı
          bölüm (`ayar-saklama`). */}
      <KatlanirBolum id="ayar-saklama" baslik={PRIVACY_METIN.saklama.baslik} aciklama={PRIVACY_METIN.saklama.aciklama}>
        <div className="flex flex-col gap-6">
          {orgId ? <ImhaKarti orgId={orgId} /> : null}
          {retentionSummaryQuery.isPending ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-11 w-full sm:w-64" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : retentionSummaryQuery.isError ? (
            <EmptyState
              title={PRIVACY_METIN.hata.baslik}
              description={PRIVACY_METIN.hata.aciklama}
              action={
                <Button onClick={() => void retentionSummaryQuery.refetch()}>{PRIVACY_METIN.hata.tekrarDene}</Button>
              }
            />
          ) : (
            <>
              <div className="flex flex-wrap items-end gap-4">
                <div className="flex max-w-xs flex-1 flex-col gap-1.5">
                  <Label htmlFor="saklama-sure">{PRIVACY_METIN.saklama.sureEtiketi}</Label>
                  <Input
                    id="saklama-sure"
                    type="number"
                    min={1}
                    max={120}
                    placeholder={PRIVACY_METIN.saklama.surePlaceholder}
                    value={sureGirdisi}
                    onChange={(e) => setSureGirdisi(e.target.value)}
                  />
                  <p className="text-caption text-natural-text-muted">{PRIVACY_METIN.saklama.sureYardim}</p>
                </div>
                <SaklamaRozeti acik={retentionSummary?.retentionMonths != null} />
                <Button onClick={() => setSaklamaDialogAcik(true)} disabled={!sureGecerli}>
                  {PRIVACY_METIN.saklama.kaydet}
                </Button>
              </div>

              {/* G26 Bölüm 7 Görev 4 (D6) — İKİNCİ, BAĞIMSIZ saklama alanı:
                  "İşlem günlüğü (audit)" kaydı (`islem_kaydi` kategorisi).
                  `SaklamaRozeti` AYNEN yeniden kullanılır. */}
              <div className="flex flex-wrap items-end gap-4">
                <div className="flex max-w-xs flex-1 flex-col gap-1.5">
                  <Label htmlFor="saklama-islem-sure">{PRIVACY_METIN.saklama.islemSureEtiketi}</Label>
                  <Input
                    id="saklama-islem-sure"
                    type="number"
                    min={1}
                    max={120}
                    placeholder={PRIVACY_METIN.saklama.surePlaceholder}
                    value={islemSureGirdisi}
                    onChange={(e) => setIslemSureGirdisi(e.target.value)}
                  />
                  <p className="text-caption text-natural-text-muted">{PRIVACY_METIN.saklama.islemSureYardim}</p>
                </div>
                <SaklamaRozeti acik={retentionSummary?.islemKaydiAy != null} />
                <Button onClick={() => setIslemDialogAcik(true)} disabled={!islemSureGecerli}>
                  {PRIVACY_METIN.saklama.islemKaydet}
                </Button>
              </div>

              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <div>
                  <dt className="text-caption text-natural-text-secondary">{PRIVACY_METIN.saklama.ozet.imhaBekleyen}</dt>
                  <dd className="text-body font-semibold text-natural-text">{retentionSummary?.imhaBekleyen ?? 0}</dd>
                </div>
                <div>
                  <dt className="text-caption text-natural-text-secondary">{PRIVACY_METIN.saklama.ozet.yaklasan}</dt>
                  <dd className="text-body font-semibold text-natural-text">{retentionSummary?.yaklasan ?? 0}</dd>
                </div>
                <div>
                  <dt className="text-caption text-natural-text-secondary">
                    {PRIVACY_METIN.saklama.ozet.ayrilmisSilinmemis}
                  </dt>
                  <dd className="text-body font-semibold text-natural-text">
                    {retentionSummary?.ayrilmisSilinmemis ?? 0}
                  </dd>
                </div>
                <div>
                  <dt className="text-caption text-natural-text-secondary">{PRIVACY_METIN.saklama.ozet.kuyrukBekleyen}</dt>
                  <dd className="text-body font-semibold text-natural-text">{retentionSummary?.kuyrukBekleyen ?? 0}</dd>
                </div>
                <div>
                  <dt className="text-caption text-natural-text-secondary">{PRIVACY_METIN.saklama.ozet.sonImha}</dt>
                  <dd className="text-body font-semibold text-natural-text">
                    {retentionSummary?.sonImhaAt
                      ? formatIstanbul(retentionSummary.sonImhaAt)
                      : PRIVACY_METIN.saklama.sonImhaYok}
                  </dd>
                </div>
                {/* G26 Bölüm 7 Görev 4 — "İşlem günlüğü (audit)" sayaçları. */}
                <div>
                  <dt className="text-caption text-natural-text-secondary">{PRIVACY_METIN.saklama.ozet.islemKaydiSatir}</dt>
                  <dd className="text-body font-semibold text-natural-text">{retentionSummary?.islemKaydiSatir ?? 0}</dd>
                </div>
                <div>
                  <dt className="text-caption text-natural-text-secondary">
                    {PRIVACY_METIN.saklama.ozet.islemKaydiImhaBekleyen}
                  </dt>
                  <dd className="text-body font-semibold text-natural-text">
                    {retentionSummary?.islemKaydiImhaBekleyen ?? 0}
                  </dd>
                </div>
                <div>
                  <dt className="text-caption text-natural-text-secondary">{PRIVACY_METIN.saklama.ozet.islemKaydiSonImha}</dt>
                  <dd className="text-body font-semibold text-natural-text">
                    {retentionSummary?.islemKaydiSonImhaAt
                      ? formatIstanbul(retentionSummary.islemKaydiSonImhaAt)
                      : PRIVACY_METIN.saklama.sonImhaYok}
                  </dd>
                </div>
              </dl>

              {/* G57 Dalga D Görev D3 (2.1, D1) — yönetici tetikleyici: imha kuyruğunu
                  (purge_queue) storage'da fiilen işleyen purge-storage Edge Function'ı
                  burada çağrılır (cron/pg_net YOK). <dl> DIŞINDA: dl içindeki div yalnız
                  dt/dd barındırır; ayrıca sayaç ızgarasının satır hizasını bozmaz. */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-caption text-natural-text-muted">{PRIVACY_METIN.saklama.kuyruk.aciklama}</p>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!orgId || (retentionSummary?.kuyrukBekleyen ?? 0) === 0}
                  loading={kuyrukMutation.isPending}
                  onClick={() => kuyrukMutation.mutate()}
                >
                  {PRIVACY_METIN.saklama.kuyruk.isle}
                </Button>
              </div>

              {/* G93-C-2 — tablo (≥768px) / kart listesi (<768px),
                  `VeriTablosu`. Sütunlar/hücre içerikleri DEĞİŞMEDİ; kart
                  baslik = kategori adı, alan = Süre (satırdakiyle bire bir);
                  `ayrılan çocuk`/`işlem günlüğü` satırlarında AYRICA
                  `SaklamaRozeti` (açık/kapalı) rozet olarak eklenir — sütun
                  sayısı sabit iki kaldığından diğer üç satırda rozet YOK. */}
              <VeriTablosu
                etiket={PRIVACY_METIN.saklama.baslik}
                kolonlar={[
                  PRIVACY_METIN.saklama.kategoriTablo.kolonlar.kategori,
                  PRIVACY_METIN.saklama.kategoriTablo.kolonlar.sure,
                ]}
                kartlar={[
                  <VeriKarti
                    key="ayrilan-cocuk"
                    baslik={PRIVACY_METIN.saklama.kategoriTablo.ayrilanCocuk}
                    rozet={<SaklamaRozeti acik={retentionSummary?.retentionMonths != null} />}
                    alanlar={[
                      {
                        etiket: PRIVACY_METIN.saklama.kategoriTablo.kolonlar.sure,
                        // G93-E (Görev B1c) — rozet zaten "Kapalı" derken Süre
                        // alanının AYNI metni tekrar etmesi kartta çift
                        // "Kapalı" gösteriyordu; mevcut boş-değer sabiti
                        // (`sonImhaYok`, zaten bu dosyada başka alanlarda "—"
                        // için kullanılıyor) yeniden kullanılır.
                        deger:
                          retentionSummary?.retentionMonths != null
                            ? PRIVACY_METIN.saklama.kategoriTablo.ayrilanCocukSuresi(retentionSummary.retentionMonths)
                            : PRIVACY_METIN.saklama.sonImhaYok,
                      },
                    ]}
                  />,
                  <VeriKarti
                    key="kura-basvurusu"
                    baslik={PRIVACY_METIN.saklama.kategoriTablo.kuraBasvurusu}
                    alanlar={[
                      {
                        etiket: PRIVACY_METIN.saklama.kategoriTablo.kolonlar.sure,
                        deger: PRIVACY_METIN.saklama.kategoriTablo.kuraBasvurusuSuresi,
                      },
                    ]}
                  />,
                  <VeriKarti
                    key="gecici-anahtar"
                    baslik={PRIVACY_METIN.saklama.kategoriTablo.geciciAnahtar}
                    alanlar={[
                      {
                        etiket: PRIVACY_METIN.saklama.kategoriTablo.kolonlar.sure,
                        deger: PRIVACY_METIN.saklama.kategoriTablo.geciciAnahtarSuresi,
                      },
                    ]}
                  />,
                  <VeriKarti
                    key="islem-gunlugu"
                    baslik={PRIVACY_METIN.saklama.kategoriTablo.islemGunlugu}
                    rozet={<SaklamaRozeti acik={retentionSummary?.islemKaydiAy != null} />}
                    alanlar={[
                      {
                        etiket: PRIVACY_METIN.saklama.kategoriTablo.kolonlar.sure,
                        // G93-E (Görev B1c) — "ayrılan çocuk" kartındaki AYNI
                        // gerekçe: rozet zaten "Kapalı" derken Süre alanı
                        // tekrar etmesin.
                        deger:
                          retentionSummary?.islemKaydiAy != null
                            ? PRIVACY_METIN.saklama.kategoriTablo.ayrilanCocukSuresi(retentionSummary.islemKaydiAy)
                            : PRIVACY_METIN.saklama.sonImhaYok,
                      },
                    ]}
                  />,
                  <VeriKarti
                    key="yedekler"
                    baslik={PRIVACY_METIN.saklama.kategoriTablo.yedekler}
                    alanlar={[
                      {
                        etiket: PRIVACY_METIN.saklama.kategoriTablo.kolonlar.sure,
                        deger: PRIVACY_METIN.saklama.kategoriTablo.yedeklerSuresi,
                      },
                    ]}
                  />,
                ]}
              >
                <tr className="border-b border-natural-border-subtle">
                  <td className="h-11 px-4 text-body text-natural-text">
                    {PRIVACY_METIN.saklama.kategoriTablo.ayrilanCocuk}
                  </td>
                  <td className="h-11 px-4 text-body text-natural-text">
                    {retentionSummary?.retentionMonths != null
                      ? PRIVACY_METIN.saklama.kategoriTablo.ayrilanCocukSuresi(retentionSummary.retentionMonths)
                      : PRIVACY_METIN.saklama.kapaliRozet}
                  </td>
                </tr>
                <tr className="border-b border-natural-border-subtle">
                  <td className="h-11 px-4 text-body text-natural-text">
                    {PRIVACY_METIN.saklama.kategoriTablo.kuraBasvurusu}
                  </td>
                  <td className="h-11 px-4 text-body text-natural-text">
                    {PRIVACY_METIN.saklama.kategoriTablo.kuraBasvurusuSuresi}
                  </td>
                </tr>
                <tr className="border-b border-natural-border-subtle">
                  <td className="h-11 px-4 text-body text-natural-text">
                    {PRIVACY_METIN.saklama.kategoriTablo.geciciAnahtar}
                  </td>
                  <td className="h-11 px-4 text-body text-natural-text">
                    {PRIVACY_METIN.saklama.kategoriTablo.geciciAnahtarSuresi}
                  </td>
                </tr>
                <tr className="border-b border-natural-border-subtle">
                  <td className="h-11 px-4 text-body text-natural-text">
                    {PRIVACY_METIN.saklama.kategoriTablo.islemGunlugu}
                  </td>
                  {/* G26 Bölüm 7 Görev 4 (T11) — statik "Süresiz" hücresi
                      DİNAMİKLEŞTİRİLDİ: kategori artık yapılandırılabilir,
                      `ayrilanCocuk` satırının kalıbı BİREBİR (aynı
                      `ayrilanCocukSuresi` fonksiyonu yeniden kullanılır). */}
                  <td className="h-11 px-4 text-body text-natural-text">
                    {retentionSummary?.islemKaydiAy != null
                      ? PRIVACY_METIN.saklama.kategoriTablo.ayrilanCocukSuresi(retentionSummary.islemKaydiAy)
                      : PRIVACY_METIN.saklama.kapaliRozet}
                  </td>
                </tr>
                <tr className="last:border-0">
                  <td className="h-11 px-4 text-body text-natural-text">
                    {PRIVACY_METIN.saklama.kategoriTablo.yedekler}
                  </td>
                  <td className="h-11 px-4 text-body text-natural-text">
                    {PRIVACY_METIN.saklama.kategoriTablo.yedeklerSuresi}
                  </td>
                </tr>
              </VeriTablosu>
            </>
          )}
        </div>
      </KatlanirBolum>

      {/* G26 Bölüm 7 Görev 3 — "İşlem ve Erişim Kayıtları": `get_audit_
          entries` DEFINER RPC'sinin salt-okunur listesi. G55 Dalga 3 (D-4) —
          Card yerine katlı bölüm (`ayar-erisim-kayitlari`); bileşenin kendisi
          zaten bu sayfanın lazy chunk'ında. Y5-5b (K-Y5-16 (a)) — bölüm ve
          "Okul Veri Paketi" koşulsuz görünür. */}
      {/* G69-C (Sonnet-A, spec K2 Rev. 1) — "Okul Veri Paketi". G69-D-1
          (Sonnet-B, F-6) — bileşenin kendisi artık komşularıyla (ayar-riza-
          tarihcesi, ayar-hukuki-metinler…) AYNI katlı bölüm kalıbını
          (`KatlanirBolum`, varsayılan KAPALI) taşıyor. */}
      <OkulVeriPaketiBolumu durum={okulPaketi} />

      <KatlanirBolum
        id="ayar-erisim-kayitlari"
        baslik={PRIVACY_METIN.erisimKayitlari.baslik}
        aciklama={PRIVACY_METIN.erisimKayitlari.aciklama}
      >
        <ErisimKayitlari orgId={orgId as string} />
      </KatlanirBolum>

      {/* G26 Bölüm 4 Görev 5 (D3, spec §5.4 D-4) — "Veri dışa aktarma ve
          silme" bilgi kartı; sayfanın en altında, katlı (spec §5.4 tablosu
          7. bölüm — G55 Dalga 3'te 8. sıraya kaydı). */}
      <KatlanirBolum id="ayar-disa-aktarma-silme" baslik={PRIVACY_METIN.disaAktarmaSilme.baslik}>
        <p className="text-body text-natural-text-secondary">{PRIVACY_METIN.disaAktarmaSilme.aciklama}</p>
      </KatlanirBolum>

      <ConfirmDialog
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
        title={dialog?.action === 'grant' ? PRIVACY_METIN.onayDialog.verBaslik : PRIVACY_METIN.onayDialog.geriCekBaslik}
        description={
          dialog
            ? dialog.action === 'grant'
              ? PRIVACY_METIN.onayDialog.verAciklama(PRIVACY_METIN.turler[dialog.type])
              : PRIVACY_METIN.onayDialog.geriCekAciklama(PRIVACY_METIN.turler[dialog.type])
            : ''
        }
        confirmLabel={dialog?.action === 'grant' ? PRIVACY_METIN.onayDialog.verOnayla : PRIVACY_METIN.onayDialog.geriCekOnayla}
        tone={dialog?.action === 'revoke' ? 'danger' : 'default'}
        loading={dialog?.action === 'grant' ? grantMutation.isPending : revokeMutation.isPending}
        onConfirm={() => {
          if (!dialog) return;
          if (dialog.action === 'grant') grantMutation.mutate(dialog.type);
          else revokeMutation.mutate(dialog.type);
        }}
      />

      {/* G26 Bölüm 5 Görev 4 — "Saklama ve İmha" onayı. Süre girmek imhayı
          AÇAR, boş bırakmak KAPATIR — açıklama metni VE onay butonu
          metni (inceleme turu 1) girilen değere göre değişir (kart §3.3 (a)
          + inceleyici önerisi: iki yön yalnız açıklama metniyle değil, buton
          metniyle de ayrışsın). */}
      <ConfirmDialog
        open={saklamaDialogAcik}
        onOpenChange={setSaklamaDialogAcik}
        title={PRIVACY_METIN.saklama.onayDialog.baslik}
        description={
          sureSayi !== null
            ? PRIVACY_METIN.saklama.onayDialog.aciklamaAc(sureSayi)
            : PRIVACY_METIN.saklama.onayDialog.aciklamaKapat
        }
        confirmLabel={
          sureSayi !== null ? PRIVACY_METIN.saklama.onayDialog.onaylaAc : PRIVACY_METIN.saklama.onayDialog.onaylaKapat
        }
        tone="danger"
        loading={saveRetentionMutation.isPending}
        onConfirm={() => saveRetentionMutation.mutate({ retentionMonths: sureSayi, dataCategory: 'ayrilan_cocuk' })}
      />

      {/* G26 Bölüm 7 Görev 4 (D6) — "İşlem günlüğü (audit)" alanının onayı.
          `saklama.onayDialog` İLE AYNI ilke: süre girmek imhayı
          AÇAR, boş bırakmak KAPATIR; açıklama/onay metni yöne göre ayrışır. */}
      <ConfirmDialog
        open={islemDialogAcik}
        onOpenChange={setIslemDialogAcik}
        title={PRIVACY_METIN.saklama.islemOnayDialog.baslik}
        description={
          islemSureSayi !== null
            ? PRIVACY_METIN.saklama.islemOnayDialog.aciklamaAc(islemSureSayi)
            : PRIVACY_METIN.saklama.islemOnayDialog.aciklamaKapat
        }
        confirmLabel={
          islemSureSayi !== null
            ? PRIVACY_METIN.saklama.islemOnayDialog.onaylaAc
            : PRIVACY_METIN.saklama.islemOnayDialog.onaylaKapat
        }
        tone="danger"
        loading={saveRetentionMutation.isPending}
        onConfirm={() => saveRetentionMutation.mutate({ retentionMonths: islemSureSayi, dataCategory: 'islem_kaydi' })}
      />

      {/* G57 Dalga C Görev C1 (2.4, D4) — "Veli kaydını sil" onayı.
          ConfirmDialog (tone="danger") — talepDialog'un ham Dialog
          kalıbından FARKLI, bu eylem bir metin girişi taşımaz. */}
      <ConfirmDialog
        open={veliSilDialog !== null}
        onOpenChange={(open) => {
          if (!open) setVeliSilDialog(null);
        }}
        title={PRIVACY_METIN.veliTalepleri.dialog.veliSilBaslik}
        description={veliSilDialog ? PRIVACY_METIN.veliTalepleri.dialog.veliSilAciklama(veliSilDialog.guardianFullName) : ''}
        confirmLabel={PRIVACY_METIN.veliTalepleri.dialog.onaylaVeliSil}
        tone="danger"
        loading={veliSilMutation.isPending}
        onConfirm={() => {
          if (veliSilDialog) veliSilMutation.mutate(veliSilDialog);
        }}
      />

      {/* Görev 9 — İşle/Reddet diyaloğu. ConfirmDialog KULLANILMAZ: bu diyalog
          bir metin girişi (sonuç notu) barındırır, ConfirmDialog'un sabit
          title/description/confirmLabel biçimine sığmaz — ham Dialog
          parçalarıyla kurulur (dialog.tsx). Onay butonu sonuç notu boşken
          disabled (task-9-brief AYNEN: "boşken onay butonu disabled") —
          gerçek kapı yine RPC'de (resolve_kvkk_request boş notu reddeder). */}
      <Dialog
        open={talepDialog !== null}
        onOpenChange={(open) => {
          if (!open) setTalepDialog(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {talepDialog?.action === 'islendi'
                ? PRIVACY_METIN.veliTalepleri.dialog.isleBaslik
                : PRIVACY_METIN.veliTalepleri.dialog.reddetBaslik}
            </DialogTitle>
            <DialogDescription>
              {talepDialog
                ? PRIVACY_METIN.veliTalepleri.dialog.aciklama(
                    talepDialog.request.childId
                      ? `${talepDialog.request.childFirstName} ${talepDialog.request.childLastName}`
                      : talepDialog.request.guardianFullName,
                    PRIVACY_METIN.veliTalepleri.turler[talepDialog.request.requestType],
                  )
                : ''}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kvkk-sonuc-notu" required>
              {PRIVACY_METIN.veliTalepleri.dialog.notEtiketi}
            </Label>
            <Textarea id="kvkk-sonuc-notu" value={sonucNotu} onChange={(e) => setSonucNotu(e.target.value)} rows={3} />
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary">{PRIVACY_METIN.veliTalepleri.dialog.vazgec}</Button>
            </DialogClose>
            <Button
              variant={talepDialog?.action === 'reddedildi' ? 'danger' : 'primary'}
              disabled={sonucNotu.trim() === ''}
              loading={resolveMutation.isPending}
              onClick={() => {
                if (!talepDialog) return;
                resolveMutation.mutate({
                  requestId: talepDialog.request.id,
                  status: talepDialog.action,
                  resolutionNote: sonucNotu.trim(),
                });
              }}
            >
              {talepDialog?.action === 'islendi'
                ? PRIVACY_METIN.veliTalepleri.dialog.onaylaIsle
                : PRIVACY_METIN.veliTalepleri.dialog.onaylaReddet}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Y4-3 F4 — rıza formu penceresi; seçili çocuk ve türün yürürlükteki metni varken açılır. */}
      {rizaFormuTuru && rizaFormuCocugu && rizaFormuMetni ? (
        <RizaFormuModal
          open
          onOpenChange={(open) => {
            if (!open) setRizaFormuTuru(null);
          }}
          okulAdi={organization?.organization.name ?? ''}
          cocukAdi={`${rizaFormuCocugu.firstName} ${rizaFormuCocugu.lastName}`}
          tur={rizaFormuTuru}
          metin={rizaFormuMetni}
        />
      ) : null}

      {/* Y4-3 F6 — talep kaydı penceresi; her açılışta yeniden kurulur. */}
      {talepKaydiAcik && orgId ? (
        <KvkkTalepKaydiDialog open onOpenChange={setTalepKaydiAcik} orgId={orgId} />
      ) : null}
    </SettingsShell>
  );
}
