# Rapor 110 — E-posta doğrulama zorunluluğu (G110): GoTrue onayı yerel/CI'da da açık, veritabanı ikinci güvencesi, üç çıkmazın kapanması

**Tarih:** 2026-10-15 (istek, spec, plan, Koşu A–C) → 2026-10-16 (Koşu D, kapanış) · **Dal:** `dev` (yerel, push yok) ·
**Spec:** `docs/superpowers/specs/2026-10-15-g110-eposta-dogrulama-zorunlulugu-design.md` (`75716aa2`; Sürüm 2 `6022aea3`) ·
**Plan:** `docs/superpowers/plans/2026-10-15-g110-eposta-dogrulama-zorunlulugu.md` (`dffdaf3f`; onay `3c5e1d1c`; koşu kayıtları
`c6936ef7`, `6022aea3`, `10683c19`, `e4613758`) · **Kullanıcı kararları:** K-G110-1…12 (§1).

## 1. Kapsam ve kararlar

**İstek (2026-10-15):** "E-mail doğrulamasını zorunlu tutacak düzenlemeleri yap."

**Başlangıç durumu (ölçüldü):** canlı projede "Confirm email" belgede **Açık** yazıyordu ama doğrulanmamıştı; yerel/CI yığını
`enable_confirmations = false` ile koşuyordu (kayıt anında oturum açılıyordu). Doğrulama açıkken uygulamada üç çıkmaz vardı:
(1) mevcut bir e-postayla kayıt — GoTrue iki onay (e-posta + telefon) birlikte açıkken 200 + boş `identities` (sessiz sahte yanıt)
döndürüyor, uygulama bunu "kayıt oldu" sanıp `/verify-email`e gidiyordu; (2) doğrulama bağlantısı site köküne iniyor, kullanıcı
"okul yok" ekranına düşüyordu; (3) doğrulanmamış hesapla giriş ham `email_not_confirmed` hatasında kalıyordu. Ölçümler spec §2.2'de
(GoTrue v2.196.0 yerel: doğrulanmamış giriş 400 `email_not_confirmed`; iki onay açıkken mevcut doğrulanmış e-postayla kayıt 200 +
`identities: []`, yalnız biri açıkken 422 `user_already_exists`; kullanılmış bağlantı `#error_code=otp_expired`; `redirect_to`
sorgu dahil korunur; tekrar gönderim önceki bağlantıyı geçersiz kılar).

