# G94 — Açık kalemler: `/attendance/alerts` PostgREST gömme belirsizliği (HTTP 300) + e2e regresyon kapısı + eski yorum — Uygulama Planı

> **For agentic workers:** Yürütme yöntemi SABİT: `fable-opus-sonnet`, tek koşu. Sonnet `npm run build` KOŞMAZ; `npx tsc --noEmit` + hedefli `npx vitest run`; yeni e2e spec'i yazan Sonnet'e o spec'i koşma izni AÇIKTIR (hafıza `e2e-locator-kapsam` kararı). Commit Fable'ındır. Onay: kullanıcı 2026-09-25 ("Onayla, koşuyu başlat").

## 0. Kök neden (Fable, systematic-debugging — kanıtlı)

- Belirti: kurucu/yönetici `/attendance/alerts` → üç sekmede "Uyarılar yüklenemedi"; konsolda hata YOK, HTTP ≥ 400 YOK.
- Ağ izi: `GET /rest/v1/attendance_alerts?select=…,children(first_name,…),attendance_alert_rules(…),guardians(full_name,phone)` → **HTTP 300** (PostgREST `PGRST201` — birden çok ilişki, gömme belirsiz).
- Şema (`20260816100000_g24_uyari_sema.sql`): `attendance_alerts` → `children` için İKİ FK (`attendance_alerts_child_id_fkey` + bileşik `attendance_alerts_organization_id_child_id_fkey`), `attendance_alert_rules` için İKİ FK (`_rule_id_fkey` + bileşik `_organization_id_rule_id_fkey`). `guardians` tek FK (sorunsuz).
- Sorgu: `apps/web/src/features/attendance-alerts/api.ts:267-270` `ATTENDANCE_ALERT_DETAY_SELECT` (G24 Faz 5, `db35baf8`, 2026-08-15) ipucusuz gömme. Tüketiciler: `fetchAlertsDetay` (uyarı ekranı, 3 sekme) ve `fetchChildAlerts` (`routes/children/detail.tsx` devamsızlık bölümü).
- Hipotez testi: aynı sorgu `children!attendance_alerts_child_id_fkey(...)`, `attendance_alert_rules!attendance_alerts_rule_id_fkey(...)` ile → **HTTP 200** (yerel, kurucu JWT).
- Emsal: `features/data-export/paketler.ts:511` aynı tablo için ipucu kullanıyor.
- Yayılım taraması: `pg_constraint`'te aynı hedefe ≥ 2 FK olan 24 çift tarandı; frontend'de ipucusuz gömme yalnız bu iki satır. `main` aynı kodu + migration'ı taşır → canlıda da bozuk (e2e kapsamı yoktu; vitest istemciyi taklit eder).

## 1. Görevler

