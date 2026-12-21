# Dalga 1 — Veli Portalı (Aşama 16, İlkadım klonu) — Tasarım

Tarih: 2026-08-05 · Dal: feat/asama-16 · Üst spec: `2026-08-04-ilkadim-tasarim-donusu-design.md`
(KLON REVİZYONU bölümü bağlayıcı; **görsel kaynak = canlı yayının commit'i `4ff0a4c`**,
`a4ec366~1` yalnız çelişmediğinde).

## Kullanıcı kararları (2026-08-05 — bağlayıcı)

1. **Aidat kartı D1'de** — 12-aylık salt-okunur durum grid'i (Ödendi/Gecikti/Bekliyor);
   veliye-özel `invoices`/`payments` SELECT RLS + pgTAP negatifleri yazılır. Kartla
   ödeme HER DURUMDA kapsam dışı (üst spec YAGNI).
2. **KVKK kartı TAM D1'de** — rıza görünümü + veri indirme + silme/düzeltme talep akışı
   (yeni `kvkk_requests` tablosu + RPC'ler + personel işleme ekranı).
3. **Eksik modül kartları "Yakında" mini-kartı** — İlkadım şablonundaki YERİNDE kompakt
   kart; modül gelince gerçek kart aynı yere oturur.

## Keşif özeti (2026-08-05 — iki ajan raporu, olgusal)

- **İlkadım portalı (4ff0a4c `ParentPortalPanel.tsx`):** tek ekran; üst gradient banner
  (hoş geldin + çoklu-çocuk seçici) · sol sütun (künye/QR/FCM/okul-iletişim) · sağ sütun
  (günlük karne + tarih seçici, mesajlar, medya, 12-ay aidat, makbuzlar, servis, ilaç,
  gelişim raporları, KVKK, duyurular+etkinlikler). Veli menüde TEK sekme görür
  (`parent_portal`), girişte otomatik oraya düşer.
- **Bizim şema:** `guardians` + `child_guardians` + `current_guardian_child_ids()` RLS
  fonksiyonu HAZIR; `children`/`attendance`/`daily_reports(published)` veli-SELECT
  politikaları YAZILI. **Kopuk köprü:** `guardians.user_id`'yi dolduran akış yok; veli
  daveti 3 katmanda kapalı (zod `STAFF_ROLES`, `create_staff_invitation` guard,
  onboarding); `invitations.child_id` kolonu kullanılmıyor. `fees`/`consents` veliye
  kapalı. Nav filtresiz — parent üye olsaydı personel ekranlarını görürdü.
  `parent` rolü + RoleBadge + `accept_invitation` rol-kopyalama hazır.

## D1 kapsamı — beş yapı taşı

### 1. Veli daveti + guardian↔hesap köprüsü (omurga)

- **`invitations.guardian_id uuid` kolonu eklenir** (FK guardians, nullable — personel
  davetlerinde null). Mevcut kullanılmayan `child_id` kolonu DOKUNULMAZ (tarihi).
- **Yeni RPC `create_parent_invitation(p_org, p_guardian_id)`** (SECURITY DEFINER, ÜÇ
  KAPI deseni: org üyeliği owner/admin + abonelik aktif + girdi doğrulama):
  guardian'ın `email`'i zorunlu (yoksa `gecersiz_girdi`); guardian zaten bir `user_id`'ye
  bağlıysa `zaten_bagli`; bekleyen davet varsa idempotent davranış (mevcut staff davet
  kalıbı neyse o). `invitations` satırı: `role='parent'`, `guardian_id`, e-posta =
  guardian.email. `create_staff_invitation` ve `STAFF_ROLES` DEĞİŞMEZ (personel akışı ayrı).
- **`accept_invitation` genişler:** rol `parent` VE `guardian_id` doluysa, üyelik
  yazımıyla AYNI transaksiyonda `guardians.user_id := auth.uid()` set edilir
  (guard: guardian başka kullanıcıya bağlıysa `gecersiz_girdi`; org eşleşmesi zorunlu).
  Böylece `current_guardian_child_ids()` köprüsü kapanır — velinin TÜM bağlı çocukları
  (child_guardians) otomatik kapsama girer.
- **UI:** Çocuk detay ekranındaki mevcut veli listesine guardian başına
  **"Portala davet et"** eylemi (yalnız `member.invite` izni; e-postasız guardian'da
  devre dışı + açıklama). Davet linki panelden kopyalanır (SMTP yok — mevcut personel
  davet deseniyle AYNI). Davet durumu rozeti: bağlı ✅ / davet bekliyor / davetsiz.

### 2. Rol-bazlı menü + veli yönlendirmesi (İlkadım birebir)

- `role === 'parent'` üyelikte sidebar YALNIZ üst bloktaki "Veli Portalı & Durum"
  öğesini gösterir (kategoriler + diğer portal öğeleri tamamen gizli — İlkadım
  `rolePermissions['Veli'] = ['parent_portal']` birebir). Footer profil kartı +
  tema düğmesi + telif AYNEN kalır.
- **Guard:** parent üyelik, AppShell altındaki HERHANGİ bir personel rotasına girerse
  `/portal/parent`'a yönlendirilir; `/` (Genel Durum) dahil. İzinli rotaları:
  `/portal/parent` + `/settings/profile` (kendi profili). Staff (owner/admin/teacher)
  `/portal/parent`'ı GÖREBİLİR (İlkadım'da yönetici görebiliyordu) — guardian bağı
  olmayan personel ekranda "öğrenci bulunamadı" boş durumunu görür.