**Kullanıcı kararları (AskUserQuestion, birebir):** K-G110-1 "Yalnız kendi kayıt olan kurucu (Recommended)" · K-G110-2 "Açıkça
söylensin (Recommended)" · K-G110-3 "Evet, DB kapısı da eklensin" · K-G110-4 "Doğrudan okul kurulum sihirbazına (Recommended)" ·
K-G110-5 "Onaylıyorum, spec'i yaz (Recommended)" · K-G110-6 "Betikle, bu işe özel istisna (Recommended)" (133 fikstür dosyası
scratchpad betiğiyle, Edit kuralına yalnız bu iş için istisna) · K-G110-7 "Onaylıyorum, planı yaz (Recommended)" · K-G110-8
"Onayla, Koşu A'yı başlat (Recommended)" · K-G110-9 "Kapıyı bu ikisine de genişlet (Recommended)" (Koşu A denetçisi: iki destek
RPC'si okul yetkisini doğrudan üyelikten okuyordu) · K-G110-10 "Onaylıyorum (Recommended)" (Koşu A ölçüt düzeltmeleri) · K-G110-11
"Onayla, Koşu C'yi başlat (Recommended)" · K-G110-12 "Onayla, Koşu D'yi başlat (Recommended)" (Koşu C düşük bulguları).

**Tasarım kararları (spec §3, D1–D11, özet):** yerel/CI yapılandırması canlıyla aynı iki onayı taşır (D1); oturumu veren tek kapı
GoTrue'dur, DB kapısı ikinci güvencedir, istemcide ek kapı yazılmaz (D2); DB kapısı tek noktadadır — `public.eposta_dogrulanmis()`
+ altı üyelik yardımcısı, Sürüm 2 ile iki destek RPC'sinin okul dalı (D3); kapı dışı yollar belgelenir — kullanıcının kendi
`profiles` / `user_legal_acceptances` satırı, `get_my_suspended_orgs`, `mfa_oturumlarim`, `admin_*` RPC'leri, destek RPC'lerinin
operatör dalları (D4); fikstür bekçisi vitest'te kaynak metin taramasıyla (D5); yanıtı `signUpOwner` yorumlar (D6); dönüş sayfası
iki modlu tek bileşen (D7); doğrulanmamış girişte `/verify-email` (D8); e2e gerçek posta kutusunu (Mailpit) okur (D9); başarı
toast'ı yok (D10); davetli ve Google yolları değişmez (D11).

**Kapsam dışı (bilinçli):** davet (`accept-invite`, `/invite/:token`) ve Google ile giriş; istemci tarafı "oturumlu ama
doğrulanmamış" kapısı; operatör `admin_*` RPC'leri; e-posta şablonunun kendisi (`emails/dogrulama.html` mevcut).

## 2. Yapılanlar

- **Yapılandırma (Koşu A, T4):** `supabase/config.toml` `[auth.email]` ve `[auth.sms]` `enable_confirmations = true` (canlı parite;
  telefonla kayıt kapalı kalır). Yerel Mailpit `email_sent` oran sınırını uygulamaz (CLI `GOTRUE_RATE_LIMIT_EMAIL_SENT=360000`),
  tek kısıt `max_frequency = "1s"`. CLAUDE.md damga satırı `20261015100000` + G110 kuralı (Koşu D ile iki destek RPC'si eklendi).
- **Veritabanı kapısı (Koşu A T1–T3, Koşu C T9, Koşu D T11):** migration `supabase/migrations/20261015100000_g110_eposta_dogrulama_kapisi.sql`
  — yeni DEFINER/STABLE yardımcı `public.eposta_dogrulanmis()` (`auth.users.email_confirmed_at`; dörtlü revoke, API rollerine
  EXECUTE yok), altı üyelik yardımcısı (`current_org_ids`, `current_role`, `ef_rol_baglami`, `current_guardian_child_ids`,
  `current_teacher_class_ids`, `current_teacher_child_ids`) kaynak gövdeleriyle birebir + G110 koşulu (ACL korundu), K-G110-9 ile
  `decide_support_write` ve `end_support_session` okul sahibi/yönetici dalında aynı koşul (operatör dalları aynen). pgTAP
  `141_g110_eposta_dogrulama_kapisi.sql` 61 iddia (A12 · B19 · C6 · D3 · E9 · F2 · G10; her bölüm çift yönlü: doğrulanmış → alan
  boş → geri dolu; K4 her negatifin pozitif eşi). 133 fikstür dosyasında 169 `auth.users` cümlesi / 594 demet `email_confirmed_at`
  + `now()` (bayt düzeyinde betik, 72 CRLF / 73 LF korundu); vitest bekçisi `apps/web/tests/pgtap-fikstur-eposta-bekcisi.test.ts`
  (kırmızı-önce 169 ihlal → 0). `123_g79_yardimci_null.sql` başlığı kanonik gövde atıflarıyla güncellendi.
- **Uygulama (Koşu B T5–T6, Koşu C T10):** `features/auth/api.ts` — `signUpOwner` GoTrue'nun sessiz sahte yanıtını
  (`identities: []`) `user_already_exists` kodlu `AuthApiError`a çevirir (alan yoksa / user boşsa çözülür), `emailRedirectTo` →
  `dogrulamaDonusAdresi()` (`/auth/callback?tur=eposta&next=%2Fonboarding`), `resendSignupEmail` aynı dönüş adresi;
  `features/auth/messages.ts` — `AUTH_METIN.callback.eposta` (beş dizge) + `authHataKodu()`; `routes/auth/callback.tsx` — iki mod
  (`tur=eposta`: kendi başlık / bekleme / hata metinleri, `otp_expired` → "süresi dolmuş ya da daha önce kullanılmış" açıklaması +
  "Girişe dön"; Google modu değişmedi); `routes/auth/login.tsx` — `email_not_confirmed` → `/verify-email` (`state.email`, yan
  etkisiz: rol işareti ve "beni hatırla" yazılmaz). Testler: yeni `auth-api-signup.test.ts` (8), auth-messages 19 → 21, callback
  26 → 33, login 38 → 40, auth-h1 20 → 22 (kırmızı-önce).
- **e2e (Koşu C T7):** `apps/web/e2e/helpers/mailpit.ts` `dogrulamaBaglantisiniBekle` (Mailpit API, EN YENİ ileti, 20 × 500 ms);
  `helpers/kurulum.ts` `yeniOkulKur` hesabı yönetici API'siyle doğrulanmış açar + `girisYap` (20'den fazla spec etkilenmeden),
  yeni `dogrulanmamisHesapAc`; `temel-akis.spec.ts` kayıt → `/verify-email` → Mailpit bağlantısı → `/onboarding`; yeni
  `eposta-dogrulama.spec.ts` (3 test: doğrulanmamış giriş → doğrulama sayfası; kullanılmış bağlantı → açıklama; kayıtlı e-postayla
  kayıt → açık mesaj). e2e 33 spec / 61 test → 34 / 64.
- **Belgeler (Koşu C T8, Koşu D T11):** `teknik-mimari.md` §4.3 G110 paragrafı, §5.3 Owner satırı, §7.2af (yeni), §8.3 tablo
  (Confirm email + Confirm phone) ve ⚠ paragrafı, §11.1 5a, §11.2 #2, §19 satırı; `docs/runbooks/restore.md` (Confirm phone);
  `emails/README.md` (Mailpit); 🔒 kontrol listesi `docs/superpowers/checklists/2026-10-15-g110-eposta-dogrulama-kullanici-adimlari.md`
  (altı madde); CLAUDE.md G110 kuralı.

## 3. Koşular

| Koşu | İş akışı | Sonuç | Kadro / maliyet | Commit | Bulgular |
|---|---|---|---|---|---|
| A — DB kapısı + 133 fikstür + bekçi + config + CLAUDE.md | `wf_299eb1b5-cae` | KABUL tur 0, devir 0 | 4 ajan, ≈ 1,30 M token, 72 dk | `e97a238e` (plan kaydı `c6936ef7`) | 4 Fable bulgusu: iki destek RPC'si kapı dışı (→ K-G110-9, T9), T4 config.toml CRLF ölçütü, T3 91_g39 sayıları + betik, 123 başlığı bayat; Sonnet-A açık bulgu: 141 `current_role` destek dalını korumuyor (→ T9 E4–E9) |
| B — uygulama (api / messages / callback / login + testler) | `wf_e8a5edcb-911` | KABUL tur 0, devir 0 | 4 ajan, ≈ 1,02 M token, 45 dk | `ec152e31` (plan/spec `6022aea3`) | 3 Fable bulgusu (düşük): `it.each` sayımları, plan metni (`:4173`, (f) testi, Review Focus 4), `resendSignupEmail` dönüş adresi vermiyor (→ T10) |
| C — e2e + belgeler + T9 + T10 | `wf_989a3929-3ea` | KABUL tur 0, devir 0 | 4 ajan, ≈ 1,31 M token, 66 dk | `54f108ca` (plan kaydı `10683c19`, onay `e4613758`) | 4 düşük: migration/DB yorumu ve kurulum.ts yorumları bayat (→ Koşu D), CLAUDE.md kuralı iki RPC'yi kapsamıyor (→ Koşu D), plan sayı/metin kusurları (plana işlendi) |
| D — Koşu C düşük bulguları (yorum / DB yorumu / CLAUDE.md / §19) | `wf_1febfe9b-724` | KABUL tur 0, devir 0 | 4 ajan, ≈ 0,72 M token, 31 dk | `15d51d67` (kapanış belgeleri sonraki commit) | Fable bulgusu 0; 1 düşük Sonnet bulgusu kapsam dışı (`giris-google.spec.ts` iki bayat yorum — açık kalem §7) |

Bölme Opus'ları her koşuda planın ölçütlerini taban ölçümüyle sınadı ve kusurları kartlarda düzeltti (Koşu A: fikstür betiği VALUES içi
yorum atlama; Koşu B: `it.each` sayımları; Koşu C: e2e/vitest sayıları, 123 metni) — hepsi plan §7'ye ve §2'ye "DÜZELTME" notuyla
işlendi. Devir (kart dışı dosya) hiçbir koşuda olmadı.

