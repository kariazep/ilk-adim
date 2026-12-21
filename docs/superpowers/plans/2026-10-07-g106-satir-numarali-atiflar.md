# G106 — Satır numaralı `router.tsx` / `guards.tsx` atıfları (yorumlarda) — Uygulama Planı

> **Ajanlar için:** bu plan `fable-opus-sonnet` dağıtım betiğiyle tek koşuda uygulanır (CLAUDE.md Orkestrasyon). Kabul ölçütleri görev başına ZORUNLU.

**Amaç:** `router.tsx` ve `guards.tsx`'e satır numarasıyla atıf yapan 21 yorum satırını (15 dosya) simge / çıpa adıyla yazmak; `tests/ui/sidebar.test.tsx:236`'daki G16'dan beri koşulsuz geçen testi anlamlı bir bekçiye dönüştürmek. Davranış değişmez (test tasarımı istisnası aşağıda).

**Mimari:** yorum metni değişiklikleri (yalnız yorum; transpile karşılaştırması HEAD ile aynı) + bir test gövdesi. Kaynak: rapor 105 §10 (Dalga 4 denetçisinin bulgusu), kullanıcı kararı "G106: satır numaralı atıflar" (2026-10-07).

**Onay (2026-10-07):** "Sırada ne olsun?" → **"G106: satır numaralı atıflar"** (seçeneğin açıklaması: `router.tsx` / `guards.tsx` satır numarasıyla verilen 21 atıf (15 dosya) simge / çıpa adıyla değiştirilir; `sidebar.test.tsx:236` test tasarımı gözden geçirilir; plan → onay → tek koşu; push yok). Plan onayı: aşağıdaki §0'a yazılır.

## 0. Onay kaydı

- **2026-10-07, plan onayı (birebir):** soru — "G106 planını onaylıyor musunuz? (21 atıf simge adıyla; sidebar.test.tsx:236 testi G16 bekçisine dönüşür)" — yanıt: **"Onayla, koşuyu başlat (Önerilen)"** (seçeneğin açıklaması: plan §0 onay kaydı + commit, tek koşu — Sonnet-A src 10 dosya, Sonnet-B tests/e2e 5 dosya + sidebar testi; yalnız yorum + bir test gövdesi; transpile / satır sonu / satır sayısı ölçütleri; push yok). Sidebar testi için seçilen tasarım: §3 önerisi (G16 bekçisine dönüştür).

## 1. Ölçümler (Fable, 2026-10-07, HEAD `ff72d350`)

