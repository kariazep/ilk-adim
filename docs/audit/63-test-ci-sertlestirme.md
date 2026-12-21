# 63 · Test/CI Sertleştirme Paketi — Kapanış Raporu (G62)

**Tarih:** 2026-09-15 · **Dal:** `dev` (yerel; push kararı kullanıcıda — toplu-push politikası) ·
**Spec:** `docs/superpowers/specs/2026-09-15-g62-test-ci-sertlestirme-design.md` (K1-K7, Y1; §1-§10) ·
**Plan:** `docs/superpowers/plans/2026-09-15-g62-test-ci-sertlestirme.md` (Dalga A, A2, B, C, D, E1, E2, F, G) ·
**Üst belge:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 7 (7.1-7.5) + `docs/audit/56` §6,
`docs/audit/61` §5, `docs/audit/62` §5 devirleri ·
**Mimari:** teknik-mimari.md §12.2a / §12.3 / §9 / §10.2 / §7.2p / §19 ·
**Yöntem:** `fable-opus-sonnet` × 8 koşu (A, B, A2, C, D, E1, E2, F); B, C, D tur 1'de, diğerleri tur 0'da Opus
denetiminden geçti; her koşuda kanıtlar Opus tarafından bağımsız yeniden üretildi. Toplam alt-ajan maliyeti ≈ 5,0 M
token / 39 ajan / ≈ 311 dk duvar saati (§3). Kullanıcı kararları: K1 (a) tam paket · K2 (a) e2e `workflow_run` ·
K3 (a) ortak eşleme + tekilleştirme · K4 (a) exhaustive-deps ≤ 10 istisna · K5 (a) vitest ölçüm eşiği · K6 (b) `setup-deno`
· K7 "sadece b" en güncel major'lar.

## §1 Özet

| Alan | Önce | Sonra |
|---|---|---|
| E2E (7.1) | Yalnız elle tetik; 6 spec aylarca bayat kalmıştı (56 §8) | `dev` push'unda `ci` yeşilse `workflow_run` ile otomatik; `head_sha` checkout; cron yok; elle tetik korunur. Canlı kanıt kapanış push'unda |
| Actions | `checkout@v4`, `setup-node@v4` (Node 20 uyarısı), `cache@v4`, `upload-artifact@v4`; deno her koşuda `npx` çözümü | v7 / v7 / v6 / v7 (`gh api` kanıtlı en güncel major); `denoland/setup-deno@v2` + tek pin `DENO_VERSION: '2.9.6'` |
| pgTAP (7.2) | 26-erişim 3 hücre kanıtsız; K6 kanıtsız; saklama sınır günü fikstürsüz; `log_pii_view` üyeliksiz negatifi yok; `93` #15 kirli DB'de kırılıyor | +8 assert (115 dosya / 5586); `93` #15 RLS'siz sayımla kirli/temiz DB'de doğru |
| Lint (7.3) | `react-hooks/exhaustive-deps` kapalı; 37 uyarı / 29 dosya | Kural `error`; 0 uyarı; 6 satır içi gerekçeli istisna (tavan 10); `useEffect` sayısı ve gövdeleri değişmedi |
| Bakımda çift toast (62 E-2) | Özelliğin genel "Bir şeyler ters gitti" + global "Sistem bakımda" | 48 eşleyici `ortakHataMetni` ile ortak metni döner; `toast.error` üç ortak metni 1,5 sn tekilleştirir → tek toast; satır içi form hataları da doğru metni gösterir |
| Token ↔ showcase (7.4) | Showcase hex'leri elle, bekçisiz; 17 token eksikti, sayı etiketleri yanlıştı | İki yönlü parite bekçisi (`app.css` tek kaynak); showcase tam (78 açık / 65 koyu) |
| vitest süresi (7.5) | CI ≈ 12 dk; ayar değiştirilmeden bilinmiyordu | Ölçüldü: 2 işçide `forks` 425,9 s, `threads` %8,8 daha yavaş, `no-isolate` 3/3 kırmızı → config değişmedi (eşik kuralı) |
| Platform listeleri | 4 ekranda kopya imleç/birikim/sıfırlama mantığı | `useImlecliListe` (tek hook, 6 test); ekranlar yalnız kablolama; tüketici testleri değişmeden yeşil |
| Test hijyeni | 39 dosyada `use-locations` mock'u `activeLocationStorageKey`i düşürüyordu (latent); `.md:hidden` seçici; `documents.test` 10 s tavanına yakın | `importOriginal` kalıbı + bekçi; `getByRole('list')`; iki ağır test 20 s (global 10 s sabit) |

