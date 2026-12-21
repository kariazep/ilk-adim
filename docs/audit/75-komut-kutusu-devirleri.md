# 75 — G74 Komut Kutusu Devirleri + Küçük Borçlar — Kapanış Raporu

**Tarih:** 2026-09-21 · **Yazan:** Fable 5.1 (şef) · **Plan:** `docs/superpowers/plans/2026-09-21-g74-komut-kutusu-devirleri.md`
(`d05e6a31`, Dalga B eki `fc01f897`) · **Üst belge:** `docs/audit/74-okul-komut-kutusu.md` §5 (kapsam dışı devirler) ·
**Dal:** `dev`, yerel commit'ler (push YOK — toplu push politikası).

## §1 Özet

Rapor 74 §5'in üç kod devri kapandı, iki bayat kaynak yorumu düzeltildi, yol haritasındaki bayat 4.5 satırı temizlendi:

| # | Kalem | Sonuç |
|---|---|---|
| K3 | Aynı personel ikinci kez seçilince `/staff` vurgusu tekrarlanmıyordu | `PersonelListesi` + `vurguSayaci?: number` (varsayılan 0); vurgu ve kaydırma efektleri `[…, vurguSayaci]`; `StaffPage` her `?personel=` okuyuşunda artırır. Birim (fake timer, mutasyona duyarlı) + rota (fake timer + `router.navigate`) + e2e (gerçek 3 s sönme → ikinci seçim) üç düzeyde kanıtlı; görsel turda SPA içi ölçüm 0 ms. |
| K1 | Komut kutusu tüm kampüsleri arıyor, hedef ekranlar aktif kampüse daralıyordu | **Kullanıcı kararı:** aktif kampüse daralt. Öğrenci sorgusu kendi ad alanı (`childrenKeys.all` + `'komut-kutusu'` + sorgu + `kampusAnahtari`) + `fetchChildrenPage(…, kampusFiltresi)`; personel `staffKeys.list(orgId, kampusAnahtari)` + `fetchStaffMembers(orgId, kampusFiltresi)` (`/staff` ile aynı anahtar ve semantik). Veliler kampüs bağımsız (`guardians`ta `location_id` yok). Görsel tur: "Tüm kampüsler" 2 sonuç, "Merkez" → "Sonuç bulunamadı." |
| K2 | 375 px'te Dialog panelleri ekran kenarına yapışık | **Kullanıcı kararı:** 16 px kenar boşluğu. `components/ui/dialog.tsx` cva tabanı `fixed inset-x-4 top-1/2 z-50 mx-auto -translate-y-1/2` (`left-1/2 w-full -translate-x-1/2` kalktı). Ölçüm: 375'te left 16 / right 359 / width 343 (komut kutusu açık tema, ConfirmDialog koyu tema); 1280'de width 512 (`sm:max-w-lg`) merkez 640 — eski hâlle birebir. 75 tüketici tarandı, `left-*`/`w-full` override'ı yok. |
| K5 | EF `manage-child-documents` sign-view yorumu "pii.viewed Faz 2'ye devredildi" | Bayattı — G45 Faz 2 Görev 4 istemciden yazıyor (`features/documents/api.ts` `log_pii_view` `child_document`, `20260904110000`, pgTAP 34). Yorum düzeltildi; `deno check` 0; yorum dışı satır yok. |
| K6 | `stat.tsx` yorumunda plan dosya adı | `platform-panel-ap5` → `platform-paneli-ap5` (gerçek ad). |
| K4 | Yol haritası 0.1 satır 33 "`is_submitted` düşürme (36 kullanım)" | **BAYAT** — G59'da düşürüldü (`20260911100000`); kalan referanslar `driver_documents` (G21, bilinçli) + dışa aktarma etiketi. Kod işi yok; satır düzeltildi. |
| — | Rapor 61 §5 "1 açık" kalem | = Sentry oranı 🔒 token; bu pakete girmedi. |

## §2 Commit tablosu (yerel `dev`)

| Commit | Tip | İçerik |
|---|---|---|
| `d05e6a31` | docs | Plan (3 dalga, §0 karar kaydı K1-K7) |
| `51d4d42d` | fix | Dalga A Sonnet-A: `vurguSayaci` (personel-listesi, routes/staff) + komut kutusu kampüs süzgeci + 3 test dosyası (1 yeni: `staff-vurgu-tekrar.test.tsx`) |
| `cbb7933f` | fix | Dalga A Sonnet-B: Dialog tabanı `inset-x-4 mx-auto` + `overlay.test.tsx` kalıp testi + EF yorumu + `stat.tsx` yorumu |
| `fc01f897` | docs | Plan eki: Dalga B Sonnet-B kartı (Opus tur 0 düşük bulguları) |
| `eae9a8f1` | test | Dalga B: e2e 6. adım (vurgu tekrarı) + rota testi fake timer sertleştirmesi + overlay yorumu |
| (bu commit) | docs | Rapor 75, teknik-mimari §9/§11.1/§19, yol haritası 4.5/8.7, rapor 74 §5 notları, plan dalga notları |

