# G71 — Eğilimler + Sistem Durumu Ekranları (Paket 3) — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` iş akışıyla dalga dalga koşulur (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler). Fable kod yazmaz.
> Her Workflow çağrısından ÖNCE `cd "E:/Proje/Kayıt"` (Workflow cwd = depo kökü dersi). Kullanıcı onayı: spec 2026-09-20 (K1-K5) + bu plan.

**Hedef:** platform paneline iki yeni salt-okuma ekranı — `/admin/trends` (aylık 3 seri, 6/12 ay) ve `/admin/system` (sağlık kartı + 7 pg_cron
işinin son koşusu + hacim/depolama + oran-sınırı yoğunluğu, 60 s otomatik yenileme); Genel Bakış'ta Sistem kartı küçük özete iner, Büyüme
kartı Eğilimler'e bağlanır. İki DEFINER RPC, tek migration, tek pgTAP dosyası, EF'e dokunulmaz.
**Spec:** `docs/superpowers/specs/2026-09-20-g71-egilim-sistem-ekranlari-design.md` (§0 keşif, K0-K6, §2 SQL, §3 istemci, §4 test, §5 güvenlik,
§6 kapsam dışı). **Plan Rev. 1 (küçük ad düzeltmeleri):** nav öğesi/H1 "Sistem Durumu" (`kabuk.sistemDurumu`; Sistem GRUBU içinde "Sistem"
öğesi tekrar okunurdu); sözlük kökleri `egilimler` ve `sistemEkrani` (mevcut `dashboard.sistem` SistemKarti'na ait, DOKUNULMAZ).

## Küresel kısıtlar

- Migration **`supabase/migrations/20260921100000_g71_egilim_sistem.sql`** (dizin maksimumu `20260920100000`; damga ondan BÜYÜK). Dosya
  başında rollback yorumu. İki yeni fonksiyon için üçlü `revoke all on function … from public, anon, authenticated;` + `grant execute … to
  authenticated;` (kapı fonksiyon içinde). `service_role` grant YOK. `NOT IN (select …)` YASAK — İSTİSNASIZ (`tests/migration-not-in-guard.test.ts`).
  Yeni tablo/policy/audit anahtarı YOK. Platform admin kapısı AYNEN (`20260913100000_g60_platform_ap5.sql:72-74`):
  `if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then raise exception 'yetkisiz'; end if;`
  aal2 kapısı YOK (salt okuma; `admin_dashboard_stats` emsali).
- İstemci: doğrudan `supabase.rpc` + `if (error) throw new Error(error.message)` (`features/platform-admin/api/plans.ts:89-110` kalıbı);
  `mapPlatformAdminError`/`yetkisizMi` (`messages.ts`) + `YetkisizTamSayfa` (`routes/admin/sessions.tsx:212-216` kalıbı). UI metni yalnız
  `features/platform-admin/messages.ts` (`PLATFORM_ADMIN_METIN`). Ham `<button>`/`<input>`/`<select>` YOK — `components/ui/{button,card,badge,
  select,page-header,skeleton,empty-state,stat}` + `features/platform-admin/components/admin-tablo.tsx`. `dark:` YOK, ham hex YOK, `w-[347px]` tipi
  ölçü YOK; çubuk genişliği yalnız inline `style={{ width: '%' }}` (Genel Bakış dağılım çubuğu emsali, `routes/admin/index.tsx` dosya başı yorumu).
  Badge tone'ları yalnız `success|warning|danger|info|neutral`. Her `CardTitle` `className="font-display font-bold"` (`kart-basligi-paritesi`
  bekçisi). Tarih/saat Europe/Istanbul (`features/support/zaman.ts` `formatDestekZamani`).
- Testler: pgTAP `supabase/tests/database/119_g71_egilim_sistem.sql` (`plan(N)` GERÇEK sayı; K4 sahte-yeşil kuralı — her negatifin pozitifi);
  vitest hedefli `npx vitest run <dosya>`; `npx tsc --noEmit`. Sonnet'ler `npm run build` KOŞMAZ, commit ATMAZ, rapor dosyası YAZMAZ; her
  iddia komut + çıktı özetiyle. Yerel Supabase pinli: `npx -y supabase@2.116.0 db reset` / `test db` (Docker Fable tarafından açıldı).
- Opus kapısı her dalgada: `git diff --name-only` sahiplik, `npx tsc --noEmit`, ilgili vitest dosyaları + depo bekçileri (`design-guard`,
  `kart-basligi-paritesi`, `h1-parite-guard`, `e2e-import-zinciri-bekcisi`, `migration-not-in-guard`), SQL dalgasında `test db` TÜM dosyalar.
  Kanıtsız beyan bulgudur.

---

## Dalga A — SQL + pgTAP · API katmanı + sözlük (1 koşu · `G71-A`)

> **A KAPANDI 2026-09-20** — `wf_5c474e3f` (4 ajan, ≈ 0,59 M, 27 dk, kabul tur 0). Commit `e6ee0e74`. Opus keşfi: gerçek cron kümesi **9 iş** (plandaki 7 + `expire-support-sessions`, `purge-prereg-submissions`) — etiket haritası ve bekçi 9'a göre; orta not: assert 21 `>= 1` (seed Demo Anaokulu) → C'de taban+1. Fable kapısı: build 2,26 s, lint temiz, bundle 248,39 KB, test db 124 / 6027.

**Arayüz (A ↔ B, ÖNCEDEN sabit — spec §2/§3):**

