# G25 — İki Aşamalı Doğrulama (TOTP 2FA) denetim raporu

> **KAPANIŞ ŞERHİ 2026-08-21:** MFA kurulum ZORUNLULUĞU 2026-08-20'de G32 ile TÜM rollerde
> kaldırıldı (kullanıcı kararı, migration üretilmedi) — rapordaki "zorunlu roller =
> owner+admin+accounting" ve "zorunlu kurulum ekranı" anlatımı artık geçerli DEĞİLDİR.
> Değişmeden duranlar: yalnız TOTP yöntemi, kurtarma kodları, `mfa_aal2_kapisi` restrictive
> RLS politikası, `MfaChallengeGate`, hız sınırı. Canlı: PR #107 → PR #108 (`main` =
> `30c770b`). Gövde tarihsel kayıt olarak DEĞİŞMEDİ.

Tarih: 2026-08-15 · Dal: `feat/g25-iki-asamali-dogrulama` (`feat/g24-devamsizlik-uyari`,
uç `16114e8` üzerine açıldı) · Kart: `docs/gorev-kartlari/G25-iki-asamali-dogrulama.md` ·
Plan: `docs/plans/25-iki-asamali-dogrulama.md` · Görev kartı: KART S12 (Faz 6 — dal kapanışı,
Sonnet uygulayıcı).

## 1. Özet

