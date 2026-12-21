# Y5 — Tek yönetici, veritabanı: aşama planı

> **Yürütme:** CLAUDE.md "Çalışma düzeni" (2026-11-17). Takım lideri (Fable 5.2) plan, kart ve denetimi yazar; kodu yalnız
> `start_session` ile açılan Opus 5.5 işçi oturumları yazar (koşu başına en fazla 4 çakışmayan paket). Agent aracı ve iş
> akışı kullanılmaz. Bu belge AŞAMA düzeyindedir: koşu listesi, sıra, kapsam, kabul kapıları, silme listesi ve karar
> noktaları. Her koşunun PAKET KARTI (dosya listesi + komut düzeyinde kabul ölçütü) o koşu başlarken yazılır,
> `docs/superpowers/plans/y5-kartlar/` altında kalıcı tutulur ve ayrıca onaya sunulur (K-Y4-4 emsali).
> **DURUM: ONAYLI 2026-12-06 — kullanıcı "Onaylıyorum": plan geneli + K-Y5-1 (a) serbest metin · K-Y5-2 (a) tek "Okul müdürü"
> alanı · K-Y5-3 (a) hesap adı gösterimleri kalkar · K-Y5-4 (a) kampüs sorumlusu ve personel ataması kalkar · K-Y5-5 (a) iki
> makbuz aynı alandan okur — hepsi önerilen seçenek; lider kararları K-Y5-6 … K-Y5-12 itirazsız geçti. Bu kararlar bağlayıcıdır.**
> **KAPANDI 2026-12-08 — on koşu (Y5-1 … Y5-7); kapanış kaydı "Koşular" bölümünün sonunda.**

**Goal:** Veritabanı tek yöneticinin veritabanına iner: veliye ve öğretmene özgü politikalar, yardımcı işlevler, davet
tablosu, kampüs–hesap eşlemesi ve MFA kalıntısı kalkar; işlev gövdelerindeki rol dalları sadeleşir; okulda tek `owner`
üyeliği kalır; arayüzdeki sayfa içi izin dalları silinir; "kim yaptı" gösterimleri tek hesaba göre düzeltilir.

**Architecture:** Y5 "Dalga B"dir (Y4 "Dalga A" ekranları indirdi). Sıra: **önce duman testi, sonra söküm.** İlk koşu
"yönetici her şeyi yapar / rol dışı üyelik hiçbir şey göremez" pgTAP dosyasını yazar; sonraki her söküm bu dosya yeşil
kalarak ilerler. Söküm dışarıdan içeriye gider: davet ve MFA kalıntısı → veli tarafı → öğretmen / muhasebe tarafı →
kampüs çözücüleri ve tek üyelik → arayüz izin katmanı → "hazırlayan" alanı → kapanış. Her tabloda `organization_id` +
RLS + okul izolasyonu pgTAP'i KORUNUR; `role_can` ve onu çağıran 106 politika / 116 işlev yerinde kalır (matris
`owner` / `admin` satırlarına iner). Rol CHECK kısıtı daraltılmaz.

**Tech Stack:** PostgreSQL 17 yerel yığın (`npx -y supabase@2.122.0`, pgTAP) · Deno 2.9.6 (`npx -y deno@2.9.6 check`) ·
React 19 + TypeScript + Tailwind v4 (vitest, Playwright) · `frontend-design` becerisi UI paketlerinde devrede.

**Spec:** `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` §7 (veri modeli), §10 (söküm ilkeleri), §14
Y5 satırı · yol haritası `docs/superpowers/plans/2026-11-11-yerel-windows-gecisi-ana-yol-haritasi.md` §2 Y5 + Y4 kapanış
notu ("Y5 planı girdileri") + §4 Y5 silme listesi · "hazırlayan" envanteri
`docs/superpowers/specs/2026-11-30-y4-hazirlayan-envanteri.md` · rol matrisi
`docs/superpowers/specs/2026-11-08-yerel-windows-arastirma/a-rol-islev-matrisi.md`.

## Global Constraints

- Söküm ilkeleri (tasarım §10): önce karşılığını kur, sonra sök; her koşu kendi commit'inde yeşil; söküm öncesi ve
  sonrası "çağıran son gövdeler" taraması kabul ölçütünde; `teknik-mimari.md` ilgili bölümü aynı koşuda.
- İşlev gövdeleri ve politika ifadeleri migration metninden DEĞİL koşu başındaki yerel katalogdan
  (`pg_get_functiondef`, `pg_policies`); `create or replace` sahiplik / ACL korur; yeni işlev G40 üçlü revoke yazar.
- Migration damgası dizindeki en büyükten (`20261129100000`) büyük; Y5 için `20261207100000`'den başlayan sıra; başta
  geri alma yorumu; `not in` alt sorgu yasak. CLAUDE.md damga satırını her migration koşusunun commit'inde lider günceller.
- CHECK / enum değerleri değişmez: `organization_members_role_check` beş rolle kalır; veritabanı değeri `owner`, etiket
  "Yönetici". `'owner'` ve `'admin'` sabitleri gövdelerde korunur.
- Sahte yeşile karşı (yol haritası Review Focus 5): her koşu kabulünde `insert into … organization_members` sayımı ve
  `plan()` farkı gerekçeli; silinen her negatif testin yerine duman dosyasında karşılığı gösterilir. **Yorum (K-Y5-14
  (a), Y5-4b kartı, onay 2026-12-07):** rol dışı kimlikle koşan olumsuz iddialarda karşılık iddia iddia değil,
  YAPISALDIR — duman dosyasının (r) bloğu rol kapısı taşımayan politika ve işlev listesini kilitler.
- Y5'te DOKUNULMAZ: giriş ekranı, `/kura/:kod` töreni, realtime, hazır şablon metinler (Y7) · "kilitli" durumunun
  ekranlara bağlanması (Y6) · hukuki metinler (Y10, K-YW-53) · tasarım token'ları.
- Web bağımlılıkları dondurulmuş (K-YW-12): yeni npm paketi YOK.
- Tasarım sistemi (teknik-mimari §9): `components/ui/`, i18n anahtarı, 3 durum, yoruma satır numarası yazılmaz (G107).
- İşçi kuralları CLAUDE.md "İşçi alt oturum" maddesidir; veritabanı (`db reset`, `test db`) ve e2e komutlarının koşu
  başına TEK sahibi olur (kartta adıyla); silinecek dosyalar kartta birebir listelenir (silme onayı = kart onayı).
- Lider kabulü her koşuda: `git diff --name-only` ↔ kart listesi, `tsc --noEmit`, tam vitest, `npm run lint`,
  `npm run build` + `check:bundle` + `check:headers`, `db reset` + `test db`, ilgili e2e (EF değişen koşuda edge runtime
  yeniden başlatılır), `ui:tara` (ekran değişen koşuda), koşu sonunda `graphify update .`.

## Ölçülen olgular (2026-12-06, HEAD `da844411`, yerel katalog)

