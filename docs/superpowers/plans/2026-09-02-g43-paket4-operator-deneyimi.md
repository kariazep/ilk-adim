# G43 Paket 4 — Operatör Deneyimi Uygulama Planı (Revizyon 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Revizyon 1 (2026-09-02):** üç eksenli karşıt doğrulama (tutarlılık / kod gerçekliği / kural-güvenlik; birleşik rapor 5 BLOKER · 12 ÖNEMLİ · 15 KÜÇÜK · 5 uyarı) plana işlendi. Kullanıcı kararı: **KK6 = A** — `admin_search_organizations` arama kapısına Türkçe `translate(…,'İIı','iIi')` düzeltmesi (Görev 2), ⌘K sunucuya geçer (Görev 5). Bulgu numaraları (B1-B5, Ö1-Ö12, K1-K15, U1-U5) ilgili yerlerde köşeli parantezle anılır.

**Goal:** Platform admin panelini "gidip bakılan rapor"dan "işi kendisi gösteren konsol"a tamamlayan sekiz operatör-deneyimi kalemini (B1–B8) kapatmak: doğru "yanıt bekleyen destek" ölçütü, talep kuyruğunda gerçek imleçli sayfalama + okul filtresi, tıklanabilir talep rozeti, sunucu-taraflı (ve Türkçe-doğru) ⌘K araması, sayfa düzeyinde tutarlı "yetkisiz" durumu, kabukta operatör kimliği, askı anında susan zil, erişilebilir tek tablo kalıbı + mobil kart görünümü.

**Architecture:** DB tarafı iki migration: (1) `admin_dashboard_stats` ölçüt daraltması; (2) `admin_search_subscription_requests(p jsonb)` — `admin_search_organizations`'ın jsonb + KAPI sırası + cast-sarma + 50+1 keyset kalıbının talep kuyruğuna uygulanması (sıra `asc`, imleç `>`), `admin_list_support_tickets`'a opsiyonel okul parametresi (drop+create — P3'ün create-or-replace overload dersi) ve `admin_search_organizations`'ın arama kapısına Türkçe harf normalizasyonu. İstemci tarafı: liste ekranları doğrudan `supabase.rpc` (organizations-arama.ts kalıbı), imleç HAM string olarak geri döner; ⌘K aynı arama RPC'sine debounce ile bağlanır; "yetkisiz" ayrımı tek yardımcı fonksiyondan ve tek görünümle; zil hata alınca `useOrganization().refetch()` ile TEK KAYNAĞI tazeler (kendi RPC'si YOK). Sunum: `features/platform-admin/components/admin-tablo.tsx` — `Card + thead scope="col"` + `md:hidden` kart dalı; TanStack tablo motoru DEĞİL (G33 kararı korunur).

