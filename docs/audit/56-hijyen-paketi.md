# 56 · Hijyen ve Borç Temizliği — Kapanış Raporu (G56)

**Tarih:** 2026-09-09 · **Dal:** `dev` (yerel, push YOK — toplu-push politikası) ·
**Plan:** `docs/superpowers/plans/2026-09-09-g56-hijyen-paketi.md` ·
**Üst belge:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 1 ·
**Yöntem:** `fable-opus-sonnet` × 4 dalga (D1, D1b, D2, D3); her dalga Opus denetiminden
kanıt yeniden üretimiyle geçti (D2'de 1 düzeltme turu, diğerleri tur 0).

## §1 Kapsam ve kararlar

Yol haritası Faz 1'in kanıtlı, şema değiştirmeyen, birbirinden bağımsız 9 borcu. Karar
kayıtları:

- **K-G56-1** E2E şifre bulucusu tek kaynak: `e2e/helpers/giris.ts` (`sifreAlani`, `uiGirisYap`).
  `Label required` erişilebilir adı "Şifre (zorunlu)" olduğundan `getByLabel('Şifre', exact)` kalıbı
  repodan kaldırıldı.
- **K-G56-2** Edge Function tip kapısı CI'da: `npx -y deno@2.9.6 check */index.ts` (pinli, tek
  çağrı; `_shared/` glob dışı). Yerelde Deno kurulumu gerekmez.
- **K-G56-3** `components/ui/messages.ts` (`UI_METIN`) yaprak katalog — ui kitaplığı `features/`
  ithal etmez; gömülü metin kuralı ui bileşenleri için de geçerli.
- **K-G56-4** design-guard'a ham `<button>`/`<input>` bekçisi: `components/ui/` serbest, diğer her
  dosya için gerekçeli istisna listesi (15 dosya) + bayat-liste testi. Yeni ham öğe eklenemez.
- **K-G56-5** İç içe `<form>` çözümü: `HealthCardForm` sarmalayıcısı `<div role="group">`; Kaydet
  `type="button"`; INPUT içinde Enter yalnız sağlık kaydını tetikler.
- **K-G56-6** `teknik-mimari.md` §7.2c audit kataloğu koda eşitlendi (79 → 112) ve
  `tests/shared/audit-katalog-dokuman-paritesi.test.ts` küme eşitliğini kilitler.
- **K-G56-7** Geçmiş migration dosyalarına yorum bile eklenmez (append-only); bayat
  `get_child_health_summary` tanımları için kanonik dosya notu `teknik-mimari.md`'ye yazıldı.

## §2 Teslim (commit'ler, `dev`)

| Commit | Dalga | İçerik |
|---|---|---|
| `dea3fbb4` | — | Yol haritası (depo geneli envanter, 9 faz) |
| `d839b40e`, `f6dc3f6b` | — | G56 uygulama planı |
| `a706dad7` | D1-A | e2e ortak giriş yardımcısı, `is_legal_representative` fixture'ı, 'Genel Durum’a git', muhasebe 7 link |
| `1040de68` | D1-B | `lottery-report` `SupabaseClient` tipi; CI deno check adımı |
| `2a42e66c` | D1b | 6 bayat e2e spec gerçek ürünle hizalandı (9/9 yeşil); CI tek çağrı |
| `f345a8d6` | D2-A | `UI_METIN`; prereg çip X + login rol kartı `Button`; ham buton bekçisi |
| `08cf26cf` | D2-B | Sağlık kartı iç içe form düzeltmesi + regresyon testi |
| `51120a0b` | D3-A | Destek mobil şerit, KVKK çıpa süzgeci, `defaultHidden` kaldırma, showcase 'Vazgeç', 'Tekrar dene' type, e2e sertleştirme, bayat yorumlar, pgTAP mesaj biçemi |
| `6581087f` | D3-B | §7.2c katalog paritesi + bekçi; `/on-kayit?kod=`; G29/G32 rapor bağları; topbar/lottery-verify yorumları |