| Öğe | Sözleşme |
|---|---|
| `admin_trend_series(p_ay int default 12) returns jsonb` | artan tarih sıralı dizi `[{"ay":"2025-10","yeni_okul":2,"kohort_ucretli":1,"aktif_ucretli":3},…]`; `p_ay ∉ {6,12}` → `gecersiz_girdi`; platform admin değil → `yetkisiz` |
| `admin_system_overview() returns jsonb` | `{"cron":[{"jobname","schedule","active","son_kosu":{"start_time","end_time","status","return_message"}\|null}],"hacim":{"okul","kullanici","cocuk","toplam_bayt","depolama":[{"bucket","adet","bayt"}]},"oran":[{"aile","istek_24s","istek_48s"}]}`; `yetkisiz` |
| `api/trends.ts` | `type TrendPencere = 6 \| 12` · `interface TrendAyi {ay: string; yeniOkul: number; kohortUcretli: number; aktifUcretli: number}` · `fetchAdminTrendSeries(ay: TrendPencere): Promise<TrendAyi[]>` |
| `api/system.ts` | `interface CronSonKosu {startTime: string \| null; endTime: string \| null; status: string; returnMessage: string \| null}` · `interface CronIsi {jobname: string; schedule: string; active: boolean; sonKosu: CronSonKosu \| null}` · `interface DepolamaSatiri {bucket: string; adet: number; bayt: number}` · `interface OranAilesi {aile: string; istek24s: number; istek48s: number}` · `interface SystemOverview {cron: CronIsi[]; hacim: {okul: number; kullanici: number; cocuk: number; toplamBayt: number; depolama: DepolamaSatiri[]}; oran: OranAilesi[]}` · `fetchAdminSystemOverview(): Promise<SystemOverview>` |
| `api/keys.ts` | `trends: (ay: TrendPencere) => ['platform-admin','veri','trends', ay] as const` · `system: () => ['platform-admin','veri','system'] as const` |
| `features/platform-admin/bayt.ts` | `formatBayt(bayt: number): string` — `< 1024` → `"512 B"`, `KB/MB/GB` 1024 tabanı, `tr-TR` en fazla 1 ondalık (`"1,5 MB"`); negatif/NaN → `"0 B"` |
| `messages.ts` | aşağıdaki sözlük bloğu BİREBİR (anahtar adları B'nin sözleşmesi) |

**Sonnet-A — migration + pgTAP.** Dosyalar: `supabase/migrations/20260921100000_g71_egilim_sistem.sql` (YENİ), `supabase/tests/database/
119_g71_egilim_sistem.sql` (YENİ).

1. Migration başı rollback yorumu: `drop function if exists public.admin_system_overview(); drop function if exists public.admin_trend_series(int);`.
2. `admin_trend_series` — gövde (aylar İstanbul duvar saatiyle; `timestamp` ↔ `timestamptz` dönüşümleri bilinçli):

   ```sql
   create or replace function public.admin_trend_series(p_ay int default 12)
   returns jsonb
   language plpgsql stable security definer set search_path = public, pg_temp
   as $$
   declare
     v_simdi  timestamptz := now();
     v_ay_bas timestamp;          -- İstanbul duvar saati, ay başı
     v_sonuc  jsonb;
   begin
     if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then
       raise exception 'yetkisiz';
     end if;
     if p_ay is null or p_ay not in (6, 12) then raise exception 'gecersiz_girdi'; end if;
     v_ay_bas := date_trunc('month', timezone('Europe/Istanbul', v_simdi)) - make_interval(months => p_ay - 1);
     select coalesce(jsonb_agg(jsonb_build_object(
              'ay', to_char(a.ay, 'YYYY-MM'),
              'yeni_okul', (select count(*) from organizations o
                             where date_trunc('month', timezone('Europe/Istanbul', o.created_at)) = a.ay),
              'kohort_ucretli', (select count(*) from organizations o
                             where date_trunc('month', timezone('Europe/Istanbul', o.created_at)) = a.ay
                               and exists (select 1 from subscriptions s
                                           where s.organization_id = o.id and s.plan_code <> 'trial')),
              'aktif_ucretli', (select count(distinct s.organization_id) from subscriptions s
                             where s.plan_code <> 'trial'
                               and s.created_at < a.ay_sonu
                               and s.current_period_end >= a.ay_sonu
                               and (s.status <> 'cancelled' or s.updated_at >= a.ay_sonu))
            ) order by a.ay), '[]'::jsonb)
       into v_sonuc
       from (select g.ay,
                    least(timezone('Europe/Istanbul', g.ay + interval '1 month'), v_simdi) as ay_sonu
               from generate_series(v_ay_bas, v_ay_bas + make_interval(months => p_ay - 1), interval '1 month') as g(ay)) a;
     return v_sonuc;
   end;
   $$;
   ```
3. `admin_system_overview` — aynı kapı; üç parça:

   ```sql
   -- cron
   select coalesce(jsonb_agg(jsonb_build_object(
            'jobname', j.jobname, 'schedule', j.schedule, 'active', j.active,
            'son_kosu', case when r.runid is null then null else jsonb_build_object(
              'start_time', r.start_time, 'end_time', r.end_time, 'status', r.status,
              'return_message', left(r.return_message, 200)) end) order by j.jobname), '[]'::jsonb)
     into v_cron
     from cron.job j
     left join lateral (select d.runid, d.start_time, d.end_time, d.status, d.return_message
                          from cron.job_run_details d where d.jobid = j.jobid
                         order by d.start_time desc nulls last limit 1) r on true;
   -- hacim
   select jsonb_build_object(
            'okul', (select count(*) from organizations),
            'kullanici', (select count(*) from profiles),
            'cocuk', (select count(*) from children c where c.deleted_at is null),
            'toplam_bayt', coalesce((select sum(coalesce((o.metadata->>'size')::bigint, 0)) from storage.objects o), 0),
            'depolama', coalesce((select jsonb_agg(jsonb_build_object('bucket', b.bucket_id, 'adet', b.adet, 'bayt', b.bayt) order by b.bucket_id)
                                    from (select o.bucket_id, count(*) as adet, sum(coalesce((o.metadata->>'size')::bigint, 0)) as bayt
                                            from storage.objects o group by o.bucket_id) b), '[]'::jsonb))
     into v_hacim;
   -- oran (saklama 48 s — cleanup_rate_limits)
   select coalesce(jsonb_agg(jsonb_build_object('aile', x.aile, 'istek_24s', x.istek_24s, 'istek_48s', x.istek_48s)
                             order by x.istek_48s desc, x.aile), '[]'::jsonb)
     into v_oran
     from (select split_part(r.key, ':', 1) as aile,
                  coalesce(sum(r.count) filter (where r.window_start >= now() - interval '24 hours'), 0) as istek_24s,
                  coalesce(sum(r.count), 0) as istek_48s
             from rate_limits r
            where r.window_start >= now() - interval '48 hours'
            group by 1 order by 3 desc, 1 limit 20) x;
   return jsonb_build_object('cron', v_cron, 'hacim', v_hacim, 'oran', v_oran);
   ```
   `cron.job_run_details` erişimi DEFINER sahibi (`postgres`) ile; `db reset` sonrası pgTAP'ta `cron` dizisi ≥ 7 gelmezse (izin/şema
   hatası) Sonnet-A raporun `engeller` alanına yazar, geri düşüş: `cron.job` tek başına (`son_kosu` hep `null`) — Opus yükseltir.
