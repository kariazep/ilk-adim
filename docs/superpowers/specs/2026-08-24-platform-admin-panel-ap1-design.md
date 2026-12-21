# Platform Admin Paneli — Alt Proje 1: İskelet + Dashboard (Tasarım)

Tarih: 2026-08-24 · Durum: ONAYLI (kullanıcı, bölüm bölüm) · Görev serisi: G35 önerilir

## 0. Büyük resim — 4 alt projelik seri (kullanıcı onaylı sıra)

Satış-sonrası platform yönetim paneli tek işte yapılamayacak kadar büyük; 4 alt
projeye bölündü. Her alt proje kendi tasarım → onay → uygulama döngüsüyle ilerler:

1. **AP1 (bu spec): Panel iskeleti + dashboard** — AdminShell, genel bakış,
   okul detayı, plan kataloğu yönetimi.
2. **AP2: Abonelik talep merkezi** — gerçek talep tablosu, bekleyen/işlenen/
   reddedilen kuyruğu, talepten tek tıkla plan değiştirme/uzatma.
3. **AP3: Destek modülü** — okul tarafında talep açma (sorun/istek/şikayet/soru)
   + platform tarafında kuyruk yönetimi (durum, öncelik, yanıt yazışması).
4. **AP4: Denetim + derin inceleme** — audit log görüntüleyici, okul bazlı
   kullanım analitiği, destek oturumu (impersonation, §5.4 kararları bağlayıcı).

Bu spec YALNIZ AP1'i tanımlar. AP2-AP4 kendi spec'lerini alacak.

## 1. Keşif özeti (mevcut durum, 2026-08-24)

- Mevcut tek platform ekranı `/admin/organizations` (Aşama 13, ekran #23):
  sidebar'sız, dosya içi minimal topbar; okul listesi + uzat / plan değiştir /
  askıya al / override diyalogları.
- Güvenlik omurgası sağlam ve DEĞİŞMEYECEK: `profiles.is_platform_admin`
  bayrağı (rol değil), RLS hiçbir politikada bayrağı tanımaz, cross-tenant
  erişim yalnız SECURITY DEFINER RPC'lerden (ilk satır coalesce fail-closed
  kapı), `platform-admin` Edge Function'da ikinci bağımsız bayrak kontrolü.
- Abonelik modeli elle yönetim: havale/EFT + `admin_extend_subscription`;
  ödeme entegrasyonu v1.3 (iyzico). Plan fiyatları seed'de 0.00 — panelden
  girilecek (🔒 kullanıcı notu böylece kapanır).
- Yükseltme talebi yalnız audit_log satırı (`subscription.upgrade_requested`);
  kuyruk/işleme yok (AP2 konusu).
- Kiracıdan platforma destek kanalı HİÇ yok (AP3 konusu).
- UI altyapısı zengin: 37 `components/ui` bileşeni, token sistemi, liste/filtre
  desenleri hazır. Admin dalında ayrı layout dosyası yok.

## 2. Kullanıcı kararları (bu tasarımın sabitleri)

