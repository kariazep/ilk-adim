# G23 · Günlük Eğitim Akışı Bülteni — Uygulama Planı

> Kaynak görev kartı: `docs/gorev-kartlari/G23-gunluk-bulten.md` (bu plan yalnız o karta ve
> aşağıdaki onaylı kararlara dayanır). Dal: `feat/g23-gunluk-bulten` (G22 üzerine,
> `feat/g22-vasi-veli`'den açıldı — G22 henüz merge edilmedi). Yürütme: Fable plan/onay ·
> Opus görev dağıtımı/inceleme · Sonnet kod (CLAUDE.md Orkestrasyon). Her faz kendi
> başına yeni bir oturumda yürütülebilecek şekilde yazıldı.
> Bu sürüm, Opus çürütme turunun (2026-08-14; 4 KRİTİK + 12 ÖNEMLİ + 9 KÜÇÜK bulgu)
> TAMAMINI işler.

## 0. Keşif özeti (Phase 0 — tamamlandı: 3 okuma ajanı + Opus çürütme turu)

Plandaki her desen mevcut koddan satır referansıyla alınmıştır; API/bileşen adı
uydurulmamıştır (Opus doğrulaması: uydurulmuş ad BULUNAMADI).

### Mevcut durumun kesin fotoğrafı

- **Sınıf üyelik tarihçesi YOK (dört bağımsız kanıt):** 52 tablo envanterinde
  üyelik-tarihçesi tablosu yok; `old.class_id/new.class_id` trigger araması 0 sonuç;
  `transfer_child` audit diff'i `class_id` taşımıyor (`20260812150000_g20_lokasyon_
  nakil.sql:124-128`) oysa 117-119'da `class_id = null` yapılıyor — nakilde eski sınıf
  İZSİZ kayboluyor; `children.enrollment_date` OKUL kaydı tarihidir, sınıf değişince
  dokunulmuyor (`20260727221226_domain_core.sql:52`). Tek tarih-damgalı sınıf kanıtı
  `attendance (class_id, date)` — delikli. Kartın "çocuğun o sınıfa kayıtlı olduğu
  tarih aralığı" şartı bugünkü şemayla RLS'te ifade EDİLEMEZ → onaylı karar 1
  `class_memberships` tablosunu kurar.
- **`children.class_id` yazan yol 3 DEĞİL, EN AZ 5 (Opus K1):**
  (1) `upsert_child_with_guardians` — en son tanım `20260814130000_g22_vasi_rpc.sql`
  (INSERT `:594`, UPDATE `:297-298`); (2) `enroll_application` — en son tanım AYNI
  dosyada `:458`, `class_id`'yi doğrudan INSERT'te yazar `:594-598`; (3)
  `transfer_child` — tek tanım `20260812150000:56`, nakilde null'lar; (4)
  **`on_class_soft_delete()` trigger'ı** — `20260730100000_children.sql:11-20`, sınıf
  soft-delete olunca `update children set class_id = null` yapar ve canlı UI'dan
  tetiklenir (`features/classes/api.ts:223-230`); (5) **doğrudan PostgREST kapısı** —
  `children_update` policy'si owner/admin'e kolon kısıtı olmadan UPDATE verir
  (`20260812110000_g20_lokasyon_rls.sql:120-125`; bugün istemcide kullanılmıyor ama
  kapı açık). Ayrıca `soft_delete_child` (`20260812140000:1258-1284`) yalnız
  `deleted_at` yazar ve `current_guardian_child_ids()` `deleted_at` SÜZMEZ
  (`domain_core.sql:119-125`) → silinen çocuğun velisi sınıfın YENİ içeriğini görmeye
  devam ederdi. **Bu yüzden üyelik senkronu RPC listesiyle DEĞİL, `children` üzerinde
  TEK trigger'la kurulur (uygulama kararı m)** — beş yolu ve gelecekteki her yolu
  tek noktada kapatır.
- **Taslak→yayım emsali announcements DEĞİL `development_reports`:** announcements'ta
  taslak yolu UI'da hiç kullanılmıyor (`features/announcements/api.ts:67,109` — hep
  `published_at` yazar) ve `class_ids` hedeflemesi RLS'te ZORLANMIYOR
  (`20260727223254_operations.sql:166-167` "kaba filtre"). Doğru taban:
  `20260805200000_gelisim_sema.sql` — `status text check (draft|published)` +
  `published_at` ikilisi (:65-66), üç ayrı SELECT policy (staff/teacher/guardian;
  guardian yalnız published) (:87-106), `save_development_report` ÜÇ KAPI (:119-206),
  `publish_development_report` durum makinesi + FOR UPDATE + tek yönlü yayın (:215-266).
- **"Taslak veliye asla" kanonik kalıbı:** `daily_reports_select` veli dalı
  `published_at is not null`; G20 sonrası güncel hali `20260812110000_g20_lokasyon_
  rls.sql:419-430` — veli kilidiyle birlikte, G23 için birebir taban. pgTAP emsali
  `03_operations.sql:47,79`.
- **Foto rızası altyapısı TAM:** `consents` tablosu `consent_type='photo'`,
  `subject_type='child'`, tek-açık-satır partial unique (`20260804110000_consents.sql:
  47-68`). `children.photo_consent` hızlı-erişim KOPYASIDIR, doğruluk kaynağı
  `consents`'tir (`teknik-mimari.md:1247-1251`). Tek EF rıza kapısı emsali
  `manage-media/index.ts:262-301` — TEK çocuğa bakar; roster-geneli kontrol yazılacak.
  KRİTİK: `consents` SELECT RLS'i owner/admin-only (`consents.sql:78-82`) → öğretmen
  rıza durumunu istemci JWT'siyle GÖREMEZ; kontrol EF'te service_role ile
  (`manage-media:259-261`) + dar DEFINER RPC ile yapılır. **DİKKAT (Opus Ö11):**
  `manage-media` sınıf-geneli medyada rıza değil BEYAN arar (`index.ts:271-273`) —
  G23 bülten fotoğrafı roster-geneli GERÇEK rıza ister; iki modül arasındaki eşik
  farkı BİLİNÇLİDİR (§6'da kayıtlı; manage-media bu kartta DEĞİŞMEZ).
- **`children.status` değerleri:** `active|on_leave|graduated|left`
  (`domain_core.sql:53`; CHECK `20260803100000_saglamlastirma.sql:43-47`; TS aynası
  `packages/shared/src/children.ts:11`). Rıza kapısının "aktif küme"si fail-closed
  seçilir: `status in ('active','on_leave') and deleted_at is null` (sağlık roster'ı
  emsali `20260807160000_saglik_roster_rpc.sql:80`; `status='active'` sayaç emsali
  DAR kalır — rızasız `on_leave` çocuk kapıdan geçerdi).
- **Medya EF zinciri (klon tabanı):** `manage-media/index.ts` (598 satır) — HMAC
  upload_sig (:121-170; domain kalıbı :126-131), 4 aksiyon, kapı sırası
  rol→sınıf-sahipliği→abonelik→girdi→rıza (:315-341), kapı-TEKRARI doktrini
  (request-upload VE finalize; :15-25, :400-408), magic-byte
  (`_shared/magic-bytes.ts:16-46`), atomik DB çifti yalnız service_role
  (`20260807140000_media_db_cifti.sql`). Yol-ayrıştırma disiplini için en yeni klon:
  `manage-guardian-documents/index.ts` (parsePath :186-198; hedef-satır-yoksa-nesneyi-
  sil :389-392; başlıkta "KLON SAPMALARI" listesi kalıbı :8-49).
- **İmzalı URL iki kalıp; G23 için EF-aracılı ŞART:** bülten görünürlüğü
  (taslak/yayım + üyelik aralığı) path önekiyle ifade edilemez (`20260805120000_
  medya_sema.sql:72-88` gerekçesi). `report-photos`'un veli-SELECT-dalı-yok hatası
  (`docs/audit/08-kvkk-envanteri.md:853` #13) tekrarlanmaz. **`sign-view`'da
  `download` seçeneği repoda HİÇ yok** — dört EF'in hiçbiri `{download}` geçirmiyor;
  veli indirmesi için bu EF'e eklenecek (repo'da ilk). Deno tarafı destekli (Opus
  teyidi: tüm EF'ler `npm:@supabase/supabase-js@2`, istemci `^2.110.9` aynı major;
  istemci emsali `lottery/api.ts:554`).
- **Okundu takibi repoda İLK KEZ kurulacak:** tek emsal mesajlaşmanın thread-seviyesi
  işaretleri (`message_threads.teacher_last_read_at/parent_last_read_at`).
  **Okunmamış sayacı bir ANTİ-JOİN'dir ve PostgREST tek istekte yapamaz (Opus Ö5)** —
  tek emsal zaten RPC: `unread_summary` (`20260805061642_mesajlasma_rpc.sql:138-176`,
  DEFINER + çağıran-rol daraltmalı) → `bulletin_unread_summary` RPC'si kurulur.
- **Bildirim altyapısı YOK (teyitli):** push/e-posta yok (Resend ertelenmiş; `emails/`
  Supabase Auth şablonlarıdır). Mevcut araçlar: Realtime tek abonelik `messages`,
  30 sn `refetchInterval` poll-ağı (6 dosyada aynı gerekçe yorumu), sidebar rozeti
  60 sn poll — rozet haritası `sidebar.tsx:272-278` içindeki YEREL `rozetYollari`
  useMemo'sudur (modül sabiti DEĞİL — Opus k7); anahtar TAM `item.to` string'idir.
  Kart talimatı gereği: bildirim = rozet + poll (karar e) — kullanıcıya raporlandı.
- **Org-düzeyi ayar deposu YOK:** `organizations`'a bugüne dek hiç kolon eklenmedi
  (`docs/audit/07-sistem-ayarlari.md:119-120`); onaylı karar 2 modüle özel
  `bulletin_settings` tablosunu kurar. Ayarlar sekmesi ekleme **4 dokunuştur (Opus
  Ö3):** `settings-tabs.tsx:36-53` (izinle koşullu spread — anahtarlar:
  `member.invite`, `org.privacy`, `org.settings`, `locations.manage`,
  `org.subscription`; "ölü sekme kalmaz" sözleşmesi :19-22) + `ayar-dizini.ts`
  kayıtları + `routes/router.tsx` lazy rota + **`routes/settings/index.tsx`
  yönlendirme zinciri (:12-26 — SettingsTabs ile AYNI sıra senkronu dosyanın kendi
  yorumuyla ŞART)**. `<Switch>` bileşeni var ama ayarlar ekranlarında hiç
  kullanılmamış (ilk gerçek kullanım burada).
- **Öğretmen-sınıf ilişkisi:** `class_teachers` (unique(class_id, user_id); öğretmenin
  BİRDEN ÇOK sınıfı olabilir), `current_teacher_class_ids()`/`current_teacher_child_
  ids()` DEFINER yardımcıları (`domain_core.sql:109-118`) — org-agnostik → RPC'lerde
  AYRICA org-korelasyon guard'ı şart (`gelisim_sema.sql:163-175`). **Owner/admin
  `class_teachers`'ta DEĞİLDİR (Opus Ö1)** — onlar için "kendi sınıfları" kümesi boş
  döner; owner/admin sınıf listesi lokasyon-erişimli TÜM sınıflardır (Faz 6 kuralı).
- **`role_can` duruşu İSTİSNADIR (Opus K3):** üç tanımının hiçbirinde revoke yok,
  grant KASITLI `to authenticated, anon` (`20260811110000_g20_lokasyon_matris.sql:85`),
  `security definer` DEĞİL ve `set search_path` TAŞIMAZ (:46-50); ~44 policy doğrudan
  çağırır. Yeniden tanımda bu duruş BİREBİR korunur — ÜÇLÜ revoke kalıbı
  UYGULANMAZ, aksi halde policy değerlendirmesi `permission denied` ile çöker.
- **Seed sırası: migration'lar → SONRA seed (Opus K2):** `supabase/config.toml:66-71`;
  `seed.sql:61-64` üç çocuğu DOĞRUDAN INSERT'le yazar. Migration-içi backfill seed'i
  KAPSAYAMAZ — üyelik senkronu trigger'da olduğu için seed INSERT'leri üyelikleri
  otomatik üretir (karar m'nin yan kazanımı); prod'daki MEVCUT çocuklar migration
  backfill'iyle kapsanır.
- **Tarih üretimi TR-saat dilimi kalıbıyladır (Opus Ö6):** `current_date` UTC'dir,
  TR 00:00-03:00 penceresinde bir gün geride kalır — yazılı ders
  `20260807130000_mazeret_tz.sql:66-68`; yerleşik kalıp
  `(now() at time zone 'Europe/Istanbul')::date` (20 kullanım; `consents.sql:302`,
  `payments_overdue.sql:47` emsalleri). Bu plandaki TÜM tarih üretimleri bu kalıbı
  kullanır (üyelik kapat/aç, bülten günü varsayılanı, "Dünü kopyala").
- **`classes`/`children`'da `(organization_id, id)` UNIQUE YOK (Opus Ö9):** bileşik
  org-FK kurmadan önce eklenmelidir (G21 emsali `20260813150000_g21_sofor_staff_
  bilesik_fk.sql:13-16` — ön-uçuş assert'iyle; G22 emsali `20260814100000:122-147`).
- **Bundle dersi (Opus Ö4):** Sidebar lazy DEĞİLDİR; rozet sorgusu feature `api.ts`'
  inden beslenirse Rollup tüm api'yi giriş chunk'ına gömer — yazılı ders
  `sidebar.tsx:66-72`, çözüm yaprak modül (`features/messages/unread.ts` emsali).
  Bütçe serttir: `check-bundle-budget.mjs:36` = 260 KB gzip.
- **Enum kullanılmıyor:** repo genelinde `create type … as enum` 0 sonuç; kalıp
  `text + check`. Durum değerleri İngilizce `draft|published`, etiket label map'te.
- **jsonb yapılandırılmış içerik emsali:** `daily_reports.meals/toilet`
  (`operations.sql:36,39` — satır içi örnek-şekil yorumu; doğrulama RPC girdi kapısı +
  `packages/shared` zod'da). Fail-closed jsonb okuma: `20260806180000_gider_sema.sql:
  60-113`.
- **Damga/numara envanteri (git log --all, Opus teyitli):** tüm dallarda en büyük
  migration `20260814140000`, en büyük pgTAP `58`; `20260812180000` + pgTAP `53`
  yalnız `fix/g09-medya-anon@676052e`'de rezerve. **G23: migration `20260815100000`'
  den (+10000 adım), pgTAP `59`'dan.** teknik-mimari yeni bölüm **§7.2f** (7.2e =
  G22, `teknik-mimari.md:1352`). Mevcut pgTAP toplamı 58 dosya / 1992 assert
  (Opus sayımıyla teyitli — bu planın YAZILDIĞI andaki taban). **Faz 7 kapanış
  ölçümü (gerçek koşu): 61 dosya / 2280 assert — `docs/audit/23-gunluk-bulten.md`
  §4.1.**
- **MVP planında bülten YOK:** §14'teki "günlük rapor" `daily_reports`'tur (çocuk
  başına karne). G23 G-serisi Faz 4 kalemidir (`00-INDEX.md:67,80`).

### Kopyalanacak kalıplar (bağlayıcı emsal listesi)

| Konu | Emsal |
|---|---|
| Migration başlık + GERİ ALMA (yeni tablo) | `20260813100000_g21_sofor_sema.sql:1-30` |
| Migration başlık + GERİ ALMA (kolon/ALTER) | `20260814100000_g22_vasi_sema.sql:1-35` |
| Katman A tablo iskeleti (org İLK kolon, bileşik lokasyon FK, indeksler) | `20260813100000_g21_sofor_sema.sql:56-94` |
| `set_location_default` trigger bağlama (class_id dalı otomatik damgalar) | `20260813100000:106-113`; fonksiyon dalı `20260812100000_g20_lokasyon_kolonlar.sql:118-121` |
| `(org,id)` unique ön-koşul + bileşik FK + ön-uçuş assert'i | `20260813150000_g21_sofor_staff_bilesik_fk.sql:13-77`; `20260814100000_g22_vasi_sema.sql:122-147` |
| 3 dallı SELECT RLS (staff/teacher/guardian; guardian yalnız published) — ANA taban | `20260805200000_gelisim_sema.sql:87-106` |
| Veli kilidi — cerrahi lokasyon koşulu + taslak-veliye-asla birlikte | `20260812110000_g20_lokasyon_rls.sql:419-430` |
| Sınıf-bazlı teacher dalı + lokasyon | `20260812110000_g20_lokasyon_rls.sql:280-286` |
| Kapsam-daraltan DEFINER set-döndüren/boolean yardımcı | `current_guardian_child_ids` — `domain_core.sql:119-125` |
| Dar tablo grant duruşu (revoke public+anon → `grant select` authenticated → `grant all` service_role) | `20260814100000_g22_vasi_sema.sql:114-119`; ders: service_role grant'tan muaf değil (`20260806100000_evrak_grant_duzeltme.sql:27`) |
| ÜÇ KAPI yazma RPC (tam) | `save_development_report` — `20260805200000_gelisim_sema.sql:119-206` |
| Yayımla RPC (durum makinesi + FOR UPDATE + tek yönlü + audit) | `publish_development_report` — `20260805200000_gelisim_sema.sql:215-266` |
| ÜÇ KAPI + jsonb payload + lokasyon kapısı + erken locationId | `save_driver` — `20260813120000_g21_sofor_rpc.sql:163-446` (grant 561-580) |
| RPC grant kilidi (G09 dersi — public+anon+authenticated ÜÇLÜ revoke) | `20260814140000_g22_contact_silme_korumasi.sql:110-117` |
| Okunmamış sayacı RPC'si (anti-join; çağıran-rol daraltmalı) | `unread_summary` — `20260805061642_mesajlasma_rpc.sql:138-176` |
| Trigger fonksiyonu güvenlik duruşu | `protect_last_active_location` — `20260812160000_g20_son_aktif_kampus.sql:19-30` |
| Kapat+ekle atama tarihçesi deseni | `driver_route_assignments` — `20260813100000_g21_sofor_sema.sql:122-146` |
| Partial unique "tek açık X" | `20260813100000:141-142` |
| TR-günü üretimi | `(now() at time zone 'Europe/Istanbul')::date` — `20260807130000_mazeret_tz.sql:66-68` + `consents.sql:302` |
| jsonb yapılandırılmış içerik kolonu + örnek-şekil yorumu | `20260727223254_operations.sql:36,39` |
| jsonb fail-closed girdi okuma (anahtar-yok ≠ null) | `20260806180000_gider_sema.sql:60-113` |
| Özel bucket + imzalı URL + storage-policy'siz duruş + `on conflict do nothing` | `20260805120000_medya_sema.sql:72-98` |
| EF klonu (rıza kapılı, 4 aksiyon, HMAC, kapı-tekrarı) | `manage-media/index.ts` (kapılar :315-341, rıza :262-301, sign-view :462-497) |
| EF yol-ayrıştırma + hedef-satır-yoksa-sil + "KLON SAPMALARI" başlığı | `manage-guardian-documents/index.ts:8-49,186-198,389-392` |
| Atomik finalize/delete DB çifti (yalnız service_role) | `20260807140000_media_db_cifti.sql:51-128` |
| İstemci 3-adım yükleme | `features/media/api.ts:213-263` |
| Liste+imza birleşim hook'u | `useMedyaListesi` — `features/media/api.ts:142-177` |
| İndirme (signed URL + download adı + window.open) | `lottery/api.ts:546-558` + `routes/lottery/results.tsx:168-183` |
| Foto yükleme kartı (dosya+hedef+guard) | `medya-yukleme-karti.tsx:54-242` |
| Veli foto grid + lightbox | `galeri-karti.tsx:75-241` |
| FileTrigger + seçim anında tip/boyut ön-kontrolü | `file-trigger.tsx:17-44`; `vasi-belge-widget.tsx:77-92` |
| `?sekme=` URL senkronu | `routes/portal/teacher.tsx:82-94` |
| Veli tarih-seçicili kart | `karne-karti.tsx` + `parent-portal/api.ts:37-38` |
| Veli kartı 4 durum + liste | `duyurular-karti.tsx:16-49` |
| Çocuk seçici + context | `cocuk-secici.tsx:10-44` + `selected-child-context.tsx` |
| Sidebar rozeti (yaprak modülden beslenen) | `sidebar.tsx:56-72,265-278` + `features/messages/unread.ts` + `sidebar-badge.tsx` |
| Ayarlar sekmesi 4 dokunuş | `settings-tabs.tsx:36-53` + `ayar-dizini.ts:131-147` + `router.tsx:306` + `routes/settings/index.tsx:12-26` |
| Realtime + poll güvenlik ağı gerekçe yorumu | `use-messages-realtime.ts:34-79` + `routes/messages/index.tsx:59-67` |
| pgTAP iskeleti (iki-org fikstürü) | `57_vasi_veli.sql:1-70`; ACL testi `55_driver_rpc.sql` |
| messages + mapXError + label map (`satisfies Record<Status,string>`) | `contacts/messages.ts:107-125`; `absence/messages.ts:39` |
| Audit katalog disiplini + EF kör-nokta yorumu | `packages/shared/src/audit-actions.ts:1-16,200-218`; test `apps/web/tests/shared/audit-actions.test.ts:165-180` |
| Plan §0 biçimi | `docs/plans/22-vasi-veli.md:11-149` |

### Anti-pattern listesi (tüm fazlarda geçerli)

- **Veli RLS dallarına lokasyon koşulu ASLA konmaz** (VELİ KİLİDİ —
  `teknik-mimari.md:320-326`; `20260812110000:12-16` uyarısı).
- **Taslak bülten veliye ASLA görünmez** — guardian dalı `status='published'` şartı
  taşır; pgTAP negatif testi olmadan faz bitmiş sayılmaz (kart kabul kriteri).
- **pgTAP üyelik testlerinde sahte-yeşil tuzağı (Opus K4):** 37 mevcut pgTAP dosyası
  çocukları DOĞRUDAN INSERT'le kurar; her NEGATİF üyelik-aralığı assert'inin AYNI
  dosyada eşleşen POZİTİF kontrolü (aynı veli + aralık İÇİ bülten GÖRÜNÜR) ve
  fikstür sonrası `class_memberships` satır-sayısı sigorta assert'i ZORUNLUDUR —
  aksi halde koşul yanlış yazılsa da test yeşil kalır.
- **Rıza kontrolü `consents` tablosundan okunur, `children.photo_consent`'ten DEĞİL**;
  durum hesabında `revoked_at` esastır. Aktif küme fail-closed:
  `status in ('active','on_leave') and deleted_at is null` (hem RPC hem EF'te AYNI).
- **Foto imzalı URL'leri EF-aracılıdır** — yeni bucket'a storage.objects istemci
  policy'si YAZILMAZ; herkese açık bucket YASAK (kart YAPMA).
- **Rıza kapısı request-upload VE finalize'da TEKRARLANIR** (`manage-media:15-25`).
- **Paylaşım butonu/`navigator.share` KONMAZ** (kart YAPMA); yalnız indirme.
- **Yeniden tanımlanan her RPC'nin gövdesi EN SON tanımdan kopyalanır:**
  `transfer_child` = `20260812150000:56`. (`upsert_child_with_guardians` ve
  `enroll_application` bu planda YENİDEN TANIMLANMAZ — üyelik senkronu trigger'da.)
- Her yeni fonksiyonda `revoke execute … from public; … from anon; … from
  authenticated;` ÜÇLÜsü + dar grant (G09). `create or replace` imza değiştirmez —
  imza değişiyorsa önce `drop function`. **İKİ İSTİSNA:** (1) trigger fonksiyonları
  (`20260814120000:47-52`); (2) **`role_can`** — saf SQL matris fonksiyonu; revoke
  YAZILMAZ, DEFINER/`set search_path` EKLENMEZ, grant satırı mevcut tanımların
  birebir aynısıdır (`to authenticated, anon` — Opus K3).
- Yeni tablolarda INSERT/UPDATE/DELETE policy'si YAZILMAZ (tek yazma yolu DEFINER
  RPC + service_role EF); tablo grant'ı: `revoke all … from public, anon;` +
  `grant select … to authenticated;` + `grant all … to service_role;` — RLS
  alt-sorguları çağıranın TABLO yetkisine tabidir, `grant select` atlanırsa policy
  `permission denied` ile çöker (Opus k3).
- Postgres enum AÇILMAZ — `text + check`; ekran etiketi label map'te `satisfies
  Record<…, string>` ile (Record<string,string> tuzağı — `official-letter` dersi).
- jsonb içerik doğrulaması DB CHECK'e değil RPC girdi kapısına + `packages/shared`
  zod'una; jsonb okuma fail-closed (anahtar-yok ≠ null).
- Audit diff'ine bülten içeriği/çocuk adı/foto yolu GİRMEZ; yalnız id'ler. Yeni
  anahtarlar ÖNCE `packages/shared/src/audit-actions.ts`'e (katalog-önce); EF'ten
  yazılanlara kör-nokta yorumu.
- **Tarih üretiminde `current_date`/`now()::date` YASAK** — her yerde
  `(now() at time zone 'Europe/Istanbul')::date` (Opus Ö6; `mazeret_tz.sql:66-68`
  yazılı dersi). İstemcide `new Date(iso)` yerine mevcut ISO/date köprüleri.
- **Veli bülten sorguları `VeliCocuk.classId` ile SÜZÜLMEZ (Opus Ö8)** — classId
  günceldir, nakil sonrası geçmiş bültenleri ekrandan kaybettirir; görünürlük
  TAMAMEN RLS'e bırakılır (kartın "geçmişe dönük okuma" şartı).
- **Sidebar rozeti yaprak modülden beslenir (Opus Ö4):** rozet sorgusu + query key
  YALNIZ `features/bulletins/unread.ts`'te; `api.ts`'ten import EDİLMEZ (bundle
  260 KB kapısı — `sidebar.tsx:66-72` yazılı dersi).
- Realtime publication'a `daily_bulletins` EKLENMEZ (karar e); bildirim altyapısı
  sıfırdan KURULMAZ (kart YAPMA).
- Bölümlü içerik yerine serbest metinle YETİNİLMEZ (kart YAPMA).
- Öğretmene başka sınıfın bülteni üzerinde hiçbir fiil verilmez — RLS'te
  `current_teacher_class_ids()` + RPC'de org-korelasyon ve sınıf-sahipliği guard'ı
  (yardımcılar org-agnostik olduğundan ikisi birden ŞART).
- `dark:` öneki, ham hex, `w-[NNNpx]`, ham `<button>/<input>`, JSX'e gömülü metin
  YASAK; tüm metinler `features/*/messages.ts`. Her ekranda 4 durum. Kategori/kimlik
  etiketi accent pill; "Güncellendi" nötr/info rozettir, danger değil.
- Migration damgaları `20260815*`; pgTAP 59'dan (53 rezerve). `attendance`/
  `daily_reports`/`media_items`/`announcements` şemaları DEĞİŞMEZ; `manage-media`
  EF'ine DOKUNULMAZ (beyan farkı §6'da).

## 1. Onaylanan ürün kararları (2026-08-14, kullanıcı)

1. **Sınıf üyelik tarihçesi kurulur:** yeni `class_memberships` tablosu. Kartın
   "çocuğun o sınıfa kayıtlı olduğu tarih aralığındaki bültenler" kuralı bu tabloyla
   RLS'te zorlanır; senkron `children` üzerinde tek trigger'la (karar m), mevcut
   çocuklar migration backfill'iyle. Yan kazanım: nakilde/sınıf silmede eski sınıfın
   izsiz kaybolması biter.
2. **Bölüm aç/kapa modüle özel tabloda:** `bulletin_settings` (okul başına tek satır,
   bölüm başına boolean). Genel `organization_settings` torbası AÇILMAZ;
   `organizations`'a kolon EKLENMEZ. Ayarlar ekranına "Günlük Akış" sekmesi eklenir.
3. **YENİ izin anahtarı `bulletin.write`:** owner/admin/teacher. `permissions.ts` +
   SQL aynası `role_can` birlikte güncellenir (elle-senkron ikili; `role_can` duruşu
   anti-pattern istisnasıyla korunur). `report.write` YENİDEN KULLANILMAZ.
4. **Portal içi yerleşim:** öğretmen portalına yeni `?sekme=gunluk-akis` sekmesi;
   veli portalına yeni "Günlük Akış" kartı + `VELI_OGELERI`'ne `#gunluk-akis` çıpası.
   Yeni tam-sayfa rota AÇILMAZ.

## 2. Uygulama kararları (plan düzeyi — gerekçeli)

a. **Durum değerleri İngilizce `draft|published`** (repo konvansiyonu; kart
   metnindeki `taslak|yayimlandi` EKRAN etiketidir, label map'ten gelir).
   `yayim_tarihi` = `published_at`; karttaki `teacher_id` = `created_by`.
b. **"Güncellendi" işareti türetilir:** `updated_at > published_at` → veli kartında
   nötr "Güncellendi" rozeti. İki tutarlılık kuralı (Opus Ö7): (1)
   `save_daily_bulletin` yayımlı satırda İÇERİK GERÇEKTEN DEĞİŞMİŞSE yazar
   (`is distinct from` karşılaştırması — no-op re-submit sahte rozet üretmez);
   (2) `finalize/delete_bulletin_photo_row` `daily_bulletins.updated_at`'i de
   günceller (foto eklemek de "güncellendi"dir). Yayım anında rozet çıkmaz
   (`updated_at = published_at`, aynı transaction — Opus teyitli).
c. **Okundu işareti otomatik:** veli detay görüntülemede `mark_bulletin_read`
   (idempotent `on conflict do nothing`); ayrı buton yok. Öğretmen sayacı
   `bulletin_reads` satır sayısı. Okundu kaydına audit YAZILMAZ (yüksek hacim,
   düşük risk; veri zaten tabloda).
d. **"Dünü kopyala" istemcidedir:** önceki bülteni çekip ön-doldurur; RPC'ye kopya
   aksiyonu eklenmez. "Dün" hesabı İstanbul-gününe göre.
e. **Bildirim = uygulama içi rozet + poll:** veli sidebar rozeti okunmamış-yayımlanmış
   sayısı — `bulletin_unread_summary` RPC'siyle (anti-join; Opus Ö5), 60 sn poll;
   veli kartı 30 sn `refetchInterval`. Realtime publication'a tablo eklenmez.
   Kart talimatı gereği kullanıcıya raporlandı: push/e-posta yok.
f. **Fotoğraf zinciri AYRIDIR:** `bulletin_photos` + yeni private `bulletin-photos`
   bucket + `manage-bulletin-photos` EF (manage-media klonu). Galeri (`media_items`)
   YENİDEN KULLANILMAZ — medya anında veli galerisine düşer, bülten fotoğrafı
   taslakken SIZDIRILAMAZ; yaşam döngüleri farklı.
g. **Rıza kapısı roster-genelidir ve fail-closed:** sınıfın
   `status in ('active','on_leave') and deleted_at is null` çocukları için açık
   `photo` rızası (`granted and revoked_at is null`) aranır; bir çocuk bile eksikse
   `riza_yok` + eksik id listesi. EF hem request-upload hem finalize'da uygular;
   UI yüklemeden önce `get_missing_photo_consents` ile uyarır + engeller.
   **Beyan (declaration) yolu bülten fotoğrafında YOKTUR** — manage-media'nın
   sınıf-geneli beyan eşiğinden BİLİNÇLİ sapma (kart: "rıza kontrolünü atlama");
   fark §6'da kayıtlı, manage-media değişmez.
h. **Backfill başlangıcı = `children.enrollment_date`:** yaklaşıklıktır ve
   zararsızdır — deploy anında hiç bülten yokken geçmişe dönük erişim tanımlamak
   yan etki üretmez. Migration yorumunda açıkça belirtilir.
i. **Silme yalnız taslakta:** `delete_bulletin` published satırı `gecersiz_durum`
   ile reddeder. Taslakta foto varsa `foto_var` reddi — fotolar önce EF'le silinir
   (yetim storage nesnesi kalmaz); `bulletin_child_notes`/`bulletin_reads` FK'leri
   bülten silinince cascade (Opus k8 netleştirmesi).
j. **Öğrenciye özel not AYRI tabloda (`bulletin_child_notes`):** jsonb'ye GÖMÜLMEZ —
   veli RLS'i satır-bazlı ayrım ister (bir veli başka çocuğun notunu göremez; G22
   `guardian_court_orders` dersiyle aynı ilke).
k. **`bulletin_settings` SELECT'i personel:** policy koşulu
   `role_can(current_role(organization_id), 'org.staff')` (owner/admin/teacher —
   `20260811110000:78`; Opus k6). Yazma yalnız owner/admin RPC'si. Veli ayara
   bakmaz — yayımlanmış içerikte ne varsa onu basar (bölüm sonradan kapatılsa da
   eski bülten bozulmaz).
l. **Bölüm kümesi (6):** `etkinlikler`, `beslenme` (kahvaltı/öğle/ikindi), `uyku`
   (uyudu|uyumadı + süre dk), `ruh_hali`, `yarin_notlari`, `fotograflar`.
   `fotograflar` kapalıysa foto UI'ı gizlenir (EF kapısı yine çalışır).
m. **Üyelik senkronu TEK NOKTADA — `children` trigger'ı (Opus K1):**
   `sync_class_membership_trg` AFTER INSERT OR UPDATE OF `class_id`, `deleted_at`
   ON children FOR EACH ROW; mantık: `deleted_at` dolduysa açık üyeliği kapat;
   `class_id` değiştiyse açık üyeliği kapat + yenisini aç (null'a geçişte yalnız
   kapat). Beş bilinen yol + gelecekteki her yol (PostgREST dahil) tek noktada
   kapsanır; `upsert_child_with_guardians`/`enroll_application` yeniden tanımlanmaz.
   Aynı-gün kapat+aç meşrudur (`ended_on >= started_on` check'i `=`'e izin verir).
   Trigger fonksiyonu `security definer set search_path = public`
   (`protect_last_active_location` emsali); grant bloğu yazılmaz.
n. **Guardian görünürlüğü DEFINER yardımcıyla tek katmana iner (Opus k4):**
   `guardian_sees_class_on(p_class_id uuid, p_on date) returns boolean` — çağıran
   velinin çocuklarından biri o tarihte o sınıfa üye mi. `daily_bulletins`,
   `bulletin_child_notes`, `bulletin_photos` guardian policy'leri bu yardımcıyı
   kullanır (üç katmanlı ham RLS alt-sorgu zinciri kurulmaz; G20 SubPlan dersi).
   Faz 2 doğrulamasına `explain (analyze)` adımı eklidir.
o. **FK silme davranışları bilinçli (Opus Ö12):** `daily_bulletins.class_id` ve
   `class_memberships.class_id` → **restrict** (yayımlanmış arşiv + tarihçe, sınıf
   hard-delete'ine DB katmanında direnir; istemci zaten soft delete kullanır);
   `class_memberships.child_id` → **cascade** (çocuk hard-delete'i = KVKK gerçek
   silme senaryosu — kişisel veri olan tarihçe de silinmeli); bülten alt tabloları
   (`notes`/`reads`/`photos`) → bülten'e cascade.

## 3. Hedef veri modeli (migration'lar `20260815100000`'den)

**`20260815100000_g23_sinif_uyelik.sql`** — `class_memberships` (Katman B — bağ
tablosu; `location_id` YOK) + senkron trigger + backfill:
```sql
create table class_memberships (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references children(id) on delete cascade,
  class_id uuid not null references classes(id) on delete restrict,
  started_on date not null,
  ended_on date,                       -- null = açık üyelik
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),   -- trigger bağlamında auth.uid(); servis yolunda null
  check (ended_on is null or ended_on >= started_on),
  constraint class_memberships_org_id_unique unique (organization_id, id)
);
create unique index class_memberships_tek_acik_idx
  on class_memberships (child_id) where ended_on is null;
create index on class_memberships (class_id, started_on);
create index on class_memberships (child_id);
revoke all on table class_memberships from public, anon;
grant select on table class_memberships to authenticated;
grant all on table class_memberships to service_role;
```
(`updated_at`/trigger yok; `created_at`+`created_by` VAR — `driver_route_assignments`
emsali, Opus k1.) RLS: `staff_select` (owner/admin, org), `teacher_select`
(`class_id in current_teacher_class_ids()`), `guardian_select`
(`child_id in current_guardian_child_ids()` — lokasyonsuz, veli kilidi). Yazma
policy'si yok. **Trigger:** `sync_class_membership_trg()` (karar m; tarihler
İstanbul-günü) + `create trigger … after insert or update of class_id, deleted_at
on children`. **Backfill:** `children.class_id is not null and deleted_at is null`
satırlarına `started_on = enrollment_date` ile açık üyelik + `raise notice` sayacı +
assert (karar h). Seed'e ek gerekmez — seed INSERT'leri trigger'ı tetikler (Opus K2
çözümü); yine de Faz 1 doğrulaması `supabase db reset` sonrası seed çocuklarının
üyelik satırlarını assert'ler. GERİ ALMA başlıkta (trigger → tablo sırasıyla).

**`20260815110000_g23_bilesik_fk_ve_nakil.sql`** — ön-koşullar + küçük dokunuş:
- `classes` ve `children`'a `(organization_id, id)` UNIQUE (ön-uçuş assert'li — G21
  emsali `20260813150000:13-77`); ardından `class_memberships` ve (sonraki
  migration'da) `daily_bulletins` bileşik org-FK'leri bu unique'lere bağlanır
  (Opus Ö9).
- `transfer_child` yeniden tanımı (taban `20260812150000:56` — EN SON gövde):
  TEK değişiklik audit diff'ine `class_id` alanının eklenmesi (izsiz-kayıp kapanır).
  Üyelik işini trigger yapar — gövdeye üyelik kodu EKLENMEZ.
pgTAP `59_class_memberships.sql`: iki-org izolasyon; tek-açık-üyelik unique ihlali;
trigger senaryoları (sınıf ata → aç, değiştir → kapat+aç, null'a çek → kapat,
soft-delete çocuk → kapat, `on_class_soft_delete` zinciri → kapat); backfill
assert'i; ACL (`has_function_privilege('anon',…)=false`); `09_children`'ın 42
assert'i (gerçek `plan()`, `supabase/tests/database/09_children.sql:3`) DEĞİŞMEDEN
yeşil (geri uyum kanıtı).

**`20260815120000_g23_bulten_sema.sql`** — beş tablo + bucket + yardımcı:
```sql
create table daily_bulletins (          -- Katman A
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null,
  class_id uuid not null references classes(id) on delete restrict,
  created_by uuid not null references auth.users(id),
  bulletin_date date not null,
  status text not null default 'draft' check (status in ('draft','published')),
  title text not null check (char_length(trim(title)) between 1 and 120),
  content jsonb not null default '{}',
  -- {"etkinlikler":"...","beslenme":{"kahvalti":"all|some|none","ogle":…,"ikindi":…},
  --  "uyku":{"uyudu":true,"sure_dakika":90},"ruh_hali":"...","yarin_notlari":"..."}
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_bulletins_org_id_unique unique (organization_id, id),
  constraint daily_bulletins_organization_id_location_id_fkey
    foreign key (organization_id, location_id) references locations (organization_id, id),
  constraint daily_bulletins_organization_id_class_id_fkey
    foreign key (organization_id, class_id) references classes (organization_id, id),
  unique (class_id, bulletin_date)      -- aynı sınıf+tarih tek bülten (DB'de; kart kriteri)
);
```
+ `set_updated_at` + `set_location_default` trigger'ları + `(organization_id,
location_id)` ve `(class_id, bulletin_date desc)` indeksleri. `deleted_at` yok —
`delete_bulletin` gerçek DELETE'tir; taslak silinip aynı gün yeniden oluşturulabilir
(unique serbest kalır — Opus teyitli).

**Yardımcı:** `guardian_sees_class_on(p_class_id uuid, p_on date) returns boolean`
(karar n) — DEFINER, `stable`, `set search_path = public`; grant yalnız
authenticated (RLS policy'leri çağırır).

RLS 3 dal: staff (owner/admin + lokasyon), teacher (kendi sınıfları + lokasyon),
guardian (**lokasyonsuz**; `status='published' and
guardian_sees_class_on(class_id, bulletin_date)`).

`bulletin_child_notes` (Katman B): org, id, `bulletin_id → daily_bulletins on delete
cascade` (+ bileşik org-FK), `child_id → children on delete cascade`, `note text
check (char_length(note) <= 500)`, `created_at timestamptz not null default now()`
(Task 2 incelemesi Important-1 hükmü: çocuk hakkında personel yazısı — KVKK
"ne zaman yazıldı" sorusu damgasız yanıtlanamaz), `unique (bulletin_id, child_id)`. RLS: staff;
teacher (bülten sınıfı kendi sınıflarında); guardian (`child_id in
current_guardian_child_ids()` VE bülteni published — exists). Karşıt-çocuk notu kapalı.

`bulletin_reads` (Katman B): org, id, `bulletin_id → daily_bulletins on delete
cascade` (+ bileşik org-FK), `guardian_user_id → auth.users`, `read_at timestamptz
not null default now()`, `unique (bulletin_id, guardian_user_id)`. RLS: staff;
teacher (kendi sınıfının bültenleri — sayaç); guardian yalnız kendi satırları
(`guardian_user_id = auth.uid()`).

`bulletin_settings`: `organization_id uuid primary key references organizations(id)
on delete cascade`, 6 boolean (`bolum_etkinlikler` … `bolum_fotograflar`) `not null
default true`, `updated_at` + trigger. RLS select:
`role_can(public.current_role(organization_id), 'org.staff')` (karar k); yazma RPC.

`bulletin_photos` (Katman B): org, id, `bulletin_id → daily_bulletins on delete
cascade` (+ bileşik org-FK), `storage_path text not null unique`, `uploaded_by`,
`created_at`. RLS: staff; teacher (kendi sınıfı); guardian (bülteni published +
`guardian_sees_class_on` — bülteni görme koşuluyla AYNI ifade). Bucket:
`insert into storage.buckets (id, name, public, file_size_limit)
values ('bulletin-photos','bulletin-photos', false, 10485760)
on conflict (id) do nothing;` — storage.objects'e HİÇBİR istemci policy'si
yazılmaz (medya emsali + gerekçe yorumu). Tüm tablolarda dar grant üçlüsü açıkça.

pgTAP `60_bulletins_sema.sql`: iki-org izolasyon; **taslak-veliye-asla**;
üyelik-aralığı NEGATİF + eşleşen POZİTİF kontroller + fikstür sigorta sayımı
(anti-pattern K4 kuralı; fikstür üyelikleri trigger'la doğar, tarih aralıkları
testte AÇIKÇA update'lenir); nakil senaryosu (üyelik kapandı → aralık-sonrası
bülten kapalı, aralık-içi eski bülten AÇIK); karşıt-çocuk notu kapalı;
`unique(class_id, bulletin_date)` ihlali; bucket `public=false` assert'i;
`explain (analyze)` çıktısı faz raporuna.

**`20260815130000_g23_bulten_rpc.sql`** — RPC katmanı (aksi belirtilmedikçe DEFINER
+ `set search_path = public` + ÜÇLÜ revoke + dar grant; kapı sırası — **DÜZELTME (Task 3
kontrolör hükmü):** aşağıdaki soyut sıra planın kendi numaralı notlarıyla ÇELİŞİYORDU;
gerçek emsal sırası `save_development_report` gövdesi (`20260805200000_gelisim_sema.sql:
136-175`) izlenerek düzeltildi — rol → abonelik → girdi → **org-korelasyon → rol-özel
daraltma (sınıf-sahipliği)** → lokasyon → **kilit (FOR UPDATE, yalnız güncelleme dalında)**
→ yazma → audit; bu bir plan-mandated tutarsızlığın düzeltilmesidir, uygulama DEĞİŞMEZ
(uygulama zaten bu sırayı izledi, ledger 2026-08-14 ruling'i):
- `role_can` yeniden tanımı: `bulletin.write` → `('owner','admin','teacher')`
  eklenir. Taban `20260811110000_g20_lokasyon_matris.sql` gövdesi; duruş İSTİSNA
  kuralıyla korunur (revoke yok, DEFINER yok, grant `to authenticated, anon`).
- `save_daily_bulletin(p jsonb)`: taslak oluştur/güncelle + yayımlı düzenleme.
  Girdi: id?, classId, bulletinDate, title, content, childNotes[{childId, note}].
  Rol kapısı `bulletin.write`; teacher ise sınıf-sahipliği; owner/admin ise
  lokasyon-erişim kapısı (`user_can_access_location` DEĞİL —
  `current_location_ids` üyeliği; sınıfın lokasyonu çağıranın erişiminde olmalı).
  `childNotes` çocukları o sınıfın AÇIK üyeleri olmalı (`gecersiz_girdi`);
  gönderilmeyen notlar silinir (tam-liste semantiği). Yayımlı satırda
  `is distinct from` karşılaştırması — değişmemişse `updated_at`'e dokunulmaz
  (karar b). 23505 (class+date) → `mukerrer_bulten`. Audit `bulletin.saved`
  (diff: bulletin_id, class_id, date, status — içerik YOK).
- `publish_bulletin(p_organization_id, p_id)`: `publish_development_report` birebir
  taban; draft değilse `gecersiz_durum`; `published_at = coalesce(published_at,
  now())`; audit `bulletin.published`.
- `delete_bulletin(p_organization_id, p_id)`: yalnız draft; `bulletin_photos`
  satırı varsa `foto_var` (fotolar önce EF'le silinir); notes/reads cascade.
  Audit `bulletin.deleted`.
- `mark_bulletin_read(p_organization_id, p_bulletin_id)`: rol kapısı parent;
  bülten published + `guardian_sees_class_on(class_id, bulletin_date)`;
  `insert … on conflict do nothing`; auditsiz (karar c).
- `bulletin_unread_summary(p_organization_id) returns integer` (Opus Ö5):
  `unread_summary` kalıbı (`20260805061642:138-176`) — çağıran parent için
  görünür-yayımlanmış bültenlerden `bulletin_reads` satırı olmayanların sayısı;
  personel rollere 0.
- `get_missing_photo_consents(p_organization_id, p_class_id) returns setof uuid`:
  DEFINER (consents owner/admin-RLS'ini bilinçli aşar — dar amaç); kapılar
  `bulletin.write` + teacher ise sınıf-sahipliği + lokasyon; aktif küme (karar g)
  içinden açık `photo` rızası olmayan çocuk id'leri.
- `save_bulletin_settings(p jsonb)`: owner/admin; tek satır upsert; audit
  `bulletin_settings.updated` (diff: değişen bayraklar).
- `finalize_bulletin_photo_row` / `delete_bulletin_photo_row`: media_db_cifti
  klonu; YALNIZ service_role; İKİSİ DE `daily_bulletins.updated_at = now()`
  günceller (karar b) ve audit yazar (`bulletin.photo_uploaded` /
  `bulletin.photo_deleted`).
pgTAP `61_bulletins_rpc.sql`: ÜÇ KAPI üçlüsü; yayım makinesi (ikinci publish
`gecersiz_durum`, `published_at` değişmez); mukerrer; teacher başka-sınıf reddi;
owner/admin farklı-lokasyon reddi; `mark_bulletin_read` idempotent + taslakta ret +
aralık-dışı ret; `bulletin_unread_summary` (yayım → sayaç artar, okundu → düşer,
personelde 0); consent-gaps (rızasız çocuk listelenir, rıza verilince düşer,
`on_leave` çocuk kümeye DAHİL, parent çağıramaz); foto RPC'lerinde updated_at
sıçraması; TÜM yeni fonksiyonlarda `has_function_privilege('anon',…)=false` +
finalize/delete çifti authenticated'a kapalı.

## 4. Fazlar

### Faz 1 — Sınıf üyelik tarihçesi (oturum 1)
Migration `20260815100000` + `20260815110000`, pgTAP `59`. Trigger + backfill +
bileşik-FK ön-koşulları + `transfer_child` audit dokunuşu. `supabase db reset` +
`supabase test db` GERÇEK koşu (Docker); seed çocuklarının üyelikleri trigger'la
doğduğu assert'lenir; `09_children` 42 assert DEĞİŞMEDEN yeşil.
Doğrulama: pgTAP 59 dosya / 2041 assert (`database/` 58 dosya/2010 — Faz 1
kapanışının GERÇEK ölçümü, `.superpowers/sdd/23-gunluk-bulten/task-1-report.md`
(yerel SDD defteri — repoya dahil değildir) §2) yeşil; build/lint.

### Faz 2 — Bülten şeması + bucket + RLS (oturum 1-2)
Migration `20260815120000`, pgTAP `60`. Beş tablo + bucket + `guardian_sees_class_on`
+ 3-dallı RLS'ler. Doğrulama: taslak-veliye-asla + üyelik-aralığı NEGATİF/POZİTİF
çiftleri + sigorta sayımı kanıtlı; iki-org izolasyon; `explain (analyze)` bülten
listesi veli sorgusunda satır-başına SubPlan patlaması yok; `supabase test db` yeşil.

### Faz 3 — RPC katmanı (oturum 2)
Migration `20260815130000`, pgTAP `61`. `bulletin.write` SQL tarafı dahil. Audit
anahtarları ÖNCE `packages/shared/src/audit-actions.ts`'e (katalog-önce):
`bulletin.saved`, `bulletin.published`, `bulletin.deleted`,
`bulletin.photo_uploaded`, `bulletin.photo_deleted`, `bulletin_settings.updated`
(EF kör-nokta yorumları dahil — foto anahtarlarını RPC yazdığından katalog testi
GÖRÜR; yine de yorum disiplini korunur).
Doğrulama: pgTAP tam paket + `apps/web/tests/shared/audit-actions.test.ts` yeşil.

### Faz 4 — EF `manage-bulletin-photos` (oturum 2-3)
`manage-media` klonu + `manage-guardian-documents` yol disiplini; başlıkta "KLON
SAPMALARI" listesi: (1) rıza kapısı roster-geneli (`assertClassRosterConsent` —
eksik id listesi payload'da; beyan yolu YOK — karar g), (2) `sign-view`'a opsiyonel
`download` parametresi (repo'da İLK — `createSignedUrl(path, 3600, {download})`),
(3) hedef bülten satırı yoksa request-upload erken ret + finalize'da nesne-sil,
(4) delete'te bülten durumu serbest ama teacher sınıf-sahipliği şart, (5) atomik
RPC çifti `updated_at` sıçratır. HMAC domain:
`manage-bulletin-photos:upload-sig:v1:`. Kapı-tekrarı: rıza request-upload VE
finalize'da. Aktif küme ifadesi RPC'dekiyle AYNI (karar g).
Doğrulama: manage-media ile satır-hizalı diff incelemesi (Opus); `61` ACL testleri.

### Faz 5 — Shared + istemci API + messages (oturum 3)
`packages/shared/src/bulletins.ts`: content zod şeması (bölümler opsiyonel; şekil
§3 yorumundaki gibi), settings şeması, status literalleri; `permissions.ts`'e
`bulletin.write` (SQL ile AYNI roller — elle-senkron notu). `features/bulletins/`:
`api.ts` (query key fabrikası; öğretmen liste/detay/kaydet/yayımla/sil; veli
liste/detay/okundu — **classId filtresi YOK, görünürlük RLS'te** (Opus Ö8); foto
3-adım yükleme + sign-view + download; consent-gaps; settings),
**`unread.ts` YAPRAK MODÜLÜ** (rozet sorgusu + query key YALNIZ burada — Opus Ö4),
`messages.ts` (tüm metinler + `mapBulletinError` — `mukerrer_bulten`, `riza_yok`
[eksik-çocuk sayılı uyarı], `foto_var`, `gecersiz_durum` …; durum/bölüm label
map'leri `satisfies` ile).
Doğrulama: vitest yeni api/messages testleri; tip kontrolü; **`npm run
check:bundle`** (260 KB kapısı — sidebar yaprak-modül kuralının kanıtı).

### Faz 6 — UI (oturum 3-4)
- **Öğretmen/yönetici** (`features/bulletins/components/` + teacher portal sekmesi):
  `?sekme=gunluk-akis`. Sınıf listesi: teacher → `current_teacher_class_ids`
  aynası (kendi sınıfları); **owner/admin → lokasyon-erişimli TÜM sınıflar (Opus
  Ö1)** — sekme `bulletin.write` iznine bakar, `gelisimYazabilir` tarzı
  teacher-only kapı KOPYALANMAZ. Tarih seçimi (İstanbul-günü varsayılan); bölümlü
  form (settings'e göre bölüm gizleme; RHF + zod); "Dünü kopyala" (istemci
  prefill); taslak kaydet / yayımla / taslak sil (ConfirmDialog); yayım sonrası
  düzenlemede "Güncellendi" bilgisi; okundu sayacı ("X/Y veli okudu" — Y = sınıfın
  açık üyelikli çocuklarının portal-hesaplı velileri); foto bölümü: consent-gaps
  uyarı bandı (eksik varsa FileTrigger disabled + danger uyarı — kart: uyar VE
  engelle), yükleme `medya-yukleme-karti` kalıbı, silme ConfirmDialog.
- **Veli** (parent portal kartı + çıpa): tarih-seçicili görünüm (KarneKarti kalıbı)
  + son bültenler listesi; classId İSTEMCİ FİLTRESİ YOK (Opus Ö8 — nakil sonrası
  geçmiş erişimi kartın şartı); seçili çocuk context'i yalnız BAŞLIK/bağlam için;
  detay görüntülemede `mark_bulletin_read`; "Güncellendi" rozeti; foto grid +
  lightbox (GaleriKarti) + indir butonu (EF download imzası — paylaşım butonu YOK);
  bölümler içerikte ne varsa onu basar.
- **Sidebar**: `OGRETMEN_KATEGORILER.iletisim`'e "Günlük Akış"
  (`/portal/teacher?sekme=gunluk-akis`); **yönetici ağacına da aynı öğe (izin:
  `bulletin.write`)** — Opus Ö1; `VELI_OGELERI`'ne `#gunluk-akis` çıpası; veli
  rozeti `sidebar.tsx` yerel `rozetYollari` haritasına TAM `item.to` anahtarıyla
  (`'/portal/parent#gunluk-akis'`) + `features/bulletins/unread.ts`'ten 60 sn poll.
- **Ayarlar**: "Günlük Akış" sekmesi — **4 dokunuş** (SettingsTabs [izin:
  **`org.settings`** — Opus Ö2; `bulletin.write` KULLANILMAZ, öğretmene ölü sekme
  çıkarır] + `ayar-dizini.ts` + router lazy + `routes/settings/index.tsx` zinciri
  AYNI SIRAYLA); 6 `<Switch>` + kaydet (`useBlocker` kirli-form kalıbı).
- 4 durum her yüzeyde; tüm metinler messages'ta.
Doğrulama: vitest bileşen/route testleri; design-guard; build + lint +
`check:bundle`.

### Faz 7 — Showcase + kapanış (oturum 4)
`/dev/showcase`'e bülten örnekleri (form + veli kartı + rozetler iki temada);
kapanış doğrulaması: tam pgTAP + vitest + build + lint + design-guard + bundle;
rapor `docs/audit/23-gunluk-bulten.md` (kapsam dışı bulgular + 🔒 kullanıcı
canlı-duman listesi: öğretmen taslak→yayım→veli görünümü, rıza engeli A/B
[rızasız çocukla dene], indirme [Chrome+Safari/Firefox], nakil senaryosu
[eski aralık görünür + yeni bülten kapalı], rozet, ayarlar bölüm kapatma);
`teknik-mimari.md`: **§7.2f** (beş tablo + class_memberships + trigger + Katman/RLS
duruşu + tuzaklar), §7.4 envanterine yeni RPC/EF satırları, §19'a onaylı kararlar.
Hafıza güncellemesi Fable'da.

## 5. Kabul kriterleri eşlemesi (kart → plan)

| Kart kriteri | Nerede sağlanır |
|---|---|
| Öğretmen taslak oluşturup yayımlayabiliyor | Faz 3 RPC + Faz 6 sekme |
| Veli yalnız kendi çocuğunun yayımlanmış bültenini görüyor | Faz 2 guardian RLS (`guardian_sees_class_on`) + pgTAP 60 |
| Taslak veliye hiçbir koşulda görünmüyor (test edildi) | pgTAP 60 negatif+pozitif çiftleri |
| Rızasız öğrenci varken foto yüklenemiyor | Faz 4 EF roster kapısı (çift nokta) + Faz 6 ön-uyarı + pgTAP 61 consent-gaps |
| Fotoğraflar özel bucket'ta, imzalı URL ile | Faz 2 bucket (public=false assert'li) + Faz 4 sign-view |
| Aynı sınıf+tarih tek bülten DB'de zorlanıyor | Faz 2 `unique (class_id, bulletin_date)` + pgTAP |
| Çok çocuklu veli çocuk seçebiliyor | Faz 6 mevcut `CocukSecici`/context |
| `npm run build` hatasız | Her fazın doğrulama adımı |

## 6. Kapsam dışı / açık maddeler

- Push/e-posta/SMS bildirimi (altyapı yok — kart talimatıyla uygulama içi rozetle
  yetinildi; kullanıcıya raporlandı). G24 devamsızlık uyarıları AYRI karttır.
- **`manage-media`'nın sınıf-geneli BEYAN yolu bu kartta DEĞİŞMEZ (Opus Ö11):**
  Galeri'ye beyanla, Bülten'e yalnız roster-rızasıyla foto girer — eşik farkı
  bilinçlidir; `docs/audit/23-*.md`'ye kapsam dışı bulgu olarak yazılır (Galeri
  eşiğinin yükseltilmesi ayrı üründür/karttır).
- `children_update` policy'sinin kolon-düzeyi kısıtsızlığı (PostgREST'ten class_id
  yazılabilmesi) bu kartta daraltılmaz — trigger senkronu sayesinde üyelik
  değişmezi artık her yoldan korunur; kısıt ihtiyacı rapora kapsam dışı not düşülür.
- `current_guardian_child_ids()`'in `deleted_at` süzmemesi GENEL davranıştır —
  bu kartta yalnız bülten görünürlüğü üyelik-kapatma üzerinden korunur; yardımcının
  kendisine dokunulmaz (etki alanı tüm veli yüzeyleri — ayrı denetim maddesi).
- `transfer_child` audit dokunuşu DIŞINDA nakil akışına dokunulmaz; nakil UI'ı
  değişmez.
- `media_items`/galeri, `daily_reports`/karne, announcements ekranları DEĞİŞMEZ.
- `attendance` şeması değişmez.
- `report-photos` veli-dalı eksiği (G08 #13) bu kartta düzeltilmez — rapora yazılır.
- Bülten arşivi dışa aktarma (PDF/Excel) bu kartta yok.
- `class_teachers` yazma yolunun RPC'ye taşınması bu kartın işi değil.
