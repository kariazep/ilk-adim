## G15 · Bilgi mimarisi uygulaması

**TİP:** Uygulama · **Senin maddin:** 4, 8 · **Bağımlılık:** G02 + G03 onayım · **Oturum:** 2-3

```
GÖREV: Onayladığım adlandırma ve metin değişikliklerini uygula.

ÖNCE OKU
- docs/audit/02-adlandirma-onerisi.md
- docs/audit/03-metin-envanteri.md
Bu dosyalarda "ONAY: EVET" işaretlediğim satırları uygula. İşaretsiz veya
"ONAY: HAYIR" olanlara dokunma.

ADIMLAR
1. Menü ve başlık adlarını güncelle. Menü etiketi ile sayfa H1'i aynı olsun.
2. Menü sıralamasını onaylanan hiyerarşiye göre düzenle.
3. Yeni menü kategorilerini oluştur, ilgili sayfaları altına taşı.
4. Onaylanan açıklama metinlerini güncelle.
5. Rota (URL) değişikliği gerekiyorsa:
   - Eski rotadan yenisine yönlendirme (redirect) ekle. Kullanıcıların
     yer imleri ve paylaşılmış bağlantılar kırılmasın.
   - Yönlendirme haritasını docs/route-redirects.md dosyasına yaz.
6. Şunları da güncelle: breadcrumb, document.title, sekme adları, arama
   sonuçlarındaki sayfa adları, boş durum mesajlarındaki menü referansları,
   yardım metinlerindeki menü referansları.
7. i18n dosyalarında tüm dilleri güncelle. Bir dilde anahtar varsa hepsinde
   olmalı. Eksik kalanları raporla.
8. Bittiğinde dört rolün de yeni menü ağacını bana göster.

KAPSAM
- Navigasyon/sidebar bileşenleri
- Router yapılandırması
- Sayfa bileşenlerinin başlık kısımları
- i18n dosyaları (tüm diller)

KABUL KRİTERLERİ
- [ ] Sadece "ONAY: EVET" satırları uygulandı
- [ ] Her menü adı sayfa H1'i ile aynı
- [ ] Eski rotalar yeni rotalara yönlendiriyor
- [ ] Tüm dillerde i18n anahtarları eksiksiz
- [ ] Ölü link kalmadı (tüm rotaları gez ve doğrula)
- [ ] npm run build hatasız

YAPMA
- Onaylamadığım öneriyi uygulama
- Sayfaların içeriğine/işlevine dokunma — bu görev sadece isim, sıra ve metin
- Yeni sayfa oluşturma
- Tasarım/stil değiştirme
```
