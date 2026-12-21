# Platform Admin Paneli — Alt Proje 2: Abonelik Talep Merkezi (Tasarım)

Tarih: 2026-08-25 · Durum: ONAYLI (kullanıcı, bölüm bölüm) · Görev serisi: G36 önerilir
Seri bağlamı: 4 alt projelik platform paneli serisinin 2.si (AP1 kapandı —
docs/superpowers/specs/2026-08-24-platform-admin-panel-ap1-design.md §0).

## 1. Mevcut durum (AP1 sonrası, 2026-08-25)

- Okulun tek sinyali `request_subscription_upgrade` RPC'si: audit_log'a
  `subscription.upgrade_requested` satırı yazar, BAŞKA HİÇBİR ŞEY yapmaz.
  İçerik yok, durum yok, okula geri dönüş yok; 24 saat tekrar-engeli yalnız
  istemci state'inde.
- AP1 dashboard'unda "Son 30 Gün Yükseltme Talebi" kartı bu audit satırlarından
  türetilir (bilinçli geçici model — "işlendi bilgisi tutmaz" ipucuyla);
  `admin_list_organizations`'ın `upgrade_requested` rozeti de audit-türevidir.
- AP1 temeli hazır: AdminShell + platformAdminKeys.root() invalidate kalıbı +
  ExtendSubscriptionDialog/ChangePlanDialog yeniden kullanılabilir diyaloglar +
  bayrak-kapılı DEFINER RPC kalıbı (10 emsal) + platform-admin EF.

## 2. Kullanıcı kararları (bu tasarımın sabitleri)