## §2 Commit tablosu (12 commit, hepsi yerel `dev`)

| Commit | Tip | İçerik |
|---|---|---|
| `93915c0a` | docs | Spec (K1-K6, Y1) |
| `1537ea3e` | docs | Plan (Dalga A-G, kabul ölçütleri) |
| `354a1e8d` | chore | Dalga A: `workflow_run` + `head_sha`, v5, `setup-deno` pinli |
| `d85ec844` | docs | Plan: A notu düzeltmesi (cache en güncel major v6, spec "v5" varsayımı bayat) |
| `18727a22` | test | Dalga B: +8 pgTAP assert, `93` #15 RLS'siz sayım |
| `42cc3268` | chore | A2: action'lar en güncel major (v7/v6) — K7 "sadece b" |
| `9fc79548` | refactor | Dalga C: exhaustive-deps 37 → 0, kural `error`, 6 istisna |
| `964800ce` | fix | Dalga D: `ortakHataMetni` 48 eşleyici, `toast.error` tekilleştirme (üç ortak metin), bekçi, duyuru form metinleri |
| `bcb2ba9b` | test | E1: token paritesi bekçisi, showcase +17 token, `documents.test` 20 s |
| `5a0daecf` | docs | Plan: E2 ölçüm tablosu (config değişmedi) |
| `219ca924` | refactor | Dalga F: `useImlecliListe`, 39 mock dosyası, bekçi, `.md:hidden` |
| (bu commit) | docs | Rapor 63, teknik-mimari §12.2a/§12.3/§9/§10.2/§7.2p/§19, yol haritası Faz 7 KAPANDI |

## §3 Workflow koşu istatistikleri

| Koşu | Run | Ajan | Token | Süre | Tur | Not |
|---|---|---|---|---|---|---|
| G62-A | `wf_edafa586-1e0` | 4 | 0,35 M | 7,5 dk | 0 | Sonnet `gh api` ile cache v6.1.0'ı buldu, kart yetkisi olmadığından v4'te bıraktı (doğru) |
| G62-B | `wf_5306d69c-0da` | 7 | 0,89 M | 35 dk | **1** | Yüksek: 93 #15 için Fable'ın önerisi RLS altında sabit `false` (tautoloji); düzeltme rol değişiminden önce RLS'siz sayım |
| G62-A2 | `wf_bddc504c-271` | 3 | 0,25 M | 5,6 dk | 0 | Yalnız `uses:` etiketleri |
| G62-C | `wf_2a1ac287-e8c` | 7 | 0,90 M | 34 dk | **1** | Yüksek: `organization-suspended` `refetch` satır içi ok işlevi (`use-organization.tsx:235`) — bağımlılığa eklense sonsuz döngü; gerekçeli istisna |
| G62-D | `wf_033be3df-46a` | 6 | 1,01 M | 47 dk | **1** | Yüksek ×2: tam-metin tekilleştirme kullanıcının ikinci denemesini yutuyordu → üç ortak metne daraltıldı; platform-admin'in eylemli özel metni gölgeleniyordu → ortak çağrı sonda |
| G62-E1 | `wf_649dc6e5-415` | 4 | 0,52 M | 29 dk | 0 | Opus ön ölçümü 17 eksik token; CSS ayrıştırıcı üç tuzak |
| G62-E2 | `wf_84f3fee5-542` | 3 | 0,27 M | 114 dk | 0 | 9 tam koşu; kod değişikliği yok |
| G62-F | `wf_520ff9ad-f21` | 5 | 0,83 M | 39 dk | 0 | Betiğin "atanmamış dosya" bulguları glob girdisi yüzünden yanlış pozitif; Opus listeyle eşledi |
| **Toplam** | 8 koşu | 39 | **≈ 5,02 M** | **≈ 311 dk** | | |