- Topbar velide de aynı (MEB + okul adı + sayaçlar RLS süzülmüş kendi-çocuk sayıları).

### 3. Portal ekranı — İlkadım şablonu klonu (`/portal/parent`)

Yerleşim 4ff0a4c birebir: gradient banner (`natural-accent → indigo` yerine token
karşılığı — ham renk-ailesi yasak: `from-natural-accent to-natural-sage` degrade;
"Veli Bilgilendirme Portalı" rozeti + "Hoş Geldiniz, {veli adı}" + çoklu-çocuk seçici
`>1` çocukta) · `lg:grid-cols-3` (sol 1 / sağ 2).

**D1 GERÇEK kartlar** (veri Supabase, şablon İlkadım):
- **Öğrenci Künyesi:** avatar baş harf (cinsiyet tonu accent-pill), ad-soyad, doğum
  tarihi, şube ataması (atanmışsa şube+öğretmen yeşil kutu; değilse "Kura Bekliyor"
  amber), sağlık/alerji bloğu (yalnız doluysa, İlkadım maskeleme deseni: özet rozet).
- **Günlük Gelişim Karnesi:** tarih seçici (mevcut DatePicker bileşeni) + yayımlanmış
  `daily_reports` görünümü (yemek/uyku/mod göstergeleri, etkinlikler, öğretmen notu) +
  o günün yoklama rozeti (`attendance`). Rapor yoksa boş durum. (AI "Pedagojik Tavsiye"
  butonu KAPSAM DIŞI — assistant parent'a kapalı, ileride değerlendirilir.)
- **Aidat Ödeme Takvimi:** seçili çocuğun akademik-yıl fatura durumu — İlkadım 12-ay
  grid şablonu (`grid-cols-2 sm:grid-cols-3 md:grid-cols-5`), rozetler Ödendi/Gecikti/
  Bekliyor (semantic token'lar); bekleyen toplam tutar satırı; ödeme butonu YOK, yerine
  "Ödemeler okul yönetimince işlenir" notu + EFT/havale bilgisi kaldırılır (okul-başına
  IBAN yönetimi kapsam dışı).
- **Verilerim (KVKK):** üç bölüm — (a) çocuğun rıza durumları (photo/health_data/
  kvkk_aydinlatma; salt-okunur rozetler), (b) "Verilerimi İndir" (velinin RLS'le
  görebildiği veri seti istemci tarafında JSON derlenip indirilir), (c) silme/düzeltme
  talebi formu (tür + opsiyonel not; bekleyen talep varken yeni talep kapalı) + taleplerim
  listesi (durum rozetli).
- **Son Duyurular:** yayımlanmış son 5 duyuru (başlık+içerik+tarih) — İlkadım alt-grid
  şablonu.
- **Okul İletişim:** organizasyonun telefon/e-postası (organizations'ta alan yoksa bu
  kart da Yakında mini-kartına düşer — plan aşamasında şemaya bakılıp karara bağlanır;
  YENİ kolon eklemek D1 kapsamında DEĞİL).

**"Yakında" mini-kartları** (İlkadım'daki yerlerinde, kompakt): Mesajlar · Foto & Video
Galerisi · Yaklaşan Etkinlikler (D2) — İlaç Kayıtları · Gelişim Raporları (D3) — Servis
Bilgisi (D4) — QR Giriş Kartı · Mobil Bildirim (ileride). Mini-kart: ikon + başlık +
"Yakında" rozeti + tek satır açıklama (YakindaPage'in kart-içi küçük varyantı).

**Çoklu çocuk:** İlkadım deseni — banner seçicisi, `localStorage['anaokulu_veli_secili_cocuk']`,
seçim tüm kartları yeniden yükler; kayıtlı id geçersizse ilk çocuğa düşer. Tek çocukta
seçici render edilmez.

**Tipografi/renk uyarlaması (bağlayıcı):** İlkadım'ın `font-black`/`text-[10px]`/ham
renk sınıfları ürün token'larına çevrilir (font-semibold; text-caption; semantic/accent
token'ları) — MEB rozeti emsali (§9.2 kuralları klon estetiğinden önce gelir; sapma
listesi §9.7'ye işlenir). İki temada 4-durum zorunlu.

### 4. Veri katmanı — RLS + yeni tablo + RPC'ler (hepsi pgTAP'lı)

- **`invoices`/`payments` veli-SELECT:** `child_id in (select current_guardian_child_ids())`
  (payments faturaya bağlıysa join üzerinden). Yazma AÇILMAZ. Negatif testler: başka
  çocuğun/org'un faturası görünmez.
- **`consents` veli-SELECT:** kendi çocuğu (`subject_type='child'` + guardian-child bağı)
  + kendi guardian kaydı (`subject_type='guardian'` + kendi guardian_id'si). `set_consent`
  DEĞİŞMEZ (rıza girişi personel-taraflı kalır — üst spec).
- **YENİ `kvkk_requests`:** `id, organization_id not null, guardian_id, child_id,
  request_type check ('silme','duzeltme'), note, status check ('bekliyor','islendi',
  'reddedildi') default 'bekliyor', resolution_note, created_at, resolved_at, resolved_by`.
  RLS: guardian kendi taleplerini SELECT; INSERT yalnız RPC. Owner/admin org taleplerini
  SELECT.
- **RPC `create_kvkk_request(p_org, p_child, p_type, p_note)`** (guardian; kendi çocuğu
  şartı + aynı çocuk+tür için bekleyen talep varsa `zaten_var`).
- **RPC `resolve_kvkk_request(p_org, p_request, p_status, p_resolution_note)`**
  (owner/admin; yalnız 'bekliyor' → 'islendi'|'reddedildi'; audit_logs'a yazar —
  mevcut audit kalıbı neyse o).
- **Personel tarafı:** `/settings/privacy` ekranına "Veli Talepleri" bölümü (org.privacy
  izni): bekleyen talepler listesi + işle/reddet (sonuç notu zorunlu).

### 5. Seed + yerel doğrulama

- `demo-veli@ornek.local / DemoOkul2026!` auth kullanıcısı (Görev-4 auth kalıbıyla) +
  `parent` üyelik + mevcut demo guardian'lardan birine `user_id` bağı (Elif + Can'ın
  velisi — çoklu-çocuk seçicisi yerelde görülebilsin diye İKİ çocuğa bağlı guardian) +
  örnek yayımlanmış günlük rapor + 2-3 fatura (biri gecikmiş) + rıza kayıtları.

## Kapsam dışı (D1 — YAGNI/erteleme)

Kartla ödeme + makbuzlar + otomatik ödeme · FCM/push · AI pedagojik tavsiye · QR giriş
kartı · mesaj/medya/etkinlik (D2) · ilaç/gelişim (D3) · servis (D4) · velinin rıza
VERMESİ (set_consent velisi — personel-taraflı kalır) · organizations'a iletişim kolonu
eklemek · e-posta gönderimi (SMTP yok, davet linki kopyalanır).

## Kabul ölçütü

1. Admin, çocuk detayından veliyi davet eder → veli linkle kayıt olur → girişte doğrudan
   `/portal/parent`; menüde YALNIZ portal sekmesi; personel rotalarına giremez (yönlendirilir).
2. Veli yalnız KENDİ çocuklarını görür: künye + yayımlanmış karne + yoklama rozeti +
   aidat durumu + rızalar + duyurular; çoklu çocukta seçici çalışır. Başka çocuk/org
   verisi pgTAP negatifleriyle kanıtlı görünmez; taslak rapor asla görünmez.
3. KVKK: veli veri indirir, silme/düzeltme talebi açar; admin `/settings/privacy`'de
   işler; durum velide güncellenir.
4. Ekran İlkadım şablonuyla birebir (4ff0a4c), iki temada 4-durum temiz; kapılar yeşil
   (vitest + design-guard + pgTAP + bundle ≤260KB + headers).
5. Doküman: teknik-mimari §7 (guardian köprüsü + kvkk_requests) · §9.7 (veli menüsü) ·
   §11 (rota) · §19 (D1 kararları); üst spec'in D1 bölümüne "detay spec" bağlantısı.

## Kapanış (2026-08-05 — Görev 11, TAMAMLANDI)

Beş yapı taşının TAMAMI gerçekleşti: veli daveti + guardian↔hesap köprüsü ·
rol-bazlı menü/`RequireStaff` yönlendirmesi · `/portal/parent` gerçek ekranı (İlkadım
`4ff0a4c` şablonu birebir) · veli-SELECT RLS + `kvkk_requests` + 4 RPC · seed +
`veli-portal.spec.ts` E2E (davet→kabul→portal→izolasyon). Üç kullanıcı kararı (aidat
D1 · KVKK tam kart D1 · Yakında mini-kartları) uygulandı; ek olarak `natural-on-accent`
token'ı (Görev 6) ve rıza-durumu-`revoked_at` ilkesi (Görev 9 Düzeltme turu 1 Critical)
teknik-mimari §19'a işlendi.

Gerçekleşen sayılar: **vitest 1555/1555** (Görev 11 KONTROLÖR EKİ'nin aidat sınır-ayı
+ `partial` durumu testleri dahil) · **pgTAP 27 dosya/759** · **bundle 252.14/260 KB**
· **1 E2E** (`veli-portal.spec.ts`, davet→kabul→portal→izolasyon, ~4.4sn). Doküman
senkronu: teknik-mimari §7 (guardian↔hesap köprüsü + `kvkk_requests` tablosu +
`current_guardian_child_ids` fail-closed notu) · §9.7 (veli menü daraltması +
`RequireStaff` guard yapısı + portal ekranı kart listesi) · §11.1 (satır 30 gerçek
rota + satır 36 "Veli Talepleri" notu + `RequireStaff` paragrafı) · §19 (5 yeni karar
satırı, 2026-08-05).