| # | Karar | Seçim |
|---|-------|-------|
| K1 | Talep kapsamı | GENEL abonelik talebi: `upgrade` / `extend` / `downgrade` / `cancel` (destek/şikayet AP3'te — burada yalnız abonelik işlemleri) |
| K2 | Talep içeriği | Tür + hedef paket (yalnız upgrade/downgrade'de) + isteğe bağlı kısa not |
| K3 | Yaşam döngüsü | 3 durum: `pending` → `resolved` / `rejected`; platform admin'in YANIT NOTU okula görünür |
| K4 | Tekrar kuralı | Org başına en fazla BİR `pending` talep — DB seviyesinde (kısmi unique index), sunucu `zaten_var` hatası |
| K5 | AP2 açılış görevi | Okul DETAY ekranına Askıya Al / Aktif Et eklenir (G35 kapanış kararı) |

## 3. Veri modeli

**Yeni tablo `subscription_requests`** (AP2'nin tek yeni tablosu):

- `id uuid pk` · `organization_id uuid not null` (İLK kolon, organizations FK) ·
  `requested_by uuid not null` (auth.users FK) · `type text not null`
  CHECK (`upgrade|extend|downgrade|cancel`) · `target_plan_code text null`
  (plans FK; yalnız upgrade/downgrade'de dolu — CHECK ile zorlanır) ·
  `note text null` (okul notu) · `status text not null default 'pending'`
  CHECK (`pending|resolved|rejected`) · `resolution_note text null` (okula
  görünür yanıt) · `resolved_by uuid null` · `resolved_at timestamptz null` ·
  `created_at timestamptz not null default now()`
- Kısmi unique index: `(organization_id) where status = 'pending'` (K4 —
  subscriptions'daki kanıtlanmış kalıp; yarışta unique_violation → `zaten_var`)
- RLS AÇIK + üçlü revoke + mfa_aal2_kapisi RESTRICTIVE (yeni-tablo değişmezi);
  negatif izolasyon pgTAP'ı zorunlu.
- RLS SELECT: yalnız kendi org'unun yetkili rolü (bugünkü abonelik yetkisi —
  role_can('org.subscription'), owner). INSERT/UPDATE/DELETE grant'ı YOK —
  tüm yazma DEFINER RPC'lerden.
- Platform admin'in tabloya DOĞRUDAN SELECT'i YOK (izolasyon sözleşmesi aynen) —
  tek yol bayrak-kapılı DEFINER RPC.

**Enum değerleri koda İngilizce, etikete label map** (değişmez kural).

## 4. RPC katmanı (3 yeni + 1 emeklilik + 2 güncelleme)

Hepsi mevcut kalıp: SECURITY DEFINER + set search_path=public + revoke/grant +
audit + pgTAP (search_path/prosecdef iddiaları BAŞTAN dahil — G35 dersi).

1. `create_subscription_request(p_org, p_type, p_target_plan_code, p_note)` —
   okul tarafı. Kapılar: rol (role_can('org.subscription')) + girdi doğrulama
   (tür kataloğu; target yalnız upgrade/downgrade'de ve aktif plans kaydı;
   not uzunluk sınırı). Abonelik-süresi-bitmiş org da açabilir (mevcut bilinçli
   karar korunur — abonelik_yok kapısı YOK). Bekleyen varken `zaten_var`.
   Audit: `subscription_request.created` (diff: tür + hedef paket; not YAZILMAZ —
   veri minimizasyonu).
2. `admin_list_subscription_requests(p_status default null)` — bayrak kapılı;
   durum filtresi (null = tümü); okul adı + tür + hedef paket + okul notu +
   tarihler + durum + yanıt notu döner (talep içeriği kişisel veri değil).
3. `admin_resolve_subscription_request(p_request_id, p_status, p_resolution_note)` —
   bayrak kapılı; yalnız `pending` satır `resolved|rejected` yapılabilir
   (değilse `bulunamadi`/`gecersiz_girdi`); resolved_by/resolved_at damgalanır.
   Audit: `subscription_request.resolved` (diff: yeni durum + talep id; yanıt
   notu YAZILMAZ).
4. `request_subscription_upgrade` EMEKLİ: UI yeni akışa geçer, fonksiyon yeni
   migration'da DROP edilir (tek tüketicisi UI idi). `subscription.upgrade_requested`
   audit aksiyonu katalogda KALIR (tarihî kayıtlar okunabilir kalmalı).
5. `admin_dashboard_stats` güncellenir: `talep_30g` alanı KALDIRILIR, yerine
   `bekleyen_talep` (gerçek pending count) gelir. Dashboard kartı "Bekleyen
   Talep" olur; "işlendi bilgisi tutmaz" ipucu KALKAR (artık tutuyor).
6. `admin_list_organizations` güncellenir: `upgrade_requested` audit-türevi
   bayrak → `subscription_requests`'te pending-var bayrağına döner (ad ve tip
   korunur — istemci sözleşmesi kırılmaz).

Audit kataloğu (katalog-ÖNCE disiplini): `subscription_request.created` +
`subscription_request.resolved` audit-actions.ts'e eklenir (+ audit-etiketleri.ts
Record<AuditAction,string> zorunlu etiketleri — G35 Görev 2 dersi).

## 5. Okul tarafı (`/settings/subscription` genişler — yeni rota YOK)

- "Yükseltmek istiyorum" düğmesi → **"Abonelik talebi oluştur"** diyaloğu:
  tür Select (4 tür, label map) + hedef paket Select (yalnız upgrade/downgrade'de
  görünür; katalogdan, mevcut paket hariç) + isteğe bağlı not.
- **Talep durumu + geçmişi kartı**: bekleyen talep varsa düğme kapalı +
  "Bekleyen talebiniz var" kartı (tür + tarih + durum rozeti). Geçmiş listesi:
  tür · tarih · durum Badge · yanıt notu (K3). Veri: kendi org'una RLS-SELECT
  (RPC gerekmez — okuma kendi satırları).
- Yetki bugünkü gibi (org.subscription — owner). Süresi bitmiş org talep
  açabilir (muaf-rota + RPC'de abonelik kapısı yok).
- 4 durum + iki tema + messages.ts; `zaten_var` hata eşlemesi.
- Kapsam dışı (bilinçli): okula anlık bildirim (zil/e-posta) YOK — yanıt
  sayfada görünür; bildirim kanalları AP3'te toplu ele alınır.

## 6. Panel tarafı

### `/admin/requests` — "Talepler" (AdminShell menüsüne 4. öğe)
- Kuyruk listesi; varsayılan filtre **Bekleyen** (+ Sonuçlanan / Reddedilen /
  Tümü). Satır: okul adı (detaya link) · tür etiketi (kimlik → accent pill) ·
  hedef paket · okul notu · tarih.
- **"Uygula ve sonuçlandır" akışı** (tek tıkla):
  - upgrade/downgrade → mevcut ChangePlanDialog, HEDEF PAKET ÖNCEDEN SEÇİLİ
  - extend → mevcut ExtendSubscriptionDialog
  - işlem başarısında sonuçlandırma diyaloğu OTOMATİK açılır (yanıt notu →
    resolved). İki işlem tek akışta ama iki ayrı audit satırı.
  - cancel: otomatik işlem YOK (iptal elle yönetilir) — yalnız Sonuçlandır/Reddet.
- **Reddet**: yanıt notu diyaloğu (not okula görünür).
- Invalidate: platformAdminKeys.root() kalıbı (AP1 kararı aynen).

### Dashboard + liste bağlantıları
- "Son 30 Gün Talep" kartı → **"Bekleyen Talep"** (gerçek sayaç) + karttan
  /admin/requests'e geçiş; bekleyen-işler vaadi (AP1 spec §6) yerine gelir.
- Okul listesindeki talep rozeti gerçek pending bayrağına bağlanır.

### K5 — Okul detayına Askıya Al / Aktif Et
- /admin/organizations/:id başlık aksiyonlarına eklenir; listeyle AYNI
  ConfirmDialog kalıbı + kök invalidate.

## 7. Test planı ve kapanış ölçütleri

- pgTAP yeni dosya (88): tablo izolasyon negatifleri (komşu org talebi göremez;
  parent/teacher göremez) + RLS yapısı + 3 RPC (bayraksız/rolsüz negatifler +
  davranış + tek-pending unique kanıtı + resolve durum-makinesi + audit
  satırları) + 3 yeni/güncellenen fonksiyonun search_path/prosecdef iddiaları.
- vitest: settings/subscription genişlemesi (diyalog + kart + zaten_var) +
  /admin/requests (4 durum + filtre + uygula-ve-sonuçlandır + reddet) +
  detay Askıya Al + dashboard kart değişimi + messages; bekçiler otomatik.
- Migration damgaları `20260828110000` SONRASI; rollback yorumları.
- Kapanışta tam koşu (pgTAP + vitest + lint + build + bundle) + iki-tema
  canlı tur (bu kez .env düzgün — Görev-9-sonu değil, ekran görevlerinin
  İÇİNDE yapılabilir).
- Süreç: dev dalı, görev başına commit, push YOK (kullanıcı kararı: AP2
  bitince toplu push değerlendirilecek).

## 8. Kapsam DIŞI (bilinçli)

- Destek/şikayet/ticket (abonelik-dışı konular) → AP3.
- Okula anlık bildirim kanalları (zil sayacı / e-posta) → AP3 ile birlikte.
- Otomatik iptal/düşürme işlemi (cancel talebi elle yönetilir; dönem-sonu
  otomasyonu yok — mevcut elle model).
- Ödeme entegrasyonu → v1.3.
- Talep SLA/öncelik alanları, çoklu platform admin ataması → AP4+.
- AP1'den devreden AP2-borç listesi (bekçiler/kozmetikler) bu spec'in görevi
  değil — plan yazımında uygun görevlere serpiştirilebilir ya da AP3'e kalır.
