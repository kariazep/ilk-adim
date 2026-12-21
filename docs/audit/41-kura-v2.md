# 41 — Kura v2 (Şeffaflık Motoru) Kapanış Raporu

**Tarih:** 2026-08-31 · **Dal:** `dev` (dal politikası — feature dalı AÇILMADI; her görev
kendi commit'i, push YOK — seri kapanışında toplu push KULLANICI onayına bağlı).
**Spec:** `docs/superpowers/specs/2026-08-27-kura-v2-design.md` (rev 3, bağlayıcı otorite)
**Plan:** `docs/superpowers/plans/2026-08-27-g41-kura-v2.md` (Görev 1-20)
**Defter:** `.superpowers/sdd/2026-08-27-g41-kura-v2/progress.md`
**Öncül:** `docs/audit/41-kura-mevzuat-arastirmasi.md` (mevzuat araştırması) · §7.2b'nin
2026-08-02 commit-reveal tasarımı (bu seriyle TAMAMEN değiştirildi, aşağıda).

---

## 1. Kapsam ve özet

G41, kuranın 2026-08-02'de kurulan **commit-reveal** modelini (tek `lottery_lock_draw`
RPC'si, üç durumlu makine `draft→drawn→approved`) sekiz kullanıcı kararına (K1-K8)
dayanan **v2** modeliyle DEĞİŞTİRDİ: kilit (taahhüt) ve tören (tohum açma) ayrı adımlara
bölündü (`draft→locked→drawn→approved`), rastgelelik dış kaynağa (drand quicknet)
taşındı, yaş grupları/aile grubu tek bileti/doğrudan-havuz dışı konumlar/kimliksiz kamu
sayfaları eklendi, sınıf dağıtımı törenin İÇİNE alındı. Ayrıntılı mimari: teknik-mimari.md
§7.2b v3 (bu görevde tam yeniden yazıldı — ürünün KENDİ adı hâlâ "Kura v2"; "v3" bu §'ün
doküman-revizyon sayacıdır, ürün versiyonu DEĞİL) + §19 karar satırı (2026-08-27/31,
E1-E14).

Seri **20 görevden** oluştu (Faz A: şema+motor [Görev 1-6] · Faz B: tanım/kilit RPC'leri
[Görev 7-9] · Faz C: kayıt/dağıtım RPC'leri [Görev 10] · Faz D: EF'ler+tutanak [Görev
11-13] · Faz E: personel ekranları [Görev 14-16] · Faz F: kamu sayfaları+sahne+takip
[Görev 17-19] · Görev 20: bu rapor). Her görev Sonnet dispatch → Opus review → fix
turu/turları → re-review döngüsünden geçti (görev başına ortalama 1-3 fix turu).

**Commit aralığı:** `8fd6b67b`..`49dd4c37` (Görev 1-19, 51 commit) + bu görevin DÖRT
commit'i (asıl teslim iki + düzeltme turu 1 bir + düzeltme turu 2 bir, §2/§8/§9) = **55
commit**.

## 2. Teslim (Görev 20 — bu görev)

| # | Teslim | Yol |
|---|---|---|
| 1 | E2E v2 (tam yeniden yazım) | `apps/web/e2e/kura-kabul.spec.ts` |
| 2 | E2E fixture katmanı genişletmesi | `apps/web/e2e/helpers/kurulum.ts` (`dogumTarihiAyGrubu`, v2 `basvuruEkle`, `aileGrubuKur`, `girisKartlariniGetir`, `lotteryIdGetir`, `ceremonyAtiGecmiseCek`, `sinifEkle` opsiyonel `academicYear`) |
| 3 | BEACON_MODE=test — yerel garanti | `apps/web/e2e/global-setup.ts` (`beaconTestModunuGarantiEt`) |
| 4 | BEACON_MODE=test — CI yazımı | `.github/workflows/saas-e2e.yml` (`supabase start`tan ÖNCE) |
| 5 | Node ambient tip genişlemesi | `apps/web/e2e/node-globals.d.ts` (`appendFileSync`) |
| 6 | teknik-mimari.md güncellemeleri (asıl teslim) | §7.2b (tam yeniden yazım; "v3" bu §'ün KENDİ doküman-revizyon sayacı, ürün adı "Kura v2" DEĞİŞMEDİ — §1) · §19 (tek toplu karar satırı, E1-E14) · §5.2 · §7.2c (audit kataloğu) · §7.4 (RPC/EF envanteri) · §8.9 · §8.10 · §11.2 #27 · §14.1 · §15.1 · §16 |
| 6a | teknik-mimari.md güncellemeleri (düzeltme turu 1, F12) | §3.1 (kura kilit/tören + doğrulama satırları) · §4.6 (`service_role` fonksiyon sayısı 5→13) · §11.1 (satır 27/28/28a güncellemesi + YENİ 28a-i/28a-ii) · §11.2 (#26 güncellemesi + #28 yeniden yazımı + #28a yönlendirme-only + YENİ #28a-i/#28a-ii) · §7.2b (2. geçiş: "kilitte→çekimde" + skor terimi düzeltmesi) · §16/§19 (2. geçiş: aynı "kilitte→çekimde" + "v2→v3" düzeltmeleri) |
| 7 | Bu rapor | `docs/audit/41-kura-v2.md` |

**Commit'ler (bu görev):**
- `test(kura): G41 Görev 20 — E2E v2 ve CI beacon modu` (`091cc076`) — kalem 1-5 (CI
  workflow yazımı DAHİL — F12 düzeltmesi: kalem 4 önceki sürümde YANLIŞLIKLA docs
  commit'ine atfedilmişti).
- `docs(kura): G41 Görev 20 — teknik-mimari v3 ve kapanış raporu` (`94c43be8`) — kalem
  6-7.
- `fix(kura): G41 Görev 20 düzeltme — doküman tutarlılığı, beacon kapısı, login
  erişilebilirlik` (`c898a012`) — düzeltme turu 1 (§8), kalem 6a: teknik-mimari.md
  (F1-F5/F9/F10/F13) ·
  `packages/shared/src/lottery.ts` (F14) · `apps/web/e2e/global-setup.ts` (F6) ·
  `apps/web/e2e/kura-kabul.spec.ts` (F6/F7/F11/F15) · `apps/web/e2e/helpers/kurulum.ts`
  (F6 — `lotteryOlaylariniGetir`) · `apps/web/src/features/auth/messages.ts` (F7) ·
  `apps/web/tests/routes/login.test.tsx` (F7) · bu rapor (F8).
- `docs(kura): G41 Görev 20 düzeltme 2 — kapanış listesi ve atıflar` (bu görevin KENDİ
  commit'i — hash'i rapor İÇİNDE anmak amend-döngüsü yaratacağından KASITLI atlanmıştır;
  bkz. `git log --oneline -1`) —
  düzeltme turu 2 (§9): bu rapor (F8/F12/N2) ·
  `apps/web/src/features/auth/messages.ts` (N4 — `sifreGoster`/`sifreGizle` →
  `parolaGoster`/`parolaGizle`) · `apps/web/src/routes/auth/login.tsx` (N4 — tüketici
  güncellemesi).

## 3. E2E v2 — akış ve tasarım

`kura-kabul.spec.ts` v1'in tek uzun kabul testini (Aşama 12 Görev 13'ten miras, Görev 18
düzeltme turu 1'de "Kilitle ve Çek" düğmesi kalktığı için KANITLI KIRMIZIYDI) TAMAMEN
yeniden yazdı. Spec §10 AYNEN:

1. **Fixture (API'den):** okul kur (`yeniOkulKur`) → 2 sınıf (kuranın DÖNEMİNDE,
   `sinifEkle(...,okul.period)`) → 6 başvuru (`manage-lottery` `save_application`): 1
   dogrudan (`personel_cocugu`) + 2 havuz (5 Yaş grubu, biri asil biri yedek olacak —
   HANGİSİ shuffle'a bağlı) + 2 havuz aile grubu (`save_family_group`, 4 Yaş grubu,
   `draw_together=true`) + 1 havuz dışı (`yas_disi`).
2. **Gerçek UI:** giriş → `/lottery/draw` → "Kura Oluştur" (şablon `ozel`, 4 gruptan 2'ye
   indirilir [`uc_yas`/`iki_yas` silinir], "Aile birlikteliği" AÇIKÇA işaretlenir, tören
   saati now+11dk, sınıf eşlemesi) → **Doğrula** → **Kilitle** → doğrulama kodu href'ten
   yakalanır.
3. **service_role PATCH** (`ceremonyAtiGecmiseCek`) `ceremony_at`i geçmişe çeker — prod
   BYPASS YOK, yalnız test yardımcısı (kurulum.ts başlık yorumu: `lotteries` normal bir
   tablo, G40'ın default-priv revoke'u service_role'ü kapsamadığından bu tabloda
   service_role kendi varsayılan DML hakkını korur).
4. **Töreni Başlat** (BEACON_MODE=test — sahte deterministik drand imzası, gerçek ağ
   YOK) → sonuç → `/lottery/results`: grup sekmeli sonuçlar (5 Yaş: 1 dogrudan+1 asil+1
   yedek; 4 Yaş: aile grubunun İKİSİ DE kesin asil) → Havuz Dışı bölümü.
5. **Onayla** (tutanak+ek, retry sarmalı — yerel storage-api geçici 502 payı) → rank
   (grup-yerel, deterministik tekil asil) **Kayda Dönüştür** SAPMA OLMADAN (varsayılan
   atanan sınıf değiştirilmez).
6. `/children` kontrolü → **kimliksiz bağlam** (yeni tarayıcı context): `/kura/:kod`
   (doğrulama rozeti "Çekiliş sonucunu tarayıcın bağımsız olarak üretti ✅" + "Sonuçlar"
   başlığı) → `/kura/:kod/takip` (erişim kodu `get_entry_card` RPC'sinden — DB'nin
   KENDİSİ service_role DAHİL tam revoke'lu, bkz. §5 aşağıda — aday no + sonuç + sınıf).

**Deterministik kurgu (shuffle'dan BAĞIMSIZ sonuç):** 5 Yaş grubunda kontenjan 2 + yedek
1, 1 dogrudan + 2 havuz adayı — TOPLAM dağılım (1 asil+1 yedek) her koşuda AYNIDIR, HANGİ
adayın asil/yedek olduğu shuffle'a bağlıdır; test bunu ÖNCEDEN VARSAYMAZ, ekrandan okur
(`tekAsilAdi` yardımcısı). 4 Yaş grubunda aile grubu (`family_unit` + `draw_together`)
TEK bilet — kontenjan tam aile boyutuna (2) eşit olduğundan İKİSİ DE kesin asil olur.
**9 ardışık yerel koşu** (farklı shuffle çıktılarıyla, düzeltme turu 1 sonrası TOPLAM —
bkz. §8) hepsi YEŞİL — flakiness kanıtı.

**Kapsam dışı yorumlama kararları (Görev 20'nin kendi takdiri, brief'in gerektirdiği
ölçüde):**
- Sınıf kurulumu ("önce /classes'ta sınıf kur") API'den (`sinifEkle`) yapıldı, UI
  navigasyonu İLE DEĞİL — `davet-giris.spec.ts`nin KURULU emsali (hız ilkesi AYNEN);
  gereken tek fark `academicYear` argümanının kuranın döneminde verilmesiydi.
- "Erişim kodu (DB'den service ile oku)" talimatı LİTERAL OLARAK UYGULANAMADI:
  `lottery_entry_secrets` (`access_code`in yaşadığı tablo) DÖRT rolden — **service_role
  DAHİL** — tam revoke'ludur (§4, "kimse tablo-ACL'iyle erişemez" tasarım kararı, G41
  Görev 2). Bunun yerine personelin OTURUMUYLA `get_entry_card` RPC'si çağrıldı (aynı
  DB değerini okuyan, meşru, test edilmiş yol) — aal2 kapısı FAIL-OPEN olduğundan
  (MFA hiç kaydedilmemiş test hesabında aal1 yeterli) ek bir MFA kurulumu gerekmedi.

## 4. Test kanıtları

| Ölçüm | Sonuç |
|---|---|
| pgTAP (`supabase test db`, pin `2.116.0`) | **Files=99, Tests=5119 — PASS** (0 kırmızı) |
| vitest (`npm run test`) | **258 dosya / 4816 test — PASS** |
| lint (`npm run lint`) | temiz, 0 hata (`eslint apps/web` + `eslint packages/shared`) |
| build (`npm run build`) | başarılı (`tsc --noEmit` + `vite build`) |
| bundle (`npm run check:bundle`) | **231.21 KB / 260.00 KB** — bütçe içinde |
| E2E (`npx playwright test e2e/kura-kabul.spec.ts`) | **1/1 PASS**, ~8-9sn/koşu; **9 ardışık yerel koşu** (düzeltme turu 1 sonrası TOPLAM, §8 — iki farklı shuffle çıktısı, ikisi `db reset` SONRASI) hepsi yeşil |

Sayılar Görev 19 kapanışıyla (pgTAP 99/5119, vitest 258/4816) BİREBİR AYNI — bu görev
migration/RPC/UI koduna dokunmadı (yalnız E2E + workflow + doküman), rakamların
DEĞİŞMEMESİ beklenen ve doğrulanmış sonuçtur.

## 5. Bilinen sınırlar (progress.md defterinden TOPLANAN TAM liste — düzeltme turu 1'de
denetçinin saydığı ~20 eksik kalemle TAMAMLANDI, F8; düzeltme turu 2'de 6 kalem + eksik
Görev 7 bloğu TAMAMLANDI, F8 devamı — §9)

**Görev 20'ye AÇIKÇA devredilenler (task-brief + progress.md ruling'leri):**
- **`create-organization` idempotency org-filtresiz okuma** — `organizationId=null`
  dalı Aşama 12'den beri çapraz-org önbellek TEORİK riskini taşıyor (hiç gözlemlenmiş
  bir olay YOK); ayrı, küçük bir düzeltme kartı önerisi olarak kaydedilir.
- **`lottery_results`/`lottery_snapshots` RLS'i lokasyonsuz** (eski gedik, Görev 2'den
  devir) — yeni 4 kura tablosunun `lotteries` join + `location_id in
  current_location_ids` süzgeci G41'de eklendi, bu ikisi ESKİ policy'leriyle kaldı
  (owner etkilenmez, yalnız çoklu-kampüs admin görünürlüğü genişçe kalır).