4. Dosya sonu: iki fonksiyon için revoke üçlüsü + `grant execute … to authenticated`.
5. pgTAP `119_g71_egilim_sistem.sql` — iskelet `118_g70_platform_sertlestirme_crud.sql:56-60` (begin; pgtap; `plan(N)`; `reset role`; jwt
   temizliği; sonda `select * from finish(); rollback;`). UUID öneki `aaaaaa71-…` kullanıcılar, `71101010-…` / `71202020-…` / `71303030-…` okullar.
   Fikstür (superuser): U1 platform admin (`a71@test.local`, `update profiles set is_platform_admin = true`), U2 sıradan kullanıcı (owner org A);
   okullar A ve B `created_at = date_trunc('month', timezone('Europe/Istanbul', now())) - interval '1 month' + interval '3 days'` (geçen ay),
   C `created_at = now()` (bu ay); abonelikler: A → `('trial','cancelled', period_end geçen ay, created_at = A.created_at)` + `('starter','active',
   now() + 30 gün, created_at = A.created_at + 5 gün)` (`plans` tablosunda `starter` yoksa fikstür planı `g71_test` eklenir); B → `('trial','trialing',
   now() + 10 gün)`; C → `('trial','trialing', now() + 14 gün)`. `rate_limits`: `('health:1', now() - 1 saat, 5)`, `('health:2', now() - 30 saat, 7)`,
   `('prereg:1', now() - 2 saat, 1)`, `('health:3', now() - 60 saat, 9)` (48 s dışı — sayılmaz). `storage.objects`: `('org-logos', '71/logo.png',
   '{"size": 1000}'::jsonb)`, `('documents', '71/a.pdf', '{"size": 2000}'::jsonb)` (`insert into storage.objects (bucket_id, name, metadata)`).
   Fikstür-sonrası sigorta: `organizations` 71-önekli 3, `rate_limits` 4, iki storage satırı.
