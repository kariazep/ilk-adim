# Y4-9c — Davet ve giriş: Hesaplar ve Davetler, davet kabul ekranı, veli daveti, giriş rol kartları, rol rozeti (paket kartı)

> **DURUM: ONAYLI 2026-11-29 — kullanıcı "Onaylıyorum" (dört paket, silme listesi 17 dosya, kabul ölçütleri, F1–F11;
> F11 önceden onaylı istisna dahil).**
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — lider Fable 5.2 (efor `high`) kod yazmaz; her paket ayrı bir Opus 5.5 alt
> oturumudur (`start_session`, `user_asked`, `fresh`, `wake_when_done`; `use_worktree` yok — aynı klasör, `dev` dalı).
> Aşama planı: `docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md` (Y4-9 satırı). Tasarım:
> `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` ("Rol" ve "Kaldırılanlar" paragrafları; K-YW-13:
> "personel / veliler yalnız KAYIT — hesap / davet yok").

**Hedef:** Uygulamada davet diye bir şey kalmaz. Personel ve veli hesabı açtıran her ekran parçası (Hesaplar ve
Davetler sayfası, davet kabul ekranı, "Portala davet et", kurulumdaki davet adımı), giriş ekranındaki rol kartları ve
menüdeki rol rozeti silinir. Giriş ekranı tek form olur.

**Yaklaşım:** Önce yönlendirici ve ayar dizini temizlenir (P1): iki rota yönlendirmeye döner, Hesaplar sayfası silinir.
Rota kalkınca davet kabul sayfası, rol kartları ve rozet tüketicisiz kalır ve güvenle silinir (P2). Veli daveti kendi
alanında sökülür (P3). P4 sunucu programını, e-posta şablonunu, e2e senaryolarını, sayım eşiklerini ve belgeleri
uyarlar. Veritabanı, ortak paket ve öbür sunucu programları DEĞİŞMEZ (F8).