**Tech Stack:** React 19 + react-router 8.3 + TanStack Query v5 + Tailwind v4 (token'lar) · Supabase Postgres (plpgsql, SECURITY DEFINER, G40 grant modeli) · pgTAP · vitest 4 + Testing Library · Edge Function `platform-admin` (Deno).

**Spec:** Bu paketin bağlayıcı kaynağı denetim raporu `docs/audit/43-platform-admin-denetimi.md` (§2 matrisi "devir" satırları, §4 #6, §6 "Açık Destek"/"yetkisiz"/"oryantasyon" kalemleri) + keşif sentezi (oturum scratchpad'i `g43p4/sentez.md`, Seçenek B) + karşıt doğrulama birleşik raporu (`g43p4/verify-birlesik.md`) + kullanıcı kararları 2026-09-02 ("Önce push+deploy, sonra Paket 4 = B"; "KK6 = A"). Teknik-mimari: `teknik-mimari.md` §4.6 (grant), §5.4 (destek oturumu), §7.4 (RPC listesi), §9 (tasarım sistemi), §10.3 (dört durum).

## Global Constraints

- Dal politikası: TÜM iş doğrudan `dev`'de; feature dalı AÇILMAZ; her görev kendi commit'iyle; yeni göreve TEMİZ çalışma ağacıyla başlanır; PUSH YOK (kullanıcı "şimdi push et" demeden).
- Commit: tip İngilizce (`feat|fix|docs|test|refactor|chore`), gövde Türkçe, `G43 P4` öneki; trailer `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>` (CLAUDE.md'deki `Claude Fable 5` yazımı bayattır — Görev 10 düzeltir [K14]). `git add` HER commit'te dosya-dosya yazılır, dizin-geneli `git add` YOK [K10].
- Migration damgaları dizindeki EN BÜYÜK damgadan (`20260901160000`) BÜYÜK: bu planda `20260901170000` (Görev 1) ve `20260901180000` (Görev 2). Her migration'ın başında ROLLBACK yorumu.
- G40 grant modeli: yeni fonksiyon → `revoke all on function … from public, anon, authenticated;` + dar grant. `drop function` sonrası yeniden yaratılan imza da YENİ fonksiyondur (ACL sıfırdan yazılır — eski imzanın ACL'i AYNEN taşınır, bu pakette ACL DARALTILMAZ [Ö1]). Bekçi: `supabase/tests/database/95_g40_grant_paritesi.sql`.
- Yerel Supabase komutları pinli: `npx -y supabase@2.116.0 …` (`db reset`, `test db` tam süit). ⚠ Bu görevlerin pgTAP'i mevcut yerel yığında koşar (`npx -y supabase@2.116.0 status` ile doğrula).
- Kabuk seçimi [K9]: `<(…)` process substitution ve `diff` içeren komutlar **Bash aracıyla** koşulur; PowerShell'de `Compare-Object` karşılığı verilir.
- DB enum'ları DEĞİŞMEZ; `support_tickets.status` üçlüsü (`open|answered|closed`) ve `subscription_requests.status` üçlüsü aynen. DB kısıtları fikstürleri bağlar: `subscription_requests_tek_pending` (org başına EN FAZLA 1 pending — `20260828120000:43-45`), `support_tickets_closed_check` + `support_tickets_status_closed_check` (`closed` ⇔ `closed_at/closed_by/closed_by_side` üçlüsü — `20260828150000:51-57`), `subscription_requests_target_check` (`extend`/`cancel` ⇒ `target_plan_code` null).
- i18n: ekranda görünen HER metin `features/platform-admin/messages.ts` (`PLATFORM_ADMIN_METIN`) ya da `components/layout/messages.ts` (`LAYOUT_METIN`) üzerinden; hardcoded string YASAK. Aynı dize iki anahtarda İKİZLENMEZ — mevcut anahtar varsa o tüketilir [K11/K12].
- Tasarım sistemi §9: ham hex/rastgele px ölçü YASAK (design-guard `ARBITRARY_PX = /\[[0-9]+px\]/` — `grid-cols-[auto_1fr]` bu regex'e GİRMEZ), `dark:` öneki YASAK, ham `<button>/<input>` YASAK (yalnız `components/ui/`), Badge 5 tone genişletilmez, kimlik/kategori etiketi accent pill. Her ekranda 4 durum (yükleniyor/boş/hata/yetkisiz).
- Bundle: `npm run check:bundle` entry ≤ 260 KB (bugün 240.79). AdminShell LAZY (`router.tsx`) — /admin altındaki yeni kod entry'ye girmez; `notification-bell.tsx` (Görev 8) EAGER pakettedir, oraya yalnız birkaç satır eklenir.
- İmleç disiplini (P2 dersi): keyset çifti HAM string olarak taşınır; `new Date(...)` dönüşümü YASAK.
- Plandaki satır numaraları YAKLAŞIKTIR [K8] — dosyaya dokunmadan önce `grep -n` ile teyit edilir; kod bloklarındaki içerik bağlayıcıdır, satır numarası değil.
- Kapsam: görev kartının Files bölümü dışına ÇIKILMAZ; ilgisiz hata görülürse "Kapsam dışı bulgular" başlığında raporlanır. Yeni npm paketi YOK. **Silinen kod (üç kalem — bu planın onayıyla kullanıcı onayı ALINMIŞTIR [Ö8]):** (1) Görev 4 — `oturum-baslat-dialog.tsx`'teki istemci-taraflı org süzgeci `.filter((talep) => talep.organizationId === organizationId)` (3 satır; sunucuya taşınır); (2) Görev 5 — `okul-arama-dialog.tsx`'teki `fetchAdminOrganizations` importu + tam-liste `useQuery` bloğu + istemci-süzgeç `useMemo` gövdesi (sunucu aramasıyla DEĞİŞTİRİLİR); (3) Görev 9 — `sessions.tsx:44` ve `audit-listesi.tsx:86`'daki yerel `BASLIK_HUCRESI` sabit satırları (ortak sabite taşınır). Hiçbiri davranış kaybı değildir.
- Her görevin sonunda: ilgili vitest dosyaları + `npm run lint` + `npm run build`; DB görevlerinde ek olarak pgTAP tam süit; EAGER dosyaya dokunan görevde `npm run check:bundle` önce/sonra.
- vitest hata-dalı testleri: `createQueryClient` `retry: 1` (`apps/web/src/lib/query.ts:16`) → hata durumu ~1 sn'de oluşur; hata/yetkisiz bekleyen her `findBy*` `{ timeout: 3000 }` alır (repo emsali `admin-audit.test.tsx:141`) [Ö4].

---

## Kilit kararlar (KK)

| # | Karar | Gerekçe |
| :- | :- | :- |
| KK1 | "Açık Destek" KPI'ı ve nav rozeti YALNIZ `status = 'open'` sayar; etiket "Yanıt Bekleyen Destek" olur. `/admin`'in destek mini-kuyruğu `'acik'` (open+answered) ile beslenmeye DEVAM eder, farkı EKRANDA tek satır dipnot söyler [Ö9]. | `answered` = platform yanıtladı, sıra okulda (G37 RPC:173). Görünür sayı DÜŞER — kullanıcıya kapanışta söylenir. Kart listesi ile KPI'nın farklı ölçütü gizlenmez. |
| KK2 | Talep kuyruğu için YENİ RPC `admin_search_subscription_requests(p jsonb)`; eski `admin_list_subscription_requests(text)` + EF `list_requests` action'ı DOKUNULMADAN kalır — **tek tüketicisi `/admin` Genel Bakış'ın "Talep Kuyruğu" kartıdır (`routes/admin/index.tsx` `talepKuyruguQuery`)** [Ö7]. | P2 emsali (`admin_list_organizations` kaldı). Kartın da arama RPC'sine taşınması devir kartıdır (Görev 10). |
| KK3 | Talep imleci `(created_at, id)` ASC, karşılaştırma katı `>`; 51 çekilir, 50 döner, `daha_var = count(*) over () > 50`. `pending` sekmesi tasarım gereği org başına EN FAZLA 1 satır taşır (`subscription_requests_tek_pending`); 50+1 imleç asıl olarak `tumu`/`resolved`/`rejected` sekmelerinde iş görür — pgTAP sayfalama kanıtı da `resolved` üzerinden verilir [B1]. | Kuyruk FIFO (`created_at asc`, G36 sözleşmesi). Organizations'taki `desc/<` kalıbının kopya-yapıştırı BİLİNEN risk — pgTAP katı-sınır çifti bunu yakalar. |
| KK4 | `admin_list_support_tickets` opsiyonel `p_organization_id uuid default null` alır; **drop + create** (create-or-replace overload/42725 tuzağı, P3 dersi). Global `limit 200` KALIR. ACL eski imzadan AYNEN (`authenticated, service_role`) [Ö1]. P3'ün "diyalog ↔ /admin ↔ /admin/support aynı anahtar" önbellek paylaşımı BİLİNÇLİ bırakılır: diyalog artık okul-süzgeçli AYRI sorgu ister; bedeli açılışta +1 EF isteği, kazancı 200-tavanı gediğinin kapanması — doğru veri > paylaşılan önbellek [Ö10]. | Oturum-başlat diyaloğunun "200'den fazla açık talepte bu okulun talebi hiç gelmeyebilir" gediği kapanır; kuyruk ekranı için gerçek imleç YAPILMAZ (öncelik→zaman sırası keyset'e uygun değil; kuyruk 200'ü aşarsa dürüst uyarı şeridi). |
| KK5 | `/admin/requests` `?okul=<uuid>` filtresi alır; okul listesindeki "Bekleyen talebi var" rozeti `/admin/requests?durum=pending&okul=<id>`e Link olur. | Rozet tıklanabilirliği (denetim §2) ancak hedef URL'nin okulu taşımasıyla anlamlı. |
| KK6 | **(Kullanıcı kararı A)** `admin_search_organizations`'ın arama kapısı Türkçe-doğru olur: `translate(…,'İIı','iIi')` iki yanda da (`lower()` KULLANILMAZ — `lower('İ')` iki kod noktası döner, eşleşmez; yerel DB ölçümü: `'G İlk Adım' ilike '%ilk adım%'` = false, translate ile true; `ş≠s` korunur). ⌘K okul araması bu RPC'ye (`durum:'tumu'`, 300 ms debounce, `enabled` yalnız sorgu doluyken) geçer; istemci-taraflı ek süzme YAPILMAZ; ilk 8 satır. Bu düzeltme `/admin/organizations` arama kutusunun BUGÜN canlıdaki aynı hatasını da kapatır. | 50+ okulda limitsiz tam liste istemciye iniyordu; ürün adı "İLK ADIM PORTAL" — 'İ' eşleşmesi feda edilemez. pgTAP 100 dosyasında 'ilk adım' ↔ 'G96 İlk Adım Anaokulu' assert'i (Görev 2). |
| KK7 | "Yetkisiz" ayrımı tek yardımcı `yetkisizMi(error)` (messages.ts) + tek sözlük `yetkisizSayfa` (`denetim.yetkisiz` bu dizeyi TÜKETİR, ikiz yok [K12]); 6 admin ekranı + audit-listesi + kullanim-sekmesi AYNI görünümü alır: `UnauthorizedState` başlık+açıklama. **Tek şekil: erken `return` ile TAM SAYFA** (sekmeler/filtre şeridi yetkisiz durumda anlamsız) [K4]. `RequirePlatformAdmin` guard'ının fail-closed `/` yönlendirmesi DEĞİŞMEZ. | CLAUDE.md "her ekranda 4 durum"; guard bayrağı oturum sırasında alınan kullanıcıyı (ekran açıkken) yakalamaz — o an RPC `yetkisiz` fırlatır. Bayraksız kullanıcıya /admin'de "yetkisiz" ekranı GÖSTERİLMEZ (guard yönlendirir). |
| KK8 | Topbar'da operatör e-postası (`useSession().session.user.email`) + yalnız `import.meta.env.DEV`'de "Geliştirme" pili. Prod'da ortam pili YOK. | Kimlik teyidi; ortam ayrımı yalnız geliştirmede anlamlı. E-posta kullanıcı verisidir, i18n anahtarı yalnız sr-only etiket + pil metni. `vi.stubEnv('DEV', false)` vitest 4'te çalışır (repo emsali `tests/features/sistem-karti.test.tsx:88`) [U5]. |
| KK9 | Zil poll'u hata alınca `useOrganization().refetch()` çağırır (memberships tazelenir → tek-okullu kullanıcıda askıdaysa `organization` null → `enabled:false` → poll doğal durur → RequireOrg `/organization-suspended`'a yollar). Zil KENDİ askı RPC'sini çağırmaz; `retry` global kalır; interval 60 sn kalır. **Çok-okullu kullanıcıda** üyelik boşalmaz, aktif okul sessizce kayar, yönlendirme olmaz — bu paketin KAPSAMI DIŞI, devir kartı [U3]. | organization-suspended.tsx:20-31 tek-kaynak uyarısı (G38 sonsuz-döngü sınıfı hata). Geçici ağ hatasında poll durmaz. |
| KK10 | `admin-tablo.tsx` feature-yerel SUNUM bileşenidir: kolon başlıkları dizisi + tbody children + opsiyonel `kartlar`; TanStack/DataTable geri GETİRİLMEZ (G33 K4). Kart dalı yalnız 3 liste ekranında (okullar, talepler, destek); detail (3 blok) + sessions (2) + audit-listesi (1) yalnız ortak `TABLO_BASLIK_HUCRESI` sabiti + `scope="col"` alır. Üç liste ekranında başlık tipografisi ZATEN aynı (`text-caption font-semibold text-natural-text-muted` `<tr>`de) — tek görsel delta `py-3`→`h-11` ve `bg-natural-cream`in `<thead>`e taşınması [U1]. | Rapor §4 #6; 9 `<thead>` bloğunun 6'sı `scope`'suz, sabit iki dosyada kopya. |
| KK11 | Tablo ve kart AYNI anda DOM'dadır (`hidden md:block` / `md:hidden`) — JS medya sorgusu YOK. Testlerde çift eşleşme `within(screen.getByRole('table'))` ile daraltılır. | topbar.tsx/admin-shell.tsx'in mevcut `md:hidden` kalıbı. |
| KK12 | Destek kuyruğu tavan uyarısı `tickets.length >= 200` eşiğinde görünür; metin "olabilir" der (kesin sonda yok). Migration YOK. | Sessiz veri kaybı riskini dürüst metne çevirir; 201 çekmek RPC değişikliği ister — YAGNI. |
| KK13 | Doğrudan-RPC yolu (Görev 3/5) EF'in `assertRate` sayacını (`platform-admin/index.ts` 300/300) ATLAR — P2 emsali (`organizations-arama.ts`) ile aynı bilinçli kabul: KAPI 1 bayrak, 300 ms debounce, RPC'de `limit 51`, tek operatör [U2]. | Ek EF atlaması yalnız gecikme ekler; risk yüzeyi bayrak-kapılı okuma. §7.4 satırına tek cümle. |

---

## Dosya haritası

**Oluşturulacak**
- `supabase/migrations/20260901170000_g43_p4_destek_olcut.sql` — `admin_dashboard_stats` ölçütü (Görev 1)
- `supabase/migrations/20260901180000_g43_p4_liste_imlec.sql` — talep arama RPC + tickets org parametresi + organizations arama Türkçe düzeltmesi (Görev 2)
- `supabase/tests/database/100_g43_p4_liste_imlec.sql` — [Ö2] dizinde `95_g40`, `96_g41_sema_a/b`, `97_g41`, `98_g41_akis_a..d`, `99_g41_public` VAR; en büyük önek 99 → yeni dosya **100**. (Fikstür id öneki `96…` dosya numarasıyla ilgisizdir — P4 fikstür ailesi.)
- `apps/web/src/features/platform-admin/api/requests-arama.ts` — `fetchAdminSearchSubscriptionRequests` (Görev 3)
- `apps/web/src/features/platform-admin/components/admin-tablo.tsx` — `AdminTablo` + `AdminKart` + sabitler (Görev 9)
- `apps/web/tests/features/admin-tablo.test.tsx` (Görev 9)

**Değiştirilecek**
- `supabase/tests/database/89_g37_destek.sql` (Görev 1 — acik_destek assert'leri; Görev 2 — `:329` `has_function` imzası [B3]) · `supabase/functions/platform-admin/index.ts` (Görev 2 — `list_tickets`, satır ~403-411)
- `apps/web/src/features/platform-admin/messages.ts` (Görev 1, 3, 4, 6, 7 — yeni anahtarlar + `yetkisizMi`)
- `apps/web/src/features/platform-admin/api/{keys,support}.ts` + barrel **`apps/web/src/features/platform-admin/api.ts`** (`export * from './api/…'` biçimi; `api/index.ts` YOKTUR [K6])
- `apps/web/src/routes/admin/{requests,plans,sessions,index}.tsx`, `routes/admin/organizations/{index,detail}.tsx`, `routes/admin/support/index.tsx`
- `apps/web/src/features/platform-admin/components/{okul-arama-dialog,audit-listesi,kullanim-sekmesi}.tsx`
- `apps/web/src/features/support-session/components/oturum-baslat-dialog.tsx` (Görev 4)
- `apps/web/src/components/layout/{admin-shell,notification-bell}.tsx` (Görev 7, 8)
- Testler: `apps/web/tests/routes/{admin-requests,admin-support,admin-organizations,admin-plans,admin-sessions,admin-org-detail,admin-dashboard,admin-audit}.test.tsx`, `apps/web/tests/features/{okul-arama-dialog,oturum-baslat-dialog}.test.tsx`, `apps/web/tests/features/platform-admin-messages.test.ts`, `apps/web/tests/components/admin-shell.test.tsx`, `apps/web/tests/ui/kabuk-bildirim.test.tsx`, `apps/web/tests/design-guard.test.ts` (yalnız koşulur)
- Dokümanlar (Görev 10): `teknik-mimari.md` §7.4 + §5 sayaç (28 → 29), `docs/audit/43-platform-admin-denetimi.md` işaretleri, `CLAUDE.md` damga notu (`20260829180000` → `20260901180000`) + trailer yazımı.

---

### Task 1: "Yanıt Bekleyen Destek" ölçütü (B1)

**Files:**
- Create: `supabase/migrations/20260901170000_g43_p4_destek_olcut.sql`
- Modify: `supabase/tests/database/89_g37_destek.sql` (close bloğu ~438-452; `plan(98)` → `plan(100)`; blok yorum numaraları [K2])
- Modify: `apps/web/src/features/platform-admin/messages.ts` (`stat.acikDestek` ~205; `destek.kuyrukDipnot` YENİ [Ö9])
- Modify: `apps/web/src/routes/admin/index.tsx` (KPI yorumu ~157-171; destek mini-kuyruğu kartına dipnot ~105-108 civarı kartın altı), `apps/web/src/components/layout/admin-shell.tsx` (rozet yorumu — kod aynı)
- Test: `apps/web/tests/routes/admin-dashboard.test.tsx` (+1: dipnot görünür)

**Interfaces:**
- Consumes: `admin_dashboard_stats()` → jsonb (`20260901110000_g43_dashboard_olcut.sql`), `DashboardStats.acikDestek` (api/dashboard.ts), nav rozeti `rozetler.acikDestek` (admin-shell.tsx), `PLATFORM_ADMIN_METIN.dashboard.dagilimDipnot` dipnot kalıbı (messages.ts ~220).
- Produces: `acik_destek` = `count(*) from support_tickets where status = 'open'`. Alan adı/tipi DEĞİŞMEZ. Yeni sözlük anahtarı `destek.kuyrukDipnot`.

- [ ] **Step 1: pgTAP 89'daki close bloğunu yeni ölçüte göre yeniden yaz (kırmızı beklenir)**

`supabase/tests/database/89_g37_destek.sql` close bloğundaki mevcut 4 assert'i (set_config + ok ≥20 + lives_ok close + throws_ok tekrar-kapama + is once-1; `grep -n "acik_destek_once" …` ile bul) şu 6 assert'le DEĞİŞTİR; dosya başındaki `select plan(98);` → `select plan(100);`:

```sql
-- close (89-94): G43 P4 Görev 1 — `acik_destek` artık YALNIZ status='open' sayar
-- (answered = platform yanıtladı, sıra okulda; 20260901170000). 'B89 istek' bu
-- noktada answered (admin reply sonrası) → kapatılması sayacı DEĞİŞTİRMEZ; open
-- olan 'B89 dolgu 1' kapatılınca tam 1 azalır.
select set_config('pgtap.acik_destek_once', (admin_dashboard_stats()->>'acik_destek'), false);
select ok(current_setting('pgtap.acik_destek_once')::int >= 20,
  'stats: acik_destek yalniz open sayar (A89 sorusu + 19 dolgu >= 20)');
select lives_ok(
  $q$select admin_close_support_ticket((select r.id from admin_list_support_tickets('acik') r where r.title = 'B89 istek'))$q$,
  'admin close: talep kapatilir');
select throws_ok(
  $q$select admin_close_support_ticket((select r.id from admin_list_support_tickets('closed') r where r.title = 'B89 istek'))$q$,
  'P0001','gecersiz_durum','admin close: zaten kapali talep tekrar kapatilamaz');
select is(
  (admin_dashboard_stats()->>'acik_destek')::int, current_setting('pgtap.acik_destek_once')::int,
  'stats: answered talep kapatilinca acik_destek DEGISMEZ (answered sayilmiyor)');
select lives_ok(
  $q$select admin_close_support_ticket((select r.id from admin_list_support_tickets('acik') r where r.title = 'B89 dolgu 1'))$q$,
  'admin close: open dolgu talebi kapatilir');
select is(
  (admin_dashboard_stats()->>'acik_destek')::int, current_setting('pgtap.acik_destek_once')::int - 1,
  'stats: open talep kapatilinca acik_destek tam 1 azalir');
```

Aynı dosyadaki blok yorumları güncellenir [K2]: `-- close (89-92)` → `(89-94)`, `-- Doğrulama superuser'la (93-94)` → `(95-96)`, `-- Bekçiler (95-98)` → `(97-100)`. ⚠ 'B89 dolgu 1' fikstürde `'B89 dolgu ' || g` üreteciyle doğar (status default `open`, org B89). Dosyanın ilerisinde dolguları sayan/kapatan başka assert varsa (`grep -n "dolgu" 89_g37_destek.sql`) sayımları buna göre düzelt ve raporda belirt.

- [ ] **Step 2: Kırmızıyı gör**

Run: `npx -y supabase@2.116.0 test db`
Expected [K3]: 89 dosyasında **TEK** assert FAIL — `answered talep kapatilinca acik_destek DEGISMEZ` (eski ölçütte `once - 1` gelir). Diğer iki yeni assert eski ölçütte de geçer; bu normaldir. Diğer dosyalar PASS.

- [ ] **Step 3: Migration'ı yaz**

`supabase/migrations/20260901170000_g43_p4_destek_olcut.sql`:

```sql
-- G43 Paket 4 Görev 1 (B1) — admin_dashboard_stats: 'acik_destek' ölçütü
-- YALNIZ status='open' (yanıt bekleyen). 'answered' = platform yanıtladı, sıra
-- okulda (20260828170000:173 admin_reply_support_ticket answered'a çeker) —
-- KPI kartı ve nav rozeti bunları "acil" gibi sayıyordu (denetim §6).
-- ROLLBACK:
--   20260901110000_g43_dashboard_olcut.sql'deki admin_dashboard_stats tanımını
--   ('acik_destek' … where t.status in ('open','answered')) AYNEN geri uygula.
--
-- Gövde 20260901110000'den AYNEN kopyalanır; TEK FARK 'acik_destek' satırı.
-- ACL: yeni ACL satırı GEREKMEZ — ACL kaynağı 20260828170000_g37_destek_admin_rpc.sql
-- :391-392 (revoke execute … from public + grant execute … to authenticated,
-- service_role); `create or replace` mevcut ACL'i KORUR. [Ö12]
```

Bu yorumun altına `20260901110000_g43_dashboard_olcut.sql` dosyasındaki `create or replace function public.admin_dashboard_stats()` bloğunu (`create` satırından kapanış `$$;` satırına kadar, ara yorumlar dahil) AYNEN yapıştır ve yalnız şu satırı değiştir:

```sql
    'acik_destek', (
      select count(*) from support_tickets t where t.status = 'open'
    ),
```

Doğrulama (**Bash aracıyla** [K9]): `diff <(sed -n '/create or replace function public.admin_dashboard_stats/,/^\$\$;/p' supabase/migrations/20260901110000_g43_dashboard_olcut.sql) <(sed -n '/create or replace function public.admin_dashboard_stats/,/^\$\$;/p' supabase/migrations/20260901170000_g43_p4_destek_olcut.sql)` çıktısı YALNIZ o tek satır çifti olmalı — raporda çıktıyı göster. (PowerShell'de: iki `sed` çıktısını scratchpad'e yazıp `Compare-Object (Get-Content a.txt) (Get-Content b.txt)`.)

- [ ] **Step 4: Yeşili gör**

Run: `npx -y supabase@2.116.0 db reset` → `npx -y supabase@2.116.0 test db`.
Expected: tamamı PASS; 89 dosyası 100/100. `87_g35_platform_panel.sql` (`acik_destek >= 0`) etkilenmez.

- [ ] **Step 5: İstemci etiketi + dipnot + yorumlar**

`messages.ts` `dashboard.stat.acikDestek`:

```ts
      // G43 P4 Görev 1 (KK1) — ölçüt YALNIZ status='open' (yanıt bekleyen);
      // 'Açık Destek Talebi' etiketi answered'ı da kapsıyormuş izlenimi veriyordu.
      acikDestek: 'Yanıt Bekleyen Destek',
```

`messages.ts` `destek` nesnesine (`kartaGit`'in yanına) [Ö9]:

```ts
    // G43 P4 Görev 1 (KK1) — /admin mini kuyruğu 'acik' (open+answered) ile
    // beslenir, KPI yalnız open sayar; fark EKRANDA söylenir.
    kuyrukDipnot: 'Bu listede yanıtlanmış talepler de görünür; yukarıdaki sayı yalnız yanıt bekleyenleri sayar.',
```

`routes/admin/index.tsx`: destek mini-kuyruğu kartının (`fetchAdminSupportTickets('acik')` ile beslenen) içeriğinin ALTINA `dagilimDipnot` emsaliyle aynı biçimde `<p className="text-caption text-natural-text-muted">{PLATFORM_ADMIN_METIN.destek.kuyrukDipnot}</p>`; KPI Stat bloğunun üstündeki yoruma tek satır: `// G43 P4 Görev 1 — değer artık yalnız 'open' (KK1); kart/rozet aynı alandan beslenir.` `admin-shell.tsx`'te rozetin `acikDestek` okuduğu yere aynı tek satır.

- [ ] **Step 6: vitest (+1) + kalite kapıları**

`admin-dashboard.test.tsx`'e: `it('destek mini kuyruğu kartı KPI/liste ölçüt farkını dipnotla söyler (KK1)', …)` — mevcut başarılı-veri fikstürüyle `await screen.findByText(PLATFORM_ADMIN_METIN.destek.kuyrukDipnot)`.

Run (apps/web içinde): `npx vitest run tests/routes/admin-dashboard.test.tsx tests/components/admin-shell.test.tsx tests/features/platform-admin-messages.test.ts` → PASS. `npm run lint` → 0 hata. `npm run build` → OK.

- [ ] **Step 7: Commit**

```bash
git add supabase/migrations/20260901170000_g43_p4_destek_olcut.sql supabase/tests/database/89_g37_destek.sql apps/web/src/features/platform-admin/messages.ts apps/web/src/routes/admin/index.tsx apps/web/src/components/layout/admin-shell.tsx apps/web/tests/routes/admin-dashboard.test.tsx
git commit -m "fix(admin): G43 P4 Görev 1 — Açık Destek ölçütü yalnız yanıt bekleyenleri sayar (status='open')" -m "answered talepler platformun yanıtladığı, sırası okulda olan taleplerdir; KPI kartı ve nav rozeti bunları da sayıyordu. admin_dashboard_stats ölçütü daraltıldı, pgTAP 89 close bloğu answered/open ayrımını kanıtlar (plan 98→100), etiket 'Yanıt Bekleyen Destek'; mini kuyruk kartına ölçüt-farkı dipnotu." -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 2: Talep arama RPC'si + destek listesine okul parametresi + Türkçe arama düzeltmesi (B2 — DB + EF; KK6-A)

**Files:**
- Create: `supabase/migrations/20260901180000_g43_p4_liste_imlec.sql`
- Create: `supabase/tests/database/100_g43_p4_liste_imlec.sql`
- Modify: `supabase/tests/database/89_g37_destek.sql:329` (`has_function` imzası `array['text']` → `array['text','uuid']`) [B3]
- Modify: `supabase/functions/platform-admin/index.ts` (`list_tickets` action bloğu, ~403-411 — `if (error) return errorResponse(error);` satırı dahil) [K7]

**Interfaces:**
- Consumes: `admin_search_organizations(p jsonb)` gövdesi (`20260901140000:9-129`), `admin_list_subscription_requests` gövdesi (`20260901140000:141-177`), `admin_list_support_tickets(text)` gövdesi + ACL (`20260828170000:33-73`, ACL `:285-287`), KAPI/cast-sarma kalıbı.
- Produces:
  - `public.admin_search_subscription_requests(p jsonb) returns table (id uuid, organization_id uuid, organization_name text, type text, target_plan_code text, target_plan_name text, note text, status text, resolution_note text, created_at timestamptz, resolved_at timestamptz, daha_var boolean)`; `p` = `{ durum: 'tumu'|'pending'|'resolved'|'rejected', organization_id?: uuid|null, imlec_ts?: text|null, imlec_id?: uuid|null }`; sıra `created_at asc, id asc`; imleç `>`; 50 satır + `daha_var`.
  - `public.admin_list_support_tickets(p_status text default null, p_organization_id uuid default null)` — dönüş kolonları ve sıra AYNEN; org süzgeci; eski tek-parametreli imza DROP; ACL `authenticated, service_role`.
  - `public.admin_search_organizations(p jsonb)` — create or replace; YALNIZ KAPI 5 + `where` satırı değişir (translate).
  - EF `list_tickets` action: `{ status?: string|null, organizationId?: string|null }` → RPC `p_status`, `p_organization_id`.

- [ ] **Step 1: pgTAP 100 dosyasını yaz (kırmızı beklenir — fonksiyon yok)**

Dosya adı teyidi: `ls supabase/tests/database | grep -E '^(9[5-9]|1[0-9][0-9])_'` → `95_g40…`, `96_g41_sema_a/b`, `97_`, `98_×4`, `99_` var; `100_` yok. `supabase/tests/database/100_g43_p4_liste_imlec.sql`:

```sql
-- G43 Paket 4 Görev 2 — admin_search_subscription_requests(p jsonb) (talep
-- kuyruğu 50+1 imleç, asc/>) + admin_list_support_tickets(text, uuid) org
-- süzgeci + admin_search_organizations Türkçe 'İ' düzeltmesi (KK6-A).
-- Kaynak: 20260901180000_g43_p4_liste_imlec.sql. Fikstür kalıbı
-- 93_g43_liste_rpc.sql AYNEN. ID öneki '96' (dosya numarasıyla ilgisiz;
-- P4 fikstür ailesi).
--
-- ⚠ SEED UYARISI: seed.sql fikstür dışı talep/okul içerebilir → sayımlar
-- organization_id süzgeciyle fikstüre DARALTILIR; 'tumu' için yalnız >=.
-- ⚠ DB KISITLARI: subscription_requests_tek_pending (org başına EN FAZLA 1
-- pending) → fikstür org başına tek pending taşır, 52'lik yığın 'resolved'
-- basılır; support_tickets_status_closed_check → 'closed' satır closed_at/
-- closed_by/closed_by_side üçlüsüyle basılır. [B1/B2]
-- ⚠ ZAMANLAMA: aynı transaction'da doğan satırların created_at'i EŞİTTİR →
-- keyset'in id kanadı belirleyicidir; yığın id'leri 96909090-…-00xx sıralıdır.
begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

-- ═══ Kurulum (superuser) ═══
insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','aaaaaa96-0000-0000-0000-000000000001','authenticated','authenticated','owner-a96@test.local'),
  ('00000000-0000-0000-0000-000000000000','eeeeee96-0000-0000-0000-000000000001','authenticated','authenticated','padmin-96@test.local');
update profiles set is_platform_admin = true where id = 'eeeeee96-0000-0000-0000-000000000001';

insert into organizations (id, name, slug, status) values
  ('96101010-1010-1010-1010-101010101011','G96 İlk Adım Anaokulu','g96-ilk-adim-test','active'),
  ('96101010-1010-1010-1010-101010101012','G96 Bulut Kreş','g96-bulut-test','active'),
  ('96101010-1010-1010-1010-101010101013','G96 Yığın Okulu','g96-yigin-test','active');
insert into organization_members (organization_id, user_id, role, status) values
  ('96101010-1010-1010-1010-101010101011','aaaaaa96-0000-0000-0000-000000000001','owner','active');

-- A96: 1 pending + 2 resolved; B96: 1 pending. ⚠ subscription_requests_tek_pending
-- (20260828120000:43-45) org başına EN FAZLA 1 pending'e izin verir — fikstür buna uyar.
-- (Kolonlar 20260828120000_g36_talep_sema.sql'den; ek zorunlu kolon varsa fikstüre EKLE.)
insert into subscription_requests (id, organization_id, requested_by, type, target_plan_code, note, status) values
  ('96202020-2020-2020-2020-202020202021','96101010-1010-1010-1010-101010101011','aaaaaa96-0000-0000-0000-000000000001','upgrade','pro','A96 birinci','pending'),
  ('96202020-2020-2020-2020-202020202022','96101010-1010-1010-1010-101010101011','aaaaaa96-0000-0000-0000-000000000001','extend',null,'A96 ikinci','resolved'),
  ('96202020-2020-2020-2020-202020202023','96101010-1010-1010-1010-101010101011','aaaaaa96-0000-0000-0000-000000000001','cancel',null,'A96 ucuncu','resolved'),
  ('96202020-2020-2020-2020-202020202024','96101010-1010-1010-1010-101010101012','aaaaaa96-0000-0000-0000-000000000001','upgrade','pro','B96 birinci','pending');

-- Destek: A96 2 açık (open+answered) + 1 kapalı (üçlüyle); B96 1 açık.
insert into support_tickets (id, organization_id, opened_by, category, priority, title, status,
                             closed_at, closed_by, closed_by_side) values
  ('96303030-3030-3030-3030-303030303031','96101010-1010-1010-1010-101010101011','aaaaaa96-0000-0000-0000-000000000001','problem','normal','A96 acik','open',      null,null,null),
  ('96303030-3030-3030-3030-303030303032','96101010-1010-1010-1010-101010101011','aaaaaa96-0000-0000-0000-000000000001','request','high',  'A96 yanitli','answered', null,null,null),
  ('96303030-3030-3030-3030-303030303033','96101010-1010-1010-1010-101010101011','aaaaaa96-0000-0000-0000-000000000001','question','low', 'A96 kapali','closed',   now(),'eeeeee96-0000-0000-0000-000000000001','platform'),
  ('96303030-3030-3030-3030-303030303034','96101010-1010-1010-1010-101010101012','aaaaaa96-0000-0000-0000-000000000001','problem','normal','B96 acik','open',      null,null,null);

-- ═══ Yapı (1-3) ═══
select has_function('public','admin_search_subscription_requests', array['jsonb'], 'search_requests: fonksiyon var');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = 'admin_list_support_tickets'), 1,
  'list_tickets: TEK imza (eski text imzası DROP edildi, overload YOK)');
select ok(not has_function_privilege('anon','public.admin_search_subscription_requests(jsonb)','execute'),
  'search_requests: anon EXECUTE yok (G40)');

-- ═══ Kapılar — bayraksız owner (4) ═══
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"aaaaaa96-0000-0000-0000-000000000001","role":"authenticated"}',true);
select throws_ok($q$select * from admin_search_subscription_requests('{"durum":"tumu"}'::jsonb)$q$,
  'P0001','yetkisiz','search_requests: bayraksiz yetkisiz');

-- ═══ Kapılar — padmin (5-9) ═══
select set_config('request.jwt.claims','{"sub":"eeeeee96-0000-0000-0000-000000000001","role":"authenticated"}',true);
select throws_ok($q$select * from admin_search_subscription_requests(null)$q$,
  'P0001','gecersiz_girdi','search_requests: p null reddedilir');
select throws_ok($q$select * from admin_search_subscription_requests('{"durum":"acik"}'::jsonb)$q$,
  'P0001','gecersiz_girdi','search_requests: katalog disi durum reddedilir');
select throws_ok($q$select * from admin_search_subscription_requests('{"durum":"tumu","imlec_ts":"2026-01-01T00:00:00Z"}'::jsonb)$q$,
  'P0001','gecersiz_girdi','search_requests: tek kanatli imlec reddedilir');
select throws_ok($q$select * from admin_search_subscription_requests('{"durum":"tumu","organization_id":"bozuk"}'::jsonb)$q$,
  'P0001','gecersiz_girdi','search_requests: bozuk organization_id gecersiz_girdi (cast-sarma)');
select throws_ok($q$select * from admin_search_subscription_requests('{"durum":"tumu","imlec_ts":"dun","imlec_id":"96202020-2020-2020-2020-202020202021"}'::jsonb)$q$,
  'P0001','gecersiz_girdi','search_requests: bozuk imlec_ts gecersiz_girdi (cast-sarma)');

-- ═══ Süzgeçler (10-14) ═══
select ok((select count(*) from admin_search_subscription_requests('{"durum":"tumu"}'::jsonb)) >= 4,
  'search_requests: tumu fiksturun 4 talebini kapsar');
select is((select count(*)::int from admin_search_subscription_requests('{"durum":"pending","organization_id":"96101010-1010-1010-1010-101010101011"}'::jsonb)), 1,
  'search_requests: pending + org A96 = 1 (tek-pending index''i)');
select is((select count(*)::int from admin_search_subscription_requests('{"durum":"tumu","organization_id":"96101010-1010-1010-1010-101010101012"}'::jsonb)), 1,
  'search_requests: org B96 = 1 (org suzgeci)');
select is((select r.target_plan_name from admin_search_subscription_requests('{"durum":"pending","organization_id":"96101010-1010-1010-1010-101010101012"}'::jsonb) r), 'Pro',
  'search_requests: plan adi join (pro → Pro)');
-- KK6-A — Türkçe 'İ'/'ı' duyarsız arama (yerel DB ölçümü: translate'siz ilike FALSE).
select is((select count(*)::int from admin_search_organizations('{"durum":"tumu","arama":"ilk adım"}'::jsonb)
           where organization_name = 'G96 İlk Adım Anaokulu'), 1,
  'search_organizations: kucuk harf "ilk adım" sorgusu "İlk Adım"i bulur (translate, KK6-A)');

-- ═══ Sıra + imleç — 52'lik 'resolved' yığın (15-19) ═══
reset role;
insert into subscription_requests (id, organization_id, requested_by, type, target_plan_code, note, status)
select ('96909090-9090-9090-9090-9090909090' || lpad(g::text, 2, '0'))::uuid,
       '96101010-1010-1010-1010-101010101013','aaaaaa96-0000-0000-0000-000000000001','extend',null,'yigin ' || g,'resolved'
from generate_series(0, 51) g;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"eeeeee96-0000-0000-0000-000000000001","role":"authenticated"}',true);

create temp table s96_sayfa1 as
  select * from admin_search_subscription_requests('{"durum":"resolved","organization_id":"96101010-1010-1010-1010-101010101013"}'::jsonb);
select is((select count(*)::int from s96_sayfa1), 50, 'search_requests: ilk sayfa 50 satir');
select ok((select bool_and(daha_var) from s96_sayfa1), 'search_requests: ilk sayfa daha_var = true');
select is((select note from s96_sayfa1 order by created_at asc, id asc limit 1), 'yigin 0',
  'search_requests: sira asc — ilk satir en kucuk id (yigin 0)');

create temp table s96_sayfa2 as
  select * from admin_search_subscription_requests(jsonb_build_object(
    'durum','resolved','organization_id','96101010-1010-1010-1010-101010101013',
    'imlec_ts',(select created_at from s96_sayfa1 order by created_at desc, id desc limit 1),
    'imlec_id',(select id from s96_sayfa1 order by created_at desc, id desc limit 1)));
select is((select count(*)::int from s96_sayfa2), 2, 'search_requests: ikinci sayfa 2 satir (52-50)');
select ok((select not bool_or(daha_var) from s96_sayfa2), 'search_requests: ikinci sayfa daha_var = false');

-- ═══ Katı sınır (20-21) ═══
select is((select count(*)::int from admin_search_subscription_requests(jsonb_build_object(
    'durum','resolved','organization_id','96101010-1010-1010-1010-101010101013',
    'imlec_ts',(select created_at from s96_sayfa2 order by created_at desc, id desc limit 1),
    'imlec_id',(select id from s96_sayfa2 order by created_at desc, id desc limit 1)))), 0,
  'search_requests: son satirin kendi imleciyle sonuc YOK (kati >)');
select is((select count(*)::int from admin_search_subscription_requests(jsonb_build_object(
    'durum','resolved','organization_id','96101010-1010-1010-1010-101010101013',
    'imlec_ts',(select created_at from s96_sayfa2 order by created_at asc, id asc limit 1),
    'imlec_id',(select id from s96_sayfa2 order by created_at asc, id asc limit 1)))), 1,
  'search_requests: sondan bir onceki imleciyle YALNIZ son satir doner');

-- ═══ list_tickets org süzgeci (22-23) ═══
select is((select count(*)::int from admin_list_support_tickets('acik','96101010-1010-1010-1010-101010101011')), 2,
  'list_tickets: acik + org A96 = 2 (open+answered, kapali haric)');
select is((select count(*)::int from admin_list_support_tickets('acik','96101010-1010-1010-1010-101010101012')), 1,
  'list_tickets: acik + org B96 = 1');

reset role;
select * from finish();
rollback;
```

⚠ `subscription_requests` ve `support_tickets` insert kolonları migration şemalarından (`20260828120000_g36_talep_sema.sql`, `20260828150000_g37_destek_sema.sql`) DOĞRULANIR; zorunlu ek kolon varsa fikstür ona uydurulur — assert mantığı değişmez. `plans` tablosunda `pro` kodunun adı `Pro` değilse assert 13 gerçek ada uydurulur (raporda yazılır).

- [ ] **Step 2: Kırmızıyı gör**

Run: `npx -y supabase@2.116.0 test db`
Expected: 100 dosyası FAIL (`has_function` + sonrakiler; assert 14 de FAIL — translate henüz yok), `95_g40_grant_paritesi` PASS, 89 PASS (henüz imza değişmedi).

- [ ] **Step 3: Migration'ı yaz**

`supabase/migrations/20260901180000_g43_p4_liste_imlec.sql`:

```sql
-- G43 Paket 4 Görev 2 (B2 + KK6-A) —
-- (1) admin_search_subscription_requests(p jsonb): talep kuyruğu için
--     admin_search_organizations (20260901140000:9-129) kalıbı — KAPI sırası +
--     cast-sarma dörtlüsü + 50+1 keyset; FARK: sıra `created_at asc, id asc`
--     (G36 FIFO sözleşmesi) → imleç karşılaştırması `>` (KK3).
-- (2) admin_list_support_tickets: opsiyonel p_organization_id (KK4) — DROP +
--     CREATE (create-or-replace parametre sayısı değişince OVERLOAD üretir, eski
--     gövde asılı kalır ve PostgREST 42725 belirsizlik verir — P3 Görev 1 dersi).
--     ACL eski imzadan AYNEN taşınır (20260828170000:285-287).
-- (3) admin_search_organizations: KAPI 5 + where — Türkçe 'İ'/'ı' duyarsızlığı
--     (KK6-A). `lower()` KULLANILMAZ: lower('İ') = 'i' + U+0307 (iki kod noktası),
--     eşleşmez. İki yan da AYNI translate'ten geçer. Yerel ölçüm: 'G İlk Adım'
--     ilike '%ilk adım%' = false; translate(…,'İIı','iIi') ile true; 'Işıl' ~
--     'isil' false kalır (ş≠s, doğru). Bu düzeltme /admin/organizations arama
--     kutusunun canlıdaki aynı hatasını da kapatır.
-- Eski admin_list_subscription_requests(text) + EF list_requests DOKUNULMADAN
-- kalır (KK2 — tek tüketici /admin Genel Bakış talep kartı).
-- ROLLBACK:
--   drop function if exists public.admin_search_subscription_requests(jsonb);
--   drop function if exists public.admin_list_support_tickets(text, uuid);
--   -- admin_list_support_tickets(text): 20260828170000_g37_destek_admin_rpc.sql
--   -- :33-73 tanımını ve :285-287 ACL satırlarını AYNEN geri uygula.
--   -- admin_search_organizations: 20260901140000_g43_liste_rpc.sql:9-129 gövdesini
--   -- AYNEN geri uygula (translate'siz KAPI 5 + where).

create or replace function public.admin_search_subscription_requests(p jsonb)
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  type text,
  target_plan_code text,
  target_plan_name text,
  note text,
  status text,
  resolution_note text,
  created_at timestamptz,
  resolved_at timestamptz,
  daha_var boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_durum text;
  v_org uuid;
  v_imlec_ts timestamptz;
  v_imlec_id uuid;
begin
  -- KAPI 1: platform bayrağı (admin_list_audit literali AYNEN; `p` = profiles alias'ı).
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  -- KAPI 2: p null.
  if p is null then raise exception 'gecersiz_girdi'; end if;

  -- KAPI 3: durum — kapalı dörtlü, sessiz varsayılan YOK.
  v_durum := p->>'durum';
  if v_durum is null or v_durum not in ('tumu','pending','resolved','rejected') then
    raise exception 'gecersiz_girdi';
  end if;

  -- KAPI 4: organization_id + imleç çifti — cast-sarma dörtlüsü (20260822120000:66-83).
  begin
    v_org := nullif(p->>'organization_id','')::uuid;
    v_imlec_ts := nullif(p->>'imlec_ts','')::timestamptz;
    v_imlec_id := nullif(p->>'imlec_id','')::uuid;
  exception when invalid_text_representation or invalid_datetime_format
    or datetime_field_overflow or numeric_value_out_of_range then
    raise exception 'gecersiz_girdi';
  end;
  if (v_imlec_ts is null) <> (v_imlec_id is null) then
    raise exception 'gecersiz_girdi';
  end if;

  return query
  select
    sr.id,
    sr.organization_id,
    o.name,
    sr.type,
    sr.target_plan_code,
    pl.name,
    sr.note,
    sr.status,
    sr.resolution_note,
    sr.created_at,
    sr.resolved_at,
    (count(*) over ()) > 50            -- pencere dış LIMIT'ten ÖNCE 51'lik ara kümeyi sayar
  from (
    select sr2.*
    from subscription_requests sr2
    where (v_durum = 'tumu' or sr2.status = v_durum)
      and (v_org is null or sr2.organization_id = v_org)
      and (v_imlec_ts is null or (sr2.created_at, sr2.id) > (v_imlec_ts, v_imlec_id))
    order by sr2.created_at asc, sr2.id asc
    limit 51                            -- 50 sayfa + 1 "daha var mı" sondası
  ) sr
  join organizations o on o.id = sr.organization_id
  left join plans pl on pl.code = sr.target_plan_code
  order by sr.created_at asc, sr.id asc
  limit 50;
end;
$$;

revoke all on function public.admin_search_subscription_requests(jsonb) from public, anon, authenticated;
grant execute on function public.admin_search_subscription_requests(jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════
-- admin_list_support_tickets(text, uuid) — 20260828170000:33-73 gövdesi AYNEN
-- + org süzgeci (where'e AND; mevcut OR zinciri PARANTEZE alınır).
-- ════════════════════════════════════════════════════════════════════
drop function if exists public.admin_list_support_tickets(text);

create function public.admin_list_support_tickets(p_status text default null, p_organization_id uuid default null)
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  category text,
  priority text,
  title text,
  status text,
  last_message_at timestamptz,
  created_at timestamptz,
  has_attachment boolean,
  okunmamis boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
    raise exception 'yetkisiz';
  end if;

  if p_status is not null and p_status not in ('acik','closed') then
    raise exception 'gecersiz_girdi';
  end if;

  return query
  select t.id, t.organization_id, o.name, t.category, t.priority, t.title, t.status,
         t.last_message_at, t.created_at,
         (t.attachment_path is not null),
         (t.last_message_at > coalesce(t.platform_last_read_at, '-infinity'::timestamptz))
  from support_tickets t
  join organizations o on o.id = t.organization_id
  where (p_status is null
     or (p_status = 'acik' and t.status in ('open','answered'))
     or (p_status = 'closed' and t.status = 'closed'))
    and (p_organization_id is null or t.organization_id = p_organization_id)
  order by case t.priority when 'high' then 0 when 'normal' then 1 else 2 end,
           t.last_message_at asc
  limit 200;
end;
$$;

-- G40: yeni imza = YENİ fonksiyon → ACL sıfırdan yazılır. ACL eski imzadan
-- AYNEN taşındı (20260828170000:285-287): 6 destek RPC'sinin tamamı
-- `authenticated, service_role` alır; bu pakette ACL DARALTILMAZ. [Ö1]
revoke all on function public.admin_list_support_tickets(text, uuid) from public, anon, authenticated;
grant execute on function public.admin_list_support_tickets(text, uuid) to authenticated, service_role;
```

Sonra `admin_search_organizations` bloğu: `20260901140000_g43_liste_rpc.sql:9-129`'daki `create or replace function public.admin_search_organizations(p jsonb) … $$;` gövdesini AYNEN yapıştır ve YALNIZ iki yeri değiştir:

```sql
  -- KAPI 5: arama — opsiyonel; G43 P4 (KK6-A): Türkçe 'İ'/'ı' duyarsızlığı —
  -- iki yan da AYNI translate'ten geçer (`lower()` KULLANILMAZ, dosya başı notu).
  -- translate ÖNCE, escape SONRA: hedef küme 'i/I/i' joker karakter ÜRETMEZ.
  v_arama := nullif(trim(p->>'arama'),'');
  if v_arama is not null then
    v_arama := '%' || replace(replace(replace(translate(v_arama,'İIı','iIi'),'\','\\'),'%','\%'),'_','\_') || '%';
  end if;
```

ve iç alt sorguda:

```sql
    where (v_arama is null or translate(o2.name,'İIı','iIi') ilike v_arama escape '\')
```

ACL: `create or replace` mevcut ACL'i korur (`20260901140000:130-131`), yeni grant satırı GEREKMEZ. Doğrulama (**Bash**): `diff <(sed -n '/create or replace function public.admin_search_organizations/,/^\$\$;/p' supabase/migrations/20260901140000_g43_liste_rpc.sql) <(sed -n '/create or replace function public.admin_search_organizations/,/^\$\$;/p' supabase/migrations/20260901180000_g43_p4_liste_imlec.sql)` → yalnız KAPI 5 yorum/satırları + where satırı; raporda göster.

- [ ] **Step 4: 89:329 imzası + yeşili gör**

`89_g37_destek.sql:329`:

```sql
select has_function('public','admin_list_support_tickets', array['text','uuid'],
  'admin_list_support_tickets var (text, uuid — G43 P4 Görev 2)');
```

Run: `npx -y supabase@2.116.0 db reset` → `npx -y supabase@2.116.0 test db`.
Expected: 100 dosyası 23/23 PASS; **89 = 100/100** (satır 329 yeni imzaya güncellendi — pgTAP `has_function` default'lu parametreleri de sayar, `88_g36_talep_merkezi.sql:42` emsali; tek parametreli çağrılar `default null` ile çözülür); `93_g43_liste_rpc` PASS (translate mevcut assert'leri bozmaz — 'Ayşe'/'%_Joker' aramaları ASCII-eşdeğer); `95_g40_grant_paritesi` PASS; toplam süit yeşil.

- [ ] **Step 5: EF `list_tickets` action'ı** [K7]

`supabase/functions/platform-admin/index.ts` `list_tickets` bloğunun başını (rpc çağrısı dahil, `if (error) return errorResponse(error);` satırına KADAR) şöyle değiştir; `errorResponse` satırı ve sonrası AYNEN kalır:

```ts
    if (action === 'list_tickets') {
      const { status, organizationId } = body;
      if (status !== undefined && status !== null && typeof status !== 'string') {
        return json(400, { error: 'gecersiz_girdi' });
      }
      // G43 P4 Görev 2 (KK4) — opsiyonel okul süzgeci; RPC null'da tüm okullar.
      if (organizationId !== undefined && organizationId !== null && typeof organizationId !== 'string') {
        return json(400, { error: 'gecersiz_girdi' });
      }
      const { data, error } = await userClient.rpc('admin_list_support_tickets', {
        p_status: status ?? null,
        p_organization_id: organizationId ?? null,
      });
      if (error) return errorResponse(error);
```

Dosya başı yorumuna (satır ~27) tek satır: `// G43 P4 Görev 2 — list_tickets opsiyonel organizationId (RPC p_organization_id).`

- [ ] **Step 6: EF derleme kontrolü**

Run: `deno check supabase/functions/platform-admin/index.ts` (deno yoksa: `git diff` ile sözdizimi gözle doğrulanır, raporda "deno yok" yazılır; deploy Actions'ındır).

- [ ] **Step 7: Commit**

```bash
git add supabase/migrations/20260901180000_g43_p4_liste_imlec.sql supabase/tests/database/100_g43_p4_liste_imlec.sql supabase/tests/database/89_g37_destek.sql supabase/functions/platform-admin/index.ts
git commit -m "feat(admin): G43 P4 Görev 2 — talep kuyruğu arama RPC'si (50+1 imleç, asc), destek listesine okul süzgeci, okul aramasında Türkçe İ düzeltmesi" -m "admin_search_subscription_requests(p jsonb): admin_search_organizations kalıbı FIFO sırasıyla; admin_list_support_tickets drop+create ile p_organization_id aldı (overload tuzağı; ACL eski imzadan aynen). admin_search_organizations KAPI 5: translate('İIı','iIi') iki yanda — lower('İ') iki kod noktası döndüğünden ilike 'İlk Adım'ı 'ilk' ile bulamıyordu (canlıdaki hata). EF list_tickets organizationId geçirir. pgTAP 100 (23 assert) + 89:329 imza." -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 3: `/admin/requests` imleçli sayfalama + okul filtresi + tıklanabilir rozet (B2/B3 — UI)

**Files:**
- Create: `apps/web/src/features/platform-admin/api/requests-arama.ts`
- Modify: `apps/web/src/features/platform-admin/api/keys.ts` (yeni `TalepAramaFiltre` + `requestsArama`), `apps/web/src/features/platform-admin/api.ts` (barrel: `export * from './api/requests-arama';`)
- Modify: `apps/web/src/routes/admin/requests.tsx`, `apps/web/src/routes/admin/organizations/index.tsx` (rozet bloğu ~344-348)
- Modify: `apps/web/src/features/platform-admin/messages.ts` (`talepler.okulFiltresi`, `yukseltmeRozetiSr`, `yetkisizSayfa`, `yetkisizMi`; `denetim.yetkisiz` tek kaynağa bağlanır [K12])
- Test: `apps/web/tests/routes/admin-requests.test.tsx`, `apps/web/tests/routes/admin-organizations.test.tsx` (rozet testi ~453), `apps/web/tests/features/platform-admin-messages.test.ts` (`yetkisizMi`)

**Interfaces:**
- Consumes: RPC `admin_search_subscription_requests(p jsonb)` (Görev 2), `AdminSubscriptionRequestRow` (api/requests.ts), organizations/index.tsx'in `ekSatirlar`/`dahaFazlaYukle`/`guncelFiltreAnahtariRef` kalıbı, MEVCUT `PLATFORM_ADMIN_METIN.filtre.dahaFazla` ('Daha fazla göster' — yeni ikiz anahtar AÇILMAZ [K11]), `UnauthorizedState`.
- Produces:
  - `keys.ts`: `export interface TalepAramaFiltre { durum: 'tumu'|'pending'|'resolved'|'rejected'; organizationId: string | null }`, `requestsArama: (filtre: TalepAramaFiltre) => ['platform-admin','veri','requests-arama', filtre] as const`.
  - `requests-arama.ts`: `export interface AdminSubscriptionRequestPage { satirlar: AdminSubscriptionRequestRow[]; dahaVar: boolean }`, `export async function fetchAdminSearchSubscriptionRequests(filtre: TalepAramaFiltre, imlec?: { ts: string; id: string }): Promise<AdminSubscriptionRequestPage>`.
  - `messages.ts`: `export function yetkisizMi(error: unknown): boolean`; `PLATFORM_ADMIN_METIN.yetkisizSayfa = { baslik, aciklama }`.
  - URL sözleşmesi: `/admin/requests?durum=<pending|resolved|rejected|tumu>&okul=<uuid>`; `okul` yoksa tüm okullar.

- [ ] **Step 1: Kırmızı testler (admin-requests.test.tsx)**

Mock hedefi `fetchAdminSubscriptionRequests` → `fetchAdminSearchSubscriptionRequests`; mevcut 13 testte `mockedFetchRequests.mockResolvedValue([...])` → `mockResolvedValue({ satirlar: [...], dahaVar: false })`; "filtre Tümü'ye geçince fetch null statüyle çağrılır" → `expect(mocked).toHaveBeenCalledWith({ durum: 'tumu', organizationId: null })`; "?durum=resolved …" → `{ durum: 'resolved', organizationId: null }`. Üç YENİ test — **`renderPage(queryClient, initialEntry)` sırası ZORUNLU** (`admin-requests.test.tsx:93` imzası; `router` zaten dönüyor) [B5]:

```tsx
  it('dahaVar=true iken "Daha fazla göster" görünür; tıklayınca HAM createdAt/id imleciyle ikinci sayfa istenir ve satırlar EKLENİR', async () => {
    const ilk = req({ id: 'r-1', createdAt: '2026-08-01T10:00:00.123456+00:00' });
    mockedFetchRequests
      .mockResolvedValueOnce({ satirlar: [ilk], dahaVar: true })
      .mockResolvedValueOnce({ satirlar: [req({ id: 'r-2', organizationName: 'Bulut Kreş' })], dahaVar: false });
    renderPage(createQueryClient(), '/admin/requests');
    const dugme = await screen.findByRole('button', { name: PLATFORM_ADMIN_METIN.filtre.dahaFazla });
    await userEvent.click(dugme);
    await waitFor(() => expect(screen.getByText('Bulut Kreş')).toBeInTheDocument());
    expect(mockedFetchRequests).toHaveBeenLastCalledWith(
      { durum: 'pending', organizationId: null },
      { ts: '2026-08-01T10:00:00.123456+00:00', id: 'r-1' },
    );
    expect(screen.queryByRole('button', { name: PLATFORM_ADMIN_METIN.filtre.dahaFazla })).not.toBeInTheDocument();
  });

  it('?okul=<id> ile açılınca fetch organizationId ile çağrılır, okul-filtresi şeridi görünür; "Filtreyi kaldır" URL\'den okul\'u siler', async () => {
    mockedFetchRequests.mockResolvedValue({ satirlar: [req()], dahaVar: false });
    const { router } = renderPage(createQueryClient(), '/admin/requests?durum=pending&okul=org-1');
    await screen.findByText(PLATFORM_ADMIN_METIN.talepler.okulFiltresi.etiket);
    expect(mockedFetchRequests).toHaveBeenCalledWith({ durum: 'pending', organizationId: 'org-1' });
    await userEvent.click(screen.getByRole('button', { name: PLATFORM_ADMIN_METIN.talepler.okulFiltresi.kaldir }));
    await waitFor(() => expect(router.state.location.search).toBe('?durum=pending'));
    expect(screen.queryByText(PLATFORM_ADMIN_METIN.talepler.okulFiltresi.etiket)).not.toBeInTheDocument();
  });

  it('fetch "yetkisiz" ile reddederse UnauthorizedState başlığı görünür, "Tekrar dene" YOK (KK7)', async () => {
    mockedFetchRequests.mockRejectedValue(new Error('yetkisiz'));
    renderPage(createQueryClient(), '/admin/requests');
    await screen.findByText(PLATFORM_ADMIN_METIN.yetkisizSayfa.baslik, undefined, { timeout: 3000 });
    expect(screen.queryByRole('button', { name: PLATFORM_ADMIN_METIN.talepler.hata.tekrarDene })).not.toBeInTheDocument();
  });
```

`admin-organizations.test.tsx` "upgradeRequested=true ise rozet gösterir" testine ekle:

```tsx
    const rozetLink = screen.getByRole('link', { name: new RegExp(PLATFORM_ADMIN_METIN.yukseltmeRozeti) });
    expect(rozetLink).toHaveAttribute('href', '/admin/requests?durum=pending&okul=org-1');
```

`platform-admin-messages.test.ts`:

```ts
describe('yetkisizMi — G43 P4 KK7', () => {
  it("'yetkisiz' içeren Error için true, diğer hatalar ve Error-olmayanlar için false", () => {
    expect(yetkisizMi(new Error('yetkisiz'))).toBe(true);
    expect(yetkisizMi(new Error('P0001: yetkisiz'))).toBe(true);
    expect(yetkisizMi(new Error('gecersiz_girdi'))).toBe(false);
    expect(yetkisizMi('yetkisiz')).toBe(false);
  });
  it('denetim.yetkisiz dizesi yetkisizSayfa.baslik ile AYNI kaynaktan gelir (ikiz yok)', () => {
    expect(PLATFORM_ADMIN_METIN.denetim.yetkisiz).toBe(PLATFORM_ADMIN_METIN.yetkisizSayfa.baslik);
  });
});
```

- [ ] **Step 2: Kırmızıyı gör** — `npx vitest run tests/routes/admin-requests.test.tsx tests/routes/admin-organizations.test.tsx tests/features/platform-admin-messages.test.ts` → FAIL.

- [ ] **Step 3: API katmanı**

`keys.ts` — `OkulAramaFiltre`'nin altına:

```ts
// G43 P4 Görev 3 (KK5) — talep kuyruğunun arama filtresi; anahtar uzayı
// burada, tüketen fetch `api/requests-arama.ts`te (organizations-arama kalıbı).
export interface TalepAramaFiltre {
  durum: 'tumu' | 'pending' | 'resolved' | 'rejected';
  organizationId: string | null;
}
```

`platformAdminKeys`'e `requests:` satırının altına:

```ts
  // G43 P4 Görev 3 — imleçli talep kuyruğu; filtre nesnesi anahtarda (auditList kalıbı).
  requestsArama: (filtre: TalepAramaFiltre) => ['platform-admin', 'veri', 'requests-arama', filtre] as const,
```

`api/requests-arama.ts`:

```ts
import { supabase } from '../../../lib/supabase';
import type { AdminSubscriptionRequestRow } from './requests';
import type { TalepAramaFiltre } from './keys';

// features/platform-admin/api/requests-arama.ts — G43 P4 Görev 3 (KK2/KK3).
// /admin/requests'in imleçli veri kaynağı; organizations-arama.ts kalıbı AYNEN:
// DEFINER RPC'ye DOĞRUDAN `supabase.rpc` (EF atlaması yok — KK13: EF'in
// assertRate sayacı bu yolda YOK, bilinçli), hata yolu ham `error.message`.
// ⚠ İmleç mikrosaniye hassasiyetli — `createdAt` HAM string olarak geri
// verilir, `Date`e ÇEVRİLMEZ (P2 dersi). Eski `fetchAdminSubscriptionRequests`
// (EF list_requests) /admin Genel Bakış kartı için DOKUNULMADAN kalır (KK2).

interface AdminSubscriptionRequestQueryRow {
  id: string;
  organization_id: string;
  organization_name: string;
  type: AdminSubscriptionRequestRow['type'];
  target_plan_code: string | null;
  target_plan_name: string | null;
  note: string | null;
  status: AdminSubscriptionRequestRow['status'];
  resolution_note: string | null;
  created_at: string;
  resolved_at: string | null;
  daha_var: boolean;
}

export interface AdminSubscriptionRequestPage {
  satirlar: AdminSubscriptionRequestRow[];
  dahaVar: boolean;
}

export async function fetchAdminSearchSubscriptionRequests(
  filtre: TalepAramaFiltre,
  imlec?: { ts: string; id: string },
): Promise<AdminSubscriptionRequestPage> {
  const { data, error } = await supabase.rpc('admin_search_subscription_requests', {
    p: {
      durum: filtre.durum,
      organization_id: filtre.organizationId,
      imlec_ts: imlec ? imlec.ts : null,
      imlec_id: imlec ? imlec.id : null,
    },
  });
  if (error) throw new Error(error.message);
  const rows = (data as AdminSubscriptionRequestQueryRow[] | null) ?? [];
  if (rows.length === 0) return { satirlar: [], dahaVar: false };
  return {
    satirlar: rows.map((row) => ({
      id: row.id,
      organizationId: row.organization_id,
      organizationName: row.organization_name,
      type: row.type,
      targetPlanCode: row.target_plan_code,
      targetPlanName: row.target_plan_name,
      note: row.note,
      status: row.status,
      resolutionNote: row.resolution_note,
      createdAt: row.created_at,
      resolvedAt: row.resolved_at,
    })),
    dahaVar: rows[rows.length - 1]!.daha_var,
  };
}
```

`apps/web/src/features/platform-admin/api.ts` barrel: `export * from './api/requests-arama';` (mevcut `organizations-arama` satırının altına).

- [ ] **Step 4: Sözlük**

`messages.ts` `talepler` nesnesine (`kartaGit`'in üstüne):

```ts
    // G43 P4 Görev 3 (KK5) — ?okul= süzgeci şeridi. "Daha fazla göster" için
    // YENİ anahtar AÇILMAZ — kök `filtre.dahaFazla` tüketilir (ikiz yasağı, K11).
    okulFiltresi: {
      etiket: 'Yalnız seçili okulun talepleri gösteriliyor',
      kaldir: 'Filtreyi kaldır',
    },
```

Kök seviyeye `yukseltmeRozeti`'nin altına: `yukseltmeRozetiSr: 'Bekleyen talepleri gör',`. Kök seviyeye (Görev 6 da kullanır) — **`denetim` nesnesinden ÖNCE tanımlanmalı** ki `denetim.yetkisiz` ona referans verebilsin; sözlük tek `const` nesnesiyse `denetim.yetkisiz` satırı `yetkisiz: YETKISIZ_SAYFA.baslik` biçiminde modül-üstü bir sabitten okur:

```ts
// G43 P4 Görev 3/6 (KK7) — sayfa düzeyi "yetkisiz" (§10.3 dördüncü durum); tek
// kaynak: denetim.yetkisiz (eski 'Bu bölümü görme yetkin yok') bunu tüketir.
const YETKISIZ_SAYFA = {
  baslik: 'Bu bölümü görme yetkin yok',
  aciklama: 'Platform yönetimi yetkin kaldırılmış olabilir. Çıkış yapıp yeniden giriş yap.',
} as const;
```

ve `PLATFORM_ADMIN_METIN` içinde `yetkisizSayfa: YETKISIZ_SAYFA,`; `denetim.yetkisiz: YETKISIZ_SAYFA.baslik,` (mevcut literal kaldırılır — aynı dize). `mapPlatformAdminError`'ın üstüne:

```ts
// G43 P4 Görev 3/6 (KK7) — RPC/EF'in `yetkisiz` literali; audit-listesi.tsx
// kalıbı tek yardımcıya indi. `includes` (tam eşleşme DEĞİL — PostgREST sarmalar).
export function yetkisizMi(error: unknown): boolean {
  return error instanceof Error && error.message.includes('yetkisiz');
}
```

- [ ] **Step 5: requests.tsx**

Değişiklikler (dosya başı yorumuna "G43 P4 Görev 3" paragrafı eklenir):
1. import: `fetchAdminSubscriptionRequests` → `fetchAdminSearchSubscriptionRequests, type TalepAramaFiltre`; `useEffect, useRef` eklenir; `keepPreviousData`; `toast` (`components/ui/toast`); `UnauthorizedState`; `mapPlatformAdminError, yetkisizMi`.
2. URL: `const okulParam = searchParams.get('okul'); const filtre: TalepAramaFiltre = { durum: normalizeTalepFiltre(searchParams.get('durum')), organizationId: okulParam && okulParam.length > 0 ? okulParam : null };` `filtreSec` artık `okul` paramını KORUR:

```tsx
  function filtreSec(durum: TalepFiltre) {
    const next = new URLSearchParams(searchParams);
    next.set('durum', durum);
    setSearchParams(next, { replace: true });
  }
  function okulFiltresiniKaldir() {
    const next = new URLSearchParams(searchParams);
    next.delete('okul');
    setSearchParams(next, { replace: true });
  }
```

3. Sorgu + imleç birikimi (organizations/index.tsx kalıbı AYNEN, adlar aynı):

```tsx
  const filtreAnahtari = `${filtre.durum}|${filtre.organizationId ?? ''}`;
  const guncelFiltreAnahtariRef = useRef(filtreAnahtari);
  guncelFiltreAnahtariRef.current = filtreAnahtari;
  const [ekSatirlar, setEkSatirlar] = useState<AdminSubscriptionRequestRow[]>([]);
  const [ekDahaVar, setEkDahaVar] = useState<boolean | null>(null);
  const [dahaFazlaYukleniyor, setDahaFazlaYukleniyor] = useState(false);

  const requestsQuery = useQuery({
    queryKey: platformAdminKeys.requestsArama(filtre),
    queryFn: () => fetchAdminSearchSubscriptionRequests(filtre),
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    setEkSatirlar([]);
    setEkDahaVar(null);
  }, [filtreAnahtari, requestsQuery.dataUpdatedAt]);

  const requests = [...(requestsQuery.data?.satirlar ?? []), ...ekSatirlar];
  const dahaVar = ekDahaVar ?? requestsQuery.data?.dahaVar ?? false;

  async function dahaFazlaYukle() {
    const sonSatir = requests[requests.length - 1];
    if (!sonSatir) return;
    const cagriFiltreAnahtari = filtreAnahtari;
    setDahaFazlaYukleniyor(true);
    try {
      const sayfa = await fetchAdminSearchSubscriptionRequests(filtre, { ts: sonSatir.createdAt, id: sonSatir.id });
      if (guncelFiltreAnahtariRef.current !== cagriFiltreAnahtari) return;
      setEkSatirlar((prev) => [...prev, ...sayfa.satirlar]);
      setEkDahaVar(sayfa.dahaVar);
    } catch (error: unknown) {
      if (guncelFiltreAnahtariRef.current !== cagriFiltreAnahtari) return;
      toast.error(mapPlatformAdminError(error));
    } finally {
      setDahaFazlaYukleniyor(false);
    }
  }
```

`Tabs value={filtre.durum}`.
4. Yetkisiz [K4 — tek şekil, erken return TAM SAYFA]: JSX return'ünden ÖNCE:

```tsx
  if (requestsQuery.isError && yetkisizMi(requestsQuery.error)) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-6">
        <PageHeader title={talepler.baslik} />
        <UnauthorizedState title={PLATFORM_ADMIN_METIN.yetkisizSayfa.baslik} description={PLATFORM_ADMIN_METIN.yetkisizSayfa.aciklama} />
      </div>
    );
  }
```

(`talepler` sabiti bu satırdan önce tanımlı olmalı — `const { talepler } = PLATFORM_ADMIN_METIN;` yukarı alınır.)
5. Tabs'ın altına, `filtre.organizationId` doluyken şerit:

```tsx
      {filtre.organizationId ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-natural-border-subtle bg-natural-cream px-4 py-2">
          <span className="text-body text-natural-text-secondary">{talepler.okulFiltresi.etiket}</span>
          <Button variant="ghost" size="sm" onClick={okulFiltresiniKaldir}>{talepler.okulFiltresi.kaldir}</Button>
        </div>
      ) : null}
```

6. Tablonun (Card) altına, boş değilken: `{dahaVar ? <Button variant="secondary" loading={dahaFazlaYukleniyor} onClick={() => void dahaFazlaYukle()}>{PLATFORM_ADMIN_METIN.filtre.dahaFazla}</Button> : null}`.
7. Mutasyon sonrası (`veri()` invalidate) `dataUpdatedAt` değişince birikim sıfırlanır — ek kod gerekmez.

- [ ] **Step 6: Rozet Link'i (organizations/index.tsx rozet bloğu)**

```tsx
                        {org.upgradeRequested ? (
                          // G43 P4 Görev 3 (KK5) — rozet artık okul süzgeçli talep kuyruğuna Link.
                          <Link
                            to={`/admin/requests?durum=pending&okul=${org.organizationId}`}
                            className="w-fit rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent"
                          >
                            <Badge tone="warning">{PLATFORM_ADMIN_METIN.yukseltmeRozeti}</Badge>
                            <span className="sr-only">{PLATFORM_ADMIN_METIN.yukseltmeRozetiSr}</span>
                          </Link>
                        ) : null}
```

- [ ] **Step 7: Yeşil + kapılar**

Run: `npx vitest run tests/routes/admin-requests.test.tsx tests/routes/admin-organizations.test.tsx tests/routes/admin-audit.test.tsx tests/features/platform-admin-messages.test.ts` → PASS. `npm run lint` · `npm run build` · `npm run check:bundle` (entry değişmemeli — admin lazy).

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/features/platform-admin/api/requests-arama.ts apps/web/src/features/platform-admin/api/keys.ts apps/web/src/features/platform-admin/api.ts apps/web/src/features/platform-admin/messages.ts apps/web/src/routes/admin/requests.tsx apps/web/src/routes/admin/organizations/index.tsx apps/web/tests/routes/admin-requests.test.tsx apps/web/tests/routes/admin-organizations.test.tsx apps/web/tests/features/platform-admin-messages.test.ts
git commit -m "feat(admin): G43 P4 Görev 3 — Talepler kuyruğu imleçli sayfalama + ?okul= süzgeci; okul listesinde rozet tıklanabilir" -m "requests.tsx admin_search_subscription_requests RPC'sine geçti (organizations/index.tsx'in ekSatirlar/dahaFazlaYukle kalıbı, imleç HAM string). 'Bekleyen talebi var' rozeti /admin/requests?durum=pending&okul=<id> Link'i. yetkisizMi yardımcısı + yetkisizSayfa sözlüğü (denetim.yetkisiz aynı kaynağı tüketir) açıldı; yetkisiz dalı tam sayfa." -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 4: Destek kuyruğu tavan uyarısı + oturum-başlat diyaloğunda okul süzgeci (B2 — support)

**Files:**
- Modify: `apps/web/src/features/platform-admin/api/support.ts` (`fetchAdminSupportTickets` imzası, ~50-52), `apps/web/src/features/platform-admin/api/keys.ts` (`support` anahtarı)
- Modify: `apps/web/src/routes/admin/support/index.tsx`, `apps/web/src/features/support-session/components/oturum-baslat-dialog.tsx` (~73-91; SİLİNEN: istemci `.filter(...)` satırı — onaylı)
- Modify: `apps/web/src/features/platform-admin/messages.ts` (`destek.tavanUyarisi`)
- Test: `apps/web/tests/routes/admin-support.test.tsx` (+3 yeni, 2 mevcut assert güncellemesi [Ö5]), `apps/web/tests/features/oturum-baslat-dialog.test.tsx` (1 mevcut assert güncellemesi [Ö5] + 1 yeni), `apps/web/tests/features/platform-admin-api.test.ts` (varsa `list_tickets` payload assert'i)

**Interfaces:**
- Consumes: EF `list_tickets` `{ status, organizationId }` (Görev 2).
- Produces: `fetchAdminSupportTickets(filtre: AdminSupportFiltre | null, organizationId: string | null = null): Promise<AdminSupportTicketRow[]>`; `platformAdminKeys.support(filtre: string, organizationId: string | null = null)` → `['platform-admin','veri','support', filtre, organizationId ?? 'tumu']`. Sabit `DESTEK_TAVAN = 200` (support/index.tsx).

- [ ] **Step 1: Kırmızı testler**

**Mevcut assert güncellemeleri (kırılan assert'ler — `toHaveBeenCalledWith` argüman SAYISINI da eşler) [Ö5]:** `admin-support.test.tsx` `toHaveBeenCalledWith('acik')` → `toHaveBeenCalledWith('acik', null)`; `toHaveBeenCalledWith(null)` → `toHaveBeenCalledWith(null, null)`; `oturum-baslat-dialog.test.tsx` `toHaveBeenCalledWith('acik')` → `toHaveBeenCalledWith('acik', 'org-1')` (diyaloğun fikstüründeki `organizationId` neyse o).

`admin-support.test.tsx`'e:

```tsx
  it('200 satır gelirse tavan uyarısı görünür (KK12)', async () => {
    mockedFetch.mockResolvedValueOnce(Array.from({ length: 200 }, (_, i) => ticket({ id: `tk-${i}`, title: `Talep ${i}` })));
    renderPage();
    await screen.findByText(D.tavanUyarisi);
  });
  it('199 satırda tavan uyarısı YOK', async () => {
    mockedFetch.mockResolvedValueOnce(Array.from({ length: 199 }, (_, i) => ticket({ id: `tk-${i}`, title: `Talep ${i}` })));
    renderPage();
    await screen.findByText('Talep 0');
    expect(screen.queryByText(D.tavanUyarisi)).not.toBeInTheDocument();
  });
  it('kuyruk fetch\'i organizationId OLMADAN çağrılır (tüm okullar)', async () => {
    mockedFetch.mockResolvedValue([ticket()]);
    renderPage();
    await screen.findByText('Yoklama ekranı açılmıyor');
    expect(mockedFetch).toHaveBeenCalledWith('acik', null);
  });
```

(`renderPage` bu dosyanın mevcut yardımcısı — imzası `grep -n "function renderPage" tests/routes/admin-support.test.tsx` ile teyit edilir.) Oturum-başlat diyaloğu testine: "açık talepler seçili okulun id'siyle çekilir; mock yalnız o okulun talebini döndürür, seçici onu listeler" — mevcut "başka okulun talebi listelenmez" türünden bir test varsa fikstürü artık RPC'nin süzdüğü varsayımıyla güncellenir.

- [ ] **Step 2: Kırmızıyı gör** — `npx vitest run tests/routes/admin-support.test.tsx tests/features/oturum-baslat-dialog.test.tsx` → FAIL.

- [ ] **Step 3: API**

`support.ts`:

```ts
// G43 P4 Görev 4 (KK4) — opsiyonel okul süzgeci; `null`/verilmemiş = tüm okullar.
// RPC'nin global `limit 200` tavanı KALIR; okul süzgeci tavanı okul-içi yapar
// (oturum-başlat diyaloğunun "200'den fazla açık talepte bu okulunki gelmez" gediği).
export async function fetchAdminSupportTickets(
  filtre: AdminSupportFiltre | null,
  organizationId: string | null = null,
): Promise<AdminSupportTicketRow[]> {
  return platformAdminEF<AdminSupportTicketRow[]>('list_tickets', { status: filtre, organizationId });
}
```

`keys.ts`: `support: (filtre: string, organizationId: string | null = null) => ['platform-admin', 'veri', 'support', filtre, organizationId ?? 'tumu'] as const,` (mevcut yorum korunur, "G43 P4 Görev 4 — okul segmenti; /admin + /admin/support 'tumu' segmentini paylaşır, diyalog okul segmentiyle AYRI [Ö10]" satırı eklenir).

- [ ] **Step 4: Ekranlar**

`support/index.tsx`: `queryFn: () => fetchAdminSupportTickets(filtre === 'tumu' ? null : filtre, null)`; sabit `const DESTEK_TAVAN = 200;` (dosya başı yorumuna KK12 açıklaması); tablonun ÜSTÜNE, `tickets.length >= DESTEK_TAVAN` iken:

```tsx
            <p role="status" className="rounded-xl border border-natural-border-subtle bg-natural-cream px-4 py-2 text-body text-natural-text-secondary">
              {destek.tavanUyarisi}
            </p>
```

`messages.ts` `destek`e [K13]: `tavanUyarisi: 'Kuyrukta 200\'den fazla talep olabilir; şu an öncelik ve tarih sırasına göre ilk 200 gösteriliyor.',`

`oturum-baslat-dialog.tsx` (~73-91): `queryKey: platformAdminKeys.support('acik', organizationId)`, `queryFn: () => fetchAdminSupportTickets('acik', organizationId)`; istemci `.filter((talep) => talep.organizationId === organizationId)` satırı KALDIRILIR (RPC süzer — KK4); 73-79 yorumu yeniden yazılır: *"G43 P4 Görev 4 (KK4/Ö10) — süzgeç SUNUCUDA (`p_organization_id`); P3'ün 'aynı anahtar /admin + /admin/support ile paylaşılır' önbellek paylaşımı BİLİNÇLİ bırakıldı: diyalog okul-süzgeçli AYRI sorgu ister, bedeli açılışta +1 EF isteği, kazancı 200-tavanı gediğinin kapanması."*

- [ ] **Step 5: Yeşil + kapılar** — `npx vitest run tests/routes/admin-support.test.tsx tests/features/oturum-baslat-dialog.test.tsx tests/features/platform-admin-api.test.ts tests/routes/admin-dashboard.test.tsx` PASS; `npm run lint`; `npm run build`; `npm run check:bundle` (support-session/api.ts EAGER — bu görev ona dokunmaz; diyalog lazy).

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/features/platform-admin/api/support.ts apps/web/src/features/platform-admin/api/keys.ts apps/web/src/routes/admin/support/index.tsx apps/web/src/features/support-session/components/oturum-baslat-dialog.tsx apps/web/src/features/platform-admin/messages.ts apps/web/tests/routes/admin-support.test.tsx apps/web/tests/features/oturum-baslat-dialog.test.tsx
git commit -m "feat(admin): G43 P4 Görev 4 — destek kuyruğunda 200 tavanı görünür, oturum-başlat diyaloğu talepleri okul süzgeciyle çeker" -m "fetchAdminSupportTickets opsiyonel organizationId aldı (EF list_tickets → p_organization_id); diyaloğun istemci-taraflı süzgeci sunucuya indi, 200+ açık talepte okulun talebinin sessizce kaybolma gediği kapandı (P3 önbellek paylaşımı bilinçli bırakıldı). Kuyruk 200 satır döndürünce dürüst uyarı şeridi (KK12)." -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 5: ⌘K okul araması sunucu tarafına (B4; KK6-A)

**Files:**
- Modify: `apps/web/src/features/platform-admin/components/okul-arama-dialog.tsx` (SİLİNEN: `fetchAdminOrganizations` importu + tam-liste `useQuery` bloğu + istemci-süzgeç `useMemo` gövdesi — onaylı [Ö8])
- Modify: `apps/web/tests/features/okul-arama-dialog.test.tsx` (tüm sorgu-doldurmalı testler debounce'a uyarlanır [Ö11]), `apps/web/tests/components/admin-shell.test.tsx` (mock listesi)

**Interfaces:**
- Consumes: `fetchAdminSearchOrganizations(filtre: OkulAramaFiltre)` (api/organizations-arama.ts), `platformAdminKeys.organizationsArama(filtre)`, Görev 2'nin Türkçe-doğru RPC'si.
- Produces: diyalog artık `fetchAdminOrganizations`'ı ÇAĞIRMAZ; sorgu `{ arama: <debounce'lu metin>, durum: 'tumu' }`; `enabled: acik && gecikmeliSorgu.length > 0`; ilk 8 satır.

- [ ] **Step 1: Testleri yeni sözleşmeye çevir (kırmızı)**

`okul-arama-dialog.test.tsx`: mock `fetchAdminSearchOrganizations: vi.fn()`; fikstür `okulSatiri` `AdminOrganizationAramaRow` (+ `createdAt: '2026-08-01T00:00:00+00:00'`); `mockResolvedValue({ satirlar: [...], dahaVar: false })`. **Sorgu-doldurmalı TÜM mevcut testler** ('İlk Adım' araması, "okul sonucuna tıklama", "eşleşmeyen sorgu → bosSonuc") debounce sonrasına `{ timeout: 1500 }` ile bekler; `bosSonuc` testinde mock `{ satirlar: [], dahaVar: false }` döndürür; tıklama testinde mock tek satır döndürür. `vi.useFakeTimers()` KULLANILMAZ (gerçek zaman + timeout kalıbı repoda yerleşik). 'İlk Adım' testi şu hâle gelir: "'ilk' yazılınca 300 ms sonra RPC `{ arama: 'ilk', durum: 'tumu' }` ile çağrılır ve dönen okul listelenir (Türkçe eşleşme SUNUCUDA — pgTAP 100 assert 14, KK6-A)". Yeni test: "sorgu boşken RPC HİÇ çağrılmaz" (`expect(mocked).not.toHaveBeenCalled()` — açılıştan 400 ms sonra). Yeni test: "9 satır dönerse yalnız ilk 8 listelenir".

- [ ] **Step 2: Kırmızıyı gör** — `npx vitest run tests/features/okul-arama-dialog.test.tsx` → FAIL.

- [ ] **Step 3: Bileşen**

```tsx
import { useEffect, useMemo, useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { platformAdminKeys, fetchAdminSearchOrganizations, type OkulAramaFiltre } from '../api';
// … diğer importlar aynen (fetchAdminOrganizations KALDIRILIR)

// (dosya başı yorumuna) G43 P4 Görev 5 (KK6-A/KK13) — Okullar bölümü artık
// sunucu taraflı: admin_search_organizations (translate'li ilike, durum 'tumu'),
// 300 ms debounce (organizations/index.tsx ARAMA_GECIKME_MS kalıbı), yalnız
// sorgu doluyken enabled; ilk 8 satır. Doğrudan RPC — EF assertRate sayacı bu
// yolda YOK (P2 organizations-arama emsali, KK13). Eski limitsiz tam-liste EF'i
// (`list`) bu diyalogdan çıktı — kalan tek tüketicisi audit-listesi.tsx'in okul Select'i.
const ARAMA_GECIKME_MS = 300;
const SONUC_TAVANI = 8;

export function OkulAramaDialog({ acik, onAcikChange }: OkulAramaDialogProps) {
  const navigate = useNavigate();
  const [sorgu, setSorgu] = useState('');
  const [gecikmeliSorgu, setGecikmeliSorgu] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setGecikmeliSorgu(sorgu.trim()), ARAMA_GECIKME_MS);
    return () => clearTimeout(timer);
  }, [sorgu]);

  const filtre: OkulAramaFiltre = { arama: gecikmeliSorgu, durum: 'tumu' };
  const sorguEtkin = acik && gecikmeliSorgu.length > 0;
  const query = useQuery({
    queryKey: platformAdminKeys.organizationsArama(filtre),
    queryFn: () => fetchAdminSearchOrganizations(filtre),
    enabled: sorguEtkin,
    placeholderData: keepPreviousData,
  });

  const sorguKirpilmis = sorgu.trim();
  const sorguDolu = sorguKirpilmis.length > 0;
  const sorguKucuk = sorguKirpilmis.toLocaleLowerCase('tr');   // yalnız SAYFALAR süzgeci için

  const okullar = useMemo(
    () => (sorguDolu ? (query.data?.satirlar ?? []).slice(0, SONUC_TAVANI) : []),
    [query.data, sorguDolu],
  );
  // sayfalar useMemo'su AYNEN kalır (istemci-taraflı, NAV_GRUPLARI).
  const debounceBekliyor = sorguKirpilmis !== gecikmeliSorgu;
```

Kapanışta (`kapat`) `setGecikmeliSorgu('')` da sıfırlanır. İskelet koşulu: `sorguEtkin && query.isPending` (TanStack v5'te `enabled:false` iken `isPending` true kalır — `sorguEtkin` olmadan iskelet görünürdü). `bosSonuc` koşuluna `!debounceBekliyor` eklenir (debounce dolmadan "sonuç yok" yazılmaz).

- [ ] **Step 4: admin-shell.test.tsx** — mock listesinde `fetchAdminOrganizations` → `fetchAdminSearchOrganizations` (kabuk testleri diyaloğu açıyorsa fikstür `{ satirlar: [], dahaVar: false }`; açmıyorsa yalnız mock adı değişir).

- [ ] **Step 5: Yeşil + kapılar** — `npx vitest run tests/features/okul-arama-dialog.test.tsx tests/components/admin-shell.test.tsx` PASS; lint; build; check:bundle.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/features/platform-admin/components/okul-arama-dialog.tsx apps/web/tests/features/okul-arama-dialog.test.tsx apps/web/tests/components/admin-shell.test.tsx
git commit -m "feat(admin): G43 P4 Görev 5 — ⌘K okul araması sunucu taraflı (admin_search_organizations + 300 ms debounce)" -m "Diyalog her açılışta limitsiz tam okul listesini istemciye indiriyordu; artık yalnız sorgu doluyken arama RPC'si çağrılır, ilk 8 sonuç gösterilir. Türkçe İ→i eşleşmesi Görev 2'nin translate düzeltmesiyle sunucuda (pgTAP 100 assert 14)." -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 6: Sayfa düzeyi "yetkisiz" durumu — 6 ekran tek kalıp (B5)

**Files:**
- Modify: `apps/web/src/routes/admin/organizations/index.tsx` (isError dalı ~218-229 + başlık yorumu ~49-54), `apps/web/src/routes/admin/plans.tsx` (~45 + yorum ~18-20), `apps/web/src/routes/admin/support/index.tsx` (isError dalı), `apps/web/src/routes/admin/sessions.tsx` (aktif + geçmiş sorgularının isError dalları), `apps/web/src/routes/admin/organizations/detail.tsx` (detayQuery ~331-340)
- Modify: `apps/web/src/features/platform-admin/components/audit-listesi.tsx` (~268-271), `apps/web/src/features/platform-admin/components/kullanim-sekmesi.tsx` (~58) — yerel `includes('yetkisiz')` → `yetkisizMi`, `description` eklenir [K12]
- Test: `apps/web/tests/routes/{admin-organizations,admin-plans,admin-support,admin-sessions,admin-org-detail}.test.tsx` (+1'er), `apps/web/tests/routes/admin-audit.test.tsx` (mevcut yetkisiz testi açıklamayı da bekler)

**Interfaces:**
- Consumes: `yetkisizMi(error)`, `PLATFORM_ADMIN_METIN.yetkisizSayfa` (Görev 3), `UnauthorizedState`.
- Produces: her ekranda `isError && yetkisizMi(error)` dalı, ham hata kutusundan ÖNCE, **erken `return` ile tam sayfa** [K4]; "Tekrar dene" YOK.

**Başlık eşlemesi (ZORUNLU — jenerik `PLATFORM_ADMIN_METIN.baslik` = 'Okullar' YALNIZ organizations/index içindir) [Ö3]:** `organizations/index.tsx` → `PLATFORM_ADMIN_METIN.baslik` · `plans.tsx` → `PLATFORM_ADMIN_METIN.planlar.baslik` · `support/index.tsx` → `PLATFORM_ADMIN_METIN.destek.baslik` · `sessions.tsx` → `PLATFORM_ADMIN_METIN.oturumlar.baslik` · `organizations/detail.tsx` → o ekranın mevcut `PageHeader title` ifadesi (detay verisi yokken `PLATFORM_ADMIN_METIN.baslik`).

- [ ] **Step 1: Kırmızı testler** — beş test dosyasına AYNI şablon (mock adı ve sayfa bileşeni dosyaya göre; `{ timeout: 3000 }` [Ö4]):

```tsx
  it('fetch "yetkisiz" ile reddederse UnauthorizedState başlığı + açıklaması görünür, "Tekrar dene" YOK (KK7)', async () => {
    mockedFetch.mockRejectedValue(new Error('yetkisiz'));
    renderPage();
    await screen.findByText(PLATFORM_ADMIN_METIN.yetkisizSayfa.baslik, undefined, { timeout: 3000 });
    expect(screen.getByText(PLATFORM_ADMIN_METIN.yetkisizSayfa.aciklama)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /tekrar dene/i })).not.toBeInTheDocument();
  });
```

(`renderPage`/`renderShell` her dosyanın kendi yardımcısı — imzası `grep -n "function render" <dosya>` ile teyit edilir.) `admin-audit.test.tsx`'teki mevcut yetkisiz testine `aciklama` beklentisi eklenir.

- [ ] **Step 2: Kırmızıyı gör** — ilgili vitest dosyaları FAIL.

- [ ] **Step 3: Ekranlar** — her ekranda JSX return'ünden ÖNCE (ternary zincirinin İÇİNE DEĞİL):

```tsx
  if (query.isError && yetkisizMi(query.error)) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 p-6">
        <PageHeader title={/* Başlık eşlemesi — o ekranın kendi başlığı */} />
        <UnauthorizedState title={PLATFORM_ADMIN_METIN.yetkisizSayfa.baslik} description={PLATFORM_ADMIN_METIN.yetkisizSayfa.aciklama} />
      </div>
    );
  }
```

sessions.tsx'te iki sorgu var: `aktifQuery.isError && yetkisizMi(aktifQuery.error) || gecmisQuery.isError && yetkisizMi(gecmisQuery.error)` tek koşul. `organizations/index.tsx` ve `plans.tsx`'teki "AYRI bir yetkisiz dalı YOK" yorumları şu cümleyle DEĞİŞTİRİLİR: `// G43 P4 Görev 6 (KK7) — "yetkisiz" dalı VAR: guard bayrağı oturum SIRASINDA alınan operatörü yakalamaz, o an RPC 'yetkisiz' fırlatır; UnauthorizedState (§10.3) tam sayfa, ham hata kutusundan önce.` audit-listesi.tsx ve kullanim-sekmesi.tsx: `yetkisizMi(query.error)` + `<UnauthorizedState title={PLATFORM_ADMIN_METIN.yetkisizSayfa.baslik} description={PLATFORM_ADMIN_METIN.yetkisizSayfa.aciklama} />` (audit-listesi'nde `D.yetkisiz` artık aynı dizeyi taşır; kullanım sekmesinde başlık ne ise `yetkisizSayfa.baslik`a çekilir).

- [ ] **Step 4: Yeşil + kapılar** — `npx vitest run tests/routes/admin-organizations.test.tsx tests/routes/admin-plans.test.tsx tests/routes/admin-support.test.tsx tests/routes/admin-sessions.test.tsx tests/routes/admin-org-detail.test.tsx tests/routes/admin-audit.test.tsx tests/features/platform-admin-messages.test.ts` PASS; lint; build.

- [ ] **Step 5: Commit** [K10 — dosya-dosya]

```bash
git add apps/web/src/routes/admin/organizations/index.tsx apps/web/src/routes/admin/organizations/detail.tsx apps/web/src/routes/admin/plans.tsx apps/web/src/routes/admin/support/index.tsx apps/web/src/routes/admin/sessions.tsx apps/web/src/features/platform-admin/components/audit-listesi.tsx apps/web/src/features/platform-admin/components/kullanim-sekmesi.tsx apps/web/tests/routes/admin-organizations.test.tsx apps/web/tests/routes/admin-org-detail.test.tsx apps/web/tests/routes/admin-plans.test.tsx apps/web/tests/routes/admin-support.test.tsx apps/web/tests/routes/admin-sessions.test.tsx apps/web/tests/routes/admin-audit.test.tsx
git commit -m "feat(admin): G43 P4 Görev 6 — /admin ekranlarında sayfa düzeyi 'yetkisiz' durumu tek kalıpta" -m "Bayrağı oturum sırasında alınan operatör jenerik 'yüklenemedi' görüyordu; 6 ekran yetkisizMi + UnauthorizedState tam-sayfa dalı aldı (ham hata kutusundan önce, Tekrar dene yok, her ekran kendi başlığıyla). audit-listesi/kullanim-sekmesi yerel includes kontrolü yardımcıya indi, açıklama metni ortak." -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 7: Kabukta operatör kimliği (B6)

**Files:**
- Modify: `apps/web/src/components/layout/admin-shell.tsx` (import `useSession` — dosyada henüz YOK; topbar + Sheet başlığı)
- Modify: `apps/web/src/features/platform-admin/messages.ts` (`kabuk.operatorEtiketi`, `kabuk.ortamGelistirme`)
- Test: `apps/web/tests/components/admin-shell.test.tsx` (`useSession` zaten mock'lu — `:19`; fikstüre `user.email` eklenir)

**Interfaces:**
- Consumes: `useSession()` → `session?.user.email` (hooks/use-session.tsx), `SheetDescription` (components/ui/sheet.tsx — export ediliyor).
- Produces: topbar'da `sm:` ve üstü e-posta metni (+ sr-only etiket), mobil Sheet'te `SheetDescription` olarak e-posta; `import.meta.env.DEV` iken "Geliştirme" pili (accent-orange).

- [ ] **Step 1: Kırmızı testler**

```tsx
  it('topbar oturum açan operatörün e-postasını gösterir (KK8)', async () => {
    renderShell(); // mevcut yardımcı; mockedUseSession fikstürü session.user.email = 'operator@test.local'
    expect(await screen.findByText('operator@test.local')).toBeInTheDocument();
    expect(screen.getByText(PLATFORM_ADMIN_METIN.kabuk.operatorEtiketi)).toHaveClass('sr-only');
  });
  it('DEV ortamında "Geliştirme" pili görünür; DEV=false iken görünmez', async () => {
    renderShell();
    expect(await screen.findByText(PLATFORM_ADMIN_METIN.kabuk.ortamGelistirme)).toBeInTheDocument();
    cleanup();
    vi.stubEnv('DEV', false);
    renderShell();
    await screen.findByText('operator@test.local');
    expect(screen.queryByText(PLATFORM_ADMIN_METIN.kabuk.ortamGelistirme)).not.toBeInTheDocument();
    vi.unstubAllEnvs();
  });
```

(`cleanup` Testing Library'den; `renderShell` yardımcısının gerçek adı/imzası dosyadan teyit edilir; `findByText('operator@test.local')` iki yerde (topbar + Sheet) eşleşirse `getAllByText(...)[0]`.)

- [ ] **Step 2: Kırmızıyı gör** — `npx vitest run tests/components/admin-shell.test.tsx` → FAIL.

- [ ] **Step 3: Kabuk**

`messages.ts` `kabuk`a: `operatorEtiketi: 'Oturum açan operatör',` ve `ortamGelistirme: 'Geliştirme',`. `admin-shell.tsx`: `import { useSession } from '../../hooks/use-session';` · bileşende `const { session } = useSession(); const operatorEposta = session?.user.email ?? null;` · kimlik pilinin hemen SAĞINA:

```tsx
              {/* G43 P4 Görev 7 (KK8) — operatör kimliği + yalnız DEV'de ortam pili;
                  e-posta kullanıcı verisi (i18n yalnız sr-only etiket). */}
              {operatorEposta ? (
                <span className="hidden min-w-0 items-center gap-2 sm:flex">
                  <span className="sr-only">{PLATFORM_ADMIN_METIN.kabuk.operatorEtiketi}</span>
                  <span className="max-w-56 truncate text-caption text-natural-text-secondary" title={operatorEposta}>
                    {operatorEposta}
                  </span>
                </span>
              ) : null}
              {import.meta.env.DEV ? (
                <span className="rounded-full bg-accent-orange-bg px-2.5 py-0.5 text-caption font-semibold text-accent-orange">
                  {PLATFORM_ADMIN_METIN.kabuk.ortamGelistirme}
                </span>
              ) : null}
```

Mobil Sheet: `<SheetHeader>` içinde `SheetTitle`'ın altına `{operatorEposta ? <SheetDescription className="truncate">{operatorEposta}</SheetDescription> : null}` (`SheetDescription` import edilir).

- [ ] **Step 4: Yeşil + kapılar** — admin-shell testi PASS; lint; build; check:bundle (AdminShell lazy).

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/layout/admin-shell.tsx apps/web/src/features/platform-admin/messages.ts apps/web/tests/components/admin-shell.test.tsx
git commit -m "feat(admin): G43 P4 Görev 7 — topbar'da operatör e-postası + geliştirme ortamı pili" -m "Hiçbir /admin ekranı hangi hesapla bağlı olunduğunu göstermiyordu; kimlik pilinin yanında e-posta (sm+), mobil menü başlığında aynı bilgi; 'Geliştirme' pili yalnız import.meta.env.DEV'de." -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 8: Askı anında zil poll'unun susması (B7)

**Files:**
- Modify: `apps/web/src/components/layout/notification-bell.tsx` (`useQuery` bloğu ~114-119; `useOrganization` çağrısı)
- Test: `apps/web/tests/ui/kabuk-bildirim.test.tsx`

**Interfaces:**
- Consumes: `useOrganization().refetch` (hooks/use-organization.tsx ~200 — `() => void query.refetch()`), `fetchPendingCounts` hatası; test fikstürü `orgValue()` zaten `refetch: vi.fn()` taşır.
- Produces: zil sorgusu hata verince memberships TEK KAYNAĞI tazelenir; tek-okullu kullanıcı askıdaysa `organization` null → `enabled:false` → poll durur, RequireOrg `/organization-suspended`'a yollar. Yeni RPC/anahtar YOK.

- [ ] **Step 1: Kırmızı testler** [Ö6 — owner dalının GEÇERLİ anahtarı `mazeret`; tetikleyici `aria-label={LAYOUT_METIN.bildirim.zilAria}` sayı taşımaz]

```tsx
  it('zil sorgusu hata alınca useOrganization().refetch çağrılır (KK9 — askı tek kaynaktan yakalanır)', async () => {
    const orgDegeri = orgValue('owner');
    mockedUseOrganization.mockReturnValue(orgDegeri);
    mockedUseLocations.mockReturnValue(locationValue());
    mockedFetchPendingCounts.mockRejectedValue(new Error('yetkisiz'));
    kur(<NotificationBell />);
    await waitFor(() => expect(orgDegeri.refetch).toHaveBeenCalledTimes(1), { timeout: 3000 });
  });
  it('zil sorgusu başarılıysa refetch ÇAĞRILMAZ', async () => {
    const orgDegeri = orgValue('owner');
    mockedUseOrganization.mockReturnValue(orgDegeri);
    mockedUseLocations.mockReturnValue(locationValue());
    mockedFetchPendingCounts.mockResolvedValue({ mazeret: 1 });
    kur(<NotificationBell />);
    await userEvent.click(screen.getByRole('button', { name: LAYOUT_METIN.bildirim.zilAria }));
    await screen.findByText(LAYOUT_METIN.bildirim.satir.mazeret);
    expect(orgDegeri.refetch).not.toHaveBeenCalled();
  });
```

(`waitFor` Testing Library'den import edilir; `LAYOUT_METIN.bildirim.satir.mazeret` anahtarının gerçek adı dosyadaki mevcut testlerden teyit edilir — satır etiketleri `satirTanimlariniOlustur` içinde `s.mazeret` vb.)

- [ ] **Step 2: Kırmızıyı gör** — `npx vitest run tests/ui/kabuk-bildirim.test.tsx` → ilk test FAIL.

- [ ] **Step 3: Bileşen**

```tsx
import { useEffect, useMemo, useRef } from 'react';
// …
  const { organization, refetch: uyelikleriYenile } = useOrganization();
// … query tanımı AYNEN (refetchInterval 60_000 KALIR)

  // G43 P4 Görev 8 (KK9) — poll hata alınca (askı: current_org_ids() org-aktif
  // koşulu get_pending_counts'u 'yetkisiz'e düşürür) TEK KAYNAK olan üyelik
  // sorgusu tazelenir: tek-okullu kullanıcıda memberships boşalır → organization
  // null → `enabled:false` (poll doğal durur) → RequireOrg /organization-
  // suspended'a yollar. Zil KENDİ askı RPC'sini ÇAĞIRMAZ (organization-
  // suspended.tsx:20-31 çifte-kaynak uyarısı). Geçici ağ hatasında yalnız bir
  // üyelik okuması eklenir; poll sürer. `errorUpdatedAt` her hatalı poll'da
  // değişir → her hatalı turda bir kez tetiklenir. ⚠ Çok-okullu kullanıcıda
  // üyelik boşalmaz, aktif okul kayar — P4 KAPSAMI DIŞI (devir kartı).
  const yenileRef = useRef(uyelikleriYenile);
  yenileRef.current = uyelikleriYenile;
  useEffect(() => {
    if (query.isError) yenileRef.current();
  }, [query.isError, query.errorUpdatedAt]);
```

- [ ] **Step 4: Yeşil + kapılar** — `npx vitest run tests/ui/kabuk-bildirim.test.tsx tests/ui/layout.test.tsx` PASS; lint; build; **check:bundle** (EAGER dosya — fark ≤ 0.2 KB beklenir; raporda önce/sonra yazılır).

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/layout/notification-bell.tsx apps/web/tests/ui/kabuk-bildirim.test.tsx
git commit -m "fix(kabuk): G43 P4 Görev 8 — zil poll'u hata alınca üyelikleri tazeler; askıdaki okulun açık sekmesi temiz yönlendirilir" -m "Askı anında açık sekmede zil 60 sn'de bir sessizce 'yetkisiz' alıyordu. Hata görülünce useOrganization().refetch (tek kaynak) çağrılır; memberships boşalınca poll doğal durur ve RequireOrg askı ekranına yollar. Yeni RPC/anahtar yok; çok-okullu kullanıcı devir." -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 9: `AdminTablo` sunum kalıbı + mobil kart görünümü (B8 + §4 #6)

**Files:**
- Create: `apps/web/src/features/platform-admin/components/admin-tablo.tsx`
- Create: `apps/web/tests/features/admin-tablo.test.tsx`
- Modify: `apps/web/src/routes/admin/organizations/index.tsx` (tablo → AdminTablo + kartlar; satır DropdownMenu'su `SatirIslemleri` bileşenine çıkar), `apps/web/src/routes/admin/requests.tsx` (aynı), `apps/web/src/routes/admin/support/index.tsx` (aynı)
- Modify: `apps/web/src/routes/admin/organizations/detail.tsx` (3 `<thead>` bloğu ~509/575/630 — yalnız `scope="col"` + `TABLO_BASLIK_HUCRESI`), `apps/web/src/routes/admin/sessions.tsx:44` ve `apps/web/src/features/platform-admin/components/audit-listesi.tsx:86` (yerel `BASLIK_HUCRESI` sabit satırı SİLİNİR → ortak sabit import; `HUCRE` sabitleri yerinde kalır — onaylı [Ö8])
- Test: `apps/web/tests/routes/{admin-organizations,admin-requests,admin-support}.test.tsx` (çift eşleşme daraltmaları + 1'er kart testi), `apps/web/tests/design-guard.test.ts` (koşulur)

**Interfaces:**
- Produces (`admin-tablo.tsx`):
  - `export const TABLO_BASLIK_HUCRESI = 'h-11 px-4 text-caption font-semibold text-natural-text-muted';` (sessions.tsx:44 / audit-listesi.tsx:86 literaliyle BİREBİR)
  - `export const TABLO_HUCRE = 'h-11 px-4 text-body text-natural-text';`
  - `export interface AdminTabloProps { kolonlar: readonly string[]; children: React.ReactNode; kartlar?: React.ReactNode; etiket?: string }`
  - `export function AdminTablo(props)` — `Card` + `overflow-x-auto` + `<table>` (`thead` `scope="col"`); `kartlar` verilirse tablo `hidden md:block`, kartlar `md:hidden`.
  - `export interface AdminKartProps { baslik: React.ReactNode; rozet?: React.ReactNode; alanlar: ReadonlyArray<{ etiket: string; deger: React.ReactNode }>; islemler?: React.ReactNode }`
  - `export function AdminKart(props)` — `Card` (`Card`'ın varsayılan padding'i YOK → `p-4` gerekli) + başlık satırı + `dl` çiftleri + işlem yuvası.

**Tasarım notu (frontend-design):** Kart, tablo satırının "dosya kartı" hâlidir: üstte okulun adı (link) ve durum rozeti aynı hizada; altında iki sütunlu `dl` (`grid-cols-[auto_1fr]`) — etiket `text-caption text-natural-text-muted`, değer `text-body`; işlem menüsü sağ altta. Renkli sol şerit YOK — Badge zaten durumu söyler, ikinci renk kanalı §9'un tek-anlam-tek-kanal ilkesine aykırı olurdu. Yeni renk/ölçü token'ı AÇILMAZ.

- [ ] **Step 1: Kırmızı test (`admin-tablo.test.tsx`)**

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { AdminTablo, AdminKart, TABLO_BASLIK_HUCRESI } from '../../src/features/platform-admin/components/admin-tablo';

describe('AdminTablo — G43 P4 Görev 9 (KK10/KK11)', () => {
  it('her kolon başlığı th[scope=col] olarak render edilir ve ortak sınıfı taşır', () => {
    render(
      <AdminTablo kolonlar={['Okul', 'Durum']}>
        <tr><td>Yıldız</td><td>Aktif</td></tr>
      </AdminTablo>,
    );
    const basliklar = within(screen.getByRole('table')).getAllByRole('columnheader');
    expect(basliklar).toHaveLength(2);
    basliklar.forEach((th) => {
      expect(th).toHaveAttribute('scope', 'col');
      expect(th).toHaveClass(...TABLO_BASLIK_HUCRESI.split(' '));
    });
  });
  it('kartlar verilince tablo md-üstü, kartlar md-altı sınıfını taşır; verilmezse kart konteyneri YOK', () => {
    const { rerender } = render(
      <AdminTablo kolonlar={['Okul']} kartlar={<AdminKart baslik="Yıldız" alanlar={[{ etiket: 'Plan', deger: 'Pro' }]} />}>
        <tr><td>Yıldız</td></tr>
      </AdminTablo>,
    );
    expect(screen.getByRole('table').closest('[class*="md:block"]')).not.toBeNull();
    expect(screen.getByText('Plan').closest('[class*="md:hidden"]')).not.toBeNull();
    rerender(<AdminTablo kolonlar={['Okul']}><tr><td>Yıldız</td></tr></AdminTablo>);
    expect(document.querySelector('[class*="md:hidden"]')).toBeNull();
  });
  it('AdminKart: başlık, rozet, dl çiftleri ve işlem yuvası render edilir', () => {
    render(<AdminKart baslik={<a href="/x">Yıldız</a>} rozet={<span>Aktif</span>} alanlar={[{ etiket: 'Plan', deger: 'Pro' }]} islemler={<button type="button">Menü</button>} />);
    expect(screen.getByRole('link', { name: 'Yıldız' })).toBeInTheDocument();
    expect(screen.getByText('Aktif')).toBeInTheDocument();
    expect(screen.getByRole('term')).toHaveTextContent('Plan');
    expect(screen.getByRole('definition')).toHaveTextContent('Pro');
    expect(screen.getByRole('button', { name: 'Menü' })).toBeInTheDocument();
  });
});
```

(`getByRole('term')/('definition')` jsdom'da `dt`/`dd` için çalışmazsa `container.querySelector('dt')`/`('dd')` ile aynı beklenti yazılır — raporda belirtilir.)

- [ ] **Step 2: Kırmızıyı gör** — `npx vitest run tests/features/admin-tablo.test.tsx` → FAIL (modül yok).

- [ ] **Step 3: Bileşen**

```tsx
import { Fragment, type ReactNode } from 'react';
import { Card } from '../../../components/ui/card';
import { cn } from '../../../lib/cn';

// features/platform-admin/components/admin-tablo.tsx — G43 P4 Görev 9 (KK10/
// KK11; denetim §4 #6). /admin altındaki 9 <thead> bloğunun 6'sı scope'suz ve
// başlık sınıfı 2 dosyada birebir kopyaydı. Bu dosya bir TABLO MOTORU DEĞİL
// (G33 K4 — DataTable/TanStack geri GETİRİLMEZ): yalnız Card + overflow +
// thead(scope="col") + opsiyonel md-altı kart dalı. Satırlar (tbody) çağıranın
// JSX'idir; sıralama/sayfalama/seçim burada YAŞAMAZ.
//
// Tablo ve kartlar AYNI anda DOM'dadır (`hidden md:block` / `md:hidden`,
// topbar.tsx kalıbı) — JS medya sorgusu yok. Testlerde çift eşleşme
// `within(screen.getByRole('table'))` ile daraltılır.
export const TABLO_BASLIK_HUCRESI = 'h-11 px-4 text-caption font-semibold text-natural-text-muted';
export const TABLO_HUCRE = 'h-11 px-4 text-body text-natural-text';

export interface AdminTabloProps {
  kolonlar: readonly string[];
  children: ReactNode;
  kartlar?: ReactNode;
  etiket?: string;
}

export function AdminTablo({ kolonlar, children, kartlar, etiket }: AdminTabloProps) {
  return (
    <>
      <Card className={cn('overflow-x-auto', kartlar ? 'hidden md:block' : undefined)}>
        <table className="w-full border-collapse text-left" aria-label={etiket}>
          <thead className="bg-natural-cream">
            <tr className="border-b border-natural-border-subtle">
              {kolonlar.map((kolon) => (
                <th key={kolon} scope="col" className={TABLO_BASLIK_HUCRESI}>
                  {kolon}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </Card>
      {kartlar ? <div className="flex flex-col gap-3 md:hidden">{kartlar}</div> : null}
    </>
  );
}

export interface AdminKartProps {
  baslik: ReactNode;
  rozet?: ReactNode;
  alanlar: ReadonlyArray<{ etiket: string; deger: ReactNode }>;
  islemler?: ReactNode;
}

export function AdminKart({ baslik, rozet, alanlar, islemler }: AdminKartProps) {
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 text-body font-semibold text-natural-text">{baslik}</div>
        {rozet ? <div className="shrink-0">{rozet}</div> : null}
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {alanlar.map((alan) => (
          <Fragment key={alan.etiket}>
            <dt className="text-caption text-natural-text-muted">{alan.etiket}</dt>
            <dd className="min-w-0 text-body text-natural-text">{alan.deger}</dd>
          </Fragment>
        ))}
      </dl>
      {islemler ? <div className="flex justify-end">{islemler}</div> : null}
    </Card>
  );
}
```

- [ ] **Step 4: Üç liste ekranı**

Her ekranda `<Card className="overflow-x-auto"><table>…<thead>…</thead><tbody>{satirlar}</tbody></table></Card>` bloğu → `<AdminTablo kolonlar={[…kolon etiketleri, mevcut sırayla…]} kartlar={…}>{satirlar}</AdminTablo>`; tbody satırlarının JSX'i AYNEN korunur (td sınıfları dahil). Satırdaki `DropdownMenu` bloğu (organizations/index.tsx) **dosya-içi `function SatirIslemleri({ org }: { org: AdminOrganizationAramaRow })` bileşenine birebir taşınır** (aria-label dahil; `setExtendTargetId` vb. setter'lar prop olarak geçer ya da bileşen sayfa bileşeninin içinde tanımlanır) — tablo hücresi ve kart AYNI bileşeni çağırır [K15]. Kart örneği (organizations/index.tsx; requests/support aynı kalıp — alanlar `talepler.kolonlar.*` / `destek.kolonlar.*` sözlüklerindeki MEVCUT etiketlerle birebir eşlenir, yeni metin gerekmez):

```tsx
            kartlar={satirlar.map((org) => (
              <AdminKart
                key={org.organizationId}
                baslik={
                  <div className="flex flex-col gap-1">
                    <Link to={`/admin/organizations/${org.organizationId}`} className="hover:underline">
                      {org.organizationName}
                    </Link>
                    {/* Görev 3'ün rozet Link'i (upgradeRequested) buraya AYNEN */}
                  </div>
                }
                rozet={
                  <Badge tone={org.organizationStatus === 'suspended' ? 'danger' : 'success'}>
                    {PLATFORM_ADMIN_METIN.okulDurumEtiketi[org.organizationStatus]}
                  </Badge>
                }
                alanlar={[
                  { etiket: kolonlar.plan, deger: org.planName ?? PLATFORM_ADMIN_METIN.planYok },
                  { etiket: kolonlar.abonelikDurumu, deger: org.subscriptionStatus ? PLATFORM_ADMIN_METIN.abonelikDurumEtiketi[org.subscriptionStatus] : PLATFORM_ADMIN_METIN.planYok },
                  { etiket: kolonlar.bitisTarihi, deger: org.currentPeriodEnd ? formatAbonelikBitisi(org.currentPeriodEnd) : PLATFORM_ADMIN_METIN.planYok },
                  { etiket: kolonlar.cocukSayisi, deger: org.childCount },
                  { etiket: kolonlar.personelSayisi, deger: org.staffCount },
                ]}
                islemler={<SatirIslemleri org={org} />}
              />
            ))}
```

- [ ] **Step 5: Diğer 6 blok** — detail.tsx üç `<thead>` bloğunda `<th className="px-4 py-3 font-semibold">` → `<th scope="col" className={TABLO_BASLIK_HUCRESI}>` (import); `<tr className="border-b … text-caption font-semibold text-natural-text-muted">` → `<tr className="border-b border-natural-border-subtle">` + `<thead className="bg-natural-cream">` (sessions.tsx kalıbı). sessions.tsx:44 ve audit-listesi.tsx:86 `const BASLIK_HUCRESI = …` satırı SİLİNİR, yerine `import { TABLO_BASLIK_HUCRESI as BASLIK_HUCRESI } from './admin-tablo'` (audit-listesi) / `'../../features/platform-admin/components/admin-tablo'` (sessions) — kullanım satırlarına dokunulmaz.

- [ ] **Step 6: Testleri daralt** — admin-organizations/requests/support testlerinde `getByText('Yıldız Anaokulu')` gibi çift eşleşenler `within(screen.getByRole('table'))` ile; satır menüsü testleri `within(table)`; kart varlığı için her dosyaya 1 test: "md-altı kart konteyneri okul adını ve ilk alan etiketini taşır" (`document.querySelector('.md\\:hidden')` içinde `within(...).getByText`).

- [ ] **Step 7: Yeşil + kapılar** — `npx vitest run tests/features/admin-tablo.test.tsx tests/routes/admin-organizations.test.tsx tests/routes/admin-requests.test.tsx tests/routes/admin-support.test.tsx tests/routes/admin-sessions.test.tsx tests/routes/admin-org-detail.test.tsx tests/routes/admin-audit.test.tsx tests/design-guard.test.ts` PASS; lint; build; check:bundle. Görsel kontrol [U1]: `npm run dev` + 390 px ve 1024 px genişlikte `/admin/organizations`, `/admin/requests`, `/admin/support` ekran görüntüsü (iki tema; üç liste tablosunun başlık satırı dahil) — raporda dosya yolları.

- [ ] **Step 8: Commit** [K10 — dosya-dosya]

```bash
git add apps/web/src/features/platform-admin/components/admin-tablo.tsx apps/web/tests/features/admin-tablo.test.tsx apps/web/src/routes/admin/organizations/index.tsx apps/web/src/routes/admin/organizations/detail.tsx apps/web/src/routes/admin/requests.tsx apps/web/src/routes/admin/support/index.tsx apps/web/src/routes/admin/sessions.tsx apps/web/src/features/platform-admin/components/audit-listesi.tsx apps/web/tests/routes/admin-organizations.test.tsx apps/web/tests/routes/admin-requests.test.tsx apps/web/tests/routes/admin-support.test.tsx
git commit -m "refactor(admin): G43 P4 Görev 9 — AdminTablo sunum kalıbı (scope=col) + üç liste ekranına mobil kart görünümü" -m "9 thead bloğunun 6'sı scope'suzdu, başlık sınıfı iki dosyada kopyaydı. Feature-yerel AdminTablo/AdminKart (TanStack DataTable geri GETİRİLMEDİ — G33 K4); okullar/talepler/destek md-altında kart, satır işlemleri tek SatirIslemleri bileşeninde; diğer 6 blok yalnız ortak sabit + scope aldı." -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

### Task 10: Dokümanlar — teknik-mimari, denetim raporu, CLAUDE.md

**Files:**
- Modify: `teknik-mimari.md` — §7.4 RPC listesi (`admin_search_subscription_requests` YENİ satır; `admin_list_support_tickets(text, uuid)` imza; `admin_dashboard_stats` ölçüt notu; `admin_search_organizations` translate + KK13 doğrudan-RPC notu); §5 rol tablosu sayacı `28` → `29` "REVİZYON 2026-09-02, G43 Paket 4 — (+1: `admin_search_subscription_requests`; `admin_list_support_tickets(text, uuid)` AYNI RPC'nin yeniden yazılmış imzasıdır, sayaca GİRMEZ)"; §10.3 dört-durum notuna "/admin ekranlarında yetkisiz dalı P4'te tamamlandı (tek görünüm)"; §11.1 okul listesi/talep kuyruğu satırlarına imleç + `?okul=` + Türkçe arama notu.
- Modify: `docs/audit/43-platform-admin-denetimi.md` — §2 matrisinde `✅ KAPANDI (G43 Paket 4, 2026-09-02, commit …)`: Nav 5 (200 sınırı görünür), Ekran `/admin/organizations` (rozet tıklanabilir + md-altı kart), Ekran `/admin/requests` (imleçli sayfalama), §4 #6 (admin-tablo), §6 "Açık Destek" / "sayfa düzeyi yetkisiz" / "oryantasyon" / "6 tablo mobil"; §1b/4 ⌘K notuna "P4'te sunucu taraflı + Türkçe İ düzeltmesi"; Y4 satırına "okul tarafı zil susturması P4"; §7'ye "Paket 4 (operatör deneyimi) 2026-09-02 KAPANDI" + **kalan devirler:** okul listesi sıralama · okul tarafı geçmiş oturum · Sistem kartı ayrı ekran · `/admin` Genel Bakış talep kartının `admin_search_subscription_requests`'e taşınması (KK2; iki veri yolu + `limit 200` ↔ `50+imleç` farkı) [Ö7] · 6 destek RPC'sinin `service_role` EXECUTE hakkının topluca gözden geçirilmesi (tek çağıran EF `userClient`) [Ö1] · çok-okullu kullanıcıda askı yönlendirmesi (KK9) [U3] · A-refactoring kalemleri (#5 PersonelSekmesi lazy, #7 accent-pill, #8 oturum hook, #9 DURUM_TONE, #10 plans ikizi, GeriDonLinki) · C paketi adayları.
- Modify: `CLAUDE.md` — "Yeni migration dosyasının zaman damgası … (bugün: `20260829180000`'den sonra)" → `20260901180000`; "Süreç: push/deploy" bölümündeki trailer `Claude Fable 5` → `Claude Fable 5.1` [K14].
- Test: `npx vitest run tests/shared` (doküman-bekçi testleri varsa) + `git diff --stat`.

- [ ] **Step 1: teknik-mimari.md** — yukarıdaki noktaları işle; §7.4'e satır kalıbı (mevcut `admin_search_organizations` satırı örnek alınır):

```
| `admin_search_subscription_requests(p jsonb)` | DEFINER, bayrak-kapılı | G43 P4 (20260901180000): talep kuyruğu arama — `durum` kapalı dörtlü + opsiyonel `organization_id` + `(created_at,id)` ASC keyset (`>`), 50+1 `daha_var`. `/admin/requests` doğrudan `supabase.rpc` (EF `assertRate` bu yolda YOK — KK13, P2 emsali). Eski `admin_list_subscription_requests(text)` + EF `list_requests` `/admin` Genel Bakış kartı tarafından hâlâ kullanılır, KALDIRILMADI (KK2). |
```

- [ ] **Step 2: Denetim raporu işaretleri** — her işaret commit kısa SHA'sı taşır (`git log --oneline -9`).

- [ ] **Step 3: CLAUDE.md** damga satırı + trailer yazımı (aynı commit).

- [ ] **Step 4: Kontrol** — `npx vitest run tests/shared` PASS (varsa); `git diff --stat` yalnız üç dosya.

- [ ] **Step 5: Commit**

```bash
git add teknik-mimari.md docs/audit/43-platform-admin-denetimi.md CLAUDE.md
git commit -m "docs(admin): G43 P4 kapanış — teknik-mimari §5/§7.4/§10.3/§11.1, denetim raporu işaretleri, CLAUDE.md damga + trailer" -m "Cross-tenant DEFINER RPC sayacı 28→29 (admin_search_subscription_requests); admin_list_support_tickets yeni imza; admin_search_organizations Türkçe arama; denetim §2/§4/§6 kalemleri P4 commit'leriyle işaretlendi; kalan devirler §7'de." -m "Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

---

## Kapanış ölçütleri (final dal incelemesi öncesi)

- pgTAP tam süit yeşil (yeni 100 dosyası 23/23; 89 100/100; 93 ve 95_g40 yeşil).
- vitest tam süit yeşil; yeni/değişen testler: dashboard +1 · requests +3 (+13 mock dönüşümü) · organizations +1 rozet +1 kart · support +3 (+2 assert güncellemesi) +1 kart · diyalog +1 (+1 assert güncellemesi) · ⌘K 2 yeni + 3 dönüşüm · yetkisiz +5 (+audit açıklama) · messages +2 · kabuk +2 · zil +2 · admin-tablo.test.tsx +3 (2 AdminTablo + 1 AdminKart) [K5].
- `npm run lint` 0 hata · `npm run build` OK · `npm run check:bundle` entry ≤ 260 KB (fark yalnız notification-bell.tsx'ten; ≤ 0.2 KB).
- MFA'lı Playwright duman turu (P3 kalıbı, iki tema): /admin KPI etiketi "Yanıt Bekleyen Destek" + mini kuyruk dipnotu · /admin/requests "Daha fazla göster" + `?okul=` şeridi · okul listesi rozet Link · `/admin/organizations` arama kutusunda "ilk" → "İlk Adım" bulunur · ⌘K "ilk" → sonuç · topbar e-posta · 390 px kart görünümü + üç liste tablosunun başlık satırı (1024 px).
- Kullanıcıya söylenecek görünür değişiklikler: "Açık Destek" sayısı düşer ve etiketi değişir (KK1); ⌘K ve okul listesi araması artık Türkçe büyük İ'yi bulur (KK6-A).

## Self-review notları (Revizyon 1)

- Spec kapsamı: B1→T1, B2→T2/T3/T4, B3→T3, B4→T5 (+T2 translate), B5→T6 (+T3'te yetkisizMi doğuyor), B6→T7, B7→T8, B8→T9, docs→T10. §4 #6 T9'da; Y4 okul tarafı T8'de.
- Tip tutarlılığı: `TalepAramaFiltre.organizationId: string | null` (T3) ↔ RPC `organization_id` null kabul (T2) ↔ URL `okul` (T3). `fetchAdminSupportTickets(filtre, organizationId = null)` (T4) ↔ EF `organizationId ?? null` (T2) ↔ `platformAdminKeys.support(filtre, organizationId)` (T4). `TABLO_BASLIK_HUCRESI` (T9) sessions/audit'in mevcut literaliyle BİREBİR aynı string.
- Görev sırası: T3 → T2 (RPC), T6 → T3 (`yetkisizMi`/`yetkisizSayfa`), T9 → T3 (rozet Link'i kartta), T5 → T2 (translate). T3'ün yetkisiz testi T3'te yeşil olur (yardımcı ve sözlük T3'te doğar); T6 diğer ekranları hizalar.
- Yer tutucu taraması [K15]: `<diyalog testi>` → `apps/web/tests/features/oturum-baslat-dialog.test.tsx`; design-guard → `apps/web/tests/design-guard.test.ts`; barrel → `apps/web/src/features/platform-admin/api.ts`; Görev 8 test kalıbı Ö6'ya göre kesin; Görev 9 `SatirIslemleri` bileşeni. Kalan tek "o ekranın kendi başlığı" ifadesi Görev 6'nın ZORUNLU eşleme tablosuyla çözülür; "ekranın kolonları" ifadesi mevcut `kolonlar.*` sözlüklerini gösterir (yeni metin yok).
- pgTAP aritmetiği: 89 → 4 assert çıkar, 6 girer = +2 → plan(100); 100 dosyası: yapı 3 + owner 1 + padmin 5 + süzgeç 5 (KK6 dahil) + imleç 5 + katı sınır 2 + tickets 2 = 23.
