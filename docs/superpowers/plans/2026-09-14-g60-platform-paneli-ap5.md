# G60 · Platform Paneli AP5 (Yol haritası Faz 5) — Uygulama Planı

> **Ajan çalışanlar için:** Bu plan `fable-opus-sonnet` iş akışıyla (CLAUDE.md Orkestrasyon)
> dalga dalga koşulur. Her dalga tek bir Workflow çağrısıdır: Opus böler → Sonnet-A ‖ Sonnet-B
> yazar → Opus denetler. SDD skill'inin kendi ajan dağıtımı KULLANILMAZ. Dalga D yalnız Fable'ın
> görsel doğrulama turudur (kod yazılmaz); Dalga E yalnız Fable'ın doküman kapanışıdır.

**Amaç:** Yol haritası Faz 5'in (G60 · Platform paneli AP5) havuzunu kapatmak. Havuz üç kaynaktan
gelir: `docs/audit/38` §6(f), `docs/audit/39` §6(f), `docs/audit/43` §6-§7 + hafıza "kalan devirler".
Fable 2026-09-14'te havuzun **her kalemini bugünkü koda karşı grep ile doğruladı**: 7 kalem BAYAT
(zaten kapanmış), 24 kalem AÇIK ve kod ölçeğinde (bu plan), 12 kalem ÜRÜN KARARI ister (spec
gerektirir — bu plana GİRMEZ, §"Kapsam dışı" tablosu). Yol haritasının "A doğruluk · B operatör ·
C test/kod" üçlüsü korunur; B'nin ürün-karar kalemleri ayrıldığı için B "operatör küçükleri +
mobil kart" olarak daraldı.