Diffstat (plan sonrası): 36 dosya, +585 / −176.

## §3 Ölçümler

| Ölçüt | Önce | Sonra |
|---|---|---|
| Playwright e2e (yerel Supabase) | 3/9 geçer (6 bayat spec) | **9/9** (Opus bağımsız 9/9, 1.7 dk) |
| `deno check` Edge Function | 20/21 (lottery-report 2 hata) | **21/21**; CI adımı var |
| Ham `<button>`/`<input>` (components/ui dışı) | bekçi yok; 2 düzeltilebilir + 13 istisna | bekçi aktif; 15 gerekçeli istisna (kura.tsx dahil), yeni ekleme engellenir |
| Gömülü metin (`>Vazgeç<`, `>Yükleniyor<`, `(zorunlu)`, KVKK başlık) | 5 nokta | **0** (yalnız `lottery/messages.ts:81` tarihsel yorumda anılıyor) |
| İç içe `<form>` (`/children/new`, `/children/:id/edit`) | var (React uyarısı) | yok — test kilitli |
| §7.2c audit kataloğu ↔ `audit-actions.ts` | 79 / 112 | **112 / 112** + parite bekçisi |
| `configure({ defaultHidden: true })` | 2 test | 0 |
| Bundle (gzip ilk yükleme) | 243.96 KB | **243.97 / 260 KB** |
| Kök artık dizinleri (`--match/`, `80_g30/`) | 2 | 0 |

## §4 Doğrulama (Fable, bu oturumda)

