import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { profileSchema, type ProfileInput } from '@shared/settings';
import type { Tema } from '../../../lib/theme';
import { SettingsShell } from '../../../features/settings/components/settings-shell';
import { KaydedilmemisUyari } from '../../../features/settings/components/kaydedilmemis-uyari';
import { BuSayfada } from '../../../features/settings/components/bu-sayfada';
import { KatlanirBolum } from '../../../components/ui/katlanir-bolum';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { RadioGroup, RadioGroupItem } from '../../../components/ui/radio-group';
import { toast } from '../../../components/ui/toast';
import { updateProfile } from '../../../features/settings/api';
import { SETTINGS_METIN } from '../../../features/settings/messages';
import { profileKeys, fetchProfile } from '../../../features/auth/hooks/use-profile';
import { KilitAyarlariBolumu } from '../../../features/masaustu/kilit-ayarlari-bolumu';
import { TanilamaKarti } from '../../../features/masaustu/tanilama-karti';
import { MASAUSTU_METIN } from '../../../features/masaustu/messages';
import { masaustuKoprusu } from '../../../lib/masaustu';
import { SistemdekiVerilerimBolumu } from '../../../features/privacy/components/sistemdeki-verilerim';
import { PRIVACY_METIN } from '../../../features/privacy/messages';
import { useSession } from '../../../hooks/use-session';
import { useTheme } from '../../../hooks/use-theme';

