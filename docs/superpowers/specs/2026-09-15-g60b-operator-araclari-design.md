# G60b · Operatör Araçları — Tasarım Belgesi (spec)

**Tarih:** 2026-09-15 · **Durum:** kullanıcı onaylı tasarım (brainstorming 5 soru + 3 yaklaşım + 4 bölüm) ·
**Kaynak:** `docs/audit/61-platform-paneli-ap5.md` §5 (G60'ın plana almadığı ürün kalemleri) ·
**Üst belge:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 5 devamı ·
**Sonraki adım:** `writing-plans` → `fable-opus-sonnet` dalgaları.

## 0. Kapsam ve kararlar

Platform operatörüne dört araç eklenir. Kullanıcı kararları (2026-09-15):

| # | Karar | Seçim |
|---|---|---|
| K1 | Kapsam | (c): xlsx dışa aktarma + okul listesi sıralaması + paket AI limiti **+ global duyuru/bakım modu** |
| K2 | Duyuru/bakım davranışı | (b): platform şeridi **+ gerçek bakım kilidi** (DB düzeyinde yazma reddi) |
| K3 | Dışa aktarma KVKK | (a): Okullar/Talepler tam; Denetim'de yapan e-postası KALIR, **IP çıkarılır**; her dışa aktarma `platform.export` audit satırı |
| K4 | Sıralama kolonları | (a): okul adı · kayıt tarihi · abonelik bitişi (aboneliksizler sonda); keyset imleç; URL'de |
| K5 | Bakım/şerit ayrıntıları | (a): zamanlanmış pencere (bitiş zorunlu), platform admin + service_role muaf, şerit giriş sayfalarında da, bakım şeridi kapatılamaz, yayın/kaldırma aal2 |
| Y1 | Kilit mekanizması | (A): mevcut `destek_yazma_bekci()` / `destek_yazma_engelli()` gövdelerine dal — yeni trigger YOK |
| Y2 | Şerit veri yolu | (A): kimliksiz DEFINER RPC + 60 sn yenileme; Realtime YOK |
| Y3 | Dışa aktarma | (A): istemci xlsx (`lib/excel.ts`), imleçli RPC döngüsü, tavan 2 000 satır, `admin_log_export` audit |

**Kapsam DIŞI (ayrı paket):** panelden okul açma · plan ekleme/silme · denetimde aktör filtresi/gruplama · 2 saat oturum
tavanında soğuma · trend/kohort/Sentry oranı · okul tarafında geçmiş destek oturumu · Sistem kartı ayrı ekran ·
guardian/teacher yollarının org-askı kilidine genişletilmesi (paket L) · toplu seçim.

## 1. Veri modeli

### 1.1 `platform_announcements` (YENİ; platform tablosu, `organization_id` YOK)

| Kolon | Tip | Kısıt |
|---|---|---|
| `id` | `uuid` | pk, `gen_random_uuid()` |
| `baslik` | `text` | not null, `char_length between 1 and 120` |
| `metin` | `text` | not null, `char_length between 1 and 1000` |
| `tur` | `text` | not null, `check tur in ('bilgi','uyari','bakim')` |
| `hedef` | `text` | not null, `check hedef in ('tumu','personel','veli')` |
| `baslangic` | `timestamptz` | not null |
| `bitis` | `timestamptz` | null serbest; `check (bitis is null or bitis > baslangic)`; `check (tur <> 'bakim' or (bitis is not null and bitis <= baslangic + interval '72 hours'))` — 72 sa sınırı YALNIZ bakım türü için; bilgi/uyarı istenen süre kadar |
| `yayinda` | `boolean` | not null default true |
| `created_by`, `updated_by` | `uuid` | `references auth.users(id) on delete set null` |
| `created_at`, `updated_at` | `timestamptz` | not null default now(); `updated_at` trigger (repo `set_updated_at` emsali varsa o, yoksa RPC'de elle) |

- İndeks: `platform_announcements_aktif_idx on (baslangic, bitis) where yayinda`.
- RLS AÇIK; **hiçbir role tablo grant'i YOK** (G40 grant modeli — "kimse erişemez" doğar). Tüm erişim DEFINER RPC.
- G38 bekçi trigger'ı bu tabloya da bağlanır (`create trigger destek_yazma_bekci … for each statement`) — konvansiyon;
  bakımda platform admin muaf olduğundan düzenleme sürer.
- Rollback yorumu migration başında (drop trigger/table/function/index sırası).

### 1.2 `plans.ai_daily_limit`

Kolon VAR (`20260805100000`); `null` = AI özelliği kapalı (fail-closed). Bu spec kolonu değiştirmez; `admin_update_plan`
imzasına parametre ekler (§2.6).

## 2. RPC sözleşmeleri

Hepsi `security definer set search_path = public`, üçlü revoke (`public, anon, authenticated`) + açık grant. Platform
bayrağı kapısı: `coalesce((select is_platform_admin from profiles where id = auth.uid()), false)` → `yetkisiz`.
aal2 kapısı: G43 `admin_set_org_status` emsali (`mfa_gerekli`). Kapı sırası: bayrak → aal2 → girdi → iş.

### 2.1 `get_active_platform_announcements(p_hedef text default 'tumu') returns table(id uuid, baslik text, metin text, tur text, hedef text, baslangic timestamptz, bitis timestamptz)`
- Grant: `anon, authenticated`. Girdi: `p_hedef in ('tumu','personel','veli')`, aksi `gecersiz_girdi`.
- Süzgeç: `yayinda and baslangic <= now() and (bitis is null or bitis > now()) and (hedef = 'tumu' or hedef = p_hedef)`.
  `p_hedef = 'tumu'` (giriş sayfası) yalnız `hedef = 'tumu'` satırlarını döner.
- Sıralama: `case tur when 'bakim' then 0 when 'uyari' then 1 else 2 end, baslangic desc`; `limit 10`.
- Kişisel veri yok; `created_by` dönmez. `stable`.

### 2.2 `admin_list_platform_announcements(p jsonb) returns table(…tüm kolonlar + created_by_email text)`
- Bayrak kapısı. `p.durum in ('aktif','planli','gecmis','tumu')` (varsayılan `aktif`): aktif = yayında ∧ pencere içi;
  planlı = yayında ∧ `baslangic > now()`; geçmiş = `not yayinda or bitis <= now()`.
- Keyset: `order by baslangic desc, id desc`, `limit 51`; imleç `p.imlec_ts` + `p.imlec_id` (cast-sarma → `gecersiz_girdi`).
- `created_by_email` `auth.users` join (platform tarafı; okul görmez).

### 2.3 `admin_save_platform_announcement(p jsonb) returns uuid`
- Bayrak → aal2 → doğrulama: `baslik`/`metin` uzunluk, `tur`/`hedef` küme, `baslangic` timestamptz, `bitis` kuralı
  (§1.1 kısıtlarıyla aynı; DB kısıtı ikinci savunma), `id` verilmişse var olmalı (`bulunamadi`).
- `id` yok → insert (`created_by = auth.uid()`); var → update (`updated_by`, `updated_at`). Yayından kaldırılmış satır
  düzenlenemez (`gecersiz_durum`).
- Audit: `platform.announcement_published` (`organization_id null`, `entity_type 'platform_announcement'`,
  `entity_id`, `diff {tur, hedef, baslangic, bitis, guncelleme: bool}`).

### 2.4 `admin_unpublish_platform_announcement(p_id uuid) returns void`
- Bayrak → aal2 → `bulunamadi` / zaten kaldırılmış `gecersiz_durum`. `yayinda = false`, `bitis = least(bitis, now())`
  (bakım erken biter). Audit `platform.announcement_unpublished`.

### 2.5 `admin_log_export(p jsonb) returns void`
- Bayrak kapısı (aal2 YOK — okuma eylemi). `p.liste in ('okullar','talepler','denetim')`, `p.satir_sayisi int 0..2000`,
  `p.filtre jsonb` (≤ 1 KB). Yalnız audit yazar: `platform.export`, `organization_id null`, `entity_type = p.liste`,
  `diff {filtre, satir_sayisi}`.

### 2.6 `admin_update_plan(p_code text, p_price_monthly numeric, p_max_children int, p_max_staff int, p_features jsonb, p_ai_daily_limit int)`
- Eski 5-param imza **drop**, yeni 6-param **create** (overload YASAK, 42725 dersi). Gövde aynen + `ai_daily_limit`
  doğrulaması (`null` ya da `0..10000`, aksi `gecersiz_girdi`) ve set. Audit `plan.catalog_updated` diff'ine
  `ai_daily_limit` eklenir.
- Çağıranlar güncellenir: EF `platform-admin` `update_plan` action (`aiDailyLimit` gövde alanı, `null` serbest), pgTAP
  87/92 çağrıları, `plans.tsx`/`plan-duzenle-dialog.tsx`.

### 2.7 `admin_search_organizations(p jsonb)` (mevcut, **create or replace**, imza aynı)
- Yeni anahtarlar: `sirala in ('ad','olusturulma','abonelik_bitis')` (varsayılan `olusturulma`), `yon in ('asc','desc')`
  (varsayılan `desc`). Bilinmeyen değer `gecersiz_girdi`.
- İmleç: `imlec_deger text` + `imlec_id uuid` (ikisi birlikte; cast-sarma). Sıralama anahtarı:
  - `ad`: `translate(name,'İIı','iIi')` metin; `(anahtar, id)` satır karşılaştırması yön'e göre `<`/`>`.
  - `olusturulma`: `created_at` (bugünkü davranış; `imlec_ts` eski anahtarı geriye uyumlu okunur).
  - `abonelik_bitis`: aboneliksizler her yönde SONDA — `asc` için anahtar `coalesce(current_period_end,
    'infinity'::timestamptz)`, `desc` için `coalesce(current_period_end, '-infinity'::timestamptz)`; tek anahtar + `id`
    ikincil, keyset satır karşılaştırması aynı anahtarla.
- Dönüş tablosu ve `staff_count` sözleşmesi DEĞİŞMEZ; `limit 51` kalır.

### 2.8 Bekçi fonksiyonları (mevcut, **create or replace**)
- `destek_yazma_bekci()`: `if v_uid is null then return null` satırından SONRA, destek oturumu sorgusundan ÖNCE:
  ```sql
  if exists (select 1 from platform_announcements a
              where a.yayinda and a.tur = 'bakim' and a.baslangic <= now() and a.bitis > now())
     and not coalesce((select p.is_platform_admin from profiles p where p.id = v_uid), false) then
    raise exception 'bakim_modu';
  end if;
  ```
- `destek_yazma_engelli()`: aynı koşulda `return true` (storage restrictive policy'ler yüklemeyi keser).
- Bekçisiz tablolar (`audit_log`, `support_sessions`, `support_tickets`, `support_messages`) bakımda YAZILABİLİR —
  destek yazışması ve denetim sürer (bilinçli).
- `pg_temp` search_path korunur; `profiles` okuması NULL-güvenli.

### 2.9 Audit kataloğu
Üç yeni anahtar tek dalgada dört yerde: `packages/shared/src/audit-actions.ts` (+ `AuditAction` tipi tüketicileri:
`features/audit/etiketler.ts`, `features/reminders/messages.ts` gibi `Record<AuditAction,string>` haritaları) ·
`admin_audit_actions()` SQL listesi (`20260901160000:207` sonrası yeni migration) · `teknik-mimari.md` §7.2c katalog ·
`audit-katalog-dokuman-paritesi.test.ts` + `platform-audit-actions.test.ts`.

## 3. Ekranlar

### 3.1 Platform şeridi — `components/layout/platform-duyuru-seridi.tsx` (YENİ)
- Prop `hedef: 'personel' | 'veli' | 'platform' | 'giris'`; RPC çağrısı `p_hedef` eşlemesi: personel→`personel`,
  veli→`veli`, platform→`tumu`, giriş→`tumu`.
- `useQuery` anahtarı `['platform-duyuru', hedef]`, `refetchInterval 60_000`, `retry 0`; hata → sessiz (şerit yok).
- Görünüm: `destek-oturumu-seridi` dili; tür → tone (bilgi nötr · uyarı `warning` · bakım `danger`); `role="status"`
  (bakım için `role="alert"`); başlık kalın + metin; sağda "Kapat" (yalnız bilgi/uyarı; `localStorage`
  `anaokulu.duyuru-kapatildi:<id>`; try/catch). Bakım kapatılamaz.
- Birden çok aktif: bakım en üstte; en fazla 2 şerit + "N duyuru daha" metni (tıklayınca hepsi açılır).
- Bağlantı noktaları: `AppShell` (rol `parent` → `veli`, diğer → `personel`), `AdminShell` (`platform`),
  `auth-split-layout` (giriş sayfaları, `giris`). Sözlük: yeni `PLATFORM_DUYURU_METIN` (`components/layout/messages.ts`
  ya da `features/platform-duyuru/messages.ts`); gömülü literal YOK.

### 3.2 `/admin/announcements` — "Duyurular" (YENİ rota, Sistem grubu, ikon `Megaphone`)
- `AdminTablo`+`AdminKart`: Başlık · Tür (accent pill, kategori — semantic tone almaz) · Hedef · Başlangıç–Bitiş ·
  Durum (`Badge`: aktif success / planlı info / bitti nötr / kaldırıldı nötr) · İşlem (Düzenle, Yayından kaldır).
- `?durum=` URL sekmeleri (aktif/planlı/geçmiş/tümü; `requests.tsx` kalıbı), "Daha fazla" `isPlaceholderData` sigortası.
- "Yeni duyuru" → `Dialog` + zod form: başlık, metin (textarea), tür (Select), hedef (Select), başlangıç (DatePicker +
  saat), bitiş (bakım için zorunlu; ≤ 72 sa doğrulaması istemcide de). Düzenle aynı diyalog. Yayından kaldır →
  `ConfirmDialog` (bakım için "Bakımı şimdi bitir").
- aal2 hatası mevcut `mfa_gerekli` toast/yönlendirme kalıbı; `yetkisizSayfa` sarmalı; 4 durum.
- `platformAdminKeys.duyurular(filtre)` `['platform-admin','veri','duyurular',filtre]`; mutasyon sonrası `veri()` kökü.

### 3.3 Dışa aktarma — `features/platform-admin/use-excel-aktar.ts` (YENİ hook) + üç ekranda düğme
- Düğme: başlık sağında "Excel'e aktar" (`Download` ikonu, `secondary`), `loading` durumu; ilerleme metni "N satır…".
- Akış: mevcut filtreyle RPC'yi imleçle döngüde çeker (Okullar `admin_search_organizations` · Talepler
  `admin_search_subscription_requests` · Denetim `admin_list_audit`); tavan **2 000** satır (aşılırsa toast "İlk 2 000
  satır aktarıldı, filtreyi daraltın"); `xlsxIndir({dosyaAdiGovdesi, sayfaAdi, baslikSatirlari: [liste adı, filtre
  özeti, tarih], kolonlar, satirlar})`; ardından `admin_log_export` (başarısızsa toast, dosya yine iner — audit
  best-effort DEĞİL: log önce denenir, hata verirse dışa aktarma iptal — K3 ruhu: kayıtsız export yok).
- Kolonlar — Okullar: Ad · Durum · Plan · Abonelik durumu · Abonelik bitişi · Personel sayısı · Çocuk sayısı · Kayıt
  tarihi. Talepler: Okul · Tür · Hedef paket · Okul notu · Durum · Tarih · Sonuç notu. Denetim: Tarih · Okul · İşlem
  (etiket) · Yapan e-posta · Kayıt türü — **IP YOK**.
- Kolon başlıkları/etiketler `PLATFORM_ADMIN_METIN.disaAktar.*`.

### 3.4 Okul listesi sıralama — `routes/admin/organizations/index.tsx`
- Tablo başlıkları Ad / Kayıt tarihi / Abonelik bitişi tıklanabilir (`<button>` → `components/ui` Button `ghost`;
  `aria-sort` ascending/descending/none); aynı kolona ikinci tıklama yönü çevirir.
- URL `?sirala=&yon=` (`?arama=&durum=` ile birlikte korunur); değişince `ekSatirlar` sıfırlanır (mevcut `filtreAnahtari`
  kalıbı). Kart görünümünde (md-altı) küçük Select "Sırala".
- API: `organizations-arama.ts` filtre tipine `sirala`, `yon`; imleç `{deger, id}`.

### 3.5 Paket AI limiti
- `plan-duzenle-dialog.tsx`: alan "Günlük AI istek limiti" (boş = kapalı; 0–10 000; zod). `/admin/plans` listesinde kolon
  ("Kapalı" / N). Okul detayı Özet plan kartında satır "AI: N istek/gün" (`eslesenPlan.aiDailyLimit`; kapalıysa
  "AI kapalı"). `api/plans.ts` projeksiyonuna `ai_daily_limit`.

## 4. Test

- **pgTAP `110_g60b_operator_araclari.sql`:** (a) `get_active_platform_announcements`: anon yalnız yayında+pencere içi;
  hedef süzgeci; planlı/kaldırılmış görünmez; PII kolonu yok (kolon listesi). (b) `admin_save/unpublish`: bayraksız
  `yetkisiz`, aal1 `mfa_gerekli`, bozuk tür/hedef/uzunluk `gecersiz_girdi`, bakım bitişsiz `gecersiz_girdi`, bakımda 72 sa üstü
  `gecersiz_girdi` (bilgi türünde 7 gün geçerli), kaldırılmış düzenleme `gecersiz_durum`, audit satırları. (c) Bekçi: bakım penceresinde personel
  `insert into announcements` (okul tablosu) → `bakim_modu`; platform admin aynı yazma geçer; pencere dışı geçer;
  `support_messages` yazımı geçer; `destek_yazma_engelli()` bakımda `true`. (d) `admin_log_export`: audit satırı +
  bozuk liste `gecersiz_girdi`. (e) `admin_search_organizations`: 3 sıralama × 2 yön — sayfa 1 son satır ile sayfa 2
  ilk satır sıralama tutarlı; `abonelik_bitis` aboneliksiz sonda; bilinmeyen `sirala` `gecersiz_girdi`; eski `imlec_ts`
  geriye uyumlu. (f) `admin_update_plan` 6-param var, 5-param YOK (`has_function` negatifi); `ai_daily_limit` 10 001 →
  `gecersiz_girdi`. (g) `95_g40_grant_paritesi` yeşil (yeni tablo grant'siz, fonksiyonlar üçlü revoke).
- **Vitest:** `platform-duyuru-seridi.test.tsx` (3 tür, kapatma + localStorage, bakım kapatılamaz, hedef eşlemesi,
  hata → boş, poll aralığı); `admin-announcements.test.tsx` (4 durum, `?durum=` URL, form doğrulama, bakım bitiş
  zorunluluğu, aal2 toast, yayından kaldır onayı); `use-excel-aktar.test.ts` (döngü, tavan, `xlsxIndir` çağrısı, log
  önce/dosya sonra, log hatası → iptal); `admin-organizations.test.tsx` (+ sıralama: URL ↔ `aria-sort`, yön çevirme,
  imleç sıfırlama, kart Select); `admin-plans.test.tsx` + `plan-duzenle-dialog` (AI limiti alanı, doğrulama, RPC
  parametresi); `admin-org-detail.test.tsx` (+ AI satırı); bekçiler: `platform-audit-actions.test.ts` (3 anahtar),
  §7.2c parite testi, UI_METIN, design-guard, kart-başlığı paritesi, `migration-not-in-guard`.
- **EF:** `npx -y deno@2 check supabase/functions/platform-admin/index.ts`; `update_plan` `aiDailyLimit` doğrulaması.
- **Görsel tur (Fable):** şerit 3 tür × giriş/okul/veli/admin × 375/1280 × iki tema; bakımda yazma denemesi toast;
  duyurular ekranı 4 durum; export dosyası açılır, kolonlar/IP yokluğu kontrol; sıralama tıklama + URL.

## 5. Güvenlik ve KVKK

- Tabloya grant yok; yalnız DEFINER RPC. Yayın/kaldırma aal2 (kiracı erişimini değiştirir — G43 STRICT ölçütü).
- Anon RPC kişisel veri taşımaz (yalnız başlık/metin/tür/hedef/pencere). Operatör metinlerinde kişisel veri
  yazılmaması yönetim ekranı yardım metniyle hatırlatılır.
- Bakım kilidi DB katmanında; EF `serviceClient` yazmaları (cron/sistem) muaf, `userClient` yazmaları reddedilir.
- Dışa aktarma: IP yok (Denetim); her export `platform.export` audit satırı (org-NULL, okul görmez — G26 D2 ile
  tutarlı); log yazılamazsa dosya inmez.
- `not in (select …)` yok; yeni migration damgası `20260913100000`'dan büyük (`20260914100000` ve devamı);
  `create or replace` yalnız imzası aynı fonksiyonlarda; `admin_update_plan` drop+create.

## 6. Kapsam dışı / bilinçli sınırlar

- Bakım penceresinde açık sekmedeki formlar önceden kilitlenmez; yazma anında `bakim_modu` toast'ı (şerit zaten uyarır).
- Duyuru metni düz metindir (Markdown/bağlantı yok).
- Export tavanı 2 000 satır; daha büyük ihtiyaç raporlama paketine (v1.1).
- Realtime yok; şerit en geç 60 sn'de görünür.
- Planlı bakım için otomatik e-posta/SMS bildirimi yok (Resend 🔒 kullanıcı adımı).

## 7. Uygulama sırası (writing-plans için öneri)

A — veri/RPC/bekçi (migration `20260914100000`, pgTAP 110, audit kataloğu 4 yer, EF `update_plan`) ·
B — şerit + Duyurular ekranı (rota, nav, sözlük, testler) · C — dışa aktarma hook + 3 düğme · D — sıralama + paket AI
limiti · E — Fable görsel tur · F — docs (rapor 62, teknik-mimari §7.2t yeni bölüm, §19, CLAUDE.md damga, yol haritası).
