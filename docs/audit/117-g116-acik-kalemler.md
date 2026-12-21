# 117 — G116 açık kalemleri (G117) — Kapanış raporu

> Tarih: 2026-10-29 → 2026-11-11 (Koşu 1 2026-10-29; Koşu 2 ön ölçümü 2026-10-30; kapanış K-YW-12 ile 2026-11-11) ·
> Yazan: Fable 5.1 · Durum: **KAPANDI** (yerel `dev`; Koşu 1 push 4 ile GitHub'da; bu rapor Y0 kapanış push'uyla gider).
> Tarihli belgedir (G107: satır numarası ölçülmez).

**Görev:** kullanıcı talebi 2026-10-29, birebir: "Açık kalemlerdeki vite.config.ts tsconfig kapsamı, giriş parçası
bölünmesi için advancedChunks ayarı, restore.md pinleri, §12.1 düzeltmesi, exceljs zinciri değerlendirmesi, soğuma
kuralıyla bekletilen paketlere dair işleri halledelim".
**Tasarım:** `docs/superpowers/specs/2026-10-29-g117-g116-acik-kalemler-design.md` · **Plan:**
`docs/superpowers/plans/2026-10-29-g117-acik-kalemler.md` · **Kaynak:** `docs/audit/116-bagimlilik-yukseltme.md` §10 (açık kalemler).
**Onay:** K-G117-1…8 kullanıcı 2026-10-29 birebir "Hepsi önerilen"; K-G117-9 2026-10-30; K-YW-12 2026-11-11 (Koşu 2'nin
yerel Windows geçişine eritilmesi — AskUserQuestion "Geçişin içinde eritilsin").

## 1. Özet

- Altı açık kalemin dördü Koşu 1'de kapandı (giriş yükü, `vite.config.ts` tip denetimi kapsamı, `restore.md` CLI pinleri,
  §12.1 düzeltmesi); ikisi kararla kapandı (exceljs KORUNUR, TypeScript 7 ERTELENİR).
- Koşu 2 (soğuma turu, 2026-11-05+) KOŞULMADI: 2026-11-08'de ürünün tek okulluk yerel Windows uygulamasına dönüştürülmesine
  karar verildi (K-YW-1…54; tasarım `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md`). K-YW-12 ile web
  bağımlılıkları geçiş boyunca donduruldu; bekleyen yükseltmeler Y7 sonundaki tek bağımlılık koşusuna devredildi (§6).
- Ölçülen kazanç (Koşu 1): DSN'li giriş yükü 281,81 → 272,52 KB (bütçe 296 KB kalır), modulepreload 50 → 19, tek
  `react-*.js` 96,96 KB; `@types/node` ana programa sızıntı 0 (`--listFilesOnly`).

## 2. Kararlar

| # | Karar | Sonuç |
|---|---|---|
| K-G117-1 | (a) Rolldown `build.rolldownOptions.output.codeSplitting` tek `react` grubu (react, react-dom, scheduler, react-router, @remix-run); bütçe 296 KB kalır | uygulandı (Görev 2, `f7e62f63`) |
| K-G117-2 | (a) `apps/web/tsconfig.node.json` (yalnız `vite.config.ts`) + devDependency `@types/node ^24.19.2` + `typecheck` betiğine ikinci `tsc` + kapsam bekçisi `tests/types-node-kapsam-bekcisi.test.ts` | uygulandı (Görev 3, `88f50afa`) |
| K-G117-3 | (a) `docs/runbooks/restore.md` 11 tarif `npx -y supabase@2.122.0 …` | uygulandı (Görev 1, `8cadafb8`) |
| K-G117-4 | (a) §12.1 `upload-artifact@v7` + push 3 toolcache notu | uygulandı (Görev 1) |
| K-G117-5 | exceljs KORUNUR (üst kaynak bakımsız; uyarılar yalnız kurulumda; altı kullanım yeri — beşi web, biri Edge Function `platform-admin/export-xlsx.ts`; değiştirme ayrı G) | karar; teknoloji tablosu notu `60d71399` |
| K-G117-6 | TypeScript 7 ERTELENİR (typescript-eslint peer `<6.1.0`, 7.0'da programatik API yok) | karar |
| K-G117-7 | soğuma turu tek koşu 2026-11-05+ (teyit 2026-10-30: netlify 27.16 → 11-05, lucide 1.65 → 11-06) | K-YW-12 ile geçişe eritildi — KOŞULMADI |
| K-G117-8 | her koşu kapanışında `dev`'e push | push 4 yapıldı 2026-10-29 |
| K-G117-9 | `apps/web/tests/https-guard.test.ts` bayat "Node tip paketi bu depoda YOK" yorumu Koşu 2 kartına | Y7 bağımlılık koşusuna devredildi |
| K-YW-12 | Koşu 2 ayrı koşulmaz; web bağımlılıkları geçiş boyunca DONDURULUR (yalnız güvenlik yaması ya da sökümün gerektirdiği değişiklik); masaüstü paketleri Y6'da, kalan web paketleri Y7 sonunda tek koşuda (`bagimlilikKosusu: true`); kapanış raporu Y0'da | bu rapor; kural CLAUDE.md "GEÇİŞ" bloğunda |

## 3. Koşu tablosu

| Koşu | İş akışı | Sonuç | Commit'ler |
|---|---|---|---|
| Koşu 1 (bayraklı tek kart, Sonnet-A; Görev 1–3) | `wf_7975843b-494` | kabul tur 0, devir 0, 7 düşük Fable bulgusu | `8cadafb8` · `f7e62f63` · `88f50afa`; belge: `60d71399` (§19 + plan kaydı), `95ce8335` (push 4 kaydı), `d6b4f2c3` (Koşu 2 ön ölçümü + K-G117-9) |
| Koşu 2 (soğuma turu) | — | koşulmadı (K-YW-12) | — |

## 4. Kapı değerleri (Koşu 1 kapanışı, 2026-10-29; hepsi yeşil)

typecheck 0 · lint 0 · bayraklı build (`VITE_GOOGLE_GIRIS=1`) 0 · DSN'siz `check:bundle` 271,90 KB / 296 (koşu içi DSN'li
272,52) · `check:headers` 0 · modulepreload 19 · tek `react-*.js` 96,96 KB · tam vitest 532 / 10 297 · `db reset` → tam e2e
74 / 36 spec (5,5 dk) · `ui:tara` 98 sayfa × 320 / 375 / 768 / 1280 × 2 tema: yatay taşma 0, h1≠1 0, kırpılan eylem 0,
hata 0 (başlık atlaması 5 ve yönetici 1280 px 385 küçük hedef = dalga 1 tabanı) · soğuk açılış sondası 3 rol × (0 / 400 ms)
kaplama 1 / 1 / 1 · **push 4** (`dd5d8cb1..60d71399`, 7 commit): `ci` 40889698014 yeşil 19 dk 55 s (Node 24.22.1; pgTAP
149 / 7 197; check:bundle DSN'siz 271,91 / DSN'li 272,52) + `saas-e2e` 40889855992 yeşil 74 / 74 (elle tetiklendi —
`saas-e2e` yalnız `workflow_dispatch`; plan "otomatik" demişti, düzeltildi `95ce8335`).