- `npm run lint` (apps/web + packages/shared) ✓ · `npm run build` ✓ · `npm run check:bundle` ✓
- `npx tsc --noEmit` — her dalgada Sonnet + Opus ✓
- Playwright tam koşu 9/9 (D1b, Opus yeniden üretti); D3 sonrası 3 spec yeniden ✓
- pgTAP: ilk koşu 107 dosya / 5385 test, **1 kırmızı (`93_g43_liste_rpc.sql` #15)** — ortam
  kirliliği: e2e fixture'ları yerel DB'de 50 "E2E" okulu bırakmış, assert ≤50 org varsayıyor
  (`daha_var=false`). Kod regresyonu değil; CI her koşuda `db reset` yapar. `db reset` +
  yeniden koşu sonucu §4.1'de.
- `npm run test` tam süit sonucu §4.1'de.

### 4.1 Kapanış koşuları

| Kapı | Sonuç |
|---|---|
| `npm run test` (tam süit) | **288 dosya / 5511 test geçti**, 89 s |
| `npx -y supabase@2.116.0 db reset` + `test db` | reset ilk denemede geçici `LegacyDbSetupError` (konteyner), ikinci denemede tamam; **107 dosya / 5385 test PASS** |
| `npm run lint` · `build` · `check:bundle` | ✓ · ✓ · 243.97 / 260 KB |
| Playwright (D1b, Opus yeniden üretimi) | 9/9, 1.7 dk |

## §5 Kalıcı bekçiler (bu görevle eklenen)

1. `tests/design-guard.test.ts` — ham etkileşim öğesi bekçisi (3 test: button, input, bayat istisna).
2. `tests/shared/audit-katalog-dokuman-paritesi.test.ts` — §7.2c ↔ `AUDIT_ACTIONS` iki yönlü küme eşitliği.
3. `tests/features/child-form.test.tsx` — "ikinci `<form>` açmaz" + 'Tekrar dene' `type=button`.
4. `tests/routes/settings-privacy.test.tsx` — "Bu sayfada" tarihçe çıpası çocuk seçimine bağlı.
5. `.github/workflows/saas-ci.yml` — Edge Functions deno check (21 EF, tek çağrı).
6. `e2e/helpers/giris.ts` — giriş/şifre bulucusu tek kaynak (13 çağrı yeri).

## §6 Kapsam dışı bulgular (DÜZELTİLMEDİ — ayrı iş)

1. `routes/kura.tsx:669` ham `<button>` (sahne modu bağlantı-görünümlü düğme) — bekçi istisna
   listesinde; `Button`'a taşınması ayrı küçük iş.
2. `routes/settings/kayit/kvkk.tsx` "Bu sayfada" tarihçe çıpası `childId` doluyken listelenir,
   ama bölüm `!isPending && !isError` ile render edilir — rıza sorgusu sürerken/hata verirken
   kısa ömürlü ölü çapa (Opus D3 düşük). Süzgeç bölüm koşuluyla birebir yapılabilir.
3. `apps/web/eslint.config.js:75` `react-hooks/exhaustive-deps` hâlâ kapalı (30 uyarı, 22 dosya)
   — yol haritası Faz 7.
4. `features/prereg/components/sihirbaz-adimlari.tsx:150` çip X düğmesi `Button` tabanından
   `rounded-xl`/`font-semibold`/`gap-2` miras alıyor; ikon-only olduğundan görünmez, çip ~4px
   genişledi (Opus D2 düşük, kabul).
5. Yerel pgTAP `test db` koşusu, e2e sonrası kirli DB'de `93_g43_liste_rpc.sql` #15'i kırıyor
   (≤50 org varsayımı). Öneri: assert'i `G93 %` süzgeçli alt kümeye daraltmak ya da e2e
   `global-setup`'a fixture temizliği eklemek — Faz 7 adayı.
6. Yol haritası Faz 2 madde 2.10 ("`packages/shared` ESLint kapsamı dışında") **BAYAT** —
   `npm run lint` zaten `eslint ../../packages/shared` koşuyor; yol haritasından düşüldü.
7. CI'daki deno adımı `npx -y deno@2.9.6` ile her koşuda paket çözer (~10-20 sn); Actions
   dakika kotası sıkışırsa `denoland/setup-deno` action'ı (yeni bağımlılık, kullanıcı kararı).

## §7 Açık kalemler ve 🔒 kullanıcı adımları

- 🔒 **Push kararı:** 10 commit yerelde (`dev`). Toplu-push politikası gereği kullanıcı "şimdi push
  et" derse `dev`'e push; ilk CI koşusu yeni deno adımını canlı doğrular. `main` merge yalnız
  kullanıcı onayıyla.
- 🔒 Faz 0 listesi (yol haritası) aynen açık: hukukçu, saklama süreleri, Resend, Turnstile, parola
  politikası, PITR, uptime, Sentry, eski site kapatma, 2 karar, duman turları.
- Sıradaki iş: yol haritası **Faz 2 — G57 KVKK/güvenlik teknik borcu** (kullanıcı onayı gerekir;
  2.10 düşüldü).

## §8 Dersler

- **Sahte-yeşil e2e:** CI e2e yalnız `workflow_dispatch` ile koştuğundan 6 spec aylarca bayat
  kaldı; her ürün değişikliği (G30 veli menüleri, G34 yönlendirme, G55 H1) test beklentisini
  sessizce kırdı. Zamanlanmış/koşullu e2e koşusu Faz 7'de değerlendirilmeli.
- **Bekçi olmadan kural yaşamıyor:** "ham buton yasak" ve "gömülü metin yasak" kuralları
  design-guard'a girene kadar 15 dosyada ihlal birikmişti. Her CLAUDE.md kuralı için bir
  test kapısı hedeflenmeli.
- **Kanıt yeniden üretimi işe yarıyor:** D2'de Sonnet "görünüm korunur" beyanını aria-pressed
  testiyle "kanıtladı"; Opus tailwind-merge çıktısını hesaplayıp `font-semibold` mirasını
  yakaladı. Rapor okumakla yetinmeme kuralı (CLAUDE.md) bir gerileme önledi.
- **Ortam kirliliği ≠ regresyon:** pgTAP kırmızısı e2e artıklarından geldi; kök neden bulunmadan
  "kod hatası" denmemeli.