6. Assert'ler (U2 aal1 `set local role authenticated` + jwt): `throws_ok(admin_trend_series(12), 'yetkisiz')`, `throws_ok(admin_system_overview(),
   'yetkisiz')`. U1: `throws_ok(admin_trend_series(5), 'gecersiz_girdi')`; `jsonb_array_length(admin_trend_series(12)) = 12`, `(6) = 6`; son eleman
   `->>'ay'` = `to_char(date_trunc('month', timezone('Europe/Istanbul', now())), 'YYYY-MM')`; geçen ay elemanı: `yeni_okul = 2`, `kohort_ucretli = 1`,
   `aktif_ucretli = 1` (A'nın starter'ı: `created_at < ay_sonu`, `period_end >= ay_sonu`); bu ay: `yeni_okul = 1`, `kohort_ucretli = 0`, `aktif_ucretli = 1`;
   ilk eleman (12 ay önce) `yeni_okul = 0`. `admin_system_overview()`: `cron` `jsonb_array_length >= 7` ve her biri için `@>`
   `'[{"jobname":"mark-overdue-invoices"}]'` … 7 ad (`cleanup-idempotency-keys`, `cleanup-rate-limits`, `scan-attendance-alerts`,
   `purge-departed-children`, `purge-audit-log`, `anonimize-lottery-applications`); `hacim->>'okul' >= 3`, `hacim->>'cocuk'` sayısal;
   `hacim->'depolama'` `org-logos` satırı `bayt = 1000, adet = 1`, `documents` `bayt = 2000`; `hacim->>'toplam_bayt' >= 3000`; `oran`: `health`
   `istek_24s = 5, istek_48s = 12`, `prereg` `1/1`; `health:3` sayılmadı (12 ≠ 21). Fonksiyon nitelikleri: `security definer` + `stable` +
   `search_path` (`pg_proc` sorgusu, `95` kalıbı). `plan(N)` gerçek.

Kabul (A): `npx -y supabase@2.116.0 db reset` temiz; `test db` TÜM dosyalar yeşil (119 dahil, 95 grant paritesi dahil); `grep -c "revoke all on
function" <migration>` = 2 = `grep -c "grant execute"`; `grep -c "not in (select" <migration>` = 0; `git diff --name-only` yalnız 2 dosya.

**Sonnet-B — API katmanı + sözlük + bekçi.** Dosyalar: `apps/web/src/features/platform-admin/api/trends.ts` (YENİ), `api/system.ts` (YENİ),
`api/keys.ts` (2 anahtar), `api.ts` (2 `export *`), `apps/web/src/features/platform-admin/bayt.ts` (YENİ), `apps/web/tests/features/platform-admin/
bayt.test.ts` (YENİ), `apps/web/src/features/platform-admin/messages.ts` (yalnız EKLEME), `apps/web/tests/cron-etiket-paritesi.test.ts` (YENİ).

1. `api/trends.ts` / `api/system.ts`: arayüz tablosundaki tipler + `supabase.rpc(...)` (import `../../../lib/supabase`); snake→camel eşleme
   `Number(x ?? 0)` / `String(x)` ile; `son_kosu` `null` → `sonKosu: null`. Dosya başı yorumu G71 + spec referansı (mevcut dosya üslubu).
2. `keys.ts`: `health` anahtarının altına iki anahtar (yorum: kök `veri()` invalidate kapsar).
3. `bayt.ts` + testi: `formatBayt(0) = '0 B'`, `(512) = '512 B'`, `(1024) = '1 KB'`, `(1536) = '1,5 KB'`, `(1048576) = '1 MB'`, `(3 * 1024 ** 3) = '3 GB'`,
   `(-5) = '0 B'`, `(NaN) = '0 B'`.
4. `messages.ts` — BİREBİR bu anahtarlar (metinler Türkçe, jargonsuz; `kabuk` ve `dashboard` mevcut nesnelere EKLEME, iki yeni kök nesne):

   ```ts
   kabuk: { …, egilimler: 'Eğilimler', sistemDurumu: 'Sistem Durumu' }
   dashboard: { …, buyume: { …, egilimlerBaglanti: 'Eğilimleri gör' },
                sistemOzeti: { ayrintilar: 'Sistem ayrıntıları' } }
   egilimler: {
     baslik: 'Eğilimler',
     aciklama: 'Aya göre yeni okul, kohort dönüşümü ve aktif ücretli abonelik sayıları.',
     pencereEtiketi: 'Dönem', pencere6: 'Son 6 ay', pencere12: 'Son 12 ay',
     yeniOkul: 'Yeni okul', yeniOkulAciklama: 'O ay kaydolan okul sayısı',
     kohort: 'Kohort dönüşümü', kohortAciklama: 'O ay kaydolan okullardan ücretli pakete geçenler',
     kohortDegeri: (ucretli: number, toplam: number) =>
       toplam === 0 ? '—' : `${ucretli}/${toplam} · %${Math.round((ucretli / toplam) * 100)}`,
     aktifUcretli: 'Ay sonu aktif ücretli abonelik',
     yaklasikNotu: 'Yaklaşık değer: abonelik geçmişi tutulmadığından sonradan uzatılan ya da iptal edilen abonelikler geçmiş ayları etkileyebilir.',
     ayEtiketi: (ay: string) => { const [y, m] = ay.split('-').map(Number);
       return new Intl.DateTimeFormat('tr-TR', { month: 'short', year: 'numeric' }).format(new Date(y, m - 1, 1)); },
     bos: { baslik: 'Henüz veri yok', aciklama: 'İlk okul kaydolduğunda eğilimler burada görünecek.' },
     hata: { baslik: 'Eğilimler yüklenemedi', aciklama: 'Bağlantıda bir sorun oldu.', tekrarDene: 'Tekrar dene' },
   },
   sistemEkrani: {
     baslik: 'Sistem Durumu',
     aciklama: 'Sağlık, zamanlanmış işler, hacim ve oran-sınırı yoğunluğu; 60 saniyede bir yenilenir.',
     hata: { baslik: 'Sistem verisi yüklenemedi', aciklama: 'Bağlantıda bir sorun oldu.', tekrarDene: 'Tekrar dene' },
     cron: { baslik: 'Zamanlanmış işler', kolonIs: 'İş', kolonZamanlama: 'Zamanlama', kolonSonKosu: 'Son koşu', kolonDurum: 'Durum',
             kolonMesaj: 'Mesaj', basarili: 'Başarılı', hatali: 'Hatalı', henuzKosmadi: 'Henüz koşmadı', devreDisi: 'Devre dışı',
             bos: 'Zamanlanmış iş bulunamadı.', etiket: 'Zamanlanmış işler listesi' },
     cronIsleri: {   // jobname → İstanbul saati (UTC+3); bekçi: tests/cron-etiket-paritesi.test.ts
       'mark-overdue-invoices':          { ad: 'Geciken faturaları işaretle',           zaman: 'Her gün 03:30' },
       'cleanup-idempotency-keys':       { ad: 'Tekrar-önleme anahtarlarını temizle',    zaman: 'Her gün 04:00' },
       'cleanup-rate-limits':            { ad: 'Oran-sınırı kayıtlarını temizle',        zaman: 'Her gün 04:15' },
       'scan-attendance-alerts':         { ad: 'Devamsızlık uyarılarını tara',           zaman: 'Her gün 04:45' },
       'purge-departed-children':        { ad: 'Ayrılan çocuk verisini imha et',         zaman: 'Her gün 05:00' },
       'purge-audit-log':                { ad: 'Eski denetim kayıtlarını imha et',       zaman: 'Her gün 05:15' },
       'anonimize-lottery-applications': { ad: 'Kura başvurularını anonimleştir',       zaman: 'Her gün 06:30' },
     } as Record<string, { ad: string; zaman: string }>,
     hacim: { baslik: 'Hacim', okul: 'Okul', kullanici: 'Kullanıcı', cocuk: 'Çocuk', depolama: 'Toplam depolama',
              bucketBaslik: 'Depolama alanına göre', adet: (n: number) => `${n} dosya`, bos: 'Henüz dosya yok.' },
     oran: { baslik: 'Oran-sınırı yoğunluğu', kolonAile: 'İstek ailesi', kolon24s: 'Son 24 saat', kolon48s: 'Son 48 saat',
             caption: 'Sayılan istek sayısıdır; engellenen istek sayısı değildir. Kayıtlar 48 saat saklanır.',
             bos: 'Son 48 saatte kayıt yok.', etiket: 'Oran-sınırı istek aileleri' },
   },
   ```
5. `tests/cron-etiket-paritesi.test.ts` (bekçi): `supabase/migrations/*.sql` dosyalarını okur, `/cron\.schedule\(\s*'([a-z0-9-]+)'/g` ile iş
   adlarını toplar (küme), `PLATFORM_ADMIN_METIN.sistemEkrani.cronIsleri` anahtar kümesiyle `toEqual` (iki yönlü: eksik etiket VE bayat etiket
   kırmızı); ikinci test: her etiketin `ad`/`zaman` boş değil. Bugün beklenen küme 7 ad.

Kabul (B): `npx vitest run tests/features/platform-admin/bayt.test.ts tests/cron-etiket-paritesi.test.ts` yeşil; `npx tsc --noEmit` temiz;
`git diff --name-only` yalnız 8 dosya; `grep -c "sistemDurumu\|egilimlerBaglanti\|cronIsleri" messages.ts` ≥ 3.

**Opus kapısı (A):** `db reset` + `test db` TÜM PASS (119 dahil); `tsc`; iki vitest; `migration-not-in-guard`; `git diff --name-only` = 10 dosya.
Sonra Fable: `npm run build` + lint + commit `feat(g71): Dalga A …`.

---

## Dalga B — Ekranlar (1 koşu · `G71-B`; A commit'inden SONRA)

> **B KAPANDI 2026-09-21** — `wf_df30917a` (7 ajan, ≈ 0,92 M, 26 dk, kabul tur 1: `tests/components/admin-shell.test.tsx` nav bekçisi 8 → 10 link, dosya bölümlemede SAHİPSİZDİ — Opus kapsamı genişletti; ders: nav ekleyen plan bu dosyayı yazar). Commit `32fdc836`. build 822 ms, bundle 241,43 KB, lint temiz.

**Arayüz (A → B; B-A ↔ B-B):** A'nın tipleri/anahtarları/sözlüğü. Sayfa modülleri `default export` (`routes/admin/trends.tsx`, `routes/admin/
system.tsx`); Sonnet-B router + nav'ı bağlar (Sonnet-A'nın dosya yolu sabittir). `SistemKarti` DEĞİŞMEZ (mount yeri değişir).

**Sonnet-A — `/admin/trends`.** Dosyalar: `apps/web/src/routes/admin/trends.tsx` (YENİ), `apps/web/src/features/platform-admin/components/
egilim-serisi-karti.tsx` (YENİ), `apps/web/tests/routes/admin-trends.test.tsx` (YENİ).

1. `EgilimSerisiKarti({ baslik, aciklama, satirlar, altNot }: { baslik: string; aciklama?: string; satirlar: Array<{ ay: string; etiket: string;
   metin: string; yuzde: number }>; altNot?: string })` — `Card` + `CardTitle font-display font-bold` + `CardContent` dikey liste (`role="list"`):
   her satır `li`: `w-20 shrink-0 text-caption` ay etiketi · `h-2 flex-1 rounded-full bg-natural-border-subtle` ray + iç `bg-natural-accent`
   `style={{ width: `${yuzde}%` }}` (yüzde 0-100, `Math.max(0, Math.min(100, …))`) · `w-24 text-right text-caption tabular-mono` metin;
   `altNot` → `p.text-caption.text-natural-text-muted`.
2. `trends.tsx`: `useSearchParams` `?ay=` (`'6'` → 6, aksi 12; geçersiz değer URL'de sessizce 12 sayılır) — `Select` (`SelectTrigger`
   `aria-label={M.pencereEtiketi}`, iki `SelectItem`), seçim `setSearchParams({ ay })`. `useQuery({ queryKey: platformAdminKeys.trends(ay),
   queryFn: () => fetchAdminTrendSeries(ay), staleTime: 5 * 60_000 })`. Türetmeler: `maxYeni = max(yeniOkul)`, `maxAktif = max(aktifUcretli)`;
   yüzdeler `maks 0 → 0`; kohort yüzdesi `yeniOkul === 0 ? 0 : kohortUcretli/yeniOkul*100`, metin `M.kohortDegeri`. `PageHeader` (`title=M.baslik`,
   `description=M.aciklama`, `actions=<Select/>`), altında `md:grid-cols-1 lg:grid-cols-3` üç kart. Durumlar: `isPending` → 3 `Skeleton h-48`;
   `isError && yetkisizMi(error)` → `<YetkisizTamSayfa baslik={M.baslik} />`; diğer hata → `EmptyState` (`title=M.hata.baslik`,
   `description=M.hata.aciklama`, `action=<Button onClick={refetch}>{M.hata.tekrarDene}</Button>`); veri gelip tüm `yeniOkul+aktifUcretli = 0` →
   `EmptyState M.bos`; aksi üç kart (3. kart `altNot=M.yaklasikNotu`). H1 metni = `kabuk.egilimler` ("Eğilimler") — `h1-parite-guard`.
3. Test (`admin-plans.test.tsx` iskeleti: `vi.mock('../../src/features/platform-admin/api', importOriginal + fetchAdminTrendSeries: vi.fn())`,
   `createMemoryRouter([{ path: '/admin/trends', element }], { initialEntries })`): (a) 12 satır (`within(getByRole('list', { name: M.yeniOkul }))`
   `getAllByRole('listitem')` 12) ve `fetchAdminTrendSeries` `12` ile çağrıldı; (b) `?ay=6` → 6 satır, çağrı `6`; (c) kohort metni `1/2 · %50` ve
   `yeniOkul 0` satırında `—`; (d) `M.yaklasikNotu` görünür; (e) hepsi sıfır → `M.bos.baslik`; (f) `Error('yetkisiz')` → `YetkisizTamSayfa`
   başlığı; (g) başka hata → `M.hata.baslik` + Tekrar dene tıklanınca ikinci çağrı; (h) Select ile 6 seçince URL `?ay=6` (`router.state.location.search`).

Kabul (B-A): `npx vitest run tests/routes/admin-trends.test.tsx tests/features/kart-basligi-paritesi.test.ts tests/h1-parite-guard.test.ts
tests/design-guard.test.ts` yeşil; `tsc` temiz; `git diff --name-only` yalnız 3 dosya.

**Sonnet-B — `/admin/system` + Genel Bakış + nav/router.** Dosyalar: `apps/web/src/routes/admin/system.tsx` (YENİ), `features/platform-admin/
components/cron-isleri-karti.tsx`, `hacim-karti.tsx`, `oran-siniri-karti.tsx`, `sistem-ozeti.tsx` (4 YENİ), `apps/web/src/routes/admin/index.tsx`
(iki nokta), `apps/web/src/components/layout/admin-nav-items.ts` (+2 öğe), `apps/web/src/routes/router.tsx` (+2 lazy, +2 yol), `apps/web/tests/
routes/admin-system.test.tsx` (YENİ), `apps/web/tests/routes/admin-dashboard.test.tsx` (güncelleme), `apps/web/tests/features/okul-arama-dialog.
test.tsx` (yalnız sayfa sayısı sabitliyse).

1. `CronIsleriKarti({ isler }: { isler: CronIsi[] })`: `Card` + `AdminTablo` (`kolonlar=[kolonIs, kolonZamanlama, kolonSonKosu, kolonDurum,
   kolonMesaj]`, `etiket=M.cron.etiket`; md-altı `kartlar` — `AdminTablo`nun mevcut `AdminKart` kalıbı). Satır: ad `cronIsleri[jobname]?.ad ??
   jobname`; zamanlama `cronIsleri[jobname]?.zaman ?? schedule` (+ `text-caption` altında ham `schedule` her durumda); son koşu
   `sonKosu ? formatDestekZamani(sonKosu.endTime ?? sonKosu.startTime) : '—'`; Badge: `!active` → `warning devreDisi`; `!sonKosu` → `neutral
   henuzKosmadi`; `status === 'succeeded'` → `success basarili`; aksi → `danger hatali`; mesaj `returnMessage` `truncate max-w-xs` (`title` özniteliği
   tam metin). Boş dizi → `M.cron.bos`.
2. `HacimKarti({ hacim }: { hacim: SystemOverview['hacim'] })`: 4 `Stat` (`label`/`value`; depolama `formatBayt(toplamBayt)`) `grid sm:grid-cols-2`;
   altında `M.hacim.bucketBaslik` + `ul role="list"` bucket satırları (`bucket` · `M.hacim.adet(adet)` · `formatBayt(bayt)`); boş → `M.hacim.bos`.
3. `OranSiniriKarti({ oran }: { oran: OranAilesi[] })`: `AdminTablo` (`kolonAile`, `kolon24s`, `kolon48s`, `etiket=M.oran.etiket`) + `p.text-caption`
   `M.oran.caption`; boş → `M.oran.bos` (caption yine görünür).
4. `system.tsx`: `sistemQuery = useQuery({ queryKey: platformAdminKeys.system(), queryFn: fetchAdminSystemOverview, refetchInterval: 60_000,
   retry: 1 })`. `PageHeader` (`kabuk.sistemDurumu` ile AYNI metin `sistemEkrani.baslik`, `description`). `grid gap-6 md:grid-cols-2`: `<SistemKarti />`
   (mevcut bileşen, ilk hücre), sonra Cron (`md:col-span-2`), Hacim, Oran. Durumlar: `isPending` → 3 Skeleton; `yetkisizMi` → `YetkisizTamSayfa`;
   hata → `EmptyState` `M.hata` + Tekrar dene; başarı → kartlar.
5. `SistemOzeti()`: `useQuery({ queryKey: platformAdminKeys.health(), queryFn: fetchHealth, refetchInterval: 60_000, retry: 1 })` (SistemKarti ile
   AYNI seçenekler → dedup). `Card` küçük: `CardHeader flex-row items-center justify-between` (`CardTitle` `dashboard.sistem.baslik` + `Link
   to="/admin/system"` `dashboard.sistemOzeti.ayrintilar`, `kuyrukTalep.tumu` link sınıfları), `CardContent` tek Badge (`calisiyor/sorunVar/
   erisilemiyor`, SistemKarti mantığı) — sürüm/bayat metni YOK.
6. `index.tsx`: `<SistemKarti />` → `<SistemOzeti />` (import değişir; `sistem-karti` importu kalkar); Büyüme kartının `CardHeader`'ı
   `flex-row items-center justify-between` + `Link to="/admin/trends"` `M.buyume.egilimlerBaglanti` (kuyruk kartı link kalıbı).
7. `admin-nav-items.ts`: İş grubuna 4. öğe `{ to: '/admin/trends', label: PLATFORM_ADMIN_METIN.kabuk.egilimler, icon: TrendingUp }`; Sistem
   grubuna son öğe `{ to: '/admin/system', label: PLATFORM_ADMIN_METIN.kabuk.sistemDurumu, icon: Activity }` (lucide import satırına ekle).
   `router.tsx`: `const AdminTrendsPage = lazy(() => import('./admin/trends'))`, `AdminSystemPage`; yollar `/admin/trends` (support'tan sonra),
   `/admin/system` (audit'ten sonra), yorumlu.
8. `admin-system.test.tsx` (`fetchAdminSystemOverview` + `fetchHealth` mock): (a) 4 kart başlığı; (b) 7 cron satırı, `mark-overdue-invoices` →
   "Geciken faturaları işaretle" + "Her gün 03:30"; bilinmeyen `x-job` ham ad; `sonKosu null` → henuzKosmadi; `active false` → devreDisi;
   `status 'failed'` → hatali; (c) hacim Stat değerleri + `formatBayt`; (d) oran satırı + caption; boş oran → `M.oran.bos`; (e) `yetkisiz` →
   `YetkisizTamSayfa`; (f) hata → Tekrar dene; (g) `refetchInterval` kanıtı: `vi.useFakeTimers` + `advanceTimersByTime(60_000)` → ikinci
   çağrı (ya da `queryClient.getQueryCache().find({queryKey}).options.refetchInterval === 60000`). `admin-dashboard.test.tsx`: `fetchHealth`
   mock'u eklenir (`vi.fn().mockResolvedValue({ ok: true, sha: 'dev', ts: … })`), Sistem özetinde Badge `calisiyor` + `sistemOzeti.ayrintilar`
   bağlantısı `href="/admin/system"`, Büyüme kartında `egilimlerBaglanti` `href="/admin/trends"`; SistemKarti'nın sürüm metni ARTIK YOK
   (varsa eski assert kaldırılır). `okul-arama-dialog.test.tsx`: sayfa sayısı sabitlenmişse +2 (dosyayı önce oku; sabit yoksa DOKUNMA).

Kabul (B-B): `npx vitest run tests/routes/admin-system.test.tsx tests/routes/admin-dashboard.test.tsx tests/features/okul-arama-dialog.test.tsx
tests/features/kart-basligi-paritesi.test.ts tests/h1-parite-guard.test.ts tests/design-guard.test.ts tests/routes/router-admin-login-guard.test.ts`
yeşil; `tsc` temiz; `git diff --name-only` yalnız 9-10 dosya; `grep -c "SistemKarti" routes/admin/index.tsx` = 0.

**Opus kapısı (B):** iki Sonnet'in vitest dosyaları + `tests/components/admin-shell.test.tsx` + bekçiler; `tsc`; `git diff --name-only` =
12-13 dosya; `routes/admin/trends.tsx` ve `system.tsx` `default export`. Sonra Fable: `npm run build` + `check:bundle` + lint + commit
`feat(g71): Dalga B …`.

---

## Dalga C — e2e (1 Sonnet · `G71-C`) + Fable görsel turu

> **C KAPANDI 2026-09-21** — `wf_70a7ec95` (3 ajan, ≈ 0,51 M, 30 dk, kabul tur 0). Commit `52cd8e78`. Plan hatası: `RequirePlatformAdmin` faktörsüz hesabı zorunlu TOTP kurulumuna düşürür ("aal1 girer" yanlıştı) — e2e MFA'yı UI'dan kurdu. e2e 4/4 (~7 s). Opus orta notları → D-1. **Görsel tur** (`.playwright-mcp/g71-*.png` 10 görüntü, 1280/375, açık/koyu, konsol temiz, taşma yok): V-1 Sistem Durumu ilk satır yarım boş, V-2 altNot sıkışık, V-3 oran tablosu mobilde kart yok → **D-1** `wf_fa3f4884` (4 ajan, ≈ 0,43 M, 14 dk, tur 0) commit `e197ef36` (V-1..V-3 + C-1 rate_limits `g71a/g71b` + C-2 `crypto.subtle`).

**Sonnet-A — e2e.** Dosyalar: `apps/web/e2e/platform-sistem-egilim.spec.ts` (YENİ), `apps/web/e2e/helpers/kurulum.ts` (yalnız EKLEME + tek
çıkarma: `platformYetkilisiKur`).

1. `kurulum.ts`: `export async function platformYetkilisiKur(email: string): Promise<{ email: string; password: string; userId: string }>` —
   `destekOturumuEkle`'nin satır 1040-1075 gövdesi (auth admin `POST /auth/v1/admin/users` + `profiles` PATCH `is_platform_admin`) bu
   fonksiyona TAŞINIR (şifre `'DestekE2E123!'` sabiti korunur), `destekOturumuEkle` onu çağırır (`const { userId } = await platformYetkilisiKur(
   secenek.adminEmail)`), davranış BİREBİR (destek-gecmis-aski yeşil kalır).
2. Spec: `test.describe.configure({ mode: 'serial' })` GEREKMEZ; tek `test`: `okul = await yeniOkulKur()` (bu ay yeni okul ≥ 1) →
   `yetkili = await platformYetkilisiKur(\`sistem-e2e+${Date.now()}@test.local\`)` → `page.goto('/admin/login')` → `admin-login.tsx`'teki
   e-posta/şifre alanları (`AUTH_METIN` etiketleri — dosyadan okunur) → giriş düğmesi → `page.waitForURL('**/admin')` → `page.goto('/admin/system')`
   → `getByRole('heading', { name: PLATFORM_ADMIN_METIN.sistemEkrani.baslik, level: 1 })`; dört kart başlığı (`dashboard.sistem.baslik`,
   `sistemEkrani.cron.baslik`, `hacim.baslik`, `oran.baslik`) görünür; `getByRole('table', { name: sistemEkrani.cron.etiket })` içinde 7 veri
   satırı (`tbody tr` = 7); Sağlık rozeti `calisiyor` YA DA `erisilemiyor` (health EF yerelde koşmuyor olabilir — ikisinden biri) →
   `page.goto('/admin/trends')` → H1 `egilimler.baslik`; `getByRole('list', { name: egilimler.yeniOkul })` 12 `listitem`; son satır metni `≥ 1`
   içerir (bu ayın yeni okulu); `page.goto('/admin/trends?ay=6')` → 6 `listitem`. e2e ithal zinciri yalnız `PLATFORM_ADMIN_METIN` (React'siz) —
   `tests/e2e-import-zinciri-bekcisi.test.ts` yeşil kalır.

Kabul (C): `cd apps/web && npx playwright test --config=e2e/playwright.config.ts e2e/platform-sistem-egilim.spec.ts` ART ARDA 3 koşu yeşil
(süreler raporda); `npx playwright test --config=e2e/playwright.config.ts e2e/destek-gecmis-aski.spec.ts` yeşil (refactor kanıtı); `npx vitest
run tests/e2e-import-zinciri-bekcisi.test.ts` yeşil; `git diff --name-only` yalnız 2 dosya.

**Fable — görsel tur (Playwright MCP, yerel yığın, iki tema, 375 + 1280):** `/admin` özet kartı + Eğilimler bağlantısı · `/admin/trends` 12/6 ay,
kohort satırları · `/admin/system` 4 kart, mobil kart görünümü, uzun `return_message` kırpması. Kusurlar `G71-D1` düzeltme koşusuna.

---

## Dalga D — Fable belge kapanışı

> **D KAPANDI 2026-09-21** — rapor 72, §7.2aa, 23i/23j, §19, CLAUDE.md damga `20260921100000`, yol haritası, hafıza. Kapanış kapısı: TAM vitest 376 / 377 dosya (tek kırmızı `calendar.test.tsx` tarih bağımlı — G71 dışı, rapor 72 §5), pgTAP 124 / 6027, build 940 ms, bundle 241,43 KB, e2e 3/3.

- `docs/audit/72-egilim-sistem-ekranlari.md` (özet, commit tablosu, koşu istatistikleri, görsel tur, kapsam dışı — Sentry token 🔒 —, dersler,
  kapanış kapısı: TAM vitest, pgTAP, build, bundle, e2e).
- `teknik-mimari.md`: §7.2aa yeni bölüm (iki RPC sözleşmesi, K1-K6, cron etiket bekçisi), §10 rota tablosuna 23i `/admin/trends` + 23j
  `/admin/system`, §11.1 AdminShell nav notu (+2 öğe), §19 karar satırı.
- `CLAUDE.md` damga satırı `20260921100000`; yol haritası (Paket 3 KAPANDI, Sentry oranı 🔒 ayrı iş); hafıza `g71-egilim-sistem-ekranlari.md` +
  MEMORY.md satırı; `g70` hafızasında "Paket 3 açık" notu güncellenir.
- Commit `docs(g71): …`; push YOK (toplu push politikası).

---

## Öz-inceleme (Fable, plan yazımı)

- Spec kapsamı: K1 → B-A + B-B-6/7 · K2 → A-2 + pgTAP + B-A-2 · K3 → A-3 + B-B-1..4 · K4 → yok (bilinçli) · K5 → B-B-4/5 (`refetchInterval`),
  B-A-2 (`staleTime`) · K6 → A-B-4/5 + B-B-1 · §4 testler → A-6, B-A-3, B-B-8, C · görsel tur → C · docs → D. Boşluk yok.
- Tip tutarlılığı: `TrendPencere`/`TrendAyi`/`fetchAdminTrendSeries`/`SystemOverview`/`CronIsi`/`fetchAdminSystemOverview`/`formatBayt`/
  `platformAdminKeys.trends|system`/`sistemEkrani.*`/`egilimler.*`/`kabuk.egilimler|sistemDurumu` adları dalgalar arasında aynı.
- Dosya çakışması: `messages.ts`/`keys.ts`/`api.ts` yalnız A-B; `router.tsx`/`admin-nav-items.ts`/`index.tsx` yalnız B-B; `sistem-karti.tsx`
  kimseye ait değil (DEĞİŞMEZ); `kurulum.ts` yalnız C.
- Risk: `cron.job_run_details` izni (A-3 geri düşüş + Opus yükseltme); health EF e2e'de koşmuyorsa rozet iki değerden biri (C-2).