G25, ürüne TOTP tabanlı (Google/Microsoft Authenticator) iki aşamalı doğrulama ekledi: iki
katmanlı zorlama (uygulama kapıları `routes/mfa-gate.tsx` + veritabanı kapısı `mfa_aal2_kapisi`
restrictive RLS politikası), kurtarma kodu akışı (hash'lenmiş, tek-kullanımlık), yönetici
sıfırlama, hız sınırlı doğrulama ve oturum listesi. Kullanıcı kararları (2026-08-15): yöntem
**yalnız TOTP**, zorunlu roller **owner+admin+accounting**, geçiş süresi **YOK**.

Dal ucu bu kartın başında `fbfc9dc` — **31 commit** (`52c42bb`…`fbfc9dc`). Bu kart (S12) **2 yeni
commit** ekler (teknik-mimari.md §7.2h/§19 + bu rapor); dal ucu bu kartın sonunda **33 commit**
olur.

**Kapanış sayıları (gerçek koşu, bu raporun yazıldığı oturumda):**

```
$ npm run lint            → temiz (sıfır çıktı)
$ npm run typecheck       → temiz (sıfır çıktı)
$ npm run test -- --run   → Test Files 182 passed (182); Tests 3096 passed (3096)
$ npm run build           → ✓ built (hata yok; bilinen büyük-chunk uyarıları, G19'dan beri borç)
$ npm run check:bundle    → Toplam (ilk yükleme) 259.36 KB / Bütçe 260.00 KB — BAŞARILI
$ npx supabase db reset && npx supabase test db
  → Files=67, Tests=2689 — Result: PASS
```

**Envanter:** 3 migration (`20260817100000_g25_mfa_sema.sql`/`20260817110000_g25_mfa_aal_
politika.sql`/`20260817120000_g25_mfa_rpc.sql`) · 1 yeni tablo (`mfa_recovery_codes`) · 1
evrensel restrictive RLS politikası (`mfa_aal2_kapisi`, RLS açık HER public tabloya) · 1 yeni
`security definer` yardımcı (`mfa_dogrulanmis_faktor_var`) · 3 yeni DEFINER RPC
(`mfa_oturumlarim`/`consume_mfa_recovery_code`/`replace_mfa_recovery_codes`) · 1 yeni Edge
Function (`manage-mfa`, 5 aksiyon) · 2 yeni audit anahtarı (`member.2fa_reset`/`member.
2fa_recovery_used`) · 3 yeni pgTAP dosyası (65/66/67) · 2 mevcut pgTAP dosyasının daraltılması
(57/60) · 5 yeni ekran/bileşen (`/auth/dogrulama`, `/auth/mfa-kurulum`, Profilim "Güvenlik" +
"Oturumlar" bölümleri, Hesaplar sekmesi "2FA sıfırla" satırı).

### Commit envanteri (`git log --oneline 16114e8..HEAD`, kronolojik)

| # | Commit | Özet |
|---|---|---|
| 1 | `52c42bb` | docs(mfa): G25 plan — iki aşamalı doğrulama fazlı planı |
| 2 | `5696177` | feat(mfa): TOTP MFA bayrakları açıldı — supabase config.toml |
| 3 | `0e689a5` | refactor(mfa): kayıt ve şifremi-unuttum ekranları lazy'ye alındı |
| 4 | `7565e13` | docs(mfa): G25 Faz 1 bulguları — hosted plan, hız sınırı, EF spike, bütçe |
| 5 | `68b3027` | feat(mfa): mfa_recovery_codes şeması — sıfır politika, service_role only |
| 6 | `7370e14` | feat(mfa): opted-in aal2 restrictive politikası + audit katalog anahtarları |
| 7 | `cbf066b` | test(mfa): 57 ve 60'taki policy sayım assert'lerine permissive filtresi |
| 8 | `d6e30de` | test(mfa): pgTAP 65 şema/ACL/izolasyon + 66 aal2 restrictive politika |
| 9 | `e975c41` | feat(mfa): mfa RPC katmanı — oturum listesi + kurtarma kodu tüketimi/yenileme |
| 10 | `fb1d95b` | test(mfa): pgTAP 67 — mfa RPC ACL, tek-tüketim ve oturum izolasyonu |
| 11 | `1c0079f` | docs(mfa): audit katalog yorumu — iki 2FA aksiyonunun yazma yolları ayrıldı |
| 12 | `2e8466d` | feat(mfa): manage-mfa Edge Function — verify, kurtarma, admin sıfırlama |
| 13 | `a89cabf` | feat(mfa): istemci mfa api katmanı + Türkçe hata kataloğu |
| 14 | `7e71f48` | test(mfa): istemci mfa api birim testleri |
| 15 | `b6dd340` | feat(mfa): lazy MFA kapıları — MfaChallengeGate + MfaEnrollGate |
| 16 | `b293467` | feat(mfa): doğrulama kod ekranı + zorunlu kurulum ekranı + sihirbaz |
| 17 | `bf13174` | test(mfa): kapı yönlendirme ve kurulum ekranı birim testleri |
| 18 | `12e1bed` | fix(mfa): MfaEnrollGate fail-open kaldırıldı — hata durumu + tekrar dene |
| 19 | `21b6faf` | chore(mfa): router.tsx AppShell bloğu yeni sarmalama derinliğine girintilendi |
| 20 | `bc43ff8` | docs(mfa): MfaChallengeGate hata dalı yorumu gerçeğe uyduruldu |
| 21 | `c487bc8` | feat(mfa): Profilim > Güvenlik ve Oturumlar bölümleri |
| 22 | `2de44f2` | test(mfa): Profilim güvenlik/oturumlar birim testleri |
| 23 | `01ddf89` | feat(mfa): Hesaplar sekmesinde üye satırına 2FA sıfırla eylemi |
| 24 | `5482fe1` | test(mfa): üye 2FA sıfırlama birim testleri |
| 25 | `1007ea5` | docs(mfa): plan geçişi — B5 onaylandı, M5 revize, Faz 3 migration notu |
| 26 | `889b65c` | fix(mfa): gotrue fetch'ine 10 sn zaman aşımı + sağlayıcı_hatası eşlemesi |
| 27 | `27cb606` | feat(mfa): recovery-purge aksiyonu — kurtarma kodlarını amaca özel silme |
| 28 | `91d30f7` | test(mfa): recovery-purge sarmalayıcısı ve best-effort kapatma testleri |
| 29 | `4ec5db7` | test(mfa): kapatma akışının purge'e geçişi testlere yansıtıldı |
| 30 | `44db502` | test(mfa): kurtarma kodları eylemleri + gizlilik bekçisi |
| 31 | `fbfc9dc` | docs(mfa): plan — bayat list-sessions ve eager-büyüme satırları düzeltildi |

## 2. Kabul kriterleri × kanıt

| # | Kriter | Kanıt (kaynaktan doğrulandı) |
|---|---|---|
| 1 | 3 soru cevaplandı | `docs/plans/25-iki-asamali-dogrulama.md:4` — "yöntem = yalnız TOTP · zorunlu roller = yönetici (owner+admin) + muhasebe · geçiş süresi = YOK (bir sonraki girişte zorunlu kurulum)" |
| 2 | TOTP kurulum + giriş uçtan uca | `supabase/functions/manage-mfa/index.ts:241-273` (`handleVerify`) GoTrue `/factors/{id}/challenge`→`/verify` sözleşmesini uygular; **yerel duman KANITI** (`docs/plans/25-iki-asamali-dogrulama.md` "Faz 3 bulguları", commit `1007ea5`): gerçek authenticator kodu + `curl` ile doğrudan GoTrue'ya iki uca vurulmuş, sonuç **200 + `access_token` payload'ında `aal:"aal2"` + `amr[0].method:"totp"`**. Bu duman doğrudan GoTrue REST'e karşı koşuldu (`manage-mfa`'nın `gotrue()` yardımcısı AYNI iki isteği AYNI sırayla üretir — kod-eşdeğerliği); **manage-mfa'nın deployed `verify` aksiyonuna karşı AYRI bir ikinci canlı duman kaydı bulunamadı** (bkz. §4 devir notu) — client tarafı `mfaDogrula` akışı `apps/web/tests/routes/dogrulama.test.tsx:118-128` ile mock'lu vitest'te doğrulanır |
| 3 | Kurtarma kodları hash'li | `mfa_recovery_codes.code_hash text not null` (`20260817100000_g25_mfa_sema.sql:40`), düz metin kolonu YOK; hash üretimi `manage-mfa/index.ts:187-193` `crypto.subtle.digest('SHA-256', …)`; pgTAP `65_mfa_sema.sql` şema/ACL doğrular |
| 4 | Kurtarma koduyla giriş | M2 semantiği (§3); `handleRecoveryConsume` (`manage-mfa/index.ts:280-317`) kodu tüketir → `serviceClient.auth.admin.mfa.deleteFactor` ile TÜM verified TOTP faktörlerini siler. **DB-seviyesi kanıt (gerçek pgTAP koşusu, `67_mfa_rpc.sql:110-143`):** `consume_mfa_recovery_code` ilk çağrıda `true` + `used_at` dolar + audit satırı düşer (C1), AYNI hash ile ikinci çağrıda `false` döner ve audit satırı ARTMAZ (C2, K4 negatif eşi) — tek-tüketim DB seviyesinde kanıtlı. EF'in HTTP 200→400 döngüsü için ayrı bir canlı `curl` kaydı bulunamadı (§4 devir notu); istemci davranışı `apps/web/tests/routes/dogrulama.test.tsx:165-222` (kurtarma modu: M2 uyarı metni, başarılı kurtarmada `signOut`+`/login` yönlendirmesi, başarısızda `signOut` ÇAĞRILMAZ) mock'lu testlerle kapalı |
| 5 | Admin sıfırlama loglanıyor | `manage-mfa/index.ts:441-448` — `audit_log` insert: `organization_id: organizationId` (DOLU), `action:'member.2fa_reset'`, `diff:{target_user_id: targetUserId}` (ad/soyad YOK); katalog kaydı `packages/shared/src/audit-actions.ts:276`. Bu satır TS/Edge Function koduyla yazıldığı ve Deno EF'leri CI'da otomatik test edilmediği için (proje kalıbı) **kod incelemesiyle** doğrulandı; canlı bir `psql` gözlemi bu oturumda YAPILMADI (§4 devir notu) |
| 6 | Hatalı kodda hız sınırı | `assertRate(serviceClient, 'mfa_verify:{userId}', 5, 300)` (`manage-mfa/index.ts:255`) — 6. deneme `RateLimitExceededError` fırlatır, `Deno.serve` catch'i (`index.ts:500-501`) bunu **`429 hiz_siniri`**'ye çevirir. Plan dosyasının "Faz 3 bulguları" bölümü (commit `1007ea5`) bu davranışın yerel olarak koşulup doğrulandığını kaydeder ("altıncı hatalı denemede assertRate bir RateLimitExceededError fırlatıyor"); istemci hata-eşlemesi `apps/web/tests/features/mfa-api.test.ts:88-91` ve UI kilit mesajı `apps/web/tests/routes/dogrulama.test.tsx:153-163` ile ayrıca kapalı. **Kartın "iki kez doğrulandı" ifadesi kaynakta yalnız BİR belgeli oturum olarak bulundu** (§4 devir notu) |
| 7 | Zorunlu roller geçemiyor | `MfaEnrollGate` (`routes/mfa-gate.tsx:101-153`) — `ZORUNLU_MFA_ROLLERI = ['owner','admin','accounting']`, faktörsüzse `/auth/mfa-kurulum`'a yönlendirir; **S7-D fail-open düzeltmesi** commit `12e1bed` (hata → içerik render EDİLMEZ, tam-sayfa `EmptyState`+"Tekrar dene"). Gerçek testler `apps/web/tests/routes/mfa-gate.test.tsx:123-192` — rol kilidi, hata durumunda içerik render EDİLMEDİĞİ, "Tekrar dene"nin `listFactors`'ı ikinci kez çağırdığı |
| 8 | Cihaz hatırlama süresi | **KALDIRILDI (D1, kullanıcı kararı 2026-08-15)** — Katman-2'nin (`mfa_aal2_kapisi`) DB kapısıyla birbirini dışlardı: cihaz atlaması oturumu aal1 bırakır, restrictive RLS erişimi keser. Kalıcı oturum (varsayılan) + aal2'nin token yenilemede korunması fiilî karşılığıdır (§3) |
| 9 | `npm run build` hatasız | Bu raporun §1'inde **gerçek koşu** çıktısı: lint 0 · typecheck 0 · vitest **182/3096** · build 0 hata · bundle **259.36/260.00 KB** · `supabase test db` **67/67 dosya, 2689 assert PASS** |