## §3 Workflow koşu istatistikleri

| Koşu | Ajan | Token | Süre | Karar |
|---|---|---|---|---|
| `wf_f9ec9318` (Dalga A, ilk deneme) | 0 | 0 | 20 ms | `hata` — `args` düz dize verildi; betik `{gorev, plan, kabul[], kapsam[]}` nesnesi ister (hafıza `orkestrasyon-hiyerarsisi` zaten yazıyordu) |
| `wf_e08226e7` (Dalga A) | 4 | ≈ 0,55 M | 18,5 dk | **KABUL tur 0** — 5 düşük: 3'ü ölçüt metni (grep sayaçları planın bağlayıcı yorum metnini saydı; `print:hidden = 2` HEAD'de de 5'ti), `overlay.test.tsx:89` bayat yorum, rota testi yalnız kaydırma efektine duyarlı |
| `wf_2728ec3c` (Dalga B) | 4 | ≈ 0,41 M | 10,4 dk | **KABUL tur 0** — 2 düşük: plan "adım sayısı 5" bayat (HEAD'de zaten 5, yeni adımla 6), playwright komutu `--config=e2e/playwright.config.ts` ister |
| **Toplam** | 8 | **≈ 0,96 M** | ≈ 29 dk | 2 koşu, 0 düzeltme turu |

Fable müdahalesi (kod yazmadan): Dalga B'de Sonnet-B'nin `grep -c "left-1/2" = 0` ölçütünü karşılamak için böldüğü dize literalleri
(`'left-' + '1/2'`) HEAD'deki hâline geri alındı (`git checkout` + yalnız yorum hunk'ı `git apply`) — ölçüt metni hatalıydı, assertion
literal kalır. Ders §6.

## §4 Görsel tur (Fable, Playwright MCP, yerel yığın, ayrı `vite preview --port 4174`, demo müdür hesabı)

| Ölçüm | Sonuç | Görüntü |
|---|---|---|
| 375 × 812 açık tema, komut kutusu (`sm:max-w-lg`) | `left 16 · right 359 · width 343`; sınıflar `inset-x-4 mx-auto -translate-y-1/2 max-w-md sm:max-w-lg` | `.playwright-mcp/g74-kk-375-acik.png` |
| 1280 × 800 açık tema, komut kutusu | `width 512 · center 640` (eski hâlle birebir) | `g74-kk-1280-acik.png` |
| 375 × 812 koyu tema, ConfirmDialog "Personeli arşivle" (`md`) | `left 16 · right 359 · width 343`; `inset-x-4 mx-auto -translate-y-1/2 max-w-md` | `g74-confirm-375-koyu.png` |
| Kampüs K1 — geçici ikinci kampüs fikstürü (`Kampüs B` + 1 çocuk + 1 personel, tur sonrası silindi) | "Tüm kampüsler": `kk-ogrenci:…` Bora Kampüsbe + `kk-personel:…` Personel Kampüsbe · "Merkez": `Sonuç bulunamadı.`; `/children` listesi de yalnız Merkez | `g74-kk-tum-kampusler.png`, `g74-kk-merkez-kampus.png` |
| Vurgu K3 — `/staff` → Ctrl+K "demo öğretmen" → seç → 3,5 s bekle → aynı seçim | ilk vurgu 0 ms, `url /staff` (parametre silindi); sönme doğrulandı; ikinci vurgu 0 ms | `g74-staff-vurgu-tekrar.png` |

Not: `/dev/showcase` üretim build'inde yok ("Sayfa bulunamadı") — tur gerçek ürün diyaloglarıyla yapıldı. "Acil Durum Listesi" düğmesi
`window.print()` açtığından Playwright MCP 30 dk askıda kaldı (ders §6).

## §5 Kapanış kapısı (Fable, 2026-09-21)

