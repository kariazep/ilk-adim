# Kalan İşler Envanteri — Rev. 2 (2026-09-21, sürüm G56–G74 canlıya çıktıktan sonra)

> **Amaç:** `2026-09-09-kalan-isler-yol-haritasi.md` (Rev. 1) Faz 1-8'in kod kalemlerini kapattı. Bu belge
> depoyu yeniden tarar: 20 kapanış raporunun (`docs/audit/56`–`75`) "kapsam dışı / devir / 🔒" bölümleri,
> `teknik-mimari.md` §8 / §11.1 / §14.1 / §15 / §16, üç kullanıcı checklist'i, hafıza dosyaları ve kod
> (`grep`: TODO/FIXME 0, atlanmış test 0, `eslint-disable` 11 gerekçeli, `not in (select` 138).
> Her kalem bugünkü koda karşı doğrulandı ya da "kayıt" olarak işaretlendi. Bu belge **plan üst belgesidir**;
> her paket kendi spec/plan kartıyla açılır (`fable-opus-sonnet`, CLAUDE.md Orkestrasyon).
>
> **Depo durumu:** `dev` = `origin/dev`; `main` = `0623d59a` + 3 docs commit'i (`dev`'de). Yerel bekleyen
> commit yok. Canlı: deploy `35640717967` yeşil (27 migration, 23 EF). Son migration damgası `20260922100000`.
>
> **GÜNCELLEME 2026-09-22:** sürüm G75–G79 CANLIDA — PR #129 merge `aa9b3fed` (31 commit, 4 migration), deploy `35704096440`
> ilk denemede yeşil, kimliksiz duman yeşil; son migration damgası `20260923130000`; `dev` = `main` + kapanış docs commit'i.
> Kod kalemleri P1-P5 canlıda; kalan A 🔒 kullanıcı adımları, A6/B2.13 kararlar, C ürün. Checklist
> `docs/superpowers/checklists/2026-09-22-surum-g75-g79-deploy-kullanici-adimlari.md`.
>
> **GÜNCELLEME 2026-09-23:** sürüm G80–G89 CANLIDA — PR #130 merge `7d9e6f4c` (76 commit, 17 migration), deploy `35879359088`
> ilk denemede yeşil; son migration damgası `20260924160000`. **C3 QR kiosk İPTAL** (kullanıcı kararı, G90 brainstorming'inde;
> teknik-mimari §11.1 #31 ❌ + §19; öğretmen portalı "Giriş Kontrol (QR)" Yakında sekmesi de KALDIRILDI — `0d729e9c`, rapor 90) —
> **C paketinin kod kalemleri TAMAMEN kapalı**; kalan yalnız kapılı C1-E2/C11/C12/C13/C14 + A 🔒
> kullanıcı adımları. Checklist `docs/superpowers/checklists/2026-09-23-surum-g80-g89-deploy-kullanici-adimlari.md`.

---

## 0. Bu turda BAYAT çıkan kayıtlar (listeye GİRMEZ)

| Kayıt | Gerçek durum | Kanıt |
|---|---|---|
| Rapor 65 §6 #2 `foto.boyutAsimi` "2 MB" literali | KAPANMIŞ (G65) — `CHILD_PHOTO_MAX_BYTES`'tan türetiliyor | `features/children/messages.ts:266` |
| Rapor 65 §6 #1 deneme çağrısı oran sınırı | KAPANMIŞ (G65 "deneme oran sınırı") | rapor 66 |
| Rapor 72 §5 `calendar.test.tsx` tarih bağımlılığı | KAPANMIŞ (G72 Dalga A, `setSystemTime`) | `tests/routes/calendar.test.tsx:169-171` |
| Rapor 74 §5 üç kod devri (vurgu tekrarı, kampüs, Dialog 375) | KAPANMIŞ (G74) | rapor 75 |
| Hafıza G43 devirleri: paket L (guardian/teacher askı kilidi) · Y4 poll · gAAL `.catch` · `?okul=` sanitize · 'incident' tek etiket | KAPANMIŞ (G70 / G58 / G43 P4 `UUID_DESENI`) | `routes/admin/requests.tsx:246`, rapor 71 |
| Hafıza G43 "destek CTA gmail geçici" | AÇIK ama U3'e bağlı (aşağıda A1) | `lib/destek.ts:6` |
| Yol haritası Rev. 1 Faz 1-8 tüm kod kalemleri | KAPANMIŞ | raporlar 56-75 |
| Rapor 62 §5 `baslikZorunlu` "zorunluluk + uzunluk tek metinde" (B1.9) | **KAPANMIŞ** — `min(1, baslikZorunlu).max(120, baslikUzun)`, iki metin ayrı (G76 K1 keşfi 2026-09-21) | `duyuru-form-dialog.tsx:62`, `platform-duyuru/messages.ts:88` |
| Rapor 69 §5 #1 e2e "METİN KAYNAĞI" zod zinciri (B4.2) | **KAPANMIŞ** — G68 F1: spec'ler `../src/**/messages` doğrudan ithal ediyor; bekçi `tests/e2e-import-zinciri-bekcisi.test.ts` (G77 K1 keşfi) | `veliler.spec.ts:4-6` |
| Rapor 62 §5 `documents.test.tsx` "daha göster" 10 s tavanı (B4.3) | **KAPANMIŞ** — test `{ timeout: 20_000 }` yerel payı + 2 belgelik fikstür (G77 K2 keşfi) | `tests/routes/documents.test.tsx:1729-1758` |
| Hafıza G43 devirleri: `srSuresiDoldu` · EF `organizationId` UUID · `errorUpdatedAt` testi · `assertInviteRate` Sentry asimetrisi · sessions `.or(` ikinci operand · pgTAP 100 #10 (B2.14) | **BAYAT** — kaynakta yok / G60-B1 `UUID_PATTERN` / `tests/ui/kabuk-bildirim.test.tsx` / manage-staff'ta Sentry yok / `.or(` yok / totolojik değil (G78 K1 keşfi 2026-09-22) | rapor 78 §2 |
| Envanter B2.11 "6 istisna" | **7** `eslint-disable`ydi; G78 ile 6 (organization-suspended kalktı) | `grep -rn eslint-disable-next-line react-hooks/exhaustive-deps apps/web/src` |
| `docs/gorev-kartlari/00-INDEX.md` §2 "bekleyen 9 karar" | TARİHSEL (G20-G25 kapandı) | §14 tablosu |
| `teknik-mimari.md` §14.1 "hâlâ kapsam dışı" satırı: `/branches` redirect · `/children/import` ⬜ · `/settings/academic-year` ⬜ · destek oturumu ekranı ⬜ · Excel içe aktarma · CommandK | BAYAT — G66/G64/G67/G38/G64/G73 ile teslim edildi; §14 tablosu G33 "🔄 Sürüyor" da bayat | Paket 1'de düzeltilir |

---

## A. 🔒 Kullanıcı adımları (ajan yapamaz; neyi açtığına göre gruplu)

| # | Adım | Kaynak | Neyi açar |
|---|---|---|---|
| A1 | **E-posta kanalı (U3):** Resend hesabı + alan adı (SPF/DKIM/DMARC) → 3 EF secret (`RESEND_API_KEY`, `TRIAL_EMAIL_FROM`, `APP_BASE_URL`) + `TRIAL_EMAIL_CRON_SECRET` (EF + repo secret) → `emails/` 4 şablonun Supabase Auth paneline kopyalanması + spam testi → `destek@` adresi | `checklists/2026-09-21-g72-u3-*.md`, §8.4, `emails/README.md` | Deneme-bitiş e-postası (kod hazır, fail-closed) · davet/doğrulama/şifre şablonları · `DESTEK_EPOSTA` gmail → destek@ (tek satır) · **Paket E (e-posta kanalı ürün işleri)** |
| A2 | **Sürüm G56–G74 oturumlu duman:** Eğitim Yılı sihirbazı · `/children/import` · `/branches` · `/guardians` · Ctrl+K + vurgu tekrarı · veri dışa aktarma · 375 dialog · `/admin/trends` + `/admin/system` ("Kanal yapılandırılmadı" beklenen) | `checklists/2026-09-21-surum-g56-g74-*.md` | Gerileme tespiti |
| A3 | **Hukukçu (U1):** aydınlatma + 2 açık rıza (v3.0) · G61 platform metinleri (aydınlatma + kullanım koşulları, işletmeci unvan/adres, "İstanbul mahkemeleri") · EK-2 sözleşme okul ek maddeleri · DPA · Gemini alt-yüklenici cümlesi · saklama süreleri (ayrılan çocuk, `audit_log` NULL-org, `medication_logs`, kilitli kura/`enrolled` = U11) · `user_legal_acceptances` cascade görüşü | §15.2, §16, raporlar 60 §5 / 64 §6 / 57 §7 | İkinci müşteriye satış kapısı · **U2** saklama sürelerinin `/settings/privacy`'ye girilmesi (bugün boş → imha kapalı) · NULL-org audit cron migration'ı · yeniden-kabul kapısı kararı |
| A4 | **Altyapı panel adımları:** Turnstile'ı Auth panelinde zorunlu kılma (U4, sıra kritik) · parola politikası min 10 + leaked-password (U5) · PITR + `docs/runbooks/restore.md` tatbikatı (U6) · uptime izleyici ≥ 5 dk, 429 ≠ down (U7) · Sentry ilk gerçek olay (U8; sourcemap ✓, DSN ✓, EF'e jeton aktarımı G81 ile deploy'dan; kalan: okuma kapsamlı jeton [kart "yetki" derse] + ilk olay) · pgAudit eklentisi (G80 K10, isteğe bağlı; log saklama planı) · securityheaders.com + advisor doğrulamaları · `purge-storage` günlük Actions cron kararı (`SUPABASE_SERVICE_ROLE_KEY` secret) · Actions kotası (Billing) | `checklists/2026-07-27-*.md` "AÇIK KALEMLER", rapor 57 §7 #2 | U8 → **Paket S (Sentry oranı kartı)**; U6 → §15.2 "geri yükleme testi yapıldı" |
| A5 | **Hesap kapatma (U9):** `ilkadim.netlify.app` + eski Firebase projesi | CLAUDE.md | — |
| A6 | ✅ **KARARLAŞTIRILDI G80 2026-09-22** (rapor 80 K1-K13: admin-reset aal2 BAYAT G38 · guardians_select BAYAT G79 · bağsız veli sayımı BAYAT G58 · storage yol korelasyonu YAPILDI · egitim_yili Ağustos YAPILDI [aidat kartı Eylül istisnası, kullanıcı kararı] · 30 gün uyarısı YAPILDI · audit_log FK set null KALIR · şoför 4 durum HAYIR · telefon sunucu maskesi → C14 · pgAudit → A4 isteğe bağlı) — **Ürün/güvenlik kararları:** U10 `manage-mfa admin-reset` aal2 · telefon sunucu maskesi (RPC + kolon-grant, büyük) · pgAudit/toplu-okuma loglama · storage policy yol korelasyonu · `guardians_select` politikasına `deleted_at` süzgeci (rapor 57 §6 #7) · `audit_log.organization_id` FK cascade (rapor 66 §5 #3) · `egitim_yili(date)` Eylül ↔ G67 Ağustos hizalama (rapor 68 §5 #3) · şoför belgeleri dört durum (rapor 59 §6 #2) · "son devirden 30 gün" uyarısı (68 §5 #2) · tek kampüslü okulda aktif çocuğu olmayan veli sayımı (58 §6 #3) | ilgili raporlar | Karar gelince ilgili pakete girer |
| A7 | **Birikmiş canlı duman turları (U12):** G42 §9.4 · G45 iki tema 7 yüzey · G53 · G55 3 oturum · G41 drand/sahne/A4 · G57 3 oturum (purge düğmesi, aal2 rıza, destek kilidi) · G58 4 senaryo · prod `Confirm email` mevcut-kullanıcı davranışı (§8.3) · canlı `max_frequency` teyidi (64 §6 #4) · U13 platform hesabı MFA + `organizations.status<>'active'` | raporlar | Gerileme tespiti |

---

## B. Kod tarafı — kanıtlı küçük borçlar (ajan yapabilir)

### B1. Bayat yorum / ölü anahtar / kozmetik (sıfır risk)

| # | Kalem | Kanıt (bugün) |
|---|---|---|
| B1.1 | ✅ **KAPANDI G76 2026-09-21** (rapor 76) — `supabase/functions/ai-assistant/index.ts:593,765,955` "chat İLE AYNI HAVUZ" yorumları bayat (kod `oranAnahtari` kullanır) | grep 3 satır |
| B1.2 | ✅ **KAPANDI G76 2026-09-21** (rapor 76) — `features/privacy/messages.ts:103,112` eski "Verilerimi İndir" yorumları; `tests/routes/parent-portal.test.tsx:2655` it() başlığı eski etiket | grep |
| B1.3 | ✅ **KAPANDI G78 2026-09-22** (rapor 78) — `features/academic-year/use-devir.ts` B8 yorumu bayat + istemci kampüs eşiği (`useLocations` tümü) ↔ sunucu (`is_active`) hizalaması | rapor 68 §5 #6 |
| B1.4 | ✅ **KAPANDI G76 2026-09-21** (rapor 76) — `DISTRIBUTION_METIN.kapsamaDonOnay.vazgec` ölü anahtar (ConfirmDialog `UI_METIN`'den alır) | rapor 67 §5 #1 |
| B1.5 | ✅ **KAPANDI G76 2026-09-21** (rapor 76) — `supabase/tests/database/93_g43_liste_rpc.sql` yorumlarındaki `~` satır referansları bayat | rapor 63 §5 |
| B1.6 | ✅ **KAPANDI G78 2026-09-22** (rapor 78) — ⏭ P4'e ertelendi (G76 K2) — `MFA_METIN.hatalar` sözlüğünün çift görevi (`hizSiniriBaslik` içeride) → ayrı `hataBasliklari` | rapor 66 §5 #2 |
| B1.7 | ✅ **KAPANDI G76 2026-09-21** (rapor 76) — `useImlecliListe.dahaFazla` arayüzü `() => void`, uygulama `async` → `Promise<void>` | rapor 63 §5 |
| B1.8 | ✅ **KAPANDI G76 2026-09-21** (rapor 76) — `tests/ui/group3a.test.tsx:88,103` fikstüründe ham `<button>` (ürün ekranı değil; bekçi kapsamı dışı) | grep |
| B1.9 | ❌ BAYAT (G76 K1 → §0) — `PLATFORM_DUYURU_METIN.form.hatalar.baslikZorunlu` zorunluluk + uzunluk tek metinde | rapor 62 §5 |

### B2. Küçük işlevsel düzeltmeler (davranış, düşük risk)

| # | Kalem | Kanıt |
|---|---|---|
| B2.1 | ✅ **KAPANDI G76 2026-09-21** (rapor 76) — `routes/kura.tsx:675` ham `<button>` (sahne modu bağlantısı) → `Button`; design-guard istisnası (`tests/design-guard.test.ts:111`) kalkar | grep |
| B2.2 | ✅ **KAPANDI G76 2026-09-21** (rapor 76) — `routes/settings/kayit/kvkk.tsx` "Bu sayfada" çıpa listesi bölüm koşuluyla (`!isPending && !isError`) birebir süzülsün | rapor 56 §6 #2 |
| B2.3 | ✅ **KAPANDI G78 2026-09-22** (rapor 78) — ⏭ P4'e ertelendi (G76 K2) — `features/prereg/components/sihirbaz-adimlari.tsx:150` çip X düğmesi `Button` tabanından ~4 px miras | rapor 56 §6 #4 (kabul edilmişti) |
| B2.4 | ✅ **KAPANDI G78 2026-09-22** (rapor 78) — G66 şube dağıtımı: taslak "Aç" sonrası `kirli: true` (elle taşıma yokken onay sorar) · `result_hash` farklıysa "kayıtlı sonuçtan farklı" uyarısı · `applied`+`criteria` kesişimi birim testi | rapor 67 §5 #2-#4 |
| B2.5 | ✅ **KAPANDI G78 2026-09-22** (rapor 78) — G67 yıl devri: "Taslaktan devam et" yalnız etiket (`criteria`/`result` taşınmıyor, adım 1'den başlar) — G66 D kalıbıyla tam geri yükleme · onboarding'de `organization_settings` satırı yaratılmıyor | rapor 68 §5 #1, #5 |
| B2.6 | ✅ **KAPANDI G78 2026-09-22** (rapor 78) — G70 görsel nitler: paket kartı düğme sarımı · denetim filtre çubuğu 1280'de 5. alan ikinci satır · Okullar tablosu okul adı iki satır · mobil gün başlığı `li role=presentation` (ekran okuyucu) · `?aktor=` "Yetkili (listede yok)" e-posta yok | rapor 71 §5 |
| B2.7 | ✅ **KAPANDI G78 2026-09-22** (rapor 78) — G71: `/admin/system` `isError` dalı ilk satır yarım boş (bilinçli) · `cron.job_run_details.return_message` ham metin (label map yok) · pgTAP 119 assert 42 `isnt(…,21)` NULL'da fail-open | rapor 72 §5 |
| B2.8 | ✅ **KAPANDI G77 2026-09-21** (rapor 77) — G72: `admin_trial_notification_summary` WHERE'siz global sayım (e2e "bekleyen 0" kirli DB'ye duyarlı) · `sablon.ts` şablonu elle senkron (üretim betiği yok) | rapor 73 §5 |
| B2.9 | ✅ **KAPANDI G76 2026-09-21** (rapor 76) — `routes/documents/index.tsx:161-162` `debounceRef.current` render gövdesinde yazılıyor; Select değişince debounce yeniden başlıyor | grep |
| B2.10 | ✅ **KAPANDI G78 2026-09-22** (rapor 78) — `manage-mfa` GoTrue `Retry-After` başlığı okunmuyor → istemci varsayılan metin | rapor 66 §5 #1 |
| B2.11 | ✅ **KAPANDI G78 2026-09-22** (refetch useCallback; 7 → 6, kalan 6 gerekçeli — bilinçli) — exhaustive-deps 6 gerekçeli istisna → sıfıra: `use-organization.tsx` `refetch` `useCallback` ile başlar | rapor 63 §5, grep 11 `eslint-disable` |
| B2.12 | ✅ **KAPANDI G76 2026-09-21** (rapor 76) — `components/ui/toast.tsx` → `features/support-session/messages` içe aktarımı (yön ihlali tek örnek) → ortak metin `@shared`'a | rapor 63 §5 |
| B2.13 | ✅ **KAPANDI G80 2026-09-22** (rapor 80: toplam sayaç BAYAT F2 · telefon/e-posta maskesi YAPILDI · davet "yenile" → C1 Paket E) — G68: portal daveti "yenile" akışı (`davet_zaten_var` toast ile kalır) · toplam sayaç `count` isteği · kişi telefonu gösterim maskesi | rapor 69 §5 (F2 karar kayıtları; ürün isterse) |
| B2.14 | ✅ **KEŞİF YAPILDI G78 2026-09-22** (rapor 78 K1: srSuresiDoldu / EF UUID / errorUpdatedAt / assertInviteRate Sentry / sessions .or / pgTAP 100 #10 BAYAT; kalan düşük+bilinçli: suspended-orgs yaprak modülü, faktorTazele, SheetContent aria-describedby) — G43 P4 hafıza devirleri (2026-09-02, bu turda doğrulanmadı — keşif dalgası): `suspended-orgs` sorgusu yaprak modüle · sihirbaz buton hiyerarşisi + profil Vazgeç `faktorTazele` · sayaç/pencere dipnotu + `srSuresiDoldu` · `manage-staff` `assertInviteRate` Sentry asimetrisi · 6 destek RPC `service_role` gözden geçirme · SheetContent `aria-describedby` · EF `organizationId` UUID · `errorUpdatedAt` testi · sessions OR ikinci operand testi · pgTAP 100 assert 10 totolojik | hafıza `g43-platform-admin-denetimi` |

### B3. SQL / güvenlik teknik borcu

| # | Kalem | Kanıt |
|---|---|---|
| B3.1 | ✅ **BİLİNÇLİ, KANITLI KAPATMA G79 2026-09-22** (yeniden yazım yok; pgTAP 123 invariant + bekçi; rapor 79 K1) — `not in (select current_*_ids())` **138 kullanım** (Rev. 1'de 124) — `returns setof uuid` yardımcılara karşı NULL üretmez; toptan `not exists` refaktörü ayrı kart (yalnız yeni dosyalar bekçili) | `grep -rn "not in (select" supabase/migrations` = 138 |
| B3.2 | ✅ **KAPANDI G79 2026-09-22** (rapor 79) — `claim_purge_queue` `for update skip locked` kilidi RPC bitince serbest → iki eşzamanlı EF aynı satırı claim edebilir (`claimed_at` iki aşamalı kilit) | rapor 57 §6 #2 |
| B3.3 | ✅ **KAPANDI G79 2026-09-22** (rapor 79) — `has_check('public','children',…)` → `col_has_check` sıkılaştırma | rapor 57 §6 #4 |
| B3.4 | ✅ **KAPANDI G79 2026-09-22** (rapor 79) — pgTAP 106 (c) aal2 taze satır yazımı doğrudan kanıtlanmıyor | rapor 57 §6 #5 |
| B3.5 | ✅ **KAPANDI G79 2026-09-22** (rapor 79) — `guardians_select` politikasında `deleted_at` süzgeci yok (istemci süzgeci) — **karar A6** | rapor 57 §6 #7 |
| B3.6 | ⏸ kapsam dışı (G79 K6; migration geçmişi) — `get_child_health_summary` 3 bayat tanım (yalnız "BAYAT" notu var; gövde dokunulmaz) | Rev. 1 |

### B4. Test / CI / iş akışı sağlamlığı

| # | Kalem | Kanıt |
|---|---|---|
| B4.1 | ✅ **KAPANDI G77 2026-09-21** (rapor 77) — **e2e fikstür temizliği kalıcı çözüm:** yeni-okul spec'leri her koşuda bir okul bırakır; `e2e-veli+…` hesabı global-teardown deseni dışında; kirli DB'de `93_g43_liste_rpc.sql` #14/#15/#16 kırmızı (≤ 50 org penceresi) | raporlar 56 §6 #5, 63 §5 #1, 65 §6 #6, 71 §5 |
| B4.2 | ❌ BAYAT (G77 K1 → §0) — e2e "METİN KAYNAĞI KARARI": `messages.ts`'ler `zod` değer importu yüzünden Playwright'ta çözülmüyor → spec'lerde yerel metin kopyası (`veliler`, `ogrenci-ice-aktar`); kalıcı çözüm zod'suz yaprak modül ya da e2e için alias çözümleyici | rapor 69 §5 #1 |
| B4.3 | ❌ BAYAT (G77 K2 → §0) — `tests/routes/documents.test.tsx` "daha göster" testi 10 s tavanına yakın (yükte 11,7 s) | rapor 62 §5 |
| B4.4 | ⏸ kapsam dışı (G77 K6) — Test paketi `isolate: true`'ya örtük bağımlı (no-isolate kırmızı) | rapor 63 §5 |
| B4.5 | ✅ **KAPANDI G77 2026-09-21** (rapor 77) — **Deploy öncesi jeton sağlığı ön kontrolü:** `saas-deploy.yml:52` `supabase link` — PAT ölünce deploy düşer (2 kez yaşandı); `projects list` ön adımı ya da `--project-ref` ile `db push` | hafıza `surum-g56-g74-deploy` |
| B4.6 | ⏸ kapsam dışı (G77 K6) — CI deno adımı `npx -y deno@2.9.6` her koşuda paket çözer (~10-20 s) → `denoland/setup-deno` (yeni bağımlılık, karar) | rapor 56 §6 #7 |
| B4.7 | ⏸ kapsam dışı (G77 K6) — `V2_TRANSPARENT_TOKENS` (10 `rgb()` token) parite bekçisi dışında (bilinçli) | rapor 63 §5 |
| B4.8 | ✅ **KAPANDI G77 2026-09-21** (rapor 77) — `.claude/workflows/fable-opus-sonnet.js` (Fable'ın aracı) dersleri: tur bulguları TEK sahibe · kanıt komutu + kapsam aynı satırda · "grep ölçütü yorum dışı satırları sayar" · **sahipsiz bekçi listesi** plan şablonuna (yeni EF → `ef-cors-guard`; yeni nav → `admin-shell.test`; yeni RLS tablo → `mfa_aal2_kapisi` + `destek_yazma_bekci` + 95 grant listesi; pg_cron ekleyen dalga → e2e cron sayacı) | raporlar 64 §6 #7, 65 §6 #7, 75 §7; hafıza g71-g73 |

### B5. Doküman / hafıza senkronu (Fable yazar)

| # | Kalem |
|---|---|
| B5.1 | `teknik-mimari.md` §14.1 "hâlâ kapsam dışı" satırı ve §14 tablosu (G33 "Sürüyor") bayat; §11.1 #31 `/kiosk` ⬜ · #33 `/reports/analytics` ⬜ · #35/#37/#38 ✅ olmalı; §15.1 v1.1 satırında toplu içe aktarma / CommandK / destek oturumu işaretsiz; `docs/gorev-kartlari/00-INDEX.md` §2 tarihsel not |
| B5.2 | `checklists/2026-07-27-*.md` "AÇIK KALEMLER": Sentry DSN bağlandı (2026-08-04) → satır bayat; kalanlar A4/A5 ile eşitlenir |
| B5.3 | Hafıza: `bekleyen-actions-kuyrugu` (Ağustos tarihçesi) sıkıştırılır → A4/A5 listesi; MEMORY.md "Açık iş" satırları (G70 "toplu push kararı", G71-73 "dev→main kararı") canlıya göre güncellenir |
| B5.4 | Yol haritası Rev. 1 başına bu belgeye işaret |

---

## C. Ürün kalemleri (v1.1+; talep / karar / 🔒 bekler — bu belge yalnız listeler)

| # | Kalem | Bağımlılık |
|---|---|---|
| C1 | ✅ **E-1 KAPANDI G83 2026-09-22** (rapor 83: davet yenile · `/admin/emails` kuyruk + yeniden dene · şablon bekçisi + sure-doldu.html · abonelik hatırlatma durumu) — **kalan E-2 (A1 sonrası):** gerçek gönderim, davet e-postası, sure-doldu `0g` aşaması, kura sonuç özeti, `attendance_alerts` kanalı, `/reminders/rules`, Toplu İletişim, planlı bakım — portal daveti "yenile" akışı (G80 K13; `manage-staff` `resend` emsal) · Auth şablon paritesi bekçisi · "Süre doldu" şablonu · kura sonuç özeti şablonu (Aşama 13 borcu) · outbox listesi ekranı · okul tarafında "hatırlatma gönderildi" görünürlüğü · G24 `attendance_alerts` e-posta kanalı (pasif) · planlı bakım e-postası · davet e-postası (G70 K6) · `/reminders/rules` "Yakında" kararı (kanal gelince) · Duyurular "Toplu İletişim" sekmesi | A1 |
| C2 | ✅ **KAPANDI G81 2026-09-22** (rapor 81; kapı fiilen açıktı — DSN + jeton 2026-08-04'ten beri; 🔒 kalan: jeton okuma kapsamı, checklist) — **Paket S — Sentry hata oranı kartı:** `platform-admin` EF `sentry_stats` + `/admin/system` 5. kart (G71 spec §6) | A4/U8 token |
| C3 | ❌ **İPTAL 2026-09-23** (kullanıcı kararı, G90 brainstorming'inde: "kiosk işini iptal edip planlardan silelim"; spec/plan/kod üretilmedi; teknik-mimari §11.1 #31 ❌ + §19 satırı) — ~~QR kiosk `/kiosk` (§11.1 #31) + öğretmen portalı "Giriş Kontrol (QR)" sekmesi~~; öğretmen portalındaki Yakında sekmesi de KALDIRILDI (kullanıcı "Kaldır"; G90 `0d729e9c`, `wf_46fe9409` tur 0, 8 → 7 sekme; rapor 90) | — |
| C4 | ✅ **KAPANDI G87 2026-09-22** (rapor 87: dört blok + StatDelta + Excel · `analytics.view` · Duyurular Analitik sekmesi gerçek okunma takibiyle · platform export EF xlsx 50 000) — `/reports/analytics` analitik raporlar (+StatDelta) (§11.1 #33; Duyurular "Analitik" sekmesi Yakında) | talep |
| C5 | ✅ **T1–T3 KAPANDI G84 2026-09-22** (rapor 84: hızlı eylemler · sınıf/duyuru araması · son kullanılanlar; ✅ **T4 KAPANDI G86 2026-09-22** (rapor 86: `search_komut_kutusu` INVOKER, 5 sorgu → 1); evrak araması yok [çocuk kartı › Evrak]) — Komut kutusu genişletmeleri: hızlı eylemler · sınıf/duyuru/evrak araması · son aramalar · sunucu taraflı birleşik arama RPC'si | talep |
| C6 | ✅ **ALT KÜME KAPANDI G85 2026-09-22** (rapor 85: mevcut kaydı güncelleme · CSV · 500 üstü partiler · çok kampüslü sınıfsız satır · personel içe aktarma; ✅ **servis/aidat atamaları + veli toplu davet bağlantısı KAPANDI G88 2026-09-23** (rapor 88); **kalan (KVKK/karar):** vasi satırları, fotoğraf rızası/sağlık — dosyadan alınmaz) — G64 spec §8: vasi satırları · fotoğraf rızası/sağlık · mevcut kaydı güncelleme (K2) · CSV · personel içe aktarma · servis/aidat atamaları · 500 üstü dosya · çok kampüslü sınıfsız satır (`location_id`) | talep |
| C7 | ✅ **KAPANDI G88 2026-09-23** (rapor 88: zincir kardeş · taslak paylaşımı + öğretmen portalı sekmesi · taslak karşılaştırma; sürükle-bırak G66 F6 kararıyla KAPALI) — G66: öğretmen görünümü / salt-okunur taslak paylaşımı · taslak karşılaştırma · sürükle-bırak · zincir kardeş ilişkisi | talep |
| C8 | ✅ **kura başlatma bağlantısı KAPANDI G86 2026-09-22** (rapor 86: devir sonucunda "Kura dönemini aç"; ✅ **eski yıl sınıf görünümü + açık borç uyarısı KAPANDI G88 2026-09-23** (rapor 88); devir geri alma K4 kararıyla KAPALI, veli bildirimi A1) — G67: devir geri alma (K4) · eski yıl sınıf arşivi · aidat/borç etkileri · kura başlatma · veli bildirimi | talep |
| C9 | ✅ **KAPANDI — kan grubu seed G86 2026-09-22 (rapor 86); sunucu PDF (G46b) + tahsilat makbuzu + indirim/ek kalem modeli G89 2026-09-23 (rapor 89)**; kalan yalnız veliye e-posta (A1) — G46b sunucu PDF + e-posta · indirim/ek kalem modeli · kan grubu seed | talep |
| C10 | ✅ **KAPANDI G82 2026-09-22** (rapor 82: plan silme · toplu paket değiştirme · tüm eşleşenleri seç · duyuruda güvenli bağlantı; ✅ **export tavanı KAPANDI G87 2026-09-22** [sunucu xlsx, 50 000]; ✅ **Realtime KAPANDI G86 2026-09-22** [duyuru şeridi broadcast]) — G70/G60b sınırlar: export tavanı 2 000 → raporlama paketi · duyuru Markdown · Realtime · toplu paket değiştirme · plan silme | talep |
| C11 | G61: yeniden-kabul kapısı (sürüm yükselince) · platform paneli onay görünümü | A3 |
| C12 | `/reminders/manual` SMS/WhatsApp (Netgsm `SMS_MODE` live değil) | sağlayıcı kararı |
| C13 | v1.2 PWA push · v1.3 iyzico (abonelik + aidat) · v2.0 çok şube / white-label / rol özelleştirme (§15.1) | ödeme yapan müşteri |
| C14 | Telefon/e-posta **sunucu maskesi** (RPC + kolon-grant; "Göster" denene kadar ham değer tarayıcıya inmez) — G80 K9 ERTELE v1.2; bugün istemci maskesi + `pii.viewed` logu | v1.2 |

---

## D. Önerilen paketleme (iş bölümlendirmesi — başlatma kullanıcı kararı)

| Sıra | Paket | İçerik | Ölçek |
|---|---|---|---|
| **P1** | **G75 Envanter senkronu** — **KAPANDI 2026-09-21** (`7e8e975d`) | B5.1-B5.4 | 1 commit |
| **P2** | **G76 Küçük borç süpürmesi** — **KAPANDI 2026-09-21** (rapor 76; `ef4342a1` + `9096c403`; 1 koşu tur 0; B1.9 bayat, B1.6/B2.3 → P4) | B1.1-B1.9 · B2.1 · B2.2 · B2.3 · B2.9 · B2.12 (yorum/ölü anahtar/ham buton/çıpa/debounce/import yönü) | 1-2 koşu |
| **P3** | **G77 Test/CI/iş akışı sağlamlığı** — **KAPANDI 2026-09-21** (rapor 77; F `9c86a38d` · A `54cb6b2e` + `93e42a37` · D-1 `87e97b93`; B4.2/B4.3 bayat, B4.4/B4.6/B4.7 kapsam dışı) | B4.1 e2e fikstür kalıcı temizliği · B4.2 metin kaynağı · B4.3 · B4.5 jeton ön kontrolü · B4.8 betik dersleri (Fable) · B2.8 e2e global sayım | 2 koşu + Fable |
| **P4** | **G78 Ürün devirleri (küçük UX)** — **KAPANDI 2026-09-22** (rapor 78; A `08ce4004` + `4e573134` · B `f772147d` + `379c3a5f` · D-1 `a6a531ab`; kapsam "hepsi" + organization_settings; 2 migration `20260923100000`/`20260923110000`) | B2.4 G66 · B2.5 G67 · B2.6 G70 nitler · B2.7 G71 · B2.10 · B2.11 exhaustive-deps 6→0 · B1.3 · B2.14 keşif dalgası (bayat ayıklama) | 2-3 koşu |
| **G80** | **A6 / B2.13 karar kalemleri — KAPANDI 2026-09-22** (rapor 80; `7e07ba15` + `583c1150` + `a7353568`; 3 migration `20260923140000`–`160000`; kararlar A6/B2.13 satırlarında) |
| **P5** | **G79 SQL borç** — **KAPANDI 2026-09-22** (rapor 79; `a5da6da0` + `01f87ea1`; 2 migration `20260923120000`/`20260923130000`; B3.1 bilinçli-kanıtlı, B3.6 kapsam dışı) | B3.1 `not in` 138 → `not exists` (bekçi genişletme) · B3.2 · B3.3 · B3.4 · B3.5 (A6 kararıyla) | 2 koşu, migration |
| **P6** | **Paket E** — A1 bitince brainstorm | C1 | spec + plan |
| **P7** | **Paket S** — **G81 KAPANDI 2026-09-22** (rapor 81; kapı fiilen açıktı) | C2 | 1 koşu ✓ |
| **G86** | **Küçük süpürme — KAPANDI 2026-09-22** (rapor 86; `73c5867c` (A-A) · `0cd53a92` (A-B) · `55322375` (B-A) · `4e320040` (B-B)) | C5-T4 · C10 Realtime · C9 kan grubu seed · C8 kura bağlantısı | 2 koşu ✓ |
| **G87** | **Analitik raporlar — KAPANDI 2026-09-22** (rapor 87; `f1bc09eb`/`e1c59d0e` (A) · `435b9ad4`/`22ac9e99` (B) · `d99dbb05`/`6647ea4e` (C) · `249bcd6c`/`13dad265` (D) · `64a1f94e`/`b4ba13ca` (D-1)) | C4 + C10 export tavanı | 4 koşu ✓ |
| **G88** | **Orta kalemler — KAPANDI 2026-09-23** (rapor 88; `9b34d9db`/`e1c2d9eb` (A) · `0dcb27da`/`3258c237` (B) · `66605339`/`892390a7` (C) · `e5dcd5c4`/`6bd35f2d` (D)) | C6 kalanı + C7 + C8 kalanı | 4 koşu ✓ |
| **G89** | **Aidat indirim/ek kalem + sunucu PDF + makbuz — KAPANDI 2026-09-23** (rapor 89; `f1748b4c`/`953b9faf` (A) · `f6eae037`/`1880c761` (B, B-1 dahil) · `2bc0e37d`/`75f6fb9c` (C) · `5d8f76f4`/`1b2ea17d` (D)) | C9 | 4 dalga + B-1 ✓ |
| **G90** | **C3 QR kiosk İPTAL 2026-09-23** (kullanıcı kararı, brainstorming'de; `e1952ad4`) **+ öğretmen portalı "Giriş Kontrol (QR)" Yakında sekmesi KALDIRILDI — KAPANDI 2026-09-23** (rapor 90; `wf_46fe9409` tur 0; `0d729e9c` + docs) — **C paketinin kod kalemleri TAMAMEN kapalı** | C3 | 1 koşu ✓ |
| — | C1-E2 · C11-C14 | 🔒 / karar / müşteri tetikli | — |

**Sıra gerekçesi:** P1 kanıt tabanını tazeler (her paket kapanışında tekrar). P2 sıfır riskli ve bekçileri
sıkılaştırır. P3 sonraki paketlerin doğrulama kapısını (e2e kirli DB, deploy jetonu) onarır. P4 görünür ürün
davranışına dokunur, kararlı kapı ister. P5 şema/güvenlik yüzeyi — en sona. P6/P7 🔒 kapılara bağlı.

**Kapanış kapısı (her paket, Faz 9 aynen):** `tsc --noEmit` · `npm run lint` · `npm run test` · `npm run build` ·
`check:bundle` · ilgili pgTAP · `deno check` · anti-pattern grep'leri · rapor `docs/audit/NN` + §19 + hafıza ·
`dev`'e push paket kapanışında; `main` merge kullanıcı onayıyla.
