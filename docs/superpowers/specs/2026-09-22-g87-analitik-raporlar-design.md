# G87 — Analitik Raporlar (Envanter Rev. 2 C4 + C10 export tavanı) — Tasarım Spec'i

**Tarih:** 2026-09-22 · **Yol:** brainstorming **architectural** (yeni ekran + RPC seti + tablo + EF eylemi) · **Kaynak:** teknik-mimari §11.1 #33
(`/reports/analytics`, owner/admin, ⬜ v1.1), envanter Rev. 2 C4 ("+StatDelta; Duyurular Analitik sekmesi Yakında") ve C10 kalanı ("export tavanı
2 000 → raporlama paketi"). **Kullanıcı kararları (2026-09-22, AskUserQuestion):** rapor blokları **Yoklama + Öğrenci hareketi + İletişim + Finans/kura
özet kartları** · Duyurular Analitik sekmesi **gerçek okunma takibi** (yeni `announcement_reads`) · **Excel + platform export tavanı sunucuya** ·
yetki **yeni `analytics.view` izni** · platform export **xlsx (`npm:exceljs` EF bağımlılığı — kullanıcı onayı alındı)** · öğrenci serisi **bugünkü
dağılım + yeni kayıt serisi** (durum geçmişi tablosu YOK).

---

## 0. Kararlar (K)

| # | Karar | Gerekçe |
|---|---|---|
| K1 | **Toplama sunucuda, DEFINER RPC seti** (`analytics_*`), materialized view / cron YOK. | Okul ölçeği küçük (≤ 500 çocuk); anlık SQL toplama yeterli; `admin_trend_series` (G71) kalıbı hazır. RLS erişim kontrolü, RPC iş kuralı (CLAUDE.md). |
| K2 | **Yeni izin `analytics.view` = owner, admin.** `role_can` `create or replace` + `packages/shared/src/permissions.ts` + `permissions-bekci.test.ts` + teknik-mimari izin tablosu. | Kullanıcı kararı; ileride rol özelleştirmede ayrı açılıp kapanır. |
| K3 | **Dönem = `[p_from, p_to]` tarih aralığı; karşılaştırma = aynı uzunlukta hemen önceki aralık.** İstemci seçenekleri: Bu ay · Geçen ay · Son 3 ay · Eğitim yılı (cari, `organization_settings.current_academic_year`; Eylül 1 – Ağustos 31) · Özel (iki DatePicker). | StatDelta'nın anlamı tek kaynaktan; RPC yalnız aralık alır, önceki aralığı KENDİSİ türetir (`p_to - p_from + 1` gün geriye). |
| K4 | **Kampüs süzgeci** mevcut kalıp (`kampusFiltresi`/`kampusAnahtari`, `activeLocationId`; `p_location_id null` = tüm kampüsler). Kolon: `attendance.location_id`, `children.location_id`, `daily_reports.location_id`, `daily_bulletins.location_id`, `announcements.location_id`, `invoices.location_id`, `lotteries.location_id`; `messages` kampüssüz (süzülmez, not düşülür). | 17 okuma fonksiyonu aynı kuralı uygular (G20 Faz 5A). |
| K5 | **Katılım oranı = (present + late) / (present + late + excused + absent)**; işaretsiz gün payda dışıdır. Okul günü = hafta içi (Cmt/Paz hariç; resmî tatil takvimi YOK — not). | `summarizeAttendance` ile aynı sayım; tatil takvimi kapsam dışı (YAGNI). |
| K6 | **Öğrenci hareketi:** yeni kayıt serisi `children.enrollment_date` (aylık); durum/yaş grubu/kampüs dağılımı ve sınıf doluluk ANLIK (`classes.capacity` vs `children.class_id` aktif). "Ayrılan/mezun" serisi YOK (durum değişim tarihi tutulmuyor — kullanıcı kararı: tablo eklenmez). | Veri yok; sahte seri üretmek yanıltır. |
| K7 | **Günlük rapor yazma oranı** = yayımlanmış `daily_reports` / (aktif çocuk × okul günü). **Bülten okunma oranı** = `bulletin_reads` / (yayımlanmış bülten × hedef veli). **Hedef veli** = portal hesabı olan (`guardians.user_id not null`) ve o sınıfta/kampüste aktif çocuğu olan veli. | Portal hesabı olmayan veli okuyamaz; paydaya girmez. |
| K8 | **`announcement_reads` tablosu** (`bulletin_reads` ikizi): `organization_id, id, announcement_id → announcements(id) on delete cascade, guardian_user_id → auth.users(id) on delete cascade, read_at`, `unique (announcement_id, guardian_user_id)`. RLS AÇIK, **grant YOK** (kimse erişemez doğar; okuma/yazma yalnız DEFINER RPC) → `95_g40` "authenticated SELECT'siz tablolar" listesine EKLENİR. Yazma: `mark_announcements_read(p_organization_id, p_ids uuid[]) returns int` — yalnız parent; yalnız velinin GÖREBİLDİĞİ (yayımlanmış; `audience='all'` ya da `class_ids` ∩ velinin aktif çocuklarının `class_id`) duyurular; `on conflict do nothing`. Veli portalı Duyurular kartı liste yüklenince görünen id'leri TEK çağrıyla işaretler. **Duyuru hedef veli** = K7 kuralı (audience `all` → org'daki tüm portal hesaplı veliler; `classes` → `class_ids`teki aktif çocukların velileri; `staff` → veli yok, oran gösterilmez). | Gerçek okunma takibi kullanıcı kararı; bülten kalıbı kanıtlı. KVKK: veri = kim/ne zaman okudu (kişisel veri; `docs/audit/08-kvkk-envanteri` satırı + saklama: duyuru silinince cascade). |
| K9 | **Tahsilat oranı** = dönemde vadesi gelen faturaların (`invoices.due_date ∈ aralık`, status ≠ cancelled) tahsil edilen tutarı / toplam tutarı; gecikmiş = `status='overdue'` sayısı (anlık). **Kura kartı** = cari döneme (`defaultApplicationPeriod` kuralı: kura dönemi = cari + 1) ait `lotteries` satırı: başvuru (`applications` sayısı), kontenjan (`quota`), yerleşen (`lottery_results.outcome='placed'` benzeri — Sonnet-A mevcut `outcome` değerlerini `lottery_results` check kısıtından OKUR), durum. Kartlar `/finance/analytics` ve `/lottery/results`'a bağlanır; grafik kopyası YOK. | Finans grafikleri zaten var (Dalga 4). |
| K10 | **recharts ikinci izinli dosya:** `features/analytics/components/grafikler.tsx` (lazy rota chunk'ı — ilk yükleme bütçesi etkilenmez). Renk yardımcısı `finans-grafikler.tsx`ten `lib/grafik-renk.ts`e TAŞINIR (tek kaynak; finans dosyası import'u değişir, davranış aynı; `check:bundle` kanıtı). | "recharts YALNIZ finans-grafikler'de" kuralı bundle kanıtı içindi; lazy chunk aynı kanıtı korur. |
| K11 | **StatDelta** = `components/ui/stat-delta.tsx` (`Stat` üzerine `delta: { yuzde: number \| null, yon: 'artis' \| 'azalis' \| 'sabit' \| 'yok', etiket: string }` — ▲/▼ ikon + yüzde + "önceki döneme göre"; `iyiYon: 'artis' \| 'azalis'` → ton success/danger; `yok` → nötr "karşılaştırma yok"); `/dev/showcase` bölümü ZORUNLU; design-guard. | §9 (Badge 5 tone, semantic tone yalnız anlam). |
| K12 | **Her blok "Excel'e aktar"**: `lib/excel.ts` `xlsxIndir` (özet tablolar; PII yalnız "en çok devamsız" listesindeki çocuk adı — personelin zaten gördüğü veri; denetim kaydı YAZILMAZ, not). | Toplu satır değil, özet; tavan sorunu yok. |
| K13 | **Platform export sunucuya:** `platform-admin` EF yeni eylem `export` `{ liste: 'okullar' \| 'talepler' \| 'denetim', filtreler }` → service-role ile mevcut `admin_list_*` RPC'lerini sayfa sayfa toplar (**tavan 50 000**), `npm:exceljs@4.4.0` ile xlsx üretir, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` + `Content-Disposition` döner; **önce** `admin_log_export` (denetim yazılmadan dosya inmez — G60b K3 AYNEN; RPC'nin `satir_sayisi 0..2000` kısıtı `0..50000` yapılır — `create or replace`). Ortak oran sınırı (300/5 dk) aynen. İstemci `use-excel-aktar.ts` EF'e geçer (`fetch` + blob indirme; `supabase.functions.invoke` ikili yanıtı `Blob` olarak alır), `EXPORT_TAVAN` 50 000; üç ekran değişmez (hook sözleşmesi korunur). | Kullanıcı kararı (xlsx + yeni EF bağımlılığı). exceljs sürümü web ile AYNI (4.4.0). |
| K14 | **Ekran durumları:** her blok yükleniyor (Skeleton) / boş ("Bu dönemde veri yok") / hata (ortak hata katmanı) / yetkisiz (`UnauthorizedState`, sayfa düzeyi). | CLAUDE.md 4 durum. |
| K15 | **Nav:** yönetici ağacında `rol-ozetleri` kategorisi **"Raporlar"** adını alır ve `ANALITIK` (`/reports/analytics`, `BarChart3`, `analytics.view`) ilk öğe olur; `nav-items-ozet.test.ts` güncellenir. Öğretmen/muhasebe/veli ağaçlarına EKLENMEZ. | Kategori zaten "özet raporlar"; ikinci kategori açmak menüyü uzatır. |

