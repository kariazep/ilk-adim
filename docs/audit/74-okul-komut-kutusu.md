# 74 · Okul Tarafı Komut Kutusu (⌘K / Ctrl+K) — Kapanış Raporu (G73, Faz 8 madde 8.7 CommandK)

**Tarih:** 2026-09-21 · **Dal:** `dev` (yerel; push toplu-push politikasına tabi) ·
**Spec:** `docs/superpowers/specs/2026-09-20-g73-okul-komut-kutusu-design.md` ·
**Plan:** `docs/superpowers/plans/2026-09-20-g73-okul-komut-kutusu.md` (Dalga A, B, D-1, C) ·
**Üst belge:** yol haritası Faz 8 madde 8.7 ("QR kiosk · okul tarafı CommandK — talep gelince"; kullanıcı 2026-09-20'de CommandK'yı seçti, QR kiosk v1.1) ·
**Mimari:** teknik-mimari.md §11.1 notu / §19 · **Yöntem:** `fable-opus-sonnet` × 3 koşu (A tur 1; B tur 0; D-1 tur 0). Toplam alt-ajan
maliyeti ≈ 2,08 M token / 14 ajan / ≈ 74 dk (§3). Kullanıcı kararları: kapsam **sayfalar + öğrenci + veli + personel** · ↑/↓ klavye dahil ·
düğme Topbar'da; migration/RPC/paket yok.

## §1 Özet

Okul kabuğuna ⌘K/Ctrl+K komut kutusu geldi: rolün nav sayfaları (tam liste, Türkçe-duyarsız süzgeç) ve ≥ 2 karakterde öğrenci (her personel
rolü; öğretmen RLS ile kendi sınıfı), veli (`child.create`) ve personel (`staff.manage`) araması; veli rolünde yalnız sayfalar. ↑/↓ + Enter
(roving `aria-activedescendant`), tıklama. Hedefler: öğrenci kartı, Veliler ekranında detay Sheet'i (`?veli=`, parametre silinir), Personel
listesinde 3 s vurgulu satır (`?personel=`, parametre silinir). Paketsiz (`cmdk` yok), `React.lazy` — giriş paketi +0,21 KB, ayrı chunk 2,10 KB.

| # | Kalem | Sonuç |
|---|---|---|
| A | Bileşen + kabuk | `komut-kutusu-mantik.ts` (saf) + `komut-kutusu.tsx` + `LAYOUT_METIN.arama` · AppShell keydown + Suspense/lazy · Topbar düğmesi (kbd ipucu) · `useVeliler` `?veli=` · `PersonelListesi` `vurguluId` · 5 test dosyası (8 senaryo + saf + kabuk + 2 hedef) |
| B | e2e | `komut-kutusu.spec.ts`: kurucu 3 hedef, boş sorgu + Escape, öğretmen izin/RLS kapısı (3/3, ~12 s) |
| D-1 | Görsel tur + spec sapması | V-1 girdi `pr-16` (kapat düğmesi) · V-3 aktif satır accent vurgusu · V-4 spec K2: boş sorguda sayfalar tam liste · `/staff` parametre temizliği · V-2 depo Dialog kalıbı (değişiklik yok) |

## §2 Commit tablosu (`dev`, yerel)