## 4. Kapılar

| Kapı | Koşu C kapanış ölçümü (2026-10-16) | Koşu D |
|---|---|---|
| tsc / lint | 0 / 0 | 0 / 0 |
| pgTAP (`db reset` → `test db`) | 146 dosya / 7 160 test PASS (141: 61/61) | 146 dosya / 7 160 test PASS (123, 141 ok) |
| Tam vitest | 516 dosya / 9 563 test (122 s) | hedefli (bekçiler) 8 dosya / 189 test |
| Bayraklı build (`VITE_GOOGLE_GIRIS=1`) + giriş paketi | 0 hata; 249,34 KB ≤ 260 KB | build gerekmedi (kod satırı değişmedi) |
| Tam e2e | 34 spec / 64 test yeşil (6,7 dk; teardown 37 okul / 55 hesap) | `ayarlar-yonlendirme` + `eposta-dogrulama` 4/4 yeşil (25 s; teardown 1 okul / 3 hesap) |
| Satır-atıf aracı (üç mod) | işaretsiz 0 / 0 / 0 | işaretsiz 0 / 0 / 0 |
| Satır sonları | değişen dosyalarda korundu (`git ls-files --eol`; CR sayımı = satır sayısı) | korundu (4 dosya LF; kurulum.ts CRLF 1453/1453) |
| Mailpit ölçümü (gerçek uygulama) | kayıt ve tekrar gönderim e-postaları aynı `redirect_to` (`/auth/callback?tur=eposta&next=%2Fonboarding`); tekrar gönderilen bağlantı → `/onboarding` | — |
| DB yorumu (`obj_description`) | — | `db reset` sonrası iki RPC adını içeriyor |