## 3. Sapmalar ve gerekçeleri

- **K1 — `coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'`**
  (`20260817110000_g25_mfa_aal_politika.sql:11-17,114`). Supabase'in doküman şablonundaki
  `array[...] <@ array['aal1','aal2']` biçimi `aal` claim'i taşımayan JWT'lerde NULL içerdiğinden
  Postgres'te FALSE döner — mevcut ~64 pgTAP dosyası `request.jwt.claims`'e `aal` KOYMADIĞI için
  şablon aynen kullanılsaydı toptan kırılırdı. Kanıt: migration başlığındaki ölçüm notu + pgTAP
  `66_mfa_aal_politika.sql:82-99` (Y3/Y5 — claim'siz JWT'de fail-closed/opted-in davranışı).
- **K2 — `mfa_dogrulanmis_faktor_var()` security definer yardımcı** (`20260817110000:56-67`).
  `has_table_privilege('authenticated','auth.mfa_factors','select')` **= false** ölçüldü
  (migration başlığı satır 19-24) — politika doğrudan `auth.mfa_factors` alt-sorgusu yazsaydı
  çağıranın yetkisiyle değerlendirilip `42501` ile çökerdi.
- **K3 — DO döngüsü, elle tablo listesi YOK** (`20260817110000:97-124`). Bu migration'dan SONRA
  eklenen tablolar politikayı otomatik ALMAZ; sigorta pgTAP **66**'nın evrensel bekçi assert'i
  (`66_mfa_aal_politika.sql:133-141`, sayı sabitlenmez, kör-tarama karşı-sigortasıyla eşlik
  edilir) — yeni bir tablo politikasız eklenirse bu assert KIRMIZI döner.
