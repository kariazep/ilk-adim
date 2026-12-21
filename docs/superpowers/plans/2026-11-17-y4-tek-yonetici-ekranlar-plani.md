# Y4 — Tek yönetici, ekranlar: aşama planı

> **AŞAMA KAPANDI 2026-12-06** — 15 koşu (planlanan 11; Y4-5, Y4-9 [iki kez] ve Y4-11 bölündü), son koşu commit'i
> `75673be6`. Kapanış kaydı: `teknik-mimari.md` §19 (2026-12-06) ve yol haritası §6. CLAUDE.md kural değişikliği ("4 durum"
> → 3 + "kilitli"; rol listesi tek rol) kullanıcı onayıyla aynı gün. Y5 planı girdileri yol haritası §2 Y4 başlığında.

> **Yürütme:** CLAUDE.md "Çalışma düzeni" (2026-11-17). Takım lideri (Fable 5.2) plan, kart ve denetimi yazar; kodu yalnız
> `start_session` ile açılan Opus 5.5 işçi oturumları yazar (koşu başına en fazla 4 çakışmayan paket). Agent aracı ve iş
> akışı kullanılmaz. Bu belge AŞAMA düzeyindedir: koşu listesi, sıra, kapsam, kabul kapıları, silme listesi ve karar
> noktaları. Her koşunun PAKET KARTI (dosya listesi + komut düzeyinde kabul ölçütü) o koşu başlarken yazılır,
> `docs/superpowers/plans/y4-kartlar/` altında kalıcı tutulur (Y3-7 dersi 3) ve ayrıca onaya sunulur.
> **DURUM: ONAYLI 2026-11-17 — kullanıcı "Onaylıyorum": plan geneli + K-Y4-1 (a) Toplu İletişim sekmesi kalkar · K-Y4-2 (a)
> Analitik sekmesi ve okunma bloğu kalkar · K-Y4-3 (a) yalnız boş başvuru formu yazdır, Excel içe aktarma düşer · K-Y4-4 (a)
> koşu kartı koşu başında ayrıca onaylanır — hepsi önerilen seçenek; lider kararları K-Y4-5 … K-Y4-10 itirazsız geçti.
> Bu kararlar bağlayıcıdır.**

**Goal:** Beş rollü arayüz tek yöneticinin arayüzüne iner: öğretmen / muhasebe / veli işlevlerinden yöneticiye yarayanlar
taşınır ya da dönüşür, kalanı silinir; sonuç 21 öğeli tek menü, 12 bloklu tek pano, 15 eylemli "Yeni" menüsü, 8 sayfalı
Ayarlar ve tek yöneticiyle koşan e2e'dir.

**Architecture:** Sıra bağlayıcıdır: **taşı → dönüştür → sil** (tasarım §5; rol matrisi §5.0). Yönetici menüsünün iki öğesi,
komut kutusu ve üç hızlı eylem bugün `/portal/teacher?sekme=…` adreslerine bağlı olduğundan Öğretmen Odası ancak sekmeleri
kendi rotalarına taşındıktan sonra dağıtılır. Y4 "Dalga A"dır: izin matrisi (`role_can`, `usePermission`) ve RLS politikaları
yerinde kalır; yalnız yöneticiyi AÇIKÇA reddeden işlevlerin kapısı hedefli yeniden yazılır, veliye / öğretmene özgü ekranlar
ve onların tek tüketicisi olduğu tablolar / işlevler kalkar. Politika, yardımcı ve üyelik sadeleştirmesi Y5'tir.

**Tech Stack:** React 19 + TypeScript + Tailwind v4 (vitest, Playwright) · PostgreSQL 17 yerel yığın (`npx -y
supabase@2.122.0`, pgTAP) · Deno 2.9.6 (`npx -y deno@2.9.6 check`) · `frontend-design` becerisi UI paketlerinde devrede.

**Spec:** `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` §5 (ürün tanımı), §7, §10 (söküm ilkeleri), §14
Y4 satırı · yol haritası `docs/superpowers/plans/2026-11-11-yerel-windows-gecisi-ana-yol-haritasi.md` §2 Y4 + Y3 kapanış notu
("Y4 planı girdileri") + §4 Y4 silme listesi + §5 süzme tablosu · rol matrisi
`docs/superpowers/specs/2026-11-08-yerel-windows-arastirma/a-rol-islev-matrisi.md` §2–§6 · sentez `…/g-sentez-final.md` §3.2–§3.5.