| Commit | Tip | İçerik |
|---|---|---|
| `5b6a63f1` · `297228bd` | docs | Spec + plan (G72 ile ortak plan commit'i) |
| `35200d38` | feat | Dalga A |
| `fece1500` | test | Dalga B |
| `e77ccd79` | fix | D-1 |
| (bu commit) | docs | Rapor 74 + teknik-mimari §11.1/§19 + yol haritası 8.7 + plan notları |

## §3 Workflow koşu istatistikleri

| Koşu | Run | Ajan | Token | Süre | Tur | Not |
|---|---|---|---|---|---|---|
| A | `wf_bf2502ca` | 7 | ≈ 1,20 M | 41 dk | 1 | Ret: aynı queryKey'de farklı veri şekli; `?veli=`/`vurguluId` yalnız mount'ta |
| B | `wf_77977d4a` | 3 | ≈ 0,43 M | 17 dk | 0 | Sonnet keşfi: sayfalar 5'e kesiliyor (spec K2) |
| D-1 | `wf_0fffdd20` | 4 | ≈ 0,45 M | 16 dk | 0 | Bayat `dist/` — preview rebuild etmez |
| **Toplam** | | **14** | **≈ 2,08 M** | **≈ 74 dk** | | |

## §4 Kapanış kapısı (Fable, 2026-09-21)

- `npm run build` 775 ms · `check:bundle` 241,65 / 260 KB (G71 sonrası 241,43 → +0,22 KB; komut kutusu lazy chunk `komut-kutusu-*.js` 2,10 KB gzip) · lint temiz.
- **TAM vitest 382 dosya / 6 873 test yeşil.**
- e2e `komut-kutusu` 3/3 (13,3 / 12,2 / 12,2 s, taze build sonrası); `platform-sistem-egilim` G71/G72 kapanışlarında yeşil.
- Görsel tur (Playwright MCP, demo müdür seed hesabı; `.playwright-mcp/g73-kk-*.png` 6 görüntü; 1280 açık + 375 koyu, taşma yok, konsol temiz):
  Ctrl+K, klavye gezinmesi (7 basış → sarmalı index), Enter → öğrenci kartı; 'demo' → Veliler (3 çocuk) + Personel; veli → Sheet açık, URL
  temiz; personel → vurgu satırla birlikte 396 ms'de (SPA içi ölçüm). Kusurlar V-1..V-3 D-1 ile kapandı.

## §5 Kapsam dışı devirler

- → **G74 KAPANDI 2026-09-21** (rapor 75, `vurguSayaci`). **Aynı personeli ikinci kez seçince vurgu tekrarlanmaz** (`PersonelListesi` efekti `[vurguluId]` — prop sözleşmesi değişmeden çözülemez;
  URL parametresi artık silindiğinden ikinci `navigate` `searchParams`'ı değiştirir ama `vurguluId` aynı değerde kalır). Küçük iş: tetik sayacı prop'u.
- → **G74 KAPANDI 2026-09-21** (rapor 75, kullanıcı kararı: aktif kampüse daralt). **Kampüs süzgeci:** komut kutusu tüm kampüsleri arar (`/children`/`/staff` aktif kampüse daralır) — çok kampüslü okulda seçili olmayan
  kampüsün kişileri de listelenir (Opus düşük notu). Kararı ürün: kasıtlı "her yerde ara" ya da `useLocations` süzgeci.
- → **G74 KAPANDI 2026-09-21** (rapor 75, `inset-x-4 mx-auto`). 375'te Dialog kenar boşluğu: depo `dialog.tsx` kalıbı tam genişlik (`fixed left-1/2 top-1/2 w-full max-w-md`); tüm diyaloglar aynı —
  değişiklik istenirse `components/ui/dialog.tsx` düzeyinde (tasarım kararı).
- `LAYOUT_METIN.arama.yukleniyor` `sr-only` durum metni olarak tüketiliyor (Opus A notu kapandı).
- QR kiosk (`/kiosk`, v1.1) · hızlı eylemler komut kutusunda · sınıf/duyuru/evrak araması · son aramalar · sunucu taraflı birleşik arama RPC'si.

## §6 Dersler

- **Liste ekranıyla queryKey paylaşımı yalnız veri şekli aynıysa:** `guardianKeys.list(...)` anahtarına komut kutusu `{rows,nextCursor}`
  yazıp `useImlecliListe` `{satirlar,...}` okuyunca sessiz çakışma — Opus tur 0 yakaladı; komut kutusu kendi anahtar uzayını kullanır.
- **URL parametresiyle açılan detaylar remount OLMADAN da tetiklenmeli:** `useState(() => searchParams.get(...))` yalnız mount'ta okur;
  kullanıcı zaten o ekrandayken seçim yapınca efekt bağımlılığı (`[searchParams]`) şart.
- **Spec sözcüğü "tam liste" ile sabit tavan çelişir:** `BOLUM_TAVANI` bölüm bazlı olmalıydı; e2e Sonnet'i fark etti (tavan ürün kararı sanıldı).
- **`staff_members.role` HR görev kataloğu (`ogretmen|yardimci|…`) ≠ `organization_members.role`;** fikstür yazan ajan ikisini karıştırır — plan
  kartına yazılır.
- **Playwright `webServer` `vite preview` rebuild etmez:** kaynak değişince e2e bayat `dist/` ile koşar; Sonnet e2e'den önce build koşamadığından
  (yasak) Opus kapısı build alır — D-1 bekçi notu: e2e'li dalgada Opus kapısına `npm run build` girer.
- **Görsel turda 3 s'lik vurgu tool gecikmesiyle kaçırılır:** SPA içi `evaluate` polling ile ölçülür (396 ms).
- **Plan taslağındaki adlar gerçek repo adlarıyla doğrulanır** (`organizationId` camelCase, `CHILDREN_METIN.durum`, `personelRolEtiket`) — Opus
  bölümlemede düzeltti; keşifte tip dosyaları okunur.

## §7 Belge etkileri

teknik-mimari §11.1 notu (okul kabuğu komut kutusu) · §19 satırı · yol haritası 8.7 (CommandK KAPANDI; QR kiosk v1.1) · plan dalga notları ·
hafıza `g71-g73-paket3-faz8-kalanlar`.