- **M2 — kurtarma kodu = 2FA sıfırlama + zorunlu yeniden kurulum.** Supabase'de aal2 oturumu
  sahte üretilemediğinden kurtarma akışı faktörü SİLER (`manage-mfa/index.ts:280-317`), oturum
  aal1'de kalır. Kanıt: §2 kriter 4 + `dogrulama.test.tsx:196-223` (M2 metni + `signOut`+
  yönlendirme davranışı).
- **M4 — 2FA kapatma güncel TOTP koduyla (parola DEĞİL).** `guvenlik-bolumu.tsx:90-106`:
  `supabase.auth.mfa.challengeAndVerify({factorId, code})` → `mfaKurtarmaKodlariniSil()` →
  `unenroll`. Kart "parola doğrulaması" istiyordu; TOTP kodu daha güçlü bir kanıt olduğundan
  bilinçli sapma.
- **M5 — oturum listesi EF aksiyonu DEĞİL, `mfa_oturumlarim()` DEFINER RPC'si**
  (`20260817120000_g25_mfa_rpc.sql:80-101`). Gerekçe ölçümle: `select has_table_privilege
  ('service_role','auth.sessions','select')` yerel stack'te **`f`** döndü + `auth` şeması
  PostgREST'e açık DEĞİL (`config.toml` `schemas=["public","graphql_public"]`) — `manage-mfa`
  dosya başı yorumu (`index.ts:12-14`) "list-sessions YOKTUR" olarak kayıtlı.
