# Koşu Y4-5a — Okundu göstergeleri, iki duyuru sekmesi, "Taslak / Hazır": paket kartı

> **Aşama planı:** `docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md` (ONAYLI 2026-11-17).
> **Düzen:** CLAUDE.md "Çalışma düzeni" — üç Opus 5.5 işçi oturumu (`start_session`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`), lider Fable 5.2 (`high`).
> **DURUM: ONAYLI 2026-11-22 — kullanıcı "Onaylıyorum" (üç paket, kabul ölçütleri, F1–F9 itirazsız).** İki ön karar kullanıcıdan alındı (2026-11-22): **Y4-5 ikiye bölünür**
> (Y4-5a söküm + etiket · Y4-5b yeni çıktılar; koşu sayısı 11 → 12) ve **okundu izi tabloları ile üç işaretleyici işlev
> Y4-10'da, veli portalıyla düşer** (K-Y4-2'nin "aynı koşuda" cümlesi buna göre düzeltilir).
> Taban: HEAD `ee7fb885` · vitest 423 / 7 970 · pgTAP 119 / 5 535 · public işlev 216 · tablo 79 · politika 151 ·
> e2e 32 spec dosyası · son migration damgası `20261118120000`.

**İş:** yöneticinin gördüğü bütün "okundu" göstergeleri kalkar (tasarım §5 "okundu izleri kalkar"), Duyurular'da
"Analitik" ve "Toplu İletişim" sekmeleri kalkar (K-Y4-1, K-Y4-2), "Yayınla" dili "Taslak / Hazır" olur (veritabanı
değerleri değişmez). Yeni çıktılar (yazdır / PDF / kopyala, telefon listesi, galeri, başvuru formu) Y4-5b'dedir.
Veli portalı ve velinin okundu işaretleme yolu bu koşuda DEĞİŞMEZ.

## Kanıt (lider ölçtü, 2026-11-22)

| Bulgu | Kanıt |
|---|---|
| Okundu tablolarını anan işlevler | katalog: `mark_bulletin_read`, `bulletin_unread_summary`, `mark_announcements_read`, `get_pending_counts` (veli dalı), `analytics_communication`, `analytics_announcements` |
| Veli portalı işaretleyicileri çağırıyor | `features/bulletins/components/gunluk-akis-karti.tsx` (`mark_bulletin_read`), `features/parent-portal/api.ts` (`mark_announcements_read`), `features/bulletins/unread.ts` + `sidebar.tsx` (`bulletin_unread_summary`) |
| Tablolara başka bağımlı yok | görünüm 0, tetikleyici 0, yayın 0, cron 0; `bulletin_reads` 3 SELECT politikası, `announcement_reads` politikasız ve `authenticated`a kapalı |
| `analytics_announcements` tek tüketici | `features/announcements/api.ts` `fetchAnnouncementAnalytics` ← `analitik-sekmesi.tsx` |
| `analytics_communication` tek tüketici | `features/analytics/api.ts` ← `use-analitik.ts` ← `components/iletisim-blogu.tsx` (Raporlar › Analitik) |
| İletişim bloğunun içeriği | üç kart: günlük rapor yazım oranı, bülten okunma oranı, duyuru okunma oranı + haftalık mesaj grafiği (`mesaj_seri`) |
| Duyuru sekmeleri | `announcements/components/sekme-cubugu.tsx`: `pano`, `olustur`, `incele`, `toplu-iletisim` (`YakindaSekme`), `analitik` (`AnalitikSekmesi`) |
| Günlük Akış okundu sayacı | `bulletins/components/gunluk-akis-sekmesi.tsx` `readCountQuery` → "X/Y veli okudu" (`BULTEN_METIN.okundu`); `bulletins/api.ts` `bulletin_reads` okuması |
| Veli özeti okuma ölçütleri | `summaries/api.ts` `fetchVeliOzetiOkumaVeMesaj` (`bulletin_reads` + mesaj okuma), `hesaplar.ts` (`hesaplaBultenOkumaOrani`, `hesaplaSon14GunOkumayanlar`, `hesaplaMesajOkumaOrani`, sebep `okuma_yok`), `veli-ozet-bloklari.tsx` (`okumaOrani`), `veli-ozet-etkilesim.tsx` |
| "Yayınla" dili üç yerde | duyuru: `kaydet: 'Yayınla'`, `'Duyuru yayınlandı.'` · bülten: `yayimlaButonu: 'Yayımla'`, `'Bülten yayımlandı.'`, durum `published: 'Yayımlandı'` · günlük rapor: `'Kaydet ve Yayınla'`, `'Yayınlandı'`, `taslakUyarisi`, sayfa açıklaması |
| Durum değerleri | `daily_bulletins.status` CHECK `draft` / `published`; `announcements` yalnız `published_at` (taslak durumu yok) |
| Zil sayacı devri (Y4-4 F8) | `get_pending_counts` yönetici ve muhasebe dalı hâlâ `dekont` döndürüyor; pgTAP `80` dört iddiada bekliyor |
| pgTAP izleri | `128_g87_analytics_b.sql` iki analitik işlevi 25 yerde anıyor (aynı dosyada `analytics_cards` iddiaları da var, kalır); `80_g30_bildirim_sayaclari.sql` `dekont` anahtarı |
| e2e izleri | `e2e/duyuru-analitik.spec.ts` (Analitik sekmesi), `e2e/analitik.spec.ts` (Raporlar › Analitik) |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Duyurular 5 → 3 sekme:** Pano · Oluştur · İncele kalır; "Analitik" ve "Toplu İletişim — Yakında" kalkar.
  Eski `?sekme=analitik` ve `?sekme=toplu-iletisim` adresleri sayfanın başlangıç sekmesine düşer (mevcut "geçersiz
  sekme" davranışı; ayrı yönlendirme yazılmaz).
- **F2 — Raporlar › Analitik'te "İletişim" bloğu tümüyle kalkar** (K-Y4-2). Üç kartından ikisi okunma oranı, grafiği
  mesajlaşma; geriye kalan "günlük rapor yazım oranı" kartı da blokla birlikte gider. *Öbür seçenek:* o kartı Öğrenci
  bloğuna taşımak — istenirse ayrı iş.
- **F3 — Günlük Akış'ta "X/Y veli okudu" sayacı kalkar.**
- **F4 — Veli özeti:** "okuma oranı" kartı, "son 14 günde günlük akış okumamış" ölçütü ve "Veli Etkileşimi" bloğu
  (mesaj okuma oranı) kalkar; sayfada veli sayısı, davet, KVKK ve aidat ölçütleri ile "İlgi Gerektiren Veliler" kalır.
- **F5 — "Taslak / Hazır" metinleri (anahtar adları ve veritabanı değerleri DEĞİŞMEZ):**
  duyuru düğmesi "Kaydet", iletisi "Duyuru kaydedildi.", sayfa açıklaması "Okul duyuruları: hazırlama ve yazdırma." ·
  bülten düğmesi "Hazır Olarak Kaydet", iletisi "Bülten hazır olarak kaydedildi.", durum etiketi "Hazır" ("Taslak"
  aynen) · günlük rapor düğmesi "Hazır Olarak Kaydet", rozeti "Hazır", uyarısı "Bu rapor henüz taslak.", sayfa
  açıklaması "Sınıf için günlük rapor; taslak ya da hazır olarak kaydedilir.", toplu ileti "`<n>` rapor hazır olarak
  kaydedildi" / "`<n>` rapor taslak kaydedildi".
- **F6 — Veritabanı:** `analytics_announcements` ve `analytics_communication` düşer (işlev 216 → 214).
  `get_pending_counts`ten yalnız `dekont` sayacı çıkar (yönetici ve muhasebe dalı); veli dalı AYNEN kalır.
  `bulletin_reads`, `announcement_reads`, `mark_bulletin_read`, `mark_announcements_read`, `bulletin_unread_summary`
  bu koşuda DOKUNULMAZ (Y4-10).
- **F7 — Veli portalına yan etki (kabul edilen):** ortak metin dosyaları yüzünden veli tarafında da "Yayımlandı" yerine
  "Hazır" görünebilir; veli portalı dosyalarına dokunulmaz, okundu işaretleme çalışmayı sürdürür (Y4-9'da silinir).
- **F8 — e2e:** `duyuru-analitik.spec.ts` silinir; `analitik.spec.ts` uyarlanır. İki tur: 1. turda üç paket koşut, lider
  `db reset` + build yaptıktan sonra 2. turda P2 ortak sayfa-açıklama testini günceller ve e2e'yi koşar.
- **F9 — Yardım Merkezi:** duyuru, günlük akış ve günlük rapor konuları yeni düğme adlarına göre güncellenir; "okunma
  durumunu takip edersiniz" cümleleri kalkar; "Duyuru nasıl yayınlarım?" → "Duyuru nasıl eklerim?", "Günlük raporu
  nasıl yayınlarım?" → "Günlük raporu nasıl kaydederim?".

## Paketler arası arayüz (önceden sabit)

- **Veritabanı (P1):** `drop function public.analytics_announcements(uuid, date, date, uuid)`,
  `drop function public.analytics_communication(uuid, date, date, uuid)`; `get_pending_counts(uuid, uuid)` gövdesi
  KATALOGDAN alınır, `v_dekont` değişkeni, iki sayım sorgusu ve iki `'dekont'` anahtarı çıkar — başka hiçbir satır
  değişmez (muhasebe dalı `{"geciken_fatura": n}` döner).
- **İstemci (P2):** `@shared/analytics`ten duyuru ve iletişim şemaları / tipleri, `features/analytics/api.ts`ten
  `'communication'` bloğu, `useAnalitik` dönüşünden `communication` alanı çıkar.
- **Metinler:** F5'teki dizeler birebir. Sayfa açıklaması beklentilerini taşıyan
  `apps/web/tests/features/sayfa-aciklama-uzunlugu.test.ts` P2'nindir (2. tur); P3 günlük rapor açıklamasını F5'teki
  dizeyle yazar, o testi koşmaz.

## Paketler (dosyalar çakışmaz; yollar depo köküne göre)

### P1 — Veritabanı + pgTAP + belge · efor `high` · veritabanı komutlarının TEK sahibi

**Dosyalar (tam liste):**
- Yeni: `supabase/migrations/20261122100000_y4_okundu_gostergeleri.sql`
- Değişir: `supabase/tests/database/128_g87_analytics_b.sql`, `supabase/tests/database/80_g30_bildirim_sayaclari.sql`,
  `teknik-mimari.md` (§13 ve §19 HARİÇ)

> **Dosya listesi genişlemesi (2026-11-22, kullanıcı onayı "İddiaları kaldır") — lider kusuru:** Y4-4'te
> `83_g30_dekont.sql`e yazılan "bekleyen dekont sayacı" iddiaları (57, 58) `get_pending_counts → dekont` okuyordu; kart
> yalnız `80`i saymıştı. P1 durup sordu. P1 listesine `supabase/tests/database/83_g30_dekont.sql` eklendi: iki iddia ve
> yalnız onlara hizmet eden kurulum kalkar, `plan(58)` → `plan(56)`; anahtarın yokluğunu `80` ölçer.

**İş:** F6. Başta geri alma yorumu (iki işlevin katalog gövdesi + ACL'leri; `get_pending_counts` eski gövdesi). pgTAP
kırmızı-önce: `128` — iki işlevin iddiaları gerekçeli kalkar, yerine "işlev artık yok" iddiaları gelir;
`analytics_cards` iddiaları AYNEN kalır. `80` — yönetici / muhasebe beklenen JSON'larından
`dekont` çıkar, muhasebe iddiası "tek anahtar"; veli ve öğretmen iddiaları AYNEN. Fikstür silinmez. `teknik-mimari.md`:
analitik işlev tablosu, zil / sayaç anlatımı, Duyurular sekmeleri, Raporlar › Analitik blokları, Veli özeti ölçütleri,
"Yayınla" → "Taslak / Hazır" dili; okundu tablolarının Y4-10'a kaldığı notu.

**Kabul ölçütü:**
- `npx -y supabase@2.122.0 db reset` hatasız; `npx -y supabase@2.122.0 test db` → `Files=119`, `Result: PASS` (rapor
  `Tests=` sayısını ve değişen dosyaların eski → yeni `plan()` değerini gerekçesiyle yazar).
- `docker exec supabase_db_anaokulu psql -U postgres -d postgres -At -c "select (select count(*) from pg_proc p where p.pronamespace='public'::regnamespace and p.prokind='f'), to_regprocedure('public.analytics_communication(uuid,date,date,uuid)') is null, to_regprocedure('public.analytics_announcements(uuid,date,date,uuid)') is null, (select count(*) from pg_proc p where p.pronamespace='public'::regnamespace and p.prokind='f' and pg_get_functiondef(p.oid) ~ 'analytics_communication|analytics_announcements'), pg_get_functiondef('public.get_pending_counts(uuid,uuid)'::regprocedure) ~ 'dekont', pg_get_functiondef('public.get_pending_counts(uuid,uuid)'::regprocedure) ~ 'bulletin_reads', (select count(*) from pg_tables where schemaname='public'), (select proacl::text from pg_proc where proname='get_pending_counts')"`
  → `214|t|t|0|f|t|79|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}`.
- `get_pending_counts` eski ↔ yeni katalog gövdesi farkı (`diff --strip-trailing-cr`) yalnız `dekont` satırları.
- `cd apps/web && npx vitest run tests/migration-not-in-guard.test.ts tests/satir-atif-bekcisi.test.ts` → 0 fail.
- `node .claude/araclar/tablo-tara.js teknik-mimari.md` çıkış 0.

### P2 — Duyurular iki sekme + Raporlar "İletişim" bloğu · efor `medium` · `frontend-design` devrede

**Silinir (`apps/web/` altında):** `src/features/announcements/components/analitik-sekmesi.tsx`,
`src/features/announcements/components/yakinda-sekme.tsx`, `src/features/analytics/components/iletisim-blogu.tsx`,
`tests/features/announcements-analitik.test.tsx`, `tests/features/announcements-analitik-kart.test.tsx`,
`e2e/duyuru-analitik.spec.ts`

**Değişir (tam liste, `apps/web/` altında; sonuncusu depo kökünde):**
- `src/routes/announcements/index.tsx`, `src/routes/announcements/new.tsx` (yalnız F5 metni gerektirirse),
  `src/features/announcements/api.ts`, `src/features/announcements/messages.ts`,
  `src/features/announcements/components/sekme-cubugu.tsx`, `src/routes/reports/analytics.tsx`,
  `src/features/analytics/api.ts`, `src/features/analytics/use-analitik.ts`, `src/features/analytics/messages.ts`,
  `src/features/analytics/components/grafikler.tsx` (yalnız tüketicisi kalmayan grafik)
- `scripts/ui-tarama.mjs` (yalnız `/announcements?sekme=analitik` rotası), `e2e/analitik.spec.ts`,
  `e2e/komut-kutusu.spec.ts` (yalnız duyuru düğmesinin adı "Yayınla" → "Kaydet" ve ilgili yorum)
- `tests/routes/announcements-index.test.tsx`, `tests/routes/announcements-new.test.tsx`,
  `tests/features/announcements-api.test.ts`, `tests/routes/reports-analytics.test.tsx`,
  `tests/features/analytics/use-analitik.test.tsx`, `tests/features/analytics/bloklar.test.tsx`,
  `tests/features/analytics/bloklar-kart.test.tsx`, `tests/shared/analytics.test.ts`
- 2. turda: `tests/features/sayfa-aciklama-uzunlugu.test.ts` (yalnız duyuru, duyuru analitiği ve günlük rapor satırları)
- `packages/shared/src/analytics.ts`

> **Sayım / liste istisnası (2026-11-22, lider izni; yeniden onay gerekmez):** `tests/features/analytics/blok-kabugu.test.tsx`
> kabul komutundaki `tests/features/analytics` dizininde koşuyor ve silinen iki grafiği (`MesajSerisi`, `DuyuruAylik`)
> içe aktarıp sayıyordu ("beş grafik"). P2 yalnız bu iki grafiğin içe aktarım / render / testid iddiasını ve sayıyı
> ("beş" → "üç") günceller.

**İş:** F1, F2 ve F5'in duyuru bölümü. Duyurular: iki sekme, `AnalitikSekmesi`, `YakindaSekme`,
`fetchAnnouncementAnalytics`, ilgili metinler ve sayfa açıklamasındaki "okunma takibi" kalkar; düğme "Kaydet", ileti
"Duyuru kaydedildi." (anahtar adları aynen). Raporlar › Analitik: `IletisimBlogu`, `'communication'` sorgusu, metinleri
ve dışa aktarma tanımı kalkar; kalan bloklar düzgün dizilmeli. `@shared/analytics`: iki işlevin şema ve tipleri kalkar.
`e2e/analitik.spec.ts`: iletişim bloğu iddiaları kalkar (1. turda KOŞMA; `../src/` değer içe aktarması `zod`a
uzanamaz — `e2e-import-zinciri-bekcisi`). Silinecek her ad için tüketici araması anahtar ve simge adıyla yapılır
(testler ve yorumlar dahil); liste dışı tüketici çıkarsa DUR ve sor.

**Kabul ölçütü (1. tur):**
- `cd apps/web && npx tsc --noEmit` → 0 hata.
- `npx vitest run tests/routes/announcements-index.test.tsx tests/routes/announcements-new.test.tsx tests/features/announcements-api.test.ts tests/features/duyuru-yazdir-onizleme.test.tsx tests/routes/reports-analytics.test.tsx tests/features/analytics tests/shared/analytics.test.ts tests/components/komut-kutusu-mantik.test.ts tests/routes/dashboard.test.tsx tests/routes/parent-portal.test.tsx tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts tests/e2e-import-zinciri-bekcisi.test.ts`
  → 0 fail (rapor: sekme 5 → 3 ve analitik blok sayımı eski → yeni).
- `grep -rnE "AnalitikSekmesi|YakindaSekme|fetchAnnouncementAnalytics|IletisimBlogu|analytics_communication|analytics_announcements|toplu-iletisim|topluIletisim|okunma takibi" src scripts ../../packages/shared/src`
  → 0 satır.
- `npx eslint src/routes/announcements src/features/announcements src/routes/reports src/features/analytics e2e/analitik.spec.ts` → 0 hata.

**Kabul ölçütü (2. tur — lider "koş" deyince):** `npx vitest run tests/features/sayfa-aciklama-uzunlugu.test.ts` → 0 fail;
`npx playwright test --config=e2e/playwright.config.ts analitik komut-kutusu temel-akis` → 0 failed.

### P3 — Günlük Akış sayacı + Veli özeti okuma ölçütleri + "Taslak / Hazır" + yardım · efor `medium` · `frontend-design` devrede

> **Düzeltme (2026-11-22, koşu sırasında) — lider kusuru:** kart `veli-ozet-etkilesim.tsx` dosyasını "silinir" yazmıştı;
> dosyada kalacak `IlgiGerektirenListesi` de yaşıyor ve dosyayı adıyla sayan `kart-basligi-paritesi.test.ts` liste
> dışıydı. P3 durup sordu. Karar: dosya SİLİNMEZ; yalnız `VeliOzetEtkilesim` (+ `Bar`, prop tipi) çıkar,
> `IlgiGerektirenListesi` yerinde kalır. Dosya kümesi değişmedi (aynı dosya, daha az yıkıcı işlem), liste dışı test
> düzenlemesi gerekmedi; kabul komutuna `tests/features/kart-basligi-paritesi.test.ts` eklendi. Silinen dosya 7 → 6.

**Değişir (tam liste, `apps/web/` altında):**
- `src/features/summaries/components/veli-ozet-etkilesim.tsx` (yalnız `VeliOzetEtkilesim` çıkar)
- `src/features/bulletins/api.ts`, `src/features/bulletins/messages.ts`,
  `src/features/bulletins/components/gunluk-akis-sekmesi.tsx`, `src/features/bulletins/components/bulten-formu.tsx`
  (yalnız metin gerektirirse), `src/routes/dev/showcase/bulten-section.tsx` (yalnız metin gerektirirse)
- `src/features/reports/messages.ts`, `src/routes/reports/new.tsx`, `src/routes/reports/view.tsx` (ikisi yalnız metin
  gerektirirse)
- `src/features/summaries/api.ts`, `src/features/summaries/hesaplar.ts`, `src/features/summaries/messages.ts`,
  `src/features/summaries/disa-aktarim.ts`, `src/features/summaries/components/veli-ozet-bloklari.tsx`,
  `src/routes/ozet/veli.tsx`
- `src/features/help/icerik/konular-yonetici.ts`, `src/features/help/icerik/konular-ogretmen.ts`,
  `src/features/help/icerik/sss.ts`
- `tests/features/bulletins-api.test.ts`, `tests/routes/teacher-portal-gunluk-akis.test.tsx`,
  `tests/routes/reports-new.test.tsx`, `tests/routes/reports-view.test.tsx`, `tests/routes/children-detail.test.tsx`,
  `tests/features/summaries-api.test.ts`, `tests/features/summaries-hesaplar.test.ts`,
  `tests/features/summaries-disa-aktarim.test.ts`, `tests/routes/ozet-veli.test.tsx`,
  `tests/features/yardim-icerik.test.ts` (yalnız sayım / kimlik iddiası bozulursa)

**İş:** F3, F4, F5'in bülten ve günlük rapor bölümü, F9. Günlük Akış: okundu sayacı, `readCount` anahtarı, sayaç
okuması ve yalnız sayacın kullandığı yardımcılar kalkar; `markBulletinRead`, `./unread` dışa aktarımı ve
`gunluk-akis-karti.tsx` DOKUNULMAZ (veli portalı). Veli özeti: `fetchVeliOzetiOkumaVeMesaj`, üç okuma hesabı,
`okuma_yok` sebebi, "okuma oranı" kartı ve dışa aktarma satırı, "Veli Etkileşimi" bloğu kalkar; kalan kartlar ızgarada
düzgün dizilmeli. Metinler F5'teki gibi (anahtar adları aynen). Yardım: F9. Silinecek her ad için tüketici araması
anahtar ve simge adıyla yapılır (testler ve yorumlar dahil); liste dışı tüketici çıkarsa DUR ve sor.
`features/parent-portal/**`, `routes/portal/**`, `features/announcements/**`, `features/analytics/**` P3'ün DEĞİLDİR.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata.
- `npx vitest run tests/features/bulletins-api.test.ts tests/routes/teacher-portal-gunluk-akis.test.tsx tests/routes/teacher-portal.test.tsx tests/routes/parent-portal-gunluk-akis.test.tsx tests/routes/reports-new.test.tsx tests/routes/reports-view.test.tsx tests/routes/children-detail.test.tsx tests/features/summaries-api.test.ts tests/features/summaries-hesaplar.test.ts tests/features/summaries-disa-aktarim.test.ts tests/routes/ozet-veli.test.tsx tests/features/yardim-icerik.test.ts tests/design-guard.test.ts tests/satir-atif-bekcisi.test.ts`
  → 0 fail (rapor: Veli özeti sorgu ve ölçüt satırı sayımları eski → yeni).
- `grep -rnE "readCountQuery|parentCountQuery|bulletinKeys\.readCount|fetchBulletinReadCount|veli okudu|fetchVeliOzetiOkumaVeMesaj|hesaplaBultenOkumaOrani|hesaplaSon14GunOkumayanlar|hesaplaMesajOkumaOrani|okuma_yok|okumaOrani|VeliOzetEtkilesim|Yayımla|Yayımlandı|Kaydet ve Yayınla" src --exclude-dir=parent-portal --exclude-dir=development`
  → 0 satır.
  (Kabulde ölçüldü: tek satır `src/features/privacy/messages.ts` "Yayımlanmış bir metin düzenlenemez…" — hukuki metin
  düzenleyicisinin iletisi, kapsam dışı; kusur lider deseninde, `Yayımla` "Yayımlanmış"ı da yakalıyor. İstisna sayıldı.)
- `npx eslint src/features/bulletins src/features/reports src/routes/reports/new.tsx src/routes/reports/view.tsx src/features/summaries src/routes/ozet src/features/help` → 0 hata.

## Her işçi için ortak kurallar (brief'e birebir girer)

- "Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın." Yalnız kendi paketinin dosyalarına dokun;
  başka dosya gerekiyorsa ya da kart belirsizse DUR ve lidere sor.
- Depo dosyaları yalnız Edit aracıyla (önce Read); yeni dosya Write ile. Silme yalnız karttaki dosyalar (`rm`). Kabul
  komutunda adı geçen bir test dosyasında yalnız sayım / liste iddiası güncellenecekse lidere bildirip güncelleyebilirsin
  (CLAUDE.md istisnası); başka her dosya için DUR ve sor.
- Commit, dal, push, `npm install`, `npm run build`, e2e YOK (P2 2. tur hariç). Veritabanı komutları yalnız P1.
  `tsc --noEmit` başka paketin yarım işinden hata verirse o dosyaya dokunma, raporla.
- Arayüz metni i18n anahtarıyla; veritabanı değeri etiket eşlemesiyle; tasarım token'ları; ham `<button>` / `<input>` yok;
  `dark:` yok; yoruma ve test başlığına satır numarası yazılmaz; istenmemiş özellik / soyutlama / komşu kod
  "iyileştirmesi" yok. Kendi değişikliğinin kullanılmaz bıraktığı import / değişken / metin anahtarı silinir. Brief ile
  bu kartın "Lider kararları" çelişirse KART geçerlidir — çelişkiyi lidere bildir.
- Gizli değer (şifre, anahtar, jeton) hiçbir çıktıya yazılmaz; `.env` dosyaları okunmaz. Rapor: değişen dosyaların tam
  listesi + her kabul ölçütü için komut ve çıktı özeti + "Kapsam dışı bulgular".

## Review Focus (lider kabulde ayrıca bakar)

1. **Veli yolu bozulmasın:** `mark_bulletin_read`, `mark_announcements_read`, `bulletin_unread_summary` ve veli sayaçları
   çalışır kalır → `veli-portal` e2e + pgTAP `60` / `61` / `80` veli iddiaları yeşil.
2. **Düşen işlevi anan gövde kalmasın:** katalog son-gövde taraması 0 (kabul sorgusu).
3. **Sahte yeşil:** `128`de kalkan iddialar kadar "işlev yok" iddiası gelir; fikstür silinmez; `plan()` farkı gerekçeli.
4. **Boşalan ekran:** Raporlar › Analitik ve Veli özeti blok kalkınca tek sütunda yetim kart bırakmaz → görsel tur.
5. **Ölü adres:** `?sekme=analitik` yer imi hata vermeden Pano sekmesini açar → lider tarayıcıda ölçer.

## Lider kabulü (işçi raporuna dayanılmaz)

- [x] `git status --short` ↔ üç paket listesi + onaylı genişleme + istisna (fazla / eksik dosya 0; silinen 6 dosya birebir)
- [x] `tsc --noEmit` · tam `npx vitest run` · `npm run lint` · `npm run build` + `check:bundle` + `check:headers`
- [x] `db reset` + `test db` (119 dosya, PASS) · katalog sorgusu `214|t|t|0|f|t|79|…`
- [x] 2. tur: P2 sayfa-açıklama testi + e2e; lider ayrıca `analitik` + `komut-kutusu` + `temel-akis` + `veli-portal` +
      `operasyon` + `yardim-merkezi`
- [~] Görsel tur (açık + koyu): Duyurular üç sekme + `?sekme=analitik`; Raporlar › Analitik; Günlük Akış (sayaçsız);
      Veli özeti — görüldü. "Hazır" rozeti ve Günlük Rapor düğmesi / rozeti turda görülmedi (aşağıda)
- [x] `ui:tara` yönetici (375 / 1280) temiz · CLAUDE.md migration damgası `20261122100000` (lider) · aşama planı:
      Y4-5 satırı ikiye bölünür, K-Y4-2 cümlesi, Y4-10 satırına okundu tabloları + işaretleyiciler, Review Focus 4 (lider)

> **Koşu kaydı Y4-5a (2026-11-22) — üç paket; geri gönderim 0; işçi sorusu 3 (üçü de kart kusuru): dosya silme →
> düzenleme (P3), sayım / liste istisnası 1 (P2), kullanıcı onaylı liste genişlemesi 1 (P1, `83`); commit kullanıcı onayıyla atıldı, push yok.**
> **Kapsam:** işçiler 47 değişen, 6 silinen, 1 yeni yol (+ lider: CLAUDE.md, aşama planı, bu kart); fazla / eksik 0.
> **Lider ölçümleri (işçi raporuna dayanılmadı):** `tsc --noEmit` 0 hata · tam vitest 421 dosya / 7 921 test (taban 423 /
> 7 970; iki test dosyası silindi) · `npm run lint` çıkış 0 · build + `check:bundle` 254,25 KB (bütçe 296) +
> `check:headers` · `db reset` + `test db` 119 dosya / 5 521 iddia PASS (taban 5 535; `128` plan 21 → 9, `83` plan 58 → 56,
> `80` plan 26 aynı) · katalog sorgusu `214|t|t|0|f|t|79|{postgres=X/postgres,service_role=X/postgres,authenticated=X/postgres}`
> (işlev 216 → 214; sayaçta `dekont` yok, veli dalı `bulletin_reads` okuması aynen) · e2e (lider, `db reset` sonrası güncel
> build'e karşı) `analitik` + `komut-kutusu` + `temel-akis` + `veli-portal` + `operasyon` + `yardim-merkezi` 18 / 18 ·
> `ui:tara` yönetici × 375 / 1280, 57 rota (58'den; `?sekme=analitik` listeden çıktı): yatay taşma 0, h1≠1 0, kırpılan
> eylem 0, başlık atlaması 4 (eski, Y9 kalemleri).
> **İkinci tur (P2):** (a) `sayfa-aciklama-uzunlugu.test.ts` iki beklenti; (b) e2e `analitik` + `komut-kutusu` +
> `temel-akis` ilk koşuda 5 / 5, dosya değişmedi.
> **Görsel tur (geçici betik, iki tema, konsol / sayfa hatası 0):** Duyurular üç sekme (Pano · Oluştur · İncele), açıklama
> "Okul duyuruları: hazırlama ve yazdırma."; `?sekme=analitik` Pano'yu açıyor; Oluştur'da düğme "Kaydet"; Raporlar ›
> Analitik blokları Yoklama · Öğrenci hareketi · Finans ve kura ("İletişim" yok); Veli özeti üç kart (Kayıtlı Veli · KVKK
> Onayı · Aidatı Güncel) + "İlgi Gerektiren Veliler", ızgara düzgün; Günlük Akış formunda "Taslak Kaydet" / "Hazır Olarak
> Kaydet", okundu sayacı yok. **Turun kapsamadığı:** hazır bülten rozeti ("Hazır") ve Günlük Rapor düğmesi / rozeti
> ekranda görülmedi (tohumda hazır bülten yok; Günlük Rapor düğmesi sınıf seçilince çıkıyor) — ikisi yalnız vitest'te
> (`teacher-portal-gunluk-akis`, `reports-new`, `reports-view`).
> **Lider kusurları (üçü de kart yazımında):** (1) silinecek denen `veli-ozet-etkilesim.tsx` içinde kalacak bileşen vardı
> ve dosyayı adıyla sayan test ölçülmemişti; (2) silinen grafikleri sayan `blok-kabugu.test.tsx` listeye yazılmamıştı; (3)
> Y4-4'te `83`e taşınan sayaç iddiaları Y4-5a kartına yazılmamıştı. Ayrıca P3 kabul `grep` deseni "Yayımlanmış"ı da
> yakalıyordu (hukuki metin iletisi; istisna).
> **Kapsam dışı bulgular (düzeltilmedi):** (1) Veli özeti sayfa açıklaması hâlâ "…veli katılımı ve iletişim durumu" diyor
> → Y4-8 (özet "Veli ve Aidat Takibi" olurken); (2) Günlük Akış formunda "yalnızca kendi velisinin göreceği bir not" ve
> boş durum metinlerinde veliye dönük dil → Y4-6 / Y4-9; (3) gelişim raporundaki "Yayınla" dili (Y4-9'da ekranla silinir);
> (4) `teknik-mimari.md` §19'da HEAD'de de var olan "EKSİK hücre".
> **Dersler:** (1) "silinir" yazılan her dosyanın DIŞA AKTARIMLARI tek tek sayılır — kalacak bir bileşen varsa dosya
> "değişir"dir; (2) dosya ya da bileşen silen kartta dosyayı ADIYLA ya da SAYIYLA anan bekçi testleri (`kart-basligi-paritesi`,
> `blok-kabugu`, `sayfa-aciklama-uzunlugu`) aranır: `grep -rn "<dosya-adı>\|<bileşen-adı>" tests`; (3) bir koşunun
> "sonraki karta devir" maddesi yazılırken o davranışı ölçen BÜTÜN testler devre yazılır (Y4-4 F8: `80` yazıldı, `83`
> unutuldu); (4) kabul `grep` deseni Türkçe eklerle uzayan sözcüklerde sınırla yazılır (`Yayımla\b`).
- [x] 5 satırlık özet → kullanıcı onayı (2026-11-22: "Çalışma ağacındaki değişiklikleri anlamlı bir mesajla commit edin.") → tek commit:
      `feat(yerel): okundu göstergeleri ve iki duyuru sekmesi kalktı, "Taslak / Hazır" dili (Y4-5a)`

## Sonraki kartlara devirler

- Yeni çıktılar (duyuru / günlük akış / günlük rapor için yazdır, PDF, kopyala; sınıf telefon listesi; galeri "klasöre
  kaydet"; boş başvuru formu) → **Y4-5b** (kart o koşu başında yazılır).
- `bulletin_reads`, `announcement_reads`, üç işaretleyici, `get_pending_counts` veli dalı, velinin okundu işaretleme
  arayüzü ve okunmamış rozetleri → Y4-9 / Y4-10.
- "Günlük rapor yazım oranı" kartının başka bloğa taşınması → istenirse ayrı iş (F2).
