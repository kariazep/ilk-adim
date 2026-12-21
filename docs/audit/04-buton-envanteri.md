# G04 · Buton Envanteri — Denetim Raporu

- **Tarih:** 2026-08-08 · **Dal:** `feat/g04-buton-envanteri` · **Görev kartı:** docs/gorev-kartlari/G04-buton-envanteri.md
- **Yöntem:** yalnız statik kod analizi (11 alan tarayıcısı + 3 bağımsız doğrulayıcı; tüm `kesin sorunlu` adaylar çürütme denemesinden geçirildi). **Tarayıcıda hiçbir buton test edilmedi.**
- **Kapsam:** `apps/web/src` altındaki 196 `.tsx/.ts` ekran ve bileşen dosyası, router'daki 46 rota, dört rolün (yönetici, öğretmen, muhasebe, veli) tüm ekranları. Hiçbir kaynak dosya değiştirilmedi.

> **ÖNEMLİ SINIR:** "Statik-OK" = kodda sorun bulunamadı demektir, "çalışıyor" demek DEĞİLDİR. Kesin hüküm için §4'teki elle test listesi tarayıcıda koşulmalıdır.

## Özet

- Ham tarama 433 satır üretti; gruplar arası tekilleştirme sonrası **432 buton** envantere girdi (1 mükerrer satır ayıklandı).
- **22 kesin sorunlu bulgu** — hepsi bağımsız doğrulayıcı tarafından DOĞRULANDI. Dağılım: YAKALANMAYAN 12 · GERI_BILDIRIMSIZ 3 · CIFT 1 · OLU 6. Önem: Yüksek 0 · Orta 14 · Düşük 8.
- **8 "gereksiz olabilir" maddesi** — sorular kullanıcıya soruldu, kararlar §3'e işlendi (2026-08-08): 5 madde KALSIN, 3 madde için değişiklik istendi (henüz uygulanmadı).
- **230 maddelik elle test listesi** (§4) — kopyalanıp işaretlenerek kullanılabilir.

Öne çıkan iki tekrar eden desen:

1. **Panoya kopyalama hatası sessiz yutuluyor** — 8 ayrı ekranda `navigator.clipboard.writeText` çağrısı `try/catch`'siz: kopyalama engellenirse (tarayıcı izni, güvensiz bağlam) kullanıcı ne başarı ne hata bildirimi görüyor.
2. **`signOut` hatası kullanıcıya gösterilmiyor** — 3 ekranda Çıkış Yap `try/finally` kullanıyor ama `catch` yok; Topbar'daki Çıkış Yap ise doğru deseni (catch + `toast.error`) zaten uyguluyor.

## 1. Envanter tablosu