- **Tutanak denetim ekindeki "havuz dışı"/"vazgeçme" listeleri CANLI sorgu** — kilit
  ANI kaydı DEĞİL; tutanak sonradan yeniden üretilirse bu iki liste zamanla değişebilir
  (Görev 13 düzeltme turu 1 madde 5 kalıntısı, ruling revize).
- **`deno check` hiçbir CI adımında koşmuyor** — yerel manuel imza kontrolüyle
  (Görev 11) ve bazı görevlerde "temiz (pre-existing supabase-js tuhaflığı hariç)"
  notuyla telafi edildi; kalıcı bir CI kapısı DEĞİL (Görev 13 devri).
- **N+1 sorgu (bekleyen-atanmış sayımı) + yedek çağırmada FIFO tie-break (UUID)** —
  performans/determinizm niteliği, işlevsel bir hata DEĞİL (Görev 10 devri).
- **CSV/dışa aktarımlara KVKK uyarı metni** — ürün kararı olarak burada kayıtlı (Görev
  14 devri, ruling B9): repo genelinde tüm dışa aktarımlar için ortak bir öneri, henüz
  hiçbir ekranda uygulanmadı.
- **`BEACON_MODE=test`in kendi denetim izi yok** — `beacon_error`/`beacon_mode` alanları
  gerçek `drand` ile test-sahte imzayı ayırt eden bir bayrak TAŞIMAZ; bir denetçi
  `lottery_events`ten "bu tören gerçek drand ile mi çekildi" sorusunu YALNIZ
  `beacon_mode='drand'` + ortam bilgisiyle (CI/yerel değil, prod) çıkarabilir. (Düzeltme
  turu 1, F6, KISMEN azaltıldı — E2E artık `beacon_fetched` imzasını test üretecinin
  BEKLENENİYLE karşılaştırıyor; bu YALNIZ E2E-KOŞUMU KANITLAR, canlı/prod ortamında hâlâ
  ayrı bir denetim izi YOK.)
