# Platform Admin Paneli — Alt Proje 3: Destek Modülü (Tasarım)

Tarih: 2026-08-25 · Durum: ONAYLI (kullanıcı, bölüm bölüm) · Görev serisi: G37 önerilir
Seri bağlamı: 4 alt projelik platform paneli serisinin 3.sü (AP1 = G35, AP2 = G36 kapandı —
docs/superpowers/specs/2026-08-25-platform-admin-panel-ap2-design.md; AP4 = denetim +
impersonation sırada).

## 1. Mevcut durum (AP2 sonrası, 2026-08-25)

- Okulun platform sahibine ulaşabileceği tek kanal abonelik talebi
  (`subscription_requests`, AP2). Abonelik dışı konular (sorun, istek, şikayet,
  soru) için hiçbir kanal yok; okul e-posta/telefonla arıyor.
- Okula geri dönen bildirim kanalı yok: AP2 yanıt notu yalnız sayfada görünür.
  Zil (`get_pending_counts` + `notification-bell.tsx`, 60 sn poll) rol dallı jsonb
  sayaç kalıbıyla üç kez genişletildi (G30 Faz 5/A→B→C) — dördüncü genişleme için
  hazır.
- Hazır kalıplar: bayrak-kapılı DEFINER RPC (13 emsal) + `platform-admin` EF
  action haritası + AdminShell (4 nav öğesi) + `platformAdminKeys.root()` kök
  invalidate + AP2 kuyruk ekranı (`/admin/requests`, controlled Tabs filtre) +
  mesajlaşma şeması (`message_threads`/`messages`: `last_message_at`,
  taraf-bazlı `*_last_read_at`, `sender_role`, exists-aynası RLS) + G23 bülten
  fotoğrafı ek kalıbı (private bucket + `request-upload`/`finalize`/`sign-view`
  EF üçlüsü, storage.objects'e istemci policy'si SIFIR).

## 2. Kullanıcı kararları (bu tasarımın sabitleri)

| # | Karar | Seçim |
|---|-------|-------|
| K1 | Kim açar | Kurucu + Yönetici (`org.settings` izni — owner, admin). Öğretmen/muhasebe/veli açamaz, göremez |
| K2 | Biçim | Çok mesajlı yazışma (ticket): açılış mesajı + iki taraflı yanıtlar |
| K3 | Yaşam döngüsü | 3 durum `open` → `answered` → (okul yanıtlarsa) `open` … → `closed`; iki taraf da kapatabilir; **yeniden açma YOK** (kapalıysa yeni talep) |
| K4 | Sınıflandırma | Kategori (`problem` / `request` / `complaint` / `question`) + öncelik (`low` / `normal` / `high`) okul seçer; platform önceliği değiştirebilir |
| K5 | Ek | Talep başına **1 görsel** (png/jpg, ≤ 2 MB), açılışta ya da sonradan; silme/değiştirme YOK |
| K6 | Bildirim | Uygulama-içi zil (okul) + panel sayacı/okunmamış işareti (platform); e-posta YOK |