// routes/settings/hesabim/profil.tsx (eski /settings/profile, G55 Dalga 1
// taşıması) — G16: birleşik "Ayarlar" sayfasının Profilim
// sekmesi (H1 kabukta — SettingsShell). Kaynak `useProfile()`
// DEĞİL: form `fetchProfile`/`profileKeys`'i Topbar'ın kullandığı
// `features/auth/hooks/use-profile.ts`'ten import eder — AYNI sorgu anahtarı
// iki tüketici arasında paylaşılır, başarılı submit sonrası tek
// `invalidateQueries` her ikisini de tazeler (Topbar'daki ad güncellenir).
//
// G16 değişiklikleri:
// - Telefon alanı KALDIRILDI (07 raporu S2 kararı — hiçbir ekran/RPC
//   okumuyordu; `profiles.phone` kolonu ve mevcut veri durur).
// - Tema ayarı EKLENDİ (rapor §3 grup 4): sidebar footer'daki ThemeToggle
//   ile AYNI depo (`anaokulu_tema`) — useTheme artık useSyncExternalStore
//   tabanlı, iki yüzey senkron. Anında kaydedilir; geri bildirim temanın
//   kendisinin o an değişmesidir (rapor §4: mevcut davranış doğru).
// - Alan-altı açıklamalar (rapor §4) + arama çıpaları (`ayar-*` id'leri) +
//   kaydedilmemiş-değişiklik uyarısı.
//
// G55 Dalga 3 (spec §5.4) — sayfa bölümlere ayrıldı (BuSayfada bölüm listesi):
// Kişisel bilgiler (ad-soyad + tema, tek Card içinde, AÇIK) ve
// Sistemdeki verilerim (KatlanirBolum, varsayılan KAPALI — "sayfa çok uzun"
// derdi). SistemdekiVerilerimBolumu `baslikGizli` alır: KENDİ `<h2>`'si render
// edilmez, KatlanirBolum'un başlığı TEK başlık olur (çift başlık YOK).
//
// Y5-3b — G69-C/B'nin "Verilerim" kartı (hesabı bir personel kaydına bağlı
// kullanıcının kendi personel veri paketi) kalktı: hesap–personel bağı kolonu
// veritabanından düştü. Personel veri paketi Personel listesindeki eylemden iner.
//
// Y7-7 (G6) — giriş adresi alanı ve "Giriş yöntemi" kartı kalktı (yerelde giriş kimliği yok). Kişisel
// bilgiler ile Sistemdeki verilerim arasında, köprü varken "Uygulama kilidi" ve "Tanılama dosyası"
// kartları durur; "Bu sayfada" listesi ikisini de gösterir.
export default function ProfileSettingsPage() {
  const { session } = useSession();
  const queryClient = useQueryClient();
  const { tema, ayarla } = useTheme();

  const userId = session?.user.id;

  const query = useQuery({
    queryKey: profileKeys.detail(userId ?? 'yok'),
    queryFn: () => fetchProfile(userId as string),
    enabled: Boolean(userId),
  });

  const form = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: '' },
    // okul/bilgiler.tsx'teki AYNI gerekçe (inceleme ÖNEMLİ 4): arka plan
    // resync'i yazılmakta olan alanı ezmesin, isDirty sessizce sıfırlanmasın.
    resetOptions: { keepDirtyValues: true },
    values: query.data ? { fullName: query.data.fullName ?? '' } : undefined,
  });

  const mutation = useMutation({
    mutationFn: (values: ProfileInput) => updateProfile(userId as string, values),
    onSuccess: () => {
      toast.success(SETTINGS_METIN.profil.basarili);
      if (userId) void queryClient.invalidateQueries({ queryKey: profileKeys.detail(userId) });
    },
    onError: () => {
      toast.error(SETTINGS_METIN.hata.genel);
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    mutation.mutate(values);
  });

  if (query.isPending) {
    return (
      <SettingsShell>
        <div className="flex max-w-lg flex-col gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </SettingsShell>
    );
  }

  if (query.isError) {
    return (
      <SettingsShell>
        <EmptyState
          title={SETTINGS_METIN.hata.baslik}
          description={SETTINGS_METIN.hata.aciklama}
          action={<Button onClick={() => void query.refetch()}>{SETTINGS_METIN.hata.tekrarDene}</Button>}
        />
      </SettingsShell>
    );
  }

  const { alanlar } = SETTINGS_METIN.profil;
  const temaMetin = SETTINGS_METIN.profil.tema;
  const kopru = masaustuKoprusu();

  return (
    <SettingsShell>
      <KaydedilmemisUyari kirli={form.formState.isDirty} />
      <BuSayfada
        bolumler={[
          { id: 'ayar-kisisel-bilgiler', ad: SETTINGS_METIN.profil.kisiselBilgiler },
          ...(kopru !== null
            ? [
                { id: 'ayar-uygulama-kilidi', ad: MASAUSTU_METIN.ayar.baslik },
                { id: 'ayar-tanilama', ad: MASAUSTU_METIN.tanilama.baslik },
              ]
            : []),
          { id: 'ayar-sistemdeki-verilerim', ad: PRIVACY_METIN.sistemdekiVerilerim.baslik },
        ]}
      />

      {/* Kişisel bilgiler — G55 Dalga 3 (spec §5.4): ad-soyad + tema TEK
          Card içinde toplandı (id'ler ve davranış AYNEN — tema hâlâ RHF
          DIŞINDA, anında kaydedilir). */}
      <Card id="ayar-kisisel-bilgiler" className="max-w-lg scroll-mt-24">
        <CardHeader>
          <CardTitle className="font-display font-bold">{SETTINGS_METIN.profil.kisiselBilgiler}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <form onSubmit={(e) => void onSubmit(e)} noValidate className="flex flex-col gap-6">
            <div id="ayar-ad-soyad" className="scroll-mt-24">
              <FormField
                control={form.control}
                name="fullName"
                label={alanlar.fullName.etiket}
                description={alanlar.fullName.aciklama}
                required
              >
                {(field, meta) => (
                  <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
                )}
              </FormField>
            </div>
            <div>
              <Button type="submit" loading={mutation.isPending}>
                {SETTINGS_METIN.profil.kaydet}
              </Button>
            </div>
          </form>

          {/* Tema — RHF formunun DIŞINDA (anında kaydedilir, Kaydet
              beklemez). Ayar adı solda, kontrol sağda, açıklama altta (görev
              kartı tasarım ilkesi); ayrı kart yerine ince üst ayırıcı. */}
          <div
            id="ayar-tema"
            className="flex scroll-mt-24 flex-wrap items-center justify-between gap-3 border-t border-natural-border-subtle pt-6"
          >
            <div className="flex flex-col gap-1">
              <span className="text-body font-semibold text-natural-text">{temaMetin.etiket}</span>
              <span className="text-caption text-natural-text-muted">{temaMetin.aciklama}</span>
            </div>
            <RadioGroup
              value={tema}
              onValueChange={(deger) => ayarla(deger as Tema)}
              aria-label={temaMetin.etiket}
              className="flex-row items-center gap-4"
            >
              <label className="flex min-h-touch items-center gap-2 text-body text-natural-text md:min-h-0">
                <RadioGroupItem value="acik" /> {temaMetin.acik}
              </label>
              <label className="flex min-h-touch items-center gap-2 text-body text-natural-text md:min-h-0">
                <RadioGroupItem value="koyu" /> {temaMetin.koyu}
              </label>
            </RadioGroup>
          </div>
        </CardContent>
      </Card>

      {/* Y6-6 kartı A8, G15 — "Uygulama kilidi" kartı: parola değiştirme ve "Kullanılmadığında kilitle"
          süresi. Y7-7 (G4, G6) — çapası `ayar-uygulama-kilidi`; köprü yokken çizilmez (giriş yöntemi kartı kalktı). */}
      {kopru !== null && (
        <Card id="ayar-uygulama-kilidi" className="max-w-lg scroll-mt-24">
          <CardHeader>
            <CardTitle className="font-display font-bold">{MASAUSTU_METIN.ayar.baslik}</CardTitle>
          </CardHeader>
          <CardContent>
            <KilitAyarlariBolumu kopru={kopru} />
          </CardContent>
        </Card>
      )}

      {/* Y7-5 kartı G2 — "Tanılama dosyası" kartı yalnız masaüstünde, "Uygulama kilidi" kartından sonra; ayar
          aramasında `ayar-tanilama` çapasıyla bulunur (Y7-7). */}
      {kopru !== null && <TanilamaKarti kopru={kopru} />}

      {/* Sistemdeki Verilerim — G26 Bölüm 6 Görev 5 (D5). TÜM roller görür
          (izin kontrolü YOK, sayfanın geneliyle AYNI ilke). Kendi 4 durumunu
          KENDİ İÇİNDE yönetir (yükleniyor/hata/boş/dolu). G55 Dalga 3 —
          varsayılan KAPALI KatlanirBolum, `baslikGizli` ile çift başlık
          ÖNLENİR. */}
      <KatlanirBolum
        id="ayar-sistemdeki-verilerim"
        baslik={PRIVACY_METIN.sistemdekiVerilerim.baslik}
        className="max-w-lg"
      >
        <SistemdekiVerilerimBolumu baslikGizli />
      </KatlanirBolum>
    </SettingsShell>
  );
}