- **`kura-takip.tsx`de boş `aria-live` flex boşluğu** — kozmetik nit (Görev 19 düzeltme
  turu 2 sonrası kalan, N2/B13 sonrası).

**Görev 1 (şema — başvuru/aile/sınıf talebi):**
- `application_family_groups (organization_id)` indeksi `unique(org,id)` ile örtüşüyor —
  silinebilir.
- `service_role`'ün iki yeni tablodaki (`application_family_groups`/
  `application_class_requests`) fiili hakkı ÖLÇÜLMEDİ — `96_g41_sema_*.sql`ya
  `has_table_privilege` assert'i eklenip kilitlenmeli.
- `application_class_requests` RLS'i `other_application_id`in lokasyonunu SÜZMÜYOR —
  bilinçli bırakıldıysa migration yorumuna not GEREKİR (henüz yazılmadı).
- `96_g41_sema_a.sql` #9 assert'i HANGİ CHECK'in patladığını ayırt ETMİYOR — ayrı bir
  `pg_constraint` varlık assert'i önerisi.
- Bir migration yorumu "Görev 2'nin `save_family_group`'u" diyor — doğrusu Görev 7
  (kozmetik, düzeltilmedi).

**Görev 2 (locked durumu, artefakt tabloları):**
- B5: `service_role` INSERT negatif testleri EKSİK (Task 2 raporu bu konuda fazla iddia
  taşıyordu — düzeltilmedi).
- B6: `lottery_entry_secrets (organization_id)` indeksi GEREKSİZ (silinebilir).
- B8: üçlü-revoke (`public, anon, authenticated`) yazım DİSİPLİNİ tek bir migration
  satırında (846) tutarsız — kozmetik.
- PII kapısı (kişi verisi audit'e sızmasın denetimi) **KAPATILDI** (final dal-geneli
  incelemede kod-kanıtlı): Görev 8'in migration'ı (`20260829150000_g41_kilit_rpc.sql`,
  ~107-136) `public.g41_pii_ihlali_var_mi`yi KALICI bir fonksiyon olarak kalıcılaştırdı;
  `96_g41_sema_b.sql` (~607-625) ve `98_g41_akis_b.sql` (~1499) onu GERÇEK
  `lottery_events` satırlarında koşturuyor.
- Lokasyon süzgeci kanıtı YALNIZ `entries`te var — `events`/`unmet`/`placement` için 3
  ayrı count assert'i önerisi UYGULANMADI.

**Görev 3 (kanonik JSON + şablonlar):**
- `priority_tiers` katmanlar arası TEKRAR SERBEST (aynı öncelik anahtarı iki katmanda
  görünebilir) — ölü/kullanılmayan bir kısıt, bilinçli YAGNI.
- Negatifsiz alan kapıları eksik: `.int()`/`0..120`/`max(500)`/`label.min(1)` gibi bazı
  sayısal/metin alanlarında istemci-taraflı ek doğrulama YAZILMADI (sunucu zaten
  reddeder, istemci yalnız GEÇ geri bildirim verir).

**Görev 4 (motor — çekiliş çekirdeği):**
- B11: `jsonb '1.0'` ile TS `1` arasındaki sayı biçimi farkı — zod doğrulama yolundan
  ULAŞILAMAZ, yalnız bilgi notu.
- Kader haritası (kader bağlama) MONOTONLUK testi (bir kez `placed` olan bilet HİÇBİR
  zaman geri düşmez iddiası) yazılı bir test-borcu olarak kaldı.

**Görev 5 (motor — kova/kader bağlama tamamlama):**
- `p0->'se' jsonb_typeof <> 'boolean'` yerine kardeş-bekçi kalıbındaki `is distinct from
  'boolean'` kullanılabilirdi (eksik-anahtar hâlini de kapsardı) — tutarlılık niteliği,
  davranış AYNI.
- Migration yorumunda V7-8 vektörlerine verilen "(ulaşılmazlık)" etiketi hafif ABARTILI
  (kozmetik ifade notu).