Denetçi kanıtları (her koşuda Opus kendisi koştu): tsc, hedefli ve tam vitest, `db reset` → `test db`, mutasyon sondaları (Koşu A:
8 koşul noktasından 7'si 141 ile korunuyor, 8.'si T9 ile; Koşu C: `current_role` destek koşulu kalkınca E6 kırmızı, eski decide/end
gövdeleriyle G1–G5 + G8 kırmızı, `ef_rol_baglami` erken dönüşü kalkınca B9 + E7 kırmızı), kırmızı-önce yeniden üretimi (T5/T6 11 test,
T10 1 test), `pg_get_functiondef` / proacl ile canlı tanımlar, GoTrue'ya doğrudan resend sondası, Mailpit salt okuma.

## 5. Bulgular, devirler ve dersler

**Devirler:** yok (dört koşuda `kartDisiYonlendirilen` boş).

**Fable bulguları ve akıbeti:** Koşu A (1) iki destek RPC'si kapı dışı → kullanıcı kararı K-G110-9 → T9 (Koşu C) + 141 Bölüm G;
(2)–(3) ölçüt düzeltmeleri → K-G110-10, plan; (4) 123 başlığı → T9 Adım 6. Koşu B (1)–(2) plan sayı/metin → plan; (3)
`resendSignupEmail` → T10 (Koşu C), tarayıcıda ölçüldü ve kapandı. Koşu C (1)–(2) bayat yorumlar + DB yorumu → Koşu D; (3)
CLAUDE.md kuralı → Koşu D; (4) plan sayıları → plan. Koşu D: Fable bulgusu yok; tek düşük Sonnet bulgusu kapsam dışı (`giris-google.spec.ts` yorumları) → §7 açık kalem.

