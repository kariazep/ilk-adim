# G61 — Giriş deneyimi stratejik paketi · Tasarım (2026-09-16)

**Üst belge:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 6 (6.1-6.4) ←
`docs/audit/42-giris-denetimi.md` §5 (stratejik 3 paket) + §9.3 (ertelenen minor'lar).
**Yöntem:** `fable-opus-sonnet` iş akışı, dalga başına bir koşu; Fable kod yazmaz.
**Durum:** kullanıcı kararları K1-K4 alındı (2026-09-16), tasarım bölümleri 1-4 onaylı. **KAPANDI 2026-09-16** — rapor `docs/audit/64-giris-deneyimi.md`; §2.4 Rev. 1 (bekçi nesneleri) koşuda eklendi.

## 0. Kapsam ve kararlar

Keşif (Fable, bugünkü koda karşı grep; alt ajan yok):

| Kalem | Bugünkü durum | Kaynak |
|---|---|---|
| 6.1 Mobil veli kapısı | **BAYAT** — form sütununda `lg:hidden` ön-kayıt bağlantısı (G42 T11); "kura 15 Ağustos" rozeti kaynakta yok | `routes/auth/login.tsx:314-319`, `login.test.tsx:352` |
| 6.2 Güven bloğu | **AÇIK** — güven şeridi "KVKK uyumlu · Kimlik verileri şifreli" tek bağlantı sunmuyor; register'da onay yok; `HukukiMetinBlok` auth rotalarında 0 kullanım | `messages.ts:83`, `register.tsx` |
| 6.2 plan hatası | G42 §5 "`HukukiMetinBlok` hazır" demiş; o bileşen **bir okulun** `legal_texts` metnini gösterir (org-kapsamlı tablo, `consent_type in ('photo','health_data','kvkk_aydinlatma')`). Giriş/kayıt ekranı çok kiracılı kapıdır, okul bağlamı YOK. Repoda **platform düzeyinde** hukuki metin yok (`legal/` altında yalnız `kvkk-basvuru.md` + `incident.md` taslakları) | `prereg/components/sihirbaz-adimlari.tsx:67`, `20260819100000_g26_riza_sema.sql:72-85`, `ls legal/` |
| 6.2 hukuki rol | Çocuk/veli verisinde okul = veri sorumlusu, platform = veri işleyen (§16). **Hesap sahibinin kendi verisinde** (ad, e-posta, oturum/IP, MFA, denetim kaydı) platform = veri sorumlusudur — ayrı aydınlatma yükümlülüğü (KVKK m.10) | `teknik-mimari.md` §16 md.1 |
| 6.2 destek adresi | `DESTEK_EPOSTA` var (geçici gmail; U3 domain+Resend sonrası tek satırla `destek@…`) — tek tüketici askıda-okul ekranı | `lib/destek.ts:6`, `organization-suspended.tsx:131` |
| 6.3 rate-limit | `over_request_rate_limit` "biraz bekleyip" — süre yok. GoTrue `sign_in_sign_ups` / `token_verifications` penceresi SABİT 5 dk (yalnız sayı ayarlanır: config.toml 30/5 dk IP-başına). auth-js `AuthApiError` yalnız `status`+`code` taşır, `Retry-After` başlığı istemciye ULAŞMAZ | `features/auth/messages.ts:363`, `supabase/config.toml:206-209`, `node_modules/@supabase/auth-js/dist/main/lib/fetch.js` |
| 6.3 e-posta limiti | `over_email_send_rate_limit` "biraz bekleyip"; GoTrue `max_frequency` varsayılanı 60 sn (yerel config 1 sn; canlı panel değeri 🔒) | `messages.ts:349`, `config.toml:230` |
| 6.3 MFA EF | `manage-mfa` `hiz_siniri` üç farklı pencereden gelir: kod doğrulama 5/5 dk, kurtarma 5/1 saat, yeniden üretim 5/1 saat — tek metinle süre söylenemez | `manage-mfa/index.ts:260,297,340` |
| 6.4 beni-hatırla accname | **BAYAT** — `id`/`htmlFor` bağlaması (G42 O2) + test; Radix `<button role="checkbox">` labelable; tarayıcı teyidi görsel turda | `login.tsx:237-248`, `login.test.tsx:312` |
| 6.4 `aria-pressed` | **BAYAT** — rol kartlarında var | `login.tsx:170` |
| 6.4 MFA odak iadesi | **BAYAT** — kod + test (G42 O7/T14) | `dogrulama.tsx:143-145`, `dogrulama.test.tsx:202` |
| 6.4 bayat hata | MFA doğrulama `setMod` `sunucuHata`yı temizlemiyor — kurtarma moduna geçince kod hatası `FormHata` olarak kalabilir (T14 gözlemi) | `dogrulama.tsx:151-156,220` |
| 6.4 iki toggle aynı ad | reset ekranında iki `SifreAlani` → iki "Şifreyi göster" düğmesi aynı erişilebilir ad (T12); invite/register tek alan | `sifre-alani.tsx:22`, `reset-password.tsx:96-118` |
| 6.4 sunucu hatası odağı | Yalnız MFA'da odak iadesi var; login/register/forgot/reset/invite/admin-login hatadan sonra odağı bırakmıyor | `routes/auth/*.tsx` catch dalları |
| 6.4 `FormHata` yerleşimi | 6 ekranda düğmenin hemen üstünde; farklar yalnız sarmalayıcı `gap` değerleri (T3 gözlemi) — DOM zaten tutarlı | `grep -n "<FormHata" routes/auth` |
| Hukuki metin emsali | G31 v2.0 metinleri "EN İYİ ÇABA, hukuki tavsiye değildir, yayın öncesi hukukçu incelemesi ÖNERİLİR" başlığıyla YAYINDA; hukukçu (U1) 🔒 açık | `20260826100000_g31_hukuki_metin_v2.sql` baş yorumu, `teknik-mimari.md` §19 2026-08-20 |
| Hesap oluşturma yolları | (1) `/register` → `supabase.auth.signUp` + `options.data.full_name`; (2) `/invite/:token` → EF `accept-invite` `action='register'` → `auth.admin.createUser({ user_metadata: { full_name } })`; ikisi de `handle_new_user` tetikleyicisiyle `profiles` satırı açar | `features/auth/api.ts:50-61,132-138`, `accept-invite/index.ts:44-70`, `20260727214711_platform.sql` |
| E2E etkisi | 3 spec kayıt/davet formunu UI'dan doldurur: `temel-akis` (register), `davet-giris` (invite), `iletisim` (invite ×2) | `apps/web/e2e/*.spec.ts` |

**Kullanıcı kararları (2026-09-16):**
- **K1 (B)** İki metin: **Platform Aydınlatma Metni** + **Kullanım Koşulları**; register'da iki ayrı zorunlu kutu ("okudum" / "kabul ediyorum"). Hukukçu iki metni inceler.
- **K2 (A)** Onay kaydı ayrı tablo `user_legal_acceptances` (satır başına kullanıcı · metin türü · sürüm · kanal · sunucu zamanı); satır değiştirilemez/silinemez; kullanıcı yalnız kendi satırını okur.
- **K3 (A)** Davetle açılan hesaplar da kapsamda: `/invite/:token` "hesap oluştur" formunda aynı iki kutu; sürümler EF üzerinden meta veriye gider. Oturumlu "kabul et" dalı (hesap zaten var) değişmez.
- **K4 (B)** Gösterim yalnız modal; kamu rotası YOK.
- **Bölüm 1-4 onayı:** metinler koda gömülü sürümlü sabit; işletmeci kimliği metne gömülmez (modal üst satırı); "taslak" rozeti ekranda YOK; 6.3 sayaç yok, yalnız metin; MFA EF `hiz_siniri` dokunulmaz; 6.4 kapsamı = toggle adları + bayat hata + odak iadesi; `FormHata` yerleşim kuralı belge.

**Bilinçli sınırlar (kararla bağlı):**
- Sürüm **istemci beyanıdır**: sunucu sürüm beyaz listesi tutmaz. Gerekçe: metin ve sürümü aynı dağıtımın kodundadır — belirli bir tarihte canlıda yalnız tek sürüm vardı, git geçmişi kanıttır; meta veriyi çarpıtan kullanıcı yalnız kendi kaydını bozar. Sunucu tarafında bağlayıcı olan **zaman damgası (`now()`) ve biçim CHECK**'idir.
- Metin sürümü yükselince mevcut hesaplara "yeniden kabul" kapısı BU işte YOK; yalnız yeni hesaplar yeni sürümü kaydeder. Gelecek karar (hukukçu turu sonrası) olarak §7'de.
- İşletmeci unvan/adres bilinmiyor; modal satırı `URUN_ADI` + `DESTEK_EPOSTA` gösterir; unvan hukukçu turunda eklenir (kullanıcı vermedi, 2026-09-16).

## 1. Hukuki metinler, modal, altbilgi (Dalga B)

### 1.1 `features/legal/` (YENİ özellik klasörü)

```
apps/web/src/features/legal/
  surumler.ts              — { platform_aydinlatma: 'v0.1-2026-09', kullanim_kosullari: 'v0.1-2026-09' } + tür birliği (KÜÇÜK; register/invite paketine girer; başlıklar messages.ts'te)
  metinler.ts              — iki metin GÖVDESİ (yalnız modal chunk'ı import eder; giriş/kayıt paketine GİRMEZ)
  messages.ts              — LEGAL_METIN (altbilgi/modal/onay kutuları sözlüğü)
  components/
    platform-metin-modal.tsx  — lazy; Dialog: başlık = metin başlığı, DialogDescription = "Sürüm v0.1-2026-09",
                                üst satır "İşletmeci: {URUN_ADI} · İletişim: {DESTEK_EPOSTA}", gövde whitespace-pre-wrap
                                max-h-[60vh] overflow-y-auto (HukukiMetinModal:112 ile AYNI mevcut sınıf)
    hukuk-altbilgi.tsx        — üç öğe (Aydınlatma Metni · Kullanım Koşulları · Destek); modal state'i burada
    hukuk-onay-kutulari.tsx   — iki Checkbox + etiket + "Oku" düğmesi + hata satırı; RHF Controller ile
```

- `HukukiMetinTuru = 'platform_aydinlatma' | 'kullanim_kosullari'` (`surumler.ts`); DB CHECK'i ile birebir (§2.4 parite testi).
- Sürüm deseni tek yerde tanımlı: `^v\d+\.\d+-\d{4}-\d{2}$` — istemci (`surumler.ts` testi), EF (`_shared/hukuki-surum.ts`), SQL CHECK (migration). Üçü parite bekçisiyle kilitli (§4).
- Metinler **düz metin** (markdown yok; satır sonu + büyük harfli bölüm başlıkları). Uzunluk tavanı 12 000 karakter/metin (DB `legal_texts` 20 000 tavanıyla uyumlu, modal kaydırması makul). Dosya başı yorumu G31 çerçevesiyle aynı: "mevzuat aktarımına dayalı EN İYİ ÇABA, hukuki tavsiye DEĞİLDİR; yayın öncesi hukukçu incelemesi bekliyor (U1)". Ekranda "taslak" rozeti YOK.
- Okul adı/e-posta/kimlik sabiti metne GÖMÜLMEZ (CLAUDE.md kuralı + org metinlerindeki K8 ilkesi). İşletmeci satırı modalda canlı sabitten basılır.

### 1.2 Metin ana hatları (Sonnet yazar; başlıklar bağlayıcı, gövde en iyi çaba)

**Platform Aydınlatma Metni** (KVKK m.10 + Aydınlatma Tebliği m.5 unsurları):
1. Veri sorumlusu: platform işletmecisi (kimlik/iletişim modal üst satırında — metin "işbu metnin üstünde belirtilen işletmeci" der).
2. Kimin verisi: hesap sahipleri (kurucu, yönetici, öğretmen, muhasebe, veli hesapları).
3. İşlenen veriler: ad soyad, e-posta, şifre özeti (düz şifre saklanmaz), oturum ve IP kayıtları (Supabase Auth), iki aşamalı doğrulama sırları, denetim kayıtları (`audit_log`), destek talepleri.
4. Amaç ve hukuki sebep: hesap açma ve hizmetin sunulması (m.5/2-c sözleşmenin ifası); güvenlik, kötüye kullanım önleme, denetim izi (m.5/2-f meşru menfaat); yasal yükümlülük (m.5/2-ç).
5. Aktarım: Supabase (barındırma/kimlik doğrulama, Frankfurt/AB — yurt dışına aktarım sayılabilir), Cloudflare Turnstile (yalnız etkinse, robot doğrulaması), Sentry (hata kayıtları, AB). Yapay zekâ asistanı hesap verisi işlemez (okulun kendi metninin konusu).
6. Saklama: hesap silinene kadar; denetim kayıtları için okulun belirlediği/mevzuattaki süre; silme talebi destek adresine.
7. Haklar (m.11) + başvuru yolu (destek e-postası; Tebliğ'e uygun yazılı başvuru).
8. **Çocuk ve veli verilerinde veri sorumlusu OKULDUR** — o veriler için okulun aydınlatma metni geçerlidir (veli portalı "Onaylarım" ekranı).
9. Değişiklik ve sürüm.

**Kullanım Koşulları:**
1. Taraflar ve kabul (hesap açarak kabul; kurucu okul adına kabul eder).
2. Hizmet tanımı (çok kiracılı okul yönetim sistemi; modüller özetle).
3. Hesap ve güvenlik (doğru bilgi, şifre gizliliği, iki aşamalı doğrulama, paylaşılan cihaz uyarısı).
4. Deneme ve abonelik (14 gün ücretsiz deneme, kredi kartı gerekmez; abonelik talebi platform üzerinden; paket sınırları; süre bitince salt-okuma/askı davranışı — §5.3/§7.2 abonelik kapısı).
5. Okulun yükümlülükleri (veri sorumlusu; veli aydınlatma ve açık rızaları; mevzuata uygunluk; personelin yetki disiplini).
6. Platformun yükümlülükleri (veri işleyen; veri işleme sözleşmesi; güvenlik önlemleri; yedekleme; bildirim).
7. Yasak kullanımlar (kötüye kullanım, üçüncü kişi verisi, güvenlik ihlali denemeleri, hukuka aykırı içerik).
8. Askıya alma ve fesih (ödeme/ihlal; okulun feshi; platformun bildirimli feshi).
9. Verilerin iadesi ve silinmesi (dışa aktarma; hesap/okul silme; KVKK talep akışı).
10. Sorumluluğun sınırı ve hizmet düzeyi (makul çaba; planlı bakım; veri kaybı sınırı).
11. Değişiklikler ve sürüm (yeni sürüm; bildirim).
12. Uygulanacak hukuk ve yetki (Türkiye Cumhuriyeti hukuku; İstanbul mahkemeleri — hukukçu teyidi).
13. İletişim (destek e-postası).

### 1.3 Altbilgi yerleşimi

- `components/layout/auth-layout.tsx`: kartın (`<main>`) altına `<HukukAltbilgi />` — register · forgot · reset · verify-email · invite · `/admin/login` · `/auth/dogrulama` · no-organization · subscription-expired · organization-suspended otomatik kazanır. Landmark: `<footer>` etiketi, `main` DIŞINDA (G42 K5 landmark sözleşmesi bozulmaz).
- `routes/auth/login.tsx`: güven şeridi `<p>` KALIR (metin aynen), hemen altına `<HukukAltbilgi />` (form sütununun son öğesi). `AuthSplitLayout`'a DOKUNULMAZ.
- Altbilgi öğeleri: `Button variant="ghost" size="sm"` (modal açar) ×2 + `Button asChild variant="ghost" size="sm"` → `<a href="mailto:{DESTEK_EPOSTA}?subject=…">` (askıda-okul ekranı kalıbı). Ham `<button>`/`<a>` düğme YOK. Öğeler arasında `·` ayırıcı `aria-hidden`.
- Modal yalnız `acik !== null` iken mount edilir (`lazy` + `Suspense fallback={null}`); giriş paketine metin gövdesi GİRMEZ (HukukiMetinModal çağıran kuralı).

### 1.4 Onay kutuları

- Her kutu: `Checkbox` (`components/ui`) + `<label htmlFor>` düz metin ("Platform Aydınlatma Metni'ni okudum" / "Kullanım Koşulları'nı kabul ediyorum") + etiketin DIŞINDA `Button variant="ghost" size="sm"` "Oku" (`aria-label`: "Platform Aydınlatma Metni'ni oku"). Etiket içine düğme GÖMÜLMEZ (iç içe etkileşimli içerik; etiket tıklaması düğmeyi tetiklerdi).
- Hata: RHF `Controller` ile; hata varken `Checkbox error` + `aria-describedby` → `<p id role="alert">` "Devam etmek için onaylamalısın". `FormField` kullanılmaz (etiketi kontrolün ÜSTÜNE koyar; kutu etiketi sağda olmalı) — `FormField`'ın id/describedby sözleşmesi elle uygulanır.
- İki kutu `min-h-touch` isabet alanı (login beni-hatırla kalıbı).

### 1.5 Sözlük (`features/legal/messages.ts`, `LEGAL_METIN`)

`altbilgi.{aydinlatma, kosullar, destek, destekKonu(urun)}` · `modal.{surum(s), isletmeci, iletisim}` (kapatma düğmesi Dialog'un kendi `Kapat`ı) · `onay.{aydinlatmaEtiket, kosullarEtiket, oku, okuAria(baslik)}` (zorunluluk mesajı zod şemasında — `resetPasswordSchema`'nın 'Şifreler eşleşmiyor' emsali) · `baslik.{platform_aydinlatma, kullanim_kosullari}` (başlıklar `surumler.ts`'te değil burada; `surumler.ts` yalnız tür + sürüm + desen). Tüm görünen metin sözlükten; `login.guvenSeridi` DEĞİŞMEZ.

## 2. Onay kaydı: şema, istemci, EF, veritabanı (Dalga A + B)

### 2.1 `packages/shared/src/auth.ts`

```ts
// zod 4: `z.literal(true)` çıkarımı `true` literal tipi verir (RHF `defaultValues: false` ile tip çatışması) — refine kullanılır.
const onayZorunlu = z.boolean().refine((v) => v === true, { message: 'Devam etmek için onaylamalısın' });
export const registerSchema = z.object({ fullName, email: emailSchema, password, aydinlatmaOkundu: onayZorunlu, kosullarKabul: onayZorunlu });
export const inviteAcceptSchema = z.object({ fullName, password, aydinlatmaOkundu: onayZorunlu, kosullarKabul: onayZorunlu });
```
`loginSchema`/`forgotPasswordSchema`/`resetPasswordSchema` DEĞİŞMEZ. Türler (`RegisterInput`, `InviteAcceptInput`) otomatik genişler; `defaultValues` `false`.

### 2.2 İstemci API (`features/auth/api.ts`)

- `signUpOwner`: `options.data = { full_name, legal_aydinlatma_surum: HUKUKI_METIN_SURUMLERI.platform_aydinlatma, legal_kosullar_surum: HUKUKI_METIN_SURUMLERI.kullanim_kosullari, legal_kanal: 'register' }`. Şema zaten `true` zorunlu kıldığından API'de ikinci kapı YOK (tek kaynak: şema).
- `registerInvitee(token, input)`: gövdeye `aydinlatmaSurum`, `kosullarSurum` eklenir (istemci `surumler.ts`'ten okur). Kanal EF'te basılır.

### 2.3 Edge Function `accept-invite` (`action='register'`)

- Yeni saf modül `supabase/functions/_shared/hukuki-surum.ts` (Deno'ya özgü sözdizimi YOK; `rol-mantik.ts` kalıbı): `HUKUKI_SURUM_DESENI` + `hukukiSurumGecerliMi(deger: unknown): deger is string` (string, ≤ 40 karakter, desen).
- `register` dalı: `aydinlatmaSurum`/`kosullarSurum` geçersizse **400 `bilinmeyen`** (fullName/password kısa dalıyla aynı sınıf — UI zaten engeller; yeni hata kodu/sözlük girişi AÇILMAZ). Geçerliyse `user_metadata: { full_name, legal_aydinlatma_surum, legal_kosullar_surum, legal_kanal: 'invite' }`.
- `accept` dalı ve `known` listesi DEĞİŞMEZ.

### 2.4 Migration `supabase/migrations/20260916100000_g61_hukuki_onay.sql`

Damga dizindeki en büyük `20260914110000`'den büyük (CLAUDE.md kuralı). Baş yorumda geri alma SQL'i: `drop table if exists public.user_legal_acceptances;` + `handle_new_user` eski gövdesi (`20260727214711_platform.sql` metni aynen).

```sql
create table public.user_legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  metin_turu text not null check (metin_turu in ('platform_aydinlatma','kullanim_kosullari')),
  surum text not null check (surum ~ '^v[0-9]+\.[0-9]+-[0-9]{4}-[0-9]{2}$' and char_length(surum) <= 40),
  kanal text not null check (kanal in ('register','invite')),
  accepted_at timestamptz not null default now(),
  constraint user_legal_acceptances_tekil unique (user_id, metin_turu, surum)
);
comment on table public.user_legal_acceptances is 'G61 — hesap sahibinin platform hukuki metin onayları (aydınlatma okundu / koşullar kabul). organization_id YOK: hesap düzeyi, profiles gibi (§4 istisnası). Yazma yalnız handle_new_user tetikleyicisiyle; istemci yazamaz/silemez.';
alter table public.user_legal_acceptances enable row level security;
create policy "user_legal_acceptances_select_own" on public.user_legal_acceptances
  for select using (user_id = auth.uid());
-- yazma politikası YOK (insert/update/delete istemciden imkânsız)
grant select on public.user_legal_acceptances to authenticated;   -- G40 kapalı model: açık grant
-- Repo kalıbı (Dalga A koşusunda ortaya çıktı, spec Rev. 1): RLS açık HER yeni public tablo
-- iki bekçi nesnesi taşır — 66_mfa_aal_politika.sql #11 ve 90_g38_destek_oturumu.sql #53
-- kör-tarama assert'leri onlarsız KIRMIZI döner (20260914100000_g60b_platform_duyuru.sql emsali):
create policy mfa_aal2_kapisi on public.user_legal_acceptances as restrictive to authenticated
  using (coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2' or not (select public.mfa_dogrulanmis_faktor_var()));
create trigger destek_yazma_bekci
  before insert or update or delete or truncate on public.user_legal_acceptances
  for each statement execute function public.destek_yazma_bekci();
```
Restrictive politika yalnız daraltır (erişim yolu açmaz); destek bekçisi `auth.uid()` null iken (GoTrue/tetikleyici/fikstür) sıfır
maliyetle geçer. Geri alma yorumu iki nesneyi de kapsar.

`handle_new_user` (DEFINER, `set search_path = public`) genişler: profil satırından SONRA, `raw_user_meta_data`'daki `legal_kanal` (`register`|`invite`) ve desene uyan `legal_aydinlatma_surum` / `legal_kosullar_surum` varsa ilgili satır(lar) yazılır; kanal geçersiz/eksik ya da sürüm desene uymuyorsa O satır ATLANIR, profil yine açılır (kapı arayüzdedir; sunucu kaydeder). Aynı dosyada üçlü `revoke all on function public.handle_new_user() from public, anon, authenticated;` (kural; `create or replace` ACL'yi korur, yine yazılır). `service_role` grant'i YOK (bugün okuyan yok; platform paneli isterse ayrı migration).

- `on delete cascade`: hesap silinince onay satırı da gider (KVKK silme akışıyla tutarlı; "hesapsız kanıt" tutulmaz — bilinçli).
- `organization_id` YOK — CLAUDE.md §4 "her domain tablosunda ilk kolon org_id" kuralının **bilinçli istisnası**: hesap düzeyi tablo (`profiles` ile aynı sınıf). teknik-mimari §7.2u'da istisna gerekçesi yazılır; §4.1 tablo listesine "hesap düzeyi (org_id yok): profiles, user_legal_acceptances" notu.

### 2.5 pgTAP `supabase/tests/database/111_g61_hukuki_onay.sql`

Fikstür: `insert into auth.users (…, raw_user_meta_data)` kalıbı (`74_g26_erisim_logu.sql:47`), öneki `63`, 5 hesap (tam meta veri register · tam invite ·
meta verisiz · bozuk ilk sürüm · kanalsız). Kesin assert listesi planda (Dalga A / A4, **17 assert**): profil + onay satırları + kanal + sunucu
zamanı + atlama dalları (bozuk sürüm, kanal yok) + izolasyon pozitif/negatif + authenticated insert/update/delete `42501` + anon select `42501` +
tekil kısıt `23505`.
`plan(N)` güncel; grant paritesi `95_g40_grant_paritesi.sql` tarafından otomatik ölçülür (tablo `postgres` sahipli, `public` şeması).

### 2.6 Parite bekçileri (vitest)

- `apps/web/tests/functions/hukuki-surum.test.ts`: `_shared/hukuki-surum.ts` saf import (rol-mantik kalıbı) — geçerli/geçersiz örnekler; `HUKUKI_METIN_SURUMLERI`'nin iki değeri desenden geçer.
- `apps/web/tests/legal-sql-paritesi.test.ts` (`platform-sabit-sql-paritesi.test.ts` kalıbı): migration dosyasındaki CHECK deseni (`^v[0-9]+\.[0-9]+-[0-9]{4}-[0-9]{2}$`) ile `_shared/hukuki-surum.ts` deseninin eşdeğerliği (aynı test dizisi iki desenden aynı sonucu verir) + `metin_turu` CHECK listesinin `HukukiMetinTuru` birliğiyle birebir olduğu.

## 3. Küçük dalga: 6.3 + 6.4 (Dalga C)

### 3.1 Rate-limit metinleri (6.3)

| Anahtar | Dosya | Yeni metin |
|---|---|---|
| `over_request_rate_limit` | `features/auth/messages.ts` `AUTH_HATA_MESAJLARI` | "Çok fazla deneme yapıldı. 5 dakika bekleyip tekrar dene." |
| `over_request_rate_limit` | `features/mfa/messages.ts` `hatalar` (GoTrue SDK kodu — kurulum sihirbazı) | aynı metin |
| `over_email_send_rate_limit` | `features/auth/messages.ts` | "Çok sık e-posta istendi. 1 dakika bekleyip tekrar dene." |
| `hiz_siniri` (EF) | `features/mfa/messages.ts` | **DEĞİŞMEZ** (üç pencere; §7 devir) |

Sayaç/geri sayım YOK (MFA "sayaç yok" kararıyla tutarlı; `dogrulama.test.tsx:216`). Yorum satırında kaynak: GoTrue penceresi sabit 5 dk; e-posta 60 sn varsayılan, canlı 🔒 teyit (`docs/audit/42` §9.4 #2 ile birleşir).

### 3.2 `SifreAlani` erişilebilir ad çifti

`SifreAlaniProps` + `toggleEtiketi?: { goster: string; gizle: string }`; verilmezse bugünkü `login.sifreGoster/sifreGizle`. Reset ekranı: yeni şifre → `AUTH_METIN.reset.yeniSifreGoster/Gizle` ("Yeni şifreyi göster/gizle"), tekrar → `reset.sifreTekrarGoster/Gizle` ("Şifre tekrarını göster/gizle"). Login/admin-login/register/invite DEĞİŞMEZ → e2e `getByRole('textbox', { name: /^Şifre/ })` ve `Şifreyi göster` seçicileri etkilenmez.

### 3.3 Bayat sunucu hatası

`dogrulama.tsx`: `setMod(…)` çağrıları `setSunucuHata(null)` ile birlikte (tek yardımcı `moduDegistir`). Kurtarma dalı zaten toast kullanır; kod dalına dönüşte de temiz.

### 3.4 Sunucu hatası sonrası odak iadesi (MFA O7 kalıbının genelleştirilmesi)

| Ekran | Hata sonrası odak | Not |
|---|---|---|
| `login.tsx`, `admin-login.tsx` | `form.setFocus('password', { shouldSelect: true })` | yeniden yazınca üstüne yazar |
| `register.tsx`, `forgot-password.tsx` | `form.setFocus('email')` | "hesap zaten var" / limit |
| `reset-password.tsx` | `form.setFocus('password')` | |
| `invite.tsx` (oturumsuz form dalı) | `form.setFocus('password')` | `kullanici_zaten_var` dalı hariç (form kalkar) |

`catch` içinde `setSunucuHata(...)` sonrası tek satır; `form.handleSubmit` bittiğinde `isSubmitting` düşer, `setFocus` RHF ref'iyle çalışır (disabled input sorunu yok — alanlar submit sırasında disabled edilmiyor). `admin-login.tsx` üç aşamalı akışta yalnız `reddedildi` dalında.

### 3.5 `FormHata` yerleşim kuralı (belge, kod değişmez)

teknik-mimari §10.3'e tek cümle: "`FormHata` her auth formunda ana düğmenin hemen üstünde, formun kendi `gap`inde, ek sarmalayıcı olmadan durur; yeni submit `setSunucuHata(null)` ile başlar; mod/dal değişimi hatayı temizler." Bugünkü DOM uyuyor.

## 4. Test özeti

| Katman | Dosya | Ölçüt |
|---|---|---|
| pgTAP | `111_g61_hukuki_onay.sql` | §2.5 → plan A4, 17 assert |
| EF saf | `tests/functions/hukuki-surum.test.ts` | desen + sürüm sabitleri |
| SQL parite | `tests/legal-sql-paritesi.test.ts` | desen + tür listesi |
| register | `tests/routes/register.test.tsx` | kutular işaretsiz → 2 `role=alert`, `signUpOwner` ÇAĞRILMAZ · işaretli → `signUpOwner` meta veri sürüm + `legal_kanal='register'` · "Oku" modalı açar (başlık + sürüm) |
| invite | `tests/routes/invite.test.tsx` | işaretsiz → çağrı yok · işaretli → `registerInvitee` gövdesi 2 sürüm · oturumlu dal kutu YOK |
| altbilgi | `tests/ui/auth-layout.test.tsx` + `tests/routes/login.test.tsx` | üç öğe; mailto `DESTEK_EPOSTA`; modal lazy (kapalıyken DOM'da yok) |
| modal | `tests/features/legal/platform-metin-modal.test.tsx` | başlık, sürüm satırı, işletmeci satırı `URUN_ADI`+`DESTEK_EPOSTA`, gövde `metinler.ts` içeriği |
| 6.3 | `tests/features/auth-messages.test.ts` (mevcut) + `tests/features/mfa-sdk-error.test.ts` (mevcut) | iki metin "5 dakika"/"1 dakika" içerir; MFA SDK `over_request_rate_limit` "5 dakika"; EF `hiz_siniri` değişmedi |
| 6.4 | `tests/routes/password-reset.test.tsx`, `dogrulama.test.tsx`, 6 ekran testi | iki toggle farklı ad · mod geçişinde alert kaybolur · hata sonrası `document.activeElement` beklenen alan |
| Bekçiler | h1 kapısı, design-guard, gömülü metin, appshell-lazy, bundle | yeşil; login entry chunk'ında `metinler.ts` YOK (`appshell-lazy-guard` kalıbıyla `import.meta.glob(?raw)` kaynak bekçisi `tests/legal-lazy-guard.test.ts`: `routes/auth/login.tsx`, `components/layout/auth-layout.tsx`, `features/legal/components/hukuk-altbilgi.tsx`, `hukuk-onay-kutulari.tsx` `metinler.ts`'i statik import ETMEZ; yalnız `platform-metin-modal.tsx` eder) |
| EF | `npx -y deno@2 check supabase/functions/accept-invite/index.ts` | temiz |
| E2E | `temel-akis`, `davet-giris`, `iletisim` | iki kutu `check()`; Fable yerelde 3 spec yeşil (Dalga D) |
| Görsel | Playwright MCP | login/register/invite/reset × 1280/375 × açık/koyu; modal; a11y ağacında kutu adları + iki farklı toggle adı |

## 5. Güvenlik ve kısıtlar

- İstemci `user_legal_acceptances`'a yazamaz/silemez (RLS yazma politikası yok; grant yalnız select). Tetikleyici DEFINER, `search_path = public`.
- Meta veri kullanıcı tarafından SONRADAN değiştirilebilir (`updateUser`), ama tetikleyici yalnız INSERT anında okur — sonraki değişiklik kaydı etkilemez.
- Sürüm beyanı istemciden; sunucu zaman damgası + biçim CHECK bağlayıcı (§0 gerekçesi).
- `service_role` anahtarı frontend'e girmez; EF `createUser` zaten service ile.
- Hukuki metinler "hukuki tavsiye değildir"; hukukçu turu 🔒 U1 — metin değişince yalnız `metinler.ts` + `surumler.ts` sürümü yükselir, şema değişmez.
- Bundle: metin gövdeleri yalnız modal chunk'ında; `surumler.ts` küçük.

## 6. Kapsam dışı / bilinçli sınırlar

- 6.1, beni-hatırla accname, `aria-pressed`, MFA odak iadesi: BAYAT (§0) — kod yok; accname tarayıcı teyidi görsel turda.
- MFA EF `hiz_siniri` süresi: EF `RateLimitExceededError`'a `retryAfterSec` taşıyıp istemciye vermek ayrı iş (Faz 8 devri).
- Yeniden kabul kapısı (sürüm yükselince mevcut hesaplar): hukukçu turu sonrası karar.
- Platform paneli "onay sürümü" görünümü: `service_role`/RPC yok; talep gelince.
- Kamu rotası (`/hukuk/...`): K4 ile reddedildi.
- `legal/aydinlatma.md`-tarzı ikinci kopya: YOK (tek kaynak `metinler.ts`); `legal/README.md` işaretçi (Dalga E).
- e2e helper'ları (`helpers/giris.ts`) değişmez; yalnız 3 spec.

## 7. Uygulama sırası (writing-plans için)

| Dalga | İçerik | Koşu |
|---|---|---|
| A | migration + pgTAP 111 + `_shared/hukuki-surum.ts` + EF register dalı + `packages/shared` şema + 2 parite/EF testi | fable-opus-sonnet |
| B | `features/legal/*` (surumler/metinler/messages/3 bileşen) + `api.ts` (signUpOwner, registerInvitee) + register/invite/login/auth-layout + import bekçisi + testler + 3 e2e spec | fable-opus-sonnet |
| C | 6.3 metinler + `SifreAlani` etiket çifti + dogrulama mod temizliği + 6 ekran odak iadesi + testler | fable-opus-sonnet |
| D | Fable: `npm run build`/`lint`/tam vitest/pgTAP/deno check; 3 e2e spec yerelde; görsel tur; kusur → D-1 | Fable (+ gerekirse koşu) |
| E | `docs/audit/64-giris-deneyimi.md` · teknik-mimari §5.3, §7.2u (YENİ), §10.3, §16, §19 · CLAUDE.md damga `20260916100000` · yol haritası Faz 6 KAPANDI + bayat tablo · `legal/README.md` · hafıza | Fable |

Her dalga ayrı commit (`feat(g61): …` / `docs(g61): …`), yalnız yerel; push aşama kapanışı kararıyla.