Sütunlar görev kartındaki formattadır. Numara (#) rapor genelinde tekildir; "Durum" sütununda **Sorunlu** görülen satırların ayrıntısı §2'dedir.

### 1.1 Uygulama kabuğu & oturum ekranları (tüm roller) — 29 buton

| # | Ekran | Buton etiketi | Dosya:satır | Handler | Durum | Sorun tipi |
|---|---|---|---|---|---|---|
| 1 | (ortak bileşen) Topbar | (ikon: Menu) Menüyü aç | `apps/web/src/components/layout/topbar.tsx:114` | Radix trigger (Sheet) | Statik-OK | — |
| 2 | (ortak bileşen) Topbar | (ikon: Menu) Menüyü aç/kapat (masaüstü) | `apps/web/src/components/layout/topbar.tsx:142` | onClick -> degistir (useSidebar) | Statik-OK | — |
| 3 | (ortak bileşen) Topbar | Kullanıcı adı + Avatar | `apps/web/src/components/layout/topbar.tsx:181` | Radix trigger (DropdownMenu) | Statik-OK | — |
| 4 | (ortak bileşen) Topbar | Profil | `apps/web/src/components/layout/topbar.tsx:189` | onSelect -> navigate('/settings/profile') | Statik-OK | — |
| 5 | (ortak bileşen) Topbar | Çıkış Yap | `apps/web/src/components/layout/topbar.tsx:193` | inline -> cikisYap (try/catch + toast.error) | Statik-OK | — |
| 6 | (ortak bileşen) Sheet (Topbar mobil menüsü içinde) | (ikon: X) Kapat | `apps/web/src/components/ui/sheet.tsx:45` | Radix Dialog.Close | Statik-OK *(aria-label="Kapat" ui/sheet.tsx içinde tanımlı, erişilebilir ad var)* | — |
| 7 | (ortak bileşen) Sidebar | Kategori aç/kapa düğmesi — 6 kategori için tekrarlanır (Kayıt & Yerleştirme, Öğrenci İzleme, Finans & Muhasebe, Personel & Servis, İletişim & Takvim, Okul Yönetimi) | `apps/web/src/components/layout/sidebar.tsx:143` | onToggle -> kategoriDegistir(id) (inline, localStorage yazımı try/catch'li) | Statik-OK *(KategoriBlok tek bileşen, 6 kez ayrı kategori için render edilir)* | — |
| 8 | (ortak bileşen) ThemeToggle | Gündüz / Gece | `apps/web/src/components/layout/theme-toggle.tsx:11` | onClick -> degistir (useTheme) | Statik-OK | — |
| 9 | Giriş (/login) | Giriş Yap (submit) | `apps/web/src/routes/auth/login.tsx:61` | form onSubmit -> onSubmit (try/catch + toast.error) | Statik-OK | — |
| 10 | Kayıt Ol (/register) | Kayıt Ol (submit) | `apps/web/src/routes/auth/register.tsx:143` | form onSubmit -> onSubmit (try/catch + toast.error + captcha reset) | Statik-OK | — |
| 11 | Şifremi Unuttum (/forgot-password) | Sıfırlama Bağlantısı Gönder (submit) | `apps/web/src/routes/auth/forgot-password.tsx:67` | form onSubmit -> onSubmit (try/catch + toast.error) | Statik-OK | — |
| 12 | Şifre Sıfırla (/reset-password) | Şifreyi Güncelle (submit) | `apps/web/src/routes/auth/reset-password.tsx:92` | form onSubmit -> onSubmit (try/catch + toast.error + navigate) | Statik-OK | — |
| 13 | E-posta Doğrulama (/verify-email) | Tekrar Gönder | `apps/web/src/routes/auth/verify-email.tsx:36` | inline -> tekrarGonder (try/catch/finally + toast) | Statik-OK | — |
| 14 | Davet Kabul (/invite/:token) | Tekrar Dene (önizleme hatası) | `apps/web/src/routes/auth/invite.tsx:118` | inline -> preview.refetch() | Statik-OK | — |
| 15 | Davet Kabul (/invite/:token) | Daveti Kabul Et | `apps/web/src/routes/auth/invite.tsx:166` | inline -> kabulEt (try/catch/finally + toast.error) | Statik-OK | — |
| 16 | Davet Kabul (/invite/:token) | Çıkış Yap ve Giriş Yap | `apps/web/src/routes/auth/invite.tsx:174` | inline -> cikisVeGiris (try/finally — catch YOK) | Sorunlu | YAKALANMAYAN |
| 17 | Davet Kabul (/invite/:token) | Hesap Oluştur (submit) | `apps/web/src/routes/auth/invite.tsx:226` | form onSubmit -> onSubmit (try/catch + toast.error, özel 'kullanici_zaten_var' dalı) | Statik-OK | — |
| 18 | Organizasyon Yok (/no-organization) | Tekrar Dene (hata) | `apps/web/src/routes/no-organization.tsx:50` | inline -> refetch() | Statik-OK | — |
| 19 | Organizasyon Yok (/no-organization) | Okul Kur | `apps/web/src/routes/no-organization.tsx:66` | onClick -> navigate('/onboarding') | Statik-OK | — |
| 20 | Organizasyon Yok (/no-organization) | Çıkış Yap | `apps/web/src/routes/no-organization.tsx:69` | inline -> cikis (try/finally — catch YOK) | Sorunlu | YAKALANMAYAN |
| 21 | Abonelik Süresi Bitti (/subscription-expired) | Tekrar Dene (org hatası) | `apps/web/src/routes/subscription-expired.tsx:71` | inline -> refetchOrg() | Statik-OK | — |
| 22 | Abonelik Süresi Bitti (/subscription-expired) | Tekrar Dene (abonelik hatası) | `apps/web/src/routes/subscription-expired.tsx:97` | inline -> subscriptionQuery.refetch() | Statik-OK | — |
| 23 | Abonelik Süresi Bitti (/subscription-expired) | Aboneliği Görüntüle | `apps/web/src/routes/subscription-expired.tsx:127` | asChild Link -> /settings/subscription | Statik-OK | — |
| 24 | Abonelik Süresi Bitti (/subscription-expired) | Çıkış Yap | `apps/web/src/routes/subscription-expired.tsx:130` | inline -> cikisYap (try/finally — catch YOK) | Sorunlu | YAKALANMAYAN |
| 25 | (ortak bileşen) RequireActiveSubscription hata ekranı | Tekrar Dene | `apps/web/src/routes/guards.tsx:112` | onRetry -> query.refetch() | Statik-OK | — |
| 26 | 404 (*) | Panele Dön | `apps/web/src/routes/not-found.tsx:45` | asChild Link -> / | Statik-OK | — |
| 27 | (ortak bileşen) Yakında Yer Tutucu (/reminders/rules, /branches) | Genel Durum'a dön | `apps/web/src/routes/yakinda.tsx:31` | asChild Link -> / | Statik-OK | — |
| 28 | Kura Doğrulama (/dogrula/:kod?) | Sorgula (submit) | `apps/web/src/routes/dogrula.tsx:101` | form onSubmit -> handleSubmit (inline, senkron) | Statik-OK | — |
| 29 | Kura Doğrulama (/dogrula/:kod?) | Tekrar Dene | `apps/web/src/routes/dogrula.tsx:123` | inline -> verifyQuery.refetch() | Statik-OK | — |

### 1.2 Kurulum sihirbazı & ayarlar & platform admin (yönetici) — 57 buton

| # | Ekran | Buton etiketi | Dosya:satır | Handler | Durum | Sorun tipi |
|---|---|---|---|---|---|---|
| 30 | Okul Kurulumu Sihirbazı (/onboarding) | Geri | `apps/web/src/features/onboarding/components/organization-step.tsx:65` | inline (onBack prop) | Statik-OK *(onboarding.tsx Adım 1'i onBack VERMEDEN render eder; bu buton fiilen hiç görünmez (span placeholder devreye girer) — kod doğru ama bu…)* | — |
| 31 | Okul Kurulumu Sihirbazı (/onboarding) | Devam | `apps/web/src/features/onboarding/components/organization-step.tsx:71` | form onSubmit -> handleSubmit(onNext) -> handleOrganizationNext (routes/onboarding.tsx) | Statik-OK | — |
| 32 | Okul Kurulumu Sihirbazı (/onboarding) | Sınıfı Sil | `apps/web/src/features/onboarding/components/classes-step.tsx:113` | inline (useFieldArray remove(index)) | Statik-OK | — |
| 33 | Okul Kurulumu Sihirbazı (/onboarding) | Sınıf Ekle | `apps/web/src/features/onboarding/components/classes-step.tsx:120` | inline (useFieldArray append) | Statik-OK | — |
| 34 | Okul Kurulumu Sihirbazı (/onboarding) | Geri | `apps/web/src/features/onboarding/components/classes-step.tsx:130` | inline (onBack prop = () => setStep(1), routes/onboarding.tsx) | Statik-OK | — |
| 35 | Okul Kurulumu Sihirbazı (/onboarding) | Devam | `apps/web/src/features/onboarding/components/classes-step.tsx:136` | form onSubmit -> handleSubmit(onNext) -> handleClassesNext (routes/onboarding.tsx) | Statik-OK | — |
| 36 | Okul Kurulumu Sihirbazı (/onboarding) | Daveti Sil | `apps/web/src/features/onboarding/components/invitations-step.tsx:79` | inline (useFieldArray remove(index)) | Statik-OK | — |
| 37 | Okul Kurulumu Sihirbazı (/onboarding) | Davet Ekle | `apps/web/src/features/onboarding/components/invitations-step.tsx:86` | inline (useFieldArray append) | Statik-OK | — |
| 38 | Okul Kurulumu Sihirbazı (/onboarding) | Geri | `apps/web/src/features/onboarding/components/invitations-step.tsx:92` | inline (onBack prop = () => setStep(2), routes/onboarding.tsx) | Statik-OK | — |
| 39 | Okul Kurulumu Sihirbazı (/onboarding) | Atla | `apps/web/src/features/onboarding/components/invitations-step.tsx:99` | inline (atla -> onNext({invitations:[]}) -> handleInvitationsNext, routes/onboarding.tsx — async, try/catch… | Statik-OK | — |
| 40 | Okul Kurulumu Sihirbazı (/onboarding) | Okulu Kur | `apps/web/src/features/onboarding/components/invitations-step.tsx:102` | form onSubmit -> handleSubmit(onNext) -> handleInvitationsNext (routes/onboarding.tsx — async, try/catch +… | Statik-OK | — |
| 41 | Okul Kurulumu Sihirbazı (/onboarding) | Bağlantıyı Kopyala (davet) | `apps/web/src/features/onboarding/components/success-step.tsx:47` | inline (kopyala(link) — satır 20-23, async navigator.clipboard.writeText) | Sorunlu *(kopyala() fonksiyonunda try/catch yok, .catch yok, hata toast'u yok.)* | YAKALANMAYAN |
| 42 | Okul Kurulumu Sihirbazı (/onboarding) | Panele Git | `apps/web/src/features/onboarding/components/success-step.tsx:57` | inline (onGoToDashboard -> navigate('/', {replace:true}), routes/onboarding.tsx) | Statik-OK | — |
| 43 | Okul Ayarları (/settings/organization) | Tekrar Dene | `apps/web/src/routes/settings/organization.tsx:158` | inline (query.refetch()) | Statik-OK | — |
| 44 | Okul Ayarları (/settings/organization) | Logo Yükle | `apps/web/src/routes/settings/organization.tsx:176` | FileTrigger onFileSelect -> logoMutation.mutate(file) (onError var, toast) | Statik-OK | — |
| 45 | Okul Ayarları (/settings/organization) | Kaydet | `apps/web/src/routes/settings/organization.tsx:207` | form onSubmit -> mutation.mutate(values) (onError var, toast) | Statik-OK | — |
| 46 | Profil Ayarları (/settings/profile) | Tekrar Dene | `apps/web/src/routes/settings/profile.tsx:86` | inline (query.refetch()) | Statik-OK | — |
| 47 | Profil Ayarları (/settings/profile) | Kaydet | `apps/web/src/routes/settings/profile.tsx:122` | form onSubmit -> mutation.mutate(values) (onError var, toast) | Statik-OK | — |
| 48 | Abonelik Ayarları (/settings/subscription) | Tekrar Dene | `apps/web/src/routes/settings/subscription.tsx:132` | inline (subscriptionQuery.refetch() + usageQuery.refetch()) | Statik-OK | — |
| 49 | Abonelik Ayarları (/settings/subscription) | Yükseltmek İstiyorum | `apps/web/src/routes/settings/subscription.tsx:181` | inline (upgradeMutation.mutate()) (onError var, toast; disabled=talepBekliyor 24s localStorage kilidi) | Statik-OK | — |
| 50 | Gizlilik ve KVKK Ayarları (/settings/privacy) | Tekrar Dene (çocuk listesi) | `apps/web/src/routes/settings/privacy.tsx:210` | inline (childrenQuery.refetch()) | Statik-OK | — |
| 51 | Gizlilik ve KVKK Ayarları (/settings/privacy) | (Select) Çocuk Seçici | `apps/web/src/routes/settings/privacy.tsx:228` | Radix trigger (SelectTrigger) + onValueChange -> setChildId | Statik-OK | — |
| 52 | Gizlilik ve KVKK Ayarları (/settings/privacy) | Tekrar Dene (rıza tarihçesi) | `apps/web/src/routes/settings/privacy.tsx:253` | inline (consentsQuery.refetch()) | Statik-OK | — |
| 53 | Gizlilik ve KVKK Ayarları (/settings/privacy) | Geri Çek | `apps/web/src/routes/settings/privacy.tsx:277` | inline (setDialog({type,action:'revoke'}) — gerçek mutasyon ConfirmDialog onConfirm'de) | Statik-OK | — |
| 54 | Gizlilik ve KVKK Ayarları (/settings/privacy) | Rıza Ver | `apps/web/src/routes/settings/privacy.tsx:281` | inline (setDialog({type,action:'grant'}) — gerçek mutasyon ConfirmDialog onConfirm'de) | Statik-OK | — |
| 55 | Gizlilik ve KVKK Ayarları (/settings/privacy) | Tekrar Dene (veli talepleri) | `apps/web/src/routes/settings/privacy.tsx:366` | inline (kvkkTalepleriQuery.refetch — features/privacy/api.ts satır 269'da 0-parametreli sarmalayıcı, event… | Statik-OK | — |
| 56 | Gizlilik ve KVKK Ayarları (/settings/privacy) | İşle | `apps/web/src/routes/settings/privacy.tsx:391` | inline (setTalepDialog({...,action:'islendi'})) | Statik-OK | — |
| 57 | Gizlilik ve KVKK Ayarları (/settings/privacy) | Reddet | `apps/web/src/routes/settings/privacy.tsx:400` | inline (setTalepDialog({...,action:'reddedildi'})) | Statik-OK | — |
| 58 | Gizlilik ve KVKK Ayarları (/settings/privacy) | (ConfirmDialog) Rıza Ver/Geri Çek Onayla | `apps/web/src/routes/settings/privacy.tsx:419` | onConfirm -> grantMutation.mutate(dialog.type) / revokeMutation.mutate(dialog.type) (ikisinde de onError var… | Statik-OK | — |
| 59 | Gizlilik ve KVKK Ayarları (/settings/privacy) | İptal (KVKK talep diyaloğu) | `apps/web/src/routes/settings/privacy.tsx:480` | Radix trigger (DialogClose asChild) | Statik-OK *(Metin hardcoded 'İptal' — i18n anahtarı üzerinden gelmiyor (CLAUDE.md kuralına aykırı olabilir; verilen sorun_tipleri listesine girmediği…)* | — |
| 60 | Gizlilik ve KVKK Ayarları (/settings/privacy) | İşle Onayla / Reddet Onayla | `apps/web/src/routes/settings/privacy.tsx:482` | inline (resolveMutation.mutate({...})) (onError var, toast; disabled=sonucNotu boşken) | Statik-OK | — |
| 61 | Personel ve Davetler (/settings/members) | Tekrar Dene | `apps/web/src/routes/settings/members.tsx:234` | inline (membersQuery.refetch() + invitationsQuery.refetch()) | Statik-OK | — |
| 62 | Personel ve Davetler (/settings/members) | (Select) Rolü Değiştir | `apps/web/src/routes/settings/members.tsx:298` | Radix trigger (SelectTrigger) + onValueChange -> setRoleTarget (gerçek mutasyon ConfirmDialog onConfirm'de)… | Statik-OK | — |
| 63 | Personel ve Davetler (/settings/members) | Askıya Al / Aktif Et | `apps/web/src/routes/settings/members.tsx:319` | inline (setStatusTarget(member) — gerçek mutasyon ConfirmDialog onConfirm'de) | Statik-OK | — |
| 64 | Personel ve Davetler (/settings/members) | (Select) Davet Rolü | `apps/web/src/routes/settings/members.tsx:361` | Radix trigger (SelectTrigger) + onValueChange -> field.onChange (RHF Controller) | Statik-OK | — |
| 65 | Personel ve Davetler (/settings/members) | Davet Gönder | `apps/web/src/routes/settings/members.tsx:380` | form onSubmit -> inviteMutation.mutate(values) (onError var, toast) | Statik-OK | — |
| 66 | Personel ve Davetler (/settings/members) | Bağlantıyı Kopyala (davet satırı) | `apps/web/src/routes/settings/members.tsx:415` | inline (kopyala(staffInviteLink(invitation.token)) — satır 156-159, async navigator.clipboard.writeText) | Sorunlu *(kopyala() fonksiyonunda try/catch yok, .catch yok, hata toast'u yok.)* | YAKALANMAYAN |
| 67 | Personel ve Davetler (/settings/members) | Yeniden Gönder | `apps/web/src/routes/settings/members.tsx:422` | inline (resendMutation.mutate(invitation)) (onError var, toast — ama loading/disabled YOK) | Sorunlu *(resendMutation.isPending buton üzerinde kullanılmıyor; komşu 'Davet Gönder' butonu (satır 380) loading prop'u kullanırken burada tutarsız.)* | GERI_BILDIRIMSIZ |
| 68 | Personel ve Davetler (/settings/members) | İptal Et (davet) | `apps/web/src/routes/settings/members.tsx:425` | inline (setCancelTarget(invitation) — gerçek mutasyon ConfirmDialog onConfirm'de) | Statik-OK | — |
| 69 | Personel ve Davetler (/settings/members) | Kopyala (davet linki diyaloğu) | `apps/web/src/routes/settings/members.tsx:452` | inline (kopyala(linkDialogUrl) — satır 156-159, async navigator.clipboard.writeText) | Sorunlu *(Aynı paylaşımlı kopyala() fonksiyonu, aynı eksik hata yolu.)* | YAKALANMAYAN |
| 70 | Personel ve Davetler (/settings/members) | (ConfirmDialog) İptal Et Onayla | `apps/web/src/routes/settings/members.tsx:459` | onConfirm -> cancelMutation.mutate(cancelTarget) (onError var, toast) | Statik-OK | — |
| 71 | Personel ve Davetler (/settings/members) | (ConfirmDialog) Rol Değiştir Onayla | `apps/web/src/routes/settings/members.tsx:474` | onConfirm -> roleMutation.mutate(roleTarget) (onError var, toast) | Statik-OK | — |
| 72 | Personel ve Davetler (/settings/members) | (ConfirmDialog) Askıya Al/Aktif Et Onayla | `apps/web/src/routes/settings/members.tsx:488` | onConfirm -> statusMutation.mutate(statusTarget) (onError var, toast) | Statik-OK | — |
| 73 | Platform Admin — Organizasyonlar (/admin/organizations) | Çıkış Yap | `apps/web/src/routes/admin/organizations.tsx:118` | inline (cikisYap() — satır 103-110, async signOut() + navigate; try/catch + toast.error var, ama… | Sorunlu *(Hata yolu VAR (try/catch+toast), yalnız tıklama sırasında görsel geri bildirim eksik.)* | GERI_BILDIRIMSIZ |
| 74 | Platform Admin — Organizasyonlar (/admin/organizations) | Tekrar Dene | `apps/web/src/routes/admin/organizations.tsx:136` | inline (query.refetch()) | Statik-OK | — |
| 75 | Platform Admin — Organizasyonlar (/admin/organizations) | (ikon: MoreHorizontal) satır menüsü | `apps/web/src/routes/admin/organizations.tsx:192` | Radix trigger (DropdownMenuTrigger asChild) | Statik-OK *(İkon-tek ama aria-label var (org adıyla) — ERİŞİLEMEZ DEĞİL.)* | — |
| 76 | Platform Admin — Organizasyonlar (/admin/organizations) | Uzat | `apps/web/src/routes/admin/organizations.tsx:202` | inline (setExtendTargetId(org.organizationId)) | Statik-OK | — |
| 77 | Platform Admin — Organizasyonlar (/admin/organizations) | Paket Değiştir | `apps/web/src/routes/admin/organizations.tsx:205` | inline (setPlanTargetId(org.organizationId)) | Statik-OK | — |
| 78 | Platform Admin — Organizasyonlar (/admin/organizations) | Özellikler | `apps/web/src/routes/admin/organizations.tsx:208` | inline (setOverrideTargetId(org.organizationId)) | Statik-OK | — |
| 79 | Platform Admin — Organizasyonlar (/admin/organizations) | Askıya Al / Aktif Et | `apps/web/src/routes/admin/organizations.tsx:211` | inline (setStatusTargetId(org.organizationId) — gerçek mutasyon ConfirmDialog onConfirm'de) | Statik-OK | — |
| 80 | Platform Admin — Organizasyonlar (/admin/organizations) | (ConfirmDialog) Askıya Al/Aktif Et Onayla | `apps/web/src/routes/admin/organizations.tsx:246` | onConfirm -> statusMutation.mutate(statusTarget) (onError var, toast) | Statik-OK | — |
| 81 | Platform Admin — Organizasyonlar (/admin/organizations) | Kaydet (Uzat diyaloğu) | `apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx:95` | inline (mutation.mutate()) (onError var, toast; disabled=!periodEnd; loading var) | Statik-OK | — |
| 82 | Platform Admin — Organizasyonlar (/admin/organizations) | (Select) Paket Değiştir — Paket | `apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx:157` | Radix trigger (SelectTrigger) + onValueChange -> setPlanCode | Statik-OK | — |
| 83 | Platform Admin — Organizasyonlar (/admin/organizations) | Kaydet (Paket Değiştir diyaloğu) | `apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx:180` | inline (mutation.mutate()) (onError var, toast; disabled=!planCode\|\|!periodEnd; loading var) | Statik-OK | — |
| 84 | Platform Admin — Organizasyonlar (/admin/organizations) | (Select) Özellik Override (her FEATURE_KEYS için tekrarlanır) | `apps/web/src/features/platform-admin/components/manage-org-dialogs.tsx:237` | Radix trigger (SelectTrigger) + onValueChange -> mutation.mutate({...}) (onError var, toast; her satır kendi… | Statik-OK | — |
| 85 | (ortak bileşen) Dialog Kapat (X) | (ikon: X) | `apps/web/src/components/ui/dialog.tsx:39` | Radix trigger (DialogPrimitive.Close) | Statik-OK *(aria-label="Kapat" satır 45'te — ERİŞİLEMEZ DEĞİL. privacy.tsx, members.tsx, manage-org-dialogs.tsx dialoglarının hepsinde kullanılıyor.)* | — |
| 86 | (ortak bileşen) Sheet Kapat (X) | (ikon: X) | `apps/web/src/components/ui/sheet.tsx:45` | Radix trigger (DialogPrimitive.Close) | Statik-OK *(aria-label="Kapat" satır 51'de — ERİŞİLEMEZ DEĞİL. FeatureOverrideSheet'te kullanılıyor.)* | — |

### 1.3 Genel Durum & Öğrenci Kayıt (yönetici / öğretmen / muhasebe) — 55 buton

| # | Ekran | Buton etiketi | Dosya:satır | Handler | Durum | Sorun tipi |
|---|---|---|---|---|---|---|
| 87 | Kontrol Paneli (/) | Tekrar Dene | `apps/web/src/routes/dashboard.tsx:140-148` | inline (announcementsQuery.refetch + statsQuery.refetch) | Statik-OK | — |
| 88 | Kontrol Paneli (/) | Tümünü Gör | `apps/web/src/routes/dashboard.tsx:182-184` | asChild Link -> /announcements | Statik-OK | — |
| 89 | Kontrol Paneli (/) | Aboneliği Görüntüle, yalnız owner | `apps/web/src/routes/dashboard.tsx:219-223` | asChild Link -> /settings/subscription | Statik-OK | — |
| 90 | Kontrol Paneli (/) | Rapor Ekle, owner/admin | `apps/web/src/routes/dashboard.tsx:266-268` | asChild Link -> /reports/new | Statik-OK | — |
| 91 | Kontrol Paneli (/) | (kart) Geciken Fatura istatistiği | `apps/web/src/routes/dashboard.tsx:274-282` | plain Link -> /fees (Stat kartını sarar, saf metin değil) | Statik-OK | — |
| 92 | Kontrol Paneli (/) | Yoklama Al (öğretmen kısayolu) | `apps/web/src/routes/dashboard.tsx:292-294` | asChild Link -> /attendance | Statik-OK | — |
| 93 | Kontrol Paneli (/) | Günlük Rapor Yaz (öğretmen kısayolu) | `apps/web/src/routes/dashboard.tsx:295-297` | asChild Link -> /reports/new | Statik-OK | — |
| 94 | Öğrenciler Listesi (/children) | Öğrenci Ekle — üst aksiyon | `apps/web/src/routes/children/index.tsx:140` | inline -> navigate('/children/new') | Statik-OK | — |
| 95 | Öğrenciler Listesi (/children) | Tekrar Dene | `apps/web/src/routes/children/index.tsx:123` | inline -> query.refetch() | Statik-OK | — |
| 96 | Öğrenciler Listesi (/children) | Sınıf filtresi (Select tetikleyici) | `apps/web/src/routes/children/index.tsx:157-163` | Radix trigger (SelectTrigger) | Statik-OK | — |
| 97 | Öğrenciler Listesi (/children) | Durum filtresi (Select tetikleyici) | `apps/web/src/routes/children/index.tsx:180-186` | Radix trigger (SelectTrigger) | Statik-OK | — |
| 98 | Öğrenciler Listesi (/children) | Öğrenci Ekle — boş durum | `apps/web/src/routes/children/index.tsx:205` | inline -> navigate('/children/new') | Statik-OK *(Üst aksiyon (satır 140) ile aynı hedef ama karşılıklı dışlayıcı (canCreate && rows.length>0 / rows.length===0) — aynı anda görünmezler…)* | — |
| 99 | Öğrenciler Listesi (/children) | Daha Fazla Yükle | `apps/web/src/routes/children/index.tsx:232-238` | inline -> query.fetchNextPage() | Statik-OK | — |
| 100 | Öğrenci Formu (/children/new, /children/:childId/edit) | Tekrar Dene | `apps/web/src/routes/children/form.tsx:118` | inline -> detailQuery.refetch() | Statik-OK | — |
| 101 | Öğrenci Formu (/children/new, /children/:childId/edit) | alanlar.gender.etiket (Select tetikleyici) | `apps/web/src/features/children/components/child-form.tsx:165-173` | Radix trigger (SelectTrigger) | Statik-OK | — |
| 102 | Öğrenci Formu (/children/new, /children/:childId/edit) | alanlar.classId.etiket (Select tetikleyici) | `apps/web/src/features/children/components/child-form.tsx:184-204` | Radix trigger (SelectTrigger) | Statik-OK | — |
| 103 | Öğrenci Formu (/children/new, /children/:childId/edit) | alanlar.status.etiket (Select tetikleyici) | `apps/web/src/features/children/components/child-form.tsx:205-225` | Radix trigger (SelectTrigger) | Statik-OK | — |
| 104 | Öğrenci Formu (/children/new, /children/:childId/edit) | Kaydet | `apps/web/src/features/children/components/child-form.tsx:275-277` | form onSubmit -> handleSubmit -> onSubmit prop (routes/children/form.tsx: mutation.mutate) | Statik-OK | — |
| 105 | Öğrenci Formu (/children/new, /children/:childId/edit) | Kaldır — veli satırı | `apps/web/src/features/children/components/guardians-form.tsx:160-162` | inline -> remove(index) | Statik-OK *(Onay diyaloğu yok; yalnız istemci-yerel form state'inden siler (henüz Kaydet'e basılmadıysa sunucuya hiçbir etkisi yok) — tanımlı sorun…)* | — |
| 106 | Öğrenci Formu (/children/new, /children/:childId/edit) | Veli Ekle | `apps/web/src/features/children/components/guardians-form.tsx:168-174` | inline -> append(bosVeli(...)) | Statik-OK | — |
| 107 | (ortak bileşen) Foto Bölümü — Öğrenci Formu + Öğrenci Detayı Genel sekmesi | Yükle | `apps/web/src/features/children/components/photo-section.tsx:88-96` | inline -> uploadMutation.mutate(file) (FileTrigger onFileSelect) | Statik-OK | — |
| 108 | (ortak bileşen) Foto Bölümü — Öğrenci Formu + Öğrenci Detayı Genel sekmesi | Kaldır | `apps/web/src/features/children/components/photo-section.tsx:105-107` | inline -> removeMutation.mutate() | Statik-OK | — |
| 109 | Öğrenci Formu (/children/new, /children/:childId/edit) | Sağlık Verisi Rızası — checkbox | `apps/web/src/features/children/components/health-card.tsx:89-93` | inline -> mutation.mutate(checked) (set_consent RPC, anında) | Statik-OK *(Checkbox Kaydet'i beklemeden anında RPC tetikliyor; onSuccess/onError ikisi de tanımlı, toast ile bildiriliyor.)* | — |
| 110 | Öğrenci Formu (/children/new, /children/:childId/edit) | Sağlık kartı | `apps/web/src/features/children/components/health-card.tsx:144-150` | inline -> consentsQuery.refetch() + profileQuery.refetch() | Statik-OK | — |
| 111 | Öğrenci Formu (/children/new, /children/:childId/edit) | Kaydet — sağlık profili | `apps/web/src/features/children/components/health-card.tsx:367-369` | form onSubmit -> handleSubmit -> saveMutation.mutate | Statik-OK | — |
| 112 | Öğrenci Detayı (/children/:childId) | Resmî Yazı, ikon: FileText + metin | `apps/web/src/routes/children/detail.tsx:322-324` | inline -> setResmiYaziOpen(true) | Statik-OK *(Açılan ResmiYaziModal (features/official-letter/components/resmi-yazi-modal.tsx) bu denetimin dosya listesinde YOK — modal içeriği…)* | — |
| 113 | Öğrenci Detayı (/children/:childId) | Düzenle | `apps/web/src/routes/children/detail.tsx:327-329` | inline -> navigate(`/children/${child.id}/edit`) | Statik-OK | — |
| 114 | Öğrenci Detayı (/children/:childId) | Sil | `apps/web/src/routes/children/detail.tsx:330-332` | inline -> setDeleteOpen(true) | Statik-OK | — |
| 115 | Öğrenci Detayı (/children/:childId) | sekmeler.genel (Tabs tetikleyici) | `apps/web/src/routes/children/detail.tsx:350` | Radix trigger (TabsTrigger) | Statik-OK | — |
| 116 | Öğrenci Detayı (/children/:childId) | sekmeler.veliler (Tabs tetikleyici) | `apps/web/src/routes/children/detail.tsx:351` | Radix trigger (TabsTrigger) | Statik-OK | — |
| 117 | Öğrenci Detayı (/children/:childId) | sekmeler.devam (Tabs tetikleyici) | `apps/web/src/routes/children/detail.tsx:352` | Radix trigger (TabsTrigger) | Statik-OK | — |
| 118 | Öğrenci Detayı (/children/:childId) | sekmeler.raporlar (Tabs tetikleyici) | `apps/web/src/routes/children/detail.tsx:353` | Radix trigger (TabsTrigger) | Statik-OK | — |
| 119 | Öğrenci Detayı (/children/:childId) | Tabs tetikleyici, koşullu: feeYetkili + fees özelliği | `apps/web/src/routes/children/detail.tsx:354-356` | Radix trigger (TabsTrigger) | Statik-OK | — |
| 120 | Öğrenci Detayı (/children/:childId) | sekmeler.notlar (Tabs tetikleyici) | `apps/web/src/routes/children/detail.tsx:357` | Radix trigger (TabsTrigger) | Statik-OK | — |
| 121 | Öğrenci Detayı (/children/:childId) | ana sorgu hatası | `apps/web/src/routes/children/detail.tsx:297` | inline -> query.refetch() | Statik-OK | — |
| 122 | Öğrenci Detayı — Genel sekmesi | Sağlık kartı | `apps/web/src/routes/children/detail.tsx:412` | inline -> healthQuery.refetch() | Statik-OK | — |
| 123 | Öğrenci Detayı — Veliler sekmesi | Davet Et | `apps/web/src/routes/children/detail.tsx:500-509` | inline -> inviteMutation.mutate(guardian.guardianId) | Sorunlu *(mutation.onSuccess içindeki `await navigator.clipboard.writeText(link)` try/catch'siz; TanStack Query'nin onError'u YALNIZ mutationFn…)* | YAKALANMAYAN |
| 124 | Öğrenci Detayı — Devam sekmesi | Tekrar Dene | `apps/web/src/routes/children/detail.tsx:541` | inline -> historyQuery.refetch() | Statik-OK | — |
| 125 | Öğrenci Detayı — Raporlar sekmesi | Tekrar Dene | `apps/web/src/routes/children/detail.tsx:603` | inline -> reportListQuery.refetch() | Statik-OK | — |
| 126 | Öğrenci Detayı — Raporlar sekmesi | (kart) Günlük rapor satırı (tarih + ruh hali + rozet) | `apps/web/src/routes/children/detail.tsx:617-636` | plain Link -> /reports/:childId/:date (Card sarar, saf metin değil) | Statik-OK | — |
| 127 | Öğrenci Detayı — Aidat sekmesi | Tekrar Dene | `apps/web/src/routes/children/detail.tsx:656` | inline -> childFeesQuery.refetch() | Statik-OK | — |
| 128 | Öğrenci Detayı — Notlar sekmesi | Tekrar Dene | `apps/web/src/routes/children/detail.tsx:757` | inline -> healthQuery.refetch() | Statik-OK | — |
| 129 | Öğrenci Detayı (/children/:childId) | Sil onay diyaloğu — onay butonu | `apps/web/src/routes/children/detail.tsx:773-782` | onConfirm prop -> deleteMutation.mutate() | Statik-OK | — |
| 130 | Öğrenci Detayı — Veliler sekmesi (Kişiler bölümü) | Kişi Ekle, ikon: UserPlus + metin | `apps/web/src/features/children/components/kisiler-bolumu.tsx:180-182` | inline -> setEkleAcik(true) | Statik-OK | — |
| 131 | Öğrenci Detayı — Veliler sekmesi (Kişiler bölümü) | Tekrar Dene | `apps/web/src/features/children/components/kisiler-bolumu.tsx:195` | inline -> query.refetch() | Statik-OK | — |
| 132 | Öğrenci Detayı — Veliler sekmesi (Kişiler bölümü) | Düzenle, ikon: Pencil + metin, satır bazlı | `apps/web/src/features/children/components/kisiler-bolumu.tsx:210-212` | inline -> setDuzenlenenKisi(kisi) | Statik-OK | — |
| 133 | Öğrenci Detayı — Veliler sekmesi (Kişiler bölümü) | Kaldır, ikon: Trash2 + metin, satır bazlı | `apps/web/src/features/children/components/kisiler-bolumu.tsx:213-215` | inline -> setSilinecekKisi(kisi) | Statik-OK | — |
| 134 | Öğrenci Detayı — Veliler sekmesi (Kişiler bölümü) | Onayla, ikon: Check + metin | `apps/web/src/features/children/components/kisiler-bolumu.tsx:236-245` | inline -> resolveMutation.mutate({approve:true,...}) | Statik-OK | — |
| 135 | Öğrenci Detayı — Veliler sekmesi (Kişiler bölümü) | Reddet, ikon: X + metin | `apps/web/src/features/children/components/kisiler-bolumu.tsx:248-258` | inline -> setRedDialogKisi(kisi) | Statik-OK | — |
| 136 | Öğrenci Detayı — Veliler sekmesi (Kişiler bölümü) | silme ConfirmDialog onay butonu | `apps/web/src/features/children/components/kisiler-bolumu.tsx:312-323` | onConfirm -> deleteMutation.mutate() | Statik-OK | — |
| 137 | Öğrenci Detayı — Veliler sekmesi (Kişiler bölümü) | Red dialog İptal | `apps/web/src/features/children/components/kisiler-bolumu.tsx:349-353` | Radix trigger (DialogClose asChild) | Statik-OK | — |
| 138 | Öğrenci Detayı — Veliler sekmesi (Kişiler bölümü) | Reddet Onayla | `apps/web/src/features/children/components/kisiler-bolumu.tsx:354-365` | inline -> resolveMutation.mutate({approve:false,...}) | Statik-OK | — |
| 139 | Öğrenci Detayı — Veliler sekmesi (Kişiler bölümü) | Ekle/Düzenle dialog İptal | `apps/web/src/features/children/components/kisiler-bolumu.tsx:506-510` | Radix trigger (DialogClose asChild) | Statik-OK | — |
| 140 | Öğrenci Detayı — Veliler sekmesi (Kişiler bölümü) | Ekle/Düzenle dialog kaydet | `apps/web/src/features/children/components/kisiler-bolumu.tsx:511-513` | inline -> form.handleSubmit(onSubmit)() (onSubmit = addMutation.mutate veya updateMutation.mutate) | Statik-OK | — |
| 141 | Öğrenciler Listesi — Muhasebe (/children, rol: muhasebe) | Tekrar Dene | `apps/web/src/features/children/components/muhasebe-liste.tsx:39` | inline -> query.refetch() | Statik-OK | — |

### 1.4 Şubeler & Personel & İzin & Servis (yönetici) — 43 buton

| # | Ekran | Buton etiketi | Dosya:satır | Handler | Durum | Sorun tipi |
|---|---|---|---|---|---|---|
| 142 | Şube & Öğretmenler (/classes) | Yeni Sınıf | `apps/web/src/routes/classes/index.tsx:90` | inline -> setDialogOpen(true) | Statik-OK | — |
| 143 | Şube & Öğretmenler (/classes) | Sınıf Ekle (boş durum eylemi) | `apps/web/src/routes/classes/index.tsx:100` | inline -> setDialogOpen(true) | Statik-OK *(Yeni Sınıf ile AYNI ClassFormDialog örneğini açar; liste boşken (canManage=true) ikisi de ekranda aynı anda görünür - bkz. şüpheli bulgular)* | — |
| 144 | Şube & Öğretmenler (/classes) | Tekrar dene | `apps/web/src/routes/classes/index.tsx:75` | inline -> query.refetch() | Statik-OK | — |
| 145 | Şube & Öğretmenler (/classes) | (sınıf kartı, tüm kart tıklanabilir) | `apps/web/src/routes/classes/index.tsx:126` | Link -> /classes/:classId | Statik-OK | — |
| 146 | Şube Detayı (/classes/:classId) | Tekrar dene | `apps/web/src/routes/classes/detail.tsx:169` | inline -> query.refetch() | Statik-OK | — |
| 147 | Şube Detayı (/classes/:classId) | Düzenle | `apps/web/src/routes/classes/detail.tsx:193` | inline -> setEditOpen(true) | Statik-OK | — |
| 148 | Şube Detayı (/classes/:classId) | Sınıfı Sil | `apps/web/src/routes/classes/detail.tsx:196` | inline -> setDeleteOpen(true) | Statik-OK | — |
| 149 | Şube Detayı (/classes/:classId) | Kaldır (öğretmen satırı) | `apps/web/src/routes/classes/detail.tsx:236-241` | removeMutation.mutate(teacher.userId) | Statik-OK | — |
| 150 | Şube Detayı (/classes/:classId) | (dropdown) Öğretmen seç | `apps/web/src/routes/classes/detail.tsx:263-269` | Radix trigger (Select) | Statik-OK | — |
| 151 | Şube Detayı (/classes/:classId) | Ata | `apps/web/src/routes/classes/detail.tsx:278-287` | assignMutation.mutate(selectedTeacherId) | Statik-OK | — |
| 152 | Şube Detayı (/classes/:classId) | Öğrenci Ekle | `apps/web/src/routes/classes/detail.tsx:298` | inline -> navigate('/children/new', { state: { classId } }) | Statik-OK | — |
| 153 | Şube Detayı (/classes/:classId) | Sil (Sınıfı Sil onay dialogu içi) | `apps/web/src/routes/classes/detail.tsx:341-350` | ConfirmDialog onConfirm -> deleteMutation.mutate() | Statik-OK | — |
| 154 | (ortak bileşen) Sınıf Formu Dialog — /classes + /classes/:classId | Kaydet | `apps/web/src/features/classes/components/class-form-dialog.tsx:172-174` | form onSubmit -> mutation.mutate(values) | Statik-OK | — |
| 155 | (ortak bileşen) Sınıf Formu Dialog — /classes + /classes/:classId | (dropdown) Vardiya | `apps/web/src/features/classes/components/class-form-dialog.tsx:154-170` | Radix trigger (Select) | Statik-OK | — |
| 156 | Personel & Vardiya (/staff) | Tekrar dene | `apps/web/src/routes/staff/index.tsx:102` | inline -> query.refetch() | Statik-OK | — |
| 157 | Personel & Vardiya (/staff) | Personel Ekle (form Kaydet) | `apps/web/src/features/staff-members/components/personel-form.tsx:148-150` | form onSubmit -> saveMutation.mutate(values) | Statik-OK | — |
| 158 | Personel & Vardiya (/staff) | Öğretmenleri Personele Aktar | `apps/web/src/features/staff-members/components/personel-form.tsx:155-167` | inline -> importMutation.mutate() | Statik-OK | — |
| 159 | Personel & Vardiya (/staff) | (dropdown) Rol | `apps/web/src/features/staff-members/components/personel-form.tsx:101-116` | Radix trigger (Select) | Statik-OK | — |
| 160 | Personel & Vardiya (/staff) | (dropdown) Varsayılan vardiya | `apps/web/src/features/staff-members/components/personel-form.tsx:118-133` | Radix trigger (Select) | Statik-OK | — |
| 161 | Personel & Vardiya (/staff) | (ikon: ChevronDown/ChevronUp) genişlet/daralt | `apps/web/src/features/staff-members/components/personel-listesi.tsx:153-163` | inline -> handleToggleExpand(row) | Statik-OK | — |
| 162 | Personel & Vardiya (/staff) | Arşivle | `apps/web/src/features/staff-members/components/personel-listesi.tsx:194` | inline -> setArchiveTarget(row) | Statik-OK | — |
| 163 | Personel & Vardiya (/staff) | Aktif Et | `apps/web/src/features/staff-members/components/personel-listesi.tsx:198-206` | reactivateMutation.mutate(row) | Statik-OK | — |
| 164 | Personel & Vardiya (/staff) | (dropdown) Gün vardiyası (genişletilmiş satır) | `apps/web/src/features/staff-members/components/personel-listesi.tsx:226-243` | Radix trigger (Select) | Statik-OK | — |
| 165 | Personel & Vardiya (/staff) | Vardiyayı Kaydet | `apps/web/src/features/staff-members/components/personel-listesi.tsx:254-262` | shiftSaveMutation.mutate(row) | Statik-OK | — |
| 166 | Personel & Vardiya (/staff) | Sil (Arşivle onay dialogu içi) | `apps/web/src/features/staff-members/components/personel-listesi.tsx:274-287` | ConfirmDialog onConfirm -> archiveMutation.mutate(archiveTarget) | Statik-OK | — |
| 167 | İzin Yönetimi (/leave) | Tekrar dene | `apps/web/src/routes/leave/index.tsx:85-93` | inline -> staffQuery.refetch() + leaveQuery.refetch() | Statik-OK | — |
| 168 | İzin Yönetimi (/leave) | (dropdown) Personel (yönetici görünümü) | `apps/web/src/features/leave/components/izin-formu.tsx:140-157` | Radix trigger (Select) | Statik-OK | — |
| 169 | İzin Yönetimi (/leave) | (dropdown) İzin türü | `apps/web/src/features/leave/components/izin-formu.tsx:173-190` | Radix trigger (Select) | Statik-OK | — |
| 170 | İzin Yönetimi (/leave) | Talep Oluştur | `apps/web/src/features/leave/components/izin-formu.tsx:238-240` | form onSubmit -> createMutation.mutate(values) | Statik-OK | — |
| 171 | İzin Yönetimi (/leave) | (sekme) Tümü / Bekliyor / Onaylandı / Reddedildi | `apps/web/src/features/leave/components/izin-listesi.tsx:92-100` | Radix trigger (Tabs) | Statik-OK | — |
| 172 | İzin Yönetimi (/leave) | Onayla | `apps/web/src/features/leave/components/izin-listesi.tsx:140-152` | resolveMutation.mutate({leaveId, approve:true, note:null}) | Statik-OK | — |
| 173 | İzin Yönetimi (/leave) | Reddet | `apps/web/src/features/leave/components/izin-listesi.tsx:153-164` | inline -> setRedDialog(leave) | Statik-OK | — |
| 174 | İzin Yönetimi (/leave) | İptal (red dialogu içi) | `apps/web/src/features/leave/components/izin-listesi.tsx:194-198` | Radix trigger (DialogClose) | Statik-OK | — |
| 175 | İzin Yönetimi (/leave) | Reddet (onay - dialog içi) | `apps/web/src/features/leave/components/izin-listesi.tsx:199-210` | resolveMutation.mutate({leaveId, approve:false, note: redNotu.trim()}) | Statik-OK | — |
| 176 | Servis & Taşıma (/transport) | Tekrar dene | `apps/web/src/routes/transport/index.tsx:119-127` | inline -> routesQuery/childrenQuery/countsQuery.refetch() | Statik-OK | — |
| 177 | Servis & Taşıma (/transport) | (dropdown) Şoför | `apps/web/src/features/transport/components/guzergah-formu.tsx:100-116` | Radix trigger (Select) -> handleDriverChange | Statik-OK | — |
| 178 | Servis & Taşıma (/transport) | Güzergah Ekle (form Kaydet) | `apps/web/src/features/transport/components/guzergah-formu.tsx:149-151` | form onSubmit -> saveMutation.mutate(values) | Statik-OK | — |
| 179 | Servis & Taşıma (/transport) | (ikon: ChevronDown/ChevronUp) genişlet/daralt | `apps/web/src/features/transport/components/guzergah-listesi.tsx:156-166` | inline -> setExpandedId(...) | Statik-OK | — |
| 180 | Servis & Taşıma (/transport) | Aktifleştir/Pasifleştir | `apps/web/src/features/transport/components/guzergah-listesi.tsx:195-203` | toggleActiveMutation.mutate(route) | Statik-OK | — |
| 181 | Servis & Taşıma (/transport) | Sil | `apps/web/src/features/transport/components/guzergah-listesi.tsx:204-206` | inline -> setDeleteTarget(route) | Statik-OK | — |
| 182 | Servis & Taşıma (/transport) | Çıkar (atanmış öğrenci) | `apps/web/src/features/transport/components/guzergah-listesi.tsx:231-240` | assignMutation.mutate({childId, routeId:null}) | Statik-OK | — |
| 183 | Servis & Taşıma (/transport) | Ata (arama sonucu öğrenci) | `apps/web/src/features/transport/components/guzergah-listesi.tsx:283-291` | assignMutation.mutate({childId, routeId: route.id}) | Statik-OK | — |
| 184 | Servis & Taşıma (/transport) | Sil (onay dialogu içi) | `apps/web/src/features/transport/components/guzergah-listesi.tsx:309-322` | ConfirmDialog onConfirm -> deleteMutation.mutate(deleteTarget) | Statik-OK | — |

### 1.5 Yoklama & Günlük Rapor (öğretmen / yönetici) — 33 buton

| # | Ekran | Buton etiketi | Dosya:satır | Handler | Durum | Sorun tipi |
|---|---|---|---|---|---|---|
| 185 | Yoklama (/attendance) | Tekrar Dene (sınıf listesi hatası) | `apps/web/src/routes/attendance/index.tsx:144` | inline (classesQuery.refetch) | Statik-OK | — |
| 186 | Yoklama (/attendance) | Geçmiş | `apps/web/src/routes/attendance/index.tsx:167-169` | asChild Link -> /attendance/history | Statik-OK | — |
| 187 | Yoklama (/attendance) | Tümünü Geldi | `apps/web/src/routes/attendance/index.tsx:172-178` | tumunuGeldiMutation.mutate() | Statik-OK *(onError toast (satır 109-111) + loading prop mevcut, disabled=unmarked.length===0.)* | — |
| 188 | Yoklama (/attendance) | Sınıf (Select) | `apps/web/src/routes/attendance/index.tsx:193-204` | Radix trigger (Select) | Statik-OK *(components/ui/select.tsx bu göreve verilmedi, açılmadı.)* | — |
| 189 | Yoklama (/attendance) | Tarih (DatePicker) | `apps/web/src/routes/attendance/index.tsx:208-215` | Radix trigger (DatePicker) | Statik-OK *(components/ui/date-picker.tsx bu göreve verilmedi, açılmadı.)* | — |
| 190 | Yoklama (/attendance) | Tekrar Dene (günlük liste hatası) | `apps/web/src/routes/attendance/index.tsx:238` | inline (dailyQuery.refetch) | Statik-OK | — |
| 191 | Yoklama (/attendance) | (ikon: ChevronUp/ChevronDown) Bekleyen Mazeretler aç/kapat | `apps/web/src/features/attendance/components/bekleyen-mazeretler.tsx:113-127` | inline (setAcik) | Statik-OK *(aria-expanded + aria-label (acAria/kapatAria) mevcut, ikon aria-hidden — erişilebilir.)* | — |
| 192 | Yoklama (/attendance) | (ikon: Paperclip) Görüntüle (mazeret belgesi) | `apps/web/src/features/attendance/components/bekleyen-mazeretler.tsx:161-170` | handleGoruntule(notice) -> signAbsenceDocumentView | Statik-OK *(async try/catch + toast.error mevcut (satır 98-109), loading prop mevcut.)* | — |
| 193 | Yoklama (/attendance) | (ikon: Check) Onayla (mazeret) | `apps/web/src/features/attendance/components/bekleyen-mazeretler.tsx:175-182` | resolveMutation.mutate({noticeId, approve:true, note:null}) | Statik-OK *(hook-level onError toast (satır 90-95); satır-bazlı loading göstergesi doğru koşullu.)* | — |
| 194 | Yoklama (/attendance) | (ikon: X) Reddet (mazeret, diyalog açar) | `apps/web/src/features/attendance/components/bekleyen-mazeretler.tsx:183-193` | inline (setRedDialog(notice)) | Statik-OK | — |
| 195 | Yoklama (/attendance) | İptal (Reddet diyaloğu) | `apps/web/src/features/attendance/components/bekleyen-mazeretler.tsx:224-226` | DialogClose asChild (diyaloğu kapatır) | Statik-OK *(Kapsam dışı gözlem: 'İptal' metni ABSENCE_METIN üzerinden değil doğrudan JSX'e yazılmış (CLAUDE.md i18n kuralı) — verilen sorun tipleri…)* | — |
| 196 | Yoklama (/attendance) | Reddet (diyalog onay butonu) | `apps/web/src/features/attendance/components/bekleyen-mazeretler.tsx:227-238` | resolveMutation.mutate({noticeId, approve:false, note:redNotu.trim()}) | Statik-OK *(redNotu boşken disabled, loading prop mevcut, hook-level onError toast.)* | — |
| 197 | Yoklama (/attendance) | (ortak bileşen) Geldi/Gelmedi/Geç/İzinli toggle | `apps/web/src/features/attendance/components/attendance-row.tsx:80-119` | onChange -> mutation.mutate(status) | Statik-OK *(onMutate optimistic + onError rollback+toast + onSettled invalidate; ayrıntılı yorum satırlarıyla test-kanıtlı bir tasarım (remount…)* | — |
| 198 | Yoklama (/attendance) | Detay | `apps/web/src/features/attendance/components/attendance-row.tsx:121-123` | onDetay(row) -> setDetailRow (routes/attendance/index.tsx) | Statik-OK *(row.status===null iken disabled.)* | — |
| 199 | Yoklama (/attendance) | Teslim Alan Veli (Select) | `apps/web/src/features/attendance/components/attendance-detail-sheet.tsx:135-147` | Radix trigger (Select) | Statik-OK | — |
| 200 | Yoklama (/attendance) | Kaydet (Detay paneli) | `apps/web/src/features/attendance/components/attendance-detail-sheet.tsx:161-163` | mutation.mutate() -> saveAttendance | Statik-OK *(onSuccess toast+invalidate+kapat, onError toast; loading + disabled=!row mevcut.)* | — |
| 201 | Yoklama Geçmişi (/attendance/history) | Tekrar Dene (sınıf listesi hatası) | `apps/web/src/routes/attendance/history.tsx:131` | inline (classesQuery.refetch) | Statik-OK | — |
| 202 | Yoklama Geçmişi (/attendance/history) | Bugünkü Yoklama | `apps/web/src/routes/attendance/history.tsx:152-154` | asChild Link -> /attendance | Statik-OK | — |
| 203 | Yoklama Geçmişi (/attendance/history) | Sınıf (Select) | `apps/web/src/routes/attendance/history.tsx:162-173` | Radix trigger (Select) | Statik-OK | — |
| 204 | Yoklama Geçmişi (/attendance/history) | Tarih (DatePicker) | `apps/web/src/routes/attendance/history.tsx:177-184` | Radix trigger (DatePicker) | Statik-OK | — |
| 205 | Yoklama Geçmişi (/attendance/history) | Tekrar Dene (günlük liste hatası) | `apps/web/src/routes/attendance/history.tsx:210` | inline (dailyQuery.refetch) | Statik-OK | — |
| 206 | Günlük Rapor Oluştur (/reports/new) | Tekrar Dene (sınıf listesi hatası) | `apps/web/src/routes/reports/new.tsx:195` | inline (classesQuery.refetch) | Statik-OK | — |
| 207 | Günlük Rapor Oluştur (/reports/new) | Sınıf (Select) | `apps/web/src/routes/reports/new.tsx:233-244` | Radix trigger (Select) | Statik-OK | — |
| 208 | Günlük Rapor Oluştur (/reports/new) | Tarih (DatePicker) | `apps/web/src/routes/reports/new.tsx:248-255` | Radix trigger (DatePicker) | Statik-OK | — |
| 209 | Günlük Rapor Oluştur (/reports/new) | Tekrar Dene (kart listesi hatası) | `apps/web/src/routes/reports/new.tsx:270` | inline (sheetQuery.refetch) | Statik-OK | — |
| 210 | Günlük Rapor Oluştur (/reports/new) | Taslak Kaydet | `apps/web/src/routes/reports/new.tsx:218-220` | handleSave(false) -> saveMutation.mutate | Statik-OK *(Taslak Kaydet ile Kaydet ve Yayınla AYNI saveMutation.isPending bayrağını paylaşıyor — birine tıklanınca ikisi de spinner gösterip disabled…)* | — |
| 211 | Günlük Rapor Oluştur (/reports/new) | Kaydet ve Yayınla | `apps/web/src/routes/reports/new.tsx:221-223` | handleSave(true) -> saveMutation.mutate | Statik-OK *(Aynı paylaşılan-loading gözlemi Taslak Kaydet satırındaki notla aynı.)* | — |
| 212 | Günlük Rapor Oluştur (/reports/new) | (ikon-tek) Duygu durumu 😊🙂😢🤒 | `apps/web/src/components/ui/mood-picker.tsx:37-50` | onClick -> onChange(option.value) (report-child-card.tsx:80 üzerinden) | Statik-OK *(aria-label + aria-pressed mevcut, emoji aria-hidden — ERİŞİLEMEZ değil.)* | — |
| 213 | Günlük Rapor Oluştur (/reports/new) | Öğün seviyesi (Kahvaltı/Öğle/İkindi Select) | `apps/web/src/features/reports/components/report-child-card.tsx:91-101` | Radix trigger (Select) | Statik-OK *(Çocuk başına 3 öğün için tekrarlanan bileşen — tek örnek olarak listelendi.)* | — |
| 214 | Günlük Rapor Oluştur (/reports/new) | Bu Değerleri Tüm Sınıfa Uygula | `apps/web/src/features/reports/components/report-child-card.tsx:184-186` | onApplyToAll -> handleApplyToAll (routes/reports/new.tsx:110-129) | Statik-OK *(Yalnız yerel state değişir (RPC çağrılmaz) — bu bilinçli tasarım (yorum satırı 104-109), sorun değil.)* | — |
| 215 | Günlük Rapor Oluştur (/reports/new) | Fotoğraf Ekle | `apps/web/src/features/reports/components/report-photos.tsx:59-67` | onFileSelect -> uploadMutation.mutate(file) -> uploadReportPhoto | Statik-OK *(onError toast (satır 34-36), loading+disabled(maxReached) mevcut. FileTrigger bileşeni (components/ui/file-trigger.tsx) bu göreve…)* | — |
| 216 | Günlük Rapor Oluştur (/reports/new) | Kaldır (fotoğraf) | `apps/web/src/features/reports/components/report-photos.tsx:86-88` | onRemove -> onChange(diziden filtrele) | Statik-OK *(Onay diyaloğu yok ama yorum satırı (16-17) bunu bilinçli tasarım olarak belirtiyor ('storage temizliği YAGNI') — sorun değil.)* | — |
| 217 | Günlük Rapor Görüntüleme (/reports/:childId/:date) | Tekrar Dene (hata durumu) | `apps/web/src/routes/reports/view.tsx:55` | inline (query.refetch) | Statik-OK | — |

### 1.6 Duyurular & Mesaj Merkezi & Eğitim Takvimi (yönetici / öğretmen) — 42 buton

| # | Ekran | Buton etiketi | Dosya:satır | Handler | Durum | Sorun tipi |
|---|---|---|---|---|---|---|
| 218 | Duyurular (/announcements) — Pano | Tekrar Dene (hata durumu) | `apps/web/src/routes/announcements/index.tsx:194` | inline (query.refetch) | Statik-OK | — |
| 219 | Duyurular (/announcements) — Pano | Yeni Duyuru (liste boşken) | `apps/web/src/routes/announcements/index.tsx:237` | inline (setSekme('olustur')) | Statik-OK | — |
| 220 | Duyurular (/announcements) — Pano | Filtreleri temizle | `apps/web/src/routes/announcements/index.tsx:245-253` | inline (setArama+setHedefFiltre) | Statik-OK | — |
| 221 | Duyurular (/announcements) — Pano | İncele / Yazdır (satır başına, Eye ikonu+metin) | `apps/web/src/routes/announcements/index.tsx:272-281` | inline (setSelectedId+setSekme('incele')) | Statik-OK | — |
| 222 | Duyurular (/announcements) — Pano | Duyuruyu Sil (satır başına, yalnız silGorunur) | `apps/web/src/routes/announcements/index.tsx:283` | inline (setDeleteTarget) | Statik-OK | — |
| 223 | Duyurular (/announcements) — Oluştur | Tekrar dene (sınıflar hata) | `apps/web/src/routes/announcements/index.tsx:379` | inline (classesQuery.refetch) | Statik-OK *(Refetch sırasında ayrı bir yükleniyor göstergesi yok — uygulama genelindeki tüm 'Tekrar dene' butonlarının ortak kalıbı, tek başına kesin…)* | — |
| 224 | Duyurular (/announcements) — Oluştur | Yayınla (type=submit) | `apps/web/src/routes/announcements/index.tsx:392-394` | form onSubmit -> handleSubmit -> createMutation.mutate | Statik-OK | — |
| 225 | Duyurular (/announcements) — İncele | Tekrar Dene (hata) | `apps/web/src/routes/announcements/index.tsx:420` | inline (query.refetch) | Statik-OK | — |
| 226 | Duyurular (/announcements) — İncele | Oluştur'a git (hiç duyuru yokken) | `apps/web/src/routes/announcements/index.tsx:431` | inline (setSekme('olustur')) | Statik-OK | — |
| 227 | Duyurular (/announcements) — İncele | Pano'ya git (hiç seçilmemişken) | `apps/web/src/routes/announcements/index.tsx:443` | inline (setSekme('pano')) | Statik-OK | — |
| 228 | Duyurular (/announcements) — Pano (üst başlık) | Yeni Duyuru (header aksiyonu, liste doluyken) | `apps/web/src/routes/announcements/index.tsx:463-465` | inline (setSekme('olustur')) | Statik-OK *(Sekme çubuğundaki 'Oluştur' sekmesiyle aynı hedefe gidiyor — supheli listesine taşındı, kesin sorun sayılmadı)* | — |
| 229 | Duyurular (/announcements) — Pano | Sil (ConfirmDialog onay — duyuru silme) | `apps/web/src/routes/announcements/index.tsx:480-493` | onConfirm -> deleteMutation.mutate | Statik-OK | — |
| 230 | Duyurular (/announcements) — Oluştur | Üzerine yaz (ConfirmDialog onay — şablon üzerine yazma) | `apps/web/src/routes/announcements/index.tsx:495-511` | onConfirm -> form.setValue(title/body)+toast | Statik-OK | — |
| 231 | Duyurular — Sekme çubuğu (ortak, /announcements) | Pano sekmesi | `apps/web/src/features/announcements/components/sekme-cubugu.tsx:50-65` | inline (onSecim -> setSekme) | Statik-OK | — |
| 232 | Duyurular — Sekme çubuğu (ortak, /announcements) | Oluştur sekmesi | `apps/web/src/features/announcements/components/sekme-cubugu.tsx:50-65` | inline (onSecim -> setSekme) | Statik-OK | — |
| 233 | Duyurular — Sekme çubuğu (ortak, /announcements) | İncele sekmesi | `apps/web/src/features/announcements/components/sekme-cubugu.tsx:50-65` | inline (onSecim -> setSekme) | Statik-OK | — |
| 234 | Duyurular — Sekme çubuğu (ortak, /announcements) | Toplu İletişim sekmesi | `apps/web/src/features/announcements/components/sekme-cubugu.tsx:50-65` | inline (onSecim -> setSekme) | Statik-OK | — |
| 235 | Duyurular — Sekme çubuğu (ortak, /announcements) | Analitik sekmesi | `apps/web/src/features/announcements/components/sekme-cubugu.tsx:50-65` | inline (onSecim -> setSekme) | Statik-OK | — |
| 236 | Duyurular (/announcements) — Oluştur (Şablon Kütüphanesi) | Hazır şablon kartı (native <button>, kategori filtreli) | `apps/web/src/features/announcements/components/sablon-kutuphanesi.tsx:134-144` | onUygula prop -> routes/announcements/index.tsx:sablonUygula | Statik-OK | — |
| 237 | Duyurular (/announcements) — Oluştur (kategori filtresi) | (Radix Tabs) Tümü / <kategori adları> | `apps/web/src/features/announcements/components/sablon-kutuphanesi.tsx:121-129` | Tabs onValueChange -> setKategori | Statik-OK | — |
| 238 | Duyurular (/announcements) — Oluştur (Kayıtlı Şablonlarım) | Şablon olarak kaydet | `apps/web/src/features/announcements/components/sablon-kutuphanesi.tsx:155-165` | inline (setKaydetDialogAcik(true)) | Statik-OK | — |
| 239 | Duyurular (/announcements) — Oluştur (Kayıtlı Şablonlarım) | Tekrar dene (kayıtlı şablonlar hata) | `apps/web/src/features/announcements/components/sablon-kutuphanesi.tsx:177-179` | inline (templatesQuery.refetch) | Statik-OK | — |
| 240 | Duyurular (/announcements) — Oluştur (Kayıtlı Şablonlarım) | Kullan (native <button>, satır başına) | `apps/web/src/features/announcements/components/sablon-kutuphanesi.tsx:196-201` | onUygula prop -> sablonUygula | Statik-OK | — |
| 241 | Duyurular (/announcements) — Oluştur (Kayıtlı Şablonlarım) | Sil (Trash2+metin, satır başına, yalnız silGorunur) | `apps/web/src/features/announcements/components/sablon-kutuphanesi.tsx:204-206` | inline (setSilHedefi) | Statik-OK | — |
| 242 | Duyurular (/announcements) — Oluştur (Şablon adı diyaloğu) | Kaydet (type=submit) | `apps/web/src/features/announcements/components/sablon-kutuphanesi.tsx:268-270` | form onSubmit -> kaydetForm.handleSubmit -> kaydetMutation.mutate | Statik-OK | — |
| 243 | Duyurular (/announcements) — Oluştur | Sil (ConfirmDialog onay — şablon silme) | `apps/web/src/features/announcements/components/sablon-kutuphanesi.tsx:276-289` | onConfirm -> silMutation.mutate | Statik-OK | — |
| 244 | Duyurular (/announcements) — İncele | Resmi Yazı | `apps/web/src/features/announcements/components/yazdir-onizleme.tsx:44` | inline (setFormat('resmi')) | Statik-OK | — |
| 245 | Duyurular (/announcements) — İncele | Pano Duyurusu | `apps/web/src/features/announcements/components/yazdir-onizleme.tsx:47` | inline (setFormat('pano')) | Statik-OK | — |
| 246 | Duyurular (/announcements) — İncele | Yazdır (Printer ikonu+metin) | `apps/web/src/features/announcements/components/yazdir-onizleme.tsx:51-53` | inline (window.print()) | Statik-OK | — |
| 247 | Mesaj Merkezi (/messages) | Tekrar dene (hata) | `apps/web/src/routes/messages/index.tsx:127-135` | inline (recentQuery.refetch + threadsQuery.refetch) | Statik-OK | — |
| 248 | Eğitim Takvimi (/calendar) | Tekrar dene (hata) | `apps/web/src/routes/calendar/index.tsx:154` | inline (refetch) | Statik-OK | — |
| 249 | Eğitim Takvimi (/calendar) | Yeni Etkinlik (üst başlık aksiyonu, canManage) | `apps/web/src/routes/calendar/index.tsx:161-165` | etkinlikEkle (inline fonksiyon, satır 120-123) | Sorunlu *(events.length===0 iken boş-liste 'Etkinlik Ekle' butonuyla aynı anda görünür ve aynı işi yapar)* | CIFT |
| 250 | Eğitim Takvimi (/calendar) | Hatırlatıcı (N) (yalnız 14-gün-içi etkinlik varsa) | `apps/web/src/routes/calendar/index.tsx:187-189` | inline (setHatirlaticiOpen(true)) | Statik-OK | — |
| 251 | Eğitim Takvimi (/calendar) — tür filtresi | (Radix Tabs) Tümü / <etkinlik türleri> | `apps/web/src/routes/calendar/index.tsx:196-204` | Tabs onValueChange -> setSekme | Statik-OK | — |
| 252 | Eğitim Takvimi (/calendar) | Etkinlik Ekle (boş liste, canManage && events.length===0) | `apps/web/src/routes/calendar/index.tsx:210-217` | etkinlikEkle (inline fonksiyon, satır 120-123) | Sorunlu *(Üst başlıktaki 'Yeni Etkinlik' butonuyla aynı anda görünür ve aynı işi yapar)* | CIFT |
| 253 | Eğitim Takvimi (/calendar) | Sil (ConfirmDialog onay — etkinlik silme) | `apps/web/src/routes/calendar/index.tsx:252-265` | onConfirm -> deleteMutation.mutate | Statik-OK | — |
| 254 | Eğitim Takvimi (/calendar) — etkinlik kartı | Düzenle (Edit2+metin, yalnız source==='school' && canManage) | `apps/web/src/features/calendar/components/etkinlik-karti.tsx:75-77` | onEdit prop -> routes/calendar/index.tsx (setEditing+setModalOpen) | Statik-OK | — |
| 255 | Eğitim Takvimi (/calendar) — etkinlik kartı | Sil (Trash2+metin, canManage) | `apps/web/src/features/calendar/components/etkinlik-karti.tsx:79-81` | onDelete prop -> setDeleteTarget | Statik-OK | — |
| 256 | Eğitim Takvimi (/calendar) — etkinlik diyaloğu | Kaydet (type=submit) | `apps/web/src/features/calendar/components/etkinlik-modal.tsx:162-164` | form onSubmit -> mutation.mutate (olustur/guncelle) | Statik-OK | — |
| 257 | Eğitim Takvimi (/calendar) — hatırlatıcı diyaloğu | Anladım | `apps/web/src/features/calendar/components/hatirlatici-modal.tsx:68` | inline (onOpenChange(false)) | Statik-OK | — |
| 258 | Eğitim Takvimi (/calendar) — MEB paneli | Tümünü Aktar (RefreshCw+metin, canManage) | `apps/web/src/features/calendar/components/meb-paneli.tsx:76-83` | tumunuAktar (async, try/catch/finally + toast.error) | Statik-OK | — |
| 259 | Eğitim Takvimi (/calendar) — MEB paneli | Aktar (satır başına, yalnız !aktarilmis && canManage) | `apps/web/src/features/calendar/components/meb-paneli.tsx:104` | inline -> tekliMutation.mutate | Statik-OK | — |

### 1.7 Aidat & Gelir-Gider & Hatırlatma (muhasebe / yönetici) — 27 buton

| # | Ekran | Buton etiketi | Dosya:satır | Handler | Durum | Sorun tipi |
|---|---|---|---|---|---|---|
| 260 | Aidat Yönetimi (/fees) | Planlar | `apps/web/src/routes/fees/index.tsx:213-215` | asChild Link -> /fees/plans | Statik-OK | — |
| 261 | Aidat Yönetimi (/fees) | Fatura Üret | `apps/web/src/routes/fees/index.tsx:216` | inline -> setGenerateOpen(true) | Statik-OK | — |
| 262 | Aidat Yönetimi (/fees) | (hata durumu) Tekrar Dene — özellik sorgusu | `apps/web/src/routes/fees/index.tsx:167` | inline -> featuresQuery.refetch() | Statik-OK | — |
| 263 | Aidat Yönetimi (/fees) | (hata durumu) Tekrar Dene — fatura sorgusu | `apps/web/src/routes/fees/index.tsx:199` | inline -> query.refetch() | Statik-OK | — |
| 264 | Aidat Yönetimi (/fees) | Tahsilat Gir (satır) | `apps/web/src/routes/fees/index.tsx:389-396` | onTahsilatGir -> setPaymentTarget(invoice) | Statik-OK *(status paid/cancelled iken disabled — doğru)* | — |
| 265 | Aidat Yönetimi (/fees) | İptal (satır, yalnız pending) | `apps/web/src/routes/fees/index.tsx:397-401` | onIptal -> setCancelTargetId(invoice.id) -> ConfirmDialog.onConfirm -> cancelMutation.mutate | Statik-OK | — |
| 266 | Aidat Yönetimi (/fees) | (ikon: FileText) Resmî Yazı (satır) | `apps/web/src/routes/fees/index.tsx:402-410` | onResmiYazi -> setResmiYaziChildId(invoice.childId) | Statik-OK *(aria-label (OFFICIAL_LETTER_MOUNT.satirAria) + title var, ERISILEMEZ değil. ResmiYaziModal…)* | — |
| 267 | Aidat Yönetimi (/fees) | Daha Fazla Yükle | `apps/web/src/routes/fees/index.tsx:300-302` | inline -> query.fetchNextPage() | Statik-OK | — |
| 268 | Aidat Planları (/fees/plans) | Yeni Plan | `apps/web/src/routes/fees/plans.tsx:137` | inline -> setDialogTarget('new') | Statik-OK | — |
| 269 | Aidat Planları (/fees/plans) | (hata durumu) Tekrar Dene — özellik sorgusu | `apps/web/src/routes/fees/plans.tsx:82` | inline -> featuresQuery.refetch() | Statik-OK | — |
| 270 | Aidat Planları (/fees/plans) | (hata durumu) Tekrar Dene — plan sorgusu | `apps/web/src/routes/fees/plans.tsx:114` | inline -> plansQuery.refetch() | Statik-OK | — |
| 271 | Aidat Planları (/fees/plans) | Plan Ekle (boş durum) | `apps/web/src/routes/fees/plans.tsx:143` | inline -> setDialogTarget('new') | Statik-OK *(Yeni Plan ile aynı işi yapar ama karşılıklı dışlayan (plans.length===0) koşulda gösteriliyor — ÇİFT değil)* | — |
| 272 | Aidat Planları (/fees/plans) | Düzenle (satır) | `apps/web/src/routes/fees/plans.tsx:171-173` | inline -> setDialogTarget(plan) | Statik-OK | — |
| 273 | (ortak bileşen) FeePlanDialog | Kaydet | `apps/web/src/features/fees/components/fee-plan-dialog.tsx:159-161` | form onSubmit -> mutation.mutate(values) (saveFeePlan) | Statik-OK *(onError toast var, loading=mutation.isPending)* | — |
| 274 | (ortak bileşen) GenerateInvoicesDialog | Fatura Üret (dialog gönder) | `apps/web/src/features/fees/components/generate-invoices-dialog.tsx:227-229` | form onSubmit -> mutation.mutate(values) (generateInvoices) | Statik-OK *(onError toast var, loading=mutation.isPending)* | — |
| 275 | (ortak bileşen) PaymentSheet | Kaydet (tahsilat) | `apps/web/src/features/fees/components/payment-sheet.tsx:177-179` | form onSubmit -> mutation.mutate(values) (recordPayment) | Statik-OK *(onError toast var, loading=mutation.isPending)* | — |
| 276 | Gelir-Gider Analizi (/finance/analytics) | (hata durumu) Tekrar Dene | `apps/web/src/routes/finance/analytics.tsx:84-92` | inline -> summaryQuery.refetch() + expensesQuery.refetch() | Statik-OK | — |
| 277 | Gelir-Gider Analizi (/finance/analytics) | Gider Kaydını Ekle | `apps/web/src/features/finance/components/gider-formu.tsx:149-151` | form onSubmit -> saveMutation.mutate(values) (saveExpense) | Statik-OK *(onError toast var, loading=saveMutation.isPending)* | — |
| 278 | Gelir-Gider Analizi (/finance/analytics) | (ikon: Trash2) Gider kaydını sil (satır) | `apps/web/src/features/finance/components/gider-listesi.tsx:100-108` | inline -> setDeleteTarget(expense) -> ConfirmDialog.onConfirm -> deleteMutation.mutate | Statik-OK *(aria-label (liste.silAria) var, ERISILEMEZ değil)* | — |
| 279 | Manuel Hatırlatma (/reminders/manual) | (hata durumu) Tekrar Dene | `apps/web/src/routes/reminders/manual.tsx:96-104` | inline -> overdueQuery.refetch() + logsQuery.refetch() | Statik-OK | — |
| 280 | Manuel Hatırlatma (/reminders/manual) | Gecikmiş çocuk kartı (satır butonu) | `apps/web/src/features/reminders/components/hatirlatma-listesi.tsx:51-77` | onSelect -> setSelectedChildId(row.childId) | Statik-OK | — |
| 281 | Manuel Hatırlatma (/reminders/manual) | Ton: Nazik/Kurumsal/Acil | `apps/web/src/features/reminders/components/hatirlatma-taslak.tsx:129-138` | inline -> setTone(t) | Statik-OK | — |
| 282 | Manuel Hatırlatma (/reminders/manual) | AI ile Taslak Üret | `apps/web/src/features/reminders/components/hatirlatma-taslak.tsx:144-152` | inline -> generateMutation.mutate() (generateFinanceReminder) | Statik-OK *(onError setGenerateError + role=alert gösterimi var; disabled+spin ikonu+metin değişimi ile geri bildirim var)* | — |
| 283 | Manuel Hatırlatma (/reminders/manual) | Yazdır / PDF | `apps/web/src/features/reminders/components/hatirlatma-taslak.tsx:176-178` | inline -> handleYazdir() (window.print + logla('yazdirildi')) | Statik-OK | — |
| 284 | Manuel Hatırlatma (/reminders/manual) | Kopyala | `apps/web/src/features/reminders/components/hatirlatma-taslak.tsx:179-181` | inline -> void handleKopyala() (navigator.clipboard.writeText + toast + logla) | Sorunlu *(handleKopyala async fonksiyonun içinde await navigator.clipboard.writeText(draftText) satırı try/catch'siz; çağrı yeri 'void…)* | YAKALANMAYAN |
| 285 | Manuel Hatırlatma (/reminders/manual) | SMS (ikon: Smartphone + 'Yakında' rozeti) | `apps/web/src/features/reminders/components/hatirlatma-taslak.tsx:187-190` | YOK (disabled) | Statik-OK *(Kasıtlı yer tutucu — brief §19 'sahte-gönderim yasağı'; disabled olduğu için OLU sayılmadı)* | — |
| 286 | Manuel Hatırlatma (/reminders/manual) | WhatsApp (ikon: MessageCircle + 'Yakında' rozeti) | `apps/web/src/features/reminders/components/hatirlatma-taslak.tsx:191-194` | YOK (disabled) | Statik-OK *(Kasıtlı yer tutucu — SMS ile aynı gerekçe)* | — |

### 1.8 Kura & AI Asistan & Evrak Takibi (yönetici) — 49 buton

| # | Ekran | Buton etiketi | Dosya:satır | Handler | Durum | Sorun tipi |
|---|---|---|---|---|---|---|
| 287 | Kura Başvuruları (/lottery/applications) | Tekrar dene (özellik sorgusu hatası) | `apps/web/src/routes/lottery/applications.tsx:209` | featuresQuery.refetch | Statik-OK | — |
| 288 | Kura Başvuruları (/lottery/applications) | Tekrar dene (liste hatası) | `apps/web/src/routes/lottery/applications.tsx:241` | query.refetch | Statik-OK | — |
| 289 | Kura Başvuruları (/lottery/applications) | Yeni Başvuru | `apps/web/src/routes/lottery/applications.tsx:287` | setDialogTarget('new') | Statik-OK | — |
| 290 | Kura Başvuruları (/lottery/applications) | Filtreleri Temizle | `apps/web/src/routes/lottery/applications.tsx:369-371` | filtreleriTemizle (inline) | Statik-OK | — |
| 291 | Kura Başvuruları (/lottery/applications) | Başvuru Ekle (boş liste) | `apps/web/src/routes/lottery/applications.tsx:380` | setDialogTarget('new') | Statik-OK | — |
| 292 | Kura Başvuruları (/lottery/applications) | Daha Fazla Yükle | `apps/web/src/routes/lottery/applications.tsx:413-415` | query.fetchNextPage | Statik-OK | — |
| 293 | Kura Başvuruları (/lottery/applications) | Düzenle (satır) | `apps/web/src/routes/lottery/applications.tsx:499-501` | onEdit -> setDialogTarget(application) | Statik-OK | — |
| 294 | Kura Başvuruları (/lottery/applications) | Geri Çek (satır) | `apps/web/src/routes/lottery/applications.tsx:502-504` | onWithdraw -> setWithdrawTargetId(application.id); ConfirmDialog.onConfirm -> withdrawMutation.mutate | Statik-OK | — |
| 295 | Kura Çekimi (/lottery/draw) | Tekrar dene (özellik sorgusu hatası) | `apps/web/src/routes/lottery/draw.tsx:159` | featuresQuery.refetch | Statik-OK | — |
| 296 | Kura Çekimi (/lottery/draw) | Tekrar dene (kura listesi hatası) | `apps/web/src/routes/lottery/draw.tsx:191` | lotteriesQuery.refetch | Statik-OK | — |
| 297 | Kura Çekimi (/lottery/draw) | Kura Oluştur (üst aksiyon) | `apps/web/src/routes/lottery/draw.tsx:207` | setCreateOpen(true) | Statik-OK | — |
| 298 | Kura Çekimi (/lottery/draw) | Kura Oluştur (boş liste) | `apps/web/src/routes/lottery/draw.tsx:246` | setCreateOpen(true) | Statik-OK | — |
| 299 | Kura Çekimi (/lottery/draw) | Kilitle ve Çek (satır) | `apps/web/src/routes/lottery/draw.tsx:276-278` | setLockTargetId(lottery.id); DrawConfirmDialog.onConfirm -> lockMutation.mutate | Statik-OK | — |
| 300 | Kura Çekimi (/lottery/draw) | Sonuçlara Git (satır, taslak olmayan) | `apps/web/src/routes/lottery/draw.tsx:280-284` | asChild Link -> /lottery/results?period=&kuraId= | Statik-OK *(Şüpheli bulgu: çekim sonrası aynı ekranda özet karttaki eşiyle aynı hedefe gider, bkz. supheli listesi)* | — |
| 301 | Kura Çekimi (/lottery/draw) | Bilgileri Kopyala (Çekim Sonucu kartı) | `apps/web/src/routes/lottery/draw.tsx:377-379` | kopyala (inline async, navigator.clipboard.writeText) | Sorunlu *(kopyala fonksiyonunda clipboard.writeText etrafında try/catch yok; reddedilirse toast hiç gösterilmez)* | YAKALANMAYAN |
| 302 | Kura Çekimi (/lottery/draw) | Doğrulama sayfasını görüntüle | `apps/web/src/routes/lottery/draw.tsx:384-388` | asChild Link -> /dogrula/${result.verifyCode} | Statik-OK | — |
| 303 | Kura Çekimi (/lottery/draw) | Sonuçlara Git (Çekim Sonucu kartı) | `apps/web/src/routes/lottery/draw.tsx:389-393` | asChild Link -> /lottery/results?period=&kuraId= | Statik-OK *(Şüpheli bulgu: satırdaki eşiyle aynı hedefe gider, bkz. supheli listesi)* | — |
| 304 | Kura Sonuçları (/lottery/results) | Tekrar dene (özellik sorgusu hatası) | `apps/web/src/routes/lottery/results.tsx:180` | featuresQuery.refetch | Statik-OK | — |
| 305 | Kura Sonuçları (/lottery/results) | Tekrar dene (kura listesi hatası) | `apps/web/src/routes/lottery/results.tsx:212` | lotteriesQuery.refetch | Statik-OK | — |
| 306 | Kura Sonuçları (/lottery/results) | Kura Oluştur (boş liste) | `apps/web/src/routes/lottery/results.tsx:252-254` | asChild Link -> /lottery/draw?period= | Statik-OK | — |
| 307 | Kura Sonuçları (/lottery/results) | Kura Çekimi (henüz çekilmedi) | `apps/web/src/routes/lottery/results.tsx:297-299` | asChild Link -> /lottery/draw?period= | Statik-OK | — |
| 308 | Kura Sonuçları (/lottery/results) | Tekrar dene (sonuç sorgusu hatası) | `apps/web/src/routes/lottery/results.tsx:332` | resultsQuery.refetch | Statik-OK | — |
| 309 | Kura Sonuçları (/lottery/results) | Onayla | `apps/web/src/routes/lottery/results.tsx:347-349` | approveMutation.mutate -> generateLotteryReport + approveLottery | Statik-OK | — |
| 310 | Kura Sonuçları (/lottery/results) | Tutanağı İndir | `apps/web/src/routes/lottery/results.tsx:351-357` | downloadMutation.mutate -> getLotteryMinutesUrl | Statik-OK | — |
| 311 | Kura Sonuçları (/lottery/results) | Kayda Dönüştür (satır) | `apps/web/src/routes/lottery/results.tsx:439-441` | onEnroll -> setEnrollTarget(row) | Statik-OK | — |
| 312 | (ortak bileşen) Başvuru Ekle/Düzenle Dialogu | form onSubmit | `apps/web/src/features/lottery/components/application-form-dialog.tsx:132` | form.handleSubmit -> mutation.mutate -> saveApplication | Statik-OK | — |
| 313 | (ortak bileşen) Başvuru Ekle/Düzenle Dialogu | Kaydet | `apps/web/src/features/lottery/components/application-form-dialog.tsx:230-232` | form onSubmit -> saveApplication | Statik-OK | — |
| 314 | (ortak bileşen) Sınıfa Kaydet Dialogu | Kaydet | `apps/web/src/features/lottery/components/enroll-dialog.tsx:96-98` | mutation.mutate -> enrollApplication | Statik-OK | — |
| 315 | (ortak bileşen) Kura Oluştur Dialogu | form onSubmit | `apps/web/src/features/lottery/components/lottery-form-dialog.tsx:88` | form.handleSubmit -> mutation.mutate -> saveLottery | Statik-OK | — |
| 316 | (ortak bileşen) Kura Oluştur Dialogu | Oluştur | `apps/web/src/features/lottery/components/lottery-form-dialog.tsx:139-141` | form onSubmit -> saveLottery | Statik-OK | — |
| 317 | AI Asistan (/assistant) | Tekrar dene (özellik sorgusu hatası) | `apps/web/src/routes/assistant.tsx:115` | featuresQuery.refetch | Statik-OK | — |
| 318 | AI Asistan (/assistant) | Kısayol çipleri (3 adet: Duyuru taslağı / Veli mesajı önerisi / Gözlem notu düzeltme) | `apps/web/src/routes/assistant.tsx:148-156` | handleChip(cip.kalip) | Statik-OK | — |
| 319 | AI Asistan (/assistant) | Gönder | `apps/web/src/routes/assistant.tsx:206-213` | handleSend -> sendMutation.mutate -> sendAssistantMessage | Statik-OK | — |
| 320 | Evrak Takibi (/documents) | Tekrar dene (liste hatası) | `apps/web/src/routes/documents/index.tsx:79` | query.refetch | Statik-OK | — |
| 321 | Evrak Takibi (/documents) | Satır genişlet/kapat (ikon-buton) | `apps/web/src/features/documents/components/evrak-matrisi.tsx:230-239` | onToggleExpand -> setExpandedChildId toggle | Statik-OK *(Icon-only ama aria-label dinamik olarak set edilmiş (genisletAc/genisletKapat) — ERISILEMEZ değil)* | — |
| 322 | Evrak Takibi (/documents) | Tebliğ Hazırla (satır, eksik belge varsa) | `apps/web/src/features/documents/components/evrak-matrisi.tsx:285-287` | onTebligHazirla -> setNoticeRow(row); setModalOpen(true) | Statik-OK | — |
| 323 | Evrak Takibi (/documents) | Evrak hücre toggle (Check/X, her belge türü × her satır için tekrarlanır) | `apps/web/src/features/documents/components/evrak-matrisi.tsx:363-380` | mutation.mutate(!submitted) -> setChildDocument | Statik-OK *(Icon-only ama aria-label+title set edilmiş — ERISILEMEZ değil; optimistic update ile anında geri bildirim var)* | — |
| 324 | Evrak Takibi (/documents) | Görüntüle (yükleme paneli, dosya varsa) | `apps/web/src/features/documents/components/evrak-matrisi.tsx:440-448` | handleGoruntule (async, try/catch/finally) -> signDocumentView | Statik-OK | — |
| 325 | Evrak Takibi (/documents) | Yükle / Değiştir (FileTrigger, yükleme paneli) | `apps/web/src/features/documents/components/evrak-matrisi.tsx:451-463` | onFileSelect -> uploadMutation.mutate -> uploadChildDocumentFile | Statik-OK | — |
| 326 | Evrak Takibi (/documents) | Raporu Yazdır (özet kartı) | `apps/web/src/features/documents/components/evrak-ozet.tsx:77-79` | window.print (inline) | Statik-OK | — |
| 327 | Evrak Takibi (/documents) | Metin Kopyala (özet kartı) | `apps/web/src/features/documents/components/evrak-ozet.tsx:80-82` | kopyala (inline async, navigator.clipboard.writeText) | Sorunlu *(kopyala fonksiyonunda clipboard.writeText etrafında try/catch yok)* | YAKALANMAYAN |
| 328 | (ortak bileşen) Tebligat Modalı | SMS / Hızlı Mesaj Şablonu | `apps/web/src/features/documents/components/tebligat-modal.tsx:137-140` | YOK (kasıtlı - disabled attribute + 'Yakında' rozeti) | Statik-OK *(Kalıcı devre dışı yer tutucu — OLU sayılmaz, /branches ve /reminders/rules ile aynı 'Yakında' kalıbı)* | — |
| 329 | (ortak bileşen) Tebligat Modalı | Yazdır / PDF | `apps/web/src/features/documents/components/tebligat-modal.tsx:151-153` | yazdir (inline) -> window.print + loglaVeYut | Statik-OK | — |
| 330 | (ortak bileşen) Tebligat Modalı | Taslağı Kopyala | `apps/web/src/features/documents/components/tebligat-modal.tsx:154-156` | kopyala (inline async, navigator.clipboard.writeText) -> loglaVeYut | Sorunlu *(kopyala fonksiyonunda clipboard.writeText etrafında try/catch yok (loglaVeYut'un kendi try/catch'i ayrı ve sorunsuz))* | YAKALANMAYAN |
| 331 | (ortak bileşen) Resmi Yazı Modalı | Belge türü seçici (3 buton: Öğrenci Kayıt/Sağlık Bilgi/Aidat Makbuzu) | `apps/web/src/features/official-letter/components/resmi-yazi-modal.tsx:288-302` | setDocType(t) | Statik-OK | — |
| 332 | (ortak bileşen) Resmi Yazı Modalı | AI ile Üret | `apps/web/src/features/official-letter/components/resmi-yazi-modal.tsx:321-329` | generateMutation.mutate -> generateOfficialLetter | Statik-OK | — |
| 333 | (ortak bileşen) Resmi Yazı Modalı | Tekrar dene (önizleme hatası) | `apps/web/src/features/official-letter/components/resmi-yazi-modal.tsx:371-373` | tekrarDene (inline) | Statik-OK | — |
| 334 | (ortak bileşen) Resmi Yazı Modalı | Yazdır / PDF | `apps/web/src/features/official-letter/components/resmi-yazi-modal.tsx:384-386` | handleYazdir -> window.print + logla | Statik-OK | — |
| 335 | (ortak bileşen) Resmi Yazı Modalı | Kopyala | `apps/web/src/features/official-letter/components/resmi-yazi-modal.tsx:387-389` | handleKopyala (async, navigator.clipboard.writeText) -> logla | Sorunlu *(handleKopyala'da clipboard.writeText etrafında try/catch yok)* | YAKALANMAYAN |

### 1.9 Veli Portalı (veli) — 21 buton

| # | Ekran | Buton etiketi | Dosya:satır | Handler | Durum | Sorun tipi |
|---|---|---|---|---|---|---|
| 336 | Veli Portalı (/portal/parent) | Tekrar Dene (üst düzey hata) | `apps/web/src/routes/portal/parent.tsx:104` | refetch (useVeliCocuklari, features/parent-portal/api.ts:203) | Statik-OK | — |
| 337 | (ortak bileşen) Çocuk Seçici | Çocuk seçici (Select tetikleyici, aria-label ile) | `apps/web/src/features/parent-portal/components/cocuk-secici.tsx:31` | Radix trigger (Select) -> onValueChange -> onSecimDegisti(id) -> setSeciliCocukId | Statik-OK | — |
| 338 | Veli Portalı — Etkinlikler kartı | Tekrar dene | `apps/web/src/features/parent-portal/components/etkinlikler-karti.tsx:49` | refetch (useEtkinlikler, features/calendar/api.ts:88) | Statik-OK | — |
| 339 | Veli Portalı — Galeri kartı | Tekrar dene | `apps/web/src/features/parent-portal/components/galeri-karti.tsx:118` | inline -> refetch() (useMedyaListesi, features/media/api.ts:138) | Statik-OK | — |
| 340 | Veli Portalı — Galeri kartı | Görsel/video kare (item.title, aria-label ile) | `apps/web/src/features/parent-portal/components/galeri-karti.tsx:128` | inline -> setLightboxOge(item) | Statik-OK | — |
| 341 | Veli Portalı — Gelişim kartı | Tekrar dene | `apps/web/src/features/parent-portal/components/gelisim-karti.tsx:119` | () => query.refetch() (fetchDevelopmentReports, features/development/api.ts:74) | Statik-OK | — |
| 342 | Veli Portalı — Gelişim kartı | Görüntüle / Kapat | `apps/web/src/features/parent-portal/components/gelisim-karti.tsx:140` | inline -> setAcikId(acik ? null : rapor.id) | Statik-OK | — |
| 343 | Veli Portalı — Gelişim kartı | Yazdır | `apps/web/src/features/parent-portal/components/gelisim-karti.tsx:150` | inline -> yazdirRapor(rapor, donemEtiketi) (aynı dosya, satır 36-79, try/catch ile sessiz düşüş kasıtlı) | Statik-OK | — |
| 344 | Veli Portalı — İlaç kartı | Tekrar dene | `apps/web/src/features/parent-portal/components/ilac-karti.tsx:79` | () => query.refetch() (fetchMedicationLogs, features/medication/api.ts:63) | Statik-OK | — |
| 345 | Veli Portalı — Acil Kişiler kartı | Tekrar dene | `apps/web/src/features/parent-portal/components/kisiler-karti.tsx:107` | () => query.refetch() (fetchChildContacts, features/contacts/api.ts:76) | Statik-OK | — |
| 346 | Veli Portalı — Acil Kişiler kartı | Öner Gönder (submit) | `apps/web/src/features/parent-portal/components/kisiler-karti.tsx:182` | form onSubmit -> onSubmit -> requestMutation.mutate(values) (requestChildContact… | Statik-OK | — |
| 347 | Veli Portalı — KVKK kartı | Veri Paketini İndir | `apps/web/src/features/parent-portal/components/kvkk-karti.tsx:202` | inline -> handleIndir() (aynı dosya satır 129-139, try/catch/finally + toast.error) | Statik-OK | — |
| 348 | Veli Portalı — KVKK kartı | Talep Gönder (submit) | `apps/web/src/features/parent-portal/components/kvkk-karti.tsx:243` | form onSubmit -> talepMutation.mutate() (createKvkkRequest, aynı feature api.ts:611; onSuccess/onError toast… | Statik-OK | — |
| 349 | Veli Portalı — Mazeret Bildir kartı | Tekrar dene | `apps/web/src/features/parent-portal/components/mazeret-karti.tsx:157` | () => query.refetch() (fetchMyAbsenceNotices, features/absence/api.ts:79) | Statik-OK | — |
| 350 | Veli Portalı — Mazeret Bildir kartı | Belge Ekle/Değiştir (FileTrigger) | `apps/web/src/features/parent-portal/components/mazeret-karti.tsx:230` | inline -> uploadMutation.mutate(file) (uploadAbsenceDocumentFile, features/absence/api.ts:241… | Statik-OK | — |
| 351 | Veli Portalı — Mazeret Bildir kartı | Kaldır | `apps/web/src/features/parent-portal/components/mazeret-karti.tsx:245` | inline -> setBelgeYolu(null) | Statik-OK *(Yalnız yerel form referansını temizler; storage'a yüklenmiş dosyayı silmez — kasıtlı görünüyor (form belgesiz gönderilebilsin diye, satır…)* | — |
| 352 | Veli Portalı — Mazeret Bildir kartı | Talep Gönder (submit) | `apps/web/src/features/parent-portal/components/mazeret-karti.tsx:252` | form onSubmit -> onSubmit -> createMutation.mutate(values) (createAbsenceNotice, features/absence/api.ts:136… | Statik-OK | — |
| 353 | Veli Portalı — Mesajlar kartı | Tekrar dene | `apps/web/src/features/parent-portal/components/mesajlar-karti.tsx:150` | () => threadsQuery.refetch() (fetchThreads, features/messages/api.ts:74) | Statik-OK | — |
| 354 | (ortak bileşen) Sohbet Akışı — Mesajlar kartı içinde | Tekrar dene (mesaj akışı hatası) | `apps/web/src/features/teacher-portal/components/sohbet-akisi.tsx:235` | () => messagesQuery.refetch() (fetchMessages, features/messages/api.ts:122) | Statik-OK *(Bu dosya görev dosya listesinde YOK; Mesajlar kartının gönderim işlevini doğrulamak için ek olarak (yalnız okuma) açıldı.)* | — |
| 355 | (ortak bileşen) Sohbet Akışı — Mesajlar kartı içinde | Gönder (submit) | `apps/web/src/features/teacher-portal/components/sohbet-akisi.tsx:330` | form onSubmit -> handleSubmit -> gonder() -> sendMutation.mutate(govde) (sendMessage… | Statik-OK *(Bu dosya görev dosya listesinde YOK; Mesajlar kartının gönderim işlevini doğrulamak için ek olarak (yalnız okuma) açıldı.)* | — |
| 356 | Veli Portalı — Servis Bilgisi kartı | Tekrar dene | `apps/web/src/features/parent-portal/components/servis-karti.tsx:59` | () => query.refetch() (fetchChildRouteInfo, features/transport/api.ts:239) | Statik-OK | — |

### 1.10 Öğretmen Portalı & Sağlık (öğretmen / yönetici) — 32 buton

| # | Ekran | Buton etiketi | Dosya:satır | Handler | Durum | Sorun tipi |
|---|---|---|---|---|---|---|
| 357 | Öğretmen Portalı (/portal/teacher) | GÜNLÜK YOKLAMA (sekme) | `apps/web/src/features/teacher-portal/components/sekme-cubugu.tsx:54-69 (SEKMELER[0], satır 31)` | inline (onSecim('yoklama')) | Statik-OK | — |
| 358 | Öğretmen Portalı (/portal/teacher) | Mesajlar (sekme) | `apps/web/src/features/teacher-portal/components/sekme-cubugu.tsx:54-69 (SEKMELER[1], satır 32)` | inline (onSecim('mesajlar')) | Statik-OK | — |
| 359 | Öğretmen Portalı (/portal/teacher) | Foto & Video Galerisi (sekme) | `apps/web/src/features/teacher-portal/components/sekme-cubugu.tsx:54-69 (SEKMELER[2], satır 33)` | inline (onSecim('galeri')) | Statik-OK | — |
| 360 | Öğretmen Portalı (/portal/teacher) | Giriş Kontrol (QR) (sekme) | `apps/web/src/features/teacher-portal/components/sekme-cubugu.tsx:54-69 (SEKMELER[3], satır 34)` | inline (onSecim('giris')) | Statik-OK *(İçerik hâlâ YakindaSekme yer tutucusu — kasıtlı, ayrı bulgu değil)* | — |
| 361 | Öğretmen Portalı (/portal/teacher) | İlaç Takibi (sekme) | `apps/web/src/features/teacher-portal/components/sekme-cubugu.tsx:54-69 (SEKMELER[4], satır 35)` | inline (onSecim('ilac')) | Statik-OK | — |
| 362 | Öğretmen Portalı (/portal/teacher) | Gelişim Raporu (AI) (sekme) | `apps/web/src/features/teacher-portal/components/sekme-cubugu.tsx:54-69 (SEKMELER[5], satır 36)` | inline (onSecim('gelisim')) | Statik-OK | — |
| 363 | Öğretmen Portalı (/portal/teacher) — Yoklama sekmesi | Yoklama ekranına git | `apps/web/src/features/teacher-portal/components/yoklama-yonlendirme-karti.tsx:24-29` | asChild Link -> /attendance | Statik-OK | — |
| 364 | Öğretmen Portalı (/portal/teacher) — Galeri sekmesi | Tekrar dene (sınıf listesi hatası) | `apps/web/src/features/teacher-portal/components/galeri-sekmesi.tsx:77` | inline (classesQuery.refetch) | Statik-OK | — |
| 365 | Öğretmen Portalı (/portal/teacher) — Galeri sekmesi | Tekrar dene (galeri listesi hatası) | `apps/web/src/features/teacher-portal/components/galeri-sekmesi.tsx:160` | inline (refetch) | Statik-OK | — |
| 366 | Öğretmen Portalı (/portal/teacher) — Galeri sekmesi | Sil (galeri kartı) | `apps/web/src/features/teacher-portal/components/galeri-sekmesi.tsx:263-266` | inline -> setSilHedefId -> ConfirmDialog.onConfirm -> deleteMutation.mutate | Statik-OK *(deleteMutation.onError -> toast.error(mapMediaError); ConfirmDialog loading=deleteMutation.isPending)* | — |
| 367 | Öğretmen Portalı (/portal/teacher) — Gelişim Raporu (AI) sekmesi | Tekrar dene (hata) | `apps/web/src/features/teacher-portal/components/gelisim-sekmesi.tsx:126-133` | inline (rosterQuery+reportsQuery refetch) | Statik-OK | — |
| 368 | Öğretmen Portalı (/portal/teacher) — Gelişim Raporu (AI) sekmesi | Kapat (görüntüleme modu) | `apps/web/src/features/teacher-portal/components/gelisim-sekmesi.tsx:376-378` | inline setViewingReport(null) | Statik-OK | — |
| 369 | Öğretmen Portalı (/portal/teacher) — Gelişim Raporu (AI) sekmesi | AI ile Oluştur / Oluşturuluyor... | `apps/web/src/features/teacher-portal/components/gelisim-sekmesi.tsx:442-450` | handleGenerate -> generateMutation.mutate | Statik-OK *(onError -> setGenerateError, role=alert ile gösterilir)* | — |
| 370 | Öğretmen Portalı (/portal/teacher) — Gelişim Raporu (AI) sekmesi | Taslağı Kaydet | `apps/web/src/features/teacher-portal/components/gelisim-sekmesi.tsx:474-482` | handleSaveDraft -> saveMutation.mutate | Statik-OK *(onError -> toast.error(mapDevelopmentError))* | — |
| 371 | Öğretmen Portalı (/portal/teacher) — Gelişim Raporu (AI) sekmesi | Yayınla | `apps/web/src/features/teacher-portal/components/gelisim-sekmesi.tsx:483-489` | handlePublishClick -> setPublishDialogOpen(true) -> ConfirmDialog.onConfirm -> publishMutation.mutate | Statik-OK *(publishMutation.onError -> toast.error + dialog kapanır)* | — |
| 372 | Öğretmen Portalı (/portal/teacher) — Gelişim Raporu (AI) sekmesi | Düzenle (rapor satırı, yalnız taslak+yazabilir) | `apps/web/src/features/teacher-portal/components/gelisim-sekmesi.tsx:669` | onEdit -> handleEditReport | Statik-OK | — |
| 373 | Öğretmen Portalı (/portal/teacher) — Gelişim Raporu (AI) sekmesi | Görüntüle (rapor satırı, yayınlanan) | `apps/web/src/features/teacher-portal/components/gelisim-sekmesi.tsx:675` | onView -> setViewingReport(report) | Statik-OK | — |
| 374 | Öğretmen Portalı (/portal/teacher) — İlaç Takibi sekmesi | Tekrar dene (hata) | `apps/web/src/features/teacher-portal/components/ilac-sekmesi.tsx:120-127` | inline (rosterQuery+logsQuery refetch) | Statik-OK | — |
| 375 | Öğretmen Portalı (/portal/teacher) — İlaç Takibi sekmesi | (öğrenci adı) accordion aç/kapa | `apps/web/src/features/teacher-portal/components/ilac-sekmesi.tsx:293-313` | onToggle -> setExpandedId toggle | Statik-OK | — |
| 376 | Öğretmen Portalı (/portal/teacher) — İlaç Takibi sekmesi | Ver (ilaç kaydet) | `apps/web/src/features/teacher-portal/components/ilac-sekmesi.tsx:369-377` | handleSubmit -> onSubmit -> mutation.mutate | Statik-OK *(mutation.onError -> toast.error(mapMedicationError))* | — |
| 377 | Öğretmen Portalı (/portal/teacher) — Galeri sekmesi (yükleme kartı) | (dosya seç — FileTrigger) | `apps/web/src/features/teacher-portal/components/medya-yukleme-karti.tsx:154-161` | onFileSelect -> setDosya | Statik-OK | — |
| 378 | Öğretmen Portalı (/portal/teacher) — Galeri sekmesi (yükleme kartı) | Paylaş | `apps/web/src/features/teacher-portal/components/medya-yukleme-karti.tsx:233-235` | inline -> uploadMutation.mutate | Statik-OK *(onError -> toast.error(mapMediaError); onSuccess başarı bandı 4sn)* | — |
| 379 | Öğretmen Portalı (/portal/teacher) — Mesajlar sekmesi | Tekrar dene (hata) | `apps/web/src/features/teacher-portal/components/mesajlar-sekmesi.tsx:139-141` | inline (threadsQuery.refetch) | Statik-OK | — |
| 380 | Öğretmen Portalı (/portal/teacher) — Mesajlar sekmesi | (öğrenci adı) konuşma satırı | `apps/web/src/features/teacher-portal/components/konusma-listesi.tsx:76-102` | onClick -> onSecim(thread.id) -> handleSecim (mesajlar-sekmesi.tsx:87-93) | Statik-OK | — |
| 381 | Öğretmen Portalı (/portal/teacher) — Mesajlar sekmesi | Gönder / Gönderiliyor... | `apps/web/src/features/teacher-portal/components/sohbet-akisi.tsx:330-338` | form onSubmit -> handleSubmit -> gonder() -> sendMutation.mutate | Statik-OK *(onError -> toast.error(mapMessageError))* | — |
| 382 | Sağlık & Özel Durum (/health) | Tekrar dene (hata) | `apps/web/src/routes/health/index.tsx:79` | inline (query.refetch) | Statik-OK | — |
| 383 | Sağlık & Özel Durum (/health) — düzenle modalı | İptal | `apps/web/src/features/health/components/saglik-duzenle-modal.tsx:240-242` | inline onOpenChange(false) | Statik-OK | — |
| 384 | Sağlık & Özel Durum (/health) — düzenle modalı | Kaydet | `apps/web/src/features/health/components/saglik-duzenle-modal.tsx:243-245` | form onSubmit -> onSubmit -> mutation.mutate | Statik-OK *(onError -> toast.error(mapHealthError); rizaVar=false iken tüm alanlar+buton disabled)* | — |
| 385 | Sağlık & Özel Durum (/health) | Yemekhane & Revir Yazdır | `apps/web/src/features/health/components/saglik-istatistik.tsx:74-76` | inline window.print() | Statik-OK | — |
| 386 | Sağlık & Özel Durum (/health) | (ikon: Edit3) satır düzenle | `apps/web/src/features/health/components/saglik-tablosu.tsx:341-350` | onEdit -> saglik-paneli.tsx setEditingRow+setModalOpen | Statik-OK | — |
| 387 | Sağlık & Özel Durum (/health) | (ikon: Printer) satır yazdır | `apps/web/src/features/health/components/saglik-tablosu.tsx:352-361` | onPrint -> setPrintChildId(row.childId) | Sorunlu *(printChildId hiçbir yerde null'a sıfırlanmıyor; useEffect(()=>{if(printChildId) window.print();},[printChildId]) yalnız DEĞER DEĞİŞTİĞİNDE…)* | GERI_BILDIRIMSIZ |
| 388 | Sağlık & Özel Durum (/health) | (ikon: FileText) satır Resmî Yazı | `apps/web/src/features/health/components/saglik-tablosu.tsx:362-371` | onResmiYazi -> setResmiYaziChildId(row.childId) -> lazy ResmiYaziModal… | Statik-OK *(onOpenChange kapanışta resmiYaziChildId'yi null'a sıfırlıyor — printChildId'nin AKSİNE aynı satırda tekrar tıklama sorunsuz çalışır…)* | — |

### 1.11 Ortak UI bileşenleri & /dev/showcase (yalnız geliştirme) — 44 buton

| # | Ekran | Buton etiketi | Dosya:satır | Handler | Durum | Sorun tipi |
|---|---|---|---|---|---|---|
| 389 | (ortak bileşen) Button | (bileşen: tüm varyant/boyutlar) | `apps/web/src/components/ui/button.tsx:41` | YOK (tüketici onClick/type sağlar) | Statik-OK *(loading=true iken disabled otomatik olur (aria-busy + sr-only 'Yükleniyor').)* | — |
| 390 | (ortak bileşen) Dialog | (ikon: X) Kapat | `apps/web/src/components/ui/dialog.tsx:39` | Radix DialogPrimitive.Close (yerleşik) | Statik-OK *(aria-label='Kapat' var — ERİŞİLEBİLİR.)* | — |
| 391 | (ortak bileşen) ConfirmDialog | İptal | `apps/web/src/components/ui/confirm-dialog.tsx:53` | DialogClose asChild (Radix) | Statik-OK | — |
| 392 | (ortak bileşen) ConfirmDialog | {confirmLabel} (ör. 'Evet, sil') | `apps/web/src/components/ui/confirm-dialog.tsx:55` | onClick={onConfirm} (tüketiciden gelir) | Statik-OK *(loading prop Button'a geçiyor — geri bildirim sağlanmış.)* | — |
| 393 | (ortak bileşen) DropdownMenu | DropdownMenuItem (genel) | `apps/web/src/components/ui/dropdown-menu.tsx:33` | onSelect/onClick tüketiciden gelir | Statik-OK | — |
| 394 | (ortak bileşen) DataTable | (ikon: sıralama oku) sütun başlığı | `apps/web/src/components/ui/data-table.tsx:140` | header.column.getToggleSortingHandler() | Statik-OK | — |
| 395 | (ortak bileşen) Pagination | (ikon: ChevronLeft) Önceki sayfa | `apps/web/src/components/ui/pagination.tsx:60` | onClick={() => onPageChange(page - 1)} | Statik-OK *(disabled={page<=1}, aria-label var.)* | — |
| 396 | (ortak bileşen) Pagination | sayfa numarası butonları | `apps/web/src/components/ui/pagination.tsx:74` | onClick={() => onPageChange(item)} | Statik-OK | — |
| 397 | (ortak bileşen) Pagination | (ikon: ChevronRight) Sonraki sayfa | `apps/web/src/components/ui/pagination.tsx:91` | onClick={() => onPageChange(page + 1)} | Statik-OK | — |
| 398 | (ortak bileşen) Tabs | TabsTrigger (genel) | `apps/web/src/components/ui/tabs.tsx:23` | Radix trigger (context'ten) | Statik-OK | — |
| 399 | (ortak bileşen) Select | SelectTrigger | `apps/web/src/components/ui/select.tsx:34` | Radix trigger (context'ten) | Statik-OK | — |
| 400 | (ortak bileşen) Select | SelectItem (genel) | `apps/web/src/components/ui/select.tsx:73` | Radix Item (onValueChange tüketiciden) | Statik-OK | — |
| 401 | (ortak bileşen) DatePicker | (ikon: CalendarDays) tarih tetikleyici | `apps/web/src/components/ui/date-picker.tsx:99` | Radix Popover trigger | Statik-OK *(erişilebilir isim görünen metinden (değer/placeholder) geliyor.)* | — |
| 402 | (ortak bileşen) DatePicker | takvim ay ileri/geri + gün butonları | `apps/web/src/components/ui/date-picker.tsx:122` | react-day-picker dahili (tr locale labels) | Statik-OK *(kütüphane varsayılan İngilizce labelDayButton yerine tr locale.labels kullanılıyor (kod içi yorumla belgeli).)* | — |
| 403 | (ortak bileşen) FileTrigger | (çocuk metne göre değişir, ör. 'Logo Yükle') | `apps/web/src/components/ui/file-trigger.tsx:37` | onClick={() => inputRef.current?.click()} | Statik-OK | — |
| 404 | (ortak bileşen) Checkbox | (bileşen: kontrollü checkbox) | `apps/web/src/components/ui/checkbox.tsx:28` | YOK (onCheckedChange tüketiciden) | Statik-OK | — |
| 405 | (ortak bileşen) Switch | (bileşen: kontrollü switch) | `apps/web/src/components/ui/switch.tsx:26` | YOK (onCheckedChange tüketiciden) | Statik-OK | — |
| 406 | (ortak bileşen) RadioGroup | RadioGroupItem (genel) | `apps/web/src/components/ui/radio-group.tsx:34` | YOK (RadioGroup onValueChange tüketiciden) | Statik-OK | — |
| 407 | (dev) Showcase | Varyant × boyut matrisi (4 varyant × 3 boyut = 12 buton) | `apps/web/src/routes/dev/showcase/button-section.tsx:17` | YOK (yalnız görsel demo) | Statik-OK *(etiketler boyut adı (sm/md/lg) — aksiyon iması yok, OLU sayılmadı.)* | — |
| 408 | (dev) Showcase | Kaydediliyor / Devre dışı / Siliniyor / asChild→<a> | `apps/web/src/routes/dev/showcase/button-section.tsx:42` | loading/disabled demoları + gerçek <a href='#button-baslik'> | Statik-OK | — |
| 409 | (dev) Showcase | Select / Checkbox / Radio / Switch örnekleri (boş/dolu/error/disabled) | `apps/web/src/routes/dev/showcase/form-section.tsx:95` | yerel demo (defaultValue/defaultChecked, aksiyon yok) | Statik-OK | — |
| 410 | (dev) Showcase | Kaydet (FormField mini formu) | `apps/web/src/routes/dev/showcase/form-section.tsx:362` | form onSubmit -> handleSubmit(setSubmitted) | Statik-OK | — |
| 411 | (dev) Showcase | Sıfırla | `apps/web/src/routes/dev/showcase/form-section.tsx:363` | onClick={() => { reset(); setSubmitted(null); }} | Statik-OK | — |
| 412 | (dev) Showcase | DatePicker örnekleri (kayıt/ziyaret/yoklama/error) | `apps/web/src/routes/dev/showcase/date-picker-section.tsx:37` | onChange={setState} (yerel useState) | Statik-OK | — |
| 413 | (dev) Showcase | AttendanceToggle canlı örnek | `apps/web/src/routes/dev/showcase/domain-section.tsx:107` | onChange={setValue} (yerel useState) | Statik-OK *(AttendanceToggle bileşeninin iç kodu (components/ui/attendance-toggle.tsx) bu grubun dosya listesinde değil, incelenmedi.)* | — |
| 414 | (dev) Showcase | MoodPicker canlı örnek | `apps/web/src/routes/dev/showcase/domain-section.tsx:120` | onChange={setMood} (yerel useState) | Statik-OK *(MoodPicker iç kodu kapsam dışı.)* | — |
| 415 | (dev) Showcase — Grup 2 (Card) | Detay | `apps/web/src/routes/dev/showcase/group2-section.tsx:65` | YOK | Sorunlu | OLU |
| 416 | (dev) Showcase — Grup 2 (PageHeader) | Yeni Kayıt | `apps/web/src/routes/dev/showcase/group2-section.tsx:93` | YOK | Sorunlu | OLU |
| 417 | (dev) Showcase | Tabs (Genel/Gizlilik/KVKK) | `apps/web/src/routes/dev/showcase/group2-section.tsx:107` | Radix Tabs (defaultValue='genel') | Statik-OK | — |
| 418 | (dev) Showcase | Logo Yükle (FileTrigger) | `apps/web/src/routes/dev/showcase/group2-section.tsx:171` | onFileSelect={(file) => setDosyaAdi(file.name)} | Statik-OK | — |
| 419 | (dev) Showcase — Grup 3 (EmptyState) | Öğrenci Ekle | `apps/web/src/routes/dev/showcase/group3-section.tsx:63` | YOK | Sorunlu | OLU |
| 420 | (dev) Showcase | Pagination canlı örnekler (20 sayfa + 3 sayfa) | `apps/web/src/routes/dev/showcase/group3-section.tsx:96` | onPageChange={setPage}/{setSmallPage} | Statik-OK | — |
| 421 | (dev) Showcase — Grup 3 (DataTable rowActions) | Düzenle | `apps/web/src/routes/dev/showcase/group3-section.tsx:165` | YOK | Sorunlu | OLU |
| 422 | (dev) Showcase — Grup 3 (DataTable boş durum) | Öğrenci Ekle | `apps/web/src/routes/dev/showcase/group3-section.tsx:190` | YOK | Sorunlu | OLU |
| 423 | (dev) Showcase | Yeni Öğrenci Ekle (Dialog tetikleyici) | `apps/web/src/routes/dev/showcase/overlay-section.tsx:60` | Radix DialogTrigger asChild | Statik-OK | — |
| 424 | (dev) Showcase | Vazgeç | `apps/web/src/routes/dev/showcase/overlay-section.tsx:79` | DialogClose asChild (Radix) | Statik-OK | — |
| 425 | (dev) Showcase — Katmanlar (Dialog) | Kaydet | `apps/web/src/routes/dev/showcase/overlay-section.tsx:81` | YOK | Sorunlu *(form yok (düz div); Vazgeç'in aksine dialogu da kapatmıyor.)* | OLU |
| 426 | (dev) Showcase | Sağdan aç / Soldan aç (Sheet tetikleyicileri) | `apps/web/src/routes/dev/showcase/overlay-section.tsx:97` | Radix SheetTrigger asChild | Statik-OK | — |
| 427 | (dev) Showcase | Kaydı Sil (ConfirmDialog tetikleyici) + Evet, sil | `apps/web/src/routes/dev/showcase/overlay-section.tsx:154` | onConfirm={handleConfirm} (loading + 900ms timeout ile kapanır) | Statik-OK | — |
| 428 | (dev) Showcase | İşlemler (DropdownMenu tetikleyici) + Düzenle/Kopyala/Kaydı Sil/Arşivle | `apps/web/src/routes/dev/showcase/overlay-section.tsx:168` | onSelect={() => toast...} / Arşivle disabled (handler gerekmiyor) | Statik-OK | — |
| 429 | (dev) Showcase | Devamsızlık kodu (Tooltip tetikleyici) | `apps/web/src/routes/dev/showcase/overlay-section.tsx:200` | Radix TooltipTrigger asChild (context'ten) | Statik-OK | — |
| 430 | (dev) Showcase | Başarılı / Hata / Bilgi (Toast tetikleyicileri) | `apps/web/src/routes/dev/showcase/overlay-section.tsx:218` | onClick={() => toast.success/error/info(...)} | Statik-OK | — |
| 431 | (dev) Showcase | SekmeCubugu (6 sabit sekme, canlı örnek) | `apps/web/src/routes/dev/showcase/iletisim-section.tsx:96` | onSecim={setAktif} (yerel useState) | Statik-OK *(SekmeCubugu iç kodu (features/teacher-portal) kapsam dışı.)* | — |
| 432 | (dev) Showcase | (ikon: Check/X) Aşı Kartı Fotokopisi teslim toggle | `apps/web/src/routes/dev/showcase/saglik-kayit-section.tsx:84` | onClick={() => setSubmitted((v) => !v)} | Statik-OK *(aria-pressed + aria-label + title var — erişilebilir.)* | — |

## 2. Kesin sorunlu butonlar (önem sırasına göre)

22 adayın 22'si de ikinci bir bağımsız ajan tarafından kod üzerinden doğrulandı (çürütülen aday yok). Yüksek önemde bulgu YOK — hiçbir butonun ana işlevi statik olarak kırık görünmüyor; bulgular hata-geri-bildirimi, yükleniyor-durumu, tekrar eden buton ve ölü demo butonları üzerine.

### 2.1 Orta önem — 14 bulgu

**S01 · YAKALANMAYAN — Davet Kabul (/invite/:token) → "Çıkış Yap ve Giriş Yap"**
`apps/web/src/routes/auth/invite.tsx:90-98`
- Kanıt: `const cikisVeGiris = async () => { setSigningOut(true); try { await signOut(); navigate('/login', { replace: true }); } finally { setSigningOut(false); } };`
- Doğrulama: apps/web/src/routes/auth/invite.tsx:90-98 — signOut() (features/auth/api.ts:34-37) hata durumunda throw eder; cikisVeGiris yalnız try/finally kullanır, catch yok. Aynı dosyadaki kardeş fonksiyon kabulEt (satır 76-88) catch(error){toast.error(...)} ile hatayı yakalıyor — bilinçli bir tutarsızlık. main.tsx:13-19 yorumu doğruluyor: yalnız Sentry'nin sessiz global unhandledrejection yakalayıcısı var…

**S02 · YAKALANMAYAN — Organizasyon Yok (/no-organization) → "Çıkış Yap"**
`apps/web/src/routes/no-organization.tsx:25-33`
- Kanıt: `const cikis = async () => { setSigningOut(true); try { await signOut(); navigate('/login', { replace: true }); } finally { setSigningOut(false); } };`
- Doğrulama: apps/web/src/routes/no-organization.tsx:25-33 — aynı desen: signOut() atarsa try/finally'de catch yok, kullanıcıya hata mesajı gösterilmiyor (yalnız Sentry sessiz yakalar). Dosyadaki diğer aksiyon (refetch, satır 50) hata durumunu EmptyState ile ele alıyor; çıkış akışı bu tutarlılığın dışında kalmış.

**S03 · YAKALANMAYAN — Abonelik Süresi Bitti (/subscription-expired) → "Çıkış Yap"**
`apps/web/src/routes/subscription-expired.tsx:40-48`
- Kanıt: `const cikisYap = async () => { setSigningOut(true); try { await signOut(); navigate('/login', { replace: true }); } finally { setSigningOut(false); } };`
- Doğrulama: apps/web/src/routes/subscription-expired.tsx:40-48 — aynı desen tekrarlanıyor: cikisYap try/finally, catch yok. Dosyanın kendisi (subscriptionQuery.isError dalı, satır 92-100) hata için toast/EmptyState kalıbını kullanıyor, çıkış fonksiyonu bunun dışında.

**S04 · YAKALANMAYAN — Okul Kurulumu Sihirbazı (/onboarding) → "Bağlantıyı Kopyala (davet)"**
`apps/web/src/features/onboarding/components/success-step.tsx:20-23,47`
- Kanıt: `const kopyala = async (link: string) => { await navigator.clipboard.writeText(link); toast.success(ONBOARDING_METIN.basari.kopyalandi); }; ... onClick={() => void kopyala(link)}`
- Doğrulama: apps/web/src/features/onboarding/components/success-step.tsx:20-23 — kopyala() navigator.clipboard.writeText'i hiç try/catch'siz çağırıyor; reddedilirse (izin engeli/insecure context) sessiz unhandled rejection. Aynı dosyadaki başarı yolu toast.success veriyor ama hata yolu yok.

**S05 · YAKALANMAYAN — Personel ve Davetler (/settings/members) → "Bağlantıyı Kopyala (davet satırı)"**
`apps/web/src/routes/settings/members.tsx:156-159,415-419`
- Kanıt: `const kopyala = async (link: string) => { await navigator.clipboard.writeText(link); toast.success(STAFF_METIN.davetLinki.kopyalandi); }; ... onClick={() => void kopyala(staffInviteLink(invitation.token))}`
- Doğrulama: apps/web/src/routes/settings/members.tsx:156-159 — kopyala() try/catch'siz. Aynı dosyadaki TÜM useMutation çağrıları (satır 139,169,182,195) onError:(error)=>toast.error(mapStaffError(error)) kalıbını izliyor; kopyala bu tutarlı hata-yakalama düzenine uymuyor.

**S06 · YAKALANMAYAN — Personel ve Davetler (/settings/members) → "Kopyala (davet linki diyaloğu)"**
`apps/web/src/routes/settings/members.tsx:156-159,452`
- Kanıt: `const kopyala = async (link: string) => { await navigator.clipboard.writeText(link); toast.success(STAFF_METIN.davetLinki.kopyalandi); }; ... <Button type="button" onClick={() => void kopyala(linkDialogUrl)}>`
- Doğrulama: apps/web/src/routes/settings/members.tsx:452 — aynı paylaşılan kopyala() fonksiyonunu çağırıyor (S05 ile aynı kök neden), diyalog içindeki Kopyala butonu da aynı sessiz hata riskini taşıyor.

**S07 · GERI_BILDIRIMSIZ — Personel ve Davetler (/settings/members) → "Yeniden Gönder"**
`apps/web/src/routes/settings/members.tsx:422`
- Kanıt: `<Button variant="ghost" size="sm" onClick={() => resendMutation.mutate(invitation)}> {STAFF_METIN.davetler.islem.yenidenGonder} </Button>`
- Doğrulama: apps/web/src/routes/settings/members.tsx:422 — resendMutation.mutate(invitation) doğrudan çağrılıyor, buton hiçbir loading/disabled prop taşımıyor. Aynı dosyada statusMutation (satır 509), roleMutation (482), cancelMutation (468), inviteMutation (380) butonları loading={xMutation.isPending} kullanıyor — resendMutation butonu bu tutarlı örüntünün tek istisnası.

**S08 · YAKALANMAYAN — Öğrenci Detayı (/children/:childId) — Veliler sekmesi → "Davet Et"**
`apps/web/src/routes/children/detail.tsx:254-261`
- Kanıt: `onSuccess: async (data) => { const link = parentInviteLink(data.token); await navigator.clipboard.writeText(link); toast.success(CHILDREN_METIN.veliler.portal.kopyalandi); if (orgId && childId) { void…`
- Doğrulama: apps/web/src/routes/children/detail.tsx:252-265 — inviteMutation'ın onError'u yalnız mutationFn'in (createParentInvitation RPC) reddini yakalar. onSuccess içindeki `await navigator.clipboard.writeText(link)` ayrı bir async blok; clipboard izni reddedilir/doküman odakta değilse bu satır fırlatır ve hiçbir try/catch veya onError bunu yakalamaz — toast.success de hiç çalışmaz, kullanıcıya sessizce…

**S09 · YAKALANMAYAN — Manuel Hatırlatma (/reminders/manual) → "Kopyala"**
`apps/web/src/features/reminders/components/hatirlatma-taslak.tsx:79-83`
- Kanıt: `async function handleKopyala() { await navigator.clipboard.writeText(draftText); toast.success(taslak.kopyalandiBanner); void logla('kopyalandi'); }`
- Doğrulama: apps/web/src/features/reminders/components/hatirlatma-taslak.tsx:79-83 — handleKopyala hiçbir try/catch içermiyor; `await navigator.clipboard.writeText(draftText)` reddedilirse toast.success asla çalışmaz ve hata da hiç gösterilmez (yalnız Sentry'nin global unhandledrejection yakalayıcısı devreye girer, kullanıcıya görünür bir geri bildirim değil — apps/web/src/main.tsx:16-19).

**S10 · YAKALANMAYAN — Kura Çekimi (/lottery/draw) → "Bilgileri Kopyala (Çekim Sonucu kartı)"**
`apps/web/src/routes/lottery/draw.tsx:330-339`
- Kanıt: `const kopyala = async () => { const metin = [...].join('\n'); await navigator.clipboard.writeText(metin); toast.success(sonucOzeti.kopyalandi); };`
- Doğrulama: apps/web/src/routes/lottery/draw.tsx:330-339 — `kopyala` fonksiyonu try/catch içermeden doğrudan `await navigator.clipboard.writeText(metin)` çağırıyor; hata durumunda toast.success çalışmaz, kullanıcı hiçbir geri bildirim almaz.

**S11 · YAKALANMAYAN — Evrak Takibi (/documents) — özet kartı → "Metin Kopyala"**
`apps/web/src/features/documents/components/evrak-ozet.tsx:32-35`
- Kanıt: `const kopyala = async () => { await navigator.clipboard.writeText(buildTopluRaporMetni(rows, orgAdi, stats.rate)); toast.success(O.kopyalandi); };`
- Doğrulama: apps/web/src/features/documents/components/evrak-ozet.tsx:32-35 — aynı desen: `await navigator.clipboard.writeText(...)` try/catch'siz, hata halinde toast.success atlanır ve hiçbir hata bildirimi yok.

**S12 · YAKALANMAYAN — (ortak bileşen) Tebligat Modalı → "Taslağı Kopyala"**
`apps/web/src/features/documents/components/tebligat-modal.tsx:76-80`
- Kanıt: `const kopyala = async () => { await navigator.clipboard.writeText(metin); toast.success(M.kopyalandi); void loglaVeYut('kopyalandi'); };`
- Doğrulama: apps/web/src/features/documents/components/tebligat-modal.tsx:76-80 — `kopyala` fonksiyonunda clipboard yazımı sarmalanmamış; `loglaVeYut` içindeki try/catch yalnız log RPC'sini korur (satır 68-74), clipboard.writeText satırını KAPSAMAZ.

**S13 · YAKALANMAYAN — (ortak bileşen) Resmi Yazı Modalı → "Kopyala"**
`apps/web/src/features/official-letter/components/resmi-yazi-modal.tsx:158-162`
- Kanıt: `async function handleKopyala() { await navigator.clipboard.writeText(govdeMetni); toast.success(M.kopyalandiBanner); void logla('kopyalandi'); }`
- Doğrulama: apps/web/src/features/official-letter/components/resmi-yazi-modal.tsx:158-162 — handleKopyala aynı şekilde try/catch'siz `await navigator.clipboard.writeText(govdeMetni)` çağırıyor; başarısızlıkta sessiz kalıyor.

**S14 · GERI_BILDIRIMSIZ (sessiz tekrar-tıklama) — Sağlık & Özel Durum (/health) → "(ikon: Printer) satır Yazdır"**
`apps/web/src/features/health/components/saglik-tablosu.tsx:73-75,204,356`
- Kanıt: `useEffect(() => { if (printChildId) window.print(); }, [printChildId]);  // satır 73-75 ... onPrint={() => setPrintChildId(row.childId)}  // satır 204 (SaglikSatiri çağrısı) ... onClick={onPrint}  // satır 356 (Yazdır…`
- Doğrulama: apps/web/src/features/health/components/saglik-tablosu.tsx:73-75 — `useEffect(() => { if (printChildId) window.print(); }, [printChildId])` yalnız printChildId DEĞİŞTİĞİNDE tetiklenir. Aynı satırdaki Yazdır'a (satır 204→356, onPrint={() => setPrintChildId(row.childId)}) art arda tıklanırsa, React aynı string değeriyle setState'i bailout eder (Object.is eşitliği) — efekt tekrar çalışmaz…

### 2.2 Düşük önem — 8 bulgu

**S15 · GERI_BILDIRIMSIZ — Platform Admin — Organizasyonlar (/admin/organizations) → "Çıkış Yap"**
`apps/web/src/routes/admin/organizations.tsx:118`
- Kanıt: `<Button variant="ghost" onClick={() => void cikisYap()}> {PLATFORM_ADMIN_METIN.cikisYap} </Button>`
- Doğrulama: apps/web/src/routes/admin/organizations.tsx:103-120 — cikisYap try/catch+toast.error içeriyor (hata YAKALANIYOR, bu yönüyle diğer üç dosyadan farklı), ama dosyada signingOut benzeri bir state hiç tanımlı değil ve buton (satır 118) loading/disabled prop taşımıyor — tıklama anında hiçbir görsel geri bildirim yok. GERI_BILDIRIMSIZ iddiası bu haliyle doğru.

**S16 · CIFT — Eğitim Takvimi (/calendar) → "Yeni Etkinlik (üst başlık) + Etkinlik Ekle (boş liste)"**
`apps/web/src/routes/calendar/index.tsx:161-165 ve :210-217`
- Kanıt: `actions={canManage ? <Button onClick={etkinlikEkle}>{CALENDAR_METIN.sayfa.yeniEtkinlik}</Button> : undefined}  ...  canManage && events.length === 0 ? <Button onClick={etkinlikEkle}>{CALENDAR_METIN.bos.eylem}</Button> …`
- Doğrulama: apps/web/src/routes/calendar/index.tsx:164 (üst başlık actions) ve :215 (boş liste EmptyState action) — ikisi de `canManage` şartına bağlı ve ikisi de aynı `etkinlikEkle` handler'ını çağırıyor. events.length===0 && canManage durumunda İKİSİ DE aynı anda ekranda: üstte 'Yeni Etkinlik', altta 'Etkinlik Ekle'. Literal CIFT tanımına (aynı ekranda aynı işi yapan iki buton) uyuyor; düşük önem makul…

**S17 · OLU — (dev) Showcase — Grup 2 (Card) → "Detay"**
`apps/web/src/routes/dev/showcase/group2-section.tsx:65`
- Kanıt: `<Button size="sm" variant="secondary"> Detay </Button>`
- Doğrulama: apps/web/src/routes/dev/showcase/group2-section.tsx:65-67 — CardExamples() içindeki `<Button size="sm" variant="secondary">Detay</Button>` hiçbir onClick/asChild/form bağlamı taşımıyor; Card veya çevresinde başka bir tıklama işleyicisi yok (dosyanın tamamı okundu). Radix trigger, submit-form veya asChild<Link> kalıplarından hiçbiri geçerli değil. Sayfa yalnız import.meta.env.DEV altında render…

**S18 · OLU — (dev) Showcase — Grup 2 (PageHeader) → "Yeni Kayıt"**
`apps/web/src/routes/dev/showcase/group2-section.tsx:93`
- Kanıt: `actions={<Button size="sm">Yeni Kayıt</Button>}`
- Doğrulama: apps/web/src/routes/dev/showcase/group2-section.tsx:93 — PageHeaderExamples() içinde `actions={<Button size="sm">Yeni Kayıt</Button>}` düz statik JSX, onClick/asChild yok. PageHeader bileşeni actions prop'unu olduğu gibi render eder (Radix trigger değil). Dev-only showcase rotası; gerçek etkisi yok, 'dusuk' önem uygun.

**S19 · OLU — (dev) Showcase — Grup 3 (EmptyState) → "Öğrenci Ekle"**
`apps/web/src/routes/dev/showcase/group3-section.tsx:63`
- Kanıt: `action={<Button size="sm">Öğrenci Ekle</Button>}`
- Doğrulama: apps/web/src/routes/dev/showcase/group3-section.tsx:63 — EmptyStateExamples() içinde `action={<Button size="sm">Öğrenci Ekle</Button>}`, onClick tanımsız. EmptyState statik demo amaçlı; gerçek /children sayfasındaki EmptyState ayrı bir dosyada olup bu bulguyla ilgisi yok. Dev-only showcase, 'dusuk' önem uygun.

**S20 · OLU — (dev) Showcase — Grup 3 (DataTable rowActions) → "Düzenle"**
`apps/web/src/routes/dev/showcase/group3-section.tsx:165`
- Kanıt: `rowActions={() => ( <Button size="sm" variant="ghost"> Düzenle </Button> )}`
- Doğrulama: apps/web/src/routes/dev/showcase/group3-section.tsx:164-168 — DataTable rowActions render prop'u `<Button size="sm" variant="ghost">Düzenle</Button>` döndürüyor, onClick yok; DataTable bileşeni rowActions çıktısını aynen basıyor (satır verisiyle bağ kurulmamış). Dev-only showcase, gerçek kullanıcı etkisi yok.

**S21 · OLU — (dev) Showcase — Grup 3 (DataTable boş durum) → "Öğrenci Ekle"**
`apps/web/src/routes/dev/showcase/group3-section.tsx:190`
- Kanıt: `action={<Button size="sm">Öğrenci Ekle</Button>}`
- Doğrulama: apps/web/src/routes/dev/showcase/group3-section.tsx:190 — DataTableExamples() 'Boş durum' örneğinde EmptyState action'ı `<Button size="sm">Öğrenci Ekle</Button>`, onClick tanımsız (S19'un bir kopyası, farklı ExampleCard). Dev-only showcase.

**S22 · OLU — (dev) Showcase — Katmanlar (Dialog) → "Kaydet"**
`apps/web/src/routes/dev/showcase/overlay-section.tsx:81`
- Kanıt: `<Button>Kaydet</Button>`
- Doğrulama: apps/web/src/routes/dev/showcase/overlay-section.tsx:81 — DialogExamples() içinde `<Button>Kaydet</Button>`, DialogFooter'da onClick yok; DialogContent içinde `<form>` sarmalayıcı da yok (yalnız düz div + Input/Textarea alanları var), yani type="submit" davranışı da tetiklenmiyor. DialogClose asChild'lı 'Vazgeç' butonundan farklı olarak 'Kaydet' hiçbir işleve bağlı değil. Dev-only showcase rotası…

## 3. Gereksiz olabilir — kararlar alındı (2026-08-08)

Sorular denetim sırasında karar önerisi olmadan yazılmıştı; 2026-08-08'de kullanıcıya tek tek soruldu ve kararlar son sütuna işlendi. **Bu kart salt-okunur olduğundan hiçbir değişiklik henüz uygulanmadı** — "değişiklik istendi" kararları ayrı bir görev kartıyla hayata geçirilecek.

| Buton | Nerede | Ne yapıyor | Neden şüpheli | Sorum | Karar (2026-08-08) |
|---|---|---|---|---|---|
| Deneme şeridindeki 'Aboneliği Görüntüle' linki (AppShell TrialBanner, yalnız owner +… | apps/web/src/components/layout/app-shell.tsx:63 (Link to="/settings/subscription") | Uyarı şeridinde /settings/subscription'a giden bir bağlantı gösteriyor | Sidebar'daki 'Abonelik' nav öğesi (nav-items.ts, KATEGORILER.yonetim) zaten aynı /settings/subscription rotasına gidiyor — aynı hedefe iki ayrı erişim noktası var | Deneme-bitiyor şeridindeki 'Aboneliği Görüntüle' bağlantısı ile sidebar'daki 'Abonelik' menü öğesi aynı sayfaya gidiyor; bilinçli bir hatırlatma tasarımı olarak ikisi de kalsın mı, yoksa şerit yalnız bilgilendirici metne mi dönsün? | **DEĞİŞİKLİK İSTENDİ:** şerit yalnız metin olsun, bağlantı kaldırılsın |
| Öğretmen kısayolları: Yoklama Al (/attendance) + Günlük Rapor Yaz (/reports/new) | apps/web/src/routes/dashboard.tsx:290-299 | Kontrol panelinde öğretmen rolüne özel iki hızlı erişim butonu, ilgili tam sayfalara yönlendiriyor | Bu iki hedefe sol menüden de ulaşılıyor (nav-items.ts: 'Yoklama' → /attendance, 'Günlük Rapor' → /reports/new); dashboard'da ayrıca kısayol olarak tekrarlanmış | Öğretmen panelindeki bu iki kısayol butonu, menüdeki Yoklama/Raporlar bağlantılarına ek olarak kalsın mı, yoksa yalnız menü mü yeterli? | **DEĞİŞİKLİK İSTENDİ:** iki kısayol da kaldırılsın, yalnız menü kullanılacak |
| Duyurular kartı > Tümünü Gör | apps/web/src/routes/dashboard.tsx:182-184 | /announcements sayfasına yönlendiriyor | Sol menüdeki 'Duyurular & İletişim' bağlantısı (nav-items.ts) aynı /announcements hedefine gidiyor; dashboard kartındaki bu buton aynı hedefe gidiyor | Duyurular kartındaki 'Tümünü Gör' butonu menüdeki Duyurular bağlantısıyla aynı yere gidiyor — ikisi de kalsın mı? | **KALSIN** |
| Geciken Fatura istatistik kartı (tıklanabilir) | apps/web/src/routes/dashboard.tsx:274-282 | /fees sayfasına yönlendiriyor (yalnız geciken fatura sayısı > 0 iken tıklanabilir) | Sol menüdeki 'Aidat Yönetimi' bağlantısı (nav-items.ts) /fees'e gidiyor; bu istatistik kartı da aynı hedefe gidiyor | Kontrol panelindeki 'Geciken Fatura' kartı ile menüdeki Aidat Yönetimi bağlantısı aynı yere gidiyor — kartın tıklanabilirliği kalsın mı, yoksa yalnız bilgi amaçlı mı olmalı? | **KALSIN** (tıklanabilir) |
| Sınıf Ekle (boş-durum eylemi, /classes) | apps/web/src/routes/classes/index.tsx:100 (Yeni Sınıf başlık butonu :90) | Boş sınıf listesinde 'Sınıf Ekle' eylemi de, başlıktaki 'Yeni Sınıf' butonu da AYNI ClassFormDialog örneğini açıyor… | Kod yorumunda bu bilinçli bir tasarım olarak açıklanmış (başlık CTA + boş-durum CTA kalıbı), ama iki buton aynı anda ekranda görünüp aynı işi yapıyor - kullanıcıya… | Sınıf listesi boşken hem başlıktaki 'Yeni Sınıf' hem boş-durumdaki 'Sınıf Ekle' butonu aynı anda görünsün mü, yoksa boş durumda başlık butonu gizlenip yalnız boş-durum eylemi mi gösterilsin? | **DEĞİŞİKLİK İSTENDİ:** liste boşken üst 'Yeni Sınıf' gizlensin (/children davranışıyla tutarlı) |
| Yeni Duyuru (Pano üst başlık aksiyonu) | apps/web/src/routes/announcements/index.tsx:463-465 — Pano sekmesi, liste doluyken… | setSekme('olustur') çağırıp aynı sayfadaki Oluştur sekmesine geçiyor | Sekme çubuğundaki 'Oluştur' sekmesi (features/announcements/components/sekme-cubugu.tsx) zaten aynı hedefe gidiyor; roleFiltered.length>0 iken ikisi de aynı anda ekranda… | 'Yeni Duyuru' üst buton ile sekme çubuğundaki 'Oluştur' sekmesi aynı yere gidiyor — ikisi de kalsın mı, yoksa üst buton yalnız hızlı-erişim kısayolu olarak mı bilinçli tutuldu? | **KALSIN** (ikisi de) |
| Sonuçlara Git (Çekim Sonucu kartı) | apps/web/src/routes/lottery/draw.tsx:389-393 (DrawSummaryCard içinde) — aynı hedefe giden… | Çekim tamamlandıktan hemen sonra ekranda görünen özet karttaki 'Sonuçlara Git' linki, aynı kuranın liste satırındaki 'Sonuçlara… | İki farklı buton aynı ekranda aynı navigasyonu tetikliyor; sonuç zaten aynı kartta (asil/yedek/beklemede sayıları) özetleniyor, kullanıcı iki tıkla aynı sayfaya… | Çekim Sonucu kartındaki 'Sonuçlara Git' butonu ile hemen altındaki kura satırının 'Sonuçlara Git' butonu aynı sayfaya gidiyor — ikisi de kalsın mı, yoksa özet karttaki kaldırılıp yalnız 'Doğrulama sayfasını görüntüle' + 'Bilgileri Kopyala' mı bıraksın? | **KALSIN** (ikisi de — özet kart geçici, satırdaki kalıcı) |
| Yoklama ekranına git (GÜNLÜK YOKLAMA sekmesi) | apps/web/src/features/teacher-portal/components/yoklama-yonlendirme-karti.tsx:24-29 … | Sekme kendi işlevi taşımıyor, tek yaptığı /attendance sayfasına yönlendiren bir kart göstermek | Ana navigasyondaki 'Yoklama' linki (nav-items.ts) doğrudan /attendance'a gidiyor; bu durumda portala girip 'GÜNLÜK YOKLAMA' sekmesine tıklayıp sonra 'Yoklama ekranına… | Öğretmen portalındaki 'GÜNLÜK YOKLAMA' sekmesi yalnızca /attendance'a yönlendiren bir kart — ana navigasyondaki 'Yoklama' linki zaten aynı yere gidiyor — bu sekme kalsın mı, yoksa kaldırılıp doğrudan nav linkine mi güvenilsin? | **KALSIN** |

### 3.1 Uygulama bekleyen değişiklikler (karar gereği — bu kartta UYGULANMADI)

1. **Deneme şeridi metinleşsin** — `apps/web/src/components/layout/app-shell.tsx:63`: TrialBanner'daki 'Aboneliği Görüntüle' bağlantısı kaldırılır, şerit yalnız bilgilendirir.
2. **Panel öğretmen kısayolları kaldırılsın** — `apps/web/src/routes/dashboard.tsx:290-299`: 'Yoklama Al' ve 'Günlük Rapor Yaz' butonları silinir; erişim sol menüden.
3. **/classes boşken üst buton gizlensin** — `apps/web/src/routes/classes/index.tsx:90`: liste boşken 'Yeni Sınıf' başlık butonu gizlenir, yalnız boş-durumdaki 'Sınıf Ekle' kalır (/children kalıbı).

Bu üç değişiklik ayrı bir görev kartında yapılmalı; ilgili elle-test maddeleri (§4) değişiklik sonrası güncellenmelidir.

## 4. Elle test kontrol listesi

Toplam 230 madde. Tarayıcıda sırayla deneyin; beklenen sonuç gerçekleşmezse maddenin başındaki kutuyu boş bırakıp not düşün.

### Uygulama kabuğu & oturum ekranları (tüm roller)

- [ ] [(kabuk) Topbar + Sidebar] → [Masaüstü menü aç/kapat düğmesi (Topbar solunda)] tıkla → beklenen: Sidebar genişliği 0'a iner/w-64'e döner, geçiş animasyonlu; Tab ile klavyeden ilerlerken gizliyken sidebar linklerine odak GİTMEMELİ
- [ ] [(kabuk) Topbar + Sidebar] → [Mobil 'Menüyü aç' düğmesi (<768px)] tıkla → beklenen: Soldan kayan panel açılır, içinde tam Sidebar navigasyonu görünür
- [ ] [(kabuk) Topbar + Sidebar] → [Mobil panelde bir nav linkine tıkla] tıkla → beklenen: Hem ilgili sayfaya gider hem panel kapanır (onNavigate)
- [ ] [(kabuk) Topbar + Sidebar] → [Sheet kapat (X)] tıkla → beklenen: Panel kapanır, sayfa değişmez
- [ ] [(kabuk) Topbar + Sidebar] → [Kullanıcı adı/Avatar dropdown -> Profil] tıkla → beklenen: /settings/profile sayfasına gider
- [ ] [(kabuk) Topbar + Sidebar] → [Kullanıcı adı/Avatar dropdown -> Çıkış Yap] tıkla → beklenen: Oturum kapanır, /login'e yönlenir; ağ hatası simülasyonunda kırmızı toast görünmeli
- [ ] [(kabuk) Topbar + Sidebar] → [Sidebar kategori başlığına tıkla (ör. 'Finans & Muhasebe')] tıkla → beklenen: Alt liste açılır/kapanır, ok ikonu döner; sayfa yenilendiğinde son durum (açık/kapalı) localStorage'dan korunur
- [ ] [(kabuk) Topbar + Sidebar] → [Sidebar altındaki Gündüz/Gece anahtarı] tıkla → beklenen: Tema anında değişir (koyu/açık), etiket ve ikon güncellenir, sayfa yenilendiğinde tema korunur
- [ ] [(kabuk) Topbar + Sidebar] → [Deneme şeridi (yalnız owner/admin, deneme bitmeye yakınken)] gözle → beklenen: Şerit YALNIZ bilgi metni gösterir; 'Aboneliği Görüntüle' bağlantısı G18'de kullanıcı kararıyla KALDIRILDI — şeritte tıklanabilir öğe OLMAMALI
- [ ] [Giriş (/login)] → [Giriş Yap] tıkla → beklenen: Doğru bilgilerle / sayfasına yönlenir; yanlış bilgilerle kırmızı toast görünür, formda kalınır
- [ ] [Kayıt Ol (/register)] → [Kayıt Ol] tıkla → beklenen: Başarılıysa /verify-email'e gider; hata varsa toast + (Turnstile aktifse) captcha sıfırlanır, buton tekrar disabled olur
- [ ] [Şifremi Unuttum (/forgot-password)] → [Sıfırlama Bağlantısı Gönder] tıkla → beklenen: Var/yok hesap fark etmeksizin aynı 'gönderildi' ekranı görünür
- [ ] [Şifre Sıfırla (/reset-password)] → [Şifreyi Güncelle] tıkla → beklenen: Başarı toastu + /'e yönlendirme; geçersiz linkte 'link geçersiz' ekranı görünmeli
- [ ] [E-posta Doğrulama (/verify-email)] → [Tekrar Gönder] tıkla → beklenen: Buton yükleniyor durumuna girer, başarı toastu görünür
- [ ] [Davet Kabul (/invite/:token)] → [Daveti Kabul Et (oturumlu+eşleşen e-posta)] tıkla → beklenen: Kabul toastu + /'e yönlenir
- [ ] [Davet Kabul (/invite/:token)] → [Çıkış Yap ve Giriş Yap (farklı hesap oturumluyken)] tıkla → beklenen: /login'e gider; ağ hatası simülasyonunda kırmızı hata toast'u görünür (G18'de düzeltildi)
- [ ] [Davet Kabul (/invite/:token)] → [Hesap Oluştur (submit)] tıkla → beklenen: Başarılıysa otomatik giriş + kabul + /'e yönlenir; 'zaten hesap var' senaryosunda farklı-hesap ekranına düşer
- [ ] [Organizasyon Yok (/no-organization)] → [Okul Kur] tıkla → beklenen: /onboarding sayfasına gider
- [ ] [Organizasyon Yok (/no-organization)] → [Çıkış Yap] tıkla → beklenen: /login'e gider; ağ hatası simülasyonunda kırmızı hata toast'u görünür (G18'de düzeltildi)
- [ ] [Abonelik Süresi Bitti (/subscription-expired)] → [Aboneliği Görüntüle (yalnız owner)] tıkla → beklenen: /settings/subscription sayfasına gider
- [ ] [Abonelik Süresi Bitti (/subscription-expired)] → [Çıkış Yap] tıkla → beklenen: /login'e gider; ağ hatası simülasyonunda kırmızı hata toast'u görünür (G18'de düzeltildi)
- [ ] [404 (*)] → [Panele Dön] tıkla → beklenen: /'e gider (oturuma göre login/no-organization/dashboard'a otomatik düşer)
- [ ] [Yakında (/reminders/rules, /branches)] → [Genel Durum'a dön] tıkla → beklenen: /'e gider
- [ ] [Kura Doğrulama (/dogrula/:kod?)] → [Sorgula] tıkla → beklenen: Kod girilince sonuç kartı (durum rozeti + hash'ler) görünür; boşken 'kod girin' boş-durumu görünür
- [ ] [Kura Doğrulama (/dogrula/:kod?)] → [Tekrar Dene (hata)] tıkla → beklenen: Sorgu tekrar denenir, yükleniyor iskeleti görünür

### Kurulum sihirbazı & ayarlar & platform admin (yönetici)

- [ ] [Okul Kurulumu Sihirbazı (/onboarding)] → [Adım 1 — Devam] tıkla → beklenen: Zorunlu alanlar doluysa Adım 2'ye (Sınıflar) geçer, stepper 2. adımı vurgular
- [ ] [Okul Kurulumu Sihirbazı (/onboarding)] → [Adım 2 — Sınıf Ekle] tıkla → beklenen: Yeni boş sınıf satırı (Ad/Yaş Grubu/Kapasite) listeye eklenir
- [ ] [Okul Kurulumu Sihirbazı (/onboarding)] → [Adım 2 — Sınıfı Sil] tıkla → beklenen: İlgili satır listeden kaldırılır
- [ ] [Okul Kurulumu Sihirbazı (/onboarding)] → [Adım 2 — Geri] tıkla → beklenen: Adım 1'e döner, önceki girdiler korunmuş görünür
- [ ] [Okul Kurulumu Sihirbazı (/onboarding)] → [Adım 3 — Atla] tıkla → beklenen: Davetsiz kurulum tamamlanır, başarı ekranı açılır, davet bölümü hiç görünmez
- [ ] [Okul Kurulumu Sihirbazı (/onboarding)] → [Adım 3 — Okulu Kur] tıkla → beklenen: Girilen davetlerle kurulum tamamlanır, başarı ekranında davet linkleri listelenir
- [ ] [Okul Kurulumu Sihirbazı (/onboarding)] → [Başarı ekranı — Bağlantıyı Kopyala] tıkla → beklenen: Panoya kopyalandı toast'u görünür; pano izni reddedilirse kırmızı 'kopyalanamadı' toast'u görünür (G18'de düzeltildi)
- [ ] [Okul Kurulumu Sihirbazı (/onboarding)] → [Başarı ekranı — Panele Git] tıkla → beklenen: / (Dashboard) sayfasına yönlendirir
- [ ] [Okul Ayarları (/settings/organization)] → [Kaydet] tıkla → beklenen: Başarı toast'u görünür, buton kısa süre yükleniyor göstergesi taşır, form güncel veriyle kalır
- [ ] [Okul Ayarları (/settings/organization)] → [Logo Yükle] tıkla → beklenen: Geçerli görselde avatar güncellenir + başarı toast'u; geçersiz tipte 'geçersiz tip' hata toast'u
- [ ] [Okul Ayarları (/settings/organization)] → [Tekrar Dene (hata durumu)] tıkla → beklenen: Sorgu yeniden denenir, başarılıysa form görünür
- [ ] [Profil Ayarları (/settings/profile)] → [Kaydet] tıkla → beklenen: Başarı toast'u görünür, ad/telefon güncellenir
- [ ] [Abonelik Ayarları (/settings/subscription)] → [Yükseltmek İstiyorum] tıkla → beklenen: Başarı toast'u, buton devre dışı kalır + 'tekrar beklemeli' notu görünür; sayfa yenilense bile 24 saat boyunca devre dışı kalmalı
- [ ] [Abonelik Ayarları (/settings/subscription)] → [Tekrar Dene (hata durumu)] tıkla → beklenen: İki sorgu da yeniden denenir
- [ ] [Gizlilik ve KVKK Ayarları (/settings/privacy)] → [Çocuk Seçici] tıkla → beklenen: Seçilen çocuğun güncel rıza durumu ve tarihçesi yüklenir; tek çocukta otomatik seçili gelir
- [ ] [Gizlilik ve KVKK Ayarları (/settings/privacy)] → [Rıza Ver] tıkla → beklenen: Onay diyaloğu açılır, onaylayınca rozet 'Verildi' olur, tarihçeye satır eklenir
- [ ] [Gizlilik ve KVKK Ayarları (/settings/privacy)] → [Geri Çek] tıkla → beklenen: Kırmızı tonlu onay diyaloğu açılır, onaylayınca rozet 'Geri Çekildi' olur
- [ ] [Gizlilik ve KVKK Ayarları (/settings/privacy)] → [Veli Talepleri — İşle] tıkla → beklenen: Sonuç notu diyaloğu açılır, not boşken Onayla devre dışı; not girilince aktif; onaylayınca talep 'İşlendi' olur
- [ ] [Gizlilik ve KVKK Ayarları (/settings/privacy)] → [Veli Talepleri — Reddet] tıkla → beklenen: Aynı akış, talep durumu 'Reddedildi' olur
- [ ] [Personel ve Davetler (/settings/members)] → [Rolü Değiştir (Select)] tıkla → beklenen: Onay diyaloğu açılır, onaylayınca üye rolü güncellenir; admin girişinde owner satırında Select disabled görünür
- [ ] [Personel ve Davetler (/settings/members)] → [Askıya Al / Aktif Et] tıkla → beklenen: Onay diyaloğu, onaylayınca üye durumu değişir; kendi satırında bu buton hiç görünmez
- [ ] [Personel ve Davetler (/settings/members)] → [Davet Gönder] tıkla → beklenen: Başarı toast'u + davet linki diyaloğu açılır + davet tablosunda yeni satır görünür
- [ ] [Personel ve Davetler (/settings/members)] → [Bağlantıyı Kopyala (davet satırı) VE Kopyala (davet linki diyaloğu)] tıkla → beklenen: Panoya kopyalandı toast'u görünür; izin reddinde kırmızı 'kopyalanamadı' toast'u görünür (G18'de düzeltildi)
- [ ] [Personel ve Davetler (/settings/members)] → [Yeniden Gönder] tıkla → beklenen: İşlem sırasında YALNIZ tıklanan satırın butonu dönen gösterge ile devre dışı kalır (G18'de eklendi); sonunda yeni link diyaloğu açılır
- [ ] [Personel ve Davetler (/settings/members)] → [İptal Et (davet)] tıkla → beklenen: Onay diyaloğu, onaylayınca davet listeden kalkar
- [ ] [Platform Admin — Organizasyonlar (/admin/organizations)] → [⋯ menü — Uzat] tıkla → beklenen: Tarih seçilmeden Kaydet disabled; seçilince aktif; kaydedince başarı toast'u + tablo yenilenir
- [ ] [Platform Admin — Organizasyonlar (/admin/organizations)] → [⋯ menü — Paket Değiştir] tıkla → beklenen: Paket VE tarih seçilmeden Kaydet disabled; ikisi de seçilince aktif; kaydedince başarı toast'u
- [ ] [Platform Admin — Organizasyonlar (/admin/organizations)] → [⋯ menü — Özellikler] tıkla → beklenen: Sheet açılır; bir özelliği değiştirince o alan kısa süre disabled kalır ve başarı toast'u görünür
- [ ] [Platform Admin — Organizasyonlar (/admin/organizations)] → [⋯ menü — Askıya Al / Aktif Et] tıkla → beklenen: Onay diyaloğu, onaylayınca okul durum rozeti ve menü etiketi değişir
- [ ] [Platform Admin — Organizasyonlar (/admin/organizations)] → [Çıkış Yap] tıkla → beklenen: /login sayfasına yönlendirir; tıklama anında butonda dönen gösterge görünür (G18'de eklendi)

### Genel Durum & Öğrenci Kayıt (yönetici / öğretmen / muhasebe)

- [ ] [Kontrol Paneli (/)] → [Duyurular kartı > Tümünü Gör] tıkla → beklenen: /announcements sayfasına gider
- [ ] [Kontrol Paneli (/)] → [Geciken Fatura istatistik kartı (owner/admin/muhasebe, geciken fatura varsa)] tıkla → beklenen: /fees sayfasına gider
- [ ] [Kontrol Paneli (/)] → [Öğretmen kısayolları] gözle → beklenen: 'Yoklama Al' ve 'Günlük Rapor Yaz' kısayol butonları G18'de kullanıcı kararıyla KALDIRILDI — panelde görünmemeli; erişim sol menüdeki Yoklama / Günlük Rapor bağlantılarından
- [ ] [Kontrol Paneli (/)] → [Raporsuz sınıf uyarı kartı > Rapor Ekle (owner/admin, raporsuz sınıf varsa)] tıkla → beklenen: /reports/new sayfasına gider
- [ ] [Kontrol Paneli (/)] → [Abonelik uyarı şeridi] gözle → beklenen: Şerit yalnız bilgi metni gösterir; 'Aboneliği Görüntüle' bağlantısı G18'de KALDIRILDI (bkz. kabuk bölümündeki aynı madde)
- [ ] [Öğrenciler Listesi (/children)] → [Öğrenci Ekle (üst aksiyon veya boş-durum)] tıkla → beklenen: /children/new sayfasına gider
- [ ] [Öğrenciler Listesi (/children)] → [Sınıf / Durum filtre seçicileri] tıkla → beklenen: Liste seçilen filtreye göre daralır; filtre değişirken önceki liste ekranda kalır (iskelet tekrar görünmez)
- [ ] [Öğrenciler Listesi (/children)] → [Daha Fazla Yükle] tıkla → beklenen: Sonraki sayfa satırları listeye eklenir; yüklenirken butonda spinner görünür
- [ ] [Öğrenci Formu (/children/new)] → [Kaydet] tıkla → beklenen: Başarı toastu görünür ve /children/:id detay sayfasına yönlenir
- [ ] [Öğrenci Formu] → [Veli Ekle / Kaldır] tıkla → beklenen: Satır formda anında eklenir/kaldırılır; Kaydet'e basılmadan hiçbir sunucu isteği atılmaz
- [ ] [Öğrenci Formu — KVKK kartı] → [Fotoğraf Yükle] tıkla → beklenen: Yalnız fotoğraf KVKK onay kutusu işaretliyken aktif; yükleme başarılı toastu görünür ve önizleme güncellenir
- [ ] [Öğrenci Formu — KVKK kartı] → [Sağlık Verisi Rızası kutusu] tıkla → beklenen: İşaretlenince/kaldırılınca ANINDA (Kaydet'i beklemeden) toast görünür, Sağlık kartındaki alanlar rızaya göre aktif/pasif olur
- [ ] [Öğrenci Formu — Sağlık kartı] → [Kaydet (sağlık profili)] tıkla → beklenen: Başarı toastu görünür; hata olursa kartın üstünde kırmızı bir hata bandı görünür (toast DEĞİL)
- [ ] [Öğrenci Detayı (/children/:childId)] → [Düzenle / Sil] tıkla → beklenen: Düzenle /children/:id/edit'e gider; Sil onay diyaloğu açar, onaylayınca listeye döner
- [ ] [Öğrenci Detayı — Veliler sekmesi] → [Davet Et (e-postası olan, portala bağlı olmayan veli)] tıkla → beklenen: Link panoya kopyalanır + başarı toast'u görünür ve rozet 'Davet Bekliyor'a döner; pano izni reddedilirse kırmızı 'kopyalanamadı' toast'u görünür ve rozet YİNE güncellenir (G18'de düzeltildi — sessiz yutma kalktı)
- [ ] [Öğrenci Detayı — Veliler sekmesi (Kişiler bölümü)] → [Kişi Ekle / Düzenle / Kaldır / Onayla / Reddet] tıkla → beklenen: Her biri ilgili diyaloğu açar; kaydedince liste anında tazelenir ve başarı toastu görünür
- [ ] [Öğrenci Detayı — Raporlar sekmesi] → [Rapor satırı (kart)] tıkla → beklenen: /reports/:childId/:date sayfasına gider
- [ ] [Öğrenciler Listesi — Muhasebe rolü (/children)] → [Tekrar Dene (hata durumunda)] tıkla → beklenen: Liste yeniden yüklenir; bu görünümde detay linki ve Öğrenci Ekle butonu hiç YOK (tasarım gereği)
- [ ] [Öğrenci Detayı] → [Resmî Yazı] tıkla → beklenen: Modal açılır (modal içeriği bu denetimin kapsamı dışında — features/official-letter dosyası okunmadı, ayrıca test edilmeli)

### Şubeler & Personel & İzin & Servis (yönetici)

- [ ] [Şube & Öğretmenler (/classes)] → [Yeni Sınıf] tıkla → beklenen: Sınıf oluşturma dialogu boş formla açılır
- [ ] [Şube & Öğretmenler (/classes)] → [Sınıf Ekle (boş durum eylemi)] tıkla → beklenen: Yeni Sınıf ile aynı oluşturma dialogu açılır
- [ ] [Şube & Öğretmenler (/classes)] → [Tekrar dene (hata durumunda)] tıkla → beklenen: Sorgu yeniden denenir; başarılıysa kart listesi görünür
- [ ] [Şube & Öğretmenler (/classes)] → [Sınıf kartı] tıkla → beklenen: /classes/:classId sayfasına gider
- [ ] [Şube & Öğretmenler (/classes)] → [Sınıf formu Kaydet (Yeni Sınıf dialogu)] tıkla → beklenen: Başarı toastu görünür, dialog kapanır, yeni sınıf kartı listede görünür
- [ ] [Şube Detayı (/classes/:classId)] → [Düzenle] tıkla → beklenen: Düzenleme dialogu mevcut sınıf değerleriyle açılır
- [ ] [Şube Detayı (/classes/:classId)] → [Sınıfı Sil → Sil (onay)] tıkla → beklenen: Onay dialogu açılır; onaylanınca sınıf silinir, /classes'a yönlendirilir, başarı toastu görünür
- [ ] [Şube Detayı (/classes/:classId)] → [Öğretmen seç + Ata] tıkla → beklenen: Seçilen öğretmen atanır; hem bu sayfada hem /classes liste kartında öğretmen adı güncellenir
- [ ] [Şube Detayı (/classes/:classId)] → [Kaldır (öğretmen satırı)] tıkla → beklenen: Öğretmen listeden kaldırılır, buton geçici yükleniyor göstergesi gösterir
- [ ] [Şube Detayı (/classes/:classId)] → [Öğrenci Ekle] tıkla → beklenen: /children/new sayfasına gider, sınıf alanı önceden seçili gelir
- [ ] [Personel & Vardiya (/staff)] → [Tekrar dene] tıkla → beklenen: Personel sorgusu yeniden denenir
- [ ] [Personel & Vardiya (/staff)] → [Personel Ekle (form Kaydet)] tıkla → beklenen: Başarı bandı görünür, form temizlenir, liste güncellenir
- [ ] [Personel & Vardiya (/staff)] → [Öğretmenleri Personele Aktar] tıkla → beklenen: Başarı bandında aktarılan kişi sayısı görünür, liste güncellenir
- [ ] [Personel & Vardiya (/staff)] → [Genişlet/Daralt (chevron ikonu)] tıkla → beklenen: Personel satırında 5-günlük vardiya grid'i açılır/kapanır
- [ ] [Personel & Vardiya (/staff)] → [Arşivle → Sil (onay)] tıkla → beklenen: Onay dialogu açılır; onaylanınca personel pasif duruma geçer
- [ ] [Personel & Vardiya (/staff)] → [Aktif Et] tıkla → beklenen: Personel aktif duruma geçer, başarı toastu görünür
- [ ] [Personel & Vardiya (/staff)] → [Vardiyayı Kaydet] tıkla → beklenen: Başarı toastu görünür, vardiya paneli kapanır
- [ ] [Personel & Vardiya (/staff)] → [Bugün İzinli Personel kartı (buton yok, gözlem)] tıkla → beklenen: İzinli personel listelenir; sorgu hata verirse 'yüklenemedi' metni görünür (boş durumla karıştırılmaz)
- [ ] [İzin Yönetimi (/leave)] → [Tekrar dene] tıkla → beklenen: Personel ve izin sorguları birlikte yeniden denenir
- [ ] [İzin Yönetimi (/leave)] → [Talep Oluştur] tıkla → beklenen: Başarı toastu görünür, form sıfırlanır, izin listesi güncellenir
- [ ] [İzin Yönetimi (/leave)] → [Durum sekmeleri (Tümü/Bekliyor/Onaylandı/Reddedildi)] tıkla → beklenen: Liste seçilen duruma göre filtrelenir
- [ ] [İzin Yönetimi (/leave)] → [Onayla] tıkla → beklenen: Talep onaylanır, başarı toastu görünür, liste güncellenir
- [ ] [İzin Yönetimi (/leave)] → [Reddet → (not gir) → Reddet (dialog içi)] tıkla → beklenen: Not boşken buton devre dışı; not girilince aktifleşir, onaylanınca talep reddedilir
- [ ] [Servis & Taşıma (/transport)] → [Tekrar dene] tıkla → beklenen: Üç sorgu (rota/çocuk/sayım) birlikte yeniden denenir
- [ ] [Servis & Taşıma (/transport)] → [Güzergah Ekle (form Kaydet)] tıkla → beklenen: Başarı toastu görünür, form sıfırlanır, güzergah listesi güncellenir
- [ ] [Servis & Taşıma (/transport)] → [Şoför seç (Select)] tıkla → beklenen: Şoförün telefonu varsa telefon alanı otomatik dolar
- [ ] [Servis & Taşıma (/transport)] → [Genişlet/Daralt (chevron ikonu)] tıkla → beklenen: Güzergah satırında öğrenci atama paneli açılır/kapanır
- [ ] [Servis & Taşıma (/transport)] → [Aktifleştir/Pasifleştir] tıkla → beklenen: Durum rozeti değişir, başarı toastu görünür
- [ ] [Servis & Taşıma (/transport)] → [Sil → Sil (onay)] tıkla → beklenen: Onay dialogu açılır; onaylanınca güzergah silinir
- [ ] [Servis & Taşıma (/transport)] → [Ata (arama sonucu öğrenci)] tıkla → beklenen: Öğrenci güzergaha atanır, atanmış listede görünür, sayaç artar
- [ ] [Servis & Taşıma (/transport)] → [Çıkar (atanmış öğrenci)] tıkla → beklenen: Öğrenci güzergahtan çıkarılır, atanmış listeden kalkar, sayaç azalır

### Yoklama & Günlük Rapor (öğretmen / yönetici)

- [ ] [Yoklama (/attendance)] → [Sınıf Select + Tarih DatePicker] tıkla → beklenen: Sınıf/tarih değişince liste ve özet çipleri (Geldi/Gelmedi/Geç/İzinli/İşaretsiz) güncellenir; tek sınıf varsa otomatik seçili gelir
- [ ] [Yoklama (/attendance)] → [Satırdaki Geldi/Gelmedi/Geç/İzinli toggle] tıkla → beklenen: Dokununca anında o segment vurgulanır, özet çipleri güncellenir; ağ hatası olursa eski değere geri döner ve hata toast'u çıkar
- [ ] [Yoklama (/attendance)] → [Tümünü Geldi] tıkla → beklenen: İşaretsiz tüm satırlar 'Geldi' olur, başarı toast'u çıkar, sonra buton (işaretsiz kalmayınca) devre dışı kalır
- [ ] [Yoklama (/attendance)] → [Detay] tıkla → beklenen: İşaretsiz satırda buton devre dışı; işaretliyse sağdan panel açılır, Kaydet ile veli/saat/not kaydedilip panel kapanır
- [ ] [Yoklama (/attendance)] → [Geçmiş] tıkla → beklenen: /attendance/history sayfasına gider
- [ ] [Yoklama (/attendance)] → [Bekleyen Mazeretler paneli aç/kapat] tıkla → beklenen: Panel daralır/genişler, ok ikonu yön değiştirir, aria-expanded doğru güncellenir
- [ ] [Yoklama (/attendance)] → [Mazeret Onayla] tıkla → beklenen: Talep listeden kalkar, başarı toast'u çıkar, ilgili çocuğun günlük satırı 'İzinli' olarak güncellenir
- [ ] [Yoklama (/attendance)] → [Mazeret Reddet] tıkla → beklenen: Diyalog açılır; not boşken onay butonu devre dışı, not girilince aktifleşir ve reddedilince talep listeden kalkar
- [ ] [Yoklama (/attendance)] → [Mazeret Görüntüle (ekli belge)] tıkla → beklenen: Belge yeni sekmede açılır; belge yoksa buton hiç görünmez
- [ ] [Yoklama Geçmişi (/attendance/history)] → [Sınıf Select + Tarih DatePicker] tıkla → beklenen: Salt-okunur liste (ad, durum rozeti, geliş/çıkış saati, teslim alan veli, not) yüklenir; toggle/Detay YOK
- [ ] [Yoklama Geçmişi (/attendance/history)] → [Bugünkü Yoklama] tıkla → beklenen: /attendance sayfasına gider
- [ ] [Günlük Rapor Oluştur (/reports/new)] → [Duygu durumu ikonları (😊🙂😢🤒)] tıkla → beklenen: Tıklanan ikon outline ile vurgulanır, diğerleri söner
- [ ] [Günlük Rapor Oluştur (/reports/new)] → [Öğün Select (Kahvaltı/Öğle/İkindi)] tıkla → beklenen: Seçilen seviye (Hepsi/Biraz/Hiç) kartta görünür kalır
- [ ] [Günlük Rapor Oluştur (/reports/new)] → [Fotoğraf Ekle] tıkla → beklenen: Dosya seçilince küçük resim listeye eklenir, başarı toast'u çıkar; 3. fotoğraftan sonra buton devre dışı kalır
- [ ] [Günlük Rapor Oluştur (/reports/new)] → [Kaldır (fotoğraf)] tıkla → beklenen: İlgili küçük resim listeden kaldırılır (sunucudan silme yok, yalnız yerel liste)
- [ ] [Günlük Rapor Oluştur (/reports/new)] → [Bu Değerleri Tüm Sınıfa Uygula] tıkla → beklenen: Diğer kartlarda öğün/uyku/tuvalet sayısı/etkinlik alanları kaynak kartla aynı değeri alır; ruh hali/not/foto DEĞİŞMEZ, başarı toast'u çıkar
- [ ] [Günlük Rapor Oluştur (/reports/new)] → [Taslak Kaydet / Kaydet ve Yayınla] tıkla → beklenen: Tıklanan işlem için toast çıkar; her iki buton da kısa süre spinner gösterip devre dışı kalır (aynı mutasyonu paylaşırlar), rozet Taslak/Yayınlandı olarak güncellenir
- [ ] [Günlük Rapor Görüntüleme (/reports/:childId/:date)] → [Tekrar Dene (hata durumunda)] tıkla → beklenen: Sorgu yeniden denenir, başarılıysa rapor içeriği görünür

### Duyurular & Mesaj Merkezi & Eğitim Takvimi (yönetici / öğretmen)

- [ ] [Duyurular (/announcements) — Pano] → [Yeni Duyuru (liste doluyken üstte VE liste boşken ortada)] tıkla → beklenen: Oluştur sekmesine geçilir, boş form görünür
- [ ] [Duyurular (/announcements) — Sekme çubuğu] → [Oluştur sekmesi] tıkla → beklenen: Aynı Oluştur formu görünür (üstteki Yeni Duyuru butonuyla aynı sonuç)
- [ ] [Duyurular (/announcements) — Oluştur] → [Yayınla] tıkla → beklenen: 'Duyuru yayınlandı.' toast'u çıkar, Pano sekmesine dönülür, yeni duyuru listenin başında görünür
- [ ] [Duyurular (/announcements) — Oluştur] → [Hedef kitle = Sınıflar iken boş bırakıp Yayınla] tıkla → beklenen: Sınıf seçilmeden gönderim reddedilir, alan altında doğrulama hatası görünür
- [ ] [Duyurular (/announcements) — Pano] → [İncele / Yazdır (bir duyuru satırında)] tıkla → beklenen: İncele sekmesine geçilir, o duyurunun A4 önizlemesi görünür
- [ ] [Duyurular (/announcements) — İncele] → [Yazdır] tıkla → beklenen: Tarayıcı yazdırma diyaloğu açılır
- [ ] [Duyurular (/announcements) — İncele] → [Resmi Yazı / Pano Duyurusu geçişi] tıkla → beklenen: Önizleme stili (resmi antetli / pano-vurgulu) değişir
- [ ] [Duyurular (/announcements) — Pano] → [Duyuruyu Sil (yetkili satırda)] tıkla → beklenen: Onay diyaloğu açılır; Sil'e basınca 'Duyuru silindi.' toast'u ve liste güncellenir
- [ ] [Duyurular (/announcements) — Oluştur (Şablon Kütüphanesi)] → [Hazır şablon kartı] tıkla → beklenen: Form boşsa direkt doldurur; doluysa 'Formun üzerine yazılsın mı?' onayı çıkar
- [ ] [Duyurular (/announcements) — Oluştur (Kayıtlı Şablonlarım)] → [Şablon olarak kaydet] tıkla → beklenen: Ad/kategori diyaloğu açılır; kaydedince 'Şablon kaydedildi.' toast'u ve listeye eklenir
- [ ] [Duyurular (/announcements) — Oluştur (Kayıtlı Şablonlarım)] → [Sil (kayıtlı şablon)] tıkla → beklenen: Onay diyaloğu; onaylayınca 'Şablon silindi.' toast'u
- [ ] [Duyurular (/announcements)] → [Toplu İletişim / Analitik sekmeleri] tıkla → beklenen: 'Yakında' kartı (çekiç ikonu + açıklama) görünür, hata vermez
- [ ] [Duyurular (/announcements) — Pano] → [Arama kutusu + Hedef kitle filtresi] tıkla → beklenen: Liste yalnız eşleşen duyurularla filtrelenir
- [ ] [Mesaj Merkezi (/messages)] → [(sayfa açılışı)] tıkla → beklenen: Son 100 mesaj, rol rozeti + çocuk adı + gönderen adı + zaman ile listelenir
- [ ] [Mesaj Merkezi (/messages)] → [Tekrar dene (hata durumunda)] tıkla → beklenen: Sorgular yeniden denenir, başarılıysa liste görünür
- [ ] [Mesaj Merkezi (/messages)] → [(başka kullanıcıdan yeni mesaj)] tıkla → beklenen: Realtime ile liste otomatik güncellenir (en geç 30 sn içinde)
- [ ] [Eğitim Takvimi (/calendar)] → [Yeni Etkinlik (üstte) / Etkinlik Ekle (liste boşken)] tıkla → beklenen: Liste BOŞKEN yalnız boş-durumdaki 'Etkinlik Ekle' görünür (üst buton gizli — G18'de düzeltildi); liste doluyken yalnız üstteki 'Yeni Etkinlik' görünür; ikisi de aynı diyaloğu açar
- [ ] [Eğitim Takvimi (/calendar)] → [Etkinlik diyaloğu — Kaydet] tıkla → beklenen: 'Etkinlik oluşturuldu./güncellendi.' toast'u, liste güncellenir, diyalog kapanır
- [ ] [Eğitim Takvimi (/calendar)] → [Düzenle (okul kaynaklı etkinlikte)] tıkla → beklenen: Diyalog önceden dolu değerlerle açılır; MEB kaynaklı etkinlikte bu buton HİÇ görünmemeli
- [ ] [Eğitim Takvimi (/calendar)] → [Sil (bir etkinlikte)] tıkla → beklenen: Onay diyaloğu; onaylayınca 'Etkinlik silindi.' toast'u
- [ ] [Eğitim Takvimi (/calendar) — MEB paneli] → [Aktar (tekli kayıt)] tıkla → beklenen: Kayıt 'Takvimde' rozetine döner, sol listede görünür
- [ ] [Eğitim Takvimi (/calendar) — MEB paneli] → [Tümünü Aktar] tıkla → beklenen: Kalan tüm MEB kayıtları sırayla aktarılır; buton yükleniyor gösterir, bitince (kalan yoksa) devre dışı kalır
- [ ] [Eğitim Takvimi (/calendar)] → [(sayfa ilk açılış, 14 gün içi etkinlik varsa)] tıkla → beklenen: Günün Hatırlatıcısı diyaloğu otomatik açılır; Anladım'a basınca kapanır; aynı gün tekrar otomatik açılmaz
- [ ] [Eğitim Takvimi (/calendar)] → [Hatırlatıcı (N) butonu] tıkla → beklenen: Aynı hatırlatıcı diyaloğu manuel olarak tekrar açılabilir
- [ ] [Eğitim Takvimi (/calendar)] → [teacher rolüyle sayfa] tıkla → beklenen: Ekle/Düzenle/Sil/MEB-Aktar butonları hiç görünmez, yalnız görüntüleme
- [ ] [Eğitim Takvimi (/calendar)] → [parent veya accounting rolüyle sayfa] tıkla → beklenen: 'Bu sayfayı görme yetkin yok' boş durumu görünür

### Aidat & Gelir-Gider & Hatırlatma (muhasebe / yönetici)

- [ ] [Aidat Yönetimi (/fees)] → [Planlar (üst aksiyon)] tıkla → beklenen: /fees/plans sayfasına gider, aidat planları listesi görünür
- [ ] [Aidat Yönetimi (/fees)] → [Fatura Üret] tıkla → beklenen: Dialog açılır; plan+tarih+sınıf+çocuk seçilip 'Fatura Üret' tıklanınca başarı toastu, dialog kapanır, liste yenilenir
- [ ] [Aidat Yönetimi (/fees)] → [Satır: Tahsilat Gir] tıkla → beklenen: Sağdan Sheet açılır (yalnız pending/overdue/partial faturalarda aktif; paid/cancelled'da buton gri/disabled)
- [ ] [Aidat Yönetimi (/fees)] → [Satır: İptal (yalnız pending)] tıkla → beklenen: Onay dialogu açılır; onaylayınca fatura iptal edilir, toast görünür, liste yenilenir, satırdaki İptal butonu kaybolur
- [ ] [Aidat Yönetimi (/fees)] → [Satır: Resmî Yazı (ikon)] tıkla → beklenen: İlgili çocuk için aidat makbuzu modalı açılır
- [ ] [Aidat Yönetimi (/fees)] → [Daha Fazla Yükle] tıkla → beklenen: Tıklanınca buton yüklenme göstergesine döner, sonraki sayfa satırları listeye eklenir
- [ ] [Aidat Planları (/fees/plans)] → [Yeni Plan / boş-durum Plan Ekle] tıkla → beklenen: Dialog açılır, kaydedilince toast + liste yenilenir + dialog kapanır
- [ ] [Aidat Planları (/fees/plans)] → [Satır: Düzenle] tıkla → beklenen: Dialog seçilen planın mevcut değerleriyle açılır, kaydedilince güncellenir
- [ ] [Gelir-Gider Analizi (/finance/analytics)] → [Gider Kaydını Ekle (form gönder)] tıkla → beklenen: Toast görünür, form sıfırlanır, istatistik+grafik+liste güncellenir
- [ ] [Gelir-Gider Analizi (/finance/analytics)] → [Satır: Gider kaydını sil (çöp kutusu ikonu)] tıkla → beklenen: Onay dialogu açılır, onaylanınca satır listeden kalkar, istatistikler güncellenir
- [ ] [Manuel Hatırlatma (/reminders/manual)] → [Sol panel: gecikmiş çocuk kartı] tıkla → beklenen: Kart seçili görünür (aria-current), sağ panelde o çocuğun taslak paneli açılır
- [ ] [Manuel Hatırlatma (/reminders/manual)] → [Ton seçimi (Nazik/Kurumsal/Acil)] tıkla → beklenen: Seçili ton vurgulanır (basılı görünür)
- [ ] [Manuel Hatırlatma (/reminders/manual)] → [AI ile Taslak Üret] tıkla → beklenen: Buton devre dışı+dönen ikon+'Taslak hazırlanıyor…' yazısı, sonra editör metinle dolar, kalan hak sayısı görünür
- [ ] [Manuel Hatırlatma (/reminders/manual)] → [Kopyala] tıkla → beklenen: Panoya kopyalanır ve başarı toastu görünür; izin reddinde kırmızı 'kopyalanamadı' toast'u görünür, iletişim logu YAZILMAZ (G18'de düzeltildi)
- [ ] [Manuel Hatırlatma (/reminders/manual)] → [Yazdır / PDF] tıkla → beklenen: Tarayıcı yazdırma diyaloğu açılır
- [ ] [Manuel Hatırlatma (/reminders/manual)] → [SMS / WhatsApp (Yakında)] tıkla → beklenen: Her ikisi de gri/disabled, 'Yakında' rozeti taşır, tıklamaya tepki vermez

### Kura & AI Asistan & Evrak Takibi (yönetici)

- [ ] [Kura Başvuruları (/lottery/applications)] → [Yeni Başvuru (üstteki aksiyon)] tıkla → beklenen: Başvuru Ekle dialogu boş formla açılır
- [ ] [Kura Başvuruları (/lottery/applications)] → [Düzenle (satır)] tıkla → beklenen: Aynı dialog, seçilen başvurunun mevcut bilgileriyle dolu açılır
- [ ] [Kura Başvuruları (/lottery/applications)] → [Geri Çek (satır)] tıkla → beklenen: Onay dialogu açılır; onaylanınca satır 'Geri Çekildi' durumuna geçer ve başarı toast'ı görünür
- [ ] [Kura Başvuruları (/lottery/applications)] → [Daha Fazla Yükle] tıkla → beklenen: Buton kısa süre yükleniyor göstergesine geçer, sonraki 25 kayıt listeye eklenir
- [ ] [Kura Başvuruları (/lottery/applications)] → [Filtreleri Temizle] tıkla → beklenen: Durum/arama filtreleri sıfırlanır, tam liste geri gelir
- [ ] [Kura Çekimi (/lottery/draw)] → [Kura Oluştur] tıkla → beklenen: Kura Oluştur dialogu açılır
- [ ] [Kura Çekimi (/lottery/draw)] → [Kilitle ve Çek] tıkla → beklenen: Geri dönüşsüzlük uyarılı onay dialogu açılır; onaylanınca kura kilitlenir, Çekim Sonucu kartı belirir, satır 'Çekildi' olur
- [ ] [Kura Çekimi (/lottery/draw)] → [Sonuçlara Git (satır ve özet kart)] tıkla → beklenen: /lottery/results?period=...&kuraId=... adresine gider; aynı kura için iki farklı buton aynı sayfayı açar (bkz. şüpheli bulgu)
- [ ] [Kura Çekimi (/lottery/draw)] → [Bilgileri Kopyala] tıkla → beklenen: Doğrulama kodu/tohum bilgileri panoya kopyalanır, 'Panoya kopyalandı' toast'ı görünür; pano izni yoksa kırmızı 'kopyalanamadı' toast'u görünür (G18'de düzeltildi)
- [ ] [Kura Çekimi (/lottery/draw)] → [Doğrulama sayfasını görüntüle] tıkla → beklenen: Yeni sekmede /dogrula/<kod> sayfası açılır
- [ ] [Kura Sonuçları (/lottery/results)] → [Onayla] tıkla → beklenen: Buton yükleniyor durumuna geçer, kura 'Onaylandı' olur, ardından 'Tutanağı İndir' seçeneği belirir
- [ ] [Kura Sonuçları (/lottery/results)] → [Tutanağı İndir] tıkla → beklenen: Yeni sekmede imzalı PDF tutanak URL'i açılır
- [ ] [Kura Sonuçları (/lottery/results)] → [Kayda Dönüştür] tıkla → beklenen: Sınıfa Kaydet dialogu açılır; sınıf seçilip kaydedilince satırda 'Kayıtlı' rozeti görünür
- [ ] [AI Asistan (/assistant)] → [Kısayol çipi (Duyuru taslağı vb.)] tıkla → beklenen: Metin kutusuna kalıp metin yazılır, imleç metin kutusuna odaklanır
- [ ] [AI Asistan (/assistant)] → [Gönder] tıkla → beklenen: Kullanıcı balonu görünür, ardından 'Yanıt yazılıyor…' balonu, sonra AI yanıtı; kalan hak sayacı güncellenir
- [ ] [Evrak Takibi (/documents)] → [Satır genişlet/kapat (ok ikonu)] tıkla → beklenen: Satırın altında 8 belge türü için yükleme paneli açılır/kapanır
- [ ] [Evrak Takibi (/documents)] → [Evrak hücre toggle (Check/X)] tıkla → beklenen: İkon anında Check/X arası değişir (optimistic); ağ hatası simüle edilirse (offline) durum eski haline döner ve hata toast'ı görünür
- [ ] [Evrak Takibi (/documents)] → [Yükle / Değiştir (dosya seçici)] tıkla → beklenen: Dosya seçici açılır, seçim sonrası 'Yükleniyor…' yazısı, sonra 'Dosya yüklendi' toast'ı ve 'Görüntüle' seçeneği belirir
- [ ] [Evrak Takibi (/documents)] → [Görüntüle] tıkla → beklenen: Buton yükleniyor durumuna geçer, yeni sekmede imzalı dosya URL'i açılır
- [ ] [Evrak Takibi (/documents)] → [Tebliğ Hazırla] tıkla → beklenen: Tebligat modalı açılır, eksik belgeler ve hazır tebliğ metni gösterilir
- [ ] [Evrak Takibi (/documents)] → [Raporu Yazdır (özet kartı)] tıkla → beklenen: Yazdırma önizlemesinde yalnız toplu evrak raporu tablosu görünür, filtre/kart alanları gizlenir
- [ ] [Evrak Takibi (/documents)] → [Metin Kopyala (özet kartı)] tıkla → beklenen: Rapor metni panoya kopyalanır ve toast görünür; pano izni yoksa kırmızı 'kopyalanamadı' toast'u görünür (G18'de düzeltildi)
- [ ] [(ortak bileşen) Tebligat Modalı] → [Taslağı Kopyala] tıkla → beklenen: Metin panoya kopyalanır, 'Taslak panoya kopyalandı' toast'ı görünür; pano izni yoksa kırmızı 'kopyalanamadı' toast'u görünür, iletişim logu yazılmaz (G18'de düzeltildi)
- [ ] [(ortak bileşen) Tebligat Modalı] → [Yazdır / PDF] tıkla → beklenen: Yazdırma önizlemesinde yalnız resmi tebliğ yazısı görünür
- [ ] [(ortak bileşen) Tebligat Modalı] → [SMS / Hızlı Mesaj Şablonu] tıkla → beklenen: Buton her zaman devre dışıdır, 'Yakında' rozeti görünür, tıklanamaz
- [ ] [(ortak bileşen) Resmi Yazı Modalı] → [Belge türü seçici (3 buton)] tıkla → beklenen: Seçime göre önizleme alanı ilgili belge türünün verileriyle güncellenir
- [ ] [(ortak bileşen) Resmi Yazı Modalı] → [AI ile Üret] tıkla → beklenen: Buton devre dışı kalır, ikon döner, birkaç saniye sonra gövde metni AI paragrafıyla dolar
- [ ] [(ortak bileşen) Resmi Yazı Modalı] → [Kopyala] tıkla → beklenen: Gövde metni panoya kopyalanır, toast görünür; pano izni yoksa kırmızı 'kopyalanamadı' toast'u görünür, iletişim logu yazılmaz (G18'de düzeltildi)
- [ ] [(ortak bileşen) Resmi Yazı Modalı] → [Yazdır / PDF] tıkla → beklenen: Yazdırma önizlemesinde yalnız resmi belge (A4 gövde) görünür

### Veli Portalı (veli)

- [ ] [Veli Portalı (/portal/parent) — genel] → [Tekrar Dene (üst düzey hata durumu)] tıkla → beklenen: Çocuk listesi sorgusu hataya düşürülüp tıklanınca liste yeniden yüklenir, hata ekranı kaybolup portal içeriği görünür.
- [ ] [Veli Portalı (/portal/parent) — Çocuk Seçici (banner)] → [Çocuk seçici (Select, yalnız birden fazla çocukta görünür)] tıkla → beklenen: Farklı çocuk seçilince Künye/Karne/Aidat/İlaç/Gelişim/Mesajlar/Galeri/Servis/KVKK kartlarının tamamı seçilen çocuğun verisiyle güncellenir; localStorage'a yazılır, sayfa yenilenince seçim korunur.
- [ ] [... — Karne kartı] → [Tarih seçici (DatePicker)] tıkla → beklenen: Seçilen güne ait günlük rapor (öğün/uyku/ruh hali/yoklama rozeti) yüklenir; o gün rapor yoksa 'yayımlanmadı' boş durumu görünür.
- [ ] [... — Etkinlikler kartı] → [Tekrar Dene] tıkla → beklenen: Hata durumunda tıklanınca yaklaşan etkinlik listesi yeniden yüklenir.
- [ ] [... — Galeri kartı] → [Görsel/video kare (grid öğesi)] tıkla → beklenen: Tıklanınca lightbox diyaloğu açılır, foto büyür/video oynatılabilir; Escape ile kapanır, odak diyalog içinde tuzaklanır.
- [ ] [... — Gelişim kartı] → [Görüntüle / Kapat] tıkla → beklenen: Tıklanınca rapor gövdesi açılır, buton metni 'Kapat'a döner; tekrar tıklayınca kapanır.
- [ ] [... — Gelişim kartı] → [Yazdır] tıkla → beklenen: Yeni bir pencere açılır, yazdırma diyaloğu (window.print) tetiklenir; popup engelliyse sessizce hiçbir şey olmaz.
- [ ] [... — Mazeret Bildir kartı] → [Belge Ekle] tıkla → beklenen: Dosya seçilince yüklenir, buton metni geçici 'Yükleniyor...' olur, ardından 'Eklendi' rozeti belirir ve buton 'Değiştir'e döner.
- [ ] [... — Mazeret Bildir kartı] → [Talep Gönder] tıkla → beklenen: Form gönderilince başarı toastu görünür, form bugüne sıfırlanır, 'Taleplerim' listesine yeni satır eklenir.
- [ ] [... — Acil Kişiler kartı] → [Öner Gönder] tıkla → beklenen: Form gönderilince başarı toastu görünür, form sıfırlanır, 'Taleplerim' listesinde yeni öneri görünür.
- [ ] [... — Servis Bilgisi kartı] → [Tekrar Dene] tıkla → beklenen: Hata durumunda tıklanınca servis/rota bilgisi yeniden yüklenir.
- [ ] [... — KVKK (Verilerim) kartı] → [Veri Paketini İndir] tıkla → beklenen: Tarayıcı 'veri-paketi-YYYY-MM-DD.json' dosyasını indirir; indirme sırasında buton loading gösterir.
- [ ] [... — KVKK (Verilerim) kartı] → [Talep Gönder (silme/düzeltme)] tıkla → beklenen: Gönderilince başarı toastu görünür, form yerine 'bekleyen talep' bandı görünür hale gelir.
- [ ] [... — Mesajlar kartı] → [Gönder] tıkla → beklenen: Mesaj balon olarak akışa eklenir, giriş kutusu temizlenir, karakter sayacı sıfırlanır; sınıf/öğretmen atanmamış çocukta form yerine uyarı bandı görünür ve Gönder gizli/devre dışıdır.
- [ ] [... — Okul İletişim kartı] → [Telefon numarası (tel: bağlantısı)] tıkla → beklenen: Tıklanınca cihazın arama uygulaması açılır; okulun telefonu VE adresi ikisi de boşsa kart hiç görünmez.

### Öğretmen Portalı & Sağlık (öğretmen / yönetici)

- [ ] [Öğretmen Portalı (/portal/teacher) — Mesajlar sekmesi] → [Konuşma satırı seç (soldaki liste)] tıkla → beklenen: Sağ panelde seçili öğrencinin mesaj akışı yüklenir; teacher rolündeyse okunmamış rozeti sıfırlanır, owner/admin'de sıfırlanmaz
- [ ] [Öğretmen Portalı (/portal/teacher) — Mesajlar sekmesi] → [Gönder (mesaj metni + Gönder butonu)] tıkla → beklenen: Yeni mesaj balonu sağda görünür, karakter sayacı sıfırlanır, konuşma listesindeki son-mesaj önizlemesi güncellenir
- [ ] [Öğretmen Portalı (/portal/teacher) — Mesajlar sekmesi] → [Mesaj Merkezi linki (yalnız owner/admin salt-okunur bandında)] tıkla → beklenen: /messages sayfasına gider
- [ ] [Öğretmen Portalı (/portal/teacher) — Galeri sekmesi] → [Sınıf seç (Select, birden fazla sınıf varsa)] tıkla → beklenen: Seçilen sınıfın yükleme kartı ve galerisi görünür
- [ ] [Öğretmen Portalı (/portal/teacher) — Galeri sekmesi] → [Dosya seç + Paylaş] tıkla → beklenen: Yeşil başarı bandı 4sn görünür, galeri listesine yeni öğe eklenir, form sıfırlanır
- [ ] [Öğretmen Portalı (/portal/teacher) — Galeri sekmesi] → [Sil (galeri kartı, yalnız kendi yüklediği ya da owner/admin)] tıkla → beklenen: Onay diyaloğu açılır; onaylanınca öğe listeden kalkar
- [ ] [Öğretmen Portalı (/portal/teacher) — Yoklama sekmesi] → [Yoklama ekranına git] tıkla → beklenen: /attendance sayfasına gider
- [ ] [Öğretmen Portalı (/portal/teacher) — İlaç Takibi sekmesi] → [Öğrenci satırı (accordion aç/kapa)] tıkla → beklenen: Form alanları açılır/kapanır, ok ikonu 180° döner
- [ ] [Öğretmen Portalı (/portal/teacher) — İlaç Takibi sekmesi] → [Ver (ilaç kaydet)] tıkla → beklenen: Yeşil başarı bandı 4sn görünür, Bugünkü Kayıtlar listesine yeni satır eklenir, form temizlenir
- [ ] [Öğretmen Portalı (/portal/teacher) — Gelişim Raporu (AI) sekmesi] → [AI ile Oluştur] tıkla → beklenen: Buton 'Oluşturuluyor...' metnine döner, kısa sürede editör AI taslağıyla dolar, kalan hak sayısı görünür
- [ ] [Öğretmen Portalı (/portal/teacher) — Gelişim Raporu (AI) sekmesi] → [Taslağı Kaydet] tıkla → beklenen: Yeşil 'kaydedildi' bandı görünür, Geçmiş Raporlar listesi Taslak rozetiyle güncellenir
- [ ] [Öğretmen Portalı (/portal/teacher) — Gelişim Raporu (AI) sekmesi] → [Yayınla] tıkla → beklenen: Onay diyaloğu açılır; onaylayınca rapor 'Yayınlandı' rozetine döner, editör temizlenir
- [ ] [Öğretmen Portalı (/portal/teacher) — Gelişim Raporu (AI) sekmesi] → [Düzenle / Görüntüle (Geçmiş Raporlar satırı)] tıkla → beklenen: Düzenle yalnız taslaklarda görünür ve formu doldurur; Görüntüle yalnız yayınlananlarda görünür ve salt-okunur önizleme açar
- [ ] [Sağlık & Özel Durum (/health)] → [Tekrar dene (hata durumu)] tıkla → beklenen: Sorgu yeniden dener, başarılı olunca istatistik+tablo görünür
- [ ] [Sağlık & Özel Durum (/health)] → [(ikon: Edit3) satır düzenle (yalnız canManage)] tıkla → beklenen: Sağlık profili modalı açılır; kaydedince başarı toastı görünür, tablo güncellenir
- [ ] [Sağlık & Özel Durum (/health)] → [(ikon: Printer) satır yazdır] tıkla → beklenen: Tarayıcı yazdırma diyaloğu açılır; AYNI satıra art arda tıklandığında HER SEFERİNDE yeniden açılır (G18'de düzeltildi)
- [ ] [Sağlık & Özel Durum (/health)] → [Yemekhane & Revir Yazdır (üst kart)] tıkla → beklenen: Her tıklamada tarayıcı yazdırma diyaloğu açılır (senkron window.print, tekrarlama sorunu yok)
- [ ] [Sağlık & Özel Durum (/health)] → [(ikon: FileText) satır Resmî Yazı] tıkla → beklenen: Resmî yazı modalı açılır, tür alanı 'Sağlık Bilgisi' önceden seçili gelir
- [ ] [Sağlık & Özel Durum (/health)] → [Arama/Şube/Grup/Durum filtreleri] tıkla → beklenen: Tablo satırları filtrelenir; üstteki 4 istatistik kartı ve şube özeti DEĞİŞMEZ (tüm roster üzerinden hesaplanır)

### Ortak UI bileşenleri & /dev/showcase (yalnız geliştirme)

- [ ] [(dev) Showcase (/dev/showcase, yalnız DEV modunda)] → [Tüm bölümlerdeki butonlar/kontroller (varyant matrisi, form, katmanlar, veri…] tıkla → beklenen: Her bölüm token'lara uygun render olur; Dialog/Sheet/ConfirmDialog/DropdownMenu/Tooltip/Toast beklendiği gibi açılıp kapanır; DatePicker/Select/Checkbox/Radio/Switch/Tabs durumları doğru değişir. ÖZELLİKLE şu 6 buton test edilmeli — tıklandığında 'Bu bir örnek buton…' bilgi toast'u görünmeli (G18'de bağlandı; öncesinde tepkisizdiler): Grup 2'de 'Detay' (Card) ve 'Yeni Kayıt' (PageHeader); Grup 3'te 'Öğrenci Ekle' (EmptyState bölümü) ve 'Öğrenci Ekle' (DataTable boş durum örneği) ve 'Düzenle' (DataTable satır eylemi); Katmanlar bölümünde Dialog içindeki 'Kaydet'.

## Yöntem notları

- KIRIK_ROTA denetimi `apps/web/src/routes/router.tsx`'ten çıkarılan 46 rotalık geçerli listeye karşı yapıldı; **kırık rota bulunmadı**. TANIMSIZ ve BOS/TODO kategorilerinde de bulgu yok.
- Radix trigger'ları (`DialogTrigger`, `DropdownMenuTrigger` vb.), `type="submit"` butonları ve `asChild <Link>` sarmaları OLU sayılmadı — davranışları context/form/router üzerinden gelir; doğrulayıcılar bu yanlış-pozitifleri özellikle denetledi.
- Aidat satırındaki "Resmî Yazı" butonunun açtığı `resmi-yazi-modal.tsx`, Kura & Evrak grubunda ayrıca denetlendi (bkz. S13 — modaldaki Kopyala aynı pano desenini taşıyor).
- `/dev/showcase` yalnız geliştirmede derlenir (`import.meta.env.DEV`); oradaki 6 ölü demo butonu canlıyı etkilemez, bu yüzden Düşük önemdedir.
- Ham ajan çıktıları (433 satır, doğrulama gerekçeleriyle) oturum çalışma alanında saklandı; rapora tekilleştirilmiş hali girdi.

## Kabul kriterleri

- [x] Dört rolün ekranları tarandı (yönetici, öğretmen, muhasebe, veli — §1.1–§1.11)
- [x] "Gereksiz olabilir" bölümünde her madde SORU olarak yazıldı, karar değil (§3)
- [x] Elle test listesi kopyalanıp kullanılabilir durumda (§4)
- [x] Hiçbir kaynak dosya değişmedi (yalnız bu rapor eklendi)
