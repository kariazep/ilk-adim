# G81 — Paket S (Sentry hata kartı) kullanıcı adımları (🔒)

**Durum (2026-09-22):** kod `dev`'de yerel commit'lerde (push YOK). Kart canlıya bir sonraki dev→main sürümüyle çıkar; deploy, repo
secret'ı `SENTRY_AUTH_TOKEN` ve repo değişkeni `VITE_SENTRY_DSN` değerlerini Edge Function'lara (`SENTRY_AUTH_TOKEN`, `SENTRY_DSN`)
otomatik basar. Sizin yapmanız gereken tek şey kartın canlıdaki durumuna göre aşağıdaki adımlardan gerekeni uygulamak.

## 1. Deploy sonrası kartı kontrol edin

`https://ilkadimportal.netlify.app/admin/login` → platform yetkilisi hesabı → **Sistem Durumu** (`/admin/system`) → en alttaki
**"Hata izleme (Sentry)"** kartı.

| Kartta gördüğünüz | Anlamı | Yapılacak |
|---|---|---|
| Sayılar (24 saat / 7 gün / en yoğun saat) ve sorun listesi | Jeton okuma yetkisine sahip, her şey tamam | Hiçbir şey |
| "Yapılandırılmadı" rozeti | Edge Function'da jeton ya da DSN yok (deploy basamadı) | GitHub → Settings → Secrets → `SENTRY_AUTH_TOKEN` var mı? Yoksa §2 |
| "Jetonun okuma yetkisi yok" uyarısı | Mevcut jeton yalnız source map yükleme içindir (kapsam dar) | §2 |
| "Veri yüklenemedi" + Tekrar dene | Sentry'ye ulaşılamadı (geçici) | Birkaç dakika sonra tekrar; sürerse Fable'a bildirin |

## 2. Okuma yetkili jeton üretin (yalnız "yetki" durumunda)

1. `https://de.sentry.io` (hesabınız EU bölgesinde) → sol altta **Settings** → **Auth Tokens** (Organization settings altında).
2. **Create New Token** → ad: `ilkadim-portal-okuma` → kapsamlar (scopes): **`org:read`**, **`project:read`**, **`event:read`**
   (source map yüklemeyi bozmamak için mevcut jetonu SİLMEYİN; yeni jetonu ayrı üretin).
3. GitHub → repo → **Settings → Secrets and variables → Actions** → `SENTRY_AUTH_TOKEN` → **Update** → yeni jeton değerini yapıştırın.
   Not: bu jeton hem build'deki source map yüklemede hem kartta kullanılır; yükleme için ek olarak **`project:releases`** kapsamını da
   işaretleyin (aksi hâlde deploy'daki source map adımı 403 verir). Dört kapsam birlikte: `org:read`, `project:read`, `event:read`,
   `project:releases`.
4. Bir sonraki deploy'da secret Edge Function'a basılır. Beklemek istemezseniz: Actions → **saas-deploy** → **Run workflow** (main) —
   kod değişmez, yalnız secret'lar ve fonksiyonlar yeniden yüklenir.

## 3. İlk gerçek olay (U8 — bu paketle ilgisiz ama aynı ekranda görünür)

Kart sıfır gösteriyorsa Sentry'ye henüz olay düşmemiştir; bu normaldir (canlıda gerçek bir hata olmadı). Olmayan bir sayfaya gitmek
(`/olmayan-sayfa`) olay üretmez — o bir "bulunamadı" ekranıdır, hata değildir. İlk gerçek olayı zorlamak isterseniz Fable'dan
"Sentry duman olayı" isteyin; bu ayrı, küçük ve geri alınabilir bir iştir (geçici bir test hatası üretilir, ardından kaldırılır).