Karşılaştırma: G60b 6 koşu / 4,61 M, G60 6 koşu / 4,12 M. E2'nin 114 dk'sı ölçümün kendisi (9 × ~7 dk + Opus yeniden
koşusu); ajan maliyeti düşük.

## §4 vitest ölçümü (K5; E2, sessiz ortam, `--maxWorkers=2`, 308 dosya / 5851 test)

| Ayar | Koşular (s) | Ortalama | Tabana göre | 3/3 yeşil |
|---|---|---|---|---|
| `forks` (bugünkü) | 428,2 · 422,5 · 427,1 | **425,9** | — | evet |
| `--pool=threads` | 457,9 · 453,9 · 478,1 | 463,3 | %8,8 daha yavaş | evet |
| `--no-isolate` | 766,8 · 1279,9 · 711,2 | 919,3 | %116 daha yavaş | **hayır** (101-113 dosya kırmızı) |

Eşik (≥ %20 kısalma + 3/3 yeşil) geçilmedi → `vite.config.ts` değişmedi. Opus tek taban koşusu 432,2 s (sapma +%1,5).
Döküm: `tests` ≈ 500 s, `environment` (jsdom) ≈ 155 s, `import` ≈ 132 s. Yorum: CI'daki 12 dk'nın kaynağı 2 çekirdek +
jsdom; `threads` jsdom altında forks'tan hızlı değil; `isolate:false` test paketinin `useOrganization`/`supabase.from`
mock durumunu dosyalar arası sızdırıyor — paket `isolate: true`'ya örtük bağımlı. Gerçek kaldıraç jsdom'suz saf birim
testlerinin `environment: 'node'` ile ayrılması (Faz 8 adayı); shard §12.3 kuralıyla reddedildi.

## §5 Kapsam dışı devirler