- **B5 — MFA kapıları `guards.tsx`'e EAGER EKLENMEDİ**, `routes/mfa-gate.tsx`'te lazy
  (`router.tsx:19-20`, `suspended()` deseni). Gerekçe: Faz 1 ölçümünde bütçe boşluğu 0.90 KB'a
  düşmüştü (plan "Faz 1 bulguları" B4); Faz 4 sonrası ölçüm **259.10 → 259.36 KB**
  (`npm run check:bundle`, bu raporda güncel: **259.36/260.00**) — eager büyüme sıfır bayt.
- **S-1 — Faz 3'ün bir migration İÇERMESİ** (`20260817120000_g25_mfa_rpc.sql`). Gerekçe M5 İLE
  AYNI ölçüm: `auth.sessions` `service_role`'e dahi kapalı + `auth` şeması PostgREST'e açık
  değil; oturum listesi bu ikisi yüzünden `security definer` bir `public` fonksiyon DIŞINDA
  okunamaz.
- **D1 — cihaz hatırlama KALDIRILDI.** §2 kriter 8'de gerekçelendi; kart kriteri KARŞILANMADI,
  bilinçli kaldırma olarak işlendi (uydurulmadı/gizlenmedi).
- **D2 — etkinleştirme e-posta bildirimi kapsam dışı.** Resend/domain MVP Hafta-17'ye ertelenmiş
  (teknik-mimari.md §8.4); arayüzdeki "etkinleştirildi" bilgisi + audit kaydı yeterli kabul
  edildi, Hafta-17 Resend kalemine not düşüldü.
- **57/60 pgTAP daraltması + K4 pozitif eşleri** (commit `cbf066b`) — `mfa_aal2_kapisi`
  restrictive politikası RLS açık HER tabloya eklendiği için `57_vasi_veli.sql` #27
  (`guardian_court_orders` policy sayımı, beklenen 1 → gerçek 2) ve `60_bulletins_sema.sql` #42
  (beş bülten tablosunda yazma-policy sayımı, beklenen 0 → gerçek 5) bayatladı. **Niyet
  DEĞİŞMEDİ** — assert'ler `permissive='PERMISSIVE'` filtresiyle daraltıldı (restrictive
  politika izin AÇMAZ, yalnız kısıtlar); her iki dosyaya `mfa_aal2_kapisi`'nin RESTRICTIVE
  VARLIĞINI kanıtlayan K4 pozitif eş assert'i eklendi, `plan(N)` birer artırıldı (55/116).

## 4. 🔒 Canlı duman listesi (12 madde)

Aşağıdaki adımlar kullanıcı tarafından, canlı (`anaokulu-prod`) ortamda yapılmalıdır — ajan
bunları YAPMADI ve YAPAMAZ.

1. Supabase Dashboard → `anaokulu-prod` → Authentication → **Multi-Factor Authentication** →
   App Authenticator (TOTP) **Enroll + Verify AÇIK**; **Phone/WebAuthn KAPALI**. ⚠
   `config.toml` prod'a gitmez (`saas-deploy.yml`'de `config push` yok — yalnız `db push` +
   `functions deploy` çalışır).
2. Gerçek authenticator uygulamasıyla kurulum (QR okut → 6 hane → kurtarma kodları göründü →
   "Kaydettim").
3. Kurtarma kodlarını **kopyala / yazdır / indir** (tarayıcıda gerçek).
4. Çıkış → yeniden giriş → kod ekranı → giriş başarılı.
5. 6 hatalı kod → geçici kilit mesajı (sayaç göstermez).
6. Kurtarma koduyla giriş → "2FA sıfırlandı" → yeniden kurulum zorunlu.
7. Yönetici, başka bir üyenin 2FA'sını sıfırlar → hedef sonraki girişte kurulum ekranına
   düşer; audit kaydı görünür.