**Mimari:** Tek migration (`admin_start_support_session` kapatma döngüsü org-kapsamlı ve
admin-bağımsız · `subscription_requests` bileşik indeksi · 6 destek RPC'sinden `service_role`
EXECUTE'unun geri alınması — D3). RPC sözleşmeleri DEĞİŞMEZ; yeni RPC YOK; yeni Edge Function YOK;
yeni `components/ui/` bileşeni YOK; yeni bağımlılık YOK. İstemci tarafı iş `features/platform-admin`
+ `routes/admin` içinde: mevcut `AdminTablo`/`AdminKart` kalıbının 6 tabloya genişletilmesi, URL
durumu (`?durum=`/`?sekme=`), "Daha fazla" sigortası, Genel Bakış talep kartının arama RPC'sine
taşınması, `detail.tsx` eylemlerinin alt bileşene çıkarılması. Üç yeni vitest bekçisi (SQL sabiti
paritesi ×2, yaprak modül genel kapısı) + bir pgTAP dosyası + bir ölçüm betiği.

**Teknoloji:** React 19 + TanStack Query v5 + react-router + Radix/cva `components/ui/` ·
PostgreSQL/PL-pgSQL + pgTAP · Vitest + Testing Library · Deno (`deno check`) · Playwright MCP
(yalnız Dalga D).

**Spec/kaynak:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` §"Faz 5 — G60" ·
`docs/superpowers/specs/2026-08-26-platform-admin-panel-ap4-design.md` §10 (bilinen uçlar) ·
`docs/audit/38-destek-oturumu.md` §6(f) · `docs/audit/39-denetim-kullanim.md` §6(f) ·
`docs/audit/43-platform-admin-denetimi.md` §6-§7 · `teknik-mimari.md` §7.2p (3279-3475),
§7.2q (3476-3609), §10.3 (`YetkisizTamSayfa`).

## Küresel kısıtlar (CLAUDE.md + spec, her görev için örtük)

- Yeni migration damgası `20260912120000`'dan BÜYÜK. Bu planda ayrılan tek damga:
  **`20260913100000_g60_platform_ap5.sql`** (Dalga A). Kapanışta CLAUDE.md damga notu bu değere
  güncellenir.
- Fonksiyon yeniden tanımlayan HER migration üçlü revoke yazar (`revoke all on function … from
  public, anon, authenticated;`) + açık `grant execute … to authenticated;`. **`create or replace`
  imza DEĞİŞTİRMEZ**; imza değişecekse `drop function … ; create function …` (G43 42725 dersi —
  `20260901150000_g43_oturum_kasasi.sql` emsali). Bu planda imza değişimi YOKTUR.
- **`NOT IN (select …)` YASAK** (`apps/web/tests/migration-not-in-guard.test.ts` `20260908100000`
  sonrası her migration'ı tarar). `admin_start_support_session` gövdesi yeniden yazılırken mevcut
  `not in` kullanımı varsa `not exists`'e çevrilir (`20260909100000_g57_log_data_export_not_exists.sql:56-62`).
- Grant modeli KAPALI (G40): yeni indeks/fonksiyon için hak açıkça yazılır; `service_role`
  daraltması `95_g40_grant_paritesi.sql`'i KIRMAMALI (`supabase test db` tamamı yeşil).
- Arayüz metni yalnız `PLATFORM_ADMIN_METIN` kataloğundan (`features/platform-admin/messages.ts`);
  ham `<button>`/`<input>` yok; ham hex/`dark:`/rastgele ölçü yok; yeni `components/ui/` bileşeni
  açılmaz; kart başlığı kuralı `kart-basligi-paritesi.test.ts` ile zorlanır (platform-admin
  dizinleri zaten glob'da).
- Radix `Tabs`'ta `defaultValue` ile `value` BİRLİKTE verilmez (kontrollü/kontrolsüz karışımı);
  URL'ye bağlanınca `value` + `onValueChange`.
- react-router 8.3'te `setSearchParams`'ın fonksiyonel formu BAYAT (G43 P2 dersi) — ya
  `requests.tsx:158-173` kalıbı (senkron tıklama, `new URLSearchParams(searchParams)` kopyası) ya
  `organizations/index.tsx`'in `searchParamsRef` kalıbı.
- `admin_search_subscription_requests(p jsonb)` yalnız `durum · organization_id · imlec_ts ·
  imlec_id` anahtarlarını tanır — **`limit` anahtarı YOKTUR, uydurulmaz**; Genel Bakış kartı 5
  satırı istemcide `slice(0, 5)` ile alır (bugünkü davranış AYNEN).
- Sonnet'ler `npm run build` KOŞMAZ; yalnız `tsc --noEmit`, hedefli `vitest run <dosya>`,
  `npx -y supabase@2.116.0 db reset` + `npx -y supabase@2.116.0 test db`. Docker kapalıysa
  `%LOCALAPPDATA%\Programs\DockerDesktop\Docker Desktop.exe` başlatılır, `supabase_db_anaokulu`
  hazır olana dek beklenir. WinNAT port aralığı Supabase portlarını kapatmışsa 🔒 kullanıcı
  (`net stop winnat` / `net start winnat`, yönetici).
- Commit yalnız Fable atar; tip `feat|fix|docs|test|refactor|chore`, gövde Türkçe, trailer
  `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`. Push YOK. Her dalga TEMİZ çalışma
  ağacında başlar (başlangıç == bitiş ölçütü). Sahiplik kanıtı: `git diff --stat -- <kendi dosyaları>`.
- Opus'un düşük bulguları da bir sonraki dalgaya taşınır (kullanıcı kararı 2026-09-14).

---

## Onay gereken kararlar (Fable önerisi kalın — **kullanıcı 2026-09-14: "Hepsi öneri gibi" → D1-D9 kalın seçenekler ONAYLANDI**)

| # | Konu | Seçenekler | Öneri |
|---|---|---|---|
| D1 | A1 — "abonelik var / plan var" ölçütü üç yerde farklı: Genel Bakış `aktifAbonelik` = `status='active' and current_period_end>now()` (`20260901170000:42`), Kullanım sekmesi `plan_var` = `status in ('trialing','active')` (`20260828240000:60`), Özet sekmesi `eslesenPlan` = plan KAYDI eşleşti (`detail.tsx:379`) | (a) **Belgeleyerek kapat:** üç ölçüt üç farklı soruya cevap verir (gelir / kota / plan kartı); `teknik-mimari.md` §7.2q'ya "ölçüt tablosu" notu, kod değişmez · (b) tek ölçüt: Özet ve Kullanım `trialing\|active`'e, Genel Bakış KPI'ı korunur (detail.tsx + kullanim-sekmesi + test) | **(a)** — spec §10 zaten "bilinen uç" diyor; (b) trial okulun Özet'te limit göstermesini değiştirir (görünür ürün davranışı), bu turda gerekçe yok |
| D2 | A4 — org-uidx 5 dk cron penceresi | (a) **`admin_start_support_session` kapatma döngüsü hedef org'un SÜRESİ DOLMUŞ tüm açık satırlarını kapatır** (admin-bağımsız; kendi satırı bugünkü biçim, başkasının satırı cron biçimi `actor_id null`) · (b) kabul, dokunma (yalnız UX gecikmesi) | **(a)** — tek migration, pgTAP pozitif+negatif; veri/güvenlik etkisi yok, `cakisma` yanlış pozitifi biter. **D2-a′ (kullanıcı onayı 2026-09-14, G60-A Opus orta bulgusu):** döngü `where (s.organization_id = v_org or s.admin_id = auth.uid())` — org-kapsamı EKLENİR, kendi-satır self-heal yolu (`aktif_admin_idx`) KORUNUR; aksi hâlde kendi süresi dolmuş satırı başka okulda olan operatör yanıltıcı `cakisma` alıyordu |
| D3 | 6 destek RPC'sinin `service_role` EXECUTE hakkı (`20260828170000:287-307`; tek çağıran EF `userClient`) | (a) **revoke from service_role** (G40 dar duruş; `support_tickets` SELECT grant'i `:312` DOKUNULMAZ — G37 ruling) · (b) bırak | **(a)** — Opus `grep -rn "admin_(list\|get\|reply\|close\|set_support_priority\|mark_support_ticket_read)" supabase/functions` ile hepsinin `userClient` üstünden gittiğini KANITLAR; değilse (b)'ye düşülür |
| D4 | `TABLO_HUCRE` ölü export (`admin-tablo.tsx:6`) | (a) **tüket:** 3 liste ekranının `<td>` sınıfları bu sabitle DEĞİŞTİRİLİR (kopya dize varsa) · (b) sil (kod silme → kullanıcı onayı) | **(a)** — Opus önce `grep -c "h-11 px-4 text-body text-natural-text" routes/admin` ile kopya sayısını ölçer; 0 ise (b) uygulanır (bu onay o durumu da kapsar) |
| D5 | Mobil kart genişletmesi kapsamı (43 §6 "6 tablo yatay kaydırmada" — P4 3'ünü kapattı) | (a) **kalan 6 tablo:** `sessions.tsx` ×2 (aktif/geçmiş, 15 `<th>`), `detail.tsx` ×3 (Personel/Davetler/İşlem Geçmişi, 18 `<th>`), `audit-listesi.tsx` ×1 (7 `<th>`) → `AdminTablo`+`AdminKart` · (b) yalnız sessions + detail · (c) yok | **(a)** — kalıp hazır, her tablo `kartlar` prop'uyla md-altı kart alır; Dalga D 375 px'te doğrular |
| D6 | Dalga D görsel tur | (a) **Fable, Playwright MCP, yerel yığın** (platform admin hesabı + MFA, 1440/1280/375 × açık/koyu; bulgular rapora, düzeltme ayrı karar) · (b) 🔒 kullanıcı turlar | **(a)**; yerel MFA/giriş sorun çıkarırsa (b) + rapora "🔒 açık" |
| D7 | Ürün-karar kalemleri (§"Kapsam dışı" tablosu, 12 kalem) | (a) **G60'a GİRMEZ;** G60 kapanınca ayrı brainstorming (örn. "G60b operatör araçları": xlsx dışa aktarma + okul listesi sıralama + `ai_daily_limit`) · (b) şimdi 2-3'ünü seç, bu plana Dalga F olarak ekle (dosya listesi ve kabul ölçütü onayı yeniden) | **(a)** — her biri KVKK/ürün kararı ister (kim neyi dışa aktarır, duyuru kimi hedefler, plan silme → hangi okullar), spec'siz koşmak G46 dersine aykırı |
| D8 | A2 — `kapsam_idler` UNION ölçek ölçümü eşiği | `supabase/perf/g60_audit_kapsam_olcum.sql` (G59 emsali): 5 okul × 20 000 `audit_log` satırı fikstüründe `admin_list_audit` (kapsam `okul` ve `tum`) `EXPLAIN (ANALYZE, BUFFERS)` toplam ≤ **300 ms** ve `external merge` YOK → **RPC'ye dokunulmaz** (E19 emsali). Aşılırsa `durum: yukseltildi`, ayrı karar | **Eşik 300 ms**, ölçüm ön koşulu (db reset + ANALYZE) betiğe yazılır |
| D9 | `use-locations` mock fabrikaları (39 test dosyası) `activeLocationStorageKey` taşımıyor (latent) | (a) **G60 dışı** — bugün zararsız, 39 dosya dokunuşu · (b) ortak `tests/helpers/use-locations-mock.ts` + 39 dosya | **(a)** — Faz 7 G62 test/CI paketine not düşülür |

---

## Faz 0 — Keşif çıktısı (Fable 2026-09-14 kendisi okudu; alt ajan YOK)

### 0.1 Bayat çıkan kayıtlar (plana GİRMEZ)

| Havuz kalemi | Gerçek durum | Kanıt |
|---|---|---|
| A — `admin_list_org_audit` DROP "durumu doğrula" | **KAPANMIŞ** (G39) | `20260828230000_g39_denetim_rpc.sql:289 drop function if exists public.admin_list_org_audit(uuid, integer)`; `apps/web/src`'de yalnız yorumda geçer |
| B — E9 AdminShell 375 px'te kenar çubuğu + tema düğmesi gizli | **KAPANMIŞ** (G35 Görev 5): mobil `Sheet` masaüstüyle AYNI `AdminSidebarIcerik`'i render eder, `ThemeToggle` o bileşenin altbilgisinde | `admin-shell.tsx:186` (`<ThemeToggle />` sidebar içinde), `:266-311` (Sheet → `AdminSidebarIcerik`) |
| C — Kapı SIRASI testi (bayraksız + bozuk `p` → `yetkisiz` önce) | **KAPANMIŞ** (G39 final fix A3) | `91_g39_denetim_kullanim.sql:330-338` assert 20 |
| C — `kart-basligi-paritesi` glob'una `platform-admin/components/*` | **KAPANMIŞ** (G39 final fix C7) | `kart-basligi-paritesi.test.ts:66-71` `'/src/features/platform-admin/components/**/*.tsx'` |
| 38 §6f — `/settings/support/:id` Yanıtla/Kapat düğmelerinin oturumdaki admin için UI kilidi | **KAPANMIŞ** | `routes/settings/abonelik/destek-detay.tsx:185,196 disabled={Boolean(destekOturumu)}` + `:231-232` kilit metni `role="status"` |
| 38 §6f — `assistant-destek:{org}` ayrı rate-limit anahtarı | **KAPANMIŞ** (G57) | `supabase/functions/ai-assistant/index.ts:446` |
| 43 §7 — çok-okullu askı kayması · gAAL `.catch` · tek-okullu Y4 | **KAPANMIŞ** (G58 Dalga C / G43 KK9) | yol haritası Faz 3 notu |
| 43 §7 — 'incident' üç üretici tek etiket | **KARARLA KAPANMIŞ** (tek etiket bilinçli; sözlük `Record<'admin'\|'school'\|'expired'\|'incident'\|'acik'>` ile kilitli) | `platform-admin/messages.ts:689` |
| 43 §6 — panel okuma RPC'leri audit satırı üretmiyor · talep-cancel · salt-okuma ambient sinyali | **ÇÜRÜTÜLMÜŞ** (yazılı ürün kararları AP2 spec / G38 / G26 D2) | `docs/audit/43` §1c, hafıza g43 |

### 0.2 Doğrulanmış AÇIK kalemler — bu planın işi

| # | Kalem | Kanıt (bugün) | Dalga |
|---|---|---|---|
| A2 | `kapsam_idler` UNION ölçek ölçümü | `20260828230000_g39_denetim_rpc.sql` tek tanım; `supabase/perf/` yalnız `g59_uyum_olcum.sql` | A |
| A4 | org-uidx cron penceresi | `20260901150000:122-131` kapatma döngüsü `where s.admin_id = auth.uid()` — yalnız KENDİ satırları | A |
| Ö1 | 6 destek RPC `service_role` EXECUTE | `20260828170000:287-307` `to authenticated, service_role` | A (D3) |
| Ö-idx | `subscription_requests(status, created_at, id)` bileşik indeksi yok | `20260828120000:44-47` yalnız `tek_pending` + `org_idx`; keyset `order by sr.created_at asc` (`20260901140000:175`) | A |
| D4-c | pgTAP 100 assert 10 totolojik `tumu >= 4` | `100_g43_p4_liste_imlec.sql:78-79` | A |
| C8 | `SUPPORT_OPEN_LIMIT` (20) ↔ SQL `v_acik >= 20` bekçisi yok | `packages/shared/src/support.ts:21`; `20260828160000_g37_destek_okul_rpc.sql:71` | A |
| 43 §6 | `FEATURE_KEYS` SQL'de 3 elle kopya, kayma bekçisi yok | `packages/shared/src/features.ts:12`; `20260828110000:54`, `20260901130000:176,400` | A |
| KK2/Ö7 | Genel Bakış talep kartı eski `limit 200` RPC'sinden | `routes/admin/index.tsx:100-103 fetchAdminSubscriptionRequests('pending')`; `/admin/requests` `fetchAdminSearchSubscriptionRequests` | B1 |
| 43 §7 | `?okul=` sanitize yok | `requests.tsx:159-162` (`okulParam.length > 0` tek kapı) | B1 |
| B-URL | `/admin/support` filtre URL'de değil; okul detayı sekmesi URL'de değil | `support/index.tsx:92 useState<DestekFiltre>('acik')`; `detail.tsx:454 <Tabs defaultValue="ozet">`; `useSearchParams` yalnız organizations/index, requests, audit-listesi | B1 / B2 |
| N4/N5 | `keepPreviousData` penceresinde "Daha fazla" sigortası | `organizations/index.tsx:272,517`, `requests.tsx:186`, `audit-listesi.tsx:236` — `disabled={query.isPlaceholderData}` YOK | B1 |
| 43 §7 | EF `list_tickets` `organizationId` UUID biçimi doğrulanmıyor | `supabase/functions/platform-admin/index.ts:405-417` yalnız `typeof === 'string'` | B1 |
| 43 §7 | Topbar Sheet `aria-describedby` (e-posta null iken koşullu `SheetDescription`) | `admin-shell.tsx:297-304` | B1 |
| 43 §6 | 6 tablo mobilde yatay kaydırmada | `sessions.tsx:251-252,328-329` · `detail.tsx:517-518,583-584,638-639` · `audit-listesi.tsx:373-374`; `AdminTablo` tüketicisi yalnız 3 liste ekranı | B2 (D5) |
| 43 §7 | `invitationsQuery` eager (sekme kapalıyken de çekiliyor) | `detail.tsx:186-189 enabled: Boolean(orgId)` | B2 |
| D4-d | `TABLO_HUCRE` ölü export | `admin-tablo.tsx:6`; tüketici 0 | B2 (D4) |
| 38 §6f | `detail.tsx` eylemlerin alt bileşene çıkarılması + destek oturumu aksiyon hook'u (#8) | `detail.tsx` 867 satır, 5 `useMutation`, 5 sekme | C |
| 38 §6f | `userId ?? ''` üçüncü sentinel | `detail.tsx:165`, tüketim `:771-772` | C |
| M3 | Yaprak bekçisi yalnız iki deseni test ediyor | `audit-etiketler-yaprak.test.ts:44-50` (`PRIVACY_METIN`, `../privacy/`, `_METIN`) — genel `^import` kapısı yok | C |
| I1 | `NotificationBell` `errorUpdatedAt` sözleşmesi testsiz | `notification-bell.tsx` kullanıyor; `tests/ui/kabuk-bildirim.test.tsx`'te `errorUpdatedAt` 0 eşleşme | C |
| P3 | `keys.ts:88-94` bayat invitations-invalidate yorumu | `platform-admin/api/keys.ts:84-96` | C |
| 43 §7 | `useImlecliListe` ortak hook'u (3. imleçli ekran gelince) | bugün 3 imleçli ekran var (okullar/talepler/denetim), hook YOK | C (yalnız karar: BU turda çıkarılmaz — bkz. §Dalga C notu) |
| 43 §6 | `/admin` kart başlığı sarımı (1440 px) | `index.tsx:182,257,292,325,368` `CardTitle` sarım sınıfı yok — grep'le ölçülemez, görsel | D |

### 0.3 İzinli API'ler ve emsal konumları (kopyalanacak kalıplar)

| Alan | API / kalıp | Kaynak (dosya:satır) |
|---|---|---|
| Süresi dolmuşları kapatma döngüsü (admin-bağımsız) | `for r in update support_sessions s set ended_at = now(), ended_by = 'expired' where s.ended_at is null and s.expires_at <= now() returning s.id, s.organization_id, (s.write_decision = 'approved') loop insert into audit_log (…, actor_id null, 'support.session_ended', 'support_session', r.sid, jsonb_build_object('ended_by','expired','write_enabled',…))` | `20260828210000_g38_oturum_rpc.sql` `expire_support_sessions()` gövdesi |
| Bugünkü kendi-satır döngüsü (yeniden yazılacak) | `where s.admin_id = auth.uid() and s.ended_at is null and s.expires_at <= now()` | `20260901150000_g43_oturum_kasasi.sql:122-131`; `cakisma` sarmalı `:146` |
| Migration şablonu (drop+create, üçlü revoke, rollback yorumu) | `20260901150000_g43_oturum_kasasi.sql` başı; ACL bloğu sonu | aynı dosya |
| pgTAP oturum fikstürü (expired satır) | `ended_by='expired', started_at 31 gün önce` satırı | `94_g43_oturum_kasasi.sql:23,82` |
| Migration metnini okuyan vitest bekçisi | `import.meta.glob('../../../supabase/migrations/*.sql', {query:'?raw', import:'default', eager:true})` + `damga()` + yorum satırı temizleme | `apps/web/tests/migration-not-in-guard.test.ts:3-13` |
| Ölçüm betiği | fikstür üretimi + `EXPLAIN (ANALYZE, BUFFERS)` + ön koşul yorumu | `supabase/perf/g59_uyum_olcum.sql` |
| Arama RPC istemcisi | `fetchAdminSearchSubscriptionRequests(filtre: {durum, organizationId}, imlec?) → {satirlar, dahaVar}` | `features/platform-admin/api/requests-arama.ts:28-48` |
| URL durumu (senkron `setSearchParams`, diğer paramı koruyan kopya) | `const next = new URLSearchParams(searchParams); next.set/delete(…); setSearchParams(next, { replace: true })` | `routes/admin/requests.tsx:158-173` |
| `keepPreviousData` + "Daha fazla" | `placeholderData: keepPreviousData` + `Button loading={dahaFazlaYukleniyor}` | `routes/admin/organizations/index.tsx:268-272, 517-518` |
| EF girdi doğrulama emsali | `requestId` bloğu (`typeof !== 'string'` → `json(400, {error:'gecersiz_girdi'})`) | `supabase/functions/platform-admin/index.ts:388-397`; `list_tickets` `:405-417` |
| Mobil kart bileşenleri | `AdminTablo({kolonlar, children, kartlar?, etiket?})`, `AdminKart({baslik, rozet?, alanlar[{etiket,deger}], islemler?})` | `features/platform-admin/components/admin-tablo.tsx:8-15, 37-44`; tüketici emsali `routes/admin/support/index.tsx` |
| Sheet erişilebilirliği | `SheetContent` + `SheetTitle` zorunlu; koşullu `SheetDescription` | `components/layout/admin-shell.tsx:277-304` |
| Yaprak modül bekçisi | `KAYNAKLAR` glob (2 dosya) + `not.toMatch` desenleri | `apps/web/tests/features/audit-etiketler-yaprak.test.ts:27-50` |
| Destek oturumu hook'u | `useDestekOturumu({enabled})` + `supportSessionKeys.self(userId)` | `features/support-session/use-destek-oturumu.ts`; `detail.tsx:169, 771-772` |
| Okul detayı test sözleşmesi (DOKUNULMAZ) | `admin-org-detail.test.tsx`, `admin-org-detail-turnstile.test.tsx` | `apps/web/tests/routes/` |

### 0.4 Anti-pattern bekçileri (var olmayanı uydurma)

- `admin_search_subscription_requests` `p` jsonb'sine `limit`/`sayfa` anahtarı YOK.
- `admin_list_support_sessions(p jsonb)` sözleşmesi DEĞİŞMEZ; sessions ekranında filtre YOK (aktif +
  geçmiş iki ayrı liste) — URL durumu bu ekrana UYGULANMAZ.
- `AdminTablo`'ya yeni prop eklenmez (`sirala`, `secim` vb. yok); toplu seçim bu planda YOK.
- `Tabs`'ta `defaultValue` + `value` birlikte YOK.
- `setSearchParams(prev => …)` fonksiyonel formu YOK.
- `service_role` istemcide YOK; EF'te `serviceClient` ile destek RPC çağrısı YOK (D3 ön koşulu).
- Yeni audit action anahtarı YOK (`support.session_ended` mevcut; `platform-audit-actions.test.ts`
  ve §7.2c paritesi değişmez).
- `not in (select`, ham `<button>`, gömülü Türkçe literal, ham hex, `dark:`, `w-[…px]` YOK.
- `docs/audit/61-*.md` raporunu ve `teknik-mimari.md`'yi Sonnet YAZMAZ (Dalga E, Fable).

---

## Dalga A — Doğruluk ve SQL borcu (1 Workflow koşusu · `G60-A`) — **KAPANDI 2026-09-14**

> **Koşu kaydı:** G60-A `wf_e63793df-bcc` (4 ajan, 0,60 M token, 28 dk, kabul tur 0) + düzeltme koşusu
> G60-A2 `wf_96c0a0cc-225` (4 ajan, 0,44 M token, 43 dk, kabul tur 0). Opus'un G60-A orta bulgusu (plan
> hatası: döngü admin eksenini org eksenine DEĞİŞTİRMİŞTİ, self-heal yolu kaybolmuştu) kullanıcı kararı
> D2-a′ ile kapandı; pgTAP 109 S-D senaryosu (+4 assert, `plan(29)`). Ölçüm (D8): `admin_list_audit`
> 100 000 satırda kapsam okul p50 ≈ 7-11 ms, tumu ≈ 26-28 ms; `external merge` YOK → RPC'ye dokunulmadı.
> Sonnet-A üç kart hatasını koşarken düzeltti: fikstür aralığı `support_sessions_sure` CHECK'i (≤ 2 saat),
> `has_index` yerine `pg_indexes` (90/91 bağlayıcı notu), audit kapsamı `'tum'` değil `'tumu'`.
> Kapı: pgTAP 114 dosya / 5514 PASS · bekçi vitest 6/6 · tsc · lint · build temiz. Düşük bulgu (B1'e
> devir): migration baş yorumu 1-2. satır "D2 (a)" → "D2 (a′)" yazmalı.