| # | Karar | Seçim |
|---|-------|-------|
| K1 | Okul detay veri derinliği | Operasyonel özet + **personel listesi** (ad/rol/e-posta/katılım). Çocuk/veli kişisel verisi HİÇBİR platform RPC'sinden dönmez (KVKK sınırı). |
| K2 | Dashboard kutuları | Dördü de: abonelik sağlığı + bekleyen işler + gelir özeti + büyüme göstergeleri. |
| K3 | Plan kataloğu yönetimi | Fiyat + limit + özellik düzenlenebilir; plan ekleme/silme YOK (4'lü yapı sabit). |
| K4 | Platform admin girişinde MFA | İsteğe bağlı kalır (G32 kararı platform admin dahil geçerli). Zorunluluk YOK. |
| K5 | Kabuk yaklaşımı | **Ayrı AdminShell** — okul AppShell'ine sıfır dokunuş; küçük kod tekrarı kabul edilen bedel. |

## 3. Rota ağacı ve kabuk

Tümü `RequireAuth → MfaChallengeGate → RequirePlatformAdmin` arkasında,
`RequireOrg`/`AppShell` ağacının DIŞINDA (mevcut kardeş-dal deseni korunur):

| Rota | Ekran | Durum |
|------|-------|-------|
| `/admin` | Genel Bakış (dashboard) | YENİ |
| `/admin/organizations` | Okul listesi | mevcut ekran AdminShell'e taşınır, davranış birebir |
| `/admin/organizations/:id` | Okul detayı | YENİ |
| `/admin/plans` | Plan kataloğu | YENİ |

- Yeni `components/layout/admin-shell.tsx`: solda dar sidebar (Genel Bakış /
  Okullar / Planlar), üstte topbar (marka + tema anahtarı + çıkış). Ayrı lazy
  chunk — okul kullanıcısının entry bundle'ına girmez.
- Menüde "yakında" yer tutucusu OLMAZ; menü alt projelerle büyür (AP2'de
  Talepler, AP3'te Destek eklenir).
- `RequirePlatformAdmin` guard'ı aynen kalır (bundle kararı gereği kendi küçük
  sorgusunu taşımaya devam eder).

## 4. Görsel kimlik (frontend-design kararı — §9 içinde)

- Tasarım sistemi §9 bağlayıcı: yeni renk/ham hex YOK, `dark:` öneki YOK,
  yalnız `components/ui` bileşenleri, iki temada 4-durum taraması.
- Ayrışma: okul paneli sage yeşil marka vurgusuyla yaşar; platform paneli aynı
  token sistemindeki **accent-purple** ailesini kimlik rengi olarak kullanır
  (menü aktif durumu, kimlik pili, başlık vurguları). Kural uyumlu: platform
  bir KİMLİKTİR → accent pill alır, semantic tone almaz.
- İmza öğesi: topbar'da kalıcı mor **"Platform Yönetimi"** kimlik şeridi/pili.
  Hangi paneldeyim karışıklığı yaşanmaz; AP4'te impersonation'ın kırmızı şeridi
  aynı yuvaya oturacak.
- Bunun dışında süs yok — 8 saat/gün bakılan operasyon paneli, sükûnet esas.

## 5. Veri katmanı

**Yeni tablo YOK.** AP1 tamamen mevcut şema üstünde; migration'lar yalnız RPC +
audit katalog ekler. Yeni migration damgaları `20260827160000` SONRASI olmalı
(dizindeki en büyük damga kuralı); her migration başına rollback SQL yorumu.

Yeni RPC'ler (5) — hepsi mevcut kalıbın kopyası: SECURITY DEFINER + ilk satırda
koşulsuz `coalesce(is_platform_admin, false)` fail-closed kapısı + `platform-admin`
EF'e yeni action olarak bağlanır (EF'nin bağımsız ikinci bayrak kontrolü aynen):

| RPC | İçerik |
|-----|--------|
| `admin_dashboard_stats` | okul sayısı; abonelik durum dağılımı; 7 gün içinde süresi dolacaklar listesi; son 30 gün yeni kayıt; MRR = yalnız `status='active'` abonelik satırlarının plan fiyatları toplamı (TAHMİNİ gelir, tahsilat kaydı değil; trialing/past_due dahil edilmez); deneme→ücretli dönüşüm = ücretli plana geçmiş okul sayısı ÷ deneme başlatmış toplam okul; son 30 gün yükseltme talebi sayısı |
| `admin_get_organization` | künye + kurucu adı/e-postası + sayılar + abonelik geçmişi (note dahil) + aktif özellik ayarları |
| `admin_list_org_staff` | personel: ad, rol, e-posta, katılım tarihi. BU KADAR — çocuk/veli verisi dönmez |
| `admin_list_org_audit` | o okula yapılmış PLATFORM işlemleri (uzatma, plan değişikliği, askıya alma, override). Okul-içi olay kayıtları DÖNMEZ |
| `admin_update_plan` | plan fiyat/limit/özellik güncelleme. Korumalar: fiyat ≥ 0; limit NULL=sınırsız; özellik anahtarları yalnız kapalı FEATURE_KEYS kataloğundan; her değişiklik audit'e yazılır — yeni aksiyon `plan.catalog_updated` (audit-actions kataloğuna eklenir) |

- Geçici çözüm (dürüst model): yükseltme talebi sayacı AP2'ye kadar audit_log
  `subscription.upgrade_requested` satırlarından türetilir; dashboard etiketi
  "son 30 günde gelen talep" — "bekleyen kuyruk" DENMEZ (işlendi bilgisi yok).