## Global Constraints

- Söküm ilkeleri (tasarım §10): önce karşılığını kur, sonra sök; her koşu kendi commit'inde yeşil; sahte-yeşile dikkat
  (okul üyelik / veri fikstürleri korunur; kapısı açılan her işlev için POZİTİF pgTAP "owner yapabilir" aynı koşuda);
  söküm öncesi "çağıran son gövdeler" taraması kabul ölçütünde; `teknik-mimari.md` ilgili bölümü aynı koşuda.
- İşlev gövdeleri migration metninden DEĞİL koşu başındaki yerel katalogdan (`pg_get_functiondef`); `create or replace`
  sahiplik / ACL korur; yeni işlev G40 üçlü revoke yazar; yeni tablo RLS açık + açık `grant` + `95_g40` listeleri.
- Migration damgası dizindeki en büyükten (`20261112190000`) büyük; Y4 için `20261117100000`'den başlayan sıra, başta geri
  alma yorumu, `not in` alt sorgu yasak. CLAUDE.md damga satırını her migration koşusunun commit'inde lider günceller.
- Enum / CHECK değerleri değişmez: `organization_members.role` kısıtı daraltılmaz; veritabanı değeri `owner`, etiket "Yönetici".
- Y4'te DOKUNULMAZ (Y5): RLS politikaları (veli 28 / öğretmen 21 adlı politika), `current_teacher_*`,
  `current_guardian_child_ids`, `invitations` tablosu ve davet RPC'leri, `set_member_status`, `user_locations`, satır içi MFA
  kalıntısı, pgTAP rol testlerinin yeniden yazımı. Y7: giriş ekranı, `/kura/:kod` töreni, hazır şablon metinler, realtime.
- Web bağımlılıkları dondurulmuş (K-YW-12): yeni npm paketi YOK (galeri "klasöre kaydet" paket eklemeden yapılır).
- Tasarım sistemi (teknik-mimari §9): token, `components/ui/`, Badge 5 ton, dışa aktarma tek menü, i18n anahtarı, yoruma
  satır numarası yazılmaz (G107). Yeni ekranlar yükleniyor / boş / hata durumlarıyla ve `/dev/showcase` karşılığıyla gelir.
- İşçi kuralları CLAUDE.md "İşçi alt oturum" maddesidir; veritabanı (`db reset`, `test db`) ve e2e komutlarının koşu başına
  TEK sahibi olur (kartta adıyla); silinecek dosyalar kartta birebir listelenir (silme onayı = kart onayı).
- Lider kabulü her koşuda: `git diff --name-only` ↔ kart listesi, `tsc --noEmit`, tam vitest, `npm run lint`,
  `npm run build` + `check:bundle` + `check:headers`, `db reset` + `test db`, ilgili e2e (EF değişen koşuda edge runtime
  yeniden başlatılır), `ui:tara` (ekran değişen koşuda), UI koşusunda gerçek tarayıcıda durum turu.

## Ölçülen olgular (2026-11-17, HEAD `b1f3f585`, yerel katalog `db reset` sonrası durum)