**Kapsam dışı (düzeltilmedi, kayda alındı):** `temel-akis.spec.ts` sihirbaz/panel adımlarında çıplak `page.getByText` (G110 öncesi;
ayrı süpürme adayı); `supabase/perf/g60_audit_kapsam_olcum.sql` bir `auth.users` satırını `email_confirmed_at` olmadan ekliyor
(bekçi `supabase/tests/**` tarar; perf betiği `admin_*` kapı dışı yolları ölçtüğünden etkilenmiyor olabilir — doğrulanmadı);
`/no-organization` ve `/onboarding` konsolunda `get_my_support_session` 400 (platform dışı hesapta RPC `yetkisiz`, istemci yakalar
— G110 öncesi davranış).

**Dersler:**
- `core.autocrlf=true` ile `git checkout -- <dosya>` çalışma kopyasını CRLF'ye çevirir; "LF" ölçütü geri alma SONRASI yeniden ölçülür
  (Koşu A, config.toml 486/486 → 494/494).
- GoTrue iki onay (e-posta + telefon) birlikte açıkken mevcut doğrulanmış e-postayla kayıt sessiz sahte yanıt döner (`identities: []`,
  e-posta gitmez); yalnız biri açıkken 422. Yerel yığın canlıyla aynı kombinasyonu koşmalı — aksi hâlde uygulama davranışı yerelde
  ölçülemez.
- Tekrar gönderim önceki doğrulama bağlantısını geçersiz kılar (`otp_expired`); Mailpit yardımcısı EN YENİ iletiyi okur, canlı dumanda
  da yalnız en yeni e-posta kullanılır.
- `supabase.auth.resend` `emailRedirectTo` verilmezse GoTrue `redirect_to`yu Referer kökünden alır — her e-posta gönderen çağrı
  dönüş adresini açıkça taşır.
- Fikstür dönüşüm betiği VALUES içindeki `--` yorum satırlarını atlamalı; `lives_ok($$…$$)` içi ve `now()` taşıyan demetler ayrı
  sayılır. Kuru koşu raporu sayıları plana yazılmadan önce ölçülür.
- Plan sayısal ölçütleri `it(` grep'i ile çalışma zamanı test sayısını ayırır (`it.each`, K1 spec başına +1 gibi türetilmiş testler).
- Düşük bulgu düzeltme turu açmaz; Sonnet'e düşen düşük bulgular ya sonraki koşunun kartına girer ya da ayrı bir küçük koşu (Koşu D)
  açılır — push öncesi DB yorumu gibi "sonra pahalı" kalemler bekletilmez.
- DB kapısı işlerinde denetçinin mutasyon sondası (koşul satırı kaldırılınca hangi iddia kırmızı) standart kanıttır; Koşu A'da
  sonda 141'in `current_role` destek dalını korumadığını gösterdi (45/45 yaşadı) ve E4–E9 eklendi.
- Yerel tam e2e öncesi `VITE_GOOGLE_GIRIS=1 npm run build` (G109 dersi yeniden doğrulandı); `vite preview` yeniden başlatılmadan yeni
  `dist/`i sunar (index hash karşılaştırmasıyla doğrulanır).
- Fable aracı (kart üretici) tek tırnaklı JS dizgesine kullanıcı yanıtı ("…D'yi…") eklenirken kesme işareti kaçırılır; betik yer
  tutucu kontrolü üretimden önce koşar.

## 6. Tarayıcı turları (Fable, Playwright MCP, `vite preview` 4173 + yerel Supabase + Mailpit)