### A1 — İpucu düzeltmesi (`api.ts`)
- `ATTENDANCE_ALERT_DETAY_SELECT`: `children!attendance_alerts_child_id_fkey(first_name,last_name,class_id,classes(name),location_id,locations(name))`, `attendance_alert_rules!attendance_alerts_rule_id_fkey(esik_gun_sayisi,sayim_tipi,bildirim_tipi,location_id)`; `guardians(full_name,phone)` aynen. Yanıt anahtarları (`row.children`, `row.attendance_alert_rules`) DEĞİŞMEZ (PostgREST ipucuyla da tablo adını döndürür) → mapper, tipler, `AttendanceAlertDetayRow` aynen.
- `:222-225` yorumu güncellenir (bileşik FK → ipucu zorunlu; G94).
- `tests/features/attendance-alerts-api.test.ts`: `fetchAlertsDetay` ve `fetchChildAlerts` çağrılarında `select()` argümanının iki ipucunu içerdiğini pinleyen test (mock istemci `select` spy'ı); mevcut testler değişmez.

### A2 — E2E regresyon kapısı (`apps/web/e2e/uyarilar.spec.ts`, YENİ)
- Emsal: `e2e/saglik-kayit.spec.ts` (mazeret onayı akışı) + `helpers/kurulum.ts` (`yeniOkulKur`, `sinifEkle`, `cocukEkle`; servis rolü REST istemcisi).
- Fikstür (servis rolüyle): sınıf + çocuk (+ veli: `guardians` + `child_guardians`, ör. `cocukEkle` veli desteği varsa) → `attendance_alert_rules` satırı (`esik_gun_sayisi`, `sayim_tipi`, `bildirim_tipi`, `sablon_id` NOT NULL → okul kurulumunda varsayılan şablon tetikleyiciyle geliyorsa onu seç; gelmiyorsa `attendance_alert_templates` satırı ekle — migration `20260816100000` okunur) → `attendance_alerts` satırı (`donem`, `tetiklenme_tarihi`, `devamsizlik_gun_sayisi`, `kanal`, `durum='bekliyor'`, `alici_guardian_id`).
- Akış: kurucu girişi → `/attendance/alerts` → Bekleyen sekmesinde çocuk adı görünür (kapsayıcı `main`/liste içinde, `exact`); Gönderilen/Hatalı sekmeleri boş durum metni (hata metni DEĞİL — `ATTENDANCE_ALERT_METIN` hata başlığı `toHaveCount(0)`); `/children/:id` devamsızlık bölümünde aynı uyarı görünür.
- Locator kuralı: çıplak `page.getByText` YASAK (kapsayıcı ya da `exact: true`). E-posta `e2e+…@ornek.test` deseni (teardown regex).
- Sonnet bu spec'i koşar: `cd apps/web && npx playwright test --config=e2e/playwright.config.ts e2e/uyarilar.spec.ts` (preview 4173; `dist/` güncel — Fable build etti). Kırmızı-önce kanıtı: A1 ipuçları geçici olarak kaldırılıp spec koşulur → KIRMIZI ("yüklenemedi" görünür), geri alınır → YEŞİL.

### B1 — Eski yorum (`apps/web/e2e/platform-duyuru-realtime.spec.ts:128-131`)
- "`AdminTablo` aynı satırı hem tabloda hem md-altı kartta basar" → G93-G sözleşmesi (tek dal render; Desktop e2e'de yalnız tablo). Yalnız yorum; locator/iddia satırı DEĞİŞMEZ.

## 2. Kabul Ölçütleri

1. `grep -n "children!attendance_alerts_child_id_fkey\|attendance_alert_rules!attendance_alerts_rule_id_fkey" apps/web/src/features/attendance-alerts/api.ts` → 2 satır; ipucusuz `children(`/`attendance_alert_rules(` bu dosyada 0.
2. `attendance-alerts-api.test.ts` ipucu bekçisi yeşil; mevcut testler değişmeden yeşil; `routes/children/detail.tsx` ve `uyari-listesi.tsx` DEĞİŞMEDİ.
3. `e2e/uyarilar.spec.ts` yeşil (Sonnet + Opus koşusu); kırmızı-önce kanıtı raporda (ipucusuz → kırmızı).
4. `platform-duyuru-realtime.spec.ts` yalnız yorum diff'i; locator/iddia 0 değişiklik.
5. `npx tsc --noEmit` 0; `npx eslint` değişen dosyalar 0; `git diff --name-only` yalnız kapsam.
6. **Fable kapısı:** build/lint, tam vitest, `db reset → test db → e2e` (32 spec), tarayıcıyla `/attendance/alerts` yönetici oturumunda 300 yok / liste render.

## 3. Kapsam

`apps/web/src/features/attendance-alerts/api.ts`, `apps/web/tests/features/attendance-alerts-api.test.ts`, `apps/web/e2e/uyarilar.spec.ts` (yeni), `apps/web/e2e/helpers/kurulum.ts` (yalnız gerekiyorsa yeni yardımcı — mevcut fonksiyonlar değişmez), `apps/web/e2e/platform-duyuru-realtime.spec.ts` (yalnız yorum).

## 4. Yasaklar

Şema/migration değişikliği (bileşik FK'lar bilinçli — org izolasyonu); `routes/`, bileşen dosyaları, `messages.ts`; mevcut testleri gevşetmek; çıplak `getByText`; `npm run build`/`db reset`/commit (Sonnet).
