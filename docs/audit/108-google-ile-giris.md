# Rapor 108 — Google ile giriş (G108): üç ekranda "Google ile devam et", giriş sonrası kapı (şifre yenileme + hukuki onay), herkese açık hukuki sayfalar, Hesabım "Giriş yöntemi"

Tarih: 2026-10-14 · Durum: **KAPANDI — yerel `dev`, push yok; canlıya çıkış 🔒 kullanıcı adımlarına bağlı (§7)** ·
Spec: `docs/superpowers/specs/2026-10-13-g108-google-ile-giris-design.md` (Sürüm 3; `a11bb7fd` → `a0e60cee`, §11 bağımsız
doğrulama) · Plan: `docs/superpowers/plans/2026-10-14-g108-google-ile-giris.md` (`6ff0c912`; koşu kayıtları §3–§7) ·
Kullanıcı adımları: `docs/superpowers/checklists/2026-10-14-g108-google-kullanici-adimlari.md`.

## 1. Kapsam ve kararlar

- Kullanıcı talebi (2026-10-13): "Sosyal medya hesaplarıyla (Google, Facebook vb.) üyelik ve giriş sistemi için çalışma
  yapalım." Brainstorming (architectural) → spec → plan → beş koşu + bir mini koşu. Kararlar (birebir):
  **K-G108-1** "Tüm okul kullanıcıları" — düğme `/login`, `/register`, `/invite/:token`'da; platform kapısı `/admin/login`
  HARİÇ · **K-G108-2** "Yalnız Google" — Facebook / Apple ayrı karar · **K-G108-3** "Güncel sürümü onaylamamış herkese" —
  giriş sonrası hukuki onay kapısı (mevcut kullanıcılar yayından sonra bir kez görür) · **K-G108-4** "Herkese açık hukuki
  sayfalar ekle" (`/hukuki/aydinlatma`, `/hukuki/kosullar`; G61 K4 "yalnız modal" kararı güncellendi) · **K-G108-5** spec
  onayı · **K-G108-6** "Evet, bu işte ekle" — Hesabım "Giriş yöntemi" kartı (şifre belirle / değiştir) · **K-G108-7**
  **"Şimdi ek önlem iste"** (önerilen "kabul + U3 sonrası" REDDEDİLDİ) — şifreli hesaba ilk Google bağlanmasında zorunlu
  yeni şifre + diğer oturumların kapatılması · **K-G108-8** plan onayı; plan onayı "Onayla, Koşu A'yı başlat".
