# Sürüm G75–G79 — deploy kullanıcı adımları (🔒)

> **CANLIDA 2026-09-22 11:21 (Europe/Istanbul).** dev→main PR #129 merge edildi (`aa9b3fed`, merge commit; 31 commit).
> Actions `saas-deploy` `35704096440` **ilk denemede YEŞİL** (classic PAT + G77 ile eklenen `supabase link` ön kontrolü):
> 4 migration uygulandı (`20260923100000` … `20260923130000`), 23 Edge Function yüklendi, Netlify canlı
> (`index-BkAAwpPt.js`). Kimliksiz duman yeşil (§1). Oturumlu duman (§2) 🔒 kullanıcıda.

## §1 Kimliksiz duman (Fable, 2026-09-22) — YEŞİL

| Kontrol | Sonuç |
|---|---|
| `/`, `/login`, `/on-kayit`, `/kura/GECERSIZKOD`, `/admin/login` | hepsi 200 |
| Güvenlik başlıkları | `apps/web/public/_headers` ile aynı (Netlify HSTS'e `preload` ekliyor — bilinen fark) |
| `https://xynjhmbloskdjfkeefjc.supabase.co/functions/v1/health` | `{"ok":true,"sha":"aa9b3fed…"}` |
| `trial-emails` `{"action":"send"}` gövdesi, kimlik yok | 401 `yetkisiz` |
| `trial-emails` `{"action":"send"}` gövdesi, yanlış `x-cron-secret` | 401 `yetkisiz` |
| `purge-storage` gövdesiz POST | 401 (gateway `verify_jwt`) |

**Not (ölçüm düzeltmesi):** `trial-emails` gövdesiz POST **400** `gecersiz_girdi` döner — kapı sırası JSON gövde → `action`
→ kimlik. Önceki sürümün checklist'indeki "başlıksız POST 401" ölçümü `{"action":"send"}` gövdesiyle yapılmıştı; EF
`0623d59a`'dan beri değişmedi. Doğru duman komutu:

```bash
curl -s -X POST -H "content-type: application/json" -d '{"action":"send"}' \
  https://xynjhmbloskdjfkeefjc.supabase.co/functions/v1/trial-emails -w ' [%{http_code}]'
# beklenen: {"error":"yetkisiz"} [401]
```

## §2 Oturumlu duman — bu sürümün yenilikleri (🔒 kullanıcı)

Canlıda `https://ilkadimportal.netlify.app` ile, kurucu (owner) hesabıyla girerek. Her madde "görülen davranış"
beklentisidir; sapma varsa ekran görüntüsüyle Fable'a iletin.

1. **Platform paneli › Denetim (`/admin/audit`)** — aktör filtresinden bir yetkili seçin, sayfayı yenileyin: seçim
   korunur, liste boşalmaz. Filtre alanları tek satır ızgarada, "Excel" düğmesi ızgaranın sağ dışında.
2. **Şube dağıtımı (`/branches`)** — bir taslak kaydedin; bir çocuğun durumunu "ayrıldı" yapın; taslağı yeniden açın:
   öneri adımında "Kadro değişmiş" uyarısı görünür. Elle taşıma yapmadan sihirbazdan çıkınca "kaydedilmemiş değişiklik"
   uyarısı ÇIKMAZ (öneri üretmek kirletmez).
3. **Ayarlar › Okul › Eğitim yılı (`/settings/okul/egitim-yili`)** — devir taslağı kaydedilmişse "Taslaktan devam et"
   planı, kuralları ve sınıf eşlemesini geri getirir (boş sihirbaz değil).
4. **Yeni okul kurulumu** — kurulum biter bitmez Eğitim yılı kartı cari yılı "Ayarlardan" kaynağıyla gösterir
   ("türetildi" değil). Yalnız yeni bir deneme okulu açılacaksa bakılır.
5. **Veliler (`/guardians`)** — KVKK ile silinmiş bir veli listede, aramada ve yoklama ekranındaki veli adlarında
   görünmez. Silinmiş veli hesabıyla giriş denenirse portal boş kalır (çocuk verisi gelmez).
6. **Platform paneli › Okullar** — tablo tek satır, yatay kaydırma yok; 375 px mobilde kartlar. **Paketler** kartında
   düğmeler alt hizalı dikey yığın.
7. **İki adımlı doğrulama (MFA)** — çok sık denemede hata metni "… saniye sonra tekrar deneyin" süresini gösterir.
8. **Platform paneli › Sistem (`/admin/system`)** — hata durumunda hata kutusu yan hücrede kalır, düzen bozulmaz;
   bekleyen silme kuyruğu sayısı görünür. Gece cron'u (`purge-storage`) sonrası bekleyen sayısı düşer; iki çağrının
   aynı satırı işlememesi görünmez bir güvencedir (Actions/Supabase log'unda hata olmaması yeter).

**Önceki sürümün (G56–G74) oturumlu duman listesi hâlâ açık** —
`docs/superpowers/checklists/2026-09-21-surum-g56-g74-deploy-kullanici-adimlari.md` §"Oturumlu duman".

## §3 Kalıcı 🔒 kalemler (bu sürümle değişmedi)

- G72 U3 e-posta kanalı (Resend + domain + secret'lar): `2026-09-21-g72-u3-kullanici-adimlari.md`.
- Turnstile / PITR / uptime / Sentry token / eski site kapatma: envanter Rev. 2 §A4-A5 ve hafıza `bekleyen-actions-kuyrugu`.
- Hukukçu incelemesi (KVKK / platform metinleri): envanter §A3.