| Olgu | Değer | Kanıt |
|---|---|---|
| Lider oturumu | model `claude-fable-5-2`, efor `high` | `get_session` |
| Tabanlar | vitest 400 / 7 374 · pgTAP 118 / 5 300 · e2e 31 spec 60 / 60 · public işlev 199 · tablo 74 · politika 141 (+ storage 13) · cron 6 · sunucu programı 16 | Y4 kapanış kaydı; işlev / tablo / politika / cron yeniden ölçüldü |
| Üyelikler (tohum) | 1 okul; `owner` 1, `teacher` 1, `parent` 1, `accounting` 1 (hepsi etkin); `auth.users` 4 | `organization_members` gruplaması |
| Adlı veli politikası | 17 (`…_guardian_select` 16 + `payment_receipts_parent_select`) | `pg_policies` ad taraması |
| Adlı öğretmen politikası | 15 (`…_teacher_select`) | aynı |
| Karma politika (yönetici dalı + veli / öğretmen dalı) | public 14: `announcements_select`, `attendance_insert` / `_select` / `_update`, `child_guardians_select`, `children_select`, `classes_select`, `daily_reports_insert` / `_select` / `_update`, `events_select`, `guardians_select`, `org_members_select`, `profiles_select` · storage 5: `child_photos_select`, `report_photos_select` / `_insert` / `_update` / `_delete` | ifade taraması |
| Yardımcıları anan politika | `current_guardian_child_ids` 21 · `current_teacher_child_ids` 17 · `current_teacher_class_ids` 9 · `guardian_sees_class_on` 2 · `user_can_access_location` 1 · `role_can` 106 | aynı |
| Yardımcıları anan işlev | `current_teacher_child_ids` 11 · `current_teacher_class_ids` 4 · `current_guardian_child_ids` 6 · `invitations` 10 · `user_locations` 4 · `class_teachers` 4 · `role_can` 116 | `pg_get_functiondef` taraması |
| Rol sabiti taşıyan işlev | `'teacher'` 21 · `'parent'` 7 · `'accounting'` 8 (birleşim 26) · `'owner'` 14 · `'admin'` 12 | aynı |
| MFA kalıntısı | `mfa_dogrulanmis_faktor_var()` gövdesi `select false`; çağıran 6: `ef_rol_baglami`, `export_organization_pii`, `get_entry_card`, `hukuki_onay_ver`, `log_organization_export`, `soft_delete_guardian`; `hesap_dogrulanmis_faktor_var` katalogda yok | katalog |
| Davet | `invitations` tablosu 0 satır, 1 politika, kendi rol CHECK'i; 8 davet işlevi (`accept_invitation`, `cancel_staff_invitation`, `create_parent_invitation`, `create_parent_invitations_bulk`, `create_staff_invitation`, `get_invitation_preview`, `resend_parent_invitation`, `resend_staff_invitation`); `create_organization_with_setup` ve `import_children` de tabloyu anıyor | katalog |
| Üyelik yönetimi | `set_member_status`, `change_member_role` — arayüzde çağıran 0 (Hesaplar sayfası Y4-9c'de kalktı) | `grep` src + functions |
| Kampüs–hesap eşlemesi | `user_locations` 2 satır, 3 politika; tetikleyici `org_member_default_location` → `assign_default_location`; okuyan `current_location_ids`, `g41_actor_location_ids`, `user_can_access_location`; `locations.manager_id` | katalog |
| Hesap bağı kolonları | `class_teachers.user_id` (1 dolu satır), `guardians.user_id` (1 dolu), `staff_members.user_id`, `organization_members.invited_by`, `locations.manager_id` | `information_schema.columns` |
| Arayüz izin izi (src dosya) | `usePermission` 59 · `can(` 65 · `UnauthorizedState` 51 · `organization?.role` 36 · `role ===` 23 · rol sabiti (`'teacher'` / `'parent'` / `'accounting'`) 17 · `invitation` 6 · kapalı hesap ekranı `routes/guards.tsx` | `grep -rlE` |
| Sunucu programlarında rol | `_shared/rol.ts`, `rol-mantik.ts`, `roller.ts`; öğretmen dalı `manage-media` (2), `manage-bulletin-photos` (1); veli kapsamı `manage-child-documents` (3); `create-organization` gövdesinde `invitations` alanı | `grep` |
| pgTAP rol izi (dosya) | `'teacher'` 88 · `'parent'` 61 · `'admin'` 45 · `'accounting'` 21 · `user_locations` 29 · `class_teachers` 36 · üyelik ekleyen 104 dosya / 141 satır | `grep -lE` |
| e2e | rol sözcüğü geçen 23 dosya; `kapali-hesap.spec.ts` demo hesaplara bağlı; altyapı `helpers/kurulum.ts`, `fikstur-deseni.ts` | `grep -l` |
| "Hazırlayan" | 32 kayıt türü: 5 "hazırlayan alanı", 22 "gösterme", 5 "olduğu gibi" | envanter §6 |

Yol haritasındaki "20 veli + 18 öğretmen politikası" Y4'te tablolar düştüğü için bayattır; gerçek sayı 17 + 15 adlı
politika ve 19 karma politikadır.

## Karar noktaları (onayda bağlayıcı olur)

Kullanıcı kararı isteyenler (her birinde ilk seçenek önerilendir):

- **K-Y5-1 — "Hazırlayan" alanının biçimi (envanter açık soru 1).** (a) Serbest metin, isteğe bağlı: ilacı veren ya da
  parayı teslim alan kişinin adı elle yazılır; boş bırakılabilir. En az kod; personel arşivlenince bozulmaz. (b) Personel
  listesinden seçim. (c) İkisi birden.
- **K-Y5-2 — İmza yetkilisi (resmî yazılar ve devamsızlık yazısı; açık soru 2).** (a) Ayarlar › Okul Bilgileri'ne tek
  "Okul müdürü" alanı eklenir; resmî yazı önizlemesi ve devamsızlık yazısı PDF'i adı oradan okur. (b) Her yazıda ayrı
  sorulur.
- **K-Y5-3 — Hesap adının artık gösterilmeyeceği yerler (açık soru 3 ve 4).** (a) Envanterdeki gibi: İzinler ekranı ve
  dışa aktarmasındaki "Karar veren", evrak kartındaki "Üreten", liste çıktılarındaki ve sınıf telefon listesindeki
  "Yazdıran", çocuğun KVKK veri paketindeki hesap numarası kolonları kalkar; günlük rapor, bülten ve görüşme notuna ad
  alanı EKLENMEZ; yeni alan boşsa satır hiç çizilmez (hesap adı yerine geçmez). (b) Bu gösterimler olduğu gibi kalır.
- **K-Y5-4 — Kampüs "Sorumlu" seçimi ve kampüs personel ataması (açık soru 5).** (a) Kalkar: ikisi de hesap listesine
  bağlı ve tek hesap kalıyor; `user_locations` tablosu, `locations.manager_id` kolonu ve varsayılan kampüs tetikleyicisi
  düşer, yönetici bütün kampüsleri görür. Kampüsler sayfası (ad, adres, etkinlik) kalır. (b) Personel kaydına bağlanır
  (yeni kolon + ekran işi, ≈ +1 koşu).
- **K-Y5-5 — Aynı tahsilat, iki makbuz (açık soru 6).** (a) İkisi de kalır (tahsilat makbuzu PDF'i ve resmî yazı
  penceresindeki Aidat Makbuzu) ve ikisi de aynı "tahsil eden" alanından okur. (b) Resmî yazı penceresindeki Aidat
  Makbuzu kalkar.

Lider kararları (itiraz yoksa bağlayıcı):

- **K-Y5-6 — Plan biçimi:** bu belge aşama düzeyinde onaylanır; her koşunun kartı koşu başında yazılıp ayrıca onaylanır.
- **K-Y5-7 — İzin matrisi kalır, sadeleşir:** `role_can` ve politikalardaki `role_can(current_role(…), …)` çağrıları
  DEĞİŞMEZ; yalnız `role_can` gövdesindeki `teacher` / `accounting` girdileri ve artık hiçbir çağıranı kalmayan izin
  anahtarları (`member.invite` gibi) çıkar. `admin` satırları durur; `admin` üyeliği yaratan hiçbir yol kalmaz.
- **K-Y5-8 — MFA kalıntısı:** altı gövdeden (Y5-1 kartı ölçümü; ilk metin "yedi" diyordu) satır içi kapı bloğu silinir, `mfa_dogrulanmis_faktor_var()` düşer. Davranış
  değişmez (yardımcı Y3'ten beri sabit `false`). Yerine yeni kapı yazılmaz; uygulama kilidi Y6 işidir.
- **K-Y5-9 — Hesap bağı kolonları:** `class_teachers.user_id`, `guardians.user_id`, `staff_members.user_id`,
  `organization_members.invited_by` ve (K-Y5-4 (a) ise) `locations.manager_id` son okuyanıyla birlikte düşer. Kartta
  katalog + arayüz taramasında yaşayan bir okuyan çıkarsa o kolon kalır ve kullanıcıya bildirilir.
- **K-Y5-10 — Arayüz izin katmanı:** `usePermission` / `can()` çağrıları, sayfa içi "yetkisiz" dalları ve `yetkisiz`
  metinleri kalkar; `UnauthorizedState` yalnız `tur="kilitli"` çeşidiyle yaşar; `RequireYonetim` oturum + üyelik kapısına
  iner; "Bu hesap türü artık kullanılmıyor" ekranı ve `kapali-hesap.spec.ts` demo hesaplarla birlikte kalkar (o hesaplar
  artık var olamaz). `packages/shared/src/permissions.ts` arayüz tüketicisi kalmayınca sunucu programlarının kullandığı
  kadarına iner.
- **K-Y5-11 — Tohum ve fikstür:** `supabase/seed.sql` tek okul + tek `owner` olur (demo öğretmen / veli / muhasebe
  hesapları silinir). pgTAP dosyalarında `owner` üyeliği korunur; `teacher` / `parent` / `accounting` üyeliği yalnız duman
  dosyasında "rol dışı üyelik hiçbir satır göremez, hiçbir işlevi çağıramaz" kanıtı için eklenir.
- **K-Y5-12 — Karma politikalar:** aynı migration'da `drop policy` + `create policy`; yeni ifade, katalogdaki mevcut
  ifadeden veli / öğretmen `or` dalı çıkarılmış hâlidir ve kartta birebir yazılır (yönetici dalı ve kampüs süzgeci
  harfi harfine korunur).
- **K-Y5-13 — Genel Durum'daki "Personel" sayısı (Y5-4 kartıyla eklendi; kullanıcı kararı 2026-12-07, (a)):** sayı
  hesap değil etkin PERSONEL KAYDINI sayar (`staff_members.active`) — okul genelinde ve kampüs kırılımında. Ekran ve
  etiket değişmez; yalnız `v_dashboard_stats` ve `v_dashboard_stats_by_location` görünümlerinin `staff_count` alt
  sorgusu değişir.
- **K-Y5-14 — Süpürülen olumsuz iddiaların duman dosyasındaki karşılığı (Y5-4b kartıyla eklendi; kullanıcı kararı
  2026-12-07, (a)):** karşılık yapısaldır. `147_y5_yonetici_duman.sql` (r) bloğu şunları kilitler: rol kapısı
  taşımayan politikalar tam 7, `authenticated` rolünün çağırabildiği kapısız işlevler tam 17, hiçbir politika
  ifadesi rol dışı rol sabiti taşımaz. Rol kapısı olmadan eklenen yeni politika ya da işlev duman dosyasını kırmızıya
  döndürür (mutasyon deneyiyle kanıtlı). "Öğretmen `X` işlevini çağırınca `yetkisiz` alır" türü davranış iddiaları
  kalktı; güvence "her kapı `role_can` çağırıyor ve `role_can` rol dışı roller için hep `false`" zincirine dayanır
  (`43_role_can.sql`, `95_g40_grant_paritesi.sql`).
- **K-Y5-15 — Y5-5'in bölünmesi ve sökümün derinliği (Y5-5 kartıyla eklendi; kullanıcı kararı 2026-12-07, (a)):**
  iki koşu (Y5-5 ve Y5-5b), tam söküm. `can()` sonucunu taşıyan değişken ve prop sonuna kadar izlenir; alt
  bileşenlerdeki türev prop'lar (`canManage` ve benzerleri) da kalkar. Sabit `true` bırakmak söküm sayılmaz.
- **K-Y5-16 — Kurucu / yönetici ayrımı arayüzde kalkar (Y5-5 kartıyla eklendi; kullanıcı kararı 2026-12-07, (a)):**
  Veliler'deki "Dışa aktar" ve sınıf detayındaki "Telefon listesi" düğmeleri koşulsuz görünür; yardım metnindeki
  "kurucu hesabıyla" ifadeleri sadeleşir. Sunucudaki denetim değişmez.
- **K-Y5-17 — İzin matrisinin arayüz kopyası üç anahtara iner (Y5-5b kartıyla eklendi; kullanıcı kararı 2026-12-08,
  (a)):** `packages/shared/src/permissions.ts` içindeki `PERMISSIONS` yalnız sunucu programlarının rol kümelerinin
  bağlı olduğu üç anahtarı taşır (`org.admin`, `org.staff`, `fees.manage`); `roleCan` ve `PermissionKey` silinir;
  `tests/shared/permissions.test.ts` silinir (vitest dosya sayısı 398 → 397); `roller-bekci.test.ts` değişmez.
  Veritabanındaki `role_can` ayrı yaşar (K-Y5-7).
- **K-Y5-18 — Yeni ad alanlarının ekrandaki metni (Y5-6 kartıyla eklendi; kullanıcı kararı 2026-12-08, (a)):** üç
  alan da isteğe bağlıdır. İlaç formu "İlacı veren" (yardım metni yok); tahsilat penceresi "Tahsil eden" — "Makbuzda
  görünür. Boş bırakırsanız makbuza ad yazılmaz."; Okul Bilgileri "Okul müdürü" — "Resmî yazıların ve devamsızlık
  yazısının imza alanında görünür. Boş bırakırsanız ad yazılmaz."; sınır 120 karakter, hata metni "Ad en fazla 120
  karakter olabilir"; veri paketi kolon başlıkları "İlacı Veren", "Tahsil Eden".
- **K-Y5-19 — Veritabanı işlev gövdelerindeki bayat yorumlar (Y5-7 kartıyla eklendi; kullanıcı kararı 2026-12-08, (a)):**
  18 işlevin gövdesinde rol dönemini anlatan yaklaşık 30 yorum satırı Y5'te değişmez; liste `teknik-mimari.md` §7'nin
  "Y5 sonu durumu" özetindedir; her işlev bir sonraki gerçek değişikliğinde temizlenir.
- **K-Y5-20 — Mazeret belgesi yolu (Y5-7 kartıyla eklendi; kullanıcı kararı 2026-12-08, (a)):**
  `absence_notices.document_path`, `create_absence_notice`in `p_document_path` parametresi ve ekrandaki belge
  bağlantısı Y5'te dokunulmadan kalır; sökümü Y7 planına girdidir.

## Review Focus

1. **Karma politikada yönetici dalı da daralır** (`or` dalı sökülürken parantez kayar, kampüs süzgeci yanlış bağlanır) →
   Y5-2 / Y5-3 kabulünde 19 politikanın her biri için duman dosyasında pozitif test (yönetici satırı görür / yazar) +
   kartta beklenen `pg_policies` ifadesiyle metin karşılaştırması.
2. **Sahte yeşil** (öğretmen / veli fikstürü kalkınca negatif testler boş kümeden geçer) → duman dosyası: Y5-1'de yönetici pozitif +
   başka okul negatif iddiaları; Y5-2'de `parent`, Y5-3'te `teacher` ve `accounting` üyeliği taşıyan kullanıcı için "32
   tabloda 0 satır" iddiaları önce kırmızı yazılır (Y5-1 kartı düzeltmesi); her koşuda `plan()` farkı kartta dosya dosya
   gerekçelenir. **Düzeltme (Y5-2 kartı):** veli iddiası 29 tabloda 0 satır + `organization_members` ve `profiles`te
   tam 1 (kendi) satırdır; `class_teachers` (politikası her üyeye açık) ve `org_members_select` daraltması Y5-3'te önce
   kırmızı yazılır.
3. **Düşen nesneyi yaşayan gövde anar** (plpgsql geç bağlanır; hata çalışma anında çıkar) → her söküm koşusunda son-gövde
   taraması: katalogda `invitations`, `user_locations`, `current_teacher_`, `current_guardian_child_ids`,
   `guardian_sees_class_on`, `mfa_dogrulanmis` anan işlev ve politika sayısı 0; ardından tam e2e.
4. **Kampüs çözücüsü boş küme döner** (her `select` politikası `location_id in current_location_ids(…)` süzer; hata
   olursa yönetici hiçbir çocuk göremez) → Y5-4 pgTAP: iki kampüslü okulda yönetici iki kampüsün satırlarını da görür;
   `temel-akis` ve `operasyon` e2e.
5. **"Hazırlayan" boşken çıktı bozulur** (makbuzda boş etiket, yazıda `undefined`, eski kayıtta hesap adı) → Y5-6: alan
   boşken satır çizilmez, doluyken ad basılır testleri (makbuz PDF'i, resmî yazı önizlemesi, ilaç kaydı listesi).

---

## Koşular (sıra bağlayıcı; her biri tek commit)

Paket sütunu taslaktır (dosya listesi ve efor kartta kesinleşir). "DB" = veritabanı ve e2e komutlarının sahibi paket.

| Koşu | İş | Paket taslağı | Kabul özeti (kartta komut + beklenen çıktı olur) |
|---|---|---|---|
| **Y5-1 Duman testi; davet, üyelik yönetimi, MFA kalıntısı** | Yeni pgTAP duman dosyası (yönetici, Y5'te politikası değişecek 32 tabloda okur / yazar; başka okulun yöneticisi 0 satır görür) — ÖNCE yazılır ve mevcut şemada yeşil görülür. **Düzeltme (Y5-1 kartı):** "rol dışı üyelik 0 satır" iddiaları bugün yeşil yazılamaz (öğretmen ve veli kendi politikalarıyla görüyor); veli iddiaları Y5-2'de, öğretmen / muhasebe iddiaları Y5-3'te önce kırmızı yazılır. Sonra: `invitations` tablosu + 8 davet işlevi; `set_member_status`, `change_member_role`; `create_organization_with_setup` ve `import_children` içindeki davet dalları; `create-organization` gövdesindeki `invitations` alanı; `@shared/onboarding` `invitationsStepSchema` ve onboarding davet kalıntıları; K-Y5-8 MFA: 6 gövde + yardımcı; `organization_members.invited_by` | P1 duman pgTAP + migration + pgTAP uyarlaması (DB, `high`) · P2 sunucu programı + ortak paket + arayüz kalıntıları (6 dosya) | duman dosyası söküm öncesi ve sonrası yeşil; tablo 74 → 73; politika 141 → 140; işlev 199 → 188; son-gövde taraması 0; `deno check` 16 program; `95_g40` listeleri |
| **Y5-2 Veli tarafı** | 17 adlı veli politikası; 10 karma politikadaki veli dalı (9 public + `report_photos_select`); `current_guardian_child_ids`, `guardian_sees_class_on`; veli dalı taşıyan işlevler (`create_absence_notice`, `create_kvkk_request`, `log_data_export`, `get_child_health_summary`, `get_child_route_info`, `get_pending_counts`, `search_komut_kutusu`); `guardians.user_id`; `manage-child-documents` veli kapsamı; `supabase/tests/veli_portali.sql` ve veli pgTAP'leri. **Düzeltme (Y5-2 kartı, onay 2026-12-07):** (1) yeniden yazılan karma politika 9'dur (8 public + `report_photos_select`); `org_members_select` veliye izin vermiyor, veliyi kısıtlıyor — Y5-3'e kalır. (2) `create_kvkk_request` ve `get_child_route_info` baştan sona veliye özgü ve çağıranı yok: yeniden yazılmaz, düşer; `current_org_yonetim_ids` tek çağıranını yitirdiği için bu koşuda düşer (Y5-4 satırındaki "gözden geçirilir" kaydı geçersiz). (3) Duman iddiası "veli 32 tabloda 0 satır" yerine 29 tabloda 0 + `organization_members` ve `profiles`te tam 1 (kendi) satır; `class_teachers` iddiası Y5-3'e | P1 duman veli bloğu + migration + tohum (DB, `high`) · P2 pgTAP uyarlaması (DB, Evre B, `high`) · P3 sunucu programı + uygulama + vitest · P4 belge notları | politika 140 → 123; işlev 188 → **183** (düzeltme; sonraki koşuların işlev hedefleri kartlarında yeniden ölçülür); Review Focus 1 ve 3; duman yeşil; `veliler`, `kvkk-kayit`, `mazeret-kaydi` e2e |
| **Y5-3 Öğretmen ve muhasebe tarafı** | 15 adlı öğretmen politikası; 15 karma politikadaki öğretmen dalı (10 public + 5 storage); `current_teacher_class_ids`, `current_teacher_child_ids`; `current_teacher_*` çağıran 15 işlev ve rol sabiti taşıyan öbürleri (`create_staff_leave`, `save_staff_member`; liste kartta, katalogdan); `class_teachers.user_id` ve `class_teachers_insert` kampüs dalı; `accounting_children_list` + `reminders/api.ts` çağrısı; K-Y5-7 `role_can` gövdesi + `permissions.ts` aynası + `43_role_can`; `manage-media` / `manage-bulletin-photos` öğretmen dalları, `_shared/roller.ts`; `staff_members.user_id`. **Düzeltme (Y5-3 kartı, onay 2026-12-07):** (1) koşu ikiye bölündü — bu koşu yalnız erişim sökümüdür; `class_teachers.user_id`, `staff_members.user_id`, `class_teachers_insert` kampüs dalı ve `save_staff_member` Y5-3b'ye geçti. (2) Yeniden yazılan politika 20'dir: 15 karma politikaya ek olarak her üyeye açık 5 okuma politikası (`class_teachers_select`, `org_members_select`, `profiles_select`, `announcements_select`, `events_select`) yönetici kapısına iner. (3) Duman iddiası "öğretmen / muhasebe 32 tabloda 0 satır" yerine 30 tabloda 0 + `organization_members` ve `profiles`te tam 1 (kendi) satır. (4) K-Y5-7: `member.invite` çıkar; `attendance.history` arayüz okuduğu için Y5-5'e dek kalır | P1 duman öğretmen / muhasebe bloğu + migration (DB, `high`) · P2 pgTAP uyarlaması (DB, Evre B, `high`) · P3 sunucu programları + izin aynası + hatırlatmalar + vitest · P4 belge notları | politika 123 → 108; işlev 183 → **180** (düzeltme); `permissions-bekci` ve `43_role_can` paritesi; duman yeşil; `saglik-kayit`, `operasyon`, `sinif-ogretmen-atama`, `yil-devri` e2e |
| **Y5-3b Hesap bağı kolonları** (Y5-3 kartıyla eklendi, 2026-12-07) | `class_teachers.user_id` ve `staff_members.user_id` (K-Y5-9); `staff_members_kendi_select`, `staff_leaves_kendi_select`; `class_teachers_insert` kampüs dalı; `save_staff_member`, `log_staff_export`, `apply_academic_year_rollover` gövdeleri; tohum; pgTAP fikstürleri (42 dosya); uygulamadaki okuyanlar (personel formu ve listesi, izin formundaki "kendi kaydım" dalı, profil sayfasındaki "Verilerim" kartı, veri paketindeki iki `user_id` kolonu); duman dosyasındaki `class_teachers.user_id` fikstür satırı. **Düzeltme (Y5-3b kartı, onay 2026-12-07):** (1) yeniden yazılan işlev 4'tür — `import_staff` eklendi (`save_staff_member`'a `userId` gönderiyordu). (2) İşlev sayısı 180 kalır (düşen işlev yok). (3) `class_teachers.staff_member_id` `not null` olur; kolonla birlikte düşen `class_teachers_user_or_staff_check` kısıtının yerini tutar. (4) pgTAP uyarlaması 39 dosyadır (+ duman dosyası). (5) e2e dosyası değişmez. (6) `user_can_access_location` bu koşuda düşmez (`save_daily_bulletin` çağırıyor); Y5-4'teki yeri değişmez | P1 duman iddiaları + migration + tohum (DB, `high`) · P2 pgTAP uyarlaması (DB, Evre B, `high`) · P3 uygulama + vitest (`medium`) · P4 belge notları | politika 108 → 106; işlev 180 (değişmez); tablo 73; duman yeşil (`plan(204)`); `sinif-ogretmen-atama`, `yil-devri`, `veri-disa-aktarma`, `operasyon` e2e |
| **Y5-4 Kampüs çözücüleri, tek üyelik, tohum** | K-Y5-4: `user_locations` + 3 politika + tetikleyici + `assign_default_location` + `user_can_access_location`; `current_location_ids` ve `g41_actor_location_ids` sadeleşir; `current_org_yonetim_ids`, `get_org_health_consent_status`, `g41_actor_role` gözden geçirilir; `locations.manager_id` + kampüs formundaki "Sorumlu" ve `kampus-personel-atama.tsx`; K-Y5-11 tohum tek `owner`; e2e `helpers/kurulum.ts` + `fikstur-deseni.ts`; pgTAP fikstürlerinden rol dışı üyelikler (29 `user_locations` dosyası dahil). **Düzeltme (Y5-4 kartı, onay 2026-12-07):** (1) koşu ikiye bölündü — bu koşu yalnız kampüs–hesap eşlemesi sökümü ve tohumdur; pgTAP'teki öğretmen / veli / muhasebe üyelik fikstürlerinin süpürülmesi Y5-4b'ye geçti. (2) Sayım hedefleri tablo 73 → 72, politika 106 → 103, işlev 180 → 178 (plandaki 105 / 181 eski tabana göreydi). (3) `user_can_access_location` bu koşuda düşer; yaşayan çağıranı yok. (4) İki görünüm yeniden yazılır (`v_dashboard_stats`, `v_dashboard_stats_by_location`) — K-Y5-13. (5) Sunucu programı işi var: `manage-bulletin-photos` `user_locations` okuyordu. (6) `kapali-hesap.spec.ts` bu koşuda silinir (demo hesaplarla birlikte); kapalı hesap EKRANI ve vitest'i Y5-5'te kalkar; e2e 31 → 30 spec, 60 → 57 test. (7) e2e altyapısı değişmez (`helpers/kurulum.ts` ve `fikstur-deseni.ts` rol fikstürü üretmiyor). (8) `g41_actor_role` ve `get_org_health_consent_status` değişmez. (9) pgTAP uyarlaması 28 dosyadır (+ duman dosyası). Koşu içinde eklenen: `features/staff/api.ts` ve testi silindi (kullanıcı onayı 2026-12-07) | P1 duman iddiaları + migration + tohum (DB, `high`) · P2 pgTAP uyarlaması (DB, Evre B, `high`) · P3 kampüs arayüzü + vitest (`medium`) · P4 sunucu programı + e2e dosya silme + belge notları (`medium`) | tablo 73 → **72**; politika 106 → **103**; işlev 180 → **178** (düzeltme); tohumda üyelik 1 / `auth.users` 1; duman yeşil (`plan(220)`); Review Focus 4; tam e2e |
| **Y5-4b pgTAP rol dışı üyelik süpürmesi** (Y5-4 kartıyla eklendi, 2026-12-07) | K-Y5-11'in pgTAP yarısı: pgTAP dosyalarındaki öğretmen / veli / muhasebe üyelik fikstürleri ve onlara dayanan iddialar (`'teacher'` 86, `'parent'` 59, `'accounting'` 22 dosya; `44_muhasebe_rol.sql`; Y5-3 devrindeki kampüs kapısı iddiaları). Rol dışı üyelik yalnız duman dosyasında kalır (K-Y5-11). Bu iş hiçbir şeyi kırmıyor (takım onsuz yeşil); her dosyada iddia düzeyinde karar istiyor. **Düzeltme (Y5-4b kartı, onay 2026-12-07):** (1) tek evre, dört paralel paket. (2) Koşu içinde `supabase test db` ve `db reset` koşulmaz (eşzamanlı koşu pgTAP uzantısı yüzünden kesiliyor); paketler `node .claude/araclar/pgtap-dosya-kos.js <dosyalar>` kullanır, `test db` ölçütünü koşu sonunda lider ölçer. (3) Baştaki üç sayı rol SABİTİ taşıyan dosya sayısıdır; ölçülen iş 191 rol dışı üyelik satırı / 88 dosya, 443 rol dışı kimlikli iddia satırı / 82 dosya. (4) "Karşılık" kısıtı K-Y5-14 (a) ile yapısaldır. (5) `supabase/tests/veli_portali.sql` silinmez, süpürülür. (6) İki dosya silinir: `44_muhasebe_rol.sql` ve `144_g114_profil_uyelik_rls.sql`; pgTAP 117 → 115 dosya. (7) `admin` fikstürleri durur (K-Y5-7). (8) Belgelenen olgu, bu koşuda değişmez: rol dışı etkin bir üye 7 açık politika üzerinden kendi okulunun adını, kampüslerini, ayar satırını, hukuki metinleri, kendi profilini ve onaylarını, okul logosunu okuyabilir; uygulamaya yalnız kurucu ve yönetici girdiği için bugün ulaşılamaz. (9) İki lider aracı depoya girer: `.claude/araclar/pgtap-dosya-kos.js`, `.claude/araclar/pgtap-rol-envanter.js` | P1 duman (r) bloğu + iki dosya silme + belge notu · P2 süpürme, dosya 02 … 42 · P3 süpürme, dosya 45 … 86 · P4 süpürme, dosya 96 … 146 ve `veli_portali.sql` (dördü DB, `high`, paralel) | `test db` `Result: PASS` (`Files=115`, `Tests=4918`; 5 313'ten); `organization_members` rol dışı fikstürü yalnız duman dosyasında (3 satır); okul izolasyonu ve kurucu iddiaları zayıflamaz; `skip` / `todo` 0; duman yeşil (`plan(229)`); katalog 72 / 103 / 178 (değişmez) |
| **Y5-5 Arayüz izin katmanı** | K-Y5-10: `usePermission` / `can()` (59 dosya), sayfa içi yetkisiz dalları (51 dosya), `yetkisiz` metinleri, rol sabitli dallar (17 dosya), `organization?.role` okumaları; `RequireYonetim` sadeleşir; kapalı hesap ekranı + `kapali-hesap.spec.ts`; ilgili vitest (26 dosya). **Düzeltme (Y5-5 kartı, onay 2026-12-07; K-Y5-15 (a), K-Y5-16 (a)):** (1) koşu ikiye bölündü — Y5-5 (bu satır: kabuk; çocuk dosyası, veliler, evrak; sınıf, sağlık, görüşme, şube, takvim, galeri; günlük işleyiş ve Genel Durum) ve Y5-5b; koşu sayısı 9 → 10, Y5-6 ve Y5-7 numaraları değişmez. (2) Y5-5b'nin paketleri kartında yazılır: para · personel, izin, servis · ayarlar, özetler, yardım → ardından çekirdek söküm. (3) Bu satırdaki "`rg` yalnız izinli listede", "`rol-kalinti-bekcisi` kapsamı genişler" ve "kapalı hesap ekranı" ölçütleri Y5-5b'nin kapanış ölçütleridir; bu koşunun ölçütü paket dosyalarında 0'dır. (4) Baştaki dosya sayıları (59 / 51 / 17 / 26) doğrudur ama iş büyüklüğü değildir: türev prop'lar, katalog işlevleri ve rol dallı testlerle birlikte 237 dosya. (5) `kapali-hesap.spec.ts` Y5-4'te silindi; bu satırdan düşer. (6) Bu koşuda e2e dosyası değişmez; tam e2e yine koşulur. Koşu içinde eklenen (kullanıcı onayı 2026-12-08): türev prop taşıyan beş dosya — koşu 119 → 124 dosya | P1 kabuk (Evre A, `high`, 25 dosya) · P2 çocuk dosyası, veliler, evrak (`high`, 30) · P3 sınıf, sağlık, görüşme, şube, takvim, galeri (`medium`, 30) · P4 günlük işleyiş ve Genel Durum (`high`, 39) — P2 … P4 Evre B | paket dosyalarında `usePermission` / `can(` / `UnauthorizedState` / rol sabiti 0; sunucu hata çevirisi 26 satır / 25 dosya değişmez; `tsc`, lint, build; tam vitest 398 dosya / **7 245** test (7 349'dan); `test db` 115 / 4 918 (değişmez); tam e2e |
| **Y5-5b Arayüz izin katmanı — kalan kümeler ve çekirdek söküm** (Y5-5 kartıyla eklendi, 2026-12-07) | Kalan 118 dosya: para (aidat, gelir-gider, hatırlatma, kura) · personel, izin, servis · ayarlar (ayar katalogları ve kabuğu dahil), özetler, yardım; ardından çekirdek: `hooks/use-permission.ts`, `packages/shared/src/permissions.ts` ve testleri, `UnauthorizedState`in "yetkisiz" çeşidi, `RequireYonetim` + kapalı hesap ekranı, `grupSekmeleri`in eski çağrı biçimi ve sekme izin alanları, vitrin, `rol-kalinti-bekcisi` genişletmesi, e2e, `teknik-mimari.md`; Y5-5'in kapsam dışı bulguları (rol dönemini anlatan yorumlar, tüketicisiz test sahteleri). **Düzeltme (Y5-5b kartı, onay 2026-12-08; K-Y5-17 (a)):** (1) ayar katalogları ve ayar kabuğu "ayarlar" kümesinden çekirdek pakete (P4) alındı — sekme kataloğu ve komut kutusuyla aynı izin tipini paylaşıyorlar; ayar sayfaları P3'te kaldı. (2) Dosya sayısı 118 → 132; koşu içinde üç sayım bekçisi eklendi (F13 izni 1, kullanıcı onayı 2) → 135. (3) Y5-5'in kapsam dışı bulguları yalnız iki durumda ele alındı: bulgu bir paketin dosyasındaysa ya da yorum bu koşunun sildiği adı anıyorsa; genel rol dönemi yorumları, tüketicisiz test sahteleri ve `membership(role)` / `orgValue(role)` yardımcıları Y5-7 P2'ye kalır. (4) Bekçiye yalnız bu koşunun sildiği adlar eklendi (11 desen); rol sabitleri ve Y5'in bütün kalıpları Y5-7 P1'in işidir. (5) e2e dosyalarında yalnız yorum düzeltildi (6 dosya); spec sayısı 30 kaldı | P1 para (Evre A, `high`, 26 dosya) · P2 personel, izin, servis (`medium`, 23) · P3 ayar sayfaları, özetler, yardım, gizlilik (`high`, 35) → P4 çekirdek, kataloglar, bekçi, belge (Evre B, `high`, 51) | `rg "usePermission\|UnauthorizedState"` yalnız izinli listede; `rol-kalinti-bekcisi` kapsamı genişler; kapalı hesap ekranı yok; `ui:tara` temiz; tam vitest + e2e |
| **Y5-6 "Hazırlayan" alanı** | K-Y5-1 … K-Y5-5: ilaç kaydına "veren" ve tahsilata "tahsil eden" serbest metin alanı (migration + `log_medication`, `record_payment`, `get_receipt_data`); okul ayarına "Okul müdürü"; makbuz PDF'i, resmî yazı önizlemesi, devamsızlık yazısı (`resolveMudurAdi`); "gösterme" kalemleri (İzinler, evrak kartı, "Yazdıran" altbilgisi 14 ekran + telefon listesi, çocuk veri paketi); okul veri paketine yeni alanlar. **Düzeltme (Y5-6 kartı, onay 2026-12-08; K-Y5-18 (a)):** (1) `log_medication` imzası değişir — beşinci parametre `p_given_by_name`; eski imza düşer, yenisi yaratılır; işlev sayısı 178 kalır. (2) `manage-fees` sunucu programı değişmez (yükü olduğu gibi geçiriyor); sunucu programı işi iki dosyadır: `document-pdf/makbuz.ts` ve `manage-attendance-alerts/index.ts`. (3) "Okul müdürü" için yeni işlev yok: `organizations.principal_name` kolonu + kolon düzeyi `UPDATE` hakkı; istemci doğrudan günceller. (4) `payments` kolon maskelidir: yeni kolon için `grant select (received_by_name)`; `received_by` ve `note` maskeli kalır. (5) Okul veri paketine müdür adı eklenmez (pakette okul künyesi sayfası yok); pakete giren yeni alan ikidir: `given_by_name`, `received_by_name`. (6) e2e spec dosyası değişmez; yeni davranışın kanıtı pgTAP + vitest + gerçek tarayıcı turudur. (7) Sayım hedefleri: tablo 72 / politika 103 / işlev 178 (değişmez); pgTAP 115 → 116 dosya, 4 918 → 4 952 iddia; vitest 397 → 399 dosya | P1 migration + pgTAP + tohum (DB, `high`) · P2 sunucu programları (PDF) + belge notları (`medium`) · P3 formlar ve ekranlar (`high`) · P4 "gösterme" kalemleri ve veri paketi (`medium`) — tek evre, dördü paralel | Review Focus 5; 3 durum tarayıcı turu (iki tema); `aidat-belge`, `saglik-kayit`, `uyarilar`, `disa-aktarim` e2e |
| **Y5-7 Kalıntı bekçisi, belgeler, kapanış** | `rol-kalinti-bekcisi` Y5 kalıplarıyla (kırmızı-önce); yaşayan gövdelerdeki bayat yorumlar; ölü `createdBy` okumaları; `_shared/hukuki-surum.ts`; `teknik-mimari.md` §4 (RLS), §5 (roller), §7; README'ler; yol haritası | P1 bekçi · P2 yorum ve ölü okuma süpürmesi · P3 belgeler | bekçi PASS + mutasyon kanıtı; tam vitest / pgTAP / e2e; `satir-atif-bekcisi` üç mod 0 |

**Y5-7 kartıyla düzeltme (2026-12-08; kullanıcı onayı "Onay, başlat"):** (1) paket sayısı 3 → 4 — süpürme kaynak (P2)
ve test (P3) olarak ayrıldı, belgeler P4 oldu; (2) ölü kod sökümü bekçi paketine (P1) alındı; (3) "yaşayan gövdelerdeki
bayat yorumlar" kaynak dosyalarla sınırlandı, veritabanı işlev gövdeleri K-Y5-19 (a) ile dışarıda kaldı; (4) migration
yok — katalog ve pgTAP sayıları değişmedi; (5) `_shared/hukuki-surum.ts` ve testi silindi (vitest 399 → 398 dosya);
(6) rol kümeleri birleştirilmedi, yalnız `adminlerVeMuhasebe` adı `aidatYonetimi` oldu; (7) bilerek bırakılanlar:
`ROLES` / `ROLLER` ve rol CHECK kısıtı (beş değer), test yardımcılarının rol parametresi, dört sabit rollü
`*_staff_select` politikası, sunucu hata çevirisi `yetkisiz`; (8) belgelerde yama, yeniden yazım değil — yol haritası,
§1 ve §19 liderin kapanış adımıdır; (9) e2e spec dosyası değişmedi, tam e2e koşuldu. Koşuda ortaya çıkan üç sapma
kartın "Koşu kaydı"ndadır (`README.en.md` web dönemi metni; iki sayım bekçisi 38 → 37; `veli` metin bloğu kaldı).

**Y5 kapanışı (lider):** CLAUDE.md tek commit — "Tek okul" (tek `owner` üyeliği gerçekleşti), "Tasarım sistemi" (sayfa
içi yetkisiz dalları kalktı), "Bu Projeye Özel" kullanıcı rolü satırı; `teknik-mimari.md` §1 Y5 ✅ + §19 satırı; yol
haritası §1 / §2 / §6; hafıza; kullanıcı onayıyla `dev`'e toplu push; Y6 planı girdileri.

**Y5 KAPANDI 2026-12-08 — kapanış kaydı (lider).** Kullanıcı: "Kapanışa başla". On koşu, on yerel commit: Y5-1
`d7521368` · Y5-2 `58851dff` · Y5-3 `f6ca1f3f` · Y5-3b `8983ea16` · Y5-4 `6f626337` · Y5-4b `58cc1664` · Y5-5
`419625bc` · Y5-5b `9893663b` · Y5-6 `f1c16929` · Y5-7 `5ab96e9d`; altı migration `20261207100000` …
`20261212100000`.

- **Son-gövde taraması (Review Focus 3; salt okunur, HEAD `5ab96e9d`, yerel katalog).** Komut: tarama SQL'i
  `docker exec -i supabase_db_anaokulu psql -U postgres -d postgres -X -q -A -t` ile standart girdiden verildi. Desen
  (on iki ad): `invitations`, `user_locations`, `current_teacher_`, `current_guardian_child_ids`,
  `guardian_sees_class_on`, `mfa_dogrulanmis`, `accounting_children_list`, `user_can_access_location`,
  `assign_default_location`, `current_org_yonetim_ids`, `get_child_route_info`, `create_kvkk_request`. İşlev gövdeleri
  `pg_get_functiondef` ile okundu; satır yorumları (`-- …`) atılarak ve atılmadan iki kez sayıldı. Çıktı:

  | Ölçü | Değer |
  |---|---|
  | Adları yorum dışında anan public işlev | 0 |
  | Adları yalnız yorumda anan public işlev | 4 — `get_org_route_child_counts`, `record_kvkk_request`, `save_daily_bulletin`, `save_health_profile` (dördü de K-Y5-19 listesinde) |
  | Adları anan politika (public + storage; ifade ya da ad) | 0 |
  | Adları anan tetikleyici | 0 |
  | `invitations` / `user_locations` tablosu | 0 |
  | `invited_by`, `manager_id` ve hesap bağı `user_id` kolonu (`guardians`, `class_teachers`, `staff_members`) | 0 |
  | Üyelik dağılımı (tohum) | `owner` 1 |
  | Rol CHECK kısıtı | beş değer (`owner`, `admin`, `teacher`, `parent`, `accounting`) — daraltılmadı |
  | `role_can`in `teacher` / `parent` / `accounting` rolüne açtığı anahtar | 0 |

- **Kapanış ölçümü (Y5-7 lider kabulü, 2026-12-08).** `tsc --noEmit` 0 · lint 0 · vitest 398 dosya / 7 202 test ·
  `deno check` 16 program 0 · build 0, paket 249,41 KB ≤ 296 KB, `check:headers` başarılı · `db reset` → `test db`
  `Files=116, Tests=4952, Result: PASS` · tam e2e 57 / 57 (30 spec) · katalog tablo 72 / politika 103 (+ storage 13) /
  public işlev 178 / görünüm 2 / zamanlanmış iş 6 · rol kalıntı bekçisi 105 desen.
- **Y4 sonuna göre fark.** Tablo 74 → 72 · politika 141 → 103 · public işlev 199 → 178 · pgTAP 118 / 5 300 →
  116 / 4 952 · vitest 400 / 7 374 → 398 / 7 202 · e2e 31 spec 60 → 30 spec 57 · tohumda üyelik 4 → 1.
- **Kural değişikliği.** CLAUDE.md "Tek okul", "Tasarım sistemi", "Bu Projeye Özel" rol satırı ve GEÇİŞ bloğundaki
  takvim satırı — tek commit `8cf48269`; metin kullanıcıya gösterildi, onaylandı (2026-12-08).
- **Belgeler.** `teknik-mimari.md` §1 Y5 satırı ✅ ve §19 kapanış satırı · yol haritası §1, §2 (Y5 kapanış notu +
  "Y6 planı girdileri"), §6 · bu kayıt · Y5-7 kartı · hafıza.
- **Devirler.** Yol haritası §2 Y5 kapanış notunda: Y6 planı girdileri, küçük işler, Y7 ve Y10 kalemleri.
- **Düzeltme.** Y5-7 kartı kapanış adımında "Y5'in 11 koşu commit'i" diyor; doğrusu on koşu commit'i + Y4 kapanış
  push'u kaydı `da844411` (push'a o da girer: `dev` origin'in on bir commit önündeydi).
- **Push.** 2026-12-08, kullanıcı: "Onay, push et" — `git push origin dev`: `b86ecfa2..09ccbd9d`, 13 commit (on koşu
  commit'i + Y4 push kaydı `da844411` + kural commit'i `8cf48269` + kapanış belgeleri `09ccbd9d`). `ci` koşusu
  48040712256 `success` (17 dk; `gh run view`). `saas-e2e` elle başlatılmadı (yerel tam e2e 57 / 57). Kayıt yol
  haritası §6'dadır.

Tahmin: 10 koşu (yol haritası 5; Y5-3 kartıyla 7 → 8: Y5-3b eklendi; Y5-4 kartıyla 8 → 9: Y5-4b eklendi; Y5-5
kartıyla 9 → 10: Y5-5b eklendi; Y5-6 ve Y5-7 numaraları değişmedi). Y5-5 sonrası vitest tabanı: 398 dosya / 7 245
test (ölçüldü, 2026-12-08). Y5-5b sonrası vitest tabanı: 397 dosya / 7 146 test (ölçüldü, 2026-12-08). Y5-6 sonrası taban: vitest 399 dosya / 7 199 test; pgTAP 116 dosya / 4 952 iddia; katalog tablo 72 / politika 103 / işlev 178 değişmedi; son migration damgası `20261212100000` (ölçüldü, 2026-12-08). Y5-7 sonrası taban: vitest 398 dosya / 7 202 test; pgTAP 116 dosya / 4 952 iddia; e2e 30 spec 57 / 57; katalog tablo 72 / politika 103 / işlev 178 ve son damga değişmedi (ölçüldü, 2026-12-08). Y5-4 sonrası taban: tablo 72 / politika 103 / işlev 178 (ölçüldü, 2026-12-07). Y5-4b sonrası
pgTAP tabanı: 115 dosya / 4 918 iddia (ölçüldü, 2026-12-07; katalog sayıları değişmedi). Y5-3 ve Y5-5
büyük koşulardır; kart yazılırken dosya sayısı 4 paketi aşarsa koşu ikiye bölünür ve onay yeniden alınır. Sayım
hedefleri (tablo 72, politika 105, işlev 181) kartlarda yeniden ölçülür — Y5-3 sonrası taban politika 108 / işlev 180,
Y5-3b sonrası politika 106; Y5-4 satırındaki sayılar kartında bu tabana göre düzeltilir.

## Silme listesi özeti (birebir liste ilgili koşu kartında onaya gelir)

- **Tablolar:** `invitations`; K-Y5-4 (a) ise `user_locations`.
- **Kolonlar:** `class_teachers.user_id`, `guardians.user_id`, `staff_members.user_id`,
  `organization_members.invited_by`; K-Y5-4 (a) ise `locations.manager_id` (K-Y5-9 koşuluyla).
- **Politikalar (36):** 17 adlı veli + 15 adlı öğretmen + `invitations_select` + `user_locations` 3. Ayrıca 19 karma
  politika yeniden yazılır (silinmez).
- **İşlevler (18):** `current_teacher_class_ids`, `current_teacher_child_ids`, `current_guardian_child_ids`,
  `guardian_sees_class_on` · 8 davet işlevi · `set_member_status`, `change_member_role` · `accounting_children_list` ·
  `assign_default_location`, `user_can_access_location` · `mfa_dogrulanmis_faktor_var`.
- **Arayüz:** `features/locations/components/kampus-personel-atama.tsx`; kapalı hesap ekranı; `hooks/use-permission.ts`;
  sayfa içi yetkisiz dalları ve `yetkisiz` mesaj anahtarları; `UnauthorizedState`'in "yetkisiz" çeşidi.
- **Testler:** `06_invite_accept.sql`, `44_muhasebe_rol.sql`, `144_g114_profil_uyelik_rls.sql` ve silinen her
  nesnenin pgTAP / vitest eşi (kesin liste kartta); e2e `kapali-hesap.spec.ts`. **Düzeltme (Y5-4b kartı, onay
  2026-12-07):** `supabase/tests/veli_portali.sql` SİLİNMEZ (8 iddiası yaşıyor; süpürüldü); `144` listeye eklendi
  (süpürme sonrası iddiası kalmadı).
- **Tohum:** demo öğretmen, veli ve muhasebe hesapları.
- **Kalır:** `role_can`, `current_role`, `current_org_ids`, `current_location_ids`, `ef_rol_baglami`, rol CHECK kısıtı,
  `audit_log.actor_id` ve işlem kayıtlarındaki "Kişi" kolonu, okul veri paketindeki ham hesap numaraları.

## Onay

- [x] Plan geneli (koşu listesi, sıra, silme listesi özeti) — 2026-12-06
- [x] K-Y5-1 · K-Y5-2 · K-Y5-3 · K-Y5-4 · K-Y5-5 kullanıcı kararları — beşinde de (a), 2026-12-06
- [x] Lider kararları K-Y5-6 … K-Y5-12 — itirazsız, 2026-12-06
- [x] Y5-1 paket kartı (`docs/superpowers/plans/y5-kartlar/y5-1-duman-davet-mfa.md`) — yazıldı ve onaylandı 2026-12-06
- [x] Y5-3 paket kartı (`docs/superpowers/plans/y5-kartlar/y5-3-ogretmen-muhasebe-erisimi.md`) ve beş plan düzeltmesi
  (koşunun Y5-3 / Y5-3b olarak bölünmesi dahil) — onaylandı 2026-12-07
- [x] Y5-3b paket kartı (`docs/superpowers/plans/y5-kartlar/y5-3b-hesap-bagi-kolonlari.md`) ve altı plan düzeltmesi —
  onaylandı 2026-12-07
- [x] Y5-4 paket kartı (`docs/superpowers/plans/y5-kartlar/y5-4-kampus-hesap-eslemesi.md`), K-Y5-13 (a) ve dokuz plan
  düzeltmesi (koşunun Y5-4 / Y5-4b olarak bölünmesi dahil) — onaylandı 2026-12-07
- [x] Y5-4b paket kartı (`docs/superpowers/plans/y5-kartlar/y5-4b-pgtap-rol-disi-uyelik.md`), K-Y5-14 (a) ve dokuz
  plan düzeltmesi — onaylandı 2026-12-07
- [x] Y5-5 paket kartı (`docs/superpowers/plans/y5-kartlar/y5-5-arayuz-izin-katmani.md`), K-Y5-15 (a), K-Y5-16 (a) ve
  altı plan düzeltmesi (koşunun Y5-5 / Y5-5b olarak bölünmesi dahil) — onaylandı 2026-12-07
- [x] Y5-5b paket kartı (`docs/superpowers/plans/y5-kartlar/y5-5b-arayuz-izin-katmani-cekirdek.md`), K-Y5-17 (a) ve
  beş plan düzeltmesi — onaylandı 2026-12-08
- [x] Y5-6 paket kartı (`docs/superpowers/plans/y5-kartlar/y5-6-hazirlayan-alani.md`), K-Y5-18 (a) ve yedi plan
  düzeltmesi — onaylandı 2026-12-08
- [x] Y5-7 paket kartı (`docs/superpowers/plans/y5-kartlar/y5-7-kalinti-bekcisi-belgeler-kapanis.md`), K-Y5-19 (a),
  K-Y5-20 (a) ve dokuz plan düzeltmesi — onaylandı 2026-12-08