| Kapı | Sonuç |
|---|---|
| `npx tsc --noEmit` | 0 |
| `npm run lint` | temiz (`eslint .` + `packages/shared`) |
| `npm run build` | 3,25 s (Dalga A sonrası; Opus Dalga B kapısında 790 ms yeniden) |
| `npm run check:bundle` | 241,64 KB / 260 KB (G73 sonrası 241,65 → −0,01) |
| **TAM `npx vitest run`** | **383 dosya / 6 879 test PASS, 90,9 s** (G73: 382 / 6 873; +1 dosya, +6 test) |
| Opus kapısı vitest (11 dosya) | 220/220 (Dalga A) · 39/39 (Dalga B) |
| e2e `komut-kutusu.spec.ts` | Sonnet 3/3 ardışık; Opus build sonrası 2 passed 17,4 s (test 1: 9,1 s, 6 adım) |
| `npx -y deno@2 check manage-child-documents` | 0 |
| Anti-pattern grep (ham hex · `dark:` · `[Npx]` · ham `<button|<input`) | 0 (Opus her koşuda) |
| Migration / paket / UI metni | YOK |

## §6 Dersler

- **Workflow `args` NESNE olmalı** (`{gorev, plan, kabul[], kapsam[], yasaklar[]}`) — düz dize `durum: "hata" — Eksik girdi` döner; hafıza
  zaten yazıyordu, okunmadan çağrıldı.
- **Grep ölçütü yorum metnini sayar:** planın bağlayıcı yorum blokları eski sınıf/ifadeyi alıntılayınca "= 0" ölçütü yapısal olarak
  karşılanamaz; Sonnet ölçütü dize bölerek (`'left-' + '1/2'`) "karşılayınca" kod kokusu doğdu. Ölçüt "yorum dışı kod satırı" ya da
  davranış (`className` assertion) olarak yazılır; sayısal ölçütler (`print:hidden = 2`, "adım sayısı 5") HEAD'de önce ölçülür.
- **Ölçüt = mutasyon kanıtı işledi:** rota testi ilk sürümde yalnız kaydırma efektine duyarlıydı (Opus düşük bulgusu); Dalga B'de fake timer
  ile 3 s sönme eklendi ve mutasyon (yalnız vurgu efekti) KIRMIZI'ya düştü.
- **`vi.useFakeTimers({ shouldAdvanceTime: true })`** react-query + `waitFor`/`findBy*` ile birlikte çalışır (repoda ilk kullanım,
  `staff-vurgu-tekrar.test.tsx`); `try/finally` `useRealTimers` zorunlu (kura.test.tsx:75).
- **Playwright komutu:** config `apps/web/e2e/` altında — `npx playwright test --config=e2e/playwright.config.ts <spec>` (kart bunu yazar).
- **Görsel turda `window.print()` açan düğmeye tıklanmaz** (Acil Durum Listesi) — MCP çağrısı 1800 s askıda kalır, sayfa kapanır.
- **`/dev/showcase` üretim build'inde yok** — tur gerçek ekranlarla; ayrı `vite preview --port 4174` e2e'nin 4173'üyle çakışmadan
  paralel koşar.
- **Çok kampüs fikstürü yerel DB'ye `docker exec … psql` ile tek `-c` çok ifade DEĞİL, ifade başına `-c`:** tek `-c`'de bir ifade hata
  verince tüm örtük işlem geri alınır (ilk deneme sessizce boş kaldı).
- **`childrenKeys.list(…, kampus)` komut kutusunda çakışırdı** (`/children` `useInfiniteQuery` `{pages,pageParams}`) — G73 dersinin
  ikinci uygulaması; plan §0 K7'de önceden yazıldı, Sonnet doğru uyguladı.

## §7 Kapsam dışı / devirler

- QR kiosk (`/kiosk`, v1.1, talep) · hızlı eylemler / sınıf-duyuru-evrak araması / son aramalar / sunucu taraflı birleşik arama RPC'si (rapor 74 §5).
- "Seçince kampüsü değiştir" ve "her yerde ara + kampüs adı" seçenekleri **reddedildi** (kullanıcı kararı K1).
- Sentry oranı 🔒 token (rapor 61 §5'in son açık kalemi).
- Ölçüt metni dersleri Workflow betiğine/plan şablonuna taşınabilir (ör. "grep ölçütü yorum dışı satırları sayar" notu) — ayrı küçük iş.

## §8 Belge etkileri

teknik-mimari §9 Dialog revizyonu · §11.1 komut kutusu notu (kampüs + vurgu tekrarı) · §19 satırı · yol haritası 0.1 satır 33 (4.5 tamamen
kapalı) + 8.7 satırı + Faz 8 notu · rapor 74 §5 üç kalem "G74 KAPANDI" · plan dalga notları · hafıza `g74-komut-kutusu-devirleri`.