**Dosyalar (Opus böler; her dosya tek sahip):**
- `supabase/migrations/20260913100000_g60_platform_ap5.sql` (YENİ)
- `supabase/tests/database/109_g60_platform_ap5.sql` (YENİ)
- `supabase/tests/database/100_g43_p4_liste_imlec.sql` (assert 10 düzeltmesi)
- `supabase/perf/g60_audit_kapsam_olcum.sql` (YENİ)
- `apps/web/tests/platform-sabit-sql-paritesi.test.ts` (YENİ — FEATURE_KEYS + SUPPORT_OPEN_LIMIT)
- `CLAUDE.md` damga notu → Dalga E'de Fable (Sonnet dokunmaz)

**Adımlar:**
- [ ] A1 Migration (rollback yorumu başta): (i) `admin_start_support_session` gövdesi **drop+create
      DEĞİL**, `create or replace` ile aynı imza (`uuid, boolean, text, uuid` — `20260901150000`'den
      birebir kopyalanır), yalnız kapatma döngüsü `where (s.organization_id = v_org or s.admin_id = auth.uid()) and
      s.ended_at is null and s.expires_at <= now()` olur (D2-a′); kendi satırı için audit biçimi bugünkü gibi, başka
      admin satırı için `actor_id null` (cron biçimi). Kapı sırası (bayrak → aal2 → cakisma →
      limit_asildi → …) DEĞİŞMEZ. (ii) `create index subscription_requests_durum_keyset_idx on
      subscription_requests (status, created_at, id);` (iii) D3 onaylıysa 6 destek RPC için `revoke
      execute on function … from service_role;` — `support_tickets` SELECT grant'i dokunulmaz.
      Üçlü revoke + `grant execute … to authenticated` her fonksiyon için yeniden yazılır.