- **`93_g43_liste_rpc.sql` kirli-DB kırılganlığı #15 ile sınırlı değil:** 60 ek org'lu DB'de #14 (`have: 0, want: 3`) ve
  #16 de kırmızı — G93 fikstürü RPC'nin 50 satırlık penceresinin dışına itiliyor. Kalıcı çözüm e2e `global-setup`
  fikstür temizliği (56 §6 #5) ya da RPC'ye test-öneki süzgeci. Faz 8 adayı.
- **Test paketi `isolate: true`'ya örtük bağımlı** (E2 no-isolate kanıtı) — izolasyon kırılganlığı riski; jsdom'suz
  testlerin `environment: 'node'`a ayrılmasıyla birlikte ele alınır.
- **`V2_TRANSPARENT_TOKENS`** (`rgb()` yazımlı 10 yarı-saydam token) parite bekçisi dışında (dizi export'suz; bilinçli).
- **`documents/index.tsx:162`** `debounceRef.current` render gövdesinde yazılıyor (pratikte zararsız; React rehberi
  önermiyor); Select değişince arama debounce'u 300 ms yeniden başlıyor (C dalgası düşükleri).
- **`useImlecliListe.dahaFazla`** arayüzde `() => void`, uygulama `async` — tip dürüstlüğü (`Promise<void>`) küçük iş.
- **`components/ui/toast.tsx` → `features/support-session/messages`** içe aktarımı: repoda `components/ui/` → `features/`
  yönündeki tek örnek (yaprak modül, gerekçe dosyada). Tersine çevirmek isteniyorsa ortak metinler `@shared`'a taşınır.
- **exhaustive-deps 6 istisna** (kisiler-bolumu `defaultValues`, enroll-dialog `assignedClassId`, lottery-form-dialog
  `useFieldArray` dizileri, gelisim-sekmesi roster, organization-suspended ilk mount, bugun ilk yükleme #çıpa) — ileride
  sıfıra indirilmesi `use-organization.tsx` `refetch`inin `useCallback`a alınmasıyla başlar.
- **93 yorumlarındaki `~` satır referansları** bayat (Dalga B düşük) — kod dosyası, Fable dokunmadı.
- **Faz 8'e:** `roster` CTE O(n²) (60 §5), jsdom'suz test ayrımı, e2e fikstür temizliği.

## §6 Dersler

1. **pgTAP beklentisinde tablo sayımı yazarken rol/RLS bağlamı kontrol edilir.** Fable'ın `(select count(*) from
   organizations) > 50` önerisi `set local role authenticated` + üyeliksiz JWT altında her zaman 0/false'tu — gizli
   tautoloji. Opus 60 org'lu kirli DB'de ölçüp yakaladı; düzeltme rol değişiminden ÖNCE postgres rolünde temp tablo.
2. **"`refetch`/`navigate` kararlıdır" yalnız TanStack/router'ın KENDİ fonksiyonları için doğru.** Sarmalayıcı hook'ların
   (`use-organization.tsx:235`) satır içi ok işlevleri her render yeni referanstır; Sonnet raporu "kararlı" dedi, Opus
   kaynağı izledi. Kural: bağımlılık eklemeden önce tanım yeri okunur.
3. **Genel tekilleştirme kuralları "kullanıcı aynı hatayı bilerek iki kez tetikler" senaryosuyla test edilir.** Tam-metin
   toast tekilleştirmesi `toplu-baski` testini kırdı; doğru kapsam yalnız ortak destek/bakım metinleri.
4. **"Ortak ilk satır" kuralı eylemli özel metinleri ezebilir.** platform-admin'in "önce oturumu kapat" metni ortak katmanın
   genel metniyle gölgelendi; eşleyici başına özel dal envanteri çıkarılmalı, bekçi istisna haritası taşımalı.
5. **Spec'teki sürüm varsayımları bayat olabilir.** "Actions v5" varsayımı bilgi kesitinden geliyordu; gerçek en güncel
   major'lar v7/v6 (`gh api releases/latest`). Sonnet yetkisiz yükseltme yapmadı ve kanıtla raporladı; Fable Sonnet
   kanıtını okumadan plan notuna "en güncel v4" yazıp sonra düzeltti — kanıt okunmadan not yazılmaz.
6. **Ölçüm dalgası paralel Sonnet'ten ayrılır.** E ikiye bölündü; E2 tek ajanla sessiz ortamda koştu. Bash aracı 600 s
   tavanını aşan koşularda süreç log'dan beklendi (`grep -q Duration`), yeni koşu başlatılmadı; Opus bağımsız ölçümle
   kirlenme olmadığını doğruladı. Uzun ölçümler için `run_in_background` + log bekleme kalıbı plana yazılmalı.
7. **Kapsam listesinde glob girdisi betiğin sahiplik denetimini yanıltır** (F: 39 "atanmamış dosya" yanlış pozitifi).
   Dosya listesi ya açık yazılır ya da Opus'a "bölmede genişlet" talimatı verilir.
8. **CSS ayrıştırıcı üç tuzak:** yorum içi sahte tanım, tek satırda çift tanım, `.dark .x {` türev seçicileri —
   parite bekçisi yorumları önce siler, blok-genel regex kullanır, parantez dengesiyle blok ayırır.
10. **`workflow_run` yalnız VARSAYILAN daldaki dosyadan tetiklenir.** `dev`'e eklenen tetik, dosya `main`'e geçene dek
    ölüdür; spec bunu atladı — GitHub tetik semantiği (`workflow_run`, `schedule`, `repository_dispatch` hepsi
    default-branch bağımlı) spec'e "hangi dalda etkin?" sorusuyla girer. Bulut e2e ilk koşusunda `lottery-report` 546
    bulundu: yerel 9/9 bulut yeşili demek değildir.
9. **`workflow_run` varsayılan dal bağlamında koşar** — `head_sha` checkout olmadan `main` test edilir; yerel doğrulama
   ancak sözdizimi (`js-yaml`) + yapısal grep; canlı kanıt push'ta.

## §7 Kapanış kapısı (Fable, 2026-09-15, sessiz ortam)

| Kapı | Sonuç |
|---|---|
| `npx tsc --noEmit` | 0 |
| `npm run lint` | 0 hata / 0 uyarı (`react-hooks/exhaustive-deps` `error` dahil) |
| `npm run build` | temiz |
| `npm run check:bundle` | 246,47 KB / 260 KB bütçe (G60b kapanışı 245,87) |
| `npx vitest run` (tam paket) | 310 dosya / 5860 test PASS (91,7 s, 16 çekirdek) |
| `npx -y supabase@2.116.0 db reset` + `test db` | 115 dosya / 5586 assert PASS |
| `npx -y deno@2 check supabase/functions/platform-admin/index.ts` | 0 |
| `js-yaml` üç workflow + yapısal grep'ler | 3/3 exit 0; `workflow_run` 1, `head_sha` 1, v7 3/3/2, `cache@v6` 1, `@v4|@v5` 0 |
| Anti-pattern grep (ham hex · `dark:` · ham `<button|<input` · `not in (select` · `service_role` istemcide) | 0 (Opus her koşuda) |

**Canlı kanıt (push 2026-09-16, `3563cada..9d904951`):**
- `ci` `35106499136` **YEŞİL 24 dk 24 s** — `checkout@v7`, `setup-node@v7`, `upload-artifact@v7`, `denoland/setup-deno@v2`
  ilk canlı koşuda sorunsuz; Node 20 uyarısı yok (K7 doğrulandı).
- **`saas-e2e` `workflow_run` ile BAŞLAMADI — kök neden:** GitHub `workflow_run` tetiğini yalnız VARSAYILAN daldaki (`main`)
  workflow dosyasından değerlendirir; `main`'deki `saas-e2e.yml` (blob `e17d4eab`) hâlâ yalnız `workflow_dispatch`. Spec K2
  bu kuralı atladı (ders 10). Tetik ancak dosya `main`'e geçince (ilk `dev → main` sürüm) `dev` push'larında çalışır;
  dal-bağımsız seçenek: CI sonunda `gh workflow run saas-e2e.yml --ref <dal>` (`workflow_dispatch` GITHUB_TOKEN ile yeni
  koşu yaratır) — karar K8 kullanıcıda.
- **e2e elle tetik `35109607876` (aynı dakika bütçesi): 8/9 yeşil, 1 KIRMIZI** — `kura-kabul.spec.ts` adım 9 "Onayla":
  `lottery-report` EF **HTTP 546** (edge-runtime boot hatası) ×5 deneme, ekranda genel hata toast'ı; `manage-lottery` ve
  diğer 8 spec'in EF'leri 200. G62 hiçbir EF'ye dokunmadı; bu **repodaki İLK bulut e2e koşusudur** (56 §5'teki 9/9 yerel
  ölçümdü) → bulut-özgü, önceden var olan kusur — tam da 7.1'in yakalaması beklenen "sahte-yeşil" sınıfı. Hipotez:
  `npm:pdf-lib@^1.17.1` + `npm:@pdf-lib/fontkit` çözümlemesi ya da gömülü Inter fontu (`_shared/inter-base64.ts`, 551 KB)
  ile worker boot'u 2 çekirdekli runner'da edge-runtime sınırını aşıyor (`manage-lottery` yalnız `supabase-js` ile boot ediyor); kesin teşhis edge-runtime konteyner logu ister (e2e yml'e
  "başarısızlıkta `docker logs supabase_edge_runtime_*`" adımı — A4 adayı). Yerel yeniden üretim Docker Desktop kapalı
  olduğu için bekliyor (🔒). Karar K9 kullanıcıda; G62 kapsamı dışı, ayrı düzeltme.