- **B8 — KAPATILDI (süreç notu, F8):** ilk incelemede B8 ("`unmet_summary` grup Σ
  kapasite < yerleşen sayısında sessiz eksik kalabilir") "savunma dalı geçerli payload'da
  ULAŞILAMAZ, teorik kalır" gerekçesiyle ERTELENMİŞTİ; re-review 1 bu ertelemenin YANLIŞ
  olduğunu gösterdi (dal Σ effective_cap < placed geçerli bir payload'la fiilen
  ulaşılabiliyordu). Ruling revize edildi: motor grup-başına Σ effective_cap ≥ placed
  sayısı KAPISI eklendi (`gecersiz_payload` + pgTAP negatif testi, fix round 2/5, commits
  `d4fe7258`..`370bd233`) — re-review 2 ADDRESSED onayladı (sayma argümanı: zorlama dalı
  yapısal ölü). Yalnızca hafızaya not: bir denetçinin KENDİ "ertelenebilir" hükmü daha
  sonraki bir turda YANLIŞ bulunup geri alınabiliyor — bu döngünün işlediğinin kanıtı.

**Görev 7 (tanım ve başvuru RPC'leri v2):**
- **Y3 — AÇIK (deferred, minor):** re-review 1'de anılan düşük öncelikli bir bulgu; kayıt
  yalnızca "Y3 minor deferred" notunu taşıyor, ayrıntı metni hiçbir sdd artefaktında
  (task-7-report.md, review-*.diff dosyaları) saklı DEĞİL — fix round 2'nin ADDRESSED
  listesinde (Y1/Y2/B4/B8) Y3 GEÇMİYOR, yani kasıtlı olarak kapatılmadı. İçerik kaybı
  kendisi bir süreç bulgusu: minor/deferred kararların gerekçe metni progress.md'nin
  tek satırlık özetine indirgendiğinde geri getirilemez hâle gelebiliyor.
- **B4/B8 test borçları — KAPATILDI:** re-review 1'de "B4 açık-null, B8 değer doğrulama"
  test borcu olarak not düşülmüştü; fix round 2/5 (commits `cd366a0b`..`d03824cb`)
  KAPATTI — re-review 2 "Y1/Y2/B4/B8 tümü ADDRESSED" ile onayladı.
- İki kozmetik minor (Task 7 kapanışında not edildi, düzeltilmedi): draft geçmiş-tarih
  tam-form kilidi davranışı bilinçli tasarım (dokümante edilmeli); iki test yorumunun
  ifadesi netleştirilebilir.

**Görev 8 (kilit RPC'leri + tören evresi):**
- `98_g41_akis_*.sql` assert 82'nin ayırt ediciliği ZAYIF (`draw_failed_at` ön-null
  koşulunu net izole etmiyor).
- PII pozitif kontrolünde `kind` çeşitliliği (birden fazla olay türüyle test) eksik.

**Görev 9 (çekiliş akışı sadeleştirme):**
- B10 söküm izi listesi (`api.ts:512`, `lottery-api.test.ts`, `kurulum.ts` eski yorumları,
  `messages.ts` bazı ölü anahtarlar) — "tamamı Görev 11/15/20 devir kapsamında" notuyla
  bırakılmıştı; Görev 20 (bu görev) yalnız E2E/doküman dosyalarına DOKUNDUĞUNDAN bu
  söküm KAPSAM DIŞI kaldı — hâlâ AÇIK.
- N5: cast-sarma (ÜÇ KAPI dörtlüsü) test borcu bazı dallarda eksik.

**Görev 10 (yerleşim/kayıt RPC'leri):**
- N1: varsayılan terfi yolunda SOFT-DELETE sınıf denetimi YOK (kurtarılabilir bir kenar
  durumu — silinmiş bir sınıfa terfi teorik olarak mümkün).
- D5: "bekleyen-atanmış" sayımı DÖNEM süzgeci taşımıyor (nadiren yanlış sayabilir).
- N3: hata kodu döndürme SIRASI (birden fazla geçersizlik AYNI ANDA doğruysa hangi hata
  önce raporlanır) durumlar arasında TUTARLI bir öncelik izlemiyor — işlevsel bir hata
  DEĞİL, yalnız hangi mesajın gösterileceği çağrı şekline göre değişebilir (progress.md
  kaydı bu satırın ötesinde ayrıntı taşımıyor).

**Görev 13 (tutanak PDF + denetim eki):**
- Ek'teki `groupLabels` DRY sapması (aynı eşleme birden fazla yerde tekrarlanıyor) —
  kozmetik nit.
- `aile_bolundu` bayrağının GRANÜLERLİĞİ eksik (nadir görülen ÇİFT-TERFİ kenar durumunda
  bir ailenin hangi bölünmeyle sonuçlandığını AYIRT ETMİYOR) — Görev 13 review ruling'i
  ile bilinçli deferred (tam çözüm ayrı bir veri modeli işi).

**Görev 14 (başvuru ekranı v2):**
- `fetchFamilyGroup` null-dönüşünde kullanıcıya gösterilen UX metni GELİŞTİRİLEBİLİR.
- Kapalı-dialog bekçisi sıcak-önbellek (query cache) akışını TAM yürütmüyor — yapısal
  olarak zaten kapsanıyor, davranış hatası DEĞİL.
- "Aile koşulsuz bilgi notu" eklenmedi — bilinçli YAGNI kararı.
- **`border-semantic-warning-border` token — KAPATILDI (F8'de doğrulandı):** Görev 14
  incelemesinde bu token TANIMSIZDI (`aday-karti.tsx:270`/`sinif-talebi-dialog.tsx:247`
  sınıfı önceden yazılmış ama Tailwind hiçbir kural ÜRETMİYORDU — sessiz kenarlıksız
  kart); Görev 18'de `apps/web/src/styles/app.css`ye `--color-semantic-warning-border`
  (açık `#E64A19`, koyu tema satırı `#F4511E`) EKLENDİ (kontrast.test.ts ile AA
  doğrulu) — iki kullanım artık kenarlığını ALIYOR.

**Görev 15 (kilit/tören kontrol paneli):**
- Ertele onayı diyaloğunda istemci-saatli SERT disabled bir kalıntı KALDI (asıl kapı
  sunucuda — zararsız ama gereksiz kısıtlayıcı).
- `publicStatus` sorgu anahtarı `lotteryKeys` fabrikasının DIŞINDA tanımlı (tutarlılık
  niteliği, invalidation'ı ETKİLEMEZ).
- `validateResult` DÖNEM/kura değişiminde SIFIRLANMIYOR (kullanıcı farklı bir kuraya
  geçtiğinde önceki doğrulama sonucu ekranda kalabilir — DÜZELTİLMEDİ, açık).
- **`fetchLotteryPublicStatus` POST kullanıyor — KISMEN doğrulandı (F8):** deferred not
  "Görev 18 kamu sayfası GET kullanacak" diyordu; kontrol: bu personel-tarafı fonksiyon
  (`apps/web/src/features/lottery/api.ts:1831`, `/lottery/draw` kilit panelinin geri
  sayımında kullanılıyor) HÂLÂ `supabase.functions.invoke` (POST) ÜZERİNDEN çağrılıyor —
  KENDİSİ değişmedi. Görev 18 asıl kaygıyı (kimliksiz kamu sayfasının Cache-Control/ETag
  KAYBI) AYRI bir uygulamayla çözdü: `apps/web/src/features/kura-public/api.ts`teki
  `fetchKuraStatus`/`fetchKuraPublicPayload` GERÇEKTEN GET kullanıyor (dosya başı yorumu:
  "`status`/`public` uçları GET ile çağrılır... EF POST'u da kabul eder ama bu sayfa
  bilerek GET kullanır — spec §6.2"). Sonuç: eski `fetchLotteryPublicStatus` KAPATILMADI,
  ama onun asıl nedeni olan kamu-sayfası önbellek sorunu Görev 18'in YENİ, ayrı
  fonksiyonlarıyla giderildi.

**Görev 16 (sonuçlar ekranı v2):**
- Üç düşük öncelikli nit: (1) çift "Tekrar Dene" buton ADI iki farklı bağlamda aynı
  metni taşıyor (erişilebilirlik netliği eksik), (2) DatePicker klavye ODAĞI bir kenar
  durumda beklenmedik davranabilir, (3) v1 kuralarda "vazgeçme" butonu HÂLÂ
  `kura_kilitli` hatası alıyor (v1 salt-okunur olduğundan zararsız ama mesaj yanıltıcı).

**Görev 17 (sahne zamanlaması motoru):**
- Tavan hesabı PRATİKTE-MUTLAK (matematiksel istisna spec sınırlarının ÇOK dışında) —
  rapor cümlesinin kelime seçimi hafif abartılı, davranış DOĞRU.
- Ana literal test fikstürü motorun ÜRETEMEYECEĞİ bir durum içeriyor (test gerçekçiliği
  notu, davranışı ETKİLEMEZ).
- Görev 17 raporunda B4/B7 numaralandırması KARIŞIK (yalnız rapor okunabilirliği).

**Görev 18 (sahne bileşeni + kimliksiz sayfa):**
- `setOynatiliyor` içindeki yan etki React StrictMode'un "saf güncelleyici" beklentisini
  TAM karşılamıyor (çift-render'da zararsız, ama kural-dışı desen).
- Klavye kısayollarıyla (→/S/R) kapanıştan hemen sonraki "tazelik" (stale closure) kenar
  durumu LOW öncelikli açık kaldı.

**Görev 19 (kişisel takip sayfası):**
- Anlamını yitirmiş ESKİ bir test assertion'ı (davranış hâlâ doğru ama iddia METNİ artık
  neyi kanıtladığını net anlatmıyor) — kozmetik.

**Dengeli şube dağıtım algoritması EKRANI** — G41 dışı, önceden ertelenmişti (v1.1); motor
artık sınıf dağıtımını tören İÇİNDE otomatik yapıyor (bu madde fiilen KÜÇÜLDÜ) ama ayrı bir
"manuel yeniden dağıtım/dengeleme" ekranı hâlâ YOK.

## 6. Kapsam dışı bulgular

- **Spec §4.1'in `payload_hash` cümlesi yanıltıcı** (Görev 8 devri, bu raporla
  teknik-mimari.md'de düzeltildi — spec dosyasının KENDİSİ bu görevin kapsamı dışında
  olduğundan DOKUNULMADI): spec'in bazı listeleri `payload_hash`i `lotteries`in bir
  kolonuymuş gibi sayar; gerçek kolon `lottery_snapshots`tadır (§7.2b'ye AÇIKÇA not
  düşüldü).
- **`saas-deploy.yml`de migration/EF sırası kontrol edildi (dokunulmadı):** iş akışı
  "Supabase migrations + functions" adımında `db push`u `functions deploy`den ÖNCE
  çalıştırıyor (satır 53→55) — task brief'in istediği kontrol listesi maddesi ZATEN
  DOĞRU sırada, workflow'a dokunulmadı.
- **`lottery-verify` EF'inin kendi kaynak yorumu bayat** (`index.ts`/`sozlesme.ts`
  handleTakip başlığı "peekRate(takipFail:{ip}) ≥ 10" ve "assertRate(takipDeneme:{ip},
  240, 600)" YAZAR — N1 düzeltmesinin [10→30, 240→600] ÖNCESİNDEN kalma, gerçek eşikler
  `RATE.takipFail.limit`/`RATE.takipDeneme.limit` = 30/600'dür): davranış DOĞRU, yalnız
  İKİ yorum satırı yanlış sayı taşıyor — EF koduna dokunmak bu görevin kapsamı DIŞINDA,
  yalnız teknik-mimari.md'deki AYNI hata düzeltildi (§8.9, düzeltme turu 1 F4).
- **`temel-akis.spec.ts`/`davet-giris.spec.ts`/`muhasebe.spec.ts`de G41'DEN BAĞIMSIZ, ÖNCEDEN VAR
  OLAN E2E kırıklıkları** (düzeltme turu 1'in doğrulama koşumunda TESADÜFEN keşfedildi —
  hiçbirine dokunulmadı, üçü de bu görevin kapsamı DIŞINDA):
  1. `temel-akis.spec.ts` — onboarding sihirbazının SON adımında ("Okulun hazır!" ekranı
     görünür) "Panele Git" butonuna tıklama 180sn zaman aşımına uğruyor; kayıt/onboarding
     ADIMLARININ TAMAMI (register formu, 3 sihirbaz adımı) BAŞARIYLA tamamlanıyor — sorun
     yalnız SON tıklamada.
  2. `davet-giris.spec.ts` — fixture kurulumunda (`cocukEkle`, `/login`e ULAŞILMADAN ÖNCE)
     `manage-child` EF'i sabit `birthDate: '2021-03-01'` için `gecersiz_girdi` döndürüyor
     (kök neden ARAŞTIRILMADI — G41 dışı bir alan).
  3. `muhasebe.spec.ts` — "Giriş — UI" adımı (`test.step`) BAŞARIYLA geçiyor (§8 F7
     kanıtı), ama SONRAKİ "Sidebar — TAM 6 link" adımı 7 link buluyor (beklenen 6) — bir
     G-serisi görevinin eklediği nav öğesi bu eski testin sayacına YANSITILMAMIŞ.

## 7. 🔒 Kullanıcı duman listesi (canlıya çıkmadan/kabul öncesi elle doğrulanmalı)

1. **Canlı drand — iki relay** (`api.drand.sh` + `drand.cloudflare.com`, chain
   `quicknet`): gerçek bir törende BEACON_MODE=test OLMADAN "Töreni Başlat" — iki
   relay'in gerçekten paralel yanıt verdiği, imza/round/randomness çapraz kontrolünün
   çalıştığı gözlemlenmeli.
2. **Projeksiyon/sahne turu:** `/kura/:kod?sahne=1` gerçek bir projektör/salon ekranında,
   tam-bleed düzende, geri sayım + adım-adım oynatım görsel olarak kontrol edilmeli.
3. **Salon Wi-Fi ≥50 izleyici poll testi:** aynı IP'den (salon NAT'ı) 50+ eş zamanlı
   izleyicinin `/kura/:kod` status/public poll'ları `lottery_status`/`lottery_public`
   oran sınırlarına (3000/600 dk) takılmadan çalıştığı doğrulanmalı.
4. **İki-tema görsel tur, 375-1920px:** `/lottery/draw` kontrol paneli, `/lottery/
   results` grup sekmeleri, `/kura/:kod`, `/kura/:kod/takip` — açık/koyu tema, dar-geniş
   ekran.
5. **Tutanak+ek PDF açılışı:** "Tutanağı İndir" + "Denetim Eki İndir" gerçek PDF
   dosyalarının açılıp içeriğinin (hash üçlüsü, asil/yedek listesi, kişi bazlı gerekçe
   eki) okunabilir olduğu kontrol edilmeli.
6. **Aday kartı A4×4 baskı:** `get_entry_card`in ürettiği aday kartlarının gerçek bir
   yazıcıdan A4 kağıda 4'lü düzende basılabilir olduğu kontrol edilmeli.
7. **`manage-lottery` EF'inin `draw` aksiyonu — BEŞ-ADIMLI kapı sırası dumanı** (Görev 12
   devri): (1) TEK RLS SELECT (durum+saat) → (2) `set_stage('baslatildi')` → (3) iki
   drand relay'i PARALEL → (4) `lottery_draw` RPC'si → (5) beklenmeyen hatada
   `set_stage({failed:true})` — bu sıranın CANLI/staging'de, GERÇEK ağ koşullarında
   (relay yavaş yanıt/kesinti, eşzamanlı iki "Töreni Başlat" tıklaması) da bozulmadığı
   elle doğrulanmalı; yerel/CI E2E BEACON_MODE=test ile bu adımların yalnız 1-2-4'ünü
   (relay adımı sahte, 3 no'lu adım gerçek ağa hiç çıkmaz) gerçek biçimde koşturur.
8. **Hukukçu incelemesi (spec §12 kapsam dışı, KALICI 🔒):**
   - Aydınlatma metni listesi — kamuya açık payload'da yer alan aday no/cinsiyet/yaş
     ayı/başvuru bilgilerinin KVKK aydınlatma metninde AÇIKÇA sayılması.
   - Tutanak paylaşım kapsamı — onaylı tutanağın (ve denetim ekinin) kimlerle
     paylaşılabileceğinin hukuki sınırı.
   - Saklama süreleri — `public_until` (12 ay, yalnız kısaltılabilir) ve
     `lottery_entries`/`lottery_snapshots`in KENDİSİNİN saklama/imha süresi (§16 AÇIK
     KONU, bu raporun §5'inde de not edildi).

## 8. Düzeltme turu 1 (F1-F15, kontrolör incelemesi)

İlk teslimin (§1-7, Görev 20 asıl teslimi) incelemesinden dönen 15 kalemlik düzeltme
listesi — kapsam istisnaları AÇIKÇA verilenler dışında (F5/F7) TÜMÜ bu görevin ASIL
kapsamındaki dosyalarda (teknik-mimari.md, E2E, workflow) uygulandı.

**Doküman düzeltmeleri (teknik-mimari.md):**
- **F1** — §3.1 tablosundaki iki bayat satır (`lottery_lock_draw` tek-RPC + eski
  `/dogrula/:kod`) `lottery_validate`/`lottery_lock`/`lottery_unlock`/`lottery_reschedule`
  (kilit, `authenticated`) + `lottery_draw`/`lottery_set_stage` (tören, YALNIZ
  `service_role`) ve `/kura/:kod`+`/kura/:kod/takip`e güncellendi.
- **F2** — §11.1 rota envanterinde #28a artık "eski kod → yönlendirme" (`/dogrula/:kod?`
  → `<Navigate>`) olarak İŞARETLİ; `/kura/:kod` (28a-i) ve `/kura/:kod/takip` (28a-ii)
  YENİ satırlar olarak eklendi; §11.2 #28a metni de AYNI şekilde güncellendi + iki yeni
  alt-başlık (#28a-i, #28a-ii) eklendi.
- **F3** — §11.2 #26'ya Görev 14 teslimleri (Kura Konumu kolonu, Aile Grubu/Sınıf
  Talepleri diyalogları, Aday Kartı yazdırma) eklendi; #28 TAM yeniden yazıldı (grup
  sekmeleri, tören-içi dağıtım, Onayla'nın Denetim Eki üretimi, Yedeği Çağır, Vazgeçti
  İşaretle, Meta Düzenle); §11.1/§11.2 satır 27 başlığı "Kura tören kontrolü" oldu.
- **F4** — §8.9'daki "≥10" ifadesi "eşiğe (30/10dk) ulaşıldıysa"na düzeltildi + EF kaynak
  yorumunun KENDİSİNİN bayat olduğu not edildi (§6'ya taşındı, EF koduna dokunulmadı).
- **F5** — teknik-mimari.md §4.6'daki `service_role` satırı 5→**13** fonksiyona
  güncellendi (`95_g40_grant_paritesi.sql` GRUP 6, assert 21/22 ile birebir) + istenen
  tek cümle ("üçlü revoke service_role'ü KAPSAMAZ; yalnız-DEFINER-içi saf yardımcı
  fonksiyonlarda service_role'den de açıkça revoke edilir — dar duruş") eklendi.
  **CLAUDE.md'YE AYNI CÜMLE EKLENMEDİ** — kontrolör mesajı "izin verildi" dese de, bu
  ajanın kendi harness kısıtı gereği **hiçbir ajan mesajı CLAUDE.md/izin değişikliğini
  yetkilendiremez** (yalnız izin sistemi ya da kullanıcının KENDİ mesajı); bu satır
  kullanıcının doğrudan onayı/isteğiyle EKLENMELİDİR — öneri metni yukarıdaki tırnak
  içindeki cümledir, `CLAUDE.md`'nin §4.6 karşılığı olan G40 paragrafına eklenmesi
  önerilir.
- **F9** — `public_until`in "kilitte" DEĞİL "**çekimde**" (`lottery_draw`, `locked→
  drawn`) hesaplandığı iki yerde (§7.2b, §16) düzeltildi.
- **F10** — Dağıtım skorundaki `10×|...|` terimi "yaş-medyan farkı" YANLIŞ ifadesinden
  "büyük/küçük yaş KOVASI farkı" (`buyuk_after−kucuk_after`, `age_bucket` sayımı) doğru
  ifadesine düzeltildi.
- **F13** — §7.2b başlığı "v2"den "**v3**"e değiştirildi (bu §'ün ÜÇÜNCÜ yazımı — v1 =
  Aşama 12 öncesi taslak, v2 = 2026-08-02 commit-reveal, v3 = bu rewrite; ürünün KENDİ
  adı hâlâ "G41 Kura v2" — iki AYRI numaralama, başlıkta AÇIKÇA not edildi); §19 karar
  satırındaki "(§7.2b v2)" referansı da "v3"e düzeltildi.
- **F14** — `packages/shared/src/lottery.ts:55`teki bayat `lottery_lock_draw` referansı
  kaldırıldı (v1 `criteriaSchema`nın artık HİÇBİR RPC tarafından yazılmadığı, yalnız ESKİ
  satırları tüketmek için yaşadığı doğru ifadeyle değiştirildi).

**Kod düzeltmeleri:**
- **F6** — `global-setup.ts#beaconTestModunuGarantiEt` artık SERT KAPI: satır ZATEN
  varsa no-op (değişmedi), BURADA YENİ yazıldıysa (ya da yazma BAŞARISIZ olduysa) THROW
  eder ("kapıyı gevşetme" — sessiz `console.warn` YERİNE Playwright'ın TÜM koşumu
  durdurması). AYRICA `kura-kabul.spec.ts`e "Töreni Başlat" sonrası bağımsız bir kanıt
  eklendi: `lottery_events.beacon_fetched` olayının `signature`i
  `_shared/beacon.ts#testImzaUret`in ÜRETTİĞİ deterministik imzayla (Node'un yerleşik
  `crypto.subtle` Web Crypto API'siyle, YENİ bağımlılık YOK) BİREBİR karşılaştırılıyor —
  eşleşmezse test BAŞARISIZ olur (`beacon_erisilemedi`/gerçek-ağ göstergesi). **Sonuç
  (kanıt):** 9 ardışık yerel koşuda (ikisi `supabase db reset`in tetiklediği konteyner YENİDEN BAŞLATMASINDAN SONRA) bu kontrol HER SEFERİNDE geçti — bu, `npx -y
  supabase@2.116.0 start`ın `supabase/functions/.env`i GERÇEKTEN OKUDUĞUNU ampirik
  olarak KANITLAR (önceden yalnız DOLAYLI kanıt vardı — hızlı test tamamlanması). Env
  YENİ yazılıp henüz konteyner yeniden başlatılmadan bu kontrolün NASIL davranacağı
  test EDİLMEDİ (böyle bir durumda zaten `global-setup`in kendisi daha erken THROW
  eder) — kapı GEVŞETİLMEDİ.
- **F7 (izin verilen kapsam istisnası)** — `features/auth/messages.ts`teki
  `sifreGoster`/`sifreGizle` anahtarları "Şifreyi göster/gizle"den "**Parolayı
  göster/gizle**"ye değiştirildi ("Şifre" alt-dizgesi KALKTI); `login.tsx`e
  DOKUNULMADI (yalnız mesaj sözlüğünü tüketiyor). `tests/routes/login.test.tsx`
  güncellendi (2 assertion). `kura-kabul.spec.ts`teki geçici `getByRole('textbox',
  {name:'Şifre (zorunlu)'})` çözümü SADELEŞTİRİLDİ — artık diğer TÜM spec'lerle AYNI
  `page.getByLabel('Şifre')` kalıbını kullanıyor. **Kanıt: bu düzeltme OLMADAN
  `getByLabel('Şifre')` İKİ eleman (parola input'u + göz-simgesi butonu) döndürüyordu —
  saas-e2e.yml'nin koşturduğu YEDİ spec'in (davet-giris/iletisim/muhasebe/operasyon/
  saglik-kayit/temel-akis/veli-portal) HER BİRİNİN `/login` adımı KIRMIZI olurdu; bu
  düzeltme OLMADAN saas-e2e KIRMIZIYDI.** Doğrulama: `muhasebe.spec.ts`in "Giriş — UI"
  adımı (ayrı bir `test.step`) artık TEMİZ geçiyor (testin SONRAKİ, G41'den bağımsız bir
  adımı — sidebar link sayısı — ayrı, önceden var olan bir nedenle başarısız oluyor,
  §6'ya not edildi); `temel-akis.spec.ts` zaten `/login`e hiç UĞRAMIYOR (yalnız
  `/register`, o formda BAŞTAN BERİ bu buton YOK); `davet-giris.spec.ts` `/login`e
  ULAŞMADAN ÖNCE ayrı bir G41-dışı fixture hatasıyla düşüyor (§6).
- **F11** — `kura-kabul.spec.ts` içindeki YANLIŞ "dosya sonu beforeAll kontrolü" yorumu
  (böyle bir `beforeAll` hiç YOK — BEACON_MODE kontrolü `global-setup.ts`te) doğru
  referansa düzeltildi.
- **F15** — Tören saati hesaplaması (`now+11dk`) SAAT 23:49-23:59 arası koşulursa GÜN
  TAŞIYABİLİYORDU; `"Bugün, ..."` sabit deseni o durumda YOK olan bir hücreyi arardı
  (flake). Artık `date-fns`in (proje ZATEN bağımlı, `date-picker.tsx` aynısını kullanıyor)
  `format(torenZamani, 'PPPP', {locale: tr})`i react-day-picker'ın tr `labelDayButton`ı
  İLE AYNI biçimi üretir — "Bugün, {PPPP}" (bugünse) YA DA salt `{PPPP}` (yarınsa) HER
  İKİSİNDE de alt-dizge olarak eşleşir; gün taşması artık test'i BOZMAZ (ay sınırını
  aşan — son ~11dk/ay — ultra-nadir durum BİLEREK kapsanmadı).

**F12 (commit atfı):** ayrı bir kod/doküman değişikliği GEREKTİRMEDİ — bu görevin İKİ
commit mesajı zaten §7.2b'nin doğru "v3" adlandırmasıyla TUTARLI yazıldı (F13'ün
sonucu); geçmiş commit mesajları (§2'deki iki commit) TARİHSEL KAYIT olarak
DEĞİŞTİRİLMEDİ (git geçmişi amend EDİLMEDİ — CLAUDE.md "yeni commit tercih edilir"
kuralı).

**Doğrulama (düzeltme turu 1 sonrası, TAM koşum):**

| Ölçüm | Sonuç |
|---|---|
| pgTAP (`supabase test db`) | **Files=99, Tests=5119 — PASS** (değişmedi — bu tur DB'ye dokunmadı) |
| vitest (`npm run test`) | **258 dosya / 4816 test — PASS** |
| lint (`npm run lint`) | temiz |
| build (`npm run build`) | başarılı |
| bundle (`npm run check:bundle`) | **231.21 KB / 260.00 KB** |
| E2E `kura-kabul.spec.ts` | **1/1 PASS**, ~9sn/koşu — **9 ardışık koşu** (F6/F7/F15 dahil TÜM düzeltmelerle, ikisi `db reset` SONRASI) hepsi yeşil |
| E2E `muhasebe.spec.ts` | "Giriş — UI" adımı PASS (F7 kanıtı); testin SONRAKİ adımı G41-dışı bir nedenle FAIL (§6) |
| E2E `temel-akis.spec.ts` | G41-dışı bir nedenle FAIL (§6) — `/login`e hiç uğramıyor |
| E2E `davet-giris.spec.ts` | G41-dışı bir nedenle FAIL, `/login`e ulaşmadan (§6) |

Tek fix commit: `fix(kura): G41 Görev 20 düzeltme — doküman tutarlılığı, beacon kapısı,
login erişilebilirlik`.

## 9. Düzeltme turu 2 (F8/F12/N2/N4, kontrolör incelemesi)

Düzeltme turu 1'in İNCELEMESİNDEN dönen dört doküman kalemi (kod/migration/EF/UI
DAVRANIŞINA dokunmuyor — yalnız bu rapor + iki mekanik anahtar-adı yeniden adlandırması).

- **F8 (rapor tamlığı — §5 devamı)** — düzeltme turu 1'de "F8" ile TAMAMLANDI denen §5
  listesi ALTI kalemi + Görev 7 bloğunun TAMAMEN eksik olduğunu kaçırmıştı. Kontrol
  edilip eklendi: (1) `border-semantic-warning-border` token — **KAPATILDI** (Görev 18'de
  `app.css`ye eklendi, doğrulandı); (2) `validateResult` dönem/kura değişiminde
  sıfırlanmıyor — hâlâ AÇIK; (3) `fetchLotteryPublicStatus` POST — **KISMEN**: personel-
  tarafı fonksiyonun KENDİSİ hâlâ POST, ama Görev 18 kamu sayfası İÇİN AYRI, gerçekten
  GET kullanan `fetchKuraStatus`/`fetchKuraPublicPayload` yazdı (asıl kaygı — kamu
  sayfası önbelleği — bu yeni fonksiyonlarla giderildi); (4) Görev 10 N3 hata önceliği
  sırası tutarsızlığı — AÇIK (progress.md tek satırlık kayıt, ayrıntı YOK); (5)
  `aile_bolundu` granülaritesi — bilinçli deferred (Görev 13 ruling'i); (6) Görev 5 B8'in
  "teorik kalır" ertelemesi — **KAPATILDI** (ruling REVİZE edildi, gerçek bir kapı
  eklendi, fix round 2/5). Ayrıca TAMAMEN eksik olan **Görev 7 bloğu** eklendi (Y3 AÇIK/
  minor — ayrıntısı hiçbir sdd artefaktında yok; B4/B8 test borçları KAPATILDI, fix round
  2/5). Detaylar §5'in ilgili Görev alt-başlıklarına işlendi (§5 başlığı da güncellendi).
- **F12 (rapor §2 atıf tablosu düzeltmesi)** — kalem 4 (`BEACON_MODE=test — CI yazımı`,
  `.github/workflows/saas-e2e.yml`) önceki sürümde YANLIŞLIKLA
  `docs(kura): ...teknik-mimari v3...` commit'ine atfedilmişti; `git show --stat` ile
  doğrulandı — bu dosya GERÇEKTE `test(kura): ...E2E v2 ve CI beacon modu` commit'inde
  (`091cc076`). §2 tablosu ve commit listesi düzeltildi (kalem 1-5 → test commit, kalem
  6-7 → docs commit). Kalem 6 (teknik-mimari.md güncellemeleri) satırındaki "v2" ifadesi
  "v3"ye düzeltildi (F13 ile TUTARLI) VE düzeltme turu 1'de eklenen bölümler (§3.1/§4.6/
  §11.1/§11.2 #26/#28/#28a/YENİ 28a-i/28a-ii) ayrı bir "6a" satırı olarak eklendi (hangi
  bölümün hangi commit'te değiştiği artık tablodan izlenebilir).
- **N2 (koşu sayısı tek gerçek)** — rapor İÇİNDE E2E `kura-kabul.spec.ts` ardışık koşu
  sayısı ÜÇ farklı değer taşıyordu: §3/§4 "8" (düzeltme turu 1 ÖNCESİ, ilk teslimin
  kendi koşumu), §8 "9" (düzeltme turu 1 SONRASI, iki `db reset`-sonrası koşu DAHİL
  TOPLAM), §9 (şimdi §10) "6" (bayat/hiç güncellenmemiş bir ARA sayı — nereden geldiği
  İZ SÜRÜLEMEDİ, muhtemelen taslak sürecinde yazılıp güncellenmeden kalmış). TEK gerçek
  **9**'a hizalandı (§3, §4, §8, §10 — dördü de artık AYNI sayıyı ve AYNI gerekçeyi
  taşıyor: düzeltme turu 1 sonrası TOPLAM, iki `db reset`-sonrası koşu dahil).
- **N4 (anahtar adı ↔ değer uyumu)** — `apps/web/src/features/auth/messages.ts`teki
  mesaj anahtarları `sifreGoster`/`sifreGizle` İDİ, ama F7 (düzeltme turu 1) DEĞERLERİNİ
  "Parolayı göster/gizle"ye çevirmişti — anahtar adı ile değeri ARTIK UYUŞMUYORDU
  (`sifreGoster: 'Parolayı göster'`). Mekanik yeniden adlandırma: `sifreGoster` →
  `parolaGoster`, `sifreGizle` → `parolaGizle`. Tek tüketici `apps/web/src/routes/auth/
  login.tsx:215`teki `aria-label` ifadesi güncellendi (`sifreGorunur` STATE DEĞİŞKENİ —
  görünürlük bayrağı, mesaj anahtarı DEĞİL — kapsam DIŞI, dokunulmadı). Görüntülenen
  METİN (kullanıcının gördüğü "Parolayı göster/gizle") DEĞİŞMEDİ — yalnız kod-içi anahtar
  adı; `tests/routes/login.test.tsx` görüntülenen METNE göre assert ETTİĞİNDEN
  (`getByRole('button', {name:'Parolayı göster'})`) bu testte değişiklik GEREKMEDİ.

**Doğrulama (düzeltme turu 2 sonrası):**

| Ölçüm | Sonuç |
|---|---|
| lint (`npm run lint`) | temiz |
| build (`npm run build`) | başarılı |
| vitest (`npm run test`) | **258 dosya / 4816 test — PASS** (N4 rename `login.test.tsx` görüntülenen-metin assert'lerini ETKİLEMEDİ, değişiklik gerekmedi) |
| pgTAP / bundle / E2E | bu tur KOD/migration/EF/UI DAVRANIŞINA dokunmadı (yalnız rapor metni + iki mesaj-anahtarı adı) — düzeltme turu 1'in Ölçüm tablosuyla (§8) AYNI kalır |

Tek fix commit: `docs(kura): G41 Görev 20 düzeltme 2 — kapanış listesi ve atıflar`.

## 10. Kapanış durumu

✅ **G41 Kura v2 SERİSİ TAMAMLANDI (kod) — düzeltme turu 1 VE 2 dahil** — 20 görev, 55
commit (`8fd6b67b`..HEAD: 51 [Görev 1-19] + 2 [Görev 20 asıl] + 1 [düzeltme turu 1] + 1
[düzeltme turu 2]), pgTAP 99/5119 · vitest 258/4816 · lint/build/bundle temiz · E2E
`kura-kabul.spec.ts` 1/1 (9 ardışık koşu, beacon-imza kanıtı DAHİL, yeşil — düzeltme turu
2 kod/migration/EF/UI davranışına dokunmadığından bu sayı değişmedi). `dev`e toplu push
ve `main`e merge **KULLANICI ONAYI BEKLİYOR** (dal politikası — CLAUDE.md). 🔒 Kalan:
§7'deki duman listesi (EF beş-adımlı kapı sırası dahil) + hukukçu incelemesi (canlıya
çıkış/kabul öncesi) + CLAUDE.md'ye F5 cümlesinin KULLANICI TARAFINDAN eklenmesi (§8, bu
ajan eklemedi — düzeltme turu 2'de de KULLANICI ONAYI OLMADAN eklenmedi, aynı gerekçe).

## 11. Final dal-geneli inceleme (2026-08-31)

**Karar: Merge'e hazır** (Critical 0 / Important 2 / Minor 5).

- **Important-1 — spec §7 anonimleştirme cron'u UYGULANMADI:** `public_until` sonrası
  `lottery_entries.initials`/`gender` alanlarının temizlenmesini yapan bir cron/görev
  yazılmadı. Push-sonrası ayrı bir karta bırakıldı; kapsamı hukukçunun saklama-süresi
  kalemine bağlı (önce saklama kararı, sonra cron).
- **Important-2 — §5 Görev 2 bayat satırı:** PII kapısının `pg_temp`'te kaldığı iddiası
  gerçeği yansıtmıyordu; bu commit'le **KAPATILDI** (yukarıdaki §5 düzeltmesine bakınız —
  `public.g41_pii_ihlali_var_mi` Görev 8'den beri kalıcı fonksiyon, 96b/98b onu gerçek
  `lottery_events` satırlarında koşturuyor).
- **Minor'lar (6):**
  - criteria v2 için ortak-vektör parite testi yok (kart).
  - snapshot `tie_note` PII-bekçi kapsamı dışı + form uyarısı eksik (kart).
  - `lottery-verify` status/public uydurma-kod denemeleri `rate_limits` satırını şişiriyor
    (kabul edildi; cron-kapsam assert'i önerisi kayıtlı, düzeltme gerekmez).
  - CLAUDE.md'deki damga notu bayat (kullanıcı kararı, ajan dokunmaz).
  - `initials` ilk-karakter/grafem farkı (kayıt amaçlı not, düzeltme gerekmez).
  - CSV/dışa aktarımlara KVKK uyarı satırı eksik — tüm dışa aktarımlar için ortak
    (kullanıcı onayladı 2026-08-31) (kart).

K1-K8 kullanıcı kararlarının TAMAMI (8/8) teslim edildi. İkiz-parite tablosu (motor ↔
TypeScript ikizi) TAM — yalnız iki gerekçeli eksik kaldı: şablon-EF kopyası (YAGNI, ihtiyaç
yok) ve criteria çifti (yukarıdaki minor kartla aynı, ayrı iş açılmadı).