Yaklaşım: **A — iki tablo + AP2 kalıbı** (ticket + mesaj tabloları; mevcut
`message_threads`'e sığdırma REDDEDİLDİ — o yapı öğretmen↔veli, org-içi; platform
tarafının org'u yok).

## 3. Veri modeli

### 3.1 `support_tickets`

- `id uuid pk` · `organization_id uuid not null` (İLK kolon, organizations FK) ·
  `opened_by uuid not null` (auth.users FK) · `category text not null`
  CHECK (`problem|request|complaint|question`) · `priority text not null default 'normal'`
  CHECK (`low|normal|high`) · `title text not null` CHECK (1–120 karakter) ·
  `status text not null default 'open'` CHECK (`open|answered|closed`) ·
  `last_message_at timestamptz not null default now()` ·
  `school_last_read_at timestamptz null` · `platform_last_read_at timestamptz null` ·
  `closed_at timestamptz null` · `closed_by uuid null` · `closed_by_side text null`
  CHECK (`school|platform`) · `attachment_path text null` ·
  `attachment_content_type text null` CHECK (`image/png|image/jpeg`) ·
  `attachment_size integer null` CHECK (≤ 2097152) · `created_at timestamptz not null default now()`
- CHECK: `closed_at`, `closed_by`, `closed_by_side` üçü hep null ya hep dolu;
  `attachment_path`, `attachment_content_type`, `attachment_size` üçü hep null ya hep dolu.
- İndeks: `(organization_id, status)` · `(status, priority, last_message_at)` (panel kuyruğu).
- Açılış açıklaması ayrı kolon DEĞİL — ilk `support_messages` satırıdır (tek gövde kaynağı).

### 3.2 `support_messages`

- `id uuid pk` · `organization_id uuid not null` (İLK kolon) · `ticket_id uuid not null`
  (support_tickets FK, on delete cascade) · `sender_user_id uuid not null` ·
  `sender_side text not null` CHECK (`school|platform`) · `body text not null`
  CHECK (1–4000 karakter) · `created_at timestamptz not null default now()`
- İndeks: `(ticket_id, created_at)`.

### 3.3 Erişim

- İki tabloda RLS AÇIK + `revoke all from public, anon, authenticated` +
  `mfa_aal2_kapisi` RESTRICTIVE + negatif izolasyon pgTAP'ı (yeni-tablo değişmezi).
- SELECT: `support_tickets` → `role_can(coalesce(current_role(organization_id),''),'org.settings')`;
  `support_messages` → exists-aynası (mesajın ticket'ı görülebiliyorsa mesaj görülür).
- INSERT/UPDATE/DELETE grant'ı YOK — tüm yazma DEFINER RPC'lerden.
- Platform admin'in iki tabloya DOĞRUDAN SELECT'i YOK (`is_platform_admin` hiçbir
  policy'de geçmez) — tek yol bayrak-kapılı DEFINER RPC. pgTAP: platform-admin
  rolünde doğrudan `select count(*)` = 0.

### 3.4 Bucket `support-attachments`

- Private; `file_size_limit` 2097152; `allowed_mime_types` `{image/png,image/jpeg}`
  (G27 bucket-MIME kalıbı). storage.objects'e istemci policy'si SIFIR — tüm
  erişim `manage-support` EF'in service client'ından imzalı URL ile.
- Yol: `{organization_id}/{ticket_id}.{png|jpg}`. Talep başına tek nesne (K5).

### 3.5 Audit (katalog-ÖNCE: `audit-actions.ts` + `audit-etiketleri.ts` exhaustive Record)

| Aksiyon | Diff içeriği |
|---------|--------------|
| `support_ticket.opened` | `category`, `priority` |
| `support_ticket.replied` | `ticket_id`, `sender_side` |
| `support_ticket.closed` | `closed_by_side` |
| `support_ticket.priority_changed` | `eski`, `yeni` |
| `support_ticket.attachment_uploaded` | `content_type`, `size` |

Başlık, gövde, dosya yolu diff'e ASLA yazılmaz (KVKK veri minimizasyonu — AP2 not
kuralının aynısı). Enum değerleri koda İngilizce, etikete label map (değişmez kural).

## 4. RPC katmanı

Hepsi SECURITY DEFINER + `set search_path = public` + revoke/grant + audit + pgTAP
(prosecdef/search_path/`function_privs_are`/anon 42501 iddiaları BAŞTAN dahil — G36
dersi: silinen dosyayla grant iddiaları kaybolmasın).

### 4.1 Okul tarafı (kapı: `role_can(coalesce(current_role(v_org),''),'org.settings')`; abonelik kapısı YOK — süresi bitmiş okul da destek açabilir)

Kapı sırası her RPC'de: `bulunamadi` (ticket yok VEYA org'u çağıranın org'u değil —
ikisi de aynı hata: varlık sızıntısı yok) → `yetkisiz` (rol) → `gecersiz_durum`.

1. `open_support_ticket(p_org uuid, p_category text, p_priority text, p_title text, p_body text) returns uuid`
   — girdi doğrulama (katalog + uzunluk); org başına en fazla **20** açık
   (`status <> 'closed'`) talep, aşımda `limit_asildi`; ticket + ilk mesaj
   (`sender_side='school'`) aynı transaction; audit `opened`.
2. `reply_support_ticket(p_ticket_id uuid, p_body text) returns uuid` — kapalıysa
   `gecersiz_durum`; mesaj ekler, `status → 'open'`, `last_message_at = now()`,
   `school_last_read_at = now()`; audit `replied`.
3. `close_support_ticket(p_ticket_id uuid) returns void` — zaten kapalıysa
   `gecersiz_durum`; `closed_*` üçlüsü dolar (`closed_by_side='school'`); audit `closed`.
4. `mark_support_ticket_read(p_ticket_id uuid) returns void` — `school_last_read_at = now()`; audit YOK.
5. `finalize_support_attachment_row(p_actor uuid, p_ticket_id uuid, p_path text, p_content_type text, p_size integer) returns void`
   — **yalnız `service_role`** EXECUTE (authenticated 42501); ticket açık ve eksiz
   değilse `gecersiz_durum`; üçlüyü yazar + audit `attachment_uploaded`
   (`actor_id = p_actor` — EF'in JWT'den doğruladığı kullanıcı). Yalnız
   `manage-support` EF `finalize` çağırır.

### 4.2 Panel tarafı (koşulsuz ilk satır: `if coalesce((select p.is_platform_admin from profiles p where p.id = auth.uid()), false) <> true then raise exception 'yetkisiz'; end if;`)

6. `admin_list_support_tickets(p_status text default null) returns table` — kolonlar:
   `id, organization_id, organization_name, category, priority, title, status,
   last_message_at, created_at, has_attachment, okunmamis` (okunmamis =
   `last_message_at > coalesce(platform_last_read_at,'epoch')`). Filtre: `null` =
   tümü; `'acik'` = open+answered; `'closed'`. Sıra: `priority` high→normal→low,
   sonra `last_message_at asc` (en eski önce). Limit 200 (AP2 borcu "sayfalama"
   burada üst sınırla karşılanır; aşım dönemi için yeterli).
7. `admin_get_support_ticket(p_ticket_id uuid) returns jsonb` — ticket meta
   (ek: yalnız `has_attachment`, `attachment_content_type`, `attachment_size`;
   **yol dönmez**) + `messages[]` (id, sender_side, body, created_at) + okul adı.
   Yok → `bulunamadi`.
8. `admin_reply_support_ticket(p_ticket_id uuid, p_body text) returns uuid` —
   kapalıysa `gecersiz_durum`; mesaj (`sender_side='platform'`), `status → 'answered'`,
   `last_message_at = now()`, `platform_last_read_at = now()`; audit `replied`.
9. `admin_close_support_ticket(p_ticket_id uuid) returns void` — `closed_by_side='platform'`; audit `closed`.
10. `admin_set_support_priority(p_ticket_id uuid, p_priority text) returns void` —
    katalog dışı → `gecersiz_girdi`; aynı değer → no-op (audit yok); audit `priority_changed`.
11. `admin_mark_support_ticket_read(p_ticket_id uuid) returns void` — audit YOK.

### 4.3 Güncellenen mevcut fonksiyonlar (CREATE OR REPLACE)

- `admin_dashboard_stats` → `+ acik_destek` (status in open, answered).
- `admin_list_org_audit` → aksiyon listesine 5 yeni `support_ticket.*` eklenir.
- `get_pending_counts` → owner/admin dalına `destek_yaniti` (org'un
  `status='answered' AND last_message_at > coalesce(school_last_read_at,'epoch')`
  ticket sayısı). ÜÇ KAPI + rol dalı kalıbı AYNEN.

### 4.4 Hata literalleri

`yetkisiz` · `gecersiz_girdi` · `bulunamadi` · `gecersiz_durum` (YENİ — kapalı
talebe yazma/kapama) · `limit_asildi` (YENİ — 20 açık talep sınırı). EF haritası:
`gecersiz_durum: 409`.

## 5. Edge Function katmanı

### 5.1 `manage-support` (YENİ; `manage-bulletin-photos` iskeleti AYNEN: verify_jwt, CORS sarmalayıcı, service client)

| action | Kapı | İş |
|--------|------|----|
| `request-upload` | oturum + `org.settings` + ticket açık + ek yok | `createSignedUploadUrl` (`{org}/{ticket}.{ext}`; content-type png/jpeg) → istemci PUT |
| `finalize` | aynı kapı | nesneyi indirir, magic-bytes (PNG `89 50 4E 47` / JPEG `FF D8 FF`) + boyut ≤ 2097152 doğrular; tutmazsa nesneyi siler + `gecersiz_girdi`; geçerse `finalize_support_attachment_row` |
| `sign-view` | oturum + (ticket'ın org üyesi `org.settings` **VEYA** `profiles.is_platform_admin`) | `createSignedUrl(path, 3600)` |

Ek silme action'ı YOK (K5). Çift-katman: EF kapıyı kendi kontrol eder, RPC yine
kendi kapısını uygular.

### 5.2 `platform-admin` (+6 action)

`list_tickets` (p_status) · `get_ticket` (p_ticket_id) · `reply_ticket` (p_ticket_id,
p_body) · `close_ticket` · `set_priority` (p_priority) · `mark_ticket_read`.
Dashboard yanıtına `acikDestek`. `ERROR_STATUS` + `gecersiz_durum: 409`.

Okul RPC'leri istemciden doğrudan `supabase.rpc` ile çağrılır (AP2
`create_subscription_request` emsali); `limit_asildi`/`gecersiz_durum`
`features/support/messages.ts`'te eşlenir.

## 6. Okul tarafı

**Konum:** Ayarlar altında yeni sekme **"Destek"** (`settings-tabs.tsx`, izin
`org.settings`; Devamsızlık'tan sonra, Ön kayıt'tan önce) → `/settings/support` +
`/settings/support/:id`. `guards.tsx` `SUBSCRIPTION_EXEMPT_PATHS`'e iki yol da eklenir
(`:id` için prefix eşleşmesi — liste bugün `includes` ile tam eşleşiyor; `startsWith`
dalı eklenir ve `guards.test.tsx` kanıtlar). `ayar-dizini.ts`'e kayıt (`cipa:
'ayar-destek'`, izin `org.settings`).

**Liste (`/settings/support`):** `last_message_at desc`; filtre Açık (open+answered,
varsayılan) / Kapalı / Tümü (AP2 controlled Tabs kalıbı; **`aria-controls` bu kez
panel id'siyle bağlanır — AP2 borcu**). Satır: başlık (detaya Link) · kategori
**accent pill** (kimlik) · öncelik (küçük metin etiketi — Badge DEĞİL) · durum
**Badge** (`open`=info "Açık" · `answered`=warning "Yanıt geldi" · `closed`=neutral
"Kapalı") · son mesaj tarihi · okunmamış nokta (`answered` ve
`last_message_at > school_last_read_at`). Boş: "Henüz destek talebin yok — sorun,
istek ya da şikayetini buradan ilet." Düğme **"Yeni destek talebi"** → diyalog:
kategori Select · öncelik Select (varsayılan Normal) · başlık Input (120) ·
açıklama Textarea (4000) · isteğe bağlı görsel (`components/ui/file-trigger.tsx`
`FileTrigger accept="image/png,image/jpeg"`; istemci 2 MB + tür ön-kontrolü).
Gönder: `open_support_ticket` → ek varsa `request-upload` → PUT → `finalize`. Ek
adımı düşerse talep açık kalır + toast "Ek yüklenemedi — talep detayından tekrar
deneyebilirsin" → detaya yönlendir. `limit_asildi` → "En fazla 20 açık talebin
olabilir; önce birini kapat."

**Detay (`/settings/support/:id`):** üst kart: başlık · kategori pili · öncelik ·
durum Badge · tarih · ek varsa küçük önizleme (`sign-view` imzalı URL `<img>`,
tıklayınca yeni sekme) · ek yoksa VE talep açıksa "Ek yükle" (`FileTrigger`).
Yazışma: mesajlar `created_at asc`; okul mesajları sağda (`bg-natural-cream`),
platform mesajları solda (`bg-accent-purple-bg text-accent-purple` — platform
kimliği, AdminShell piliyle aynı dil); gönderen etiketi "Siz" / "Destek ekibi" +
saat. Alt: yanıt Textarea + "Gönder" (`reply_support_ticket`); kapalıysa yerine
"Bu talep kapatıldı — yeni talep açabilirsin" notu. Başlık aksiyonu **"Talebi
kapat"** (ConfirmDialog; kapalıysa gizli). Ekran açılınca `mark_support_ticket_read`
(mutation, sonra zil anahtarı invalidate); detay sorgusu `refetchInterval: 30_000`
(Realtime YOK — bilinçli). Veri: kendi org'una RLS-SELECT (liste + detay RPC
gerekmez).

**Zil:** `satirTanimlariniOlustur` owner/admin dalına
`{ anahtar: 'destek_yaniti', etiket: s.destekYaniti, href: '/settings/support' }`;
`PendingCounts` tipi genişler; sidebar nav rozeti YOK (K6).

**Sorgu anahtarları:** `supportKeys.root(orgId) = ['support', orgId]` → `.list(orgId,
filtre)` / `.detail(orgId, id)`; her mutation `root` invalidate + zil anahtarı.

4 durum (yükleniyor/boş/hata/yetkisiz) + iki tema + `features/support/messages.ts`
sözlüğü; ham metin yok.

## 7. Panel tarafı

**Nav:** AdminShell 5. öğe **"Destek"** (`LifeBuoy`, lucide-react) → `/admin/support`.
Dashboard: Stat **"Açık destek talebi"** (`acikDestek`) + "Talepleri gör" Link (AP2
`bekleyenTalep` kartı kalıbı).

**Kuyruk (`/admin/support`):** controlled Tabs Açık (varsayılan) / Kapalı / Tümü
(`aria-controls` bağlı). Satır: okul adı (Link `/admin/organizations/:orgId`) ·
başlık (Link detay) · kategori accent pill · öncelik pili (accent — `high` →
`accent-orange`, `normal`/`low` → nötr metin; Badge DEĞİL) · durum Badge
(`open`=warning "Yanıt bekliyor" · `answered`=info "Yanıtlandı" · `closed`=neutral
"Kapalı") · son mesaj tarihi · okunmamış nokta (`okunmamis`). Sıra RPC'den. Boş:
"Açık destek talebi yok."

**Detay (`/admin/support/:id`):** üst kart: başlık · okul adı (Link) · kategori ·
öncelik **Select** (`set_priority`, değişince anında kaydet + toast) · durum Badge ·
ek önizleme (`sign-view`, platform dalı) · **"Talebi kapat"** (ConfirmDialog).
Yazışma aynası: platform mesajları sağda mor, okul mesajları solda nötr; etiket
"Siz" / "Okul". Alt: yanıt Textarea + **"Yanıtla"** (`reply_ticket` → answered);
kapalıysa gizli. Açılınca `mark_ticket_read`; `refetchInterval: 30_000`. Okul detay
ekranına destek sekmesi **EKLENMEZ** (YAGNI; AP4 adayı).

**API:** `features/platform-admin/api.ts` +6 fonksiyon + `AdminSupportTicketRow` /
`AdminSupportTicketDetail` tipleri; `platformAdminKeys.support(filtre)` /
`.supportTicket(id)`; `DashboardStats.acikDestek`; kök invalidate
`platformAdminKeys.root()`. `messages.ts` `destek` sözlüğü + `kabuk.destek` +
`stat.acikDestek`. Admin rotaları lazy (bundle bütçesi).

## 8. Test planı ve kapanış ölçütleri

- **pgTAP `89_g37_destek.sql`:** iki tablo yapısı (kolon/CHECK/FK/indeks/RLS
  açık/policy adları) · negatif izolasyon (A okulu B'nin ticket ve mesajını göremez;
  teacher/accounting/parent 0 satır) · platform-admin doğrudan SELECT = 0 ·
  `open` (rolsüz `yetkisiz`; 21. açık talepte `limit_asildi`; ilk mesaj oluşur;
  audit `opened` diff yalnız category+priority) · `reply` (kapalı →
  `gecersiz_durum`; answered→open; `last_message_at` ilerler) · `close` iki taraf +
  ikinci kapama `gecersiz_durum` · `mark_read` · `finalize_support_attachment_row`
  authenticated 42501, service_role başarı, ikinci ek `gecersiz_durum` · admin
  list sıra (high önce, sonra en eski) + `okunmamis` + filtre · `get_ticket` yolu
  DÖNMEZ · admin reply → answered · `set_priority` audit eski/yeni + aynı değer
  audit yok · `get_pending_counts.destek_yaniti` (answered+okunmamış = 1, okuyunca
  0) · `admin_dashboard_stats.acik_destek` · anon 42501 tüm RPC'ler ·
  `function_privs_are` · prosecdef + search_path. `87:74` benzeri fikstür
  senkronları dahil.
- **vitest:** okul liste (4 durum, filtre, okunmamış nokta) · yeni-talep diyaloğu
  (doğrulama, `limit_asildi` mesajı, ek akışı `open→request-upload→PUT→finalize`
  mock sırası, ek düşerse yönlendirme) · detay (yanıt, kapat, kapalı notu, ek
  yükle görünürlüğü, `mark_read` çağrısı) · zil satırı `destek_yaniti` · guards
  muafiyeti `/settings/support/:id` · settings-tabs sekme görünürlüğü (owner/admin
  evet, teacher hayır) · ayar-dizini kaydı · panel kuyruk (filtre, sıra, okunmamış,
  `aria-controls`) · panel detay (yanıt, öncelik Select, kapat) · dashboard kartı ·
  audit-etiketleri exhaustive · roller bekçisi / design-guard / literal sayaç
  otomatik.
- **EF dumanı (yerel DB):** `manage-support` 3 action (geçersiz magic-bytes
  reddi dahil) + `platform-admin` 6 action.
- **İki-tema canlı tur:** okul açar (ekli) → panelde okunmamış + yanıt → okulda
  zil `destek_yaniti` + "Yanıt geldi" → okul yanıtlar → panel kapatır → okulda
  "Kapalı" + yanıt kutusu gizli.
- **Bütçe:** entry bundle ≤ 260 KB (bugün 228.38); migration damgaları
  `20260828140000` SONRASI; rollback yorumları.
- **Süreç:** dev dalı, görev başına commit, push YOK (kullanıcı kararı: AP3
  bitince topluca push değerlendirilecek — AP1 21 + AP2 12 commit bekliyor).

## 9. AP2 borçlarından bu plana alınanlar

- `admin_resolve_subscription_request`: zaten-sonuçlanmış satır → `cakisma`
  (bugün `gecersiz_girdi`); pgTAP 88 iddiası güncellenir.
- `fetchAdminSubscriptionRequests(status)` parametre tipi
  `SubscriptionRequestStatus | null`'a daraltılır.
- `/admin/requests` Tabs `aria-controls` panel bağı (yeni `/admin/support` ile
  aynı kalıp, ikisine birden).

Kalan AP2 borçları (satirEtiketi erişilebilir ad, plans anahtarı tek kaynak,
zaten_var onError invalidate, 87:74 fikstürü, rollback prose-pointer) AP4'e devreder.

## 10. Kapsam DIŞI (bilinçli)

- Ek silme/değiştirme, çoklu ek, görsel dışı dosya.
- Kapalı talebi yeniden açma (K3).
- E-posta/SMS bildirimi (K6); Realtime.
- Atama, SLA, etiket, iç not, şablon yanıt.
- Impersonation ("okul olarak gör") ve platform denetim ekranı → AP4
  (teknik-mimari.md §5.4 `support_sessions` tasarımı bağlayıcı kalır).
- Okul detayında (`/admin/organizations/:id`) destek sekmesi → AP4 adayı.
