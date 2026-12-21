# 81 — G81 Paket S: Sentry Hata Kartı (Envanter Rev. 2 C2) — Kapanış Raporu

**Tarih:** 2026-09-22 · **Yazan:** Fable 5.1 (şef) · **Plan:** `docs/superpowers/plans/2026-09-22-g81-paket-s-sentry-karti.md` (`e2619754`) ·
**Üst belge:** envanter Rev. 2 §C2 (+ §A4 U8), G71 spec §6 · **Dal:** `dev` (canlı `aa9b3fed`; bu iş yerel commit'lerde, push YOK) ·
**Yöntem:** brainstorming (bounded; kullanıcı "1 → 2 → 3 sırayla" + "Onay — başlat") → `fable-opus-sonnet` × 1 koşu (`wf_5cd2943d` kabul tur 1).

## §1 Özet

G71'in ertelediği Sentry hata kartı canlı koda girdi. Keşif: 🔒 sanılan kapı fiilen açıktı — Sentry hesabı var (repo değişkeni
`VITE_SENTRY_DSN`, EU bölgesi), deploy source map'leri başarıyla yüklüyor; eksik olan yalnız Edge Function'a jeton/DSN aktarımıydı.
**Sunucu:** `platform-admin` EF `sentry_stats` eylemi — org/proje id ve API bölgesi DSN'den türetilir (`https://de.sentry.io`), iki paralel
Sentry çağrısı (7 gün/saatlik kabul edilen hata sayımı + son 24 saatin en sık 5 açık sorunu), 5 s zaman aşımı, fail-closed durum sözleşmesi
(`yapilandirilmadi` / `yetkiYok` / `hazir`, erişim hatasında 502 `sentry_erisim`), başlıklar redaksiyondan geçer. **Deploy:** `secrets set`
satırı `SENTRY_DSN` + `SENTRY_AUTH_TOKEN`'ı (boşsa atlayarak) EF'e basar — yan kazanç: Edge `reportError` canlıda gerçekten Sentry'ye gider.
**Ekran:** `/admin/system` 6. kart "Hata izleme (Sentry)" — 3 Stat + sorun listesi (Sentry'ye dış bağlantı), 4 durum, 60 s yenileme.
**🔒 kalan:** mevcut jeton yalnız yükleme kapsamlıysa kart canlıda "yetki" der → kullanıcı okuma kapsamlı jeton üretir (checklist).

## §2 Karar tablosu (plan §0)

| # | Kalem | Sonuç |
|---|---|---|
| K1 | 🔒 kapı | Fiilen açık (DSN + source map yükleme kanıtı); jeton okuma kapsamı kart durumuyla ölçülür |
| K2 | Secret aktarımı | deploy `ARGS` bloğu; `SENTRY_ORG/PROJECT` gerekmez (id'ler DSN'den) |
| K3 | API tabanı | `sentryApiTabani(dsn)` — DE bölgeli DSN → `https://de.sentry.io` + org/proje id; bölgesiz → `https://sentry.io`; geçersiz → null |
| K4 | Çağrılar | `stats_v2` 7d/1h error/accepted + `issues` is:unresolved 24h freq limit 5; `Promise.all`, `SENTRY_API_TIMEOUT_MS = 5000` |
| K5 | Durum sözleşmesi | 200 `durum: yapilandirilmadi \| yetkiYok \| hazir`; 502 `sentry_erisim` |
| K6 | Kart | 6. kart, `md:col-span-2`, kendi sorgusu, `retry: false`; Badge `neutral` (yapılandırılmadı) / `warning` (yetki) |
| K7 | Testler | admin-system +3 & 6-kart · api +2 · e2e +2 · Opus curl + deno eval |
| K8 | Kapsam dışı | jeton üretimi 🔒 · sağlık skoru · grafik · önbellek |

## §3 Commit tablosu

| Commit | Tip | İçerik |
|---|---|---|
| `e2619754` | docs | Plan |
| `23a5766f` | feat | Sonnet-A — `sentry-ozet.ts` + `index.ts` `sentry_stats` + deploy secrets bloğu |
| `6f13b03c` | feat | Sonnet-B — `api/sentry.ts`, `keys`, sözlük, `SentryKarti`, `system.tsx`, testler + e2e |
| (bu belge) | docs | Rapor 81 · teknik-mimari §7.2aa / §8.8 / §12.2 / §19 · checklist · envanter C2/A4 · hafıza |

## §4 Koşu maliyeti

| Koşu | Ajan | Token | Süre | Tur | Not |
|---|---|---|---|---|---|
| `wf_5cd2943d` (A) | 7 | ≈ 0,98 M | ≈ 41 dk | 1 | Tur 0 ret: [yüksek, B] `formatDestekZamani('')` RangeError (`sonGorulme` boş dize) → guard + iki yönlü test · [düşük, A] okunmamış yanıt gövdesi → `body.cancel()`; `limit=5` çift tanım → `SORUN_LISTESI_SINIRI` tek kaynak · [düşük, genel] koşu başında sahipsiz izlenmeyen docs (Fable taslakları — süreç dersi). Opus: gerçek ağ ile EF ölçümü (sahte jeton → 3/3 `yetkiYok`), deno eval 6 DSN, mutasyon b/e/f KIRMIZI |

## §5 Kapanış kapısı (Fable, 2026-09-22)

| Kapı | Sonuç |
|---|---|
| `deno check */index.ts` | ✓ 0 (`deno@2.9.6 check */index.ts`) |
| `npm run build` · `npm run lint` | ✓ 0 / 0 |
| TAM vitest | ✓ **385 dosya / 6929 test** (G80: 6924; +5) |
| `check:bundle` | ✓ 241,88 / 260 KB (değişmedi) |
| pgTAP | değişmedi (migration yok) |
| Opus kapısı | tsc 0 · eslint 0 · hedefli vitest 74/74 + parite bekçileri 19/19 · e2e `platform-sistem-egilim` taze dist ile yeşil · EF curl (yerel yığın, platform yetkilisi JWT): jetonsuz `yapilandirilmadi`; sahte jeton + gerçek DE DSN 3/3 `yetkiYok` (Sentry 401, gerçek ağ), serve günlüğünde leak/rejection 0 · deno eval: DE DSN → de.sentry.io + org/proje id, bölgesiz → sentry.io, 4× fail-closed null · mutasyon (b) bölge regex, (e) `rel`, (f) `sonGorulme` guard KIRMIZI · yığın env-file'sız yeniden başlatıldı, ölçüm kullanıcısı silindi |
| Sahiplik | A 3 dosya · B 9 dosya; ortak yok; `packages/shared`, `supabase/migrations`, `_shared` değişmedi |

## §6 Kapsam dışı / devirler

- **🔒 Jeton okuma kapsamı** — canlıda kart "yetki" derse `org:read` + `project:read` + `event:read` (+ `project:releases`) kapsamlı jeton;
  `docs/superpowers/checklists/2026-09-22-g81-paket-s-kullanici-adimlari.md`.
- **U8 ilk gerçek olay** — kart sıfır gösterebilir; duman olayı ayrı küçük iş (istenirse).
- **Önbellek yok** — 60 s × 2 istek Sentry oran sınırının çok altında; platform yetkilisi sayısı 1-2.
- **`SENTRY_ORG/PROJECT` repo secret'ları** yalnız build'deki source map yüklemede kalır.
- **`sonGorulme` guard'ı yalnız boş dizeyi kapsar** — Sentry `lastSeen` ISO 8601 döndürür; ayrıştırılamayan dolu dize teorik (Opus düşük). İstenirse `sentry-ozet.ts`'te `Date.parse` doğrulaması.

## §7 Dersler

1. **🔒 kapılar zamanla açılır — kapı sanılan her kalem koda karşı yeniden ölçülür** (`gh variable list`, deploy logu): C2 G71 spec'inden (2026-09-20) envanter Rev. 2'ye
   (2026-09-21) 🔒 sanıldı, kapı 2026-08-04'ten beri (yedi hafta) açıktı.
2. **Dış API'ye giden EF'te durum sözleşmesi hata kodundan ayrı** — "yapılandırılmadı" ve "yetki yok" 200 ile döner (kart ayrı durum gösterir),
   yalnız erişim hatası 5xx'tir; tek `EmptyState` her şeyi "hata" diye gizlemez.
3. **Bölge ve kimlikler DSN'den türetilir** — ek secret gerekmez; self-hosted için origin'e düşer.
4. **Koşu temiz ağaçta başlar — Fable taslak dokümanlarını scratchpad'de tutar**: izlenmeyen rapor/checklist Opus'a sahipsiz dosya göründü (yanlış pozitif ama gürültü); G82'den itibaren taslaklar scratchpad'de, kapanışta depoya.
5. **Zaman biçimleyicilere boş/geçersiz girdi guard'ı** — `formatDestekZamani('')` RangeError atar; savunmacı varsayılan üreten modül (`sonGorulme: ''`) ile tüketen bileşen birlikte düşünülür.
