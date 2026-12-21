# 77 — G77 Test / CI / İş Akışı Sağlamlığı (Envanter Rev. 2 P3) — Kapanış Raporu

**Tarih:** 2026-09-21 · **Yazan:** Fable 5.1 (şef) · **Plan:** `docs/superpowers/plans/2026-09-21-g77-test-ci-sagliligi.md` (`50278e5d`, D-1 eki `5044f061`) ·
**Üst belge:** `docs/superpowers/plans/2026-09-21-kalan-isler-envanteri-rev2.md` §B4, §B2.8, §D P3 · **Dal:** `dev`, yerel commit'ler (push YOK — toplu
push politikası) · **Yöntem:** Dalga F Fable (betik) + kuru koşu; `fable-opus-sonnet` × 2 koşu (A: Sonnet-A ‖ Sonnet-B; D-1: tek parça) — ikisi de **kabul tur 0**.

## §1 Özet

Envanter Rev. 2'nin test/CI kalemleri kapandı: (1) e2e `globalTeardown`'ın kaçırdığı fikstürler — `temel-akis`'in `E2E Duman Anaokulu …` okulu ile
`e2e-veli+`/`e2e-ogretmen+`/`e2e-komut-ogretmen+` hesapları — artık tek desen modülünden (`e2e/helpers/fikstur-deseni.ts`) silinir; yeni bekçi testi spec
kaynaklarındaki üretim noktalarını tarar (desen dışı fikstür → kırmızı). Gerçek kanıt: `[e2e teardown] 2 okul, 3 hesap silindi`, psql sayımı 0/0 (eski desen 1 okul
silerdi; pgTAP 93 #14-#16'nın "kirli DB" kırılganlığının kaynağı bu birikimdi). (2) `saas-deploy.yml`'de `supabase link` build'den ÖNCE ayrı adım —
ölü/scoped jeton ≈ 5 dk'lık build'i beklemeden düşer (2026-09-21 sürümünde iki deneme geç kaybedilmişti). (3) `/admin/system` e2e'si "bekleyen" sayısını mutlak
`0` yerine kartla aynı RPC'den okur. (4) İş akışı betiğine dört dergi dersi işlendi (genel bulgu tek sahibe, kanıt kapsamı, grep/yorum kuralı, bekçi sahipliği +
etkilenen test taraması + sayım) ve kuru koşuyla doğrulandı. Keşifte iki envanter kalemi **bayat** çıktı (e2e metin kaynağı G68 F1'de, documents 20 s tavanı zaten var).

## §2 Karar / keşif tablosu (plan §0 + koşu bulguları)

| # | Kalem | Sonuç |
|---|---|---|
| K1 | B4.2 e2e metin kaynağı (zod) | **BAYAT** — G68 F1 bekçisi `tests/e2e-import-zinciri-bekcisi.test.ts`; spec'ler `../src/**/messages` ithal ediyor |
| K2 | B4.3 documents "daha göster" 10 s | **BAYAT** — `{ timeout: 20_000 }` yerel pay + 2 belgelik fikstür |
| K3 | B4.1 teardown boşlukları | Desen modülü + teardown + bekçi (Dalga A). Opus keşfi: `komut-kutusu.spec.ts:184` `e2e-komut-ogretmen+` iki segmentli → desen `(-[a-z]+)*` (plan `?` kaçırırdı) |
| K4 | B4.5 deploy jeton ön kontrolü | `link` ayrı adım, `setup-node` → link → `npm ci`; `projects list` yetersiz (scoped jeton onu geçip `link`te düşüyordu) |
| K5 | B2.8 e2e "bekleyen 0" | Token `localStorage` `sb-*-auth-token`'dan, `page.request.post` → `admin_trial_notification_summary`; Gönder `bekleyen === 0 ? disabled : enabled` |
| K6 | B4.4 `isolate` · B4.6 `setup-deno` · B4.7 `V2_TRANSPARENT_TOKENS` | **KAPSAM DIŞI** — ölçüm işi / yeni bağımlılık kararı / bilinçli; envanterde kalır |
| K7 | B4.8 betik dersleri | Dalga F (Fable): `bulguSahibi` (genel bulgu tek sahibe) · Sonnet kuralları (kanıt kapsamı, grep yorum dışı, literal bölme yasak, "yalnız yorum" diff komutu) · bölme istemi (BEKÇİ SAHİPLİĞİ listesi, render koşulu → senkron assert taraması, sayım) · denetim 5b; kuru koşu `kabul` |
| K8 | YAML doğrulama | `npx -y js-yaml` (tek seferlik araç, bağımlılık değil) |
| K9 | Bekçi kalıbı (Opus A keşfi) | Depoda `@types/node` yok; plandaki `fs.readdirSync` tsc'yi kırardı → `import.meta.glob(…, { query: '?raw', eager: true })` (kardeş bekçilerle aynı) |
| K10 | Bekçi totolojisi (Opus A orta) | Okul taraması `E2E `-anchored regex ile yakalayıp `startsWith('E2E ')` ölçüyordu → D-1: üretim noktası atamaları (`okulAdi|organizationName = \`…\``) taranır; mutasyon (a) `Ornek Anaokulu` → KIRMIZI |
| K11 | Yorumdan gelen sayaç (Opus A düşük) | 12 e-postanın 2'si yorumda → D-1: `^\s*//` satırları ayıklanır, eşik ölçülen kod sayısı 10; mutasyon (b) yorumdaki desen dışı adres → YEŞİL kalır, (c) kod satırı → KIRMIZI |

## §3 Commit tablosu

| Commit | Tip | İçerik |
|---|---|---|
| `50278e5d` | docs | Plan (§0 K1-K8, Dalga F/A, Opus kapısı) |
| `9c86a38d` | chore | Dalga F — betik: `bulguSahibi`, Sonnet kuralları +2, bölme istemi +3, denetim 5b, sürüm notu |
| `54cb6b2e` | test | Dalga A Sonnet-A — `fikstur-deseni.ts` + `global-teardown.ts` + `e2e-fikstur-deseni.test.ts` |
| `93e42a37` | chore | Dalga A Sonnet-B — `saas-deploy.yml` link adımı öne + `platform-sistem-egilim.spec.ts` göreli sayı |
| `5044f061` | docs | Plan — Dalga A notu + D-1 kartı |
| `87e97b93` | test | D-1 — bekçi: yorum süzgeci, üretim noktası taraması |
| (bu belge) | docs | Rapor 77 · teknik-mimari §12.2 / §12.2a / §19 · envanter Rev. 2 · plan D-1 notu · CLAUDE.md orkestrasyon eki · hafıza |

## §4 Koşu maliyeti

| Koşu | Ajan | Token | Süre | Tur | Not |
|---|---|---|---|---|---|
| `wf_be10b1a7` (F kuru koşu) | 4 | ≈ 0,30 M | ≈ 4,3 dk | 0 | Betik değişikliği sonrası uçtan uca akış; alt ajan doğurma reddi kanıtlandı |
| `wf_7ed7fd1a` (A) | 4 | ≈ 0,48 M | ≈ 17 dk | 0 | Opus: desen `(-[a-z]+)*`, `import.meta.glob`, 12/2 ölçüm, gerçek e2e + psql; 1 orta + 1 düşük → D-1 |
| `wf_46c494c1` (D-1) | 3 | ≈ 0,24 M | ≈ 7,5 dk | 0 | Tek parça; Opus mutasyon a/b/c; düşük: satır sonu/blok yorumları süzgeç dışı (fail-closed) |
| **Toplam** | 11 | **≈ 1,02 M** | ≈ 29 dk | — | + Fable Dalga F, kapılar, docs |

## §5 Kapanış kapısı (Fable, 2026-09-21)

| Kapı | Sonuç |
|---|---|
| `npm run build` | ✓ 862 ms |
| `npm run lint` | ✓ 0 |
| `check:bundle` | ✓ 241,85 / 260 KB (ürün kodu değişmedi — G76 ile aynı) |
| TAM `vitest run` | ✓ 384 dosya / **6886** test (G76: 383 / 6883; +1 dosya, +3 test), 91,6 s |
| `npx -y js-yaml saas-deploy.yml` | ✓ exit 0 |
| Deploy adım sırası | `grep -nv '^\s*#'` → link (name :33 / run :34) → `npm ci` (:41) → … → `db push` (:64); `link` tek geçiş; CLI pini üç workflow'da `supabase@2.116.0` |
| e2e (yerel yığın) | `platform-sistem-egilim` 4,4 s + `temel-akis` 3,8 s yeşil; `[e2e teardown] 2 okul, 3 hesap silindi`; psql `organizations like 'E2E %'` 0, `auth.users like 'e2e%@ornek.test'` 0 |
| Bekçi | `e2e-fikstur-deseni` 3/3 + `e2e-import-zinciri-bekcisi` 24/24; grep: `e2eEmailRegex` 0, `'E2E Anaokulu %'` (kod) 0, `fikstur-deseni.ts` import 0, `toHaveText('0')` 0 |
| Opus mutasyonları | A: eski desen → test 2+3 KIRMIZI; D-1: (a) okulAdi `Ornek Anaokulu` → KIRMIZI, (b) yorum adresi → YEŞİL, (c) kod adresi → KIRMIZI; hepsi sha256 ile geri alındı |
| Sahiplik | A: 5 dosya (3 + 2, ortak yok) · D-1: 1 dosya; ürün kodu (`src`, `shared`, `supabase/`) değişmedi |
| Kuru koşu | `git status --porcelain` boş; iki Sonnet raporunda baslangic / alt ajan denemesi (araç yok) / bitis kanıtları |

## §6 Kapsam dışı / devirler

- **B4.4 / B4.6 / B4.7** (G77 K6): `isolate: true` bağımlılığı (ölçüm işi), `denoland/setup-deno` (yeni bağımlılık — kullanıcı kararı, kota sıkışırsa),
  `V2_TRANSPARENT_TOKENS` (bilinçli). Envanterde kalır.
- **Bekçi yorum süzgeci** yalnız tam satır `//` yorumlarını ayıklar; satır sonu (`… // …`) ve blok (`/* */`) yorumlarındaki desen dışı adres/okul adı
  testi KIRMIZI yapar — fail-closed, koruma kaybı yok; ihtiyaç doğarsa süzgeç genişletilir (Opus D-1 düşük).
- **Gerçek deploy doğrulaması** (`link` adımının build'den önce düşmesi) bir sonraki `main` merge'ünde ölçülür — 🔒 push/merge kararı. Beklenen kanıt:
  Actions job adımları `Supabase link (jeton ön kontrolü)` → `npm ci` sırası; ölü jetonda ilk 1 dk içinde kırmızı.
- Teardown yalnız yerel/CI Supabase'de çalışır (yerel-URL kilidi aynen); canlıda hiçbir şey silmez.
- G43 hafıza devirlerinden test/CI'ya dokunan kalanlar (`errorUpdatedAt` testi, sessions OR ikinci operand testi, pgTAP 100 assert 10) B2.14 keşif
  dalgasında (P4).

## §7 Dersler

1. **Plan regex'i kanıtsızsa Opus keşfi değer üretir:** plandaki `(-[a-z]+)?` deseni `e2e-komut-ogretmen+`'i kaçırıyordu; Opus ölçüp `*`'a çekti. Plan yazarken
   desen iddiası `grep -o` ile depoya karşı ölçülmeli (kabul ölçütü olarak sayı, tahmin değil).
2. **`@types/node` yok:** vitest/e2e yardımcı testlerinde `fs.readdirSync`/`path.join` tsc'yi kırar; kalıp `import.meta.glob ?raw` (kardeş bekçilerle aynı).
   Plan yazarken `tsconfig` `types` alanı kontrol edilir.
3. **Bekçi totolojisi kalıbı:** "regex ile X'e uyanları yakala → X'e uyuyor mu ölç" her zaman yeşildir. Bekçi, üretim noktasını (atama/çağrı) taramalı,
   deseni sonradan ölçmeli. Opus kapısına "desen dışı mutasyon kırmızı üretir mi" sorusu bu sınıf hatayı yakaladı.
4. **Bash heredoc `\\` tekilleşmesi (bu ortam):** tırnaklı heredoc bile çift ters eğik çizgiyi tekilleştiriyor — ters eğik çizgili metin düzenlemeleri Write ile
   dosyaya yazılmış Python betiğiyle yapılır (Fable aracı; hafızada).
5. **Kuru koşu ucuz ve yeterli:** betik değişikliğini ≈ 0,30 M / 4 dk ile uçtan uca doğruladı; şema/istem hatası olsaydı gerçek koşu öncesi yakalanırdı.
6. **Sayaç eşiği yorumdan beslenmesin:** "sayısal grep ölçütü yorum dışı" dersi bekçi testlerinin kendi taramasına da uygulanır (D-1).
