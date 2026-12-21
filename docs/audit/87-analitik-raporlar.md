# Rapor 87 — Analitik Raporlar (Envanter Rev. 2 C4 + C10 export tavanı)

**Tarih:** 2026-09-22 · **Spec:** `docs/superpowers/specs/2026-09-22-g87-analitik-raporlar-design.md` (`22894edc`) · **Plan:**
`docs/superpowers/plans/2026-09-22-g87-analitik-raporlar.md` (`3193ff24`) · **Koşular:** A `wf_060ec93a` (tur 1) · B `wf_1e76cbb0` (tur 1) ·
C `wf_a89937f3` (tur 1) · D `wf_0dae7811` (tur 2) · **Sonuç:** KAPANDI (yerel commit'ler, push YOK)

## §1 Özet

Envanter C4 (analitik raporlar) ve C10'un kalan export tavanı kapandı. **`/reports/analytics`** owner/admin için dört blok — yoklama, öğrenci hareketi, iletişim, finans/kura kartları — dönem + kampüs süzgeci, önceki döneme göre StatDelta, recharts grafikleri (lazy chunk) ve blok başına Excel ile. Yeni **`analytics.view`** izni (owner/admin). **Duyuru okunma takibi** gerçek: `announcement_reads` (grant'siz, DEFINER RPC'lerle), veli portalı Duyurular kartı görünen duyuruları tek çağrıyla işaretler, Duyurular ekranının "Analitik" sekmesi duyuru başına hedef/okuyan/oran + aylık yayın grafiği gösterir. **Platform export** sunucuda xlsx üretir (`platform-admin` EF `export`, `npm:exceljs@4.4.0`, tavan 50 000, denetim kaydı önce). Dalga C'de Opus, Dalga B'nin commit'li `donem.ts` dosyasında gerçek bir ürün kusuru buldu (istemci "bugün"ü UTC, sunucu Europe/Istanbul; gece 00:00–03:00 penceresinde dönem bir gün kayıyor) — D-1 düzeltme dalgasıyla kapatıldı (`@shared/date-utils` `istanbulBugun`). Dalga D'de Opus canlı RPC gövdesini okuyup talepler dalının yanlış RPC'ye (org süzmeyen, 200 tavanlı) kurulduğunu yakaladı (kritik); üç eski rota testi plan eksiği olarak kırmızıya düştü. D-1 düzeltme dalgası (tur 0) üç devri kapattı: `istanbulBugun` ile İstanbul çapası, okullar export'unda ekran sıralaması + keyset imleci, e2e'de talepler/denetim indirmeleri (EF dalları ilk kez çalışma zamanında yürüdü). A/B/C tur 1'de, D tur 2'de kabul; tur 0 retleri: eski bekçi (`110_g60b` tavan probu), e2e giriş yarışı + sahte-yeşil alt-dize kapısı, talepler dalının yanlış RPC'si (kritik), eski rota testleri. Opus keşifleri plan eksiklerini kapattı (yeni RLS tablo bekçileri, `announcements_select` audience süzmüyor).

## §2 Kapsam ve kararlar

| # | Kalem | Sonuç |
|---|---|---|
| T1 | `/reports/analytics` dört blok | `/reports/analytics` (owner/admin): dönem seçici (bu ay / geçen ay / son 3 ay / eğitim yılı / özel; URL tek kaynak; ≤ 400 gün kırpma) + kampüs (`kampusFiltresi`) + dört blok `BlokKabugu` (4 durum) — Yoklama (katılım oranı StatDelta, işaretli gün, mazeret; katılım serisi; sınıf tablosu; en çok devamsız 10), Öğrenci hareketi (aktif, yeni kayıt; yeni kayıt serisi; durum/yaş grubu/kampüs dağılımı; doluluk + kapasite aşımı rozeti), İletişim (günlük rapor / bülten / duyuru okunma oranları; mesaj serisi), Finans/kura kartları (tahsilat StatDelta, gecikmiş, kura kartı, bağlantılar); blok başına Excel (`lib/excel.ts`); recharts ikinci izinli dosya `grafikler.tsx` lazy chunk (giriş chunk'ında yok); `lib/grafik-renk` finans'tan taşındı; nav kategorisi "Raporlar" [Analitik, Öğretmen Özeti, Veli Özeti] |
| T2 | `analytics.view` izni | `role_can` + `@shared/permissions` `'analytics.view': ['owner','admin']`; `43_role_can` plan(29); `permissions-bekci` BEKLENEN; `role_can` `create or replace` drop'suz (anon EXECUTE korunur — 95_g40 assert 15/16) |
| T3 | `announcement_reads` + veli portalı okundu | `announcement_reads` (grant'siz; `mfa_aal2_kapisi` + `destek_yazma_bekci` bekçi nesneleri; 95_g40 11 tablo) + `mark_announcements_read` (parent; spec K8 görünür kümesi — canlı `announcements_select` audience süzmüyor, Opus keşfi; ≤ 200; `on conflict do nothing`); veli portalı `useVeliDuyurular` liste hazır olunca görünen id'leri TEK çağrıyla işaretler (`useRef` küme; hata sessiz) |
| T4 | Duyurular "Analitik" sekmesi | Duyurular › Analitik sekmesi gerçek: `AnalitikSekmesi` (`analytics.view` kapısı; dönem + kampüs; `analytics_announcements`; tablo başlık/tarih/hedef kitle/hedef-okuyan/oran [`staff` → '—', `IlerlemeCubugu`]; `DuyuruAylik` lazy; Excel); `yakinda.analitik` kaldırıldı; e2e `duyuru-analitik` (veli okur → '1 / 1', '%100,0'; dönem `?donem=ozel` ile çivili) |
| T5 | Platform export EF xlsx (tavan 50 000) | `platform-admin` EF `export` eylemi (`export-xlsx.ts`; okullar `admin_search_organizations` keyset, talepler `admin_search_subscription_requests` keyset [tur 1: `admin_list_subscription_requests` org süzmüyor + sert 200 tavanı — Opus KRİTİK], denetim `admin_list_audit`; tavan 50 000; `admin_log_export` ÖNCE; `npm:exceljs@4.4.0` lazy; işaretli `KOLONLAR` bloğu 20 başlık + EF içi etiket sözlükleri) + `use-excel-aktar` EF'e (`fetch` + blob indirme; `EXPORT_TAVAN` 50 000; üç ekran değişmedi) + kolon parite bekçisi + e2e `platform-export` (Okullar xlsx iner; denetim satırı bu koşunun aktörüne çivili) |
| T6 | StatDelta + showcase | `components/ui/stat-delta.tsx` (`Stat`i sarar; `delta/iyiYon/deltaEtiketi/deltaMetinleri`; ikon + tr-TR yüzde; ton iyiYon'a göre) + `/dev/showcase` StatDelta bölümü |
| K | Kapsam dışı | resmî tatil takvimi · çocuk durum geçmişi · veli portalında "okundu" rozeti · öğretmen/muhasebe analitiği · PDF · planlı e-posta raporu · Realtime analitik · `messages` kampüs süzgeci |

## §3 Commit'ler

| Commit | Tip | İçerik |
|---|---|---|
| `22894edc` | docs | Spec |
| `3193ff24` | docs | Plan |
| `f1bc09eb` | feat | Dalga A Sonnet-A — migration `20260924110000` izin + `announcement_reads` + `mark_announcements_read` + attendance/children RPC + pgTAP 127 plan(42) + 43/95 |
| `e1c59d0e` | feat | Dalga A Sonnet-B — migration `20260924120000` communication/cards/announcements RPC + `admin_log_export` 50 000 + pgTAP 128 plan(24) + 110 assert 49 + `@shared/analytics` + permissions |
| `435b9ad4` | feat | Dalga B Sonnet-A — StatDelta + showcase + `lib/grafik-renk` + `features/analytics` veri katmanı/altyapı bileşenleri + 4 test |
| `22ac9e99` | feat | Dalga B Sonnet-B — dört blok + `/reports/analytics` + nav "Raporlar" + testler + e2e `analitik` |
| `d99dbb05` | feat | Dalga C Sonnet-A — `AnalitikSekmesi` + `fetchAnnouncementAnalytics` + `analitik.*` sözlüğü + testler |
| `6647ea4e` | feat | Dalga C Sonnet-B — veli portalı `markAnnouncementsRead` + `useVeliDuyurular` tek çağrı + testler + e2e `duyuru-analitik` |
| `249bcd6c` | feat | Dalga D Sonnet-A — EF `export-xlsx.ts` + `index.ts` `export` dalı |
| `13dad265` | feat | Dalga D Sonnet-B — `exportXlsx` + `use-excel-aktar` EF'e + parite bekçisi + rota testleri + e2e `platform-export` |
| `64a1f94e` | fix | D-1 Sonnet-A — `istanbulBugun` + `donem.ts` İstanbul çapası + EF okullar sıralama/imleç |
| `b4ba13ca` | fix | D-1 Sonnet-B — okullar ekranı `sirala/yon` + e2e üç liste indirme |

## §4 Koşular ve kapılar

| Koşu | Ajan | Token | Süre | Kabul turu | Notlar |
|---|---|---|---|---|---|
| `wf_060ec93a` (A) | 6 | ≈ 1,23 M | ≈ 67 dk | 1 | Tur 0 ret: [kritik, B] `admin_log_export` tavanı 2 000 → 50 000 olunca `110_g60b_operator_araclari.sql` assert 49 (`satir_sayisi=2001` → gecersiz_girdi bekliyordu) KIRMIZI — plan bu tüketiciyi grep'lememişti; Opus G77-F ile B'ye atadı → tur 1 sınır probu 50001, Opus tavanı 60 000 yaparak assert'in gerçek olduğunu doğruladı. Opus keşifleri: yeni RLS tablo için `mfa_aal2_kapisi` + `destek_yazma_bekci` bekçileri (66/90) — plan eksiği; `announcements_select` parent kolu audience süzmüyor (istemci `filterAnnouncementsForRole`) → görünürlük spec K8 kümesiyle yazıldı. Opus: db reset + test db 133 / 6279, 5 vitest dosyası 44/44, mutasyon a-f KIRMIZI |
| `wf_1e76cbb0` (B) | 6 | ≈ 1,65 M | ≈ 76 dk | 1 | Tur 0 ret: [yüksek ×2, B] e2e `uiGirisYap` sonrası yönlendirme beklenmeden `goto` → `/login`e düştü; blok başlığı kapısı `getByText('Yoklama')` alt-dize eşleşmesiyle `/login` pazarlama metnine takılıp SAHTE YEŞİL verdi → tur 1 'Genel Durum' bekleme + `getByRole('main').getByRole('heading', {exact:true})`; [orta] `bloklar.test.tsx` mock sınırı gevşetilmişti → kök neden aynı render'da iki ayrı `import('./grafikler')` (Sonnet-B düzeltti); [düşük] kampüs etiketi ölü anahtar, e2e seçiciler. Opus: 17 dosya / 216 test, build 0, bundle 243,04 (recharts lazy chunk), e2e analitik + temel-akis 2/2, mutasyon a-d KIRMIZI |
| `wf_a89937f3` (C) | 7 | ≈ 1,27 M | ≈ 43 dk | 1 | Tur 0 ret: [yüksek, genel] e2e 0/1 — kök neden Dalga B `donem.ts:47` `new Date()` İstanbul'a çapalanmıyor (RPC'ler Europe/Istanbul süzüyor; 00:00–03:00 penceresinde dönem bir gün kayar) → kapsam dışı ÜRÜN KUSURU, D-1; e2e `?donem=ozel` ile çivilendi; [orta, A] `fetchAnnouncementAnalytics` zod kapısı bekçisizdi (mutasyon c yeşil) → `supabase.rpc` düzeyinde mock; [düşük] ölü `analitik.bos` anahtarı. Opus: 6 dosya / 142, build 0, bundle 243,09, e2e 2/2, mutasyon a/b/c KIRMIZI |
| `wf_0dae7811` (D) | 10 | ≈ 1,78 M | ≈ 67 dk | 2 | Tur 0 ret: [KRİTİK, A] talepler `admin_list_subscription_requests` üstüne kurulmuştu (org süzgeci yok, sert 200 tavanı — Opus canlı `prosrc` okudu) → keyset `admin_search_subscription_requests`; [yüksek, B] üç rota testi eski `logExport`+`xlsxIndir` sözleşmesini sınıyordu (kapsam dışı — plan eksiği) → G77-F ile B'ye; [orta, genel] okullar `sirala/yon` EF'te sabit → D-1; [orta, B] e2e denetim satırı önceki koşulara yeşil veriyordu → `?aktor=` çivisi. Tur 1 ret: [yüksek, B] `toHaveCount(1)` mobil kart + masaüstü satır çift DOM → `.first()` + `toBeVisible()`. Tur 2 kabul; devir: talepler/denetim dalları çalışma zamanında koşulmadı → D-1. Opus: deno 0, build 0, e2e 2/2 (xlsx gerçekten iniyor), psql `satir_sayisi` eşit, mutasyon a/b/c KIRMIZI |
| `wf_17f86c7b` (D-1) | 4 | ≈ 0,56 M | ≈ 37 dk | 0 | Kabul tur 0. Bulgular: [orta] `features/documents/gecikme.ts` içinde aynı anlamlı ikinci `istanbulBugun` (Intl tabanlı) — tekleştirme devri; [düşük] `abonelik_bitis` keyset dalı çalışma zamanında koşulmadı; [düşük, SÜREÇ] yerel edge runtime EF modülünü ÖNBELLEKLİYOR — mutasyon 4 koşu sahte yeşil, `docker restart` sonrası kırmızı (hafıza: edge-runtime-onbellek); [düşük] e2e teardown `deleteUser` hataları önceden vardı (17 birikmiş e2e kullanıcısı; `db reset` temizler). Opus: mutasyon a/b KIRMIZI, sıralama sondası, e2e platform-export (üç xlsx) + analitik 2/2 |

**Fable kapıları (son değerler Dalga D):**

| Kapı | Sonuç |
|---|---|
| `supabase db reset` + `test db` | ✓ **133 dosya / 6279 test PASS** (G86: 6209; +42 pgTAP 127, +24 pgTAP 128, +4 43_role_can; 110_g60b assert 49 sınır probu 50001); `95_g40` 11 tablo; her dalga sonrası yeniden koşuldu |
| `npx -y deno@2.9.6 check` | ✓ `npx -y deno@2.9.6 check` tüm EF'ler 0 (Dalga D + D-1: `platform-admin` `npm:exceljs@4.4.0` çözümlendi) |
| `npm run build` / `npm run lint` | ✓ 0 / 0 (beş dalga) |
| TAM vitest | ✓ TAM: **405 dosya / 7220 test** (G86: 396 / 7081; A 397/7116 · B 403/7182 · C 404/7202 · D 405/7212 · D-1) |
| `check:bundle` | ✓ 243,08 KB gzip (bütçe 260; G86: 242,77; recharts yalnız lazy chunk'ta — giriş chunk'ında yok, `dist` grep kanıtı) |
| e2e | ✓ D-1 son koşu: `analitik` + `duyuru-analitik` + `platform-export` (üç xlsx indirme + denetim satırı) + `platform-sistem-egilim` 4/4 (34,4 s; edge runtime restart sonrası; teardown temiz) · önceki dalgalar: B `analitik`/`temel-akis`/`veli-portal` 3/3, C `duyuru-analitik`/`veli-portal`/`komut-kutusu` ×3/`platform-duyuru-realtime` 6/6, D 4/4 |
| Bekçiler | ✓ `permissions-bekci` (`analytics.view`), `43_role_can` plan(29), `95_g40` 11 tablo, `66_mfa_aal_politika` + `90_g38` (yeni tablo bekçi nesneleri), `110_g60b` tavan probu, `e2e-import-zinciri-bekcisi`, `design-guard`, `appshell-lazy-guard`, `nav-items-ozet` (Raporlar kategorisi), `export-kolon-paritesi` (EF 20 başlık = üç ekran), `audit-katalog-dokuman-paritesi` |
| Opus kapıları | A: db reset + test db 133 / 6279, tsc/eslint 0, 5 vitest dosyası 44/44, mutasyon a-f KIRMIZI (tur 1) · B: tsc/eslint 0, 17 dosya / 216, build 0, bundle 243,04, recharts giriş chunk'ında yok, e2e 2/2, mutasyon a-d KIRMIZI (tur 1) · C: tsc/eslint 0, 6 dosya / 142, build 0, e2e duyuru-analitik + veli-portal 2/2, mutasyon a/b/c KIRMIZI (tur 1) · D: tsc/eslint/deno 0, 7 test dosyası, build 0, e2e platform-export + platform-sistem-egilim 2/2, psql denetim satırı, mutasyon a/b/c KIRMIZI (tur 2) · D-1: tsc/eslint/deno 0, hedefli testler, build 0, e2e 2/2 (edge runtime restart sonrası), mutasyon a/b KIRMIZI + sıralama sondası (tur 0) |
| Sahiplik | A: Sonnet-A 4 · Sonnet-B 6 (+ tur 1'de `110_g60b` Opus atamasıyla) · B: Sonnet-A 17 · Sonnet-B 12 · C: Sonnet-A 6 · Sonnet-B 3 · D: Sonnet-A 2 · Sonnet-B 6 (+ tur 1'de üç rota testi Opus atamasıyla) · D-1: Sonnet-A 5 · Sonnet-B 3 |

## §5 Kapsam dışı / devirler

- **Kalan C paketleri:** G88 C6/C7/C8 orta kalemler → G89 C9 aidat indirim/ek kalem + sunucu PDF → G90 C3 QR kiosk (kullanıcı sırası).
- **Öğrenci hareketi 'ayrılan/mezun' serisi yok** (durum geçmişi tablosu yok — kullanıcı kararı); anlık dağılım gösterilir.
- **Resmî tatil takvimi yok:** okul günü = hafta içi; katılım/günlük rapor paydaları tatil günlerini sayar (K5).
- **`announcement_reads` veli veri paketine (G69) girmiyor** — KVKK envanteri satırı eklendi; paket eklemesi ayrı kalem.
- **Blok lazy kalıbı tutarsız:** `ogrenci-blogu.tsx` modül-üstü `import()`, diğer üç blok `lazy()`; etki yok (chunk ayrımı korunuyor).
- **e2e 'Geçen ay' seçeneği sabit dize**, kampüs bilgisi `Label` yetim (düşük).
- **Arama/analitik anahtarları kök invalidasyona bağlı değil** (`staleTime` 60 s).
- **İki `istanbulBugun`:** `@shared/date-utils` (sabit +3) ve `features/documents/gecikme.ts:29` (Intl) aynı anlam, iki teknik — tek kaynağa indirgeme (gecikme.ts `@shared`'ı ithal etsin) sonraki süpürmede.
- **`abonelik_bitis` keyset dalı ve ikinci sayfa imleci** çalışma zamanında koşulmadı (yerel DB tek sayfa); `?sirala=abonelik_bitis` e2e sondası ya da EF birim testi sonraki kalem.
- **e2e teardown `auth.admin.deleteUser` boş hata** — birikmiş `e2e+…@ornek.test` kullanıcıları; `global-teardown.ts:115` nedeni araştırılmadı (G87 öncesi de vardı); `db reset` temizler.
- **`logHatasi` anahtarı** artık kullanılmıyor (yorumla işaretli).

## §6 Dersler

1. **Sabit değiştiren her kalem için tüm test tüketicileri grep'lenir** (G86 dersi tekrar): `admin_log_export` tavanı 2 000 → 50 000 olunca `110_g60b` assert 49 kırmızıya düştü; plan bu bekçiyi görmemişti (Opus tur 0 kritik). `grep -rn "2001\|2000" supabase/tests` plan aşamasında zorunlu.
2. **Yeni RLS tablosu iki kör-tarama bekçisini tetikler** (`66_mfa_aal_politika` → `mfa_aal2_kapisi`, `90_g38` → `destek_yazma_bekci`): G61/G71 dersi hafızada vardı, plana yazılmadı; Opus kartta yakaladı. Plan şablonuna "yeni tablo → iki bekçi nesnesi" satırı.
3. **'Politika metnini aynen kullan' demeden önce politikayı oku:** `announcements_select` parent kolu audience/class_ids süzmüyor (istemci `filterAnnouncementsForRole`); Opus spec K8 kümesiyle düzeltti. Plan iddiası kanıtsızdı.
4. **e2e giriş yarışı ve alt-dize sahte yeşili:** `uiGirisYap` sonrası yönlendirme beklenmeden `goto` → `/login`; `getByText('Yoklama')` `/login` pazarlama metnine eşleşip gerçek hatayı maskeledi. Kalıp: giriş sonrası 'Genel Durum' beklenir; başlık kapıları `getByRole('main').getByRole('heading', {exact:true})`.
5. **Aynı render'da iki ayrı `import()` aynı modülü iki kez lazy-yükler** ve mock sınırını gevşetir; tek `lazy`/tek `import()` referansı.
6. **İstemci 'bugün'ü ile sunucu saat dilimi uyuşmalı:** `donemAraligi` sözleşmesi "çağıran İstanbul-çapalı Date geçirir" diyordu ama `donem.ts` ham `new Date()` geçiriyordu; beş RPC Europe/Istanbul süzüyor. Opus e2e kırmızısından kök nedene indi. Kural: sunucu `timezone('Europe/Istanbul')` kullanıyorsa istemci tarih üretimi `istanbulBugun()`/`istanbulGunSonuIso()` ile, `new Date()` ham geçilmez; hook testleri 22:30Z fikstürüyle sınır penceresini ölçer.
7. **Yerel edge runtime EF modülünü önbellekliyor:** EF mutasyonu + Playwright 4 koşu sahte yeşil; `docker restart supabase_edge_runtime_anaokulu` sonrası mutasyon yürüdü. Kural: EF değişen dalgada e2e/mutasyon öncesi restart (Fable kapısına eklendi; hafıza `edge-runtime-onbellek`).
8. **Canlı RPC gövdesini oku, ada güvenme:** `admin_list_subscription_requests` adı 'liste' vaat ederken org süzgeci yok ve sert 200 tavanı vardı; Opus `pg_proc.prosrc` okuyarak kritik bulguyu üretti. Plan/kart bir RPC'yi veri yolu olarak seçerken imzasını DEĞİL gövdesini kanıtlar.
9. **Alt-dize/çift-DOM tuzakları e2e'de tekrar etti:** `toHaveCount(1)` mobil kart + masaüstü satır çift render'ında kırmızı; `.first()` + `toBeVisible()`; denetim satırı assert'i önceki koşulardan kalan satırlara yeşil veriyordu → `?aktor=` çivisi. Kalıp: her e2e kapısı bu koşunun ürettiği veriye çivilenir.