8. Muhasebe hesabıyla giriş → kurulum ekranı **atlanamıyor**.
9. Öğretmen/veli → 2FA istenmez; Profilim'den **isteğe bağlı** kurulabilir.
10. Profilim → **Oturumlar** listesi + "Diğer tüm oturumları sonlandır".
11. 2FA kapatma (**kod ile**) → kurtarma kodları silinir.
12. Yeni beş ekranın **açık/koyu tema** turu + mobil genişlik kontrolü.

## 5. Devir listesi

- **İstemci hata raporlama yardımcısı YOK** — `apps/web/src/lib/sentry.ts` yalnız `initSentry()`
  ihraç eder; `src/` genelinde manuel `captureException`/`captureMessage` çağrısı YOK (grep
  doğrulandı). `MfaChallengeGate`'in `getAuthenticatorAssuranceLevel` hata dalı (`mfa-gate.tsx:
  49-56`) bu yüzden SESSİZDİR — G25 KAPSAMI DIŞI, ayrı bir uygulama-geneli altyapı görev kartı
  önerisi.
- **`confirm-dialog.tsx:53` "Vazgeç" hardcode** — G24'ten devreden, bu oturumda da doğrulandı
  (`<Button variant="secondary">Vazgeç</Button>`), i18n anahtarı ÜZERİNDEN gelmiyor; G25'in
  hiçbir görev kartı bu dosyaya dokunmadı.
- **Supabase CLI 2.114.0 — `functions serve` pozisyonel argüman desteği kalktı** —
  `npx supabase functions serve --help` çıktısı doğrulandı: "Serve all Functions locally"
  (tek fonksiyon adı FLAG/pozisyonel argüman olarak artık YOK); önceki aşamaların "supabase
  functions serve <fonksiyon-adı>" kalıbı bu CLI sürümünde çalışmaz.
- **`config.toml` değişikliği yerelde `stop`+`start` ister** — TOTP bayraklarının (Faz 1)
  etkinleşmesi için yerel Supabase stack'inin yeniden başlatılması gerekti (genel CLI
  davranışı, hot-reload YOK).
- ⚠ **`g09` hotfix hâlâ push bekliyor** (G25 dışı, hatırlatma — `fix/g09-medya-anon` dalı,
  önceki denetim raporlarından devreden açık madde).
- **Merge sırası: G22 → G23 → G24 → G25** (migration damga sırası `2026081[4]*` →
  `2026081[5]*` → `2026081[6]*` → `2026081[7]*` bu sırayla tutarlıdır).
- **Kriter 2/4/5/6'daki "canlı duman" iddiaları için tam kapsamlı ikinci-tur kanıt eksik**
  (§2/§6) — bu S12 kartının kendisi yalnız BELGELEME kapsamındadır (kod/EF/migration/pgTAP'a
  dokunma YASAĞI), bu yüzden eksik duman turları BURADA TAMAMLANAMADI; §4'ün 12 maddesi bu
  boşluğu kullanıcı tarafında kapatacaktır.

## 6. Süreç dersi

*Davranış değiştiren bir kart maddesi, o davranışı doğrulayan test dosyasını da KAPSAM'a
almalıdır.* G25'te bu iki kez gerçekleşti: **S3 (aal2 restrictive politikanın eklenmesi) →
57/60 pgTAP'ın policy-sayım assert'lerinin bayatlaması** ve **S10 (recovery-purge'ün geçici
regenerate-çözümünün yerini alması) → `guvenlik-bolumu.tsx`/testlerinin güncellenmesi
gerekliliği**. İkisi de doğru yönetildi — uygulayan ajan kapsam dışına çıkmadan bulguyu
raporlayıp DUR dedi, düzeltme AYNI dalda ayrı bir kart/commit ile kapatıldı — ama görev kartı
yazımı sırasında "bu değişiklik hangi mevcut testleri bayatlatır" sorusu önceden sorulsaydı
önlenebilirdi. Ayrıca bu S12 kartının kendi doğrulama turunda ortaya çıkan bir ders: kartın
"duman" olarak nitelediği bazı kanıt satırları (kriter 2/4/5/6, bkz. §2/§5) yalnız KISMEN
belgeliydi — ileri sürülen "iki kez doğrulandı" / "psql'de görüldü" gibi ifadeler kaynakta tek
seferlik veya kod-incelemesi seviyesinde bulundu. Kapanış kartları evidence claim'lerini
yazarken "hangi komutun çıktısı nerede saklandı" sorusunu da eklerse, bir sonraki denetim
turunun kaynak-doğrulaması daha hızlı ve daha az belirsiz olur.

## 7. Duman turu bulguları (2026-08-15, tur 1)

🔒 canlı duman turunun (§4) İLK turunda iki bulgu çıktı ve AYNI dalda kapatıldı
(kart S13).

- **D-1 (KRİTİK — kullanıcı görünür): kurulum sihirbazında karekod boş.** Kök
  neden çift `data:` öneki: `auth-js@2.110.9` `_enroll` öneki ÇALIŞMA ZAMANINDA
  kendisi ekliyor (`GoTrueClient.js:4776-4778`), ama aynı paketin
  `lib/types.d.ts:1591-1593` JSDoc'u hâlâ "prepending …" diyor — JSDoc kendi
  runtime'ıyla çelişiyor ve uygulama JSDoc'a güvenmişti. Sonuç: iç içe geçmiş
  geçersiz URI (`img.naturalWidth === 0`). Düzeltme: `qrKaynagi()` savunmacı
  yardımcısı — `startsWith('data:')` ise değer AYNEN, değilse
  `encodeURIComponent` ile önek eklenir (plan Faz 0 "Gaps" #2 kalıbı). Farklı
  GoTrue sürümleri ham XML döndürebileceği için İKİ DAL da desteklenir.
- **D-2 (ÖNEMLİ — kilitlenme riski): bayat unverified faktör kurulumu
  iptal ediyordu.** Sihirbazın yarım-kalmış faktör temizliği `unenroll`
  hatasını koşulsuz fırlatıyordu; faktör zaten silinmişse gelen 404 kurulumu
  durduruyordu — zorunlu roldeki bir kullanıcı için bu, uygulamaya hiç
  giremediği bir KİLİTLENMEDİR. Düzeltme: 404 (nesne zaten yok) başarı sayılır,
  diğer hatalar eskisi gibi fırlatılır.
- **D-3 (ÖNEMLİ — dev turunu kirletiyordu, prod'da latent): kurulum sihirbazının
  çift-mount yarışı.** Mount effect'i yan etkili ve idempotent olmayan bir
  zinciri (`listFactors → unenroll → enroll`, yeni faktör OLUŞTURUR) korumasız
  çalıştırıyordu. React 19 StrictMode dev'de effect'leri bilerek iki kez çağırır
  (`main.tsx`) ⇒ zincirin iki paralel kopyası koştu, yarışta ikinci `enroll`
  yerel GoTrue'dan ham **500** alıp ekrana hata toast'ı düşürdü. Prod build'de
  StrictMode çift-effect'i YOKTUR, ama bir remount aynı yarışı üretebilir —
  düzeltme bu yüzden dev kozmetiği değil, genel doğruluk düzeltmesidir. Çözüm:
  `useRef` tabanlı çift-mount koruması (`aktif`/cleanup kalıbı BİLEREK
  KULLANILMADI — StrictMode'un sahte unmount'u ilk koşunun state yazımını
  iptal edip sihirbazı kalıcı "yükleniyor"da bırakırdı). GoTrue'nun eşzamanlı
  `friendly_name` çakışmasında `mfa_factor_name_conflict` yerine ham 500
  sızdırması sunucu tarafı bir gözlemdir, bizim tarafımızda kovalanmadı.

**Ders:** bir SDK'nın tip/JSDoc belgesi ile runtime davranışı çelişebilir;
belgeye dayanan varsayımlar (özellikle "sen şunu ekle" talimatları) tarayıcıda
GÖRSEL olarak doğrulanmadan kapanış sayılmamalıdır. §4'ün 2. maddesi bu yüzden
bloklayıcıdır.
