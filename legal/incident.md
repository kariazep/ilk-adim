# Veri İhlali Müdahale Planı

## TASLAK v0 — avukat onayı bekliyor (§15.2 kapısı)

> **Bu belge hukuki tavsiye değildir.** Nihai süreç ve bildirim metni avukat
> onayından önce kullanılamaz. Kaynak: `teknik-mimari.md` §16 "İhlal müdahale
> planı" (4 adım + 72 saat) ve §8.7 (yedekleme/RTO-RPO, ilişkili operasyonel
> altyapı: `docs/runbooks/restore.md`). **Sorumlu: platform sahibi** (§16).

---

## 1. Kapsam

Bu plan, platformun (İLK ADIM PORTAL) barındırdığı herhangi bir okulun
kişisel verisine **yetkisiz erişim, sızıntı veya kayıp** şüphesi doğduğunda
izlenecek adımları tanımlar. "Şüphe" eşiği düşük tutulur — kesinleşmemiş bir
anormallik bile bu planı BAŞLATIR (ör. Sentry'de beklenmeyen 401/403 artışı,
health/uptime alarmı ile eş zamanlı anormal veri erişimi, sızdırılmış
service_role anahtarı şüphesi, beklenmeyen bir RLS/migration regresyonu).

## 2. Dört Adım (teknik-mimari.md §16 AYNEN, sıra bağlayıcı)

### Adım 1 — Erişim token'larını düşür (oturumları sonlandır)

- Supabase Dashboard → Authentication → Users → şüpheli/tüm kullanıcılar için
  **"Sign out all sessions"** (ya da etkilenenler netse yalnız onlar için).
- Şüphelenilen bir `service_role` veya `anon` anahtarı sızıntısıysa: Supabase
  Dashboard → Project Settings → API → **anahtarları YENİDEN ÜRET (rotate)**;
  yeni anahtarlar CI/CD secret'larına (GitHub Actions) ve Netlify env'e HEMEN
  işlenir, eski anahtarla yapılan istekler bu andan sonra reddedilir.
- Şüpheli bir DB şifresi ise: Dashboard → Database → **Reset database
  password**; `supabase link`/CI bağlantı stringleri güncellenir.

### Adım 2 — Açık destek oturumlarını kapat

- `support.session_started` ve henüz `support.session_ended` olmayan tüm
  destek/impersonation oturumları (§5.4) **zorla sonlandırılır** — G38 ile bu
  özellik GERÇEK: platform admin JWT'siyle `select
  public.admin_end_all_support_sessions()` (PostgREST RPC ya da `psql`) tüm
  açık oturumları `ended_by='incident'` ile kapatır ve her biri için
  `support.session_ended` yazar; ilgili admin panelindeki toplu "Tüm destek
  oturumlarını kapat" düğmesi (`/admin/audit`, ConfirmDialog 'Evet, tümünü kapat')
  G39 ile GERÇEKTİR; alternatif olarak
  `select public.admin_end_all_support_sessions()` doğrudan çağrılabilir.

### Adım 3 — Etkiyi `audit_log`'dan çıkar

- `audit_log` tablosu (§7.2c) şüpheli zaman aralığında filtrelenir:
  `organization_id`, `actor_id`, `action`, `entity_type/entity_id`, `diff`
  kolonlarıyla **hangi okulun hangi verisine kim/ne zaman eriştiği/değiştirdiği**
  çıkarılır. Bu sorgu **platform sahibi tarafından service_role ile**
  (RLS bypass, yalnız bu olayın soruşturması için, kendi erişimi de
  loglanmalı) çalıştırılır.
- Etkilenen `organization_id` kümesi netleşir → Adım 4'ün bildirim listesi
  buradan çıkar.

### Adım 4 — Etkilenen okulları ve gerekiyorsa KVK Kurumu'nu 72 saat içinde bilgilendir

- **Süre: ihlalin ÖĞRENİLDİĞİ andan itibaren 72 saat** (KVKK m.12/3, Kişisel
  Veri İhlali Bildirimi Hakkında Kurul Kararı ile uyumlu — kesin metin/eşik
  avukat onayında netleşir).
- Bildirim iki hedefe gider:
  1. **Etkilenen okul(lar)** — aşağıdaki taslak metinle (§4).
  2. **Kişisel Verileri Koruma Kurumu (KVK Kurumu)** — ihlalin niteliğine
     göre gerekliyse (ör. özel nitelikli veri — sağlık verisi — dahilse
     bildirim yükümlülüğü daha kesindir; avukat değerlendirmesi ZORUNLU).
- Bildirimde en az: ihlalin niteliği, etkilenen veri kategorileri/kişi
  sayısı (tahmini), olası sonuçlar, alınan/alınacak önlemler, iletişim
  noktası yer alır.

## 3. Kayıt ve Sonrası

- Olayın tamamı (tespit zamanı, alınan aksiyonlar, bildirim zamanları) ayrı
  bir olay kaydında (bu görev kapsamında bir DB tablosu YOK — ilk elde bu
  dosyanın bir kopyası + tarih damgalı not, `docs/superpowers` altında ilgili
  görev raporu) tutulur.
- Kök neden belirlenip mümkünse bir regresyon testi (pgTAP negatif test,
  RLS izolasyon testi vb.) eklenir — "bir daha olmasın" ilkesi.
- `docs/runbooks/restore.md`'daki geri yükleme prosedürü, veri KAYBI (bozulma/
  silinme) senaryosunda bu planla BİRLİKTE çalışır (sızıntı ≠ kayıp; ikisi
  aynı anda olabilir).

## 4. Taslak Bildirim Metni (etkilenen okula)

> Konu: [ÖNEMLİ] İLK ADIM PORTAL — Veri Güvenliği Bildirimi
>
> Sayın [Okul Yetkilisi],
>
> [TARİH] tarihinde, İLK ADIM PORTAL platformunda okulunuzun verilerini
> ilgilendiren bir güvenlik olayı tespit ettik. Mevcut değerlendirmemize göre:
>
> - **Olayın niteliği:** [açıklama]
> - **Etkilenen veri kategorileri:** [ör. çocuk kimlik bilgisi / iletişim /
>   sağlık verisi / fotoğraf — ilgili olanlar işaretlenir]
> - **Tahmini etkilenen kayıt/kişi sayısı:** [sayı veya "belirleniyor"]
> - **Şu ana kadar alınan önlemler:** [ör. anahtarlar yenilendi, oturumlar
>   sonlandırıldı, erişim kapatıldı]
> - **Sizden istediğimiz:** [varsa — ör. velilerinizi bilgilendirmeniz,
>   şifre değişikliği]
>
> Soruşturma sürüyor; gelişmeleri [X saat/gün] içinde tekrar sizinle
> paylaşacağız. Sorularınız için bu e-postayı doğrudan yanıtlayabilirsiniz.
>
> Saygılarımızla,
> [Platform Sahibi Adı] — İLK ADIM PORTAL

## 5. Sorumlu

**Platform sahibi** (teknik-mimari.md §16) — bu planın her adımını başlatma,
yürütme ve bildirim gönderme yetkisi/sorumluluğu ondadır. İkinci bir kişi
atanırsa bu bölüm güncellenir.