## 5. Fable bulguları (Koşu 1; hepsi düşük, işlendi)

(1) plan Görev 1 v4 / v7 tabanları yanlıştı (gerçek 3 → 2, 2 → 3) → plan düzeltildi; (2) Görev 2 "0 kez" ölçütü zorunlu
yorumla çelişiyordu → "yorum dışı satırlarda"; (3) envanter komutunda `apps/web` yolu `--`'den önceydi (git revizyon sayar) →
düzeltildi; Commit 3 "10 yorum dosyası" → 8; (4) `tests/https-guard.test.ts` bayat yorumu kart dışı kaldı → K-G117-9;
(5) Sonnet rapor sayıları 55 → 53 paket, 14 → 13 satır (sonuç etkilenmedi); (6) kalıcı bekçi geçişli
`/// <reference types="node" />` sızıntısını ölçmez (deneyle gösterildi) → kabule `tsc --noEmit --listFilesOnly | grep -c
'@types/node/'` = 0 eklendi (Y7 koşusuna taşınır); (7) §12.1 typecheck iki program notu Fable yazdı.

## 6. Soğuma turu kalemlerinin akıbeti (K-YW-12)

| Paket | 2026-10-30 ölçümü | Akıbet |
|---|---|---|
| `@sentry/react`, `@sentry/vite-plugin` (11.8.0) | 11.9 soğumuş; 11.10 → 11-04 | Sentry SDK K-YW-50 ile Y7'de sökülür (hesap 🔒 kapanır); yükseltme yok |
| `@tanstack/react-query` (~5.104.5) | 5.105 → 11-02 | Y7 bağımlılık koşusu |
| `lucide-react` | 1.64 → 11-05; 1.65 → 11-06 | Y7 |
| `react-hook-form` | 7.91 soğumuş | Y7 |
| `@hookform/resolvers` | 6.0.2 soğumuş | Y7 |
| netlify CLI pini 27.14.3 (`saas-deploy.yml`) | 27.16 → 11-05 | `saas-deploy.yml` Y0'da devre dışı (🔒), Y8'de silinir; pin dosyayla kalkar |
| TypeScript 7 | ertelendi (K-G117-6) | Y7 koşusunda typescript-eslint desteği yeniden ölçülür |

Dondurma kuralı: CLAUDE.md "GEÇİŞ — yerel Windows uygulaması" bloğu (K-YW-12). Masaüstü paketleri (Electron ailesi,
PostgreSQL/PostgREST ikilileri, pdf-lib, drand-client, pgTAP) Y6'da ayrı onayla; bkz. yol haritası §3 "Paket onayları".

## 7. Dersler (hafızaya işlendi — `g117-acik-kalemler`, `kart-yazim-olcumleri`)

`node -e` betiğine argüman `process.argv[1]`; `git grep <desen> -- <yol>` yolu `--`'den sonra; Bash aracı komuttaki çift
ters bölüyü teke indirir (regex birebir ölçümü node + `String.fromCharCode(92)`); yerel Supabase `status` "Stopped
services" listesinde `edge_runtime` görünürse `stop` + `start` (+ `db reset`); `saas-e2e` yalnız `workflow_dispatch` ile
koşar — plan "otomatik" varsayımı yanlıştı.

## 8. Açık kalem ve 🔒

Açık kalem yok. 🔒 "`main`'e yayın PR'ı" (G116 §9) geçişle anlamını yitirdi: canlı site Y0'da kapanıyor (K-YW-14), `main`
teslimde yayın dalı olacak (K-YW-52). Koşu 1 commit'leri push 4 ile GitHub'da; Koşu 2 ön ölçüm commit'i `d6b4f2c3` ve bu
rapor Y0 kapanış push'uyla gider.
