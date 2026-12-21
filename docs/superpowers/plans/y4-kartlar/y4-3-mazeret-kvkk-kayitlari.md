# Koşu Y4-3 — Mazeret ve KVKK kayıtları: paket kartı

> **Aşama planı:** `docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md` (ONAYLI 2026-11-17).
> **Düzen:** CLAUDE.md "Çalışma düzeni" — üç Opus 5.5 işçi oturumu (`start_session`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`), lider Fable 5.2 (`high`). **DURUM: ONAYLI 2026-11-18 — kullanıcı
> "Onaylıyorum" (üç paket, kabul ölçütleri, F1–F9 itirazsız).**
> Taban: HEAD `0ebbb448` · vitest 421 / 7 959 · pgTAP 119 / 5 513 · public işlev 216 · tablo 79 ·
> son migration damgası `20261118100000`.

**İş:** velinin portaldan yaptığı üç iş yöneticinin kaydına dönüşür (tasarım §5 "Dönüşenler"): (1) yönetici mazeret
kaydı girer, kayıt tek adımda onaylıdır ve yoklamaya "izinli" yazılır; (2) yönetici ıslak imza için rıza formunu
yazdırır, imzalı formu Evraklar'a yükler, rızayı kaydeder; (3) yönetici velinin KVKK talebini (silme / düzeltme) kaydeder.
Veli portalı ve velinin kendi yolları bu koşuda DEĞİŞMEZ (Y4-9 / Y4-10).

## Kanıt (lider ölçtü, 2026-11-18)

| Bulgu | Kanıt |
|---|---|
| Mazeret kaydını yalnız veli açabiliyor | `create_absence_notice` gövdesi: `if v_role <> 'parent' then raise exception 'yetkisiz'`; aynı gövdede `not in (select public.current_guardian_child_ids())` |
| Onay yoklamaya yazıyor | `resolve_absence_notice` (`absence.resolve`): onayda her gün için `attendance.status = 'excused'`, `present` günler değişmez; sınıfsız çocukta `sube_atanmadi` |
| Yönetici tarafında yalnız "Bekleyen Mazeretler" paneli var | `features/attendance/components/bekleyen-mazeretler.tsx`; `routes/attendance/` üç sayfa (`index`, `history`, `alerts`); liste ekranı yok |
| Yoklama sekmeleri | `sekme-katalogu.ts` yoklama grubu 3 sekme; `tests/components/sekme-katalogu.test.ts` `toEqual([3, 4, 2, 4, 3])` ve `toHaveLength(16)` |
| Yönetici rıza kaydı zaten var, kanalı "Panel" yazıyor | `set_consent` (`org.admin`) `insert into consents (… channel …) values (… 'panel' …)`; CHECK `channel in ('panel','paper')`; etiketler `panel: 'Panel'`, `paper: 'Kağıt'` |
| Rıza kaydı arayüzü | `routes/settings/kayit/kvkk.tsx` "Güncel durum" kartı (`grantConsent` / `revokeConsent`); yazdırılabilir rıza formu YOK |
| İmzalı form için evrak türü hazır | `document_catalog`: `kvkk-onayi` = "KVKK Açık Rıza Onayı" (dosya yüklenebilir) |
| KVKK talebini yalnız veli açabiliyor | `create_kvkk_request` gövdesi: `guardians … user_id = auth.uid()` → `yetkisiz`; `kvkk_requests.guardian_id` NOT NULL |
| Talebi yönetici sonuçlandırıyor | `resolve_kvkk_request`; `kvkk.tsx` "Veli talepleri" kartı ("İşle" / "Reddet") |
| Yazdırma altyapısı | `features/registration-forms/components/form-sayfasi.tsx`, `kayit-formu-modal.tsx` (A4 form + yazdır) |
| Kanal iddiası taşıyan pgTAP | `22_consents.sql` (2 iddia `channel='panel'`), `71_g26_dortlu_bekci.sql` ("3 yol = 'panel'") |
| Yardım bekçisi sekmeleri saymaz | `tumOgeleriDuzlestir` yalnız menü öğelerini döndürür (`nav-aktiflik.ts`) — yeni sekme için konu zorunlu değil |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Mazeret kaydı tek adımda onaylı:** yönetici girer girmez kayıt "Onaylandı" olur ve o günlerin yoklaması
  "İzinli" yazılır (o gün "Geldi" işaretliyse değişmez). Çocuk bir sınıfa atanmamışsa kayıt açılmaz, sade bir uyarı çıkar.
  Tarih kuralları velininkiyle aynı: en çok 30 gün geriye, en çok 30 günlük aralık. Yönetici kaydında belge yükleme YOK.
- **F2 — Yeni ekran "Mazeret Kayıtları"** (`/attendance/excuses`): Yoklama'nın 4. sekmesi; bütün mazeretler (bekleyen,
  onaylanan, reddedilen) listelenir, "Mazeret Kaydı Ekle" buradadır. Erişim kurucu + yönetici (`org.admin`).
  `/attendance`teki "Bekleyen Mazeretler" paneli ve zil satırı AYNEN kalır (veli portalı kalkana dek gerekir).
- **F3 — Rıza kanalı "Kâğıt":** yöneticinin kaydettiği rıza artık `paper` kanalıyla yazılır (bugün `panel`). Islak imzalı
  formdan girilen kaydın doğrusu budur; Rıza tarihçesinde "Kağıt" görünür. Eski kayıtlar değişmez.
- **F4 — Rıza formu:** "Güncel durum" kartında her rıza türü için "Rıza formu yazdır" — A4 sayfa: okul adı, çocuk adı,
  rıza türü, okulun yürürlükteki hukuki metni, "Onaylıyorum / Onaylamıyorum" kutuları, veli adı-soyadı / tarih / imza
  alanları. O tür için yayınlanmış hukuki metin yoksa düğme kapalıdır ve nedenini söyler.
- **F5 — "Tarama eki" yeni altyapı AÇMAZ:** imzalı formun taraması çocuğun Evraklar sekmesine, mevcut "KVKK Açık Rıza
  Onayı" evrak türüyle yüklenir; rıza satırında oraya giden "İmzalı formu Evraklar'a yükle" bağlantısı olur.
- **F6 — KVKK talebi kaydı:** "Veli talepleri" kartına "Talep kaydet" — veli seçilir (zorunlu), çocuk isteğe bağlı
  (yalnız o velinin çocukları), tür (silme / düzeltme), konu, not. Kayıt "Bekliyor" doğar; mevcut "İşle / Reddet"
  düğmeleriyle sonuçlanır. Erişim `org.privacy`.
- **F7 — `set_own_consent` bu koşuda DÜŞMEZ** (aşama planındaki cümle düzeltilir): veli portalı Y4-9'a dek onu çağırıyor;
  işlev Y4-10'da öbür veli işlevleriyle kalkar.
- **F8 — "Yeni" menüsüne "Mazeret Kaydı Ekle" bu koşuda eklenmez** (Y4-8'de 15 eylemle birlikte). Yardım Merkezi'ne iki
  kısa konu şimdi yazılır (Y4-2 kararının devamı).
- **F9 — e2e iki turlu:** P2 ve P3 kendi senaryolarını yazar; öbür paketler bitince lider `db reset` + build yapar, önce
  P2 sonra P3 kendi spec'ini koşar.

## Paketler arası arayüz (önceden sabit)

**Veritabanı (P1):**
- `create_absence_notice` — imza DEĞİŞMEZ (`p_org, p_child, p_from, p_to, p_reason, p_description, p_document_path`).
  Yeni yönetici dalı: çağıran `org.admin` sahibiyse velilik bağı aranmaz; girdi kuralları aynen; çocuk bu okula ait +
  silinmemiş + kampüsü `current_location_ids(p_org)` içinde değilse `yetkisiz`; `p_document_path` dolu gelirse
  `gecersiz_girdi`; satır eklenir ve AYNI işlemde `resolve_absence_notice(p_org, <id>, true, null)` çağrılır (durum
  `approved`, yoklama `excused`). Sınıfsız çocukta `sube_atanmadi` yukarı fırlar ve hiçbir satır kalmaz. Veli dalı aynen;
  öğretmen ve muhasebe `yetkisiz`.
- Yeni: `record_kvkk_request(p_org uuid, p_guardian uuid, p_child uuid, p_type text, p_note text, p_topic text) returns uuid`
  — `org.privacy`; veli bu okulda ve silinmemiş değilse `bulunamadi`; `p_child` doluysa bu okulda, silinmemiş ve
  `child_guardians` ile o veliye bağlı olmalı (değilse `gecersiz_girdi`); `p_type in ('silme','duzeltme')`, `p_topic` boş
  ya da dört değerden biri, not en çok 1 000 karakter (aksi `gecersiz_girdi`); aynı veli + çocuk + tür için `bekliyor`
  talep varsa `zaten_var`. Audit `kvkk_request.created`, `diff = {request_type, topic, child_id, kayit: 'yonetici'}`.
  G40 üçlü revoke + `grant execute … to authenticated`.
- `set_consent` — imza değişmez; `insert into consents` satırında kanal `'paper'` (F3). Başka hiçbir satır değişmez.

**İstemci:**
- Rota `/attendance/excuses` → `apps/web/src/routes/attendance/excuses.tsx` varsayılan dışa aktarım (P2). Sekme kimliği
  `mazeretKayitlari`, etiket "Mazeret Kayıtları", izin `org.admin`, yoklama grubunda "Devamsızlık Uyarıları"ndan sonra.
- Mazeret metinleri: düğme "Mazeret Kaydı Ekle"; hata `sube_atanmadi` → "Bu çocuk henüz bir sınıfa atanmadığı için
  mazeret kaydı açılamıyor."
- KVKK sayfası düğme adları (P3): "Rıza formu yazdır", "İmzalı formu Evraklar'a yükle" (hedef
  `/children/<çocuk kimliği>?sekme=evrak`), "Talep kaydet".
- Neden etiketleri mevcut eşlemeden (`features/absence/messages.ts`); yeni enum değeri YOK.

## Paketler (dosyalar çakışmaz; yollar depo köküne göre)

### P1 — Veritabanı + pgTAP + belge · efor `high` · veritabanı komutlarının TEK sahibi

**Dosyalar (tam liste):**
- Yeni: `supabase/migrations/20261118110000_y4_mazeret_kvkk_kayit.sql`
- Değişir: `supabase/tests/database/35_absence_notices.sql`, `supabase/tests/database/73_g26_haklar.sql`,
  `supabase/tests/database/22_consents.sql`, `supabase/tests/database/71_g26_dortlu_bekci.sql`,
  `supabase/tests/database/95_g40_grant_paritesi.sql`, `teknik-mimari.md` (§13 ve §19 HARİÇ)

**İş:** arayüz bölümündeki üç değişiklik. `create_absence_notice` ve `set_consent` gövdeleri yerel KATALOGDAN alınır
(`create or replace`, ACL korunur, grant / revoke yazılmaz); katalog gövdesindeki `not in (select …)` yeni metinde
`not exists` olur. Başta geri alma yorumu. pgTAP kırmızı-önce: `35` — owner mazeret kaydı açar → durum `approved` +
her gün `excused` + `present` gün değişmez; admin açar; öğretmen ve muhasebe `yetkisiz`; başka okulun çocuğu `yetkisiz`;
sınıfsız çocuk `sube_atanmadi` ve satır kalmaz; yönetici belge yolu verirse `gecersiz_girdi`; veli yolu aynen (mevcut
iddialar yeşil kalır). `73` — `record_kvkk_request`: owner kaydeder (`bekliyor`, audit `kayit = yonetici`); admin
kaydeder; öğretmen `yetkisiz`; başka okulun velisi `bulunamadi`; veliye bağlı olmayan çocuk `gecersiz_girdi`; yinelenen
`zaten_var`; `anon` çalıştıramaz. `22` ve `71` — kanal iddiaları `paper`a gerekçeli çevrilir ("Y4-3 F3"). `95` — yeni
işlev listeye. `teknik-mimari.md` ilgili RPC ve ekran satırları.

**Kabul ölçütü:**
- `npx -y supabase@2.122.0 db reset` hatasız; `npx -y supabase@2.122.0 test db` → `Files=119`, `Result: PASS`
  (rapor `Tests=` sayısını ve değişen dosyaların eski → yeni `plan()` değerini yazar).
- `docker exec supabase_db_anaokulu psql -U postgres -d postgres -At -c "select (select count(*) from pg_proc p where p.pronamespace='public'::regnamespace and p.prokind='f'), has_function_privilege('anon','public.record_kvkk_request(uuid,uuid,uuid,text,text,text)','execute'), has_function_privilege('authenticated','public.record_kvkk_request(uuid,uuid,uuid,text,text,text)','execute'), pg_get_functiondef('public.create_absence_notice(uuid,uuid,date,date,text,text,text)'::regprocedure) ~* 'not in \(select', pg_get_functiondef('public.set_consent(uuid,text,uuid,text,boolean)'::regprocedure) ~ '''panel'''"` → `217|f|t|f|f`.
- `create_absence_notice` ve `set_consent` `proacl` değerleri koşu öncesiyle birebir (önce ölç).
- `cd apps/web && npx vitest run tests/migration-not-in-guard.test.ts tests/satir-atif-bekcisi.test.ts` → 0 fail.
- `node .claude/araclar/tablo-tara.js teknik-mimari.md` çıkış 0.

### P2 — Mazeret Kayıtları ekranı · efor `medium` · `frontend-design` devrede

**Dosyalar (tam liste, `apps/web/` altında):**
- Yeni: `src/routes/attendance/excuses.tsx`, `src/features/absence/components/mazeret-kaydi-dialog.tsx`,
  `src/features/absence/disa-aktarim.ts`, `tests/routes/attendance-excuses.test.tsx`, `e2e/mazeret-kaydi.spec.ts`
- Değişir: `src/features/absence/api.ts`, `src/features/absence/messages.ts`, `src/routes/router.tsx`,
  `src/components/layout/sekme-katalogu.ts`, `src/components/layout/messages.ts` (yalnız sekme etiketi),
  `scripts/ui-tarama.mjs` (yalnız yönetici rota listesi), `tests/features/absence-api.test.ts`,
  `tests/components/sekme-katalogu.test.ts`, `tests/nav-items-ozet.test.ts`, `tests/appshell-lazy-guard.test.ts`
- Lider ölçümü — sekme kataloğunu içe aktaran öbür testler: `tests/routes/attendance-alerts.test.tsx`,
  `tests/routes/ozet-ogretmen.test.tsx`, `tests/routes/ozet-veli.test.tsx`, `tests/features/yardim-icerik.test.ts`.
  Bunlardan biri yeni sekmeyle kırılırsa YALNIZ sayım / liste iddiası için dokunulabilir (raporda adıyla); başka bir
  test dosyası gerekiyorsa DUR ve sor.

**İş:** `/attendance/excuses` sayfası (F2): liste (tarih aralığı, çocuk, neden [etiket], açıklama kısaltması, durum
rozeti), arama + durum süzgeci, "Mazeret Kaydı Ekle" penceresi (çocuk, başlangıç ve bitiş günü [varsayılan bugün], neden,
açıklama), dışa aktarma tek menüden. `api.ts`e bütün durumları okuyan liste işlevi; kayıt mevcut `createAbsenceNotice` ile
(`documentPath` gönderilmez). Dört durum: yetkisiz (`org.admin` yok) / yükleniyor / boş (eylemli) / hata. Kayıttan sonra
liste ve yoklama sorguları tazelenir. e2e (yaz, 1. turda KOŞMA): yönetici girer ("Genel Durum" başlığını bekler) → Yoklama
› Mazeret Kayıtları → bugün için mazeret kaydı ekler → listede "Onaylandı" görür → Yoklama › Bugün'de çocuk "İzinli"
görünür; öğretmen `/attendance/excuses`te yetkisiz ekranını görür.

**Kabul ölçütü (1. tur):**
- `cd apps/web && npx tsc --noEmit` → 0 hata.
- `npx vitest run tests/routes/attendance-excuses.test.tsx tests/features/absence-api.test.ts tests/components/sekme-katalogu.test.ts tests/nav-items-ozet.test.ts tests/appshell-lazy-guard.test.ts tests/routes/attendance-alerts.test.tsx tests/routes/attendance-mazeret.test.tsx tests/routes/attendance-index.test.tsx tests/design-guard.test.ts tests/h1-parite-guard.test.ts` → 0 fail. Yeni testler: dört durum · kaydet `create_absence_notice`'i `p_document_path` olmadan
  çağırır · `sube_atanmadi` kartın metniyle gösterilir · durum süzgeci.
- `npx eslint src/routes/attendance src/features/absence src/components/layout/sekme-katalogu.ts e2e/mazeret-kaydi.spec.ts` → 0 hata.

**Kabul ölçütü (2. tur — lider "koş" deyince):** `npx playwright test --config=e2e/playwright.config.ts mazeret-kaydi saglik-kayit` → 0 failed.

### P3 — KVKK & Onaylar: rıza formu + talep kaydı + yardım · efor `medium` · `frontend-design` devrede

**Dosyalar (tam liste, `apps/web/` altında):**
- Yeni: `src/features/privacy/components/riza-formu-modal.tsx`, `src/features/privacy/components/kvkk-talep-kaydi-dialog.tsx`,
  `tests/features/privacy/riza-formu-modal.test.tsx`, `tests/features/privacy/kvkk-talep-kaydi-dialog.test.tsx`,
  `e2e/kvkk-kayit.spec.ts`
- Değişir: `src/routes/settings/kayit/kvkk.tsx`, `src/features/privacy/api.ts`, `src/features/privacy/messages.ts`,
  `src/features/help/icerik/konular-yonetici.ts`, `tests/routes/settings-privacy.test.tsx`,
  `tests/routes/settings-kvkk-kart.test.tsx`, `tests/features/privacy-api.test.ts`, `tests/print-alanlari.test.tsx`
  (yalnız yeni yazdırma alanı bu bekçiye kayıt gerektiriyorsa), `tests/features/yardim-icerik.test.ts` (yalnız sayım
  iddiası bozulursa)

**İş:** F4 — `RizaFormuModal` (A4, mevcut `form-sayfasi.tsx` / `kayit-formu-modal.tsx` yazdırma kalıbı; yazdırma alanı
yalnız "Yazdır"a basılınca çıktıya girer). F5 — rıza satırında Evraklar bağlantısı. F6 — `KvkkTalepKaydiDialog` +
`recordKvkkRequest` (`record_kvkk_request`); veli listesi mevcut okuma işlevlerinden İÇE AKTARILIR (başka özellik
dosyası değiştirilmez). Hata eşlemesi: `zaten_var` → "Bu veli için aynı türde bekleyen bir talep zaten var." Yardım:
`konular-yonetici.ts`e iki kısa konu — "Mazeret kaydı ekleme" (ekran: Yoklama; adımlar kartın arayüz bölümündeki adlarla:
Yoklama › Mazeret Kayıtları › "Mazeret Kaydı Ekle") ve "Rıza formu ve KVKK talebi kaydı" (ekran: KVKK ayar sayfası);
konuların `ekran.yol` değeri bekçinin geçerli saydığı bir yol olmalı. e2e (yaz, 1. turda KOŞMA): yönetici KVKK sayfasında
çocuk seçer → "Rıza formu yazdır" penceresi açılır ve okul / çocuk adı görünür → rıza verir → Rıza tarihçesinde kanal
"Kağıt" → "Talep kaydet" ile düzeltme talebi kaydeder → listede "Bekliyor" → "İşle" ile sonuçlandırır.

**Kabul ölçütü (1. tur):**
- `cd apps/web && npx tsc --noEmit` → 0 hata.
- `npx vitest run tests/features/privacy tests/features/privacy-api.test.ts tests/routes/settings-privacy.test.tsx tests/routes/settings-kvkk-kart.test.tsx tests/print-alanlari.test.tsx tests/features/yardim-icerik.test.ts tests/design-guard.test.ts` → 0 fail. Yeni testler: hukuki metin yokken
  "Rıza formu yazdır" kapalı + neden · form okul adı, çocuk adı, rıza türü ve metni içerir · "Talep kaydet"
  `record_kvkk_request`'i doğru anahtarlarla çağırır · çocuk listesi seçilen velinin çocuklarıyla sınırlı · `zaten_var` metni.
- `npx eslint src/routes/settings/kayit/kvkk.tsx src/features/privacy src/features/help e2e/kvkk-kayit.spec.ts` → 0 hata.

**Kabul ölçütü (2. tur — lider "koş" deyince, P2'den sonra):** `npx playwright test --config=e2e/playwright.config.ts kvkk-kayit` → 0 failed.

> **Dosya listesi genişlemesi (2026-11-18, kullanıcı onayı "İkisine de evet") — lider kusuru:** sekme kataloğunu İÇE
> AKTARAN testler ölçülmüştü, sekmeleri EKRANDA sayan `apps/web/tests/routes/attendance-index.test.tsx` kaçtı (kabul
> komutunda adı vardı, P2 listesinde yoktu). P2 listesine eklendi: yalnız sekme listesi iddiası (3 → 4 sekme).
> Aynı onayla kalıcı kural geldi (CLAUDE.md "Çalışma düzeni" madde 2): kabul komutunda adı geçen test dosyasında
> yalnız sayım / liste güncellemesi artık yeniden onay istemez.

## Her işçi için ortak kurallar (brief'e birebir girer)

- "Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın." Yalnız kendi paketinin dosyalarına dokun;
  başka dosya gerekiyorsa ya da kart belirsizse DUR ve lidere sor.
- Depo dosyaları yalnız Edit aracıyla (önce Read); yeni dosya Write ile. Silme YOK.
- Commit, dal, push, `npm install`, `npm run build`, e2e YOK (2. tur hariç). Veritabanı komutları yalnız P1.
  `tsc --noEmit` başka paketin yarım işinden hata verirse o dosyaya dokunma, raporla.
- Arayüz metni i18n anahtarıyla; veritabanı değeri etiket eşlemesiyle; tasarım token'ları; ham `<button>` / `<input>` yok;
  `dark:` yok; yoruma ve test başlığına satır numarası yazılmaz; istenmemiş özellik / soyutlama / komşu kod
  "iyileştirmesi" yok. Brief ile bu kartın "Lider kararları" çelişirse KART geçerlidir — çelişkiyi lidere bildir.
- Rapor: değişen dosyaların tam listesi + her kabul ölçütü için komut ve çıktı özeti + "Kapsam dışı bulgular".

## Lider kabulü (işçi raporuna dayanılmaz)

- [x] `git status --short` ↔ üç paket listesi (fazla / eksik dosya 0)
- [x] `tsc --noEmit` · tam `npx vitest run` · `npm run lint` · `npm run build` + `check:bundle` + `check:headers`
- [x] `db reset` + `test db` (119 dosya, PASS) · katalog: işlev 217; üç işlevin gövde farkı yalnız kartın tarif ettiği bloklar
- [x] 2. tur: P2 sonra P3 e2e yeşil; lider ayrıca `mazeret-kaydi` + `kvkk-kayit` + `saglik-kayit` + `temel-akis` + `operasyon`
- [x] Görsel tur (açık + koyu): Mazeret Kayıtları dolu / boş + ekleme penceresi; rıza formu önizlemesi (A4); talep kaydı
      penceresi; Rıza tarihçesinde "Kağıt"
- [x] `ui:tara` yönetici (375 / 1280) yeni rota dahil temiz · CLAUDE.md migration damgası `20261118110000` (lider) ·
      aşama planı Y4-3 satırında F7 düzeltmesi (lider)

> **Koşu kaydı Y4-3 (2026-11-18) — üç paket; geri gönderim 1 (P3: e2e içe aktarma bekçisi), liste genişlemesi 1 (kullanıcı
> onaylı), devir 0; commit onayı bekliyor.**
> **Kapsam:** 24 değişen + 12 yeni yol = üç paket listesi + onaylı genişleme (+ lider: CLAUDE.md, aşama planı, bu kart);
> fazla / eksik 0.
> **Lider ölçümleri (işçi raporuna dayanılmadı):** `tsc --noEmit` 0 hata · tam vitest 424 dosya / 7 991 test (taban 421 / 7 959)
> · `npm run lint` temiz · build + `check:bundle` 254,82 KB (bütçe 296) + `check:headers` · `db reset` + `test db` 119 dosya /
> 5 536 iddia PASS (taban 5 513; `35` plan 49 → 61, `73` plan 119 → 130) · katalog sorgusu `217|f|t|f|f` (işlev 217, yeni işlev
> `anon`a kapalı, `not in (select` ve `'panel'` yok) · e2e (lider, yeniden build + `db reset` sonrası) `mazeret-kaydi` +
> `kvkk-kayit` + `saglik-kayit` + `temel-akis` + `operasyon` 6 / 6 · `ui:tara` yönetici × 375 / 1280, 59 rota: yatay taşma 0,
> h1≠1 0, kırpılan eylem 0, başlık atlaması 4 (eski, Y9 kalemleri; iki yeni / değişen ekran temiz).
> **İkinci tur (e2e, yazan işçi koştu):** P2 `mazeret-kaydi` + `saglik-kayit` 3 / 3 — ilk koşu kırmızıydı, yalnız kendi spec'inde
> bir locator düzeltmesi (menü bağlantısının adı sayaçla "Yoklama 1"); P3 `kvkk-kayit` 1 / 1 — ilk koşu kırmızıydı, yalnız
> kendi spec'inde "Kapat" düğmesi iki öğeye eşleşiyordu. İkisinde de ürün kodu değişmedi.
> **Görsel tur (geçici betik, iki tema, konsol hatası 0):** Mazeret Kayıtları (H1 "Yoklama", 4. sekme etkin, üç durum rozeti,
> dışa aktar + "Mazeret Kaydı Ekle"); ekleme penceresi (çocuk arama, iki tarih, dört neden, açıklama); KVKK sayfasında üç
> rıza türünde "Rıza formu yazdır" açık + Evraklar bağlantısı doğru çocuğa gidiyor; rıza formu önizlemesi (okul adı, tür,
> çocuk adı, hukuki metin); "Talep kaydet" penceresi (veli arama, öğrenci, tür, konu, not). **Turun kapsamadığı:** rıza
> formunun kâğıt çıktısı (yazdırma penceresi) ve hukuki metni olmayan tür (tohumda üç türün de metni var) yalnız vitest'te;
> Rıza tarihçesinde "Kağıt" kanalı e2e `kvkk-kayit` adımıyla ölçüldü; `admin` hesabı tohumda yok.
> **Geri gönderim (P3, 1 kez):** `kvkk-kayit.spec.ts` `PRIVACY_METIN`i içe aktarıyordu; zincir `zod`a uzandığı için
> `e2e-import-zinciri-bekcisi` kırmızıydı → metinler kaynak yorumlu sabit dizeye çevrildi.
> **Kural ihlali (P2, kendisi bildirdi):** `tests/components/sekme-katalogu.test.ts` bir kez Edit yerine node betiğiyle
> düzenlendi; lider farkı okudu (yalnız sayım satırları), CR baytı önce / sonra 0. İşçiye tekrarlamaması söylendi.
> **Lider kusuru:** sekmeleri ekranda sayan `attendance-index.test.tsx` kart yazılırken ölçülmedi (genişleme notu).
> **Kapsam dışı bulgular (düzeltilmedi):** (1) Mazeret Kayıtları ekranının açıklaması "Velilerin bildirdiği devamsızlık
> mazeretleri…" diyor — veli portalı kalkınca metin yöneticinin kaydına göre yeniden yazılmalı (Y4-9); (2) "Bekleyen" mazeret
> satırında onay eylemi yok, onay yalnız Yoklama › Bugün'deki "Bekleyen Mazeretler" panelinde (veli portalıyla birlikte
> kalkacak); (3) `e2e-import-zinciri-bekcisi` yüzünden e2e spec'leri ekran metinlerini sabit dize olarak taşıyor —
> `features/*/messages.ts` dosyaları `zod`lu modülleri içe aktardığı sürece böyle (Y4-11 e2e altyapı toparlaması).
> **Dersler:** (1) bir sekme / menü öğesi ekleyen kartta kataloğu içe aktaran testler YETMEZ; o grubun kök ekranının testi de
> (sekme satırını ekranda sayan) listeye yazılır; (2) e2e spec'i yazan pakete brief'te `e2e-import-zinciri-bekcisi` kuralı
> açıkça yazılır (`../src/` değer içe aktarması `zod`a uzanamaz); (3) e2e'nin ilk koşuda kırmızı çıkması iki işçide de locator
> belirsizliğiydi — yazan işçinin koşması düzeltmeyi lider turuna taşımadan çözdü.

- [ ] 5 satırlık özet → kullanıcı onayı → tek commit:
      `feat(yerel): yönetici mazeret kaydı, rıza formu yazdırma ve KVKK talebi kaydı (Y4-3)`

## Sonraki kartlara devirler

- `set_own_consent`, `create_absence_notice` veli dalı, `create_kvkk_request`, `resolve_absence_notice` öğretmen daraltması,
  "Bekleyen Mazeretler" paneli ve zil `mazeret` satırı → Y4-9 / Y4-10 (veli portalıyla).
- "Mazeret Kaydı Ekle" hızlı eylemi → Y4-8.