- [ ] A2 pgTAP 109: fikstür — org O, admin X (bayraklı) süresi dolmuş açık satır (`expires_at =
      now() - interval '1 minute'`, `ended_at null`), admin Y bayraklı; org P'de X'in başka bir
      süresi dolmuş açık satırı. Assert'ler: (1) Y `admin_start_support_session(O,…)` → `cakisma`
      FIRLATMAZ, satır döner; (2) X'in O satırı `ended_by='expired'`, `ended_at not null`; (3)
      audit'te o satır için `support.session_ended` + `actor_id is null`; (4) X'in P satırı
      DOKUNULMADI (org-kapsam negatifi); (5) süresi DOLMAMIŞ başka admin satırı hâlâ `cakisma`
      (uidx davranışı korunur); (6) `has_index('subscription_requests',
      'subscription_requests_durum_keyset_idx')`; (7) D3: `function_privs_are('public',
      'admin_list_support_tickets', array['text'], 'service_role', array[]::text[])` ×6.
      `plan(N)` gerçek sayı.
- [ ] A3 pgTAP 100 assert 10: `ok(count(*) >= 4)` → fikstür kimlikli `is((select count(*) … where id
      in (4 fikstür id)), 4)`; `plan()` değişmez.
- [ ] A4 Ölçüm betiği: 5 org × 20 000 `audit_log` satırı üretir (ön koşul: `db reset`, sonra
      `analyze audit_log`), `admin_list_audit` `kapsam='okul'` ve `kapsam='tum'` için `EXPLAIN
      (ANALYZE, BUFFERS)`; sonuç yorum bloğuna yazılır (p50, plan düğümleri). D8 eşiği aşılırsa
      raporda `yukseltildi`.
