## G27 · Güvenlik açıklarının kapatılması

**TİP:** Uygulama · **Senin maddin:** 16 · **Bağımlılık:** G09 onayım · **Oturum:** 3-4

```
GÖREV: docs/audit/09-guvenlik-denetimi.md dosyasındaki bulguları kapat.

SIRA — kesinlikle bu sırayla ve parça parça
1. KRİTİK bulgular → bitince dur, rapor ver, onay al
2. YÜKSEK bulgular → bitince dur, rapor ver, onay al
3. ORTA bulgular
4. DÜŞÜK bulgular

SIR SIZINTISI VARSA — önce bunu yap
Eğer raporda git geçmişinde veya istemci paketinde sır tespit edildiyse:
1. Bana bildir. Anahtarların İPTAL EDİLİP YENİDEN ÜRETİLMESİ gerekir;
   sadece koddan silmek yetmez, git geçmişinde kalır.
2. Hangi anahtarların iptal edilmesi gerektiğini listele (Supabase, SMS
   sağlayıcı, e-posta sağlayıcı vb.)
3. İptal ve yenileme adımlarını arayüz adımlarıyla birlikte yaz.
4. .gitignore'u düzelt, ortam değişkeni yapısını kur.

DÜZELTME İLKELERİ
- Her düzeltmeden sonra o açığın kapandığını nasıl doğruladığını yaz
- Bir düzeltme başka bir işlevi bozuyorsa dur ve bana sor
- Yetkilendirmeyi sadece arayüzde değil, veritabanı politikasında da uygula.
  Menüyü gizlemek koruma değildir.
- Rol bilgisini istemciden alan her yeri veritabanı/JWT kaynağına çevir
- Netlify başlıklarını netlify.toml veya _headers dosyasında yapılandır
- CSP başlığını önce "report-only" modda ekle, kırılan bir şey var mı gör,
  sonra zorlayıcı moda geç

KABUL KRİTERLERİ
- [ ] "Yayın öncesi zorunlu" listesindeki her madde kapatıldı
- [ ] service_role anahtarı istemci paketinde geçmiyor (build sonrası arandı)
- [ ] Her tabloda RLS açık
- [ ] Güvenlik başlıkları yapılandırıldı ve doğrulandı
- [ ] npm audit'te yüksek/kritik açık kalmadı
- [ ] Her düzeltme için doğrulama yöntemi yazıldı
- [ ] npm run build hatasız
- [ ] Uygulamanın tüm ana akışları hâlâ çalışıyor (regresyon testi yapıldı)

YAPMA
- Hepsini tek oturumda yapma
- Bir açığı kapatırken işlevi sessizce bozma
- Sırları koddan silip "çözüldü" deme — iptal/yenileme şart
- CSP'yi doğrudan zorlayıcı modda ekleme
- Raporda olmayan konularda refactor yapma
```