**Taban:** HEAD `b10d8eda` (`dev`, origin'in 14 commit önünde; çalışma ağacı temiz). vitest 405 dosya / 7 491 test ·
e2e 32 spec · build 252,63 KB (bütçe 296) · pgTAP 120 / 5 515 · işlev 211 · sunucu programı 18 · ayar sayfası 9 ·
yardım 48 konu / 6 sık sorulan. Migration, `packages/shared` ve npm paketi değişikliği YOK.

## Kanıt (lider ölçtü, 2026-11-29; komutlar `apps/web` içinde)

| Olgu | Ölçüm |
|---|---|
| Hesaplar ve Davetler | `routes/settings/okul/hesaplar.tsx` 636 satır; `router.tsx`te `MembersSettingsPage` tembel ithali + `/settings/okul/hesaplar` rotası; `/settings/members` yönlendirmesi `ayar-rotalari.ts` `eskiRota` alanından ÜRETİLİYOR (`eskiRotaYonlendirmeleri`) — satır silinince yönlendirme de düşer |
| Ayar dizini | `AYAR_ROTALARI` 9 satır (`hesaplar` satırı izin `member.invite`); `ayar-dizini.ts` üç giriş (`ayar-uyeler` ×2, `ayar-davetler`); `settings/messages.ts` `sayfalar.hesaplar` + `hesaplar.davetler.bekleyenOzet` |
| `features/staff` | `api.ts` dışa aktarımları: `staffKeys`, `MemberRow`, `StaffInvitationRow`, `fetchMembers`, `fetchStaffInvitations`, `inviteStaff`, `cancelInvitation`, `resendInvitation`, `changeMemberRole`, `setMemberStatus`, `staffInviteLink`. **`staffKeys` + `fetchMembers` kampüs personel atamasında da kullanılıyor** (`locations/components/kampus-form-dialog.tsx`, `kampus-personel-atama.tsx`) — kalır. `messages.ts` (`STAFF_METIN`, `mapStaffError`) tek kaynak tüketicisi Hesaplar sayfası |
| `manage-staff` programı | beş aksiyon (`invite`, `cancel`, `resend`, `change-role`, `set-status`); hepsini yalnız `features/staff/api.ts` çağırıyor → bu koşudan sonra arayüzde çağıranı kalmaz (devir, F8) |
| Davet kabul | `routes/auth/invite.tsx` 293 satır; `router.tsx` `/invite/:token`; `features/auth/api.ts` `fetchInvitePreview` (`get_invitation_preview`), `registerInvitee`, `acceptInvite` (ikisi `accept-invite` programı); `AUTH_METIN.invite` bloğu |
| Giriş rol kartları | `features/auth/giris-rolleri.ts` 168 satır: kartlar + seçim belleği + uyuşmazlık işareti **+ "Beni hatırla" e-posta yardımcıları** (`okuHatirlananEposta`, `yazHatirlananEposta`, `silHatirlananEposta`); tüketiciler `routes/auth/login.tsx` ve `use-giris-rol-kontrolu.ts` (o da yalnız `guards.tsx` `RequireOrg` içinde çağrılıyor). Giriş başlığı `AUTH_METIN.rolSecimi.baslik`tan okunuyor; `AUTH_METIN.login.baslik` aynı metni ("Giriş Yap") zaten taşıyor |
| Rol rozeti | `components/ui/role-badge.tsx`; tüketiciler `sidebar.tsx` (kullanıcı adının altında), Hesaplar sayfası (4 yer), `routes/dev/showcase/domain-section.tsx`; etiket kaynağı `UI_METIN.rol` (tek tüketici rozet) |
| Okulsuz hesap ekranı | `AUTH_METIN.noOrganization.aciklama` ("… ya da davet bağlantısıyla bir okula katılabilirsiniz") ve `davetIpucu`; `routes/no-organization.tsx` |
| Kurulum sihirbazı | `routes/onboarding.tsx` üç adım (`WizardStep = 1 \| 2 \| 3 \| 'done' \| 'zaten-uye'`); okul 3. adımın gönderiminde kuruluyor (`handleInvitationsNext`); `invitations-step.tsx` 109 satır; `success-step.tsx` davet bağlantıları listesi; `onboarding/api.ts` `inviteLink` (`staff/api.ts` ve `children/api.ts` yeniden dışa aktarıyor); `create-organization` programı gövdede `invitations` alanını okuyor |
| Veli daveti — Veliler | `guardians/api.ts`: `PortalDurumu`, `derivePortalDurumu`, sorguya gömülü `invitations(accepted_at,expires_at)`, süzgeç dalları, `resend_parent_invitation`, `create_parent_invitations_bulk`; `veli-listesi.tsx` portal süzgeci + sütun + kart rozeti; `veli-detay-sheet.tsx` "Portala davet et" / "Daveti yenile"; `use-veliler.ts` `davetGonder`, `davetYenile`; `disa-aktarim.ts` portal sütunu + süzgeç özeti; `routes/guardians.tsx`; `routes/dev/showcase/veliler-section.tsx`; `privacy/components/kvkk-talep-kaydi-dialog.tsx` süzgeç nesnesinde `portalDurumu: null` geçiyor |
| Veli daveti — çocuk | `children/api.ts`: `createParentInvitation`, `fetchPendingGuardianInvitations`, `parentInviteLink`, `childrenKeys.pendingGuardianInvites`; `routes/children/detail.tsx` `canInvite` bloğu (rozetler + "Portala Davet Et"); `children/import/components/veli-davet-baglantilari.tsx` 188 satır (tek tüketici `sonuc-adimi.tsx`) |
| Yardım | `konular-yonetici.ts`: `yonetici-hesaplar` konusu; `yonetici-veliler` (özet, bir adım, etiket, iki anahtar sözcük daveti anlatıyor); `yonetici-ayarlar` özeti ("personel davetleri"); `sss.ts` `sss-yonetici-5` → `yonetici-hesaplar` |
| Sunucu programı + şablon | `supabase/functions/accept-invite/index.ts` (tek dosya); `supabase/config.toml` `[functions.accept-invite]` ve `[auth.email.template.invite]` blokları; `emails/davet.html`; `emails/README.md` tablo satırı; `tests/emails-sablon-paritesi.test.ts` `AUTH_SABLONLARI` (3 şablon); `tests/ef-cors-guard.test.ts` program listesi |
| Testler | davet / rol kartı / rozet / portal durumu geçen 61 `tests/**` dosyası; paketlere dağılımı aşağıda. Yalnız ortak paketi ya da yorumu sınayanlar (`tests/shared/**`, `yonlendirme.test.ts`, `kontrast.test.ts`, `announcement-templates.test.ts` …) DEĞİŞMEZ |
| e2e | `davet-giris.spec.ts` (tek test); `temel-akis.spec.ts` kurulumun 3. adımında "Atla"ya basıyor; `ogrenci-ice-aktar.spec.ts` veli davet bağlantısı üretimini ölçüyor; `ayarlar-yonlendirme.spec.ts` `/settings/members` → `/settings/okul/hesaplar` çifti; `helpers/kurulum.ts` `davetTokenGetir` |
| Araç | `scripts/ui-tarama.mjs` ve `scripts/buton-tarama.mjs` rota listesinde `/settings/okul/hesaplar` |
| Belge | `teknik-mimari.md` 16 satır (bir başlık: "18 · Personel ve davetler"); `docs/route-redirects.md`; `emails/README.md` |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Eski adresler yönlenir:** `/settings/okul/hesaplar` ve `/settings/members` → `/settings`; `/invite/:token` →
  `/login` (oturum açıksa giriş kapısı zaten `/`e taşır). Boş sayfa ya da "bulunamadı" çıkmaz.
- **F2 — Giriş ekranı tek form:** rol kartları, başlık yanındaki renk noktası, "Rolünüzü seçin…" alt satırı ve role göre
  değişen düğme etiketi kalkar. Başlık `AUTH_METIN.login.baslik` ("Giriş Yap"), düğme `AUTH_METIN.login.submit`. Marka
  paneli, tema düğmesi, "Beni hatırla", şifremi unuttum, hata gösterimi ve `from` dönüşü BİREBİR kalır. Yeni metin
  yazılmaz. Giriş ekranının yeniden tasarımı Y7 işidir — bu koşuda yalnız kartlar çıkar.
- **F3 — "Beni hatırla" taşınır:** üç e-posta yardımcısı yeni `src/features/auth/hatirlanan-eposta.ts` dosyasına AYNI
  adlar ve AYNI `localStorage` anahtarıyla taşınır; `giris-rolleri.ts` silinir.
- **F4 — Rol rozetinin yerine bir şey konmaz:** menüde kullanıcı adının altındaki rozet kalkar; `UI_METIN.rol` silinir.
  `app.css`teki rol renk token'larına DOKUNULMAZ (Y4-11).
- **F5 — Okulsuz hesap ekranı:** `aciklama` → **"Yeni bir okul kurarak başlayabilirsiniz."**; `davetIpucu` satırı ve
  anahtarı kalkar; başka şey değişmez.
- **F6 — Kurulum iki adım:** "Okul Bilgileri" → "İlk Sınıflar" → başarı ekranı. Okul 2. adımın gönderiminde kurulur;
  o adımın düğmesi `ONBOARDING_METIN.eylemler.okuluKur` ("Okulu Kur") olur ve gönderim süresince yükleniyor gösterir
  (çift gönderim yok). `zaten_uye` dalı ve hata gösterimi aynı kalır. İstemci programa `invitations: []` yollamayı
  sürdürür (program ve ortak şema değişmez). Başarı ekranından davet bağlantıları listesi kalkar. Okul adı alanının
  açıklaması → **"Panelde ve belgelerde görünecek ad."**
- **F7 — Veliler ekranında "Portal" kalkar:** portal süzgeci, tablo sütunu, kart rozeti, dışa aktarma sütunu ve süzgeç
  özeti satırı, detay panelindeki davet eylemleri ve durum yazıları silinir. `GuardianFilters`ten `portalDurumu` alanı
  çıkar. Arama, sınıf süzgeci, "birden çok çocuk" süzgeci, sayfalama ve öbür sütunlar BİREBİR kalır. Çocuk detayında
  veli satırındaki "bağlı / davet bekliyor" rozetleri ve "Portala Davet Et" düğmesi kalkar. İçe aktarma sonucundan
  "veli davet bağlantıları" bölümü kalkar; sonuçtaki sayılar aynı kalır. (Y4-7 devri E21 böylece kapanır.)
- **F8 — Dokunulmaz:** `supabase/migrations/**`, `supabase/tests/**`, seed, `packages/**`, `accept-invite` dışındaki
  bütün sunucu programları (`manage-staff` ve `create-organization` dahil), `src/features/legal/**` (hukuki metin —
  K-YW-53), `src/features/audit/**` (geçmiş kayıt etiketleri), `src/styles/**`, `src/features/locations/**`,
  `tests/shared/**`, `.github/**`. Veritabanında `invitations` tablosu ve davet işlevleri Y5'te, ortak paketteki davet
  şemaları ve `member.invite` izni Y4-10'da ele alınır.
- **F9 — Yardım metinleri (birebir):**
  - `yonetici-hesaplar` konusu ve `sss-yonetici-5` silinir (48 → 47 konu, 6 → 5 sık sorulan; kalan kimlikler
    DEĞİŞMEZ — bir test ardışık numara istiyorsa işçi durmaz, o iddiayı kalan kimliklere uyarlar ve raporlar).
  - `yonetici-veliler`: özet → "Veli kayıtlarını ve çocuk bağlantılarını bu ekrandan yönetirsiniz."; davet adımı →
    "Bir veliyi seçerek iletişim bilgilerini ve bağlı çocuklarını görün; Düzenle düğmesiyle güncelleyin."; etiketler
    `['Veliler', 'Düzenle', 'Dışa aktar']`; anahtarlar `['veli', 'iletişim', 'telefon']`.
  - `yonetici-ayarlar`: özet → "Okul bilgileri, kampüsler, eğitim yılı ve diğer tüm okul ayarlarına Ayarlar üzerinden
    ulaşırsınız."
- **F10 — e2e:** `davet-giris.spec.ts` silinir (ölçtüğü kapalı hesap ekranını `kapali-hesap.spec.ts` ölçüyor).
  `temel-akis` kurulumu iki adımda yürür. `ogrenci-ice-aktar`da davet bağlantısı adımı çıkar, içe aktarma sayıları
  ölçülmeye devam eder. `ayarlar-yonlendirme`de `/settings/members` ve `/settings/okul/hesaplar` → `/settings` çifti
  ölçülür. Yeni iddia (mevcut bir spec'e eklenir, yeni dosya açılmaz): oturumsuz `/invite/herhangi` → `/login`.
  Spec sayısı 32 → 31.
- **F11 — Liste dışı test dosyası (ÖNCEDEN ONAYLI istisna; onay bu kartla alınır — Y4-9b F9 kalıbı):** bir paket,
  KENDİ sildiği / değiştirdiği dışa aktarımı ithal eden ya da kaldırdığı davranışı sınayan, listede olmayan bir
  `tests/**` dosyasıyla karşılaşırsa durmaz — yalnız o iddiaları uyarlar ya da siler, başka iddiaya dokunmaz ve raporda
  dosyayı, iddiaları ve gerekçeyi yazar; lider kullanıcıya adım özetinde bildirir. Liste dışı `src/**`, `e2e/**`,
  `supabase/**` ya da belge dosyası için kural değişmez: DUR ve sor.

## Silme listesi (birebir — 17 dosya; yollar `apps/web/` altında, aksi yazılmadıkça)

- Kaynak (8): `src/routes/settings/okul/hesaplar.tsx`, `src/features/staff/messages.ts`, `src/routes/auth/invite.tsx`,
  `src/features/auth/giris-rolleri.ts`, `src/features/auth/use-giris-rol-kontrolu.ts`,
  `src/components/ui/role-badge.tsx`, `src/features/onboarding/components/invitations-step.tsx`,
  `src/features/children/import/components/veli-davet-baglantilari.tsx`
- Test (6): `tests/routes/hesaplar-kart.test.tsx`, `tests/routes/settings-members.test.tsx`,
  `tests/routes/invite.test.tsx`, `tests/features/invite-api.test.ts`,
  `tests/features/use-giris-rol-kontrolu.test.tsx`, `tests/features/children/import/veli-davet-baglantilari.test.tsx`
- e2e (1): `e2e/davet-giris.spec.ts`
- Depo kökü (2): `supabase/functions/accept-invite/index.ts`, `emails/davet.html`

Yeni dosya (1): `src/features/auth/hatirlanan-eposta.ts`.

## Paketler arası arayüz (önceden sabit)

- **Sıra:** P1 → (P2 ‖ P3 ‖ P4 evre A) → P4 evre B. P1 bitip lider `tsc` almadan öbürleri açılmaz. P4 evre A senaryo,
  program, şablon ve belgeleri yazar; tam vitest ve e2e'yi lider "build hazır" yazana dek koşmaz.
- **`router.tsx` yalnız P1'indir.** P1 `InvitePage` ve `MembersSettingsPage` tembel ithallerini kaldırdıktan sonra
  `invite.tsx` (P2 siler) tüketicisiz kalır — P2 açılana dek dosya yerinde durur, `tsc` yeşildir.
- **`inviteLink` (`onboarding/api.ts`, P2):** `staff/api.ts` (P1) ve `children/api.ts` (P3) yeniden dışa aktarıyor. P1
  kendi satırını siler. P2 `inviteLink`i silmeden önce tüketiciyi ölçer; `children/api.ts` hâlâ ithal ediyorsa adı
  BIRAKIR ve raporlar — lider P3 bitince P2'ye geri gönderir (yarım bırakma kuralı).
- **`GuardianFilters` (P3):** `portalDurumu` alanı kalkar; alanı geçen tek paket dışı kaynak
  `privacy/components/kvkk-talep-kaydi-dialog.tsx` P3'ün listesindedir.
- **Yardım dosyaları yalnız P1'indir** (`yonetici-veliler` metni de — P3 yardıma dokunmaz).
- **Beklenen ara kırmızılar (P1 sonrası):** yok. P1 kendi sildiği sayfanın testlerini de siler; `invite.test.tsx` ve
  giriş testleri P2 başlayana dek yeşil kalır (sayfalar yerinde).
- `tests/design-guard.test.ts`: P2 yalnız `invite.tsx` satırını siler; dosya sayısı eşikleri P4'ündür.

## Paketler (dosyalar çakışmaz; yollar `apps/web/` altında)

### P1 — Yönlendirici + Hesaplar sayfası + ayar dizini + yardım · efor `high`

**Silinir:** `src/routes/settings/okul/hesaplar.tsx`, `src/features/staff/messages.ts`,
`tests/routes/hesaplar-kart.test.tsx`, `tests/routes/settings-members.test.tsx`

**Değişir (tam liste):** `src/routes/router.tsx`, `src/features/settings/ayar-rotalari.ts`,
`src/features/settings/ayar-dizini.ts`, `src/features/settings/messages.ts`, `src/features/staff/api.ts`,
`src/features/help/icerik/konular-yonetici.ts`, `src/features/help/icerik/sss.ts` · testler:
`tests/routes/eski-yol-yonlendirme.test.tsx`, `tests/appshell-lazy-guard.test.ts`,
`tests/features/ayar-rotalari-bekci.test.ts`, `tests/features/ayar-gruplari.test.ts`,
`tests/features/ayar-hub.test.tsx`, `tests/features/settings-shell.test.tsx`, `tests/features/staff-api.test.ts`,
`tests/features/yardim-icerik.test.ts`, `tests/features/help-api.test.ts`, `tests/routes/help.test.tsx`

**İş:** F1, F9. Önce yönlendirme testleri yazılır ve KIRMIZI görülür. `router.tsx`te iki tembel ithal ve iki rota
kalkar, üç yönlendirme eklenir (mevcut yönlendirme kalıbıyla). `AYAR_ROTALARI`dan `hesaplar` satırı, `ayar-dizini.ts`ten
üç giriş, `SETTINGS_METIN`den `sayfalar.hesaplar` ve `hesaplar` bloğu çıkar. `staff/api.ts`te yalnız `staffKeys.members`,
`MemberRow` ve `fetchMembers` (yardımcılarıyla) kalır; davet, rol ve durum işlevleri, `StaffInvitationRow`,
`staffKeys.invitations` ve `staffInviteLink` silinir. Ayarlar ana sayfası 8 sayfa gösterir; öbür sekiz sayfanın sırası,
yolu ve izni DEĞİŞMEZ.

**Kabul ölçütü:**
- `npx tsc --noEmit` → 0 hata.
- `npx vitest run tests/routes/eski-yol-yonlendirme.test.tsx tests/appshell-lazy-guard.test.ts tests/features/ayar-rotalari-bekci.test.ts tests/features/ayar-gruplari.test.ts tests/features/ayar-hub.test.tsx tests/features/settings-shell.test.tsx tests/features/staff-api.test.ts tests/features/yardim-icerik.test.ts tests/features/help-api.test.ts tests/routes/help.test.tsx tests/routes/settings-locations.test.tsx tests/routes/settings-locations-kart.test.tsx`
  → 0 başarısız. Yeni iddialar (önce KIRMIZI): kurucu oturumuyla `/settings/okul/hesaplar` ve `/settings/members`
  `/settings`e varır · oturumsuz `/invite/abc` `/login`e varır · `AYAR_ROTALARI` 8 satır ve `hesaplar` sayfası yok ·
  ayar dizininde `okul/hesaplar` girişi yok · yardım kataloğu 47 konu, 5 sık sorulan; `yonetici-hesaplar` yok ·
  `yonetici-veliler` ve `yonetici-ayarlar` metninde "davet" geçmez. `settings-locations*` testleri DEĞİŞMEDEN geçer
  (kampüs personel ataması `fetchMembers`i kullanmayı sürdürür).
- `grep -rnE "MembersSettingsPage|InvitePage|okul/hesaplar|inviteStaff|cancelInvitation|resendInvitation|changeMemberRole|setMemberStatus|fetchStaffInvitations|StaffInvitationRow|staffInviteLink|STAFF_METIN|mapStaffError" src tests`
  → P1'in KENDİ dosyalarında 0 satır (yönlendirme satırlarındaki `/settings/okul/hesaplar` yolu ve onu sınayan test
  iddiaları hariç — raporda tek tek sayılır). Ölçülen paket dışı eşleşmeler (dokunulmaz): `children/messages.ts`,
  `fees/messages.ts`, `staff-members/api.ts`, `routes/children/detail.tsx`, `routes/settings/okul/kampusler.tsx`
  yorumları; `tests/routes/settings-bulletins.test.tsx`, `settings-locations.test.tsx`, `settings-profile.test.tsx`
  sahte rota satırları; `tests/routes/fees-plans.test.tsx` yorumu.
- `grep -cE "^\s+\{ grup: '" src/features/settings/ayar-rotalari.ts` → 8 ·
  `grep -cE "^\s+id: 'yonetici-" src/features/help/icerik/konular-yonetici.ts` → 47 ·
  `grep -cE "^\s+id: 'sss-" src/features/help/icerik/sss.ts` → 5.
- `npx eslint src/routes/router.tsx src/features/settings src/features/staff src/features/help` → 0 hata.

### P2 — Giriş + rol rozeti + davet kabul + okulsuz hesap + kurulum · efor `high` · P1'den SONRA · `frontend-design`

**Silinir:** `src/routes/auth/invite.tsx`, `src/features/auth/giris-rolleri.ts`,
`src/features/auth/use-giris-rol-kontrolu.ts`, `src/components/ui/role-badge.tsx`,
`src/features/onboarding/components/invitations-step.tsx`, `tests/routes/invite.test.tsx`,
`tests/features/invite-api.test.ts`, `tests/features/use-giris-rol-kontrolu.test.tsx`

**Yeni:** `src/features/auth/hatirlanan-eposta.ts`

**Değişir (tam liste):** `src/routes/auth/login.tsx`, `src/routes/guards.tsx` (yalnız `useGirisRolKontrolu` çağrısı,
ithali ve yorumu), `src/features/auth/api.ts`, `src/features/auth/messages.ts`, `src/components/layout/sidebar.tsx`
(yalnız rozet satırı ve ithali), `src/components/ui/messages.ts` (yalnız `rol` bloğu),
`src/routes/dev/showcase/domain-section.tsx`, `src/routes/no-organization.tsx`, `src/routes/onboarding.tsx`,
`src/features/onboarding/api.ts`, `src/features/onboarding/components/classes-step.tsx`,
`src/features/onboarding/components/success-step.tsx`, `src/features/onboarding/messages.ts` · testler:
`tests/routes/login.test.tsx`, `tests/routes/guards.test.tsx`, `tests/features/auth-messages.test.ts`,
`tests/features/auth-api-legal.test.ts`, `tests/routes/auth-h1-sozlesmesi.test.tsx`, `tests/routes/hukuki-onay.test.tsx`,
`tests/routes/no-organization.test.tsx`, `tests/ui/domain.test.tsx`, `tests/ui/sidebar.test.tsx`,
`tests/design-guard.test.ts` (yalnız `invite.tsx` satırı), `tests/features/onboarding-api.test.ts`,
`tests/features/onboarding-steps.test.tsx`, `tests/routes/onboarding.test.tsx`

**İş:** F2, F3, F4, F5, F6. Önce testler yazılır ve KIRMIZI görülür. `AUTH_METIN`den `rolSecimi`, `invite`,
`login.submitRolIle`, `login.rolBaslikAciklama`, `noOrganization.davetIpucu` ve tüketicisi kalmayan `ROL_ADLARI` çıkar.
`features/auth/api.ts`ten `InvitePreview`, `fetchInvitePreview`, `registerInvitee`, `acceptInvite` çıkar. Giriş
ekranında kartlar çıkınca form sütunu dikeyde ortalı kalmalı, 375 ve 1280 px'te taşma ve boş "delik" olmamalı (token
dışı ölçü, ham renk, `dark:` öneki YOK). Kurulumda `ClassesStep` gönder etiketini ve yükleniyor durumunu dışarıdan
alır; adım göstergesi iki adım yazar.