- [ ] A5 Bekçi testi: migrations glob'undan `admin_update_plan` ve `admin_set_feature_override`'ın
      EN BÜYÜK damgalı tanımını bulur, `not in ('fees',…)` literal listesini çıkarır,
      `FEATURE_KEYS` ile küme eşitliği; `create_support_ticket` son tanımından `v_acik >= (\d+)`
      → `SUPPORT_OPEN_LIMIT`. Mutasyon kanıtı: test dosyasında yorumla "şu değeri değiştirince
      kırmızı" beklenen assert mesajı.

**Kabul ölçütleri (Opus kendisi koşar):**
1. `npx -y supabase@2.116.0 db reset` temiz; `npx -y supabase@2.116.0 test db` **tamamı** yeşil
   (109 dosya; 94, 95, 100 dahil) — çıktı özeti raporda.
2. `vitest run tests/migration-not-in-guard.test.ts tests/platform-sabit-sql-paritesi.test.ts` yeşil;
   bekçinin mutasyon kanıtı: `FEATURE_KEYS`'e geçici anahtar eklenince kırmızı (Opus dener, geri alır).
3. `grep -n "or s.admin_id = auth.uid()" supabase/migrations/20260913100000_g60_platform_ap5.sql` — tam 1
   eşleşme, kapatma döngüsünün where'inde (D2-a′); `cakisma` kapısındaki `s.admin_id = auth.uid()` AYNEN kalır.
4. D3: `grep -rn "admin_list_support_tickets\|admin_get_support_ticket\|admin_reply_support_ticket\|admin_close_support_ticket\|admin_set_support_priority\|admin_mark_support_ticket_read" supabase/functions` — her satır `userClient.rpc`.
5. `supabase/perf/g60_audit_kapsam_olcum.sql` çalıştırıldı, ölçüm sonucu betik başındaki yorumda.
6. `git diff --stat` yalnız yukarıdaki dosyalar; başlangıç == bitiş (ek dosya yok).

---

## Dalga B1 — Operatör küçükleri: veri yolu · URL · sigorta · EF (1 koşu · `G60-B1`) — **KAPANDI 2026-09-15**

