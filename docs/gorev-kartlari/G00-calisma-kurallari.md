## G00 · CLAUDE.md kalıcı kuralları

> **REVİZYON ŞERHİ 2026-08-21:** Kartın yapıştırılacak bloğundaki TEK satır güncellendi —
> "Her görev için ayrı branch aç: feat/gNN-kisa-ad" kuralı 2026-08-20 dal politikasıyla düştü
> ve `CLAUDE.md`'deki güncel hâliyle ("Ayrı branch AÇMA — tüm iş `dev` dalında") değiştirildi;
> blok artık CLAUDE.md ile çelişmiyor. Başka hiçbir satır DEĞİŞMEDİ.

**TİP:** Kurulum · **Oturum:** 1

Bu kartı Claude Code'a yapıştır.

```
Repo kökündeki CLAUDE.md dosyasını aç (yoksa oluştur) ve aşağıdaki bölümü
"## Çalışma Kuralları" başlığı altına ekle. Mevcut içeriği silme, sonuna ekle.

## Çalışma Kuralları

### İletişim
- Bana Türkçe yanıt ver.
- Ben yazılım geliştirici değilim. Teknik terimi İngilizce kullan ama ilk
  geçtiğinde tek cümleyle ne olduğunu açıkla.
- Bir işlem yapmamı isteyeceksen terminal komutunu, tam dosya yolunu ve
  arayüzdeki adımları açıkça yaz.

### Kapsam
- Sana verilen görev kartının KAPSAM bölümü dışındaki dosyalara dokunma.
- Görev sırasında ilgisiz bir hata/kötü kod fark edersen DÜZELTME. Sadece
  yanıtının sonunda "Kapsam dışı bulgular" başlığı altında listele.
- Dosya veya kod bloğu silmeden önce bana sor.
- Yeni bir npm paketi eklemeden önce bana sor ve neden gerektiğini açıkla.

### Kod
- Arayüzde görünen hiçbir metni koda gömme (hardcoded string yasak).
  Tümü i18n anahtarı üzerinden gelmeli.
- Veritabanı enum değerlerini değiştirme. Kullanıcıya gösterilecek etiketi
  ayrı bir eşleme (label map) üzerinden üret.
- Her migration dosyası supabase/migrations/ altına, tarih önekiyle.
  Her migration'ın başına yorum olarak geri alma (rollback) SQL'ini yaz.
- Yeni tablo oluşturduğunda RLS'i (Row Level Security — satır bazlı erişim
  kontrolü) mutlaka aç ve varsayılanı "kimse erişemez" yap, sonra izin ver.

### Süreç
- Kod yazmadan önce planını sun ve onayımı bekle.
- İş bitince `npm run build` ve varsa `npm run lint` çalıştır, çıktıyı göster.
- Denetim raporlarını docs/audit/ klasörüne yaz.
- Ayrı branch AÇMA — tüm iş `dev` dalında, her ayrı iş kendi commit'iyle. Görev
  numarası (GNN) commit mesajında taşınır.

### Bu Projeye Özel
- Uygulama adı: İLK ADIM PORTAL
- Alt başlık: Okul Yönetim Sistemi
- Kullanıcı rolleri: yönetici, öğretmen, muhasebe, veli
- Hedef kullanıcı teknik değil (okul personeli ve veliler). Arayüz dili
  sade, jargonsuz ve Türkçe olmalı.
```

**KABUL KRİTERİ:** CLAUDE.md güncellendi, git'e commit edildi.
