# Dalga 2 — İletişim (Aşama 16, İlkadım klonu) — Tasarım

Tarih: 2026-08-05 · Dal: feat/asama-16 · Üst spec: `2026-08-04-ilkadim-tasarim-donusu-design.md`
(KLON REVİZYONU bölümü bağlayıcı; **görsel kaynak = canlı yayının commit'i `4ff0a4c`**,
`a4ec366~1` yalnız çelişmediğinde). Kapsam: mesajlaşma (veli↔öğretmen) · öğretmen
portalı iskeleti · medya galerisi · eğitim takvimi · Duyurular ekranının İlkadım
şablonuna dönüşümü.

## Kullanıcı kararları (2026-08-05 — bağlayıcı)

1. **Öğretmen portalı iskeleti D2'de** — İlkadım hiyerarşisine birebir sadakat:
   `/portal/teacher` çatısı + 6 alt-sekme çubuğu kurulur; Mesajlar ve Foto/Video
   Galerisi sekmeleri GERÇEK içerikle gelir. `/messages` yalnız yönetici (owner/admin)
   Mesaj Merkezi olur.
2. **Duyurular: 3 sekme gerçek + 2 Yakında** — Pano · Oluştur (hazır şablon kütüphanesi
   + kayıtlı şablonlar DB'de) · İncele/Yazdır birebir klonlanır; Toplu İletişim ve
   Analitik sekmeleri görünür ama "Yakında" (sahte gönderim ÜRETİME GİRMEZ; kanal
   altyapısı gelince gerçeğiyle açılır).
3. **MEB takvimi: statik seed + okula aktar** — MEB 2026-27 resmi listesi org-bağımsız
   referans verisi olarak depoya girer (elle bakım, yılda bir güncelleme); sağ panel
   İlkadım birebir; "okula aktar" gerçek `events` satırı kopyalar; aktarılan kartta
   accent-pill **"MEB" rozeti** (üst spec'in D2'ye bıraktığı rozet kararı budur).
   Dış API/senkron YOK.
4. **Supabase Realtime** — mesajlaşma + okunmamış rozeti canlılığı `postgres_changes`
   ile. Bu, teknik-mimari §2'deki "Realtime/websocket (ihtiyaç kanıtlanmadan)" yasağını
   bilinçli aşan STACK KARARIDIR: §2 revize edilir + §19'a karar satırı yazılır; kanal
   yaşam döngüsü ve RLS×Realtime test kalıbı bu dalgada kurulur.
5. **KVKK×medya: DB kapısı + beyan** — tek-öğrenci hedefli yüklemede
   `children.photo_consent` EF'te DB-kanıtlı denetlenir (rıza yoksa engel); sınıf-geneli
   yüklemede öğretmen zorunlu beyan kutusu işaretler ("karede rızası olmayan öğrenci
   yok ya da yüzler maskelendi") + İlkadım'ın KVKK-maske rozeti korunur; beyan
   `audit_log`'a yazılır.
6. **Veri/yazma-yolu yaklaşımı: iki-tablo + imzalı yükleme** — `message_threads` +
   `messages` (teknik-mimari §7.3'ün öngördüğü model); medya `media_items` meta +
   `class-media` ÖZEL bucket, yükleme EF kapısından; `events` tablosu + MEB listesi
   `packages/shared` sabiti; duyuru şablonları `announcement_templates` tablosu
   (localStorage DEĞİL).

## Keşif özeti (2026-08-05 — üç ajan raporu, olgusal)

- **İlkadım (4ff0a4c):** Mesajlaşma üç ekran — yönetici `MessageCenter` SALT-OKUNUR
  okul-geneli son 100 mesaj; öğretmen `TeacherMessaging` iki sütun (konuşma listesi +
  akış); veli `ParentMessaging` 480px tek sohbet (konuşma anahtarı = öğrenci,
  `conversationId===studentId`; mesaj-başına `readByTeacher/readByParent`). Medya:
  öğretmen yükler (tüm sınıf/tek öğrenci + KVKK checkbox + maske rozeti), veli yalnız
  kendi çocuğunun kapsamındakini görür; foto/video ayrımı KALICI ALANSIZ (uzantı
  sezgiseli). Takvim `CalendarPanel`: 5'li istatistik şeridi, tip filtreleri, etkinlik
  kartları + sağda MEB paneli (kodda sabit 14 kayıt — **DÜZELTME (Görev 15):** keşif
  sayım hatasıydı; kaynak-sadakat hükmüyle kaynaktaki 14 kayıt esas alındı (Görev 10),
  "okula aktar"/"Tümünü Senkronize Et", sahte /api ucu), "Günün Hatırlatıcısı" açılış
  modalı. Duyurular 5 iç sekme
  (Pano/Oluştur/İncele-Yazdır/Toplu İletişim/Analitik); SMS-e-posta-WhatsApp
  TAMAMEN simülasyondu. Veli portalı ALT-SEKMESİZ tek sayfa kart akışı (karne →
  mesaj kartı → galeri kartı → aidat → ... → duyurular → etkinlikler); öğretmen
  portalı 6 ALT-SEKME (Yoklama/Evrak [varsayılan] · Mesajlar · Foto/Video Galerisi ·
  Giriş Kontrol · İlaç Takibi · Gelişim Raporu).
- **Bizim durum:** `/messages` ve `/calendar` YakindaPage stub'ı; `/portal/teacher`
  Yakında; medya rotası hiç yok. `SidebarBadge` HAZIR ama kablosuz (D1 yer ayırdı).
  Realtime emsali SIFIR (tüm veri TanStack Query). Storage kalıpları: org-logos
  (public) · child-photos/report-photos (private, signed 1sa) · documents (en kısıtlı,
  yalnız-EF-yazar). `announcements` tablosu + ekranı çalışır (attachment_urls kolonu
  boşta); veli portalında 8 Yakında mini-kartından üçü (Mesajlar · Foto & Video
  Galerisi · Yaklaşan Etkinlikler) D2'nin borcu. `current_guardian_child_ids()`
  veli-SELECT RLS'lerinin tek ortak dayanağı; veli yazma yolları EF/RPC üzerinden
  (D1 ilkesi). audit_log kapalı katalog (§7.2c); bundle payı ~8 KB (251.85/260).

## D2 kapsamı — altı yapı taşı

### 1. Mesajlaşma omurgası (şema + RPC + Realtime)

- **`message_threads`**: `organization_id` (ilk kolon, not null) · `child_id`
  (FK children; `unique(organization_id, child_id)` — öğrenci başına TEK konuşma,
  İlkadım modeli) · `class_id` · `last_message_at` · `teacher_last_read_at` ·
  `parent_last_read_at` · `created_at`. Thread ilk mesajda RPC içinde otomatik açılır;
  RLS'e yazma açılmaz.
- **`messages`**: `organization_id` · `thread_id` · `sender_user_id` ·
  `sender_role text CHECK ('teacher','parent')` · `body text` (boş olamaz, ≤2000) ·
  `created_at`. Index: `(thread_id, created_at)`.
- **Okundu modeli (belgeli sapma):** İlkadım'ın mesaj-başına boolean'ı yerine
  thread-seviyesi `*_last_read_at` işaretleri — tek satır update, ucuz sayaç
  (`created_at > last_read_at AND sender_role != benimki`).
- **RPC'ler (SECURITY DEFINER, üç-kapı + coalesce fail-closed):**
  - `send_message(p_org, p_child, p_body)` — veli: çocuk `current_guardian_child_ids()`
    içinde; öğretmen: çocuğun şubesi `class_teachers`'ında kendine atanmış; **admin
    YAZAMAZ** (İlkadım salt-okunur). Guard: çocuğun şubesi + şubede en az bir öğretmen
    yoksa `sube_atanmadi` hatası (fail-closed — okuyucusu olmayan konuşma açılmaz).
    Audit: `message.sent`.
  - `mark_thread_read(p_thread)` — çağıranın tarafındaki işareti günceller.
  - `unread_summary(p_org)` — rol-farkında toplam + thread-başına okunmamış sayıları
    (sidebar rozeti + konuşma listesi rozetleri tek sorguda).
- **SELECT RLS:** owner/admin org-tümü; teacher yalnız kendi sınıflarının thread'leri;
  parent yalnız `current_guardian_child_ids()`. (İki tabloda da; messages thread
  üzerinden süzülür.)
- **Realtime:** migration ile `alter publication supabase_realtime add table messages`.
  Tek custom hook `useMessagesRealtime`: org-filtreli `postgres_changes` INSERT
  aboneliği (RLS-farkındalı — abone yalnız SELECT edebildiği satırı alır), olayda
  ilgili query invalidate (açık sohbet + `unread_summary`); subscribe/unsubscribe
  yaşam döngüsü + StrictMode remount emniyeti bu hook'ta.
- **Veli sohbet kartı (`/portal/parent`):** Mesajlar mini-kartının YERİNE (İlkadım
  sırası: karne kartından sonra) — 480px tek sohbet kutusu: gün-gruplu balonlar
  (Bugün/Dün/tam tarih), okundu/gönderildi ikonları, 2000 sayaçlı gönderim formu,
  Realtime canlı. Şube/öğretmen atanmamışsa amber uyarı bandı + gönderim devre dışı
  (**belgeli sapma:** İlkadım'ın "yönetim" fallback'i yerine fail-closed `sube_atanmadi`
  guard'ı — İlkadım'da da yönetimin yanıt yazma ekranı yoktu, konuşma sahipsiz kalırdı).

### 2. Öğretmen portalı iskeleti (`/portal/teacher`)

- İlkadım'ın 6'lı sekme çubuğu birebir (ikon + etiket): Yoklama/Evrak · Mesajlar ·
  Foto/Video Galerisi · Giriş Kontrol · İlaç Takibi · Gelişim Raporu.
- **Mesajlar (GERÇEK):** iki sütun — sol: konuşma listesi (arama, okunmamış rozeti,
  son-mesaj önizleme, `last_message_at` sıralı); sağ: seçili akış (gün-gruplu
  Bugün/Dün/tam tarih; balonlar: kendi mesaj sağda accent, karşı taraf solda nötr
  yüzey; okundu/gönderildi ikonu karşı tarafın `last_read_at`'inden) + gönderim formu
  (Enter=gönder, 2000 karakter sayacı).
- **Foto/Video Galerisi (GERÇEK):** üstte yükleme kartı (dosya + başlık + açıklama +
  hedef radio [tüm sınıf / tek öğrenci-select] + KVKK beyan checkbox'ı [zorunlu] +
  Paylaş; başarı bandı), altta sınıf galerisi grid'i (aspect-video önizleme,
  video/maskeli/özel rozetleri, sil + confirm).
- **Bilinçli sapmalar:** varsayılan sekme **Mesajlar** (İlkadım'da Yoklama'ydı);
  Yoklama/Evrak sekmesi mevcut `/attendance` ekranına yönlendirme kartı (çift kaynak
  yaratılmaz); kalan 3 sekme Yakında içeriği (sonraki dalgalar).
- Rota guard'ı: owner/admin/teacher (RequireStaff altında kalır; veli istisna listesi
  DEĞİŞMEZ — veli her şeye `/portal/parent` içinden ulaşır).

### 3. Medya galerisi (bucket + EF + veli kartı)

- **`media_items`**: `organization_id` · `class_id` · `uploaded_by` · `title` ·
  `description` · `target_child_id` (null = sınıf-geneli) · `storage_path` ·
  `content_type text CHECK ('image','video')` (İlkadım'ın kalıcı-alan eksiği
  düzeltilir) · `kvkk_masked boolean` · `created_at`.
- **`class-media` bucket (ÖZEL):** yol sözleşmesi `{organization_id}/{class_id}/{uuid}.{ext}`.
  İstemciden storage'a doğrudan policy AÇILMAZ (documents emsali) — tüm erişim EF
  üzerinden.
- **`manage-media` EF (service_role; üç-kapı):**
  - `request-upload` — yükleyen çocuğun/sınıfın öğretmeni ya da owner/admin; 10 MB
    sınır + içerik-tipi beyaz listesi (image/jpeg·png·webp, video/mp4·webm);
    tek-öğrenci hedefte `photo_consent` DB-kapısı (yoksa `riza_yok`); sınıf-genelinde
    `declaration=true` zorunlu. Dönüş: imzalı yükleme URL'i + path.
  - `finalize` — nesnenin varlığını doğrular, `media_items` satırını yazar; audit
    `media.uploaded` (beyan alanı dahil).
  - `sign-view` — çağıranın meta-RLS'ten geçen id listesi için 1 saatlik imzalı
    görüntüleme URL map'i (toplu; `target_child_id` gizliliği yol-tabanlı policy ile
    sağlanamadığından imza üretimi meta-doğrulamalı EF'te).
  - `delete` — yükleyen öğretmen veya owner/admin; storage + meta silme; audit
    `media.deleted`.
- **SELECT RLS (media_items):** owner/admin org-tümü; teacher kendi sınıfları; parent
  yalnız çocuğunun sınıfı VE (`target_child_id is null` VEYA kendi çocuğu) — İlkadım
  görünürlük kuralı DB'ye iner.
- **Veli kartı (`/portal/parent`):** Foto & Video Galerisi mini-kartının YERİNE —
  2-3 sütun kare grid + rozetler (video / KVKK-maskeli / "size özel") + odak-tuzaklı
  lightbox (Escape kapatır). Veli yükleyemez/silemez.

### 4. Eğitim Takvimi (`/calendar` + veli etkinlik kartı)

- **`events`**: `organization_id` · `title` · `event_date date` · `type text CHECK
  ('veli_toplantisi','kayit_yenileme','okul_etkinligi','resmi_tatil','diger')` (UI
  etiketleri İlkadım'ın 5 Türkçe adı) · `description` · `location` · `source text
  CHECK ('school','meb') default 'school'` · `meb_key text` ·
  `unique(organization_id, meb_key) where meb_key is not null` · `created_by` ·
  timestamps. SELECT: tüm org üyeleri (veli dahil — okul-geneli veri); INSERT/UPDATE/
  DELETE: owner/admin doğrudan RLS (duyuru emsali, RPC'siz).
- **MEB 2026-27 listesi:** `packages/shared/src/meb-calendar.ts` sabiti (İlkadım'daki
  14 kayıt esas — **DÜZELTME (Görev 15):** keşif sayım hatasıydı; kaynak-sadakat
  hükmüyle kaynaktaki 14 kayıt esas alındı (Görev 10); elle yıllık bakım).
  **`import_meb_event` RPC** (DEFINER, üç-kapı,
  owner/admin): `meb_key` çakışmasında sessiz atlar (idempotent); audit
  `event.meb_imported`. "Tümünü Aktar" = aynı RPC'nin döngüsü (istemci), her satır
  idempotent.
- **Ekran (staff):** 5'li mini istatistik şeridi · arama + tip sekmeleri · sol 2/3
  etkinlik kartları (tarih rozeti, tip renk şeridi, konum, düzenle/sil; `source='meb'`
  kartında accent-pill "MEB" rozeti) · sağ 1/3 MEB paneli (liste + tekli "okula aktar"
  + "Tümünü Aktar" + aktarıldı rozeti) · etkinlik ekle/düzenle modalı (Radix Dialog) ·
  "Günün Hatırlatıcısı" açılış modalı (14 gün penceresi, sessionStorage ile günde bir).
- **Veli kartı:** Yaklaşan Etkinlikler mini-kartının YERİNE — yaklaşan etkinlik
  listesi (tarih rozeti + tip şeridi), duyurular kartının yanındaki İlkadım konumunda.

### 5. Duyurular şablon dönüşümü (3 gerçek + 2 Yakında sekme)

- **`announcement_templates`**: `organization_id` · `name` · `category` · `title` ·
  `body` · `created_by` · timestamps; RLS staff (owner/admin/teacher). 8 hazır şablon
  `packages/shared` sabiti (org-bağımsız, İlkadım kütüphanesi).
- **Ekran sekmeleri (İlkadım şablonu):** **Pano** — 4 istatistik kartı, arama (BASİT
  client filtresi — Fuse.js bağımlılığı ALINMAZ), hedef-tipi filtresi, duyuru kart
  grid'i (tarih + hedef rozeti, özet, İncele/sil). **Oluştur** — 3 sütun: sol hedef
  kitle + antet/imza ayarları + hedef sayacı; sağ hazır şablon kütüphanesi (kategori
  filtreli, tıkla-doldur + üzerine-yazma onayı) ve "Kayıtlı Şablonlarım" (DB; ekle/
  sil). **İncele/Yazdır** — sol A4 antetli + pano baskı önizleme (`window.print` +
  `@media print`). **DÜZELTME (Görev 15):** bu bölümün önceki "sağ hedef listesi"
  ifadesi İÇ TUTARSIZLIKTI — kaynakta (`AnnouncementsPanel`, 4ff0a4c) o panel
  SMS-simülasyon hedef listesiydi, gerçek İncele/Yazdır ekranının parçası DEĞİLDİ;
  ifade kaldırıldı. O panelin kapsadığı işlev zaten aşağıdaki **Toplu İletişim**
  sekmesinin "Yakında" kapsamına ertelendi (Görev 13 hükmü) — gerçekleşen İncele
  sekmesi yalnız A4/pano baskı önizlemesi + Yazdır'dır. **Toplu İletişim** ve
  **Analitik** — sekme görünür, içerik Yakında.
- Mevcut `/announcements` liste+form bu şablona taşınır; tablo/RLS/api DEĞİŞMEZ
  (yalnız templates eklenir). Sekmeler URL-state değil ekran-içi state (İlkadım gibi).

### 6. Menü/rozet kablosu + seed

- **Nav:** "Mesaj Merkezi" öğesine `izin: owner/admin`; `/calendar` staff'a açılır;
  `/portal/teacher` Yakında'dan çıkar. Veli menüsü DEĞİŞMEZ (tek sekme).
- **SidebarBadge kablolanır:** öğretmende "Öğretmen Portalı" nav öğesi, velide tek
  sekmesi — sayı `unread_summary`'den, Realtime olayı invalidate eder. Admin'e nav
  rozeti YOK (İlkadım'da sayaç Mesaj Merkezi başlığındaydı; öyle kalır).
- **Seed (`supabase/seed.sql`):** Papatya'ya atanmış demo öğretmen (yoksa eklenir) ·
  Elif'in thread'i + 3-4 örnek mesaj (okunmuş/okunmamış karışık — rozet görünür) ·
  3 okul etkinliği + 1 MEB aktarımı · 2 kayıtlı duyuru şablonu. Medya seed'i YOK
  (storage dosyası seed'lenemez; e2e gerçek küçük dosya yükler).

## Kapsam dışı (YAGNI / erteleme)

- Push/FCM + `notification_tokens` (İlkadım'ın veli FCM-cihaz kartı D2'de GELMEZ);
  gerçek SMS/e-posta/WhatsApp gönderimi (Toplu İletişim + Analitik sekmeleri Yakında).
- Mesaj silme/düzenleme (İlkadım'da da yoktu) · grup/çoklu-veli mesajlaşması ·
  yazıyor... göstergesi.
- Medya yorum/beğeni · video thumbnail/transcode üretimi (content_type yalnız meta) ·
  görüntü sıkıştırma kütüphanesi.
- Takvimde tekrar eden etkinlik · ICS dışa aktarma · MEB dış-API senkronu.
- Öğretmen portalının kalan 3 sekmesinin içeriği (Giriş Kontrol/İlaç/Gelişim —
  sonraki dalgalar). Fuse.js.

## Kabul ölçütü

1. **Mesaj E2E (Playwright):** öğretmen gönderir → veli portalda görür → yanıtlar →
   öğretmen rozetinde sayı; Realtime ile açık sohbette canlı geliş (iki bağlam).
2. **İzolasyon (pgTAP + e2e duman):** org-B velisi/öğretmeni org-A'nın thread/mesaj/
   medya/etkinlik/şablonuna erişemez; veli başka çocuğun thread'ini ve başka çocuğa
   özel medyayı GÖREMEZ; öğretmen başka sınıfın konuşmasına yazamaz.
3. **Consent kapısı:** rızasız tek-öğrenci hedefli yükleme `riza_yok` ile reddedilir;
   sınıf-geneli beyansız istek reddedilir; beyan audit satırında görünür.
4. **Salt-okunur Mesaj Merkezi:** admin'in `send_message` denemesi reddedilir (pgTAP).
5. **MEB idempotency:** aynı etkinliğin ikinci aktarımı çift kayıt üretmez; aktarılan
   kartta MEB rozeti.
6. **Duyurular:** 3 sekme çalışır (Pano filtreleri, şablon tıkla-doldur, A4/pano
   yazdırma önizlemesi), 2 Yakında sekmesi görünür.
7. **Veli portalı:** Mesajlar/Galeri/Etkinlikler mini-kartları İlkadım konumlarında
   gerçeğe döndü; kalan Yakında mini-kartları yerinde.
8. **Kapılar:** vitest (audit-katalog bekçisi dahil) + pgTAP + Playwright +
   design-guard + `check:bundle` (260 KB) yeşil; iki tema × 4 durum görsel kontrol;
   `/dev/showcase` yeni parçalarla güncel; e2e nav-etiketi taraması (Dalga 0.5 dersi).
9. **Doküman senkronu:** teknik-mimari **§2** (Realtime kararı) · **§7.2c** (4 audit
   anahtarı: `message.sent`, `media.uploaded`, `media.deleted`, `event.meb_imported`) ·
   **§7.3** (messages/message_threads/events "D2'de gerçekleşti") · **§8.5**
   (`class-media` satırı) · **§9.3/§9.7** (yeni bileşenler + rozet kablosu) ·
   **§11.1** (satır 32 Mesajlaşma ✅ D2 + `/calendar` satırı) · **§14.3** (D1 TAMAM +
   D2 satırı) · **§19** (karar satırları: Realtime, thread-seviyesi okundu, MEB
   statik-seed+rozet, consent-beyan, class-media, öğretmen-portal sapmaları,
   veli-gönderim `sube_atanmadi` guard'ı) ·
   `legal/aydinlatma.md` (mesaj içerikleri + sınıf medyası satırları, taslak) ·
   veli KVKK kartı kapsam listesi.