**6.1 Koşu B turu (2026-10-15, Koşu B build'i):** kayıt → `/verify-email` (kişisel açıklama + "Doğrulama e-postasını tekrar gönder") ·
tekrar gönder → toast · kayıt e-postası `redirect_to = /auth/callback?tur=eposta&next=/onboarding` · ilk bağlantı tekrar gönderimle
geçersizleşti → e-posta modu hata sayfası ("Doğrulama tamamlanamadı" + süresi dolmuş/kullanılmış metni + "Girişe dön", hash
temizlendi) · tekrar gönderilen bağlantı (o sürümde `redirect_to` = site kökü) → oturum → `/no-organization` → "Okulunu Kur" →
`/onboarding` "Okul Bilgileri" (→ Koşu B Fable bulgusu 3 → T10) · `/register` seed `demo-mudur@ornek.local` → "Bu e-posta ile bir
hesap zaten var." (Mailpit'e e-posta gitmedi) · doğrulanmamış hesapla `/login` → `/verify-email`.

**6.2 Koşu C ölçümü (2026-10-16, Koşu C build'i):** `/register` (e2e deseni dışı adres) → `/verify-email` → "tekrar gönder" → Mailpit'te
iki e-posta (kayıt, tekrar), ikisinde de `redirect_to = http://localhost:4173/auth/callback?tur=eposta&next=%2Fonboarding` →
tekrar gönderilen bağlantı → `/auth/callback?tur=eposta&next=%2Fonboarding` → `/onboarding` "Okul Bilgileri". Koşu C denetçisi ayrıca
`temel-akis`, `eposta-dogrulama` (3) ve `ayarlar-yonlendirme` spec'lerini koştu (5/5); tam e2e Fable kapısında 64/64.

## 7. Açık kalemler ve 🔒 kullanıcı adımları

Kontrol listesi: `docs/superpowers/checklists/2026-10-15-g110-eposta-dogrulama-kullanici-adimlari.md` (sıra: 1–4 yayından ÖNCE,
5 yayından SONRA).

1. 🔒 Supabase panelinde (dev + prod) **Confirm email** AÇIK olduğunu teyit edin; **Confirm phone** değerini not edin (Management API
   ile `mailer_autoconfirm` / `sms_autoconfirm` okunabilir; jeton sohbete yazılmaz). Değer bildirilince `teknik-mimari.md` §8.3
   "Confirm phone" satırı canlı değerle güncellenir.
2. 🔒 **Redirect URLs** listesinde `https://ilkadimportal.netlify.app/**` olmalı (doğrulama bağlantısı `/auth/callback`a döner).
3. 🔒 **E-posta servisi:** yerleşik servis saatte 2 e-posta — zorunlu doğrulama bu sınıra bağlıdır. Resend + alan adı (§8.4) ve
   `emails/dogrulama.html` şablonunun panele kopyalanması önceliklidir; yapılmayacaksa sınır bilinçli kabul edilir.
4. 🔒 **Doğrulanmamış hesap sayımı** (salt okuma, SQL Editor): `select count(*) from auth.users where email_confirmed_at is null;` → 0
   beklenir; 0 değilse yayından önce bildirilir (G110 kapısı bu hesapları okul verisinden keser).
5. 🔒 **Canlı duman (yayından sonra):** yeni adresle kayıt → e-posta → bağlantı → sihirbaz; mevcut adresle kayıt → açık mesaj;
   kullanılmış bağlantı → açıklama; doğrulanmamış hesapla giriş → doğrulama sayfası; "tekrar gönder" bağlantısı → sihirbaz.
6. **Yayın:** toplu push politikası — `dev`'e push ve dev→main PR ayrı kullanıcı kararıdır (Koşu A–D commit'leri yerel `dev`'de).
7. Kapsam dışı adaylar (ayrı iş): `temel-akis` çıplak locator süpürmesi; `apps/web/e2e/giris-google.spec.ts` iki bayat
   "signup verisi" yorumu (Koşu D denetçisi, düşük, yalnız yorum); `supabase/perf/g60_audit_kapsam_olcum.sql` fikstürü;
   `get_my_support_session` 400'ünün istemcide sessiz ele alınması.