> **Koşu kaydı:** `wf_86c1630b-6c0` (4 ajan, 0,67 M token, 210 dk, kabul tur 0). Sonnet-A 7 dosya (B1.1/B1.2/
> B1.4 talepler+denetim), Sonnet-B 9 dosya (B1.3/B1.4 okullar/B1.5/B1.6/B1.7). Testler 109 → 119 (+10). Opus
> tam depo 298 dosya / 5690 yeşil. **Yerel `deno` PATH'te yok** — Fable `npx -y deno@2 check
> supabase/functions/platform-admin/index.ts` ile doğruladı (çıkış 0; kurulum gerekmez, reçete bu).
> Düşük bulgular (B2'ye devir): `admin-dashboard.test.tsx:8-11` bayat yorum (`fetchAdminSubscriptionRequests`,
> "boş dizi") · `api/requests-arama.ts:11` bayat KK2 yorumu (kapsam dışıydı) · `admin-requests.test.tsx` mevcut
> `?okul=` fikstürü `org-1` → gerçek UUID (zorunlu, niyet korundu). Sheet çözümü (a): `kabuk.menuAciklamasi`.

**Dosyalar:** `apps/web/src/routes/admin/index.tsx` · `routes/admin/requests.tsx` ·
`routes/admin/support/index.tsx` · `routes/admin/organizations/index.tsx` ·
`features/platform-admin/components/audit-listesi.tsx` · `features/platform-admin/api/keys.ts`
(yalnız gerekirse yeni anahtar) · `features/platform-admin/messages.ts` (yalnız yeni etiket) ·
`components/layout/admin-shell.tsx` · `supabase/functions/platform-admin/index.ts` · testler:
`tests/routes/admin-dashboard.test.tsx` · `admin-requests.test.tsx` · `admin-support.test.tsx` ·
`admin-organizations.test.tsx` · `admin-audit.test.tsx` · `tests/components/admin-shell.test.tsx`.

**Adımlar:**
- [ ] B1.1 Genel Bakış talep kartı: `fetchAdminSubscriptionRequests('pending')` →
      `fetchAdminSearchSubscriptionRequests({durum:'pending', organizationId:null})`, `satirlar.slice(0,5)`;
      queryKey `requests.tsx` ile AYNI aile (invalidate `veri()` kökünde). Eski `fetchAdminSubscriptionRequests`
      son tüketicisini kaybediyorsa `api/requests.ts`'de KALIR (silme onayı yok) — yalnız yorumla "bkz. G60".
- [ ] B1.2 `?okul=` sanitize: UUID regex (`/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i`)
      geçmeyen değer yok sayılır (filtre şeridi görünmez, RPC'ye `null` gider); test: bozuk `?okul=x`
      ile render → `22P02` toast'ı YOK, liste normal.
- [ ] B1.3 `/admin/support` filtre → `?durum=` (`requests.tsx` kalıbı; tanınmayan değer `acik`'e düşer);
      test: URL'den açılış + sekme değişince URL güncellenir.
- [ ] B1.4 "Daha fazla" düğmesi 3 ekranda `disabled={query.isPlaceholderData || dahaFazlaYukleniyor}`
      (loading prop korunur); test: `isPlaceholderData` true iken düğme disabled.
- [ ] B1.5 EF `list_tickets`: `organizationId` string ise UUID regex, değilse `gecersiz_girdi` 400
      (`requestId` bloğu emsali); `deno check` temiz.
- [ ] B1.6 Topbar Sheet: `SheetContent`'e kalıcı `aria-describedby` (e-posta null iken de uyarı yok);
      test: e-posta null render'da console `aria-describedby` uyarısı 0.

**Kabul ölçütleri:**
1. `tsc --noEmit` temiz; `vitest run` yukarıdaki 6 test dosyası yeşil; toplam test sayısı ARTAR
   (yeni davranışlar için en az 6 yeni test — dosya başına ≥1).
2. `grep -n "fetchAdminSubscriptionRequests(" apps/web/src/routes/admin/index.tsx` = 0.
3. `grep -n "isPlaceholderData" organizations/index.tsx requests.tsx audit-listesi.tsx` her dosyada ≥1.
4. `deno check supabase/functions/platform-admin/index.ts` çıkış 0 (Sonnet + Opus).
5. `grep -rn "useSearchParams" routes/admin/support/index.tsx` ≥1; `useState<DestekFiltre>` = 0.
6. Yeni Türkçe metin yalnız `messages.ts`'te (UI_METIN bekçisi + design-guard yeşil).
7. `git diff --stat` yalnız listedeki dosyalar.

---

## Dalga B2 — Mobil kart genişletmesi + okul detayı URL sekmesi (1 koşu · `G60-B2`, D5 onaylıysa) — **KAPANDI 2026-09-15**

> **Koşu kaydı:** `wf_d0b14b0d-3f5` (4 ajan, 0,68 M token, 22 dk, kabul tur 0). Sonnet-A detail.tsx + 2 test,
> Sonnet-B sessions/audit-listesi/requests-arama + 3 test; `admin-tablo.tsx` ve `messages.ts` değişmedi (mevcut
> anahtarlar yetti). Testler 86 → 93. Opus kararı: dış Card'lı tablolarda (Personel/Davetler/sessions) dış sarmal
> KALDI, AdminTablo iç bordürlü div'in yerine geçti; Abonelik Geçmişi'nde dış Card kalktı. Düşük bulgular (C'ye
> devir): (1) org-detail "Davetler yeniden dene" testinde `waitFor` + `tablolar.length===2` ek assert'i (zorunlu,
> güçlendirme) · (2) sessions testinde `findByText` beklemesi assert'e döndü · (3) üç mobil-kart testi kart
> konteynerini `document.querySelector('.md\:hidden')` ile buluyor (kırılgan) → C'de `AdminTablo` kart
> konteynerine erişilebilir kanca (`role="list"` + `aria-label`, `AdminKart` `role="listitem"`; API değişmez).

**Dosyalar:** `routes/admin/sessions.tsx` · `routes/admin/organizations/detail.tsx` ·
`features/platform-admin/components/audit-listesi.tsx` · `features/platform-admin/components/admin-tablo.tsx`
(yalnız D4) · `features/platform-admin/messages.ts` (yeni kart etiketleri) · testler:
`tests/routes/admin-sessions.test.tsx` · `admin-org-detail.test.tsx` (yalnız EKLEME; mevcut assert'ler
DEĞİŞMEZ) · `admin-audit.test.tsx` · `tests/features/admin-tablo.test.tsx`.
`frontend-design` eşgüdümü: kart düzeni `support/index.tsx`'in `AdminKart` emsaliyle AYNI dil
(başlık/rozet/alanlar/işlemler); yeni görsel öğe icat edilmez.

**Adımlar:**
- [ ] B2.1 `sessions.tsx` aktif + geçmiş tabloları → `AdminTablo` (+ `kartlar` = `AdminKart` listesi);
      canlı sayaç, satır "Kapat", 5-halli bitiş etiketi kartta da görünür.
- [ ] B2.2 `detail.tsx` Personel / Davetler / İşlem Geçmişi tabloları → `AdminTablo` + `AdminKart`.
- [ ] B2.3 `detail.tsx` sekme → `?sekme=` (`Tabs value/onValueChange`, tanınmayan değer `ozet`);
      `invitationsQuery.enabled = Boolean(orgId) && sekme === 'personel'`.
- [ ] B2.4 `audit-listesi.tsx` tablosu → `AdminTablo` + `AdminKart` (mevcut `?` filtreleri korunur).
- [ ] B2.5 D4: `TABLO_HUCRE` (a) 3+6 tablonun `<td>` sınıflarında tüketilir ya da (b) silinir.

**Kabul ölçütleri:**
1. `grep -c "<table" routes/admin/sessions.tsx routes/admin/organizations/detail.tsx
   features/platform-admin/components/audit-listesi.tsx` = 0 (tablo yalnız `AdminTablo` içinde).
2. `grep -rl "AdminTablo" apps/web/src` = 7 dosya (bileşen + 6 tüketici).
3. `admin-org-detail.test.tsx` ve `admin-org-detail-turnstile.test.tsx` MEVCUT assert'leri
   değişmeden yeşil (`git diff` bu iki dosyada yalnız `+` satırları); yeni testler: `?sekme=personel`
   ile açılış → davet sorgusu çağrılır, `?sekme=ozet` → çağrılmaz (mock çağrı sayısı).
4. `tsc --noEmit` temiz; `vitest run` 4 test dosyası yeşil; `TABLO_HUCRE` grep sonucu D4 kararıyla
   tutarlı (a: ≥ 9 tüketim · b: 0).
5. Yeni metinler yalnız `messages.ts`; kart başlığı kuralı (`kart-basligi-paritesi`) yeşil.
6. `git diff --stat` yalnız listedeki dosyalar.

---

## Dalga C — Kod ve test hijyeni (1 koşu · `G60-C`, B2'den SONRA) — **KAPANDI 2026-09-15**

> **Koşu kaydı:** `wf_f1a5edc6-128` (7 ajan, 1,21 M token, 53 dk, **kabul tur 1**). Tur 0 RET sebebi: C5 bell
> bekçi testi "yanlış sebeple yeşil"di — `errorUpdatedAt` bağımlılığı diziden çıkarılınca test kırmızı dönmüyordu
> (sorgu hiç başarılı olmamışsa react-query her yeniden çekişte `isError`ı salındırıyor). Düzeltme: ilk poll
> başarılı + `vi.useFakeTimers` ile 60 s ilerletme; mutasyon kanıtı Opus'ta yeşil→kırmızı. detail.tsx 930 → 596,
> okul-detay-eylemler.tsx 449, hook 40 satır. Düşük bulgular: iki grep ölçütüm fazla genişti (`?? ''` detail'da
> HEAD'den gelen 2 farklı amaçlı satır; `?? 'yok'` depo geneli 78 dosyada yerleşik kalıp) — dar sürüm karşılandı.
> `admin-org-detail.test.tsx` kart seçicisi `.md:hidden` olarak kaldı (nötrlük tanığı) → Dalga E notu / Faz 7.
> Ders: bekçi testinin kabul ölçütü mutasyon kanıtı OLMALI; "test yeşil" tek başına kanıt değil.

**Dosyalar:** `routes/admin/organizations/detail.tsx` ·
`features/platform-admin/components/okul-detay-eylemler.tsx` (YENİ) ·
`features/support-session/use-destek-oturumu-eylemleri.ts` (YENİ — #8 aksiyon hook'u) ·
`features/platform-admin/api/keys.ts` (bayat yorum) · `tests/features/audit-etiketler-yaprak.test.ts` ·
`tests/ui/kabuk-bildirim.test.tsx` · `tests/features/use-destek-oturumu.test.tsx` (yalnız ekleme).

**Adımlar:**
- [ ] C1 `detail.tsx` 5 mutasyon + ilgili diyalog tetikleyicileri `OkulDetayEylemler` bileşenine;
      destek oturumu başlat/bitir/refetch zinciri (`:771-772`) `useDestekOturumuEylemleri(userId)`
      hook'una. `userId ?? ''` sentinel'i hook içinde tek yerde; sayfa `session?.user.id` null ise
      eylemler disabled (üçüncü sentinel kalkar).
- [ ] C2 Yaprak bekçisi genel kapı: `features/audit/etiketler.ts`'in TÜM `^import` satırları
      yalnız `@shared/*` tipleri ve `type` import'ları olabilir (regex: her `import` satırı `import type`
      ile başlar ya da `from '@shared/` içerir); mevcut 3 `not.toMatch` KALIR.
- [ ] C3 `kabuk-bildirim.test.tsx`: ardışık iki hatalı poll'da `errorUpdatedAt` değiştiği için etki
      İKİ kez tetiklenir (deferred-promise, `vi.useFakeTimers`); tek hatada 1 kez.
- [ ] C4 `keys.ts:88-94` yorumu bugünkü davranışa göre yeniden yazılır (invitations anahtarı Task 6
      sonrası nerede invalidate ediliyor — grep'le doğrulanmış satır numarası).
- [ ] C5 Not: `useImlecliListe` hook'u BU TURDA ÇIKARILMAZ (3 ekranın imleç durumu farklı: ham
      `created_at` string imleci / `startedAt` / audit `ts+id`; ortak hook API'si tasarım ister) —
      rapora "Faz 7 adayı" olarak yazılır. Sonnet dokunmaz.

**Kabul ölçütleri:**
1. `wc -l routes/admin/organizations/detail.tsx` ≤ 600 (867'den); yeni bileşen + hook toplamı ≤ 400.
2. `admin-org-detail.test.tsx` + `admin-org-detail-turnstile.test.tsx` **DOKUNULMADAN** yeşil
   (`git diff --name-only` bu ikisini içermez).
3. `grep -n "?? ''" routes/admin/organizations/detail.tsx` = 0.
4. Yaprak bekçisi mutasyon kanıtı: `etiketler.ts`'e geçici `import { X } from '../privacy/messages'`
   eklenince kırmızı (Opus dener, geri alır).
5. `vitest run tests/ui/kabuk-bildirim.test.tsx` yeşil, `errorUpdatedAt` ≥ 1 assert.
6. `tsc --noEmit`, `vitest run` 4 test dosyası yeşil; `git diff --stat` yalnız listedeki dosyalar.

---

## Dalga D — Fable görsel tur (kod YOK; D6 onaylıysa) — **KOŞULDU 2026-09-15, 5 bulgu (düzeltme kararı kullanıcıda)**

> **Ortam:** `npm run dev` 5173 + yerel Supabase (`db reset` → `update profiles set is_platform_admin=true` demo-mudur)
> + `npx -y supabase@2.116.0 functions serve` (Genel Bakış EF'siz "yüklenemedi" verir; `manage-mfa` kurtarma
> kodları 503 → "Yine de devam et"). Giriş `/admin/login` → gömülü MFA sihirbazı (secret input'tan okundu,
> scratchpad `totp.py` RFC 6238) → aal2. Fikstür SQL: 2 talep, 1 destek kaydı, 1 geçmiş + 1 aktif oturum
> (`support_sessions_karar` CHECK: `write_decision='approved'` için karar tarihi/kişisi zorunlu → pending bırakıldı),
> 1 davet, 3 audit satırı. Tur sonunda `db reset`. Görüntüler `.playwright-mcp/g60-*.png` (+ scratchpad kopyası).
>
> **Doğrulananlar:** Genel Bakış talep kartı arama RPC'sinden (B1.1) · `/admin/support?durum=acik` sekme + URL
> senkron, tıklama `?durum=closed` (B1.3) · `/admin/requests?okul=bozuk` yok sayıldı, hata yok (B1.2) · okul detayı
> `?sekme=personel|abonelik` URL ↔ sekme (B2) · 375'te sessions ×2 / detail Personel+Davetler / audit kart listeleri
> `role="list"`+`listitem`, satır eylemleri (Kapat, Şifre sıfırlama, Daveti yenile) kartta (B2/C3) · 1440'ta h3
> başlıklar sarmıyor · koyu tema 1280/375 tutarlı · konsolda uygulama hatası yok (yalnız EF 503 / eski token 400).
>
> **Bulgular (kod gerekir → ayrı karar):**
> | # | Ciddiyet | Bulgu | Kanıt | Öneri |
> |---|---|---|---|---|
> | D-1 | düşük | Genel Bakış KPI kartlarında "Bekleyen Talep" / "Yanıt Bekleyen Destek" etiketleri 1440'ta yandaki bağlantı yüzünden 2-3 satıra kırılıyor (43 §6 "kart başlığı sarımı" kalemi hâlâ açık) | `g60-admin-1440-acik.png` | bağlantıyı etiketin altına / kart altbilgisine al ya da `min-w-0` + `shrink-0` düzeni |
> | D-2 | düşük (yalnız DEV) | AdminShell üst çubuğu 375'te "Geliştirme" pili yüzünden 11 px taşıyor (`header.scrollWidth` 377 > 366); sayfa 2 px yatay kayıyor; prod'da pil yok | `g60-sessions-375-acik.png` | DEV pilini `hidden sm:inline-flex` yap |
> | D-3 | **orta** | `AdminKart` başlık/rozet satırı: uzun rozet (`shrink-0`, ~200 px) iç içe kartta (sessions Aktif/Geçmiş) başlığa 23 px bırakıyor, "Anaokulu" sözcüğü rozetin altına taşıyor (`innerRight` 135 > `badgeLeft` 101) | `g60-sessions-375-{acik,koyu}.png` | `AdminKart` başlık satırı `flex-wrap` (rozet sığmazsa alt satıra) — tek dosya, 6 tüketici otomatik |
> | D-4 | **orta** | Okul detayı sekme şeridi (5 sekme) 375'te 32 px taşıyor (`scrollWidth` 407), sayfa yatay kayıyor (B2 öncesinden gelen; ilk 375 ölçümü) | `g60-detail-375-acik.png` | `TabsList`'e `overflow-x-auto` sarmalayıcı ya da `flex-wrap` |
> | D-5 | düşük | 1280 sessions tablosunda dar kolonda rozet metni kırılıyor ("Salt-/okuma", "Düzenleme onayı/bekleniyor") | `g60-sessions-1280-koyu.png` | rozete `whitespace-nowrap` (kolon genişler) |

> **Dalga D-1 (kullanıcı kararı "a" — hepsi) KAPANDI 2026-09-15** — `e5217154` fix; koşu `wf_4b033b29-cc2` (4 ajan, 0,52 M
> token, 14,5 dk, kabul tur 0). D-3 `AdminKart` başlık satırı `flex-wrap` · D-4 sekme şeridi `overflow-x-auto` sarmalı ·
> D-1 `Stat` `action` yuvası kart altbilgisine (Opus (ii); API aynı; action veren tüketiciler: admin Genel Bakış ×2, `/fees`
> geciken fatura, öğretmen özet mazeret + showcase — Opus ön keşfi ikisini kaçırmıştı, Sonnet-A buldu) · D-2 DEV pili
> `hidden sm:inline-flex` · D-5 tablo rozetleri `whitespace-nowrap`. Testler +7. **Fable yeniden turu (Playwright, koyu tema,
> 1440/375/1280):** KPI etiketleri 1 satır + bağlantı değerin altında (`linkBelowValue` true) · sessions 375 rozet alt satırda,
> header 366 = genişlik, DEV pili gizli, sayfa `scrollWidth` 366 · okul detayı 375 `scrollWidth` 366, sekme şeridi kendi
> içinde kayıyor (`wrapScrollW` 383 > 318) · 1280 tablo rozetleri tek satır `nowrap` · `/fees` ve `/ozet/ogretmen` Stat
> yerleşimi tutarlı. Görüntüler `.playwright-mcp/g60d1-*.png`. Düşük nitler (kod değil, rapora): `stat.tsx` yorumunda plan
> dosya adı `platform-panel` (doğrusu `platform-paneli`); showcase demosu dosya konvansiyonu gereği literal; test
> fikstüründe ham `<button>` (ürün ekranı değil). Ön koşul: `functions serve` açıkken MFA kurtarma kodları da üretilir
> (onay diyaloğu "Kaydettim").

Yerel yığın + platform admin hesabı (MFA), Playwright MCP: `/admin` 1440×900 (kart başlıkları sarım
— 43 §6 kalemi), `/admin/sessions` · `/admin/organizations/:id` (5 sekme) · `/admin/audit` 375×812
(kartlar, yatay kayma YOK, sticky/`overflow` artığı yok), `/admin/support?durum=…` URL açılışı, iki
tema. Bulgular `docs/audit/61` §"Görsel tur"; kusur varsa DÜZELTME ayrı karar (dosya listesi
değişir → onay). Ölçüt: 375'te `document.documentElement.scrollWidth === 375` her ekranda.

## Dalga E — Doküman kapanışı (Fable)

`docs/audit/61-platform-paneli-ap5.md` (koşu sayısı/token/tur, ölçüm sonuçları, D1 ölçüt tablosu,
kapsam dışı kalemler) · `teknik-mimari.md` §7.2p (org-uidx notu "kapandı"), §7.2q (D1 ölçüt tablosu +
ölçüm), §11.1 (indeks), §19 satırı · `CLAUDE.md` damga `20260913100000` · yol haritası Faz 5
"KAPANDI" notu + 0.1 tablosuna bayat 7 satır · hafıza `kalan-isler-yol-haritasi` + yeni
`g60-platform-paneli-ap5`.

---

## Kapsam dışı — ürün kararı bekleyen kalemler (D7; G60'a GİRMEZ)

| Kalem | Kaynak | Neden spec ister |
|---|---|---|
| Plan ekleme / silme / yayından kaldırma (bugün yalnız `admin_update_plan`) | 43 §6 | silinen planın abone okulları; `plans` şemasında yayın bayrağı yok |
| Panelden okul açma (bugün tek kapı self-serve `onboarding.tsx`) | 43 §6 | kurucu hesabı kim, davet mi parola mı, KVKK aydınlatma |
| Global duyuru / bakım modu / role hedefli bildirim | 43 §6 | yeni tablo + tüm kabuklarda yüzey; kimi hedefler |
| Liste dışa aktarma (xlsx altyapısı `lib/excel.ts:101` hazır) | 43 §6 | operatörün hangi kişisel veriyi indirdiği (KVKK), audit satırı |
| Toplu seçim | 43 §6 | toplu EYLEM tanımı yok |
| `ai_daily_limit` görünür/düzenlenebilir · kota dolmadan proaktif uyarı · "kaç okulu etkiler" sayısı | 43 §6 | ürün metni + eşik kararları |
| 2 saat oturum tavanında soğuma / zincirleme | 43 §6 | güvenlik politikası kararı |
| Denetimde aktör filtresi · oturuma göre gruplama · dışa aktarma | 43 §6 | RPC sözleşmesi + KVKK |
| Trend/kohort · Sentry-hata oranı · toplam kullanıcı/çocuk/depolama | 43 §6 | yeni veri kaynakları |
| Okul tarafında geçmiş destek oturumu görünürlüğü | 43 §7 | okul ekranı + RLS genişletmesi |
| Sistem kartının ayrı ekrana taşınması · okul listesinde seçimli sıralama (RPC `order by` parametresi) | 43 §7 | IA kararı / RPC sözleşmesi |
| Guardian/teacher yollarının org-askı kilidine genişletilmesi (paket L) | 43 §7 | canlı ürün yarıçapı, ayrı paket |
| `use-locations` mock fabrikası (D9) · `AdminTablo` çift-DOM ölçek notu · `useImlecliListe` | 38/39/43 | Faz 7 G62 adayı |

---

## Faz 9 — Doğrulama ve kapanış (Fable, her dalga sonunda)

1. Opus raporu + `git diff --stat` sahiplik; başlangıç == bitiş.
2. Fable: `npm run build` · `npm run lint` · `npm run test` (tam) · `check:bundle` · `npx -y
   supabase@2.116.0 test db` (Dalga A sonrası) · `deno check` (B1 sonrası).
3. Anti-pattern grep'leri: ham hex · `dark:` · ham `<button|<input` · gömülü Türkçe literal ·
   `not in (select` · `service_role` istemcide · `defaultValue=` + `value=` aynı `Tabs` · migration
   damga sırası (`20260913100000` > `20260912120000`).
4. Commit (dalga başına 1-2; tip `feat|fix|test|refactor|docs`, gövde Türkçe, G60 etiketi).
5. Rapor `docs/audit/61-platform-paneli-ap5.md` + §19 + hafıza; `dev`'e toplu push kararı kullanıcıda.