**Kabul ölçütü:**
- `npx tsc --noEmit` → 0 hata (P3 / P4'ün yarım işinden gelen hata raporlanır, dokunulmaz).
- `npx vitest run tests/routes/login.test.tsx tests/routes/guards.test.tsx tests/features/auth-messages.test.ts tests/features/auth-api-legal.test.ts tests/routes/auth-h1-sozlesmesi.test.tsx tests/routes/hukuki-onay.test.tsx tests/routes/no-organization.test.tsx tests/ui/domain.test.tsx tests/ui/sidebar.test.tsx tests/design-guard.test.ts tests/legal-lazy-guard.test.ts tests/features/onboarding-api.test.ts tests/features/onboarding-steps.test.tsx tests/routes/onboarding.test.tsx`
  → 0 başarısız (yalnız dosya sayısı eşiğinden gelen kırmızı raporlanır — P4'ündür). Yeni iddialar (önce KIRMIZI):
  giriş ekranında tema düğmesi DIŞINDA `aria-pressed` taşıyan düğme yok (**koşu içi düzeltme 2026-11-29 — lider
  kusuru:** `PublicTemaDugmesi` de `aria-pressed` taşıyor ve F2 gereği kalıyor; P2 ölçtü. Tema düğmesi sayısı 2 kalır,
  rol kartı adlı düğme çizilmez; kullanıcı "İtirazım yok"), tek `h1` "Giriş Yap", gönder düğmesi "Giriş Yap" · başarılı girişte
  `signIn` yalnız e-posta + şifreyle çağrılır ve `sessionStorage`a rol işareti yazılmaz · "Beni hatırla" işaretliyken
  e-posta yazılır, işaretsizken silinir, açılışta ön-dolu gelir (anahtar adı eskisiyle AYNI — test sabit dizeyle ölçer)
  · `RequireOrg` üyelik hazır olunca bilgi mesajı (toast) ÜRETMEZ · menüde rol rozeti çizilmez, kullanıcı adı çizilir ·
  okulsuz hesap ekranında F5 metni var, "davet" sözcüğü yok · kurulum: adım göstergesi iki adım; 2. adımın düğmesi "Okulu
  Kur"; gönderimde `createOrganization` bir kez ve `invitations: []` ile çağrılır; gönderim sürerken düğme yükleniyor
  durumunda; başarı ekranında davet bağlantısı listesi yok; `zaten_uye` dalı aynı ekranı verir.
- `grep -rnE "giris-rolleri|GIRIS_ROL_KARTLARI|GirisRolKarti|useGirisRolKontrolu|SecilenGirisRolu|GirisRolKontrolu|RoleBadge|role-badge|rolSecimi|submitRolIle|rolBaslikAciklama|davetIpucu|fetchInvitePreview|registerInvitee|acceptInvite|InvitationsStep|invitations-step|AUTH_METIN\.invite" src tests`
  → P2'nin KENDİ dosyalarında 0 satır. Ölçülen paket dışı eşleşmeler (dokunulmaz): `gorevler-checklist.tsx`,
  `rol-banner.tsx`, `lib/oto-taslak.ts`, `lottery-form-dialog.tsx` yorumları; `tests/kontrast.test.ts` yorumu.
  `inviteLink` yarım bırakma kuralıyla kaldıysa raporda tüketen dosyasıyla.
- `test -f src/features/auth/hatirlanan-eposta.ts` → var; `grep -cE "^export function" src/features/auth/hatirlanan-eposta.ts` → 3.
- `npx eslint src/routes/auth src/routes/guards.tsx src/routes/no-organization.tsx src/routes/onboarding.tsx src/features/auth src/features/onboarding src/components/layout/sidebar.tsx src/components/ui src/routes/dev/showcase/domain-section.tsx`
  → 0 hata.

### P3 — Veli daveti: Veliler, çocuk detayı, içe aktarma · efor `medium` · P1'den SONRA · `frontend-design`

**Silinir:** `src/features/children/import/components/veli-davet-baglantilari.tsx`,
`tests/features/children/import/veli-davet-baglantilari.test.tsx`

**Değişir (tam liste):** `src/features/guardians/api.ts`, `src/features/guardians/disa-aktarim.ts`,
`src/features/guardians/use-veliler.ts`, `src/features/guardians/messages.ts`,
`src/features/guardians/components/veli-detay-sheet.tsx`, `src/features/guardians/components/veli-listesi.tsx`,
`src/routes/guardians.tsx`, `src/routes/dev/showcase/veliler-section.tsx`,
`src/features/privacy/components/kvkk-talep-kaydi-dialog.tsx` (yalnız süzgeç nesnesi), `src/features/children/api.ts`,
`src/features/children/messages.ts` (yalnız `veliler.portal` ve `iceAktar.veliDavet` blokları),
`src/features/children/import/components/sonuc-adimi.tsx`, `src/routes/children/detail.tsx`,
`src/features/children/import/components/ice-aktar-sihirbazi.tsx` (**koşu içinde eklendi — kullanıcı onayı 2026-11-29
"Evet, eklesin"; lider kusuru: kart yazımında ölçülmedi.** Yalnız `<SonucAdimi />` çağrısından `organizationId` çıkar —
prop'u okuyan tek yer silinen davet bölümüydü) · testler:
`tests/features/guardians-api.test.ts`, `tests/features/guardians/disa-aktarim.test.ts`,
`tests/features/guardians/kart.test.tsx`, `tests/features/guardians/use-veliler.test.tsx`,
`tests/features/guardians/veli-detay-sheet.test.tsx`, `tests/features/guardians/veli-duzenle-dialog.test.tsx`,
`tests/features/guardians/veli-listesi.test.tsx`, `tests/features/use-veliler-url.test.tsx`,
`tests/routes/guardians.test.tsx`, `tests/features/privacy/kvkk-talep-kaydi-dialog.test.tsx`,
`tests/features/children-api.test.ts`, `tests/routes/children-detail.test.tsx`, `tests/routes/children-import.test.tsx`

**İş:** F7. Önce testler yazılır ve KIRMIZI görülür. Veli sorgusundan `invitations(...)` gömüsü ve yalnız portal durumu
için okunan alanlar çıkar; portal süzgecinin sunucu ve istemci dalları kalkar (süzgeçler adres çubuğunda taşınmıyor —
`use-veliler.ts` yalnız `sekme` ve `veli` parametrelerini okuyor; eski adres uyumu gerekmez). Dışa aktarmada kalan sütunların sırası ve başlıkları değişmez. Detay panelinde
davet bölümü kalkınca eylem satırı boş kutu bırakmamalı. İçe aktarma sonuç tipindeki `portal` alanı ortak pakette
kalır — yalnız arayüz onu okumaz.

**Kabul ölçütü:**
- `npx tsc --noEmit` → 0 hata (P2 / P4'ün yarım işinden gelen hata raporlanır, dokunulmaz).
- `npx vitest run tests/features/guardians-api.test.ts tests/features/guardians tests/features/use-veliler-url.test.tsx tests/routes/guardians.test.tsx tests/features/privacy/kvkk-talep-kaydi-dialog.test.tsx tests/features/children-api.test.ts tests/routes/children-detail.test.tsx tests/routes/children-import.test.tsx`
  → 0 başarısız. Yeni iddialar (önce KIRMIZI): veli sorgusunun `select` dizesinde `invitations` geçmez · Veliler
  listesinde "Portal" sütunu ve portal süzgeci yok; arama + sınıf + "birden çok çocuk" süzgeçleri birlikte çalışır ve
  sayfalama aynı toplamı verir · dışa aktarma sütun başlıklarında portal yok, kalan sütunların sırası eskisiyle aynı ·
  detay panelinde "Portala davet et" ve "Daveti yenile" düğmesi yok, "Düzenle" var · çocuk detayında veli satırında davet düğmesi ve portal rozeti yok, `invitations`
  tablosuna sorgu ATILMAZ · içe aktarma sonucunda davet bölümü yok, öğrenci / veli / fatura / servis sayıları var.
- `grep -rnE "portalDurumu|PortalDurumu|derivePortalDurumu|portalEtiketi|davetGonder|davetYenile|onDavet|mapDavetError|createParentInvitation|resendParentInvitation|createParentInvitationsBulk|fetchPendingGuardianInvitations|pendingGuardianInvites|parentInviteLink|VeliDavetBaglantilari|veliDavet|canInvite|rpc\('(create|resend)_parent_invitation" src tests`
  → P3'ün KENDİ dosyalarında 0 satır (yorumlar dahil — kendi dosyandaki bayat yorum düzeltilir).
- `grep -rnE "from\('invitations'\)|invitations\(" src` → 0 satır (P1 `staff/api.ts`i temizledikten sonra tek kaynak
  P3'ün dosyalarıdır).
- `npx eslint src/features/guardians src/routes/guardians.tsx src/features/children src/routes/children src/features/privacy/components/kvkk-talep-kaydi-dialog.tsx src/routes/dev/showcase/veliler-section.tsx`
  → 0 hata.

### P4 — Sunucu programı + şablon + e2e + bekçi sayımları + araç + belgeler · efor `medium` · iki evre

**Silinir:** `e2e/davet-giris.spec.ts` · depo kökünde `supabase/functions/accept-invite/index.ts`, `emails/davet.html`

**Değişir (tam liste):** depo kökünde `supabase/config.toml` (yalnız `[functions.accept-invite]` ve
`[auth.email.template.invite]` blokları, yorumlarıyla), `emails/README.md`, `teknik-mimari.md` (§13 ve §19 HARİÇ),
`docs/route-redirects.md` · `apps/web` içinde `tests/emails-sablon-paritesi.test.ts`, `tests/ef-cors-guard.test.ts`,
`e2e/temel-akis.spec.ts`, `e2e/ogrenci-ice-aktar.spec.ts`, `e2e/ayarlar-yonlendirme.spec.ts`,
`e2e/helpers/kurulum.ts` (yalnız tüketicisi kalmayan yardımcılar ve onların yorumları), `scripts/ui-tarama.mjs`, `scripts/buton-tarama.mjs` (yalnız
`/settings/okul/hesaplar` rota girişi), tam vitest'te kırmızı kalan bekçi testleri (yalnız sayım / liste iddiası)

> **Koşu içi lider izinleri (2026-11-29; dosya listesi ve kabul ölçütü değişmedi, kullanıcıya adım özetinde
> bildirildi):** (1) iki tarama betiğinde `girisYap` içindeki rol kartı tıklaması ve `kart` alanları — kartlar
> silinince `ui:tara` girişte takılırdı (lider kusuru: betiklerin giriş adımı ölçülmedi). (2) Sayım istisnası
> (CLAUDE.md, 2026-11-18): `tests/shared/inter-font-bekcisi.test.ts` sunucu programı alt sınırı 18 → 17 (F8'deki
> `tests/shared/**` yasağı ortak paket şema testleri içindi) ve `tests/components/komut-kutusu-mantik.test.ts` ayar
> sayfası sayıları 9 → 8 / 8 → 7 (P1'in F11 uyarlaması olmalıydı; P1 o testi koşmadı).

**İş:** F10. **Evre A** (P2 / P3 ile birlikte): program ve şablon silinir, `config.toml` blokları çıkar, şablon ve
program listesi testleri uyarlanır (şablon 3 → 2, program 18 → 17), e2e senaryoları ve belgeler yazılır. **Evre B**
(lider "build hazır" yazınca): tam vitest + e2e koşulur, sayım eşikleri ölçülen değere çekilir. Çıkarılan her e2e
adımı raporda tek satır: "ne ölçüyordu → şimdi nerede ölçülüyor / ölçülmüyor". Çıplak `page.getByText` yok;
`e2e-import-zinciri-bekcisi` kuralı geçerli (`../src/` değer ithali `zod`a uzanamaz — metin sabit dize + kaynak
yorumu). `teknik-mimari.md`: Hesaplar ve Davetler bölümü, davet kabul rotası, giriş rol kartları, rol rozeti, kurulum
adımı, veli daveti, `accept-invite` programı ve davet şablonu "kaldırıldı (Y4-9c)" olur; yönlendirmeler ve aşağıdaki
devirler yazılır.

**Kabul ölçütü:**
- Evre A: depo kökünde `ls supabase/functions | grep -vc _shared` → 17 · `ls emails/*.html | wc -l` → 2 ·
  `grep -cE "accept-invite|template\.invite" supabase/config.toml` → 0 ·
  `npx vitest run tests/emails-sablon-paritesi.test.ts tests/ef-cors-guard.test.ts` → 0 başarısız.
- Evre B: `npx tsc --noEmit` → 0 hata · `npx vitest run` (tam, arka planda, çıktı dosyaya) → 0 başarısız (rapor: dosya /
  test sayısı eski 405 / 7 491 → yeni; güncellenen her eşik eski → yeni ve gerekçe).
- Evre B: `npx playwright test --config=e2e/playwright.config.ts temel-akis ogrenci-ice-aktar ayarlar-yonlendirme veliler kapali-hesap giris-mobil hukuki-ve-sifre tek-kabuk yardim-merkezi`
  → 0 failed (rapor: spec başına test sayısı eski → yeni). `veliler.spec.ts` portal ya da davet ölçmüyor (ölçüldü: 0
  eşleşme) — DEĞİŞMEDEN geçmelidir; kırmızıysa dokunma, lidere raporla (P3 geri gönderimi).
- `ls e2e/*.spec.ts | wc -l` → 31 · `grep -rnE "davetTokenGetir|/settings/okul/hesaplar'" e2e scripts` → yalnız
  `e2e/ayarlar-yonlendirme.spec.ts` yönlendirme çifti.
- Depo kökünde `node .claude/araclar/tablo-tara.js teknik-mimari.md` çıkış 0 ·
  `node .claude/araclar/satir-atif-tara.js --belgeler --ozet` → `isaretsiz` 0.
- `npx eslint e2e scripts` + dokunulan bekçi dosyaları → 0 hata.

## Her işçi için ortak kurallar (brief'e birebir girer)

- "Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın." Yalnız kendi paketinin dosyalarına dokun;
  F11 dışında başka dosya gerekiyorsa ya da kart belirsizse DUR ve lidere sor.
- Depo dosyaları yalnız Edit aracıyla (önce Read) — `sed` / betik YOK; yeni dosya Write ile. Silme yalnız kartın silme
  listesindeki dosyalar için ve yalnız `git rm` ile; silmeden önce dosyanın dışa aktarımlarını ve kalan tüketicilerini
  ölç — tüketici varsa DUR ve sor.
- Commit, dal, push, `git stash`, `git checkout --`, `git restore`, `npm install`, `npm run build`, veritabanı komutu,
  `graphify update` YOK. e2e ve tam vitest yalnız P4 evre B. `tsc --noEmit` başka paketin yarım işinden hata verirse o
  dosyaya dokunma, raporla.
- Kod sorusunda önce `graphify query "<soru>"` (depo kökünde), sonra hedefli okuma.
- Arayüz metni i18n sözlüğünden; yoruma ve test başlığına satır numarası yazılmaz; istenmemiş özellik / soyutlama /
  komşu kod "iyileştirmesi" yok. Kendi değişikliğinin kullanılmaz bıraktığı ithal / değişken / metin anahtarı silinir;
  kendi değiştirdiğin dosyadaki bayatlayan yorum düzeltilir. F8'de sayılanlara DOKUNULMAZ.
- UI paketi (P2, P3) `frontend-design` becerisini yükler; tasarım sistemi kuralları (token, `components/ui/`, Badge 5
  ton, `dark:` yok) geçerlidir.
- Gizli değer (şifre, anahtar, jeton) hiçbir çıktıya yazılmaz — seed ve e2e'deki demo hesap sabitleri dahil
  (`scripts/*.mjs` ve e2e farklarını rapora ham yapıştırma); `.env` dosyaları okunmaz.
- Rapor: silinen + değişen dosyalar (tam liste) · her kabul ölçütü için komut + çıktı özeti · F11 ile dokunulan liste
  dışı test dosyaları · kararlar ve varsayımlar · "Kapsam dışı bulgular".

## Review Focus (lider kabulde ayrıca bakar)

1. **Giriş bozulmasın:** kartlar çıkınca giriş, yanlış şifre hatası, "Beni hatırla", şifremi unuttum bağlantısı ve
   giriş sonrası hedef aynı çalışsın → P2 testleri + e2e `temel-akis`, `giris-mobil`, `hukuki-ve-sifre` + lider
   tarayıcı turu (375 ve 1280, açık ve koyu tema; ekran görüntüsü).
2. **Eski bağlantı ölü sayfaya düşmesin:** `/invite/<herhangi>`, `/settings/okul/hesaplar`, `/settings/members` → P1
   testleri + e2e `ayarlar-yonlendirme` + lider tarayıcıda üç adres (oturumlu ve oturumsuz).
3. **Veliler ekranında sessiz bozulma:** portal süzgeci sökülürken arama, sınıf süzgeci, sayfalama toplamı ya da dışa
   aktarma sütun sırası değişmesin → P3 testleri + e2e `veliler` + lider turu (süzgeçler, detay paneli, Excel çıktısı).
4. **Kurulum gerçekten okul kuruyor mu:** iki adımlı sihirbaz gerçek `create-organization` programıyla okul açsın,
   çift tıklamada iki okul açılmasın → P2 testleri + e2e `temel-akis` (gerçek program).
5. **Kampüs personel ataması:** `fetchMembers` kaldığı için Kampüsler sayfasındaki personel listesi dolmaya devam
   etsin → `settings-locations*` testleri değişmeden geçer + lider `/settings/okul/kampusler` turu.

## Lider kabulü (işçi raporuna dayanılmaz)

- [x] `git status --short` ↔ dört paket listesi (silinen 17, yeni 1; F11 dosyaları raporla birebir)
- [x] `tsc --noEmit` · tam `npx vitest run` · `npm run lint` · `npm run build` + `check:bundle` + `check:headers`
- [x] `git diff --stat -- supabase/migrations supabase/tests supabase/seed.sql packages .github` → boş ·
      `package.json` / `package-lock.json` değişmedi · `git diff --stat -- supabase/functions` → yalnız `accept-invite`
- [x] Depo kökünde `npx -y deno@2.9.6 check` kalan 17 program → 0 hata
- [x] Yerel yığın `config.toml` değişikliğiyle yeniden başlatılır (`npx -y supabase@2.122.0 stop` + `start`) →
      `db reset` → P4 e2e listesi + lider ayrıca: `kura-kabul`, `veri-disa-aktarma`, `komut-kutusu`, `yeni-menusu`
- [x] Tarayıcı turu: Review Focus 1, 2, 3; menüde rozet yok; Ayarlar ana sayfası; Yardım'da "Hesaplar ve Davetler"
      konusu yok (Review Focus 5'te kampüs ekleme penceresi açılmadı — aşağıda "Ölçülmeyenler")
- [x] `ui:tara -- --rol=yonetici --w=375,1280` temiz
- [x] Depo kökünde `graphify update .`
- [x] 5 satırlık özet → kullanıcı onayı (2026-11-29, "…değişiklikleri anlamlı bir mesajla commit edin") → tek commit:
      `feat(yerel): davet ve giriş rol kartları kalktı — Hesaplar ve Davetler, davet kabul ekranı, rol rozeti (Y4-9c)`

## Koşu kaydı (2026-11-29)

**Düzen:** lider Fable 5.2 (efor `high`), dört işçi Opus 5.5 (P1, P2 `high`; P3, P4 `medium`), her biri `start_session`
ile ayrı oturum, aynı klasör ve `dev` dalı. Sıra: P1 → (P2 ‖ P3 ‖ P4 evre A) → P4 evre B (önce vitest, sonra e2e).
Geri gönderim: P3 ×1 (bayat sayfa açıklaması — tarayıcı turunda bulundu), P1 / P2 / P4 ×0. Kullanıcıdan dört ileti
gerekti: kart onayı, P3'ün liste dışı kaynak dosyası ("Evet, eklesin"), P2 ölçüt daraltması ("İtirazım yok") ve başlangıç.

**Sonuç (lider ölçümü):**

| Ölçüm | Taban (`b10d8eda`) | Y4-9c sonrası |
|---|---|---|
| Çalışma ağacı | — | 17 silme (8 kaynak + 6 test + 1 e2e + program + şablon) · 1 yeni kaynak · 92 değişen dosya · migration, pgTAP, seed, `packages/`, `.github/`, `package*.json` değişmedi |
| `tsc --noEmit` · `npm run lint` | 0 hata · temiz | 0 hata · temiz |
| vitest (tam) | 405 dosya / 7 491 test | 399 dosya / 7 379 test, 0 başarısız |
| build · `check:bundle` · `check:headers` | 252,63 KB | 249,60 KB (bütçe 296) · ikisi de geçti |
| Sunucu programı · `deno check` | 18 | 17 · 0 hata |
| e2e spec sayısı | 32 | 31 (`davet-giris` silindi) |
| e2e (P4 listesi 9 spec + `kura-kabul`, `veri-disa-aktarma`, `komut-kutusu`, `yeni-menusu`) | — | 30 / 30 (P4 kendi 9 spec'inde 25 / 25) |
| `ui:tara` yönetici, 375 / 1280 | 52 rota | 51 rota · yatay taşma 0 · h1≠1 0 · kırpılan eylem 0 · başlık atlaması 4 (Y4-8'den beri aynı dört rota) |
| Ayar sayfası · yardım | 9 · 48 konu / 6 sık sorulan | 8 · 47 konu / 5 sık sorulan |
| `tablo-tara` · `satir-atif-tara --belgeler` | — | çıkış 0 · `isaretsiz` 0 (P4 ölçümü; lider yeniden koşmadı) |
| pgTAP · işlev sayısı | 120 / 5 515 · 211 | ölçülmedi — veritabanı değişmedi |

**Tarayıcı turu (gerçek build, `localhost:4173`, yerel demo yönetici hesabı):** giriş ekranı tek form — tek `h1`
"Giriş Yap", `aria-pressed` yalnız iki tema düğmesinde, rol kartı yok; 1280 ve 375 px (açık tema) ve 800 px (koyu tema)
ekran görüntüsünde form ortalı, taşma yok. `/invite/abc` → `/login`; `/settings/okul/hesaplar` ve
`/settings/members?x=1` → `/settings`. Menü 21 bağlantı, kullanıcı adının altında rozet yok. Ayarlar ana sayfasında
Hesaplar ve Davetler yok (tek kampüste 7 sayfa bağlantısı — Kampüsler koşul gereği gizli). Yardım Merkezi'nde "davet",
"Hesaplar ve Davetler" ve "Yeni personel hesabı" geçmiyor. Veliler: sütunlar Ad Soyad / Telefon / E-posta / Çocuklar /
İşlem, süzgeçler arama + sınıf + "Birden çok çocuğu olanlar"; detay panelinde davet düğmesi yok, "Düzenle" var. Çocuk
detayında davet / portal yok, `invitations` isteği atılmıyor.

**Ölçülmeyenler:** koyu temada 375 ve 1280 px ekran görüntüsü · kampüs ekleme penceresindeki personel listesi (Review
Focus 5; `settings-locations*` testleri değişmeden yeşil) · Veliler Excel çıktısının dosyası (vitest sütun sırasını
ölçüyor) · kurulum sihirbazı tarayıcıda elle (e2e `temel-akis` gerçek programla okul kurdu).

**F11 ile dokunulan liste dışı testler:** `tests/routes/settings-organization.test.tsx` (P1: silinen sayfa adını okuyan
iddia + bir yorum) · `tests/routes/children-detail-kart.test.tsx` (P3: 2 satır silme) ·
`tests/features/sayfa-aciklama-uzunlugu.test.ts` (P3 geri gönderimi: tek beklenen değer).

**Bekçi eşikleri (P4; iddia aynı, eşik ölçülen değere indi):** `abonelik-kalinti-bekcisi` ve `sentry-import-bekcisi`
kaynak 574 → 567, sunucu 40 → 39 · `yardim-icerik` ithal sınırı (iki iddia) 574 → 567 · `satir-atif-bekcisi`
1077 → 1063 · `design-guard` 42 → 41 · `kart-basligi-paritesi` 54 → 53 · `ef-supabase-js-surum-paritesi` 22 → 21 ·
`e2e-fikstur-deseni` 3 → 2 · `ef-cors-guard` 18 → 17 · `emails-sablon-paritesi` 3 → 2 · lider izniyle
`inter-font-bekcisi` 18 → 17 ve `komut-kutusu-mantik` 9 → 8 / 8 → 7.

**e2e'de ölçümü kalkan adımlar (P4 çizelgesi):** davet oluşturma ve davet kabulü (özellik kalktı) · davetli öğretmenin
kapalı hesap ekranı (yerine `kapali-hesap`) · kurulumun 3. adımı ("Atla") · içe aktarma sonrası davet bağlantısı üretimi ·
`/settings/members` yönlendirmesinde `search` ve `hash` korunması (yeni hedef sorgu taşımıyor; kalan 8 adreste ölçülüyor).

**İşçi kararları (lider okudu, kabul etti):** `ClassesStep` `submitLabel` + `loading` prop'u aldı · sık sorulan
kimlikleri yeniden numaralanmadı (`sss-yonetici-5` boş kaldı) · iki eski ayar adresinin yönlendirmesi sorgu ve çapa
taşımıyor · `kurulum.ts`ten yalnız `davetTokenGetir` silindi · belgelerde tarihli eski anlatım silinmedi, "kaldırıldı
(Y4-9c)" notu eklendi.

**İşçilerin bildirdiği kural sapmaları (lider ölçtü, zarar yok):** P2 `tests/features/auth-api-legal.test.ts`i Edit
yerine Write ile yazdı (satır sonları HEAD ile aynı, testler yeşil) · P4 bir ölçüm komutunda yanlışlıkla
`npx --prefix apps/web true` çalıştırdı (paket kurulmadı, `package*.json` değişmedi) · P4'ün araç çıktısında depodaki
yerel demo parolaları ve yerel demo anahtarı göründü (rapora ve iletilere yazılmadı).

**Lider kusurları (kart yazımından ve koşudan):**

1. P3 listesinde `children/import/components/ice-aktar-sihirbazi.tsx` yoktu — silinen bölümün prop'unu geçen tek çağıran
   ölçülmemişti (kullanıcı onayıyla eklendi).
2. "Giriş ekranında `aria-pressed` taşıyan düğme yok" ölçütü sağlanamazdı: tema düğmesi de taşıyor (daraltıldı).
3. Tarama betiklerinin giriş adımı rol kartına tıklıyordu; karta yalnız rota satırı yazılmıştı.
4. F8'deki `tests/shared/**` yasağı sayım bekçisi `inter-font-bekcisi`yi de kapsıyordu; P1'in listesinde
   `komut-kutusu-mantik.test.ts` (ayar sayfası sayımı) yoktu.
5. F7 ve F9'da sayfa başlığı altındaki açıklama metni (`GUARDIANS_METIN.aciklama`) ve onu birebir sınayan
   `sayfa-aciklama-uzunlugu.test.ts` ölçülmemişti (tarayıcı turunda bulundu).
6. Docker Desktop kapalıyken yığın başlatıldı; Docker açılınca eski kapsayıcı silinmiş şablonu bağlamaya çalışıp boş
   `emails/davet.html` klasörü bıraktı (lider `rmdir` ile kaldırdı).

**Dersler (kart yazımı için):**

- Bir bileşen silinen kartta, o bileşene prop geçen zincir bir üst çağırana dek izlenir (`grep "<Bilesen"`); prop yetim
  kalıyorsa çağıran dosya listeye yazılır.
- "X taşıyan öğe yok" ölçütü yazılmadan önce aynı ekranda X'i taşıyan KALAN öğeler sayılır.
- Giriş ekranı değişen kartta giriş adımını otomatikleştiren her araç (`scripts/*.mjs`, e2e `helpers/giris.ts`)
  ölçülür ve listeye izin kapsamıyla yazılır.
- Bir sayfa / program / şablon SAYISI değişen kartta o sayıyı sınayan testler `grep -rnE "toHaveLength\(<eski>\)|>= <eski>"`
  ile aranır; "dokunulmaz" klasör kuralı sayım bekçilerini açıkça ayrı tutar.
- Arayüzden bir özellik kalkan kartta sayfa başlık / açıklama metinleri de (`*_METIN.aciklama`) özellik adına göre
  aranır; birebir metin sınayan parite testleri (`sayfa-aciklama-uzunlugu`) listeye yazılır.
- Dosya bağlayan bir `config.toml` satırı silinen koşuda yığın, Docker AÇIKKEN `stop` ile kapatılıp sonra başlatılır;
  yığın öncesi `docker info` denetlenir (hafıza `docker-desktop-yolu`).
- Tarayıcı turu yine bir kusur yakaladı (bayat açıklama): testler yeşilken de tur atlanmaz.

## Sonraki kartlara devirler (bu koşuda bilinçli bırakılanlar)

- Y4-10: `manage-staff` programı (bu koşudan sonra arayüzde çağıranı yok) · `create-organization` gövdesindeki
  `invitations` alanı · ortak paket: `@shared/staff` (`staffInviteSchema`, `STAFF_ROLES`), `@shared/auth`
  `inviteAcceptSchema`, `@shared/onboarding` `invitationsStepSchema`, `permissions.ts` `member.invite`, içe aktarma
  sonucundaki `portal` alanı.
- Y5: `invitations` tablosu, `get_invitation_preview`, `accept_invitation`, `create_parent_invitation`,
  `resend_parent_invitation`, `create_parent_invitations_bulk`; yönetici üyeliklerinin tek `owner`a inmesi (Hesaplar
  sayfası kalktığı için o güne dek üyelik arayüzden değiştirilemez — veri yalnız seed); kampüs personel ataması
  (`fetchMembers`, `user_locations`).
- Y4-11: bayat yorumlar (`giris-rolleri.ts`, `invite.tsx`, `okul/hesaplar.tsx`, `accept-invite` anan ~20 dosya —
  sunucu programı yorumları dahil), `app.css`teki rol renk token'ları ve `tests/kontrast.test.ts` rozet çiftleri,
  `tests/routes/settings-*.test.tsx` sahte `/settings/okul/hesaplar` rotaları, showcase'teki "Davetler" örnek metni.
- Y10 (hukuki metin, K-YW-53 — kullanıcı onayı ister): `features/legal/metinler.ts` ve platform metni bileşenlerinde
  daveti anan 7 satır.

**Koşudan çıkan ek devirler (2026-11-29):**

- Y4-10 ya da Y4-11: `supabase/functions/_shared/hukuki-surum.ts` artık hiçbir program tarafından ithal edilmiyor
  (yalnız iki test kullanıyor).
- Y4-11: `children/messages.ts`teki "portal erişimi olan tüm velileri" cümlesi (Y4-9a'dan kalma arayüz metni) ·
  `features/shared/edge-error.ts`, `personel-listesi.tsx`, `routes/lottery/applications.tsx`, `badge.tsx`,
  `consent-badge.tsx`, `sinif-karti.tsx`, `classes/index.tsx`, `tokens-section.tsx`, `kisiler-bolumu.tsx` yorumları
  (silinen `accept-invite`, `RoleBadge`, `canInvite` adlarını anıyor) · `sss.ts`te boş kalan `sss-yonetici-5` numarası.
- Y7 (giriş ekranı): marka panelindeki "veliniz de gelişmeleri anında görsün" cümlesi (veli portalı yok).

## Onay

- [x] Paket kartı (dört paket, silme listesi 17 dosya, kabul ölçütleri, F1–F11 — F11 önceden onaylı istisna dahil) —
      2026-11-29 "Onaylıyorum"