- **Tarama (bağlayıcı):** `grep -rnE "(router|guards)\.tsx(:| satır )[0-9]+" apps/web/src apps/web/tests apps/web/e2e packages/shared --include=*.ts --include=*.tsx` → **21 satır / 15 dosya** (hepsi yorum). Her atfın bugün düştüğü satır (`atif-tara.js`, scratchpad) aşağıdaki tabloda. Çıpaların bugünkü yerleri: `guards.tsx` `RequireAuth` :56 · `RedirectIfAuth` :71 · `RequireOrg` :103 · `RequireStaff` :186 · `RequireNotAccounting` :199 · `RequireActiveSubscription` :267 · `RequirePlatformAdmin` :342; `router.tsx` `AdminShell` lazy :166 · `RequireStaff` altındaki `index` (DashboardPage) :474 · `path: '/reminders/manual'` :488 · `<RequireNotAccounting />` sarmalayıcısı :504 · `path: '/documents'` :549 · `path: '/admin'` :652 · "Aşama 13 Görev 4 — /admin ağacı" yorumu :630.
- **Diğer dosyalara satır numaralı atıflar (KAPSAM DIŞI, bilgi):** dizin önekli `dosya.ts(x):NN` biçiminde 138 yorum atfı daha var (121'i çözümlenemedi / ölçülemedi, 1'i kesin bayat — `gunun-akisi.tsx:8` "routes/dogrula.tsx:24-35", dosya 25 satır —, 16'sı tarama dizinleri dışındaki Edge Function / tip dosyalarına). Bu sınıf ayrı iştir; G106 yalnız `router.tsx` / `guards.tsx` atıflarını kapsar.
- **`sidebar.test.tsx:236`:** `it('Hesaplar & Davetler öğesi member.invite izni olmayan role (teacher/parent) GÖRÜNMEZ')` — G16'dan beri ayar öğeleri tek "Ayarlar" öğesinde toplandı (`nav-items.ts:189` yorumu); "Hesaplar & Davetler" hiçbir rolde render edilmez, bu yüzden `queryByText(...).not.toBeInTheDocument()` iddiası koşulsuz geçer; ikinci iddia (`Personel` görünür) anlamlı. Dosya CRLF, 496 satır.
- **Satır sonları / satır sayıları (15 dosya):** `admin-shell.tsx` crlf 402 · `features/dashboard/messages.ts` crlf 311 · `parent-portal/api.ts` crlf 1816 · `platform-admin/api.ts` lf 58 · `okul-detay-eylemler.tsx` lf 498 · `hukuki-metin-duzenleyici.tsx` crlf 140 · `use-platform-admin-self.ts` lf 39 · `routes/dashboard.tsx` crlf 655 · `routes/guards.tsx` crlf 397 · `routes/mfa-gate.tsx` crlf 83 · `tests/features/dikkat-href-senkron.test.tsx` crlf 161 · `tests/routes/dashboard.test.tsx` crlf 1556 · `tests/routes/guards.test.tsx` crlf 956 · `tests/routes/lottery-application-sihirbaz.test.tsx` lf 2104 · `e2e/muhasebe.spec.ts` crlf 175; `tests/ui/sidebar.test.tsx` crlf 496. `guards.tsx` belgelerde satır numarasıyla anılır (teknik-mimari, rapor 105) — 397 sabit.

## 2. Atıf tablosu (bugünkü hedef satır → kastedilen çıpa; Sonnet bağlamı okuyup doğrular)

| # | Dosya:satır | Atıf | Bugün o satırda | Kastedilen (yorumun kendi sözleriyle) → yeni biçim |
|---|---|---|---|---|
| 1 | `src/components/layout/admin-shell.tsx:20` | `router.tsx:147` | `LotteryPreregPage` lazy | "AdminShell LAZY" → "router.tsx `AdminShell` lazy tanımı" |
| 2 | `src/features/dashboard/messages.ts:296` | `guards.tsx:73` | `RedirectIfAuth` gövdesi | "RequireStaff … yönlendirir" → "guards.tsx `RequireStaff`" |
| 3 | `src/features/parent-portal/api.ts:17` | `routes/router.tsx:93` | G55 yorumu | "`React.lazy` ile … lazy" kalıbı → "router.tsx `lazy(() => import(…))` kalıbı" |
| 4 | `src/features/platform-admin/api.ts:15` | `router.tsx:147` | `LotteryPreregPage` lazy | "/admin ağacı … AdminShell dahil" → "router.tsx `/admin` ağacı (`AdminShell` lazy)" |
| 5 | `src/features/platform-admin/components/okul-detay-eylemler.tsx:125` | `router.tsx:537` | G96 yorumu | bağlama göre (hangi rota / hook — Sonnet okur) → simge adı |
| 6 | `src/features/privacy/components/hukuki-metin-duzenleyici.tsx:16` | `router.tsx:82,93` | eski yorumlar | "lazy import … kalıbı AYNEN" → "router.tsx lazy import kalıbı" |
| 7 | `src/hooks/use-platform-admin-self.ts:5` | `routes/guards.tsx:184-194` | `RequireStaff` civarı | "fetchIsPlatformAdmin buraya TAŞINDI (kaynak: …)" — **tarihçe**: "(kaynak: o tarihte guards.tsx:184-194, bugün bu dosya)" |
| 8 | `src/hooks/use-platform-admin-self.ts:13` | `guards.tsx:177-183` | eski yorumlar | bağlama göre (hangi desen) → simge adı |
| 9 | `src/routes/dashboard.tsx:342` | `guards.tsx:73` | `RedirectIfAuth` gövdesi | "RequireStaff (…)" → "RequireStaff (guards.tsx)" |
| 10 | `src/routes/dashboard.tsx:343` | `router.tsx:295-297` | lazy tanımları | "`/` RequireStaff …" → "router.tsx `RequireStaff` altındaki `index` rotası" |
| 11 | `src/routes/guards.tsx:312` | `router.tsx:337-342/547` | `children: [` civarı | "sarmalar — …" → bağlama göre simge (sarmalayıcı guard / `/admin` ağacı) |
| 12 | `src/routes/mfa-gate.tsx:27` | `guards.tsx:127-143` | eski yorumlar | "(`RequireActiveSubscription` — useQuery/…)" → "guards.tsx `RequireActiveSubscription`" |
| 13 | `tests/features/dikkat-href-senkron.test.tsx:101` | `routes/router.tsx:487` | yorum | "GERÇEK path" → "router.tsx'teki gerçek `path: '/documents'`" |
| 14 | `tests/routes/dashboard.test.tsx:514` | `guards.tsx:73` | `RedirectIfAuth` gövdesi | → "RequireStaff (guards.tsx)" |
| 15 | `tests/routes/dashboard.test.tsx:515` | `router.tsx:295-297` | lazy tanımları | → "router.tsx `RequireStaff` altındaki `index` rotası" |
| 16 | `tests/routes/guards.test.tsx:510` | `router.tsx:295-297` | lazy tanımları | → aynı |
| 17 | `tests/routes/lottery-application-sihirbaz.test.tsx:1904` | `guards.tsx:58` | `RequireAuth` gövdesi | → "guards.tsx `RequireAuth`" |
| 18 | `e2e/muhasebe.spec.ts:136` | `guards.tsx:199-204` | `RequireNotAccounting` (DOĞRU) | → "guards.tsx `RequireNotAccounting`" (numara düşer; tutarlılık) |
| 19 | `e2e/muhasebe.spec.ts:137` | `router.tsx:465` | `/help` rotası | "merkezi rota guard'ı …" → "router.tsx `<RequireNotAccounting />` sarmalayıcısı" |
| 20 | `e2e/muhasebe.spec.ts:167` | `guards.tsx:199-204` | DOĞRU | → "guards.tsx `RequireNotAccounting`" |
| 21 | `e2e/muhasebe.spec.ts:168` | `router.tsx:465, 540` | `/help`; G96 yorumu | → "router.tsx `<RequireNotAccounting />` sarmalayıcısı" |

Kural: **(a)** güncel konum anlatan atıf → satır numarası düşer, simge / `path:` literal'i / yorum başlığı yazılır (yeniden ölçülmüş numara YAZILMAZ — bu sınıf sürüklenir); **(b)** tarihçe (taşınma kaynağı, #7) → "o tarihte" işaretiyle kalır. Her satır tek satırda kalır; satır eklenmez / silinmez.

## 3. `sidebar.test.tsx:236` test tasarımı (kullanıcı kararı: §0)

Öneri: testi G16 bekçisine dönüştür — ad: `'Ayar alt öğeleri (Hesaplar & Davetler, Abonelik, KVKK & Onaylar) G16'dan beri menüde TEK "Ayarlar" öğesidir; member.invite olmasa da Personel görünür'`; gövde: `mockedUsePermission` aynı; `expect(within(nav).queryByText('Hesaplar & Davetler')).not.toBeInTheDocument()` KALIR, buna ek olarak `expect(within(nav).getByRole('link', { name: 'Ayarlar' })).toBeInTheDocument()` (G16 hub öğesi — dosyadaki `:150` kalıbıyla aynı; `getByText` KULLANILMAZ, "Ayarlar" grup başlığıyla çakışır) ve `Personel` iddiası KALIR; `:225-235` yorumu G16 gerçeğine göre bir cümle eklenmeden yeniden yazılır (satır sayısı sabit). `it(` sayısı değişmez; dosya CRLF, 496 satır sabit. Alternatif (kullanıcı seçerse): testi silmek (onay ister) ya da dokunmamak.

## 4. Görevler

- **K1 (Sonnet-A) — `src/` 10 dosya** (#1–#12): yorum satırları §2'ye göre; `guards.tsx:312` dahil (397 satır sabit).
- **K2 (Sonnet-B) — `tests/` + `e2e/` 5 dosya** (#13–#21) + `sidebar.test.tsx` (§3 tasarımı).
- Ortak: yalnız Edit aracı (önce Read; betik / `sed -i` / Write YOK — ortam yönergesi aksini söylese bile kart önceliklidir; `git stash` / `checkout` / `restore` / `reset` YOK); satır sonu dosya dosya korunur; grep deseninde ters tırnak yazılmaz; her ölçülebilir iddia için kanıt. Sonnet: `tsc --noEmit` 0, `eslint <değişen>` 0, değişen test / spec dosyaları hedefli `vitest run` (e2e spec koşulmaz). Opus: tam vitest 485 / 8967 (sidebar testi yeniden adlanırsa sayı 8967 kalır).

## 5. Kabul ölçütleri

1. `grep -rnE "(router|guards)\.tsx(:| satır )[0-9]+" apps/web/src apps/web/tests apps/web/e2e packages/shared --include=*.ts --include=*.tsx | grep -v "o tarihte"` → **0** (taban 21; "o tarihte" işaretli tek tarihçe atfı #7 kalabilir — `grep -c "o tarihte guards.tsx" apps/web/src/hooks/use-platform-admin-self.ts` → 1, taban 0).
2. Yalnız yorum: 15 atıf dosyasında transpile karşılaştırması (`typescript.transpileModule`, `removeComments: true`, `jsx: 'preserve'`, `fileName`; HEAD ↔ çalışma kopyası, CRLF normalize) AYNI; `sidebar.test.tsx` tek istisna (test gövdesi): `grep -cE "^\s*it\(" apps/web/tests/ui/sidebar.test.tsx` → 26 (taban 26), `grep -c "Hesaplar & Davetler" apps/web/tests/ui/sidebar.test.tsx` ≥ 2 (taban 5 — yorum + test adı + iddia; en az test adı ve iddia kalır), `grep -c "name: 'Ayarlar'" apps/web/tests/ui/sidebar.test.tsx` → 3 (taban 2 — `:150`, `:152`; yeni iddia `getByRole('link', { name: 'Ayarlar' })`), `grep -c "G16" apps/web/tests/ui/sidebar.test.tsx` ≥ 2 (taban 1; yeni test adı ya da yorumu G16'yı anar).
3. Satır sonu ve satır sayısı dosya dosya korunur (§1 listesi; `guards.tsx` 397); `git diff --check` temiz; `git status --porcelain` yalnız 16 dosya (alt küme).
4. `cd apps/web && npx tsc --noEmit` 0; `npx eslint <değişen>` 0; hedefli vitest: `tests/ui/sidebar.test.tsx tests/features/dikkat-href-senkron.test.tsx tests/routes/dashboard.test.tsx tests/routes/guards.test.tsx tests/routes/lottery-application-sihirbaz.test.tsx tests/features/ayar-rotalari-bekci.test.ts tests/appshell-lazy-guard.test.ts tests/routes/router-admin-login-guard.test.ts` yeşil; Opus: tam `npx vitest run` yeşil (485 / 8967); e2e / db / build koşulmaz (Fable kapısı build + lint koşar).
5. Rapor: 21 atfın eski / yeni metni ve dayandığı simge (koda karşı doğrulanmış); sidebar testinin eski / yeni adı ve iddiaları.

## 6. Kapsam / yasaklar

- Kapsam: §1'deki 15 dosya + `apps/web/tests/ui/sidebar.test.tsx`. Yasak: yorum dışı satır (sidebar testinin `it` bloğu hariç); satır ekleme / silme; satır sonu biçimi; `router.tsx` (atıf HEDEFİ — değişmez); yeniden ölçülmüş satır numarası yazmak; diğer dosyalara satır numaralı atıflar (ayrı iş); e2e / db / docker / build / tam vitest Sonnet tarafından; commit; push.

## 8. Koşu G106-1 — denetçinin bulduğu 4 atıf (3 dosya, 5 yorum satırı)

**Onay (2026-10-07, birebir):** soru — "G106 denetçisi aynı sınıftan 4 atıf daha buldu (taramamın kaçırdığı biçimler: çıplak "(:295-297)", satır sonunda bölünmüş "router.tsx:" ⏎ "337-342", "(satır 322-330)", "satır 218"). 3 dosya, 5 yorum satırı. Ne yapalım?" — yanıt: **"Evet, G106-1 mini koşu (Önerilen)"** (tek koşu, tek Sonnet; aynı kurallar; ardından rapor 106 kapanışı; push yok). G106 kodu `41fc957a`.

### 8.1 Ölçümler (Fable, 2026-10-07, HEAD `41fc957a`)

- Planın bağlayıcı deseni (`(router|guards)\.tsx(:| satır )[0-9]+`) dört biçimi kaçırdı: çıplak `(:NNN)` (dosya adı önceki cümlede), satır sonunda bölünmüş `router.tsx:` ⏎ `NNN`, `(satır NNN)` parantez içinde dosya adından uzakta, hedef dosyanın KENDİ içinde `satır NNN`. Genişletilmiş tarama: `grep -rnE "(router|guards)\.tsx:\s*$|(router|guards)\.tsx.*(\(:[0-9]|satır [0-9])" <dizinler> | grep -v "o tarihte"` → **3** satır (`guards.test.tsx:542`, `:880`, `muhasebe.spec.ts:32`; betiğin ilk ölçümü cmd.exe tırnaklaması yüzünden 0 demişti — Git Bash'te yeniden ölçüldü); `grep -nE "(^|[^a-z])satır [0-9]+" guards.tsx router.tsx` → **1** (`guards.tsx:102`).
- **(1)** `apps/web/tests/routes/guards.test.tsx:542` (CRLF, 956 satır): "// `/` (index) — router.tsx'te `/` RequireStaff'ın index çocuğu (:295-297)," → "(:295-297)" düşer; cümle "RequireStaff'ın index çocuğu," diye biter (G106'daki `:510` ifadesiyle tutarlı). Taban `grep -c "(:295-297)"` → 1.
- **(2)** `guards.test.tsx:880-881`: ":880 … (MfaChallengeGate ebeveyn olarak önce yakalar, router.tsx:" ⏎ ":881 // 337-342/547 yorumu) — burada YALNIZ guard'ın …" → iki satırda kalacak biçimde ":880 … önce yakalar, router.tsx" ⏎ ":881 // `<MfaChallengeGate />` ve `<RequirePlatformAdmin />` elemanları) — burada YALNIZ guard'ın …" (G106'da `guards.tsx:312`'ye yazılan ifadeyle aynı; çıpalar `router.tsx:409` ve `:647`). Taban `grep -cE "router\.tsx:\s*$"` → 1.
- **(3)** `apps/web/e2e/muhasebe.spec.ts:32` (CRLF, 175 satır): "DEV`de router.tsx'e eklenir (satır 322-330);" → "DEV`de router.tsx'e eklenir (`/dev/showcase` rotası, ağacın dışında top-level blok);" — bugün `router.tsx:726-735` (`// /dev/showcase YALNIZ geliştirmede, ağacın DIŞINDA top-level`). Taban `grep -c "satır 322-330"` → 1.
- **(4)** `apps/web/src/routes/guards.tsx:102` (CRLF, 397 satır): "// fail-closed duruşu — satır 218)." → "// fail-closed duruşu — `RequirePlatformAdmin`'in `isError` dalındaki `<Navigate to="/" />`)." — bugün `guards.tsx:357` `if (!userId || isError || isPlatformAdmin !== true) return <Navigate to="/" replace />;`. Taban `grep -c "satır 218"` → 1. 397 satır sabit (belgeler anar).
- Üç dosya CRLF; satır eklenmez / silinmez; yalnız `//` yorum satırları; transpile karşılaştırması AYNI.

### 8.2 Kabul ölçütleri

1. Genişletilmiş tarama (8.1'deki komut) → **0** (taban 3); `grep -nE "(^|[^a-z])satır [0-9]+" apps/web/src/routes/guards.tsx apps/web/src/routes/router.tsx | wc -l` → 0 (taban 1); G106 bağlayıcı taraması (`(router|guards)\.tsx(:| satır )[0-9]+`, "o tarihte" hariç) 0 kalır; `grep -c "(:295-297)" apps/web/tests/routes/guards.test.tsx` → 0 (taban 1); `grep -cE "router\.tsx:\s*$" …guards.test.tsx` → 0 (taban 1); `grep -c "satır 322-330" apps/web/e2e/muhasebe.spec.ts` → 0 (taban 1) ve `grep -c "/dev/showcase" …muhasebe.spec.ts` ≥ 2 (taban: Opus ölçer — satırda zaten bir anma var); `grep -c "satır 218" apps/web/src/routes/guards.tsx` → 0 (taban 1) ve `grep -c "isError" apps/web/src/routes/guards.tsx` tabandan 1 fazla (Opus ölçer).
2. Yalnız yorum: üç dosyada transpile karşılaştırması AYNI; `git diff --check` temiz; `git status --porcelain` yalnız üç dosya; hunk'lar yalnız 542, 880-881, 32, 102; satır sayıları ve CRLF sabit (`tr -cd '\r'` = `wc -l`); `router.tsx` değişmedi.
3. `cd apps/web && npx tsc --noEmit` 0; `npx eslint` üç dosyada 0; `npx vitest run tests/routes/guards.test.tsx tests/features/ayar-rotalari-bekci.test.ts tests/appshell-lazy-guard.test.ts tests/routes/router-admin-login-guard.test.ts` yeşil; Opus: tam `npx vitest run` yeşil (485 / 8967); e2e / db / build koşulmaz.
4. Rapor: 5 satırın eski / yeni metni; her çıpa `grep -n` kanıtıyla.

### 8.3 Kapsam / yasaklar

- Kapsam: `apps/web/tests/routes/guards.test.tsx` (:542, :880-881), `apps/web/e2e/muhasebe.spec.ts` (:32), `apps/web/src/routes/guards.tsx` (:102). Yasak: başka satır / dosya; yorum dışı satır; satır ekleme / silme; satır sonu; yeniden ölçülmüş satır numarası yazmak; `router.tsx`; e2e / db / docker / build / tam vitest Sonnet tarafından; commit; push.

## 7. Sonuç kaydı (2026-10-07)

- Koşu `wf_622ed3ff-e20` (dosya yoluyla): **kabul, tur 0**; devir 0; ≈ 0,85 M token, ≈ 44 dk. Kod `41fc957a`; rapor `docs/audit/106-satir-numarali-atiflar.md`. Fable bulguları (düşük): planın önerdiği test adı tek tırnaklı dizge içinde kesme işareti taşıyordu (Sonnet-B uyarladı); bağlayıcı tarama deseni dört biçimi kaçırdı → G106-1.
- Koşu G106-1 `wf_d2dcc33d-0d8` (§8; denetçinin bulduğu 4 atıf, 3 dosya / 5 satır): **kabul, tur 0**; ≈ 0,47 M token, ≈ 27 dk. Kod `8675f357`. Fable bulguları (düşük): plan çıpası `guards.tsx:357` yanlıştı (doğrusu `:386`; yoruma numara yazılmadığı için etkisiz); `guards.tsx:102` alıntısı `<Navigate to="/" />` koddaki `replace` ekini taşımıyor (yorum doğruluğu, küçük); `guards.tsx:98` "use-organization.tsx:132" başka sınıftan bayat atıf (kapsam dışı); kartlarda "CLAUDE.md'den" denen "yalnız Edit aracı" kuralı plan kuralıdır (CLAUDE.md'de yok) — kart metni kaynağı doğru anmalı.
- Fable kapısı: `tsc` 0, `lint` 0, `build` 0 (245,66 KB / 260 KB), vitest 485 / 8967; tarama 21 → 0 ("o tarihte" hariç), transpile 15 dosyada AYNI.