- Tek tanımlar: istemci bayrağı `VITE_GOOGLE_GIRIS` (`'1'`, render anında okunur — Turnstile'ın inert kalıbı; deploy
  `vars.VITE_GOOGLE_GIRIS`, e2e `.env` `1`); yönlendirmeli (implicit) akış, `signInWithOAuth` + `prompt: 'select_account'`;
  dönüş sayfası `/auth/callback` (üç durum, `next` `guvenliFrom`dan geçer, hata dalında adres parçası temizlenir);
  `GirisSonrasiKapi` (`MfaChallengeGate`'ten sonra; `/onboarding` + `RequireOrg` ağacı; `/admin` dışında) iki adım —
  (1) `/auth/sifre-yenile` (işaret `user_metadata.google_sifre_yenilendi` = Google `identity_id`, `signOut({ scope:
  'others' })`), (2) `/auth/hukuki-onay` (RPC `hukuki_onay_ver`, kanal `oturum`; muaf: destek oturumu, aktif bakım
  duyurusu; `resetQueries` — G48 dersi); platform aydınlatma metni `v0.3-2026-10` ("GOOGLE İLE GİRİŞ" bölümü);
  Sentry `request.url` + breadcrumb adresleri ilk `?` ya da `#`ten kırpılır.
- Kapsam dışı (spec §9): Facebook / Apple, One Tap, PKCE, Supabase özel alan adı, kimlik bağlantısını kesme, gerçek
  Google turunun e2e'de koşması (sağlayıcı yerelde kapalı — kanıt 🔒 kapanış dumanı).

## 2. Yapılanlar

- **Koşu A (veritabanı, yapılandırma, fikstürler, metin sürümü — `d38909e3`):** migration
  `20261013100000_g108_hukuki_onay_oturum.sql` (`kanal` CHECK'e `oturum`; `hukuki_onay_ver(text, text)` DEFINER — kimliksiz
  `yetkisiz`, aal2 STRICT bloğu, null sürüm `gecersiz_surum`, tavan 20 satır `limit_asildi`, `check_violation` →
  `gecersiz_surum`, `on conflict … do nothing`, üçlü revoke + `authenticated` grant; `handle_new_user` `coalesce(full_name,
  name, '')`); pgTAP `140` (35) + `139` I grubu (37 → 38 ad); CLAUDE.md damgası; `config.toml` Google bloğu (yerelde kapalı,
  `env()` anahtarları) + `additional_redirect_urls`; `.env.example`, `saas-deploy.yml` (`vars.VITE_GOOGLE_GIRIS`),
  `saas-e2e.yml` (`.env` `VITE_GOOGLE_GIRIS=1`); `surumler.ts` `v0.3-2026-10` + metin bölümü; seed ve e2e fikstürlerine
  hukuki onay meta verisi (bu olmadan 26 spec kapıya takılırdı); `legal-sql-paritesi` seed/e2e paritesi;
  `@shared/auth` `legalAcceptSchema`.
- **Koşu B (düğme, dönüş sayfası, Sentry — `49fd8447`):** `signInWithGoogle(next?)`, `yeniSifreBelirle`,
  `digerOturumlariKapat`; `sosyal-giris.tsx` (`googleGirisAcikMi`, `GoogleIleDevamDugmesi` `type="button"`,
  `VeyaAyirici`), `public/google-g.svg` (design-guard hex kuralı src dışı); üç ekrana yerleşim (`cikisVeGiris`
  `state.from` korur); `routes/auth/callback.tsx` (üç durum, `adresHatasiOku`, `replaceState`); bekleyen rol işareti
  `anaokulu.sosyal-giris-rol`; `lib/sentry.ts` `kirp`.
- **Koşu C (giriş sonrası kapı — `5010a4a8`):** `sifre-yenileme.ts` (`sifreYenilemeGerekli` fail-open; `googleKimlikId`),
  `routes/giris-sonrasi-kapi.tsx`, `/auth/sifre-yenile`, `/auth/hukuki-onay`, `features/legal/api.ts`
  (`hukukiOnayDurumuQueryOptions` kullanıcı anahtarlı, `hukukiOnayVer`), router yerleşimi + kaynak bekçisi
  (`// G108 kapı bloğu sonu`), `/no-organization` oturum e-postası + davet ipucu, `/verify-email` Google ipucu.
- **Koşu D (hukuki sayfalar, altbilgi, Hesabım — `f39e48a3`):** `platform-metin-govdesi.tsx` (metinler.ts'in TEK statik
  importçusu; modal + sayfa ortak gövde), `routes/hukuki/metin.tsx` (kök düzey, guard'sız, kendi kabuğu, ham h1
  istisnası), altbilgi düğmeleri → sayfa bağlantısı (form içi "Oku" modalı korundu), `giris-yontemi-bolumu.tsx` +
  profil kartı `#ayar-giris-yontemi`, iki auth sayfasında G61 odak iadesi ve oturum kapatma hatasında kilitli alanlar;
  bekçiler (h1-parite istisnası, legal-lazy-guard 8 kaynak, router kaynak bekçisi `/hukuki/*`).
- **Koşu E (e2e ve belgeler — `c2be7d95`):** `apps/web/e2e/giris-google.spec.ts` (5 senaryo; kurulum.ts
  `hukukiOnaylariSil` servis rolü REST DELETE + `personelDavetiOlustur` `manage-staff` `invite`); altbilgi
  bağlantıları yeni sekmede (`target="_blank" rel="noopener noreferrer"` — yarım form kaybolmasın); `govdeSinifi` prop'u
  (açık sayfada tam akış, modalda 60vh kutusu aynen); dört bayat yorum; ayar araması "Giriş yöntemi" kaydı (43 → 44);
  `teknik-mimari.md` §5.3 / §5.4 / §6.3 / §7.2u / §7.2ad / §8.3 / §8.8 / §11.1 (39, 39a–39d) / §16; kullanıcı adımları
  checklist'i (Google Cloud dahil "Publish app" adımı).
- **Koşu E1 (mini — §8):** Koşu E'nin ret dışı dört bulgusu (belge + bir e2e yorumu).
- Toplam (spec `a0e60cee` → kapanış): 74+ dosya, ≈ +7,4 K / −0,5 K satır (belgeler dahil); 12 feat/docs commit'i.

## 3. Koşular

| Koşu | Kapsam | Sonuç | Kod | Ölçü |
|---|---|---|---|---|
| Spec doğrulama `wf_8302ac40-6b9` (2026-10-13/14) | salt okunur, 1 Opus + 2 Sonnet | 51 bulgu (9 yüksek / 16 orta / 26 düşük), 62 iddia doğrulandı → spec Sürüm 2 | — | ≈ 1,45 M |
| A `wf_918dc111-7ef` | T1–T5 (15 dosya) | kabul tur 0, devir 0 | `d38909e3` | 4 ajan · ≈ 1,48 M · 57 dk |
| B `wf_e1ff504a-d4b` | T6–T10 | kabul tur 0, devir 0 | `49fd8447` | 4 ajan · ≈ 1,57 M · 66 dk |
| C `wf_e202980b-7b5` | T11–T14 | kabul tur 0, devir 0 | `5010a4a8` | 4 ajan · ≈ 1,70 M · 77 dk |
| D `wf_c2f3dec0-491` | T15, T16, T16b (22 dosya) | kabul **tur 1**, **1 devir** (`tests/routes/login.test.tsx` → Sonnet-A) | `f39e48a3` | 6 ajan · ≈ 2,03 M · 105 dk |
| E `wf_87993aa8-09b` | T17, T18, T19a/b/c (15 yol) | kabul tur 0, devir 0 | `c2be7d95` | 4 ajan · ≈ 1,74 M · 70 dk |
| E1 `wf_750d53e5-ae6` | T20, T21 (3 dosya) | kabul tur 0, devir 0, bulgu 0 | (§8) | 4 ajan · ≈ 0,62 M · 22 dk |
| E2 `wf_7c9d4aa5-98e` (kapanış sonrası, §9) | `saas-ci.yml` `timeout-minutes` 30 → 45 (1 dosya) | kabul tur 0, devir 0, 4 Fable bulgusu (ret dışı) | `57102634` | 3 ajan · ≈ 0,44 M · 20 dk |
| E3 `wf_a600ead3-396` (kapanış sonrası, §9) | T22, T23 (3 dosya) | kabul tur 0, devir 0, 1 Fable bulgusu (düşük) | `96be7f71` | 4 ajan · ≈ 0,78 M · 41 dk |

Toplam A–E1 ≈ 9,1 M alt ajan token'ı, ≈ 400 dk; spec doğrulamasıyla ≈ 10,6 M. Kapanış sonrası E2 + E3 ≈ 1,2 M, ≈ 61 dk (§9).

## 4. Kapılar (kapanış, 2026-10-14)

- Opus (her koşu): sahiplik `git diff --name-only`; `tsc --noEmit` 0; tam vitest; hedefli bekçiler; grep ölçütleri taban →
  hedef; satır sonları (`git ls-files --eol`, CR sayımı `tr -cd '\r' | wc -c`); `git diff --check`; kırmızı-önce /
  mutasyon kanıtları yeniden üretildi.
- Fable (kapanış): `npm run build` (bayraklı: `VITE_GOOGLE_GIRIS=1`) · `npm run lint` 0 · `tsc` 0 · tam vitest **497 dosya /
  9 317 test** (taban 486 / 9 081: +11 dosya, +236 test) · `check:bundle` **248,67 KB ≤ 260** (taban 245,66) ·
  `check:headers` ✓ · `npx -y supabase@2.116.0 db reset` → `test db` **145 dosya / 7 099 test PASS** (taban 144 dosya) ·
  `deno@2.9.6 check */index.ts` ✓ (EF değişmedi) · e2e **32 spec / 57 test geçti, 6,0 dk** (`giris-google.spec.ts` 5
  senaryo, yeni sekme adımı dahil; teardown 37 okul / 53 hesap) · görsel tur (§6).
- Review Focus (plan §1b) beşi de testlendi: giriş formunda Enter Google'a gitmez (login/register.test); `identities`
  damgası eksik → kapı kilitlemez (sifre-yenileme.test); onay sayfasında çift tıklama ikinci RPC çağırmaz
  (hukuki-onay.test); `next` sorgu + hash korunur (callback.test); şifre belirleme sonrası liste `USER_UPDATED` ile
  yenilenir (settings-profile.test).

## 5. Bulgular, devirler ve dersler

- **Devir (1, kullanıcıya raporlandı):** Koşu D tur 0 — `apps/web/tests/routes/login.test.tsx` ("güven şeridi altında hukuk
  altbilgisi: iki düğme + destek bağlantısı") altbilgi bağlantıya dönünce kırıldı → Sonnet-A, link rolü + href. Plan
  kusuru: bir bileşenin rolü / adı değişince ONU sorgulayan tüm testler grep'lenip kapsama alınır (kart yazım dersi).
- **Fable bulguları (koşu koşu, plan kayıtlarında):** A 5 (tsc komutu apps/web içinde; ACL ölçüt metni `service_role`'ü
  yanlış dışlıyordu; §16 sürüm anışı; README kapsamı) · B 1 (vite.config DOM_TS notu) · C 2 (plan sayıları) · D 11 (ret
  dışı; §5.3 / §7.2u belge çelişkileri, spec §5.6 ağ hatası gerçeği, §4.7 yeni sekme kararı, dört bayat yorum, ayar
  araması kaydı, 60vh kutusu) · E 2 (vitest 9 317; checklist "Publish app" adımı spec §8'e eklendi) · E1 0.
- **Plan hataları Opus bölme notlarıyla yakalandı:** dosya / test sayıları (A "12" → 15; C "+7 / 497 / 4" → "+6 / 496 / 3";
  D "7" → 8, "taban 1" → 3, 21 → 22); `YeniOkul` `userId` taşımaz (→ `girisYap`); `v0.2-2026-09` "§19 dışı → 0" tarihçe
  satırlarını kapsıyordu; Fable'ın "altbilgi `/login`'de iki yerde" düzeltmesi de yanlıştı (`AuthSplitLayout`, tek
  altbilgi `<main>` içinde — contentinfo değil); `fragment` tabanı büyük/küçük harf yüzünden 0 değil 1; §7.2u
  "`service_role` grant'i yok" cümlesi ölçümle düzeltildi (servis rolü varsayılan ACL'den DML hakkını korur — REST DELETE
  204; `hukukiOnaylariSil` buna dayanır).
- **Dersler:** (1) Git Bash'te `grep -c $'\r'` her satırı sayar — CR ölçümü `tr -cd '\r' | wc -c` ya da `git ls-files
  --eol`. (2) Yeni e2e spec `e2e-import-zinciri-bekcisi` K1'e +1 test getirir — kart sayı sözleşmesine yazılır. (3) Sonnet'in
  e2e koşusu önizlemenin `dist/`'ine bağlıdır; Sonnet build alamadığı için koşunun ÖNCEKİ commit'in dist'ine karşı
  koştuğu bilinir, yeni görünür davranış (bu koşuda `target="_blank"`) Fable kapısında ölçülür. (4) Korumalı sayfadan çıkış
  + yeniden giriş kullanıcıyı `state.from` ile çıktığı sayfaya döndürür (G108 öncesi davranış) — e2e beklentisi "panel"
  değil "oturum açık" diye yazılır. (5) Büyük/küçük harf duyarlı grep tabanı yanıltır (`fragment` / `Fragment`); ölçüt
  bölüm kapsamlı yazılır. (6) `getByText` yalnız kapsayıcı + `exact: true`; toast'ta `role=status` yok —
  `[data-sonner-toaster]` kapsayıcısı. (7) "İki yerde render" gibi DOM iddiaları router'dan (hangi layout) ölçülür,
  bileşen kullanımından çıkarılmaz. Kapanış sonrası dersler (8)–(10) §9'da.

## 6. Görsel tur (önizleme 4173, bayraklı build, scratchpad Playwright betiği; 62 görüntü `.playwright-mcp/g108/`, gitignored)

- 375 × 812 ve 768 × 1024, açık + koyu: `/login` (Google düğmesi + "veya e-postanızla giriş yapın" ayırıcısı, rol
  kartlarının altında; mobilde şerit → form → tanıtım paneli korundu), `/register`, `/invite/:token` (gerçek davet,
  "veya e-postayla hesap oluşturun"), `/auth/callback#error=…` ("Giriş tamamlanamadı" + "Girişe dön"), `?next=/invite/…`
  ("Davete dön"), `/hukuki/aydinlatma` ve `/hukuki/kosullar` (h1 + "Sürüm v0.3-2026-10" + işletmeci bloğu + tam akışlı
  gövde; iç kaydırma kutusu yok), `/auth/hukuki-onay` (demo müdürün onay satırları silinerek; iki kutu + "Oku" + "Devam
  et" + "Çıkış yap"), Hesabım "Giriş yöntemi" kartı (demo öğretmen: "E-posta ve şifre", "Şifreyi değiştir"),
  `/auth/sifre-yenile`.
- Gözlemler (kusur değil): 375 px'te `/hukuki/kosullar` altındaki "Diğer metin: Platform Aydınlatma Metni" ghost
  düğmesinin metni iki satıra sarar (taşma yok); `/auth/sifre-yenile` elle açıldığında Google kimliği olmayan kullanıcıda
  da form görünür — bilinçli (dosya başı yorumu: ters guard yok; metin "ilk kez bağlandı" der), şifre belirlemek
  Hesabım'dakiyle aynı işi görür; `/login` altbilgisi mobilde "· Destek" öğesini ikinci satıra alır (G61 D-2 ayırıcı
  kuralı korunur).
- Yerel DB notu: demo müdürün (`demo-mudur@ornek.local`) onay satırları bu tur için silindi; bir sonraki `db reset`
  geri getirir. Demo okulda `e2e-ogretmen+gorsel@ornek.test` için bekleyen bir öğretmen daveti bırakıldı (yerel).

## 7. Açık kalemler ve 🔒 kullanıcı adımları

- 🔒 **Checklist** `docs/superpowers/checklists/2026-10-14-g108-google-kullanici-adimlari.md` (sıra bağlayıcı): (1) Google
  Cloud — ayrı proje, Google Auth Platform, Audience External, **Publishing status → Publish app** (Koşu E eki; aksi hâlde
  yalnız test kullanıcıları girebilir), Branding (ana sayfa + `/hukuki/aydinlatma` + `/hukuki/kosullar`, yetkili alan
  adları), kapsamlar `openid` / `email` / `profile`; (2) dev ve prod için AYRI OAuth istemcisi (yönlendirme
  `https://<ref>.supabase.co/auth/v1/callback`); (3) Supabase paneli dev → prod, Providers → Google; (4) GitHub Variable
  `VITE_GOOGLE_GIRIS = 1` — 3'ten SONRA; (5) yayın dev→main PR (kullanıcı onayı; migration Actions ile); (6) marka
  doğrulaması (isteğe bağlı; `<ref>.supabase.co` doğrulanamaz → özel alan adı olmadan geçmeyebilir); (7) kapanış dumanı
  15 madde (gerçek Google hesabıyla) + K-G108-7 / K-G108-3 duyurusu.
- 🔒 Hukukçu (U1): platform metinleri `v0.3-2026-10` taslak; iade / aktarım cümleleri. 🔒 U3: `DESTEK_EPOSTA` bugün gmail
  (işletmeci bloğunda görünür). Özel alan adı (§8.4) marka doğrulamasının ön koşulu olabilir.
- Push: G108 kapanış commit'leri PR #137 ile `main`'de ve canlıda (§9); kapanış sonrası commit'ler (E2, E3, belgeler)
  `dev` yerel — push kullanıcı kararı.
- CI tavanı (E2, §9): `saas-ci.yml` `timeout-minutes` 45 dk — vitest 1 509 sn CI süresinin ≈ %83'ü; CI'da vitest
  süresini kısaltma (parçalama / havuz) ayrı iş.
- Kabul edilen riskler (spec §10): rıza ekranında Supabase alan adı (marka doğrulaması geçmezse); davet bağlantısı sızıntısı
  kalıntısı (K-G108-7 ile daraltıldı); Google ile açılan okulsuz hesaplar (`/no-organization`); gelecek sürüm için ön onay
  yok; Gmail nokta / artı takma adları ayrı hesap sayılır.
- Yeniden önerilmez (kullanıcı kararları): Facebook / Apple bu işte yok (ayrı karar); "kabul + U3 sonrası" seçeneği
  (K-G108-7'de reddedildi).

## 8. Koşu E1 — Koşu E'nin ret dışı dört bulgusu (2026-10-14)

- Koşu `wf_750d53e5-ae6`: **kabul tur 0**; 4 ajan, ≈ 0,62 M token, 167 araç çağrısı, ≈ 22 dk; devir 0, bulgu 0, Fable
  bulgusu 0. Sonnet-B (belge): `teknik-mimari.md` §7.2u madde başlığı "Yazma yalnız `handle_new_user`" → "Yazma iki yoldan
  — `handle_new_user` … ve G108'den beri `hukuki_onay_ver`"; §16 G61 maddesi "taslak v0.1-2026-09" → güncel sürüm
  `v0.3-2026-10`, "işletmeci kimliği modalda" → ortak gövdede (`platform-metin-govdesi.tsx`); checklist duman (2) "Okul
  kur" → "Okulunu Kur", (4) "Çıkış yapıp giriş yap" → "Çıkış yapıp doğru hesapla gir" (ekrandaki düğme etiketleriyle
  birebir). Sonnet-A (yorum): `giris-google.spec.ts` (c) senaryosundaki "çift tıklama" yorumu ölçülen davranışa göre
  ("TEK basış yeter: … kapı kullanıcıyı onay sayfasına geri göndermez"; çift tıklama vitest `hukuki-onay.test`te).
- Opus kapısı: diff tam 3 dosya / 7 satır; §19 bayt bayt aynı; T21 kod satırı süzgeci 0; tsc 0; 4 bekçi / 158 test yeşil;
  satir-atif üç mod 0; LF korundu. Fable: lint 0, tsc 0 (build gerekmedi).

## 9. Kapanış sonrası — yayın (PR #137), Koşu E2 (CI tavanı) ve Koşu E3 (2026-10-14)

- **Yayın:** dev→main PR #137 kullanıcı onayıyla 17:53 TSİ birleşti (merge `9701f0d5`); deploy `38584550302` ilk
  denemede yeşil (14:53–14:56 UTC); GitHub Variable `VITE_GOOGLE_GIRIS=1` (14:11 UTC). Önceki oturumun kimliksiz dumanı:
  sayfalar 200, Google düğmesi görünür, hukuki sayfalar `v0.3-2026-10`, `hukuki_onay_ver` RPC yerinde (bu oturumda yeniden
  ölçülmedi). 🔒 oturumlu duman (checklist (7), gerçek Google hesabıyla) kullanıcıda.
- **CI iptali ve Koşu E2:** PR'ın iki `ci` koşusu (`38578503313` push / `38578513754` pull_request) TÜM adımlar yeşilken
  `timeout-minutes: 30` tavanında pgTAP PASS'ten hemen sonra iptal oldu: vitest 9 317 test 2 çekirdekli runner'da 1 509 sn
  (≈ %83), pgTAP 159 sn, toplam ≈ 30,5 dk; 2026-10-13 koşusu 30 dk'ya tam sığmıştı. Koşu `wf_7c9d4aa5-98e` (tek kart,
  Sonnet-A): kabul tur 0, devir 0; `saas-ci.yml` tavan 45 dk + beş satırlık G108 yorumu; kod `57102634`. Denetçinin dört
  Fable bulgusu (ret dışı): (orta) `teknik-mimari.md` §12.1 maddesi bayat — plan kapsam kusuru, değişen değeri anan canlı
  belge kapsama alınmamıştı; (düşük) bekçi belge modu yalnız `.md` — `.github/workflows/*.yml` yorumları ölçülmüyordu,
  CLAUDE.md "`.github/` canlı belge" kuralı fiilen zorlanmıyordu; (düşük) araç aynı süzgeç; (düşük) `saas-ci.yml` G57 Görev
  B3 yorumunda rapor 26'ya satır numaralı atıf (önceden var, `.yml` taranmadığı için görünmüyordu).
- **Koşu E3** (kullanıcı "E3 onay" + plan onayı; plan §9 `12e5f3db`): Fable ön adımı araç `satir-atif-tara.js` v8.3 — belge
  modu `.yml` / `.yaml` (`780ec75b`; taban: işaretsiz 1 = B3 atfı). Koşu `wf_a600ead3-396`: kabul tur 0, devir 0; 4 ajan,
  ≈ 0,78 M token, 180 araç çağrısı, ≈ 41 dk; kod `96be7f71`. T22 (Sonnet-A): bekçi `BELGE_UZANTISI` `.md` / `.yml` /
  `.yaml`, kör-tarama eşiği 10 → 15 (= bugünkü belge sayısı; marj 0, plan kararı) + CI workflow dosyası, öz-test yml /
  yaml; kırmızı-önce kanıtı — genişletilmiş bekçi HEAD'deki yml'e karşı 1 failed / 113 passed, tek kayıt B3 atfı; sonra B3
  yorumu rapor 26 §2 "Kapanış sayıları", "(Opus S4 düzeltmesi)" paragraf adına (§7'deki aynı etiketten §2 niteleyicisi
  ayırır) → 114/114. T23 (Sonnet-B): §12.1 maddesi 45 dk + G108-E2 gerekçesi, önceki revizyonun ölçümü tarihçe olarak
  korundu. Opus denetimi: tüm `grep -cF` ölçütleri, satır sonları (yml 114 CRLF; bekçi + mimari LF), numstat 3/2 · 16/11 ·
  8/5, metin birebirliği (NBSP yok), kırmızı-önce scratchpad kopyasında yeniden üretildi, taranan belge 15 (hepsi git'te →
  CI'da da 15). Fable bulgusu 1 (düşük): plan T23 numstat ölçütü 9/6 yazıyordu, gerçek 8/5 (yeni bloğun son satırı eskiyle
  aynı → bağlam) — bölme Opus'u karta 8/5 yazmıştı. Fable kapısı: bekçi 114/114, tsc 0, lint 0, build 0, araç üç mod
  işaretsiz 0.
- **Dersler:** (8) Bash aracı katmanı çift ters bölüyü teke indirir (heredoc, `echo`, `node -e`): JS dizgesinde ters bölü
  `String.fromCharCode(92)` ile kurulur ya da dosya Write / Edit ile yazılır; ters bölü ya da `$` taşıyan sabit dizge
  `grep -cF` ile sayılır (BRE'de ters bölü + nokta "nokta" demektir, metindeki ters bölüyü aramaz — plan §9 ortam notunun
  gerekçesi yanlıştı, ölçüt doğruydu). (9) "Bekçi yeşil" ölçütü yazılmadan bekçinin o dosya TÜRÜNÜ taradığı ölçülür.
  (10) CI tavanı test sayısıyla büyür; yeşil koşu bile tavanda iptal olur — CI süresi 35 dk'ya yaklaşınca önce vitest
  süresini kısaltma (parçalama / havuz), tavan son çare; tavan değişince teknik-mimari §12.1 aynı işte güncellenir.
- **Açık:** kapanış sonrası commit'ler (`57102634`, `780ec75b`, `12e5f3db`, `96be7f71` + bu belge) `dev` yerel — push
  kullanıcı kararı; yeni tavan GitHub'da `dev` push edilince PR ve `dev` koşularında geçerli olur, `main`'e bir sonraki
  yayın PR'ıyla gider.
