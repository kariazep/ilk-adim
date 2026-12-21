# Koşu Y4-1 — Taşınanlar: paket kartı

> **Aşama planı:** `docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md` (ONAYLI 2026-11-17).
> **Düzen:** CLAUDE.md "Çalışma düzeni" — dört Opus 5.5 işçi oturumu (`start_session`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`), lider Fable 5.2 (`high`). **DURUM: ONAYLI 2026-11-17 — kullanıcı
> "Onaylıyorum, başlat" (dört paket, kabul ölçütleri, F1–F6 itirazsız).**
> Taban: HEAD `b1f3f585` · vitest 416 / 7 865 · pgTAP 118 / 5 453 · e2e 28 / 61 · public işlev 214 · tablo 78.

**İş:** öğretmene ve veliye kilitli üç işlev yöneticiye açılır, öbür roller için hiçbir şey kapanmaz (söküm sonraki
koşularda): (1) Sağlık ekranında "İlaç Kayıtları" sekmesi — yönetici ilaç kaydı girer ve dökümü görür; (2) panoda
yoklama eylem kartı ve "Finans" bölümü yönetici dalında; (3) çocuk detayında "Veri paketi (KVKK)".

## Kanıt (lider ölçtü, 2026-11-17)

| Bulgu | Kanıt |
|---|---|
| `log_medication` yöneticiyi reddediyor | katalog gövdesi: `if v_role <> 'teacher' then raise exception 'yetkisiz'`; pgTAP `32_medication_logs.sql` "RPC log_medication: owner rol kapısında yetkisiz düşer" |
| Aynı gövdede `not in (select public.current_teacher_child_ids())` var | katalog; yeni migration metninde yasak (`tests/migration-not-in-guard.test.ts`) |
| `log_data_export` yalnız veli kimliğiyle çalışıyor | katalog gövdesi: `guardians … user_id = auth.uid()` → `yetkisiz`; pgTAP `73_g26_haklar.sql` I6 |
| İlaç ekranı yalnız Öğretmen Odası'nda | `features/teacher-portal/components/ilac-sekmesi.tsx` (418 satır); `routes/health/index.tsx` sekmesiz |
| `routes/portal/teacher.tsx` yazmayı role bağlıyor | `const ilacVerebilir = organization?.role === 'teacher'` |
| Panoda yoklama kartı yalnız öğretmende, tahsilat / gider blokları yalnız muhasebede | `routes/dashboard.tsx`: `{isTeacher ? <YoklamaEylemKarti …`, `{isAccounting ? <TahsilatOzeti …` ; finans sorgusu `enabled: role === 'owner' \|\| role === 'accounting'` |
| Çocuk veri paketi veli portalında ve veli sorgularıyla kurulu | `features/parent-portal/api.ts › veriPaketiOlustur` (14 `fetchVeli*` sorgusu; mesaj ve gelişim raporu dahil) |
| Yönetici tarafında hazır paket altyapısı var | `features/data-export/` — `personelPaketiUret`, `usePersonelPaketi`, `PersonelVeriPaketiEylemi`, `PERSONEL_SAYFALARI`, `SAGLIK_SAYFALARI` |
| İzin anahtarları | `role_can`: `health.manage` = owner / admin / teacher · `org.privacy` = owner / admin |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Kapılar izin anahtarına bağlanır:** `log_medication` → `health.manage`; `log_data_export` yönetici dalı →
  `org.privacy`. Öğretmenin "yalnız kendi sınıfı" daraltması ve velinin kendi dalı AYNEN kalır (Y5 / Y4-10).
- **F2 — Çocuk veri paketi yalnız Excel** (veli paketindeki JSON eşi taşınmaz; yönetici dosyayı veliye verir).
  Mesajlar ve gelişim raporları pakete girmez (ikisi de Y4'te kalkıyor).
- **F3 — Panoda "Finans" bölümü katlanabilir ve AÇIK başlar;** kurucunun bugünkü aylık mini grafiği bu bölümün içine
  girer (tasarım §5 pano blok 10). Muhasebe dalı bu koşuda DEĞİŞMEZ.
- **F4 — "Yeni" menüsü ve menü ağacı bu koşuda değişmez** (Y4-6 / Y4-8); Öğretmen Odası'ndaki İlaç Takibi sekmesi
  Y4-6'ya dek aynı bileşeni yeni yerinden kullanarak yaşar.
- **F5 — `verebilir` özelliği kalkar:** ekrana ulaşabilen her rol (`health.manage`) artık yazabildiği için salt-okunur
  dal ölü koddur; `MEDICATION_METIN.ogrenciListesi.saltOkunurNot` anahtarı silinir.
- **F6 — Veritabanı komutlarının sahibi P1; e2e'yi lider koşar.** P2 e2e senaryosunu yazar ama koşmaz.

## Paketler arası arayüz (önceden sabit)

- **RPC imzaları değişmez:** `log_medication(p_org uuid, p_child uuid, p_medication text, p_note text)` → `uuid`;
  `log_data_export(p_organization_id uuid, p_child_id uuid)` → `void`. Hata kodları: `yetkisiz`, `gecersiz_girdi`, `riza_yok`.
- **`log_data_export` yönetici dalı:** çağıran `org.privacy` sahibiyse VE `p_child_id` doluysa çalışır; `audit_log`
  satırı `action = 'data.exported'`, `entity_type = 'child'`, `diff = {"kapsam": "yonetici_cocuk_paketi"}`.
  `p_child_id` boşken yönetici yine `yetkisiz` alır (veli dalına düşer).
- **Bileşen:** `export function IlacKayitlari({ orgId }: { orgId: string })` —
  `apps/web/src/features/medication/components/ilac-kayitlari.tsx` (P2 yazar; `routes/portal/teacher.tsx` de P2'de).
- **Sağlık sekmesi adresi:** `/health?sekme=ilac` (varsayılan sekme değeri `bilgiler`); sekme adları "Sağlık Bilgileri" ve
  "İlaç Kayıtları".
- **Çocuk paketi düğmesi:** çocuk detayı başlık eylemlerinde, yalnız `can('org.privacy')` iken; etiket
  `DATA_EXPORT_METIN.cocukPaketi.eylem` = "Veri paketi (KVKK)".

## Paketler (dosyalar çakışmaz; yollar depo köküne göre)

### P1 — Veritabanı kapıları + pgTAP + belge · efor `high` · veritabanı komutlarının TEK sahibi

**Dosyalar (tam liste):**
- Yeni: `supabase/migrations/20261117100000_y4_tasinanlar_kapilar.sql`
- Değişir: `supabase/tests/database/32_medication_logs.sql`, `supabase/tests/database/73_g26_haklar.sql`, `teknik-mimari.md`

**İş:**
1. İki işlevin gövdesi koşu başındaki yerel katalogdan alınır (`pg_get_functiondef`; migration metninden DEĞİL),
   `create or replace` ile yeniden kurulur; `grant` / `revoke` yazılmaz (ACL korunur). Başta geri alma yorumu.
2. `log_medication`: rol kapısı `if not public.role_can(v_role, 'health.manage')`; "kendi sınıfı" daraltması yalnız
   `v_role = 'teacher'` iken ve `not exists (…)` biçiminde (`save_health_profile` gövdesindeki aynı blok örnek alınır;
   owner / admin için o işlevde ne varsa aynısı). Girdi, org-korelasyon, RIZA kapısı ve audit satırı AYNEN.
3. `log_data_export`: en başa yönetici dalı (arayüz bölümündeki sözleşme): `org.privacy` + çocuk bu okula ait ve
   silinmemiş → `request_ip()` + audit → `return`. Veli zinciri AYNEN.
4. pgTAP — kırmızı-önce: yeni iddialar migration yazılmadan önce koşulur ve KIRMIZI görülür (çıktı rapora).
   `32`: "owner yetkisiz" iddiası pozitife döner (owner rızalı çocukta kaydeder + `medication.given` audit satırı);
   ekler: owner rızasız çocukta `riza_yok`, owner başka okulun çocuğunda `yetkisiz`, veli `yetkisiz` (duruyorsa aynen).
   `73`: ekler: owner kendi okulunun çocuğunda `lives_ok` + audit `kapsam = yonetici_cocuk_paketi`; owner başka okulun
   çocuğunda `yetkisiz`; öğretmen `yetkisiz`; I6 (owner, `null`) `yetkisiz` KALIR. `plan()` değişimi gerekçeli yorumla.
5. `teknik-mimari.md`: `log_medication` "yalnız teacher yazabilir" satırı, `log_data_export` paragrafı, Öğretmen portalı
   "İlaç Takibi" paragrafı ve §11 Sağlık / pano / çocuk detayı satırları Y4-1 durumuna çekilir (arayüz gerçekleri bu
   kartın "arayüz" ve paket bölümlerinden); §13 ve §19'a DOKUNULMAZ (lider).

**Kabul ölçütü:**
- `npx -y supabase@2.122.0 db reset` hatasız; `npx -y supabase@2.122.0 test db` → `Files=118`, `Result: PASS`,
  `Tests=` 5 453 + eklenen iddia sayısı (rapor sayıyı ve iki dosyanın eski → yeni `plan()` değerini yazar).
- `docker exec supabase_db_anaokulu psql -U postgres -d postgres -At -c "select pg_get_functiondef('public.log_medication(uuid,uuid,text,text)'::regprocedure) ~ 'v_role <> ''teacher''', pg_get_functiondef('public.log_medication(uuid,uuid,text,text)'::regprocedure) ~* 'not in \(select'"` → `f|f`.
- Aynı komutla `proacl` iki işlevde koşu öncesiyle birebir (`authenticated` + `service_role` EXECUTE; `anon` yok).
- `cd apps/web && npx vitest run tests/migration-not-in-guard.test.ts tests/satir-atif-bekcisi.test.ts` → 0 fail.
- `node .claude/araclar/tablo-tara.js teknik-mimari.md` çıkış 0.

### P2 — Sağlık › İlaç Kayıtları · efor `medium` · `frontend-design` devrede

**Dosyalar (tam liste, `apps/web/` altında):**
- Yeni: `src/features/medication/components/ilac-kayitlari.tsx`
- SİLİNİR (içeriği yukarıdaki dosyaya taşınır): `src/features/teacher-portal/components/ilac-sekmesi.tsx`
- Değişir: `src/routes/health/index.tsx`, `src/routes/portal/teacher.tsx`, `src/features/medication/messages.ts`,
  `src/features/medication/api.ts` (yalnız yorum), `src/features/health/messages.ts`,
  `tests/routes/health.test.tsx`, `tests/routes/teacher-portal-ilac.test.tsx`, `tests/design-guard.test.ts` (izin
  girdisindeki dosya yolu), `tests/turkce-yerel-guard.test.ts` (yorumdaki dosya yolu), `e2e/saglik-kayit.spec.ts`

**İş:** bileşen yeni yerine taşınır (davranış aynı; F5 gereği `verebilir` ve salt-okunur dal kalkar); `/health` iki
sekmeli olur (arayüz bölümü; `?sekme=` ilk açılışta okunur, `routes/children/detail.tsx`teki kalıp); Öğretmen Odası
aynı bileşeni yeni yoldan kullanır. Sekme içinde yükleniyor / boş / hata durumları korunur. e2e: mevcut öğretmen adımı
kalır; yönetici `/health?sekme=ilac`ta ilaç kaydı girer ve "İlaç kaydı oluşturuldu." bandını görür (senaryo yazılır,
KOŞULMAZ).

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata (başka paketin dosyasından gelen hata raporlanır, dokunulmaz).
- `npx vitest run tests/routes/health.test.tsx tests/routes/teacher-portal-ilac.test.tsx tests/design-guard.test.ts tests/turkce-yerel-guard.test.ts tests/h1-parite-guard.test.ts` → 0 fail; yeni testler: `?sekme=ilac` İlaç Kayıtları'nı açar · owner rolünde form alanları görünür ve kaydet `logMedication`'ı çağırır · rızasız çocukta form kapalı + uyarı.
- `grep -rnE "ilac-sekmesi|IlacSekmesi|saltOkunurNot|ilacVerebilir" apps/web/src apps/web/tests apps/web/e2e` → 0 satır.
  > **Ölçüt düzeltmesi (2026-11-17, lider kusuru; P2 sordu, kullanıcıya bildirildi):** desen başka modüllerin kendi
  > `saltOkunurNot` anahtarlarını (gelişim ve mesaj sekmeleri — 8 satır) ve eski dosyayı anan üç yorumu da yakalıyor.
  > Geçerli ölçü: P2 dosya listesinde dört desen 0 + `ogrenciListesi.saltOkunurNot` kullanımı `src` ve `tests` içinde 0.
  > Üç bayat yorum (`features/development/messages.ts`, `teacher-portal/components/gelisim-sekmesi.tsx`,
  > `tests/routes/teacher-portal-gunluk-akis.test.tsx`) düzeltilmez; dosyalar Y4-6 / Y4-9'da silinir.
- `npx eslint src/routes/health src/features/medication src/routes/portal/teacher.tsx` → 0 hata.

### P3 — Pano: yoklama kartı + Finans bölümü · efor `medium` · `frontend-design` devrede

**Dosyalar (tam liste, `apps/web/` altında):** `src/routes/dashboard.tsx`, `src/features/dashboard/messages.ts`,
`tests/routes/dashboard.test.tsx`

**İş:** `YoklamaEylemKarti` öğretmenin yanında owner / admin'de de görünür (aynı hesap). Owner / admin için
`components/ui/katlanir-bolum.tsx` ile "Finans" bölümü (F3): `GelirGiderMiniGrafik` + `TahsilatOzeti` +
`KategoriKirilimi`; finans özeti sorgusu owner / admin / accounting'de çalışır. Muhasebe dalı, sorgu sırası ve öbür
bloklar DEĞİŞMEZ; yeni dosya açılmaz.

**Kabul ölçütü:**
- `npx tsc --noEmit` → 0 hata; `npx vitest run tests/routes/dashboard.test.tsx` → 0 fail.
- Testler: "owner: yoklama eylem kartı RENDER EDİLMEZ" iddiası tersine döner (owner ve admin'de kart + `/attendance`
  bağlantısı); accounting'de kart yine yok · owner ve admin'de "Finans" bölümü üç bloğu içerir ve katlanır · admin'de
  `fetchFinanceSummary` çağrılır · "sorgu bütçesi" testi (`TEK fetchDashboardStats + TEK fetchAnnouncements`) aynen geçer.
- `npx eslint src/routes/dashboard.tsx src/features/dashboard` → 0 hata.

### P4 — Çocuk veri paketi (KVKK) · efor `high` · `frontend-design` devrede

**Dosyalar (tam liste, `apps/web/` altında):**
- Yeni: `src/features/data-export/use-cocuk-paketi.ts`,
  `src/features/data-export/components/cocuk-veri-paketi-eylemi.tsx`,
  `tests/features/data-export/cocuk-veri-paketi-eylemi.test.tsx`, `tests/features/data-export/use-cocuk-paketi.test.tsx`
- Değişir: `src/features/data-export/paketler.ts`, `uret.ts`, `api.ts`, `tipler.ts`, `messages.ts` (aynı dizin),
  `src/routes/children/detail.tsx`, `src/routes/dev/showcase/veri-paketi-section.tsx`,
  `tests/features/data-export-paketler.test.ts`, `tests/features/data-export-uret.test.ts`,
  `tests/features/data-export-api.test.ts`, `tests/routes/children-detail.test.tsx`

**İş:** personel paketi kalıbıyla (`personelPaketiUret` / `usePersonelPaketi` / `PersonelVeriPaketiEylemi`) çocuk
paketi: `COCUK_SAYFALARI`, `cocukPaketiUret`, `okuCocukVerisi`, `logCocukExport` (→ `log_data_export`), `useCocukPaketi`,
`CocukVeriPaketiEylemi` (onay penceresi + düğme). Sayfalar: Kapak · Öğrenci · Veliler ve Acil Kişiler · Yoklama ·
Günlük Raporlar · Faturalar · Rızalar · KVKK Talepleri · Sağlık · İlaç Kayıtları · Mazeret Kayıtları · Evraklar · Servis ·
Medya (yalnız başlık / tarih / tür; dosya yolu ve imzalı adres YOK). Kurallar: audit ÖNCE ve ayrı çağrılır, yazılamazsa
dosya üretilmez (fail-closed); sağlık verisi yalnız mevcut rıza kapılı yoldan okunur, rıza yoksa sayfa boş + not;
`features/parent-portal` ve `features/messages`ten içe aktarma YASAK (silinecekler). Dosya adı
`cocuk-veri-paketi_<ad>_<YYYY-MM-DD>.xlsx` (İstanbul günü, mevcut `dosyaAdiSlugla`).

**Kabul ölçütü:**
- `npx tsc --noEmit` → 0 hata.
- `npx vitest run tests/features/data-export tests/features/data-export-paketler.test.ts tests/features/data-export-uret.test.ts tests/features/data-export-api.test.ts tests/routes/children-detail.test.tsx` → 0 fail.
- Testler: `logCocukExport` reddederse hiçbir tablo okunmaz ve dosya üretilmez · üretilen çalışma kitabının sayfa adları
  yukarıdaki 14 adla ve sırayla birebir · medya sayfasında `storage_path` / imzalı adres kolonu yok · düğme
  `org.privacy` yokken render edilmez, varken onaydan sonra `indir` çağrılır.
- `grep -rnE "from '.*(parent-portal|features/messages|/messages/api)" apps/web/src/features/data-export` → 0 satır
  (bu iki modülden içe aktarma yok; mevcut yorumlardaki tarihsel anmalar ölçülmez).
- `/dev/showcase` "Veri Paketi" bölümünde yeni eylem görünür; `npx eslint src/features/data-export src/routes/children/detail.tsx` → 0 hata.

## Her işçi için ortak kurallar (brief'e birebir girer)

- "Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın." Yalnız kendi paketinin dosyalarına dokun;
  başka dosya gerekiyorsa ya da kart belirsizse DUR ve lidere sor.
- Depo dosyaları yalnız Edit aracıyla (önce Read); yeni dosya Write ile; silme yalnız kartta "SİLİNİR" yazan dosya.
- Commit, dal, push, `npm install`, `npm run build`, tam e2e YOK. Veritabanı komutları (`db reset`, `test db`) yalnız
  P1; P2–P4 veritabanına dokunmaz. `tsc --noEmit` başka paketin yarım işinden hata verirse o dosyaya dokunma, raporla.
- Arayüz metni i18n anahtarıyla; tasarım token'ları; ham `<button>` / `<input>` yok; yoruma satır numarası yazılmaz;
  istenmemiş özellik, soyutlama ya da komşu kod "iyileştirmesi" yok (CLAUDE.md "İlkeler").
- Rapor: değişen dosyaların tam listesi + her kabul ölçütü için komut ve çıktı özeti + "Kapsam dışı bulgular".

## Lider kabulü (işçi raporuna dayanılmaz)

- [x] `git status --short` + `git diff --name-only` ↔ dört paket listesi (fazla / eksik dosya 0; silinen 1 dosya)
- [x] `cd apps/web && npx tsc --noEmit` · tam `npx vitest run` (416 dosya + yeni 2; 0 fail) · `npm run lint` · `npm run build`
      + `check:bundle` + `check:headers`
- [x] `npx -y supabase@2.122.0 db reset` + `test db` (118 dosya, PASS) · katalog farkı: iki işlevde yalnız kartın tarif
      ettiği bloklar değişmiş (koşu öncesi / sonrası `pg_get_functiondef` farkı)
- [x] e2e: `saglik-kayit.spec.ts` + `temel-akis.spec.ts` + `veri-disa-aktarma.spec.ts` yeşil
- [x] Tarayıcı turu (açık + koyu tema): `/health?sekme=ilac` yükleniyor / boş / hata / içerik · pano owner ve admin ·
      çocuk detayında veri paketi indirme (dosya açılır, 14 sayfa)
- [x] `npm run ui:tara` temiz · CLAUDE.md migration damgası satırı `20261117100000` (lider, aynı commit)

> **Koşu kaydı Y4-1 (2026-11-17) — dört paket, geri gönderim 1 (P2), devir 0; commit onayı bekliyor.**
> **Kapsam:** 28 değişen + 6 yeni + 1 silinen yol = dört paket listesi (fazla / eksik 0); +1 330 −555 (yeni dosyalar hariç).
> **Lider ölçümleri (işçi raporuna dayanılmadı):** `tsc --noEmit` 0 hata · tam vitest 418 dosya / 7 904 test (taban 416 / 7 865)
> · `npm run lint` temiz · build + `check:bundle` 254,47 KB (bütçe 296) + `check:headers` · `db reset` + `test db` 118 dosya /
> 5 462 iddia PASS (taban 5 453; `32` plan 30 → 34, `73` plan 114 → 119) · katalog: iki işlevde `v_role <> 'teacher'` ve
> `not in (select` yok, `proacl` koşu öncesiyle birebir · e2e `saglik-kayit` + `temel-akis` + `veri-disa-aktarma` + `operasyon`
> 4 / 4 (`db reset` sonrası) · `ui:tara` yönetici × 375 / 1280: yatay taşma 0, h1≠1 0, kırpılan eylem 0, başlık atlaması 4
> (hepsi yol haritası §5'te Y9'a yazılı eski kalemler).
> **Görsel tur (geçici betik, iki tema, konsol hatası 0):** panoda yoklama kartı + açık başlayan "Finans" bölümü;
> `/health?sekme=ilac` sekmesi seçili açılıyor, rızasız çocukta uyarı + kilitli form; çocuk veri paketi iki çocukta indirildi —
> 14 sayfa adı ve sırası kartla birebir, rızasız çocukta Sağlık ve İlaç Kayıtları sayfaları boş + not, Medya sayfasında yalnız
> dört kolon. **Turun kapsamadığı:** tohumda `admin` hesabı yok — admin panosu yalnız vitest ile ölçüldü; İlaç Kayıtları'nın
> yükleniyor / boş / hata durumları tarayıcıda değil vitest'te ölçüldü (tarayıcıda yalnız içerik durumu görüldü).
> **Geri gönderim (P2, 1 kez):** e2e Senaryo 2b ilk lider koşusunda kırmızıydı — `uiGirisYap` oturumu beklemeden dönüyor,
> senaryo hemen `goto` yapıyordu (sayfa girişe yönleniyordu). Aynı oturuma geri gönderildi; "Genel Durum" başlığı beklemesi
> eklendi, ikinci koşu yeşil. Ürün kodu değişmedi.
> **Lider kusurları:** P2 kabul ölçütündeki arama deseni başka modüllerin `saltOkunurNot` anahtarını da yakalıyordu (yukarıdaki
> ölçüt düzeltmesi notu); karttaki `rg` komutları bu ortamda yok, `grep -rnE` ile değiştirildi.
> **Kapsam dışı bulgular (düzeltilmedi):** (1) çocuk ve okul veri paketlerinin "İlaç Kayıtları" sayfasında "Uygulayan" kolonu
> ad yerine kullanıcı kimliği basıyor (`SAGLIK_MEDICATION_LOGS` tanımından geliyor; okul paketinde de böyle); (2) "İlaç
> Kayıtları" sekmesinin içindeki ilk kartın başlığı hâlâ "İlaç Takibi" (`MEDICATION_METIN.ogrenciListesi.baslik`); (3) eski
> `ilac-sekmesi` dosyasını anan üç bayat yorum (ölçüt düzeltmesi notundaki dosyalar); (4) `uiGirisYap` oturumun açılmasını
> beklemiyor — her çağıran kendi beklemesini yazmak zorunda (Y4 e2e altyapı koşusuna).
> **Dersler:** (1) e2e'yi yazan paket koşamadığında giriş yarışı gibi hatalar ancak lider koşusunda çıkıyor — sonraki kartta
> e2e yazan pakete "öbür paketler bitince tek spec'i koş" ikinci turu planlanır; (2) kabul ölçütündeki arama deseni kart
> yazılırken depoda koşulup taban sayısı karta yazılmalı.

- [ ] 5 satırlık özet → kullanıcı onayı → tek commit:
      `feat(yerel): ilaç kayıtları Sağlık ekranında, pano yoklama kartı ve Finans bölümü, çocuk veri paketi yöneticide (Y4-1)`

## Sonraki kartlara devirler

- `features/medication/api.ts` `fetchProfileNames`'i `features/messages/api`den alıyor → mesaj modülü silinmeden önce
  ortak yere taşınır (Y4-9 kartı).
- `log_medication` içindeki öğretmen daraltması ve `log_data_export` veli zinciri → Y5 / Y4-10.
- Veli portalındaki `veriPaketiOlustur` ailesi ve `kvkk-karti.tsx` → Y4-9'da portalla birlikte silinir.
- "İlaç Kaydı" hızlı eylemi `/health?sekme=ilac`a → Y4-8.