| Olgu | Değer | Kanıt |
|---|---|---|
| Lider oturumu | model `claude-fable-5-2`, efor **`medium`** (kural `high`) | `get_session` — kullanıcıya bildirildi |
| Tabanlar | vitest 416 / 7 865 · pgTAP 118 / 5 453 · e2e 28 / 61 · public işlev 214 · tablo 78 · politika 150 · cron 6 · EF 18 | Y3 kapanış kaydı; katalog sayımı 214 / 78 yeniden ölçüldü |
| Silinecek arayüz hacmi | `features/parent-portal` 29 dosya / 6 394 satır · `routes/portal` 14 / 626 · `features/teacher-portal` 12 / 2 797 · `features/messages` 4 / 476 · `routes/messages` 1 / 198 · `features/development` 2 / 345 | `find … \| wc -l` |
| Rol izi (src dosya) | `usePermission` 61 · `UnauthorizedState` 54 · `organization?.role` 39 · `role ===` 28 · `RequireStaff` 21 · `portal/parent` 45 · `portal/teacher` 20 · `invitation` 19 · `RoleBadge` 10 · `isAccounting` 8 · `class_teachers` 10 | `grep -rlE` |
| Menü ağaçları | `YONETICI_KATEGORILER`, `OGRETMEN_KATEGORILER`, `MUHASEBE_KATEGORILER`, `VELI_OGELERI`; yönetici menüsünde `/portal/teacher?sekme=mesajlar\|galeri\|gunluk-akis` ve `/messages` | `components/layout/nav-items.ts` |
| Hızlı eylem dizileri | `YONETICI_` / `OGRETMEN_` / `MUHASEBE_HIZLI_EYLEMLER` + `hizliEylemleriSec(rol, can)` | `components/layout/hizli-eylemler-katalog.ts` |
| Pano | `routes/dashboard.tsx` içinde `isParent` / `isTeacher` / `isOwnerOrAdmin` / `isAccounting` dalları; 11 bileşen (`muhasebeci-bloklari`, `rol-banner`, `yoklama-eylem-karti` …) | `grep`, `ls features/dashboard/components` |
| Ayarlar | 9 sayfa dosyası (hedef 8: `okul/hesaplar.tsx` kalkar; `okul/kampusler` tek kampüste gizli) | `find routes/settings` |
| Yöneticiyi reddeden, YAŞAYACAK işlevler | `log_medication` (`v_role <> 'teacher'`), `create_absence_notice` (`<> 'parent'`), `create_kvkk_request` ve `log_data_export` (`guardians.user_id = auth.uid()`), `set_own_consent` (aynı; yönetici karşılığı `set_consent` var) | `pg_get_functiondef` |
| Yalnız veliye / öğretmene özgü, KALKACAK işlevler | `send_message`, `mark_thread_read`, `unread_summary`, `bulletin_unread_summary`, `mark_bulletin_read`, `mark_announcements_read`, `request_child_contact`, `get_guardian_documents`, `submit_payment_receipt`, `save_development_report`, `publish_development_report`, `get_development_stats` | katalogda rol sabiti taraması (39 işlev rol sabiti taşıyor) |
| Aday tablolar | kalkar: `messages`, `message_threads`, `development_reports`, `announcement_reads`, `bulletin_reads` · dönüşür: `payment_receipts`, `absence_notices`, `class_teachers` (`user_id` kolonu) · yeni: `guardian_meeting_notes` | `pg_tables`, `information_schema.columns` |
| `class_teachers` çağıranlar | `send_message`, `apply_academic_year_rollover`, `current_teacher_child_ids`, `current_teacher_class_ids`, `get_shared_distributions`, `get_rollover_roster`, `import_teachers_to_staff` (7) | katalog |
| Okundu izi tüketicileri | `get_pending_counts`, `analytics_communication`, `analytics_announcements` (+ yukarıdaki 3 işaretleyici) | katalog |
| e2e rol bağımlılığı | yoğun: `davet-giris`, `iletisim`, `saglik-kayit`, `operasyon`, `sube-dagitimi`, `komut-kutusu`, `kayit-belgesi-pdf`, `veli-portal`, `duyuru-analitik`, `muhasebe`, `yeni-menusu`, `veliler`, `yardim-merkezi`, `veri-disa-aktarma`; altyapı `helpers/giris.ts`, `kurulum.ts`, `fikstur-deseni.ts` | spec başına rol sözcüğü sayımı |
| Sunucu programları | `accept-invite` (Y4'te kalkar, K-Y3-2), `manage-payment-receipts` (yöneticiye uyarlanır), `manage-media`, `manage-bulletin-photos`, `manage-staff` (davet kısmı) | `ls supabase/functions` |

Yol haritasındaki "14 rol bağımlı e2e" sayısı Y2 / Y3'te iki spec silindiği için bayattır; gerçek liste yukarıdaki satırdır.

## Karar noktaları (onayda bağlayıcı olur)

Kullanıcı kararı isteyenler (her birinde ilk seçenek önerilendir):

- **K-Y4-1 — Duyurular › "Toplu İletişim — Yakında" sekmesi.** (a) KALKAR: toplu SMS / WhatsApp gönderimi veli kanalıdır,
  veli kanalı ve SMS üründen çıktı (K-YW-8, K-YW-50). (b) Kalır (G98 "Yakında yer tutucuları kalır" kararı sürer).
- **K-Y4-2 — Duyurular › "Analitik" sekmesi ve Raporlar'daki iletişim / okunma bloğu.** (a) KALKAR: okundu izleri kalkınca
  (tasarım §5) gösterecek veri kalmaz; `announcement_reads`, `bulletin_reads` tabloları ve `analytics_announcements` /
  `analytics_communication` okunma bölümleri aynı koşuda düşer. **Düzeltme (kullanıcı kararı 2026-11-22, Y4-5a kartı):**
  yöneticinin gördüğü okundu göstergeleri ve iki analitik işlev Y4-5a'da kalkar; `announcement_reads`, `bulletin_reads`
  ve üç işaretleyici işlev veli portalı onları Y4-9'a dek çağırdığı için Y4-10'da düşer. (b) Sekme kalır, yalnız duyuru sayısı gibi okunmasız
  ölçülerle yeniden kurulur (ek iş, istenmemiş özellik riski).
- **K-Y4-3 — Ön kaydın yerel karşılığı (tasarım §5 "boş form yazdır + Excel içe aktarma"; Y3'ten devir).** (a) Yalnız
  "Boş başvuru formu yazdır" (Kayıt ve Kura › Başvurular'da A4 çıktı) eklenir; başvuruların Excel'den içe aktarılması
  DÜŞER — elle "Başvuru Ekle" var, okul 6 şube. (b) İkisi de yapılır (içe aktarma ≈ +1 koşu: şablon, doğrulama, `import`
  işlevi, pgTAP, e2e). (c) İkisi de düşer.
- **K-Y4-4 — Aşama planı biçimi.** (a) Bu belge aşama düzeyinde onaylanır; her koşunun paket kartı koşu başında yazılıp
  ayrıca onaylanır (11 koşu → 11 kısa onay; kart o günkü kodu ölçer, bayatlamaz). (b) Bütün koşuların paket kartları
  şimdi yazılır, tek onay (Y3'te 1 600 satırlık plan koşular ilerledikçe 30+ yerde bayatladı).

Lider kararları (itiraz yoksa bağlayıcı):

- **K-Y4-5 — Yeni rotalar:** `/daily-flow` (Günlük Akış), `/gallery` (Galeri), `/meeting-notes` (Görüşme Notları),
  `/health?sekme=ilac` (İlaç Kayıtları; `?sekme=` kalıbı mevcut), `/attendance/excuses` (Mazeret Kayıtları). Eski
  `/portal/teacher?sekme=…`, `/portal/parent/*`, `/messages`, `/invite/:token`, `/fees/receipts`,
  `/settings/okul/hesaplar` adresleri `routes/yonlendirme.ts` + `docs/route-redirects.md` ile yönlendirilir.
- **K-Y4-6 — "Kilitli" devri dar tutulur:** `UnauthorizedState` 54 dosyadan toptan silinmez (tasarım §3 son paragraf).
  Y4'te yalnız bileşenin sağlık ekranlarındaki kullanımı "kilitli" metin / simge çeşidini kazanır (koşulu Y6'da disk
  şifrelemesi denetimine bağlanır; o güne dek tetiklenmez) ve CLAUDE.md "4 durum" kuralı değişir. `can()` dalları Y5'e kalır.
- **K-Y4-7 — Sınıf–öğretmen ataması:** `class_teachers`a `staff_member_id` (→ `staff_members`) eklenir, arayüz ve yıl
  devri onu okur / yazar; `user_id` kolonu ve onu okuyan `current_teacher_*` yardımcıları Y5'te birlikte düşer (Y4'te
  yardımcılar değişmeden kalır, yeni atamalarda `user_id` boş olduğundan boş küme döner — öğretmen hesabı zaten kalkıyor).
- **K-Y4-8 — Dekont:** `payment_receipts` tablosu ve kovası "Belge ekle"nin deposu olarak kalır (yönetici yükler, onay
  adımı yok); `submit_payment_receipt` yönetici dalı kazanır ve veli dalı Y4-10'da düşer (Y4-4 kartı F1, 2026-11-22;
  ilk metin "düşer" diyordu), `resolve_payment_receipt` ve `/fees/receipts` kuyruğu kalkar, zil / pano `dekont` satırı
  kalkar.
- **K-Y4-9 — "Hazırlayan" alanı:** Y4 yalnız envanteri çıkarır (Y4-11); kolon / seçim Y5 işidir (yol haritası Y5 (5)).
- **K-Y4-10 — Y3 devirleri:** Hesaplar sayfası kalktığı için "veli rolündeki üyenin boş rol seçicisi" kendiliğinden kapanır;
  `fetchVeliCocuklari` sırasız sorgusu veli portalıyla silinir; düğme karşılaştırıcısına rota-rol kontrol farkı dökümü
  DÜŞER (tek rol kalıyor); E18 şoför adı RLS ve E21 Veliler kalemleri Y4-7 kartında ölçülür.

## Review Focus

1. **Yarım yönlendirme:** eski `/portal/teacher?sekme=…` yer imi, komut kutusu girdisi ya da hızlı eylem ölü sayfaya düşer →
   Y4-6 kabulünde eski adreslerin tamamı için yönlendirme testi + `rg "portal/teacher"` kaynakta 0 (yönlendirme tablosu hariç).
2. **Kapısı açılan işlev rıza kapısını da açar:** `log_medication` yöneticiye açılırken ilaç rızası denetimi düşer →
   Y4-1 pgTAP: rızasız çocukta yönetici de reddedilir (negatif) + rızalıda kaydeder (pozitif).
3. **Sahte yeşil:** veli / öğretmen fikstürü silinince negatif testler boş kümeden geçer → her koşu kabulünde
   `insert into … organization_members` sayımı ve `plan()` farkı gerekçeli; pgTAP rol dosyaları Y5'e dek durur.
4. **Okundu izi sökümü sayaçları bozar:** `get_pending_counts` ve `analytics_*` düşen tabloyu anarsa çalışma anında patlar →
   Y4-10 kabulünde (Y4-5a kararı: tablolar orada düşer) son-gövde taraması (`announcement_reads|bulletin_reads|message`
   çağıran işlev 0) + pano / zil e2e; Y4-5a'da aynı tarama düşen iki analitik işlev için yapılır.
5. **Yıl devri öğretmen atamasını kaybeder:** `apply_academic_year_rollover` yeni yıla `user_id` kopyalıyor →
   Y4-7 pgTAP: devirden sonra yeni yıl sınıfında `staff_member_id` atamaları birebir; `yil-devri` e2e.

---

## Koşular (sıra bağlayıcı; her biri tek commit)

Paket sütunu taslaktır (dosya listesi ve efor kartta kesinleşir). "DB" = veritabanı ve e2e komutlarının sahibi paket.

| Koşu | İş | Paket taslağı | Kabul özeti (kartta komut + beklenen çıktı olur) |
|---|---|---|---|
| **Y4-1 Taşınanlar** | Sağlık › İlaç Kayıtları (liste + "İlaç Kaydı" formu; Öğretmen Odası'ndaki `ilac-sekmesi` buraya); `log_medication` kapısı yöneticiye (rıza kapısı kalır); panoda yoklama eylem kartı + katlanır Finans bölümü (tahsilat özeti, gider kırılımı) yönetici dalında; çocuk detayında "Veri paketi (KVKK)" (`log_data_export` yönetici için) | P1 SQL + pgTAP (DB, `high`) · P2 Sağlık ekranı · P3 pano · P4 çocuk detayı | pozitif / negatif pgTAP; yönetici oturumunda ilaç kaydı e2e; pano blokları vitest; tsc / lint / build |
| **Y4-2 Görüşme Notları** | `guardian_meeting_notes` (çocuk, tarih, kanal, özet, takip günü) + RLS + açık grant + pgTAP; `/meeting-notes` ekranı (liste, ekle, düzenle, sil; dışa aktarma tek menü); "Görüşme Notu Ekle" eylemi; takip günü gelenler "Dikkat Gerektirenler"de | P1 migration + pgTAP + `95_g40` (DB, `high`) · P2 ekran + api · P3 pano / zil / "Yeni" bağlantısı + showcase | tablo 78 → 79; izolasyon pgTAP; 3 durum tarayıcı turu; e2e yeni senaryo |
| **Y4-3 Mazeret + KVKK kayıtları** | "Mazeret Kaydı Ekle" (yönetici girer, tek adımda onaylı; `create_absence_notice` yeniden) + Yoklama › Mazeret Kayıtları; rıza formu yazdır + yönetici kaydı + tarama eki (`set_consent`; `set_own_consent` Y4-10'da düşer — Y4-3 kartı F7 düzeltmesi: veli portalı Y4-9'a dek onu çağırıyor); "KVKK talebi kaydet" (`create_kvkk_request` yönetici için) | P1 SQL + pgTAP (DB, `high`) · P2 mazeret ekranı · P3 KVKK & Onaylar ekranı + yazdırma | pgTAP; mazeret → yoklamada "mazeretli" e2e; rıza formu A4 çıktı görsel turu |
| **Y4-4 Belge ekle** | Aidat satırında "Belge ekle" (`manage-payment-receipts` yönetici yüklemesi); `/fees/receipts` kuyruğu, `resolve_payment_receipt`, zil / pano `dekont` satırı kalkar (K-Y4-8); `submit_payment_receipt` yönetici dalı kazanır, veli dalı Y4-10'da düşer — Y4-4 kartı F1 düzeltmesi: veli portalı Y4-9'a dek onu çağırıyor | P1 SQL + EF + pgTAP (DB, `high`) · P2 aidat arayüzü + yönlendirme | `deno check` 18 program; pgTAP; `aidat-kalemler` / `muhasebe` e2e uyarlanır |
| **Y4-5a Okundu göstergeleri, iki duyuru sekmesi, "Taslak / Hazır"** (Y4-5 ikiye bölündü — kullanıcı kararı 2026-11-22; kart `y4-kartlar/y4-5a-okundu-gostergeleri.md`) | Yöneticinin gördüğü okundu göstergeleri (Günlük Akış sayacı, Veli özeti okuma ölçütleri, Raporlar "İletişim" bloğu) kalkar; `analytics_announcements` / `analytics_communication` düşer; zil sayacından `dekont` çıkar (Y4-4 devri); K-Y4-1 / K-Y4-2 sekmeleri kalkar; "Yayınla" → "Taslak / Hazır" (veritabanı değeri değişmez). Okundu tabloları ve üç işaretleyici Y4-10'a kalır | P1 SQL + pgTAP (DB, `high`) · P2 duyurular + Raporlar bloğu · P3 günlük akış + veli özeti + metinler + yardım | son-gövde taraması 0; görsel tur (iki tema); `duyuru-analitik` e2e silinir, `analitik` uyarlanır |
| **Y4-5b Çıktılar** | Duyuru / günlük akış / günlük rapor ("karne") için A4 yazdır + PDF + metni kopyala; sınıf telefon listesi; galeri "klasöre kaydet"; K-Y4-3 boş başvuru formu | kart koşu başında yazılır | çıktıların görsel turu (iki tema); yeni npm paketi yok |
| **Y4-6 Öğretmen Odası dağıtımı** | `/daily-flow`, `/gallery` rotaları (sekme bileşenleri taşınır); `/portal/teacher` ve `?sekme=` adresleri yönlendirilir; menü, komut kutusu ve hızlı eylem hedefleri yeni rotalara; "Şube Taslakları" sekmesi kalkar | P1 rotalar + yönlendirme · P2 menü / komut kutusu / hızlı eylem hedefleri · P3 e2e (DB) | Review Focus 1; `h1-parite-guard`, `appshell-lazy-guard` sayımları gerekçeli |
| **Y4-7 Sınıf–öğretmen ataması personel kaydına** | K-Y4-7: `staff_member_id` kolonu; `get_rollover_roster`, `apply_academic_year_rollover`, `get_shared_distributions`, `import_teachers_to_staff` yeniden; sınıf detayı / çocuk künyesi ("Sınıf öğretmeni" satırı) / özetler / veri paketi arayüzü; devir sihirbazı. **Düzeltme (kullanıcı kararı 2026-11-23, Y4-7 kartı):** `get_shared_distributions` ve `import_teachers_to_staff` yeniden yazılmadı — `share_distribution`, `distributions.shared_at` ve iki düğmeyle ("Öğretmenlerle paylaş", "Öğretmenleri Personele Aktar") birlikte DÜŞTÜ; devir sihirbazı arayüzü değişmedi | P1 migration + pgTAP (DB, `high`) · P2 sınıflar + personel arayüzü · P3 çocuk künyesi + özetler + veri paketi · P4 yıl devri sihirbazı | Review Focus 5; `class_teachers.user_id` yazan arayüz 0; `yil-devri`, `sube-dagitimi` e2e |
| **Y4-8 Tek kabuk** | Tek menü ağacı (21 öğe), tek pano (12 blok; rol bandı nötr, `muhasebeci-bloklari` / Hızlı Bağlantılar kalkar), tek "Yeni" dizisi (15 eylem, ilk 8 görünür), tek zil listesi, Ayarlar 8 sayfa (kampüs seçici tek kampüste gizli), özet raporları "Personel ve Sınıf Özeti" / "Veli ve Aidat Takibi", yardım kataloğu tek. **Düzeltme (kullanıcı kararı 2026-11-23, Y4-8 kartı):** Y4-8 yalnız kurucu + yönetici görünümünü son hâline getirdi; öğretmen / muhasebe / veli menü ağaçları, eylem dizileri, zil ve pano dalları, `muhasebeci-bloklari`, yardımın üç rol kataloğu ve `okul/hesaplar` (Ayarlar 9 → 8) Y4-9'a kaldı — 9 e2e spec o hesaplarla ve Hesaplar sayfasıyla koşuyor | P1 menü + "Yeni" + komut kutusu · P2 pano + zil · P3 ayarlar + özetler + yardım · P4 e2e + bekçi sayımları (DB) | menü 21 / pano 12 / eylem 15 sayım testleri; `ui:tara` temiz; `yeni-menusu`, `komut-kutusu`, `yardim-merkezi` e2e |
| **Y4-9 Silinenler — arayüz** (ikiye bölündü — kullanıcı kararı 2026-11-24: **Y4-9a** veli portalı + Mesajlar + Gelişim Raporu, kart `y4-kartlar/y4-9a-veli-portali-mesajlar-gelisim.md`; **Y4-9b** öğretmen / muhasebe dalları + davet + giriş kartları + rol rozeti; toplam koşu 13. **Y4-9a KAPANDI 2026-11-24 `a21c86d1`.** Y4-9b de ikiye bölündü — kullanıcı kararı 2026-11-24: **Y4-9b** rol dalları (tek kapı `RequireYonetim`, öğretmen / muhasebe menü-eylem-zil-pano dalları, muhasebe veri yolu, yardım katalogları; kart `y4-kartlar/y4-9b-rol-dallari.md`), **Y4-9c** davet ve giriş (Hesaplar ve Davetler, `/invite/:token`, veli daveti, giriş rol kartları, `RoleBadge`, `accept-invite`, `emails/davet.html`); toplam koşu 14. **Y4-9b KAPANDI 2026-11-24 `0ba98fa1`; Y4-9c KAPANDI 2026-11-29 `c9315336`.** Kullanıcı kararı: yönetim dışı hesap kabuğun dışında tek "Bu hesap türü artık kullanılmıyor" ekranı görür) | `routes/portal/**`, `features/parent-portal`, `features/teacher-portal` kalanı, `features/messages` + `routes/messages`, gelişim raporu ekranları + dışa aktarma bölümü + yardım içeriği, davet arayüzü (`/invite/:token`, `okul/hesaplar.tsx`, onboarding davet adımı, `accept-invite` EF, `emails/davet.html`), `RoleBadge`, giriş rol kartları, `isAccounting` dalları (8 dosya), `RequireStaff` / `RequireNotAccounting`, üç menü ağacı (Y4-8 kartı devri: ağaçlar Y4-9'a dek canlıdır; eylem dizileri, zil ve pano rol dalları, `GRUP_ROLLERI`, yardımın üç rol kataloğu ve `/messages` rotası da burada kalkar) | P1 veli portalı · P2 öğretmen kabuğu + mesajlar + gelişim · P3 davet + rozet + giriş kartları + muhasebe dalları · P4 e2e + bekçiler (DB) | silme listesi `git status` ile birebir; `rg` kalıntı 0 (izinli liste kartta); EF 18 → 17; e2e silinen / uyarlanan liste kartta |
| **Y4-10 Silinenler — veritabanı** (**KOŞULDU 2026-11-30**, lider kabulünden geçti; kart ve koşu kaydı `y4-kartlar/y4-10-silinenler-veritabani.md`. Kapsam kartta daraldı: `search_komut_kutusu` rol kapısı ve `accounting_children_list` Y5'e kaldı; `delete_child_contact` ve `analytics_communication` için iş çıkmadı) | tablolar `messages`, `message_threads`, `development_reports`, `announcement_reads`, `bulletin_reads` (son ikisi Y4-5a kararıyla buraya geldi; üç okundu işaretleyicisi ve `get_pending_counts` veli dalı da burada); veliye / öğretmene özgü 12 işlev ("Ölçülen olgular"); `get_pending_counts`, `role_can`, `search_komut_kutusu`, `delete_child_contact`, `analytics_communication` içindeki ilgili dallar; pgTAP ve `95_g40` listeleri; EF'lerde gelişim / mesaj aksiyonları | P1 migration + pgTAP (DB, `high`) · P2 EF + ortak paket (`permissions.ts` aynası) + bekçiler | son-gövde taraması 0; tablo ve işlev sayımları kartta sabit; `permissions-bekci`, `43_role_can` gerekçeli |
| **Y4-11 "Kilitli" devri, kalıntı bekçisi, belgeler** (ikiye bölündü — kullanıcı kararı 2026-11-30, K-Y4-11: **Y4-11a** bileşen çeşidi + bayat yorum süpürmesi + rol kalıntı bekçisi, kart `y4-kartlar/y4-11a-kilitli-supurme-bekci.md`, **KOŞULDU 2026-11-30**; **Y4-11b** `teknik-mimari.md` §5 / §11, README'ler, "hazırlayan" envanteri, bayat ekran metinleri listesi ve Y4 kapanışı; toplam koşu 15) | K-Y4-6 bileşen çeşidi + showcase; rol kalıntı bekçisi (Y2 / Y3 bekçisi kalıbı, `tests/kalinti-tarama.ts`); bayat yorum süpürmesi; "hazırlayan" envanteri (belge); README'ler + `teknik-mimari.md` §5 / §11 | P1 bileşen + showcase · P2 bekçi (kırmızı-önce) · P3 yorum süpürmesi · P4 belgeler + envanter | bekçi PASS + mutasyon kanıtı; tam vitest / pgTAP / e2e; `satir-atif-bekcisi` üç mod 0 |

**Y4 kapanışı (lider):** CLAUDE.md tek commit — "Her ekranda 4 durum" → "yükleniyor / boş / hata + sağlık ekranlarında
kilitli", "Bu Projeye Özel" rol listesi tek rol; `teknik-mimari.md` §1 Y4 ✅ + §19 satırı; yol haritası §1 / §2 / §6; hafıza;
kullanıcı onayıyla `dev`'e toplu push; Y5 planı girdileri.

Tahmin: 12 koşu (yol haritası 9; Y4-5 2026-11-22'de Y4-5a / Y4-5b olarak bölündü). Y4-4 ve Y4-6 küçük, Y4-8 / Y4-9 büyük koşulardır; kart yazılırken dosya sayısı
4 paketi aşarsa koşu ikiye bölünür ve onay yeniden alınır.

## Silme listesi özeti (birebir dosya listesi ilgili koşu kartında onaya gelir)

- **Arayüz:** `routes/portal/**` (14), `features/parent-portal/**` (29), `features/teacher-portal/**` (12; taşınan sekmeler
  yeni yerlerine geçtikten sonra), `features/messages/**` (4), `routes/messages/index.tsx`, `features/development/**` (2),
  `routes/settings/okul/hesaplar.tsx`, `/invite/:token` sayfası, `/fees/receipts` kuyruğu, `components/ui/role-badge.tsx`,
  `features/auth/giris-rolleri.ts` + `use-giris-rol-kontrolu.ts`, pano `muhasebeci-bloklari.tsx`, K-Y4-1 / K-Y4-2 sekmeleri.
- **Sunucu programı:** `supabase/functions/accept-invite/**`; `emails/davet.html`.
- **Veritabanı:** tablolar `messages`, `message_threads`, `development_reports`, `announcement_reads`, `bulletin_reads`;
  işlevler: mesaj 3, okundu 3, veli-yalnız 4 (`request_child_contact`, `get_guardian_documents`, `submit_payment_receipt`,
  `set_own_consent`), gelişim 3, `resolve_payment_receipt`.
- **Testler:** silinen her dosyanın vitest / pgTAP eşi; e2e `veli-portal`, `davet-giris`, `iletisim` (silinir), öbür rol
  bağımlı spec'ler tek yöneticiye uyarlanır (liste "Ölçülen olgular").
- **Y5'e kalan (silinmez):** `invitations` + davet RPC'leri, 49 veli / öğretmen politikası, `current_teacher_*`,
  `current_guardian_child_ids`, `class_teachers.user_id`, `set_member_status`, `user_locations`.

## Onay

- [x] Plan geneli (koşu listesi, sıra, silme listesi özeti) — 2026-11-17
- [x] K-Y4-1 · K-Y4-2 · K-Y4-3 · K-Y4-4 kullanıcı kararları — dördünde de (a), 2026-11-17
- [x] Lider kararları K-Y4-5 … K-Y4-10 — itirazsız, 2026-11-17
- [ ] Y4-1 paket kartı (`docs/superpowers/plans/y4-kartlar/y4-1-tasinanlar.md`) — onaydan sonra yazılır