- DEĞİŞMEZLER: RLS'e dokunulmaz (hiçbir politika bayrağı tanımaya başlamaz);
  `service_role` frontend'e girmez; okul adı/id kodda sabitlenmez.

## 6. Ekran içerikleri

### `/admin` Genel Bakış
- Üst sıra 4 stat kartı (`stat` bileşeni): Toplam okul · Aktif abonelik ·
  Aylık tahmini gelir · Son 30 gün yükseltme talebi.
- "Süresi yaklaşanlar" listesi (7 gün) — satırdan okul detayına geçiş + hızlı
  "Uzat" düğmesi (mevcut ExtendSubscriptionDialog yeniden kullanılır).
- Abonelik durum dağılımı: token-tabanlı basit yatay çubuklar — YENİ grafik
  kütüphanesi YOK (mevcut finans-analitik deseni).
- Büyüme şeridi: son 30 gün yeni okul + deneme→ücretli dönüşüm oranı.

### `/admin/organizations` (taşıma)
- Mevcut liste davranışı birebir; satır tıklaması detaya götürür; satır
  aksiyon diyalogları aynen kalır.

### `/admin/organizations/:id` Okul detayı
- Üstte künye + durum rozetleri (Badge yalnız DURUM için — 5 tone kuralı).
- 4 sekme (mevcut sekme bileşeni):
  1. **Özet** — sayılar, kurucu iletişimi, kullanım göstergeleri (çocuk/
     personel limit doluluk çubukları).
  2. **Abonelik** — geçmiş satırları + not + aksiyonlar (listeyle AYNI diyalog
     bileşenleri — kod tekrarı yok).
  3. **Personel** — ad/rol/e-posta/katılım listesi (rol = kimlik → role-badge
     accent pill).
  4. **İşlem Geçmişi** — o okula yapılmış platform işlemleri.

### `/admin/plans` Plan kataloğu
- 4 plan kartı; düzenleme diyaloğu (fiyat, limitler, özellik anahtarları).
- Kaydetmeden önce ConfirmDialog: "bu değişiklik tüm okulları etkiler" uyarısı.

## 7. Test planı ve kapanış ölçütleri

- pgTAP yeni dosya: 5 RPC × (bayraksız kullanıcı → `yetkisiz` negatifi +
  davranış kanıtı: MRR hesabı, dönüşüm oranı, update_plan doğrulamaları +
  `plan.catalog_updated` audit yazımı + kapalı katalog reddi).
- vitest: 3 yeni ekran × 4 durum (yükleniyor/boş/hata/yetkisiz) + AdminShell +
  messages testleri; design-guard otomatik işler; `/dev/showcase` yeni ui/
  bileşeni açılmadığı için değişmez (AdminShell layout katmanıdır).
- Tüm metinler `messages.ts` kalıbıyla (hardcoded string yasak); DB enum'ları
  değişmez, etiketler label map'ten.
- Entry bundle bütçesi korunur (admin ağacı lazy chunk — kontrol edilir).
- Kapanışta `npm run build` + `npm run lint` çıktıları gösterilir.
- Süreç: tüm iş `dev` dalında, ayrı dal YOK; her görev kendi commit'i
  (Türkçe gövde, izinli tipler feat|fix|docs|test|refactor|chore); push YOK
  (aşama kapanışı/açık talep kuralı).

## 8. Kapsam DIŞI (bilinçli)

- Talep kuyruğu tablosu/işleme akışı → AP2.
- Destek/ticket sistemi (iki taraflı) → AP3.
- Audit log genel görüntüleyici, kullanım analitiği, impersonation → AP4.
- Ödeme entegrasyonu, otomatik yenileme, dunning → v1.3 (iyzico) — bu seride yok.
- `is_platform_admin` bayrağını yöneten UI — bilinçli güvenlik kararı: atama
  DB'den elle kalır.
- E-posta bildirimi (Resend 🔒 açık kullanıcı adımı) — panel içi göstergelerle
  yetinilir; kanal kurulunca AP2/AP3 bildirimleri ayrıca değerlendirilir.
- Plan ekleme/silme (K3 gereği yok).