## 1. Kapsam

**İçeride:** (T1) `/reports/analytics` sayfası — dönem + kampüs + dört blok (Yoklama · Öğrenci hareketi · İletişim · Finans/kura kartları), her
blokta StatDelta kartları + grafik + tablo + Excel; (T2) `analytics.view` izni; (T3) `announcement_reads` + `mark_announcements_read` + veli portalı
okundu yazımı; (T4) Duyurular ekranı **Analitik** sekmesi (duyuru başına okunma oranı + aylık yayın/hedef kitle grafiği); (T5) platform export
EF (`export`, xlsx, 50 000) + istemci hook geçişi; (T6) StatDelta bileşeni + showcase; (T7) pgTAP + vitest + e2e + doküman/envanter/hafıza.

**Dışarıda (K):** resmî tatil takvimi · çocuk durum geçmişi tablosu · veli portalında "okundu" rozeti (yalnız yazma) · öğretmen/muhasebe için
analitik · PDF çıktı · planlanmış e-posta raporu · anlık (Realtime) analitik · platform panelinde okul analitiği · `messages` kampüs süzgeci ·
personel izin analitiği.

## 2. Veri modeli ve SQL

### 2.1 Migration `20260924110000_g87_analytics.sql` (tek dosya; rollback yorumu başta)
1. `role_can`: `when 'analytics.view' then p_role in ('owner','admin')` (mevcut gövde `20260910100000` AYNEN + bir satır).
2. `announcement_reads` (K8) + RLS enable + policy YOK (kimse erişemez; DEFINER RPC'ler) + index `(organization_id, announcement_id)`.
3. `mark_announcements_read(p_organization_id uuid, p_ids uuid[]) returns int` DEFINER, `set search_path = public`: rol `parent` değilse `yetkisiz`;
   `p_ids` boş/`> 200` → `gecersiz_girdi`; görünür kümeyle kesişim (K8) → `insert … on conflict do nothing`; dönüş eklenen satır sayısı.
4. `analytics_attendance(p_org uuid, p_from date, p_to date, p_location_id uuid default null) returns jsonb` DEFINER; kapı
   `role_can(current_role(p_org),'analytics.view')` değilse `yetkisiz`; `p_to < p_from` ya da aralık > 400 gün → `gecersiz_girdi`. Dönüş:
   `{ ozet: {oran, onceki_oran, isaretli_gun, okul_gunu}, seri: [{gun, present, late, excused, absent, oran}], siniflar: [{class_id, name, oran, kayit}],
   devamsizlar: [{child_id, ad, absent, excused}] (en çok 10, absent desc), mazeret: {pending, approved, rejected} }`.
5. `analytics_children(…)` aynı imza: `{ ozet: {aktif, yeni_kayit, onceki_yeni_kayit}, yeni_kayit_seri: [{ay, sayi}], durum: {active, on_leave,
   graduated, left}, yas_grubu: [{age_group, sayi}], kampus: [{location_id, ad, sayi}], doluluk: [{class_id, name, capacity, mevcut}] }`
   (`class_id null` çocuklar `doluluk` dışında; `age_group` `classes.age_group` üzerinden, sınıfsız → `'sinifsiz'`).
6. `analytics_communication(…)`: `{ gunluk_rapor: {yazilan, beklenen, oran, onceki_oran}, bulten: {yayinlanan, okunma, hedef, oran, onceki_oran},
   mesaj_seri: [{hafta, sayi}], duyuru: {yayin, okunma_orani, onceki_orani} }` (K7; duyuru oranı K8 hedef kuralı).
7. `analytics_cards(…)`: `{ tahsilat: {faturalanan, tahsil, oran, onceki_oran, gecikmis}, kura: {lottery_id, period, title, status, basvuru, kontenjan,
   yerlesen} | null }` (K9).
8. `analytics_announcements(p_org, p_from, p_to, p_location_id)`: `{ duyurular: [{id, title, published_at, audience, hedef, okuyan, oran}] (published_at ∈
   aralık, en çok 200, yeni→eski), aylik: [{ay, all, classes, staff}] }` — kapı `analytics.view`.
9. `admin_log_export` `create or replace`: `satir_sayisi 0..50000`.
10. Her fonksiyon: üçlü revoke + `grant execute … to authenticated` (`mark_announcements_read` dâhil — parent authenticated'dır).

### 2.2 pgTAP
- `127_g87_analytics_a.sql` (Sonnet-A: izin + tablo + mark + attendance + children) ve `128_g87_analytics_b.sql` (Sonnet-B: communication +
  cards + announcements + admin_log_export) — toplam plan ≥ 40: `role_can('owner'/'admin','analytics.view')` doğru, teacher/accounting/parent yanlış · `announcement_reads`
  RLS açık + anon/authenticated SELECT/INSERT yok (`has_table_privilege`) · `mark_announcements_read`: parent ekler (dönüş 2), tekrar 0, görünmeyen
  duyuru (başka sınıf / yayımlanmamış / başka org) eklenmez, teacher → `yetkisiz`, `> 200` id → `gecersiz_girdi` · `analytics_attendance`: teacher
  `yetkisiz`; org izolasyonu; fikstürde 2 gün × 3 çocuk (present/late/absent/excused) → `ozet.oran` = beklenen; `seri` uzunluğu; sınıf satırı; `devamsizlar`
  sıralı; `mazeret` sayıları; `p_location_id` başka kampüsü dışlar; önceki dönem oranı (ikinci aralıkta farklı veri) · `analytics_children`: yeni kayıt
  serisi ay kırılımı; durum sayıları; doluluk `capacity/mevcut` · `analytics_communication`: günlük rapor oranı (yayımlanmamış sayılmaz); bülten
  okunma (hedef = portal hesaplı veli); duyuru okunma (`announcement_reads` fikstürü) · `analytics_cards`: tahsilat (partial/paid/cancelled),
  kura kartı (yoksa null) · `analytics_announcements`: satır + `hedef/okuyan/oran`, `staff` hedefi → `oran null` · `admin_log_export` 50 000 kabul,
  50 001 ret · ACL: anon hiçbir yeni fonksiyonu çalıştıramaz.
- `95_g40_grant_paritesi.sql`: liste + `announcement_reads`.
- `43_role_can.sql` (varsa) / `permissions-bekci.test.ts`: `analytics.view` satırı.

## 3. İstemci

### 3.1 Paylaşılan sözleşme — `packages/shared/src/analytics.ts` (zod)
RPC dönüşlerinin şemaları (`analyticsAttendanceSchema`, `…ChildrenSchema`, `…CommunicationSchema`, `…CardsSchema`, `…AnnouncementsSchema`),
tipler, `ANALITIK_DONEMLER = ['buAy','gecenAy','son3Ay','egitimYili','ozel'] as const`, saf `donemAraligi(secim, bugun: Date, cariYil: string): {from, to}`
ve `oncekiAralik({from,to})`, `yuzdeDelta(simdi: number|null, onceki: number|null): {yuzde, yon}`. Zod'lu; e2e spec'leri DEĞER olarak ithal etmez.

### 3.2 `features/analytics/`
- `api.ts` — `fetchAnalytics<T>(rpc, orgId, aralik, locationId)` + `analyticsKeys` (`['org', orgId, 'analytics', blok, from, to, kampus]`).
- `messages.ts` — `ANALYTICS_METIN` (başlıklar, dönem etiketleri, blok etiketleri, boş/hata/yetkisiz metinleri, Excel sayfa adları, delta metinleri).
- `donem.ts` — istemci seçici durumu (URL `?donem=&from=&to=`), `useCariYil` (G67) ile eğitim yılı aralığı.
- `use-analitik.ts` — dört `useQuery` (blok başına; `enabled: can('analytics.view') && Boolean(orgId)`), `keepPreviousData`.
- `components/`: `donem-secici.tsx` (Select + iki DatePicker), `yoklama-blogu.tsx`, `ogrenci-blogu.tsx`, `iletisim-blogu.tsx`, `kartlar-blogu.tsx`,
  `grafikler.tsx` (K10: `KatilimSerisi` AreaChart, `YeniKayitSerisi` BarChart, `MesajSerisi` BarChart, `DagilimCubugu` BarChart, `DuyuruAylik` BarChart —
  lazy `import()` ile bloklara), `excel-aktar-dugmesi.tsx` (`xlsxIndir`), `blok-kabugu.tsx` (başlık + Excel + 4 durum).
- `routes/reports/analytics.tsx` — `PageHeader` + `DonemSecici` + dört blok; `can('analytics.view')` değilse `UnauthorizedState`; lazy rota
  `/reports/analytics`; nav K15.
- `lib/grafik-renk.ts` — `finans-grafikler.tsx`ten taşınan `tokenRengi` (+ tema dinleyicisi) — finans dosyası bu modülü import eder.
- `components/ui/stat-delta.tsx` + `routes/dev/showcase/stat-delta-section.tsx` (K11).

### 3.3 Duyurular Analitik sekmesi
`routes/announcements/index.tsx` `sekme === 'analitik'` → `features/announcements/components/analitik-sekmesi.tsx` (dönem seçici ortak bileşen,
`analytics_announcements`, tablo: başlık · tarih · hedef kitle · hedef/okuyan · oran çubuğu; aylık grafik `DuyuruAylik`; Excel). `analytics.view` yoksa
sekme içinde `UnauthorizedState`. `ANNOUNCEMENTS_METIN.yakinda.analitik` kaldırılır (sekme gerçek).

### 3.4 Veli portalı
`features/parent-portal` Duyurular kartı: liste sorgusu başarıyla dolunca görünen `id`'ler `markAnnouncementsRead(orgId, ids)` ile TEK çağrı
(`useEffect`, id kümesi değişince; hata sessiz — okuma deneyimini bozmaz; test: çağrı bir kez, boş listede çağrı yok).

### 3.5 Platform export (K13)
- EF `supabase/functions/platform-admin/index.ts` `action === 'export'` → `export-xlsx.ts` (yeni modül; `npm:exceljs@4.4.0` lazy `import()`; sayfa
  sayfa RPC; 50 000 tavan; `admin_log_export` ÖNCE); yanıt ikili.
- `apps/web/src/features/platform-admin/use-excel-aktar.ts`: sayfa sayfa toplama + `xlsxIndir` yerine EF çağrısı + blob indirme (`lib/excel.ts`
  `workbookIndir`in indirme yardımcısı ya da `URL.createObjectURL`); `EXPORT_TAVAN = 50_000`; hook imzası ve üç ekran DEĞİŞMEZ; hata eşlemesi
  (`hiz_siniri` → retryAfterSec metni).
- `PLATFORM_ADMIN_METIN` tavan metni 50 000.

## 4. Test ve kabul

| Katman | Kanıt |
|---|---|
| pgTAP | 127 + 128 (toplam ≥ 40) + 95_g40 + permissions parite; `db reset` + `test db` 133 dosya PASS |
| vitest | `tests/shared/analytics.test.ts` (donemAraligi/oncekiAralik/yuzdeDelta/şemalar), `tests/shared/permissions-bekci.test.ts`, `tests/features/analytics/*.test.tsx` (hook + bloklar 4 durum), `tests/routes/reports-analytics.test.tsx` (yetkisiz/yükleniyor/boş/dolu + Excel çağrısı), `tests/routes/announcements-index.test.tsx` (+analitik sekmesi), `tests/features/parent-portal/*` (okundu çağrısı), `tests/components/stat-delta.test.tsx`, `tests/features/platform-admin/use-excel-aktar.test.ts` (EF çağrısı + tavan), `nav-items-ozet.test.ts`, `design-guard`, `e2e-import-zinciri-bekcisi` |
| deno | `npx -y deno@2.9.6 check` platform-admin (exceljs tipi) |
| e2e | `analitik.spec.ts` (kurucu: veri fikstürü → `/reports/analytics` → dört blok görünür → dönem değişimi → Excel indirme olayı), `duyuru-analitik.spec.ts` (veli portalında duyuruyu görür → yönetici Analitik sekmesinde okuyan 1/1), `platform-export.spec.ts` (platform yetkilisi Okullar › Excel'e aktar → `download` olayı, dosya adı `.xlsx`) |
| bundle | `check:bundle` ilk yükleme ≤ 260 KB (recharts lazy) |
| görsel | Opus DOM turu: dört blok, StatDelta yönleri, boş durum, koyu tema token'ları |

## 5. Dalgalar (plan bunları görev kartlarına çevirir)

| Dalga | İçerik | Ajanlar |
|---|---|---|
| A | Migration + pgTAP 127 + 95_g40 + `permissions.ts`/bekçi + teknik-mimari izin satırı (Fable) + `@shared/analytics` | Sonnet-A: SQL (role_can, tablo, mark, attendance, children) · Sonnet-B: SQL (communication, cards, announcements, admin_log_export) + pgTAP paylaşımı (dosya A'da; B kendi assert bloğunu ayrı dosya `128_g87_analytics_b.sql`) + `@shared/analytics` + `permissions.ts` |
| B | `/reports/analytics` UI: StatDelta + showcase, grafik-renk taşınması, grafikler, dört blok, dönem seçici, Excel, nav, rota, testler, e2e `analitik.spec.ts` | Sonnet-A: ui/stat-delta + showcase + `lib/grafik-renk` + `grafikler.tsx` + `donem-secici` + api/messages/donem/hook + shared testleri · Sonnet-B: dört blok + rota + nav + rota/blok testleri + e2e |
| C | Duyurular Analitik sekmesi + veli portalı okundu + e2e `duyuru-analitik.spec.ts` | Sonnet-A: analitik sekmesi + announcements testleri · Sonnet-B: veli portalı okundu + testleri + e2e |
| D | Platform export EF xlsx + istemci hook + testler + e2e `platform-export.spec.ts` | Sonnet-A: EF `export-xlsx.ts` + index.ts + deno check + `admin_log_export` pgTAP (A'da yazılmış migration satırı) · Sonnet-B: hook + metinler + vitest + e2e |

Her dalga: Opus kapısı (tsc/eslint/db reset+test db/hedefli vitest/build/e2e/mutasyon) → Fable: build + lint + bundle + TAM vitest + pgTAP + deno
+ e2e → commit'ler. Kapanış: rapor `docs/audit/87-analitik-raporlar.md`, teknik-mimari §11.1 #33 ✅ + §7.2 (announcement_reads, analytics RPC'leri,
izin) + §19, CLAUDE.md damga `20260924110000`, envanter C4 ✅ / C10 export ✅, KVKK envanteri satırı (`announcement_reads`), hafıza.

## 6. Riskler ve notlar
- **Performans:** `attendance(organization_id, date)` ve `daily_reports(organization_id, date)` indeksleri var mı — Sonnet-A `\di` ile bakar; yoksa
  migration'a `create index if not exists` eklenir (aralık ≤ 400 gün).
- **exceljs EF soğuk başlatma:** lazy `import()` yalnız `export` eyleminde; diğer eylemler etkilenmez. Deno `npm:` önbelleği CI'da `deno check` ile ısınır.
- **Realtime/Playwright indirme:** `page.waitForEvent('download')` kalıbı; blob indirme `a[download]` ile.
- **KVKK:** `announcement_reads` kişisel veri (veli kullanıcı kimliği + zaman); envanter satırı + veli veri paketine (G69) ekleme kapsam dışı (not).
- **Dönem sınırı 400 gün:** eğitim yılı 365 gün; özel aralık daha uzun seçilirse istemci kısar + uyarı metni.
