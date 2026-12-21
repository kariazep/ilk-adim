import type { BulletinStatus, BulletinSectionKey, MealPortion } from '@shared/bulletins';
import type { BadgeTone } from '../../components/ui/badge';

// features/bulletins/messages.ts — G23 Faz 5: contacts/messages.ts +
// media/messages.ts kalıbı. Ekranda görünecek TÜM metinler burada (Faz 6
// JSX'ine hiçbir metin gömülmeyecek — CLAUDE.md "arayüzde görünen hiçbir
// metin koda gömülmez" kuralı, şimdiden hazırlanır).
const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

export const BULTEN_METIN = {
  // Y4-6 (F1) — Günlük Akış sayfası (routes/daily-flow).
  gunlukAkisSayfasi: {
    baslik: 'Günlük Akış',
    aciklama: 'Sınıfın günlük akış bülteni: hazırlama, yazdırma ve kopyalama.',
  },
  baslik: 'Günlük Akış Bülteni',
  bos: {
    liste: { baslik: 'Henüz bülten girilmemiş', aciklama: 'Bu sınıf için bugüne kadar bülten kaydedilmedi.' },
    detay: { baslik: 'Bülten bulunamadı', aciklama: 'Bu bülten silinmiş ya da hiç oluşturulmamış olabilir.' },
    foto: { baslik: 'Henüz fotoğraf eklenmedi', aciklama: 'Bu bültene fotoğraf ekleyebilirsiniz.' },
    // Faz 6 — sınıf listesi boşsa (okulda hiç sınıf yoksa).
    sinif: { baslik: 'Sınıf bulunamadı', aciklama: 'Bu bültenin gösterileceği bir sınıf yok.' },
  },
  hata: {
    baslik: 'Bülten yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  form: {
    baslikEtiketi: 'Başlık',
    tarihEtiketi: 'Tarih',
    sinifEtiketi: 'Sınıf',
    etkinliklerEtiketi: 'Etkinlikler',
    beslenmeEtiketi: 'Beslenme',
    uykuEtiketi: 'Uyudu mu?',
    uykuSuresiEtiketi: 'Uyku süresi (dakika)',
    ruhHaliEtiketi: 'Ruh hâli',
    yarinNotlariEtiketi: 'Yarın için notlar',
    ogrenciNotuEtiketi: 'Öğrenciye özel not',
    taslakKaydetButonu: 'Taslak Kaydet',
    yayimlaButonu: 'Hazır Olarak Kaydet',
    taslakSilButonu: 'Taslağı Sil',
    duenuKopyalaButonu: 'Dünü Kopyala',
    // Faz 6 ekleri (§7.3) — sekme kabuğu/bölümlü form.
    sinifSeciciYerTutucu: 'Sınıf seç',
    tarihSeciciAria: 'Bülten tarihi',
    uykuUyuduSecenegi: 'Uyudu',
    uykuUyumadiSecenegi: 'Uyumadı',
    porsiyonYerTutucu: 'Seçilmedi',
    ogrenciNotuAciklamasi: 'Bu öğrenciye özel bir not ekleyebilirsiniz.',
    dunKopyalandiBos: 'Dün için kayıtlı bir bülten bulunamadı.',
    fotoOnceKaydetBilgisi: 'Fotoğraf ekleyebilmek için önce taslağı kaydedin.',
  },
  onay: {
    silBaslik: 'Taslağı sil',
    silAciklama: 'Bu taslak bülten silinsin mi? Bu işlem geri alınamaz.',
    silOnayla: 'Sil',
  },
  basari: {
    kaydedildi: 'Bülten kaydedildi.',
    yayimlandi: 'Bülten hazır olarak kaydedildi.',
    silindi: 'Taslak silindi.',
    fotoYuklendi: 'Fotoğraf yüklendi.',
    fotoSilindi: 'Fotoğraf silindi.',
  },
  foto: {
    baslik: 'Fotoğraflar',
    yukleButonu: 'Fotoğraf Ekle',
    indirButonu: 'İndir',
    silButonu: 'Sil',
    // Faz 6 — silme ConfirmDialog metinleri.
    silOnayBaslik: 'Fotoğrafı sil',
    silOnayAciklama: 'Bu fotoğraf silinsin mi? Bu işlem geri alınamaz.',
    silOnayla: 'Sil',
  },
  // Veli kartı (Faz 6) Y4-9a'da kalktı; blok yaşar: bulten-foto-bolumu.tsx ve
  // vitrin (dev/showcase/bulten-section.tsx) anahtarlarını okur.
  veli: {
    baslik: 'Günlük Akış',
    // Faz 6 ekleri.
    sonBultenlerBaslik: 'Son Bültenler',
    fotoGoruntuleAria: (baslik: string) => `${baslik} fotoğrafını büyüt`,
    // İnceleme düzeltmesi (I-3) — "700 dk" gibi bileşik metinler JSX'e
    // gömülü ham `dk` birimi TAŞIMAZ, biçimlendirici burada yaşar.
    uykuSuresiMetni: (dakika: number) => `${dakika} dk`,
  },
  // Y4-5b (F1, F3) — Günlük Akış çıktısı (bulten-cikti.tsx, icerik.ts:bultenDuzMetni).
  cikti: {
    yazdirButonu: 'Yazdır / PDF',
    kopyalaButonu: 'Metni kopyala',
    kopyalandi: 'Metin panoya kopyalandı.',
    kopyalanamadi: 'Metin kopyalanamadı. Lütfen tekrar deneyin.',
    belgeAdi: 'Günlük Akış',
    etiketliSatir: (etiket: string, deger: string) => `${etiket}: ${deger}`,
    uykuMetni: (uyudu: boolean, dakika?: number) =>
      uyudu ? (dakika === undefined ? 'Uyudu' : `Uyudu (${dakika} dk)`) : 'Uyumadı',
  },
  ayarlar: {
    baslik: 'Günlük Bülten',
    aciklama: 'Öğretmenlerin günlük bültende hangi bölümleri dolduracağını seçin.',
    bolumAciklamalari: {
      etkinlikler: 'Sınıfta yapılan etkinlikler bölümü.',
      beslenme: 'Kahvaltı/öğle/ikindi porsiyon bilgisi bölümü.',
      uyku: 'Uyku durumu ve süresi bölümü.',
      ruh_hali: 'Çocuğun günün genel ruh hâli bölümü.',
      yarin_notlari: 'Yarın için hatırlatma notları bölümü.',
      fotograflar: 'Sınıf fotoğrafları bölümü.',
    } satisfies Record<BulletinSectionKey, string>,
    // Faz 6 — ayarlar sekmesi kaydet aksiyonu.
    kaydetButonu: 'Kaydet',
    kaydedildiBildirimi: 'Ayarlar kaydedildi.',
  },
  // save_daily_bulletin/publish_bulletin/delete_bulletin/save_bulletin_
  // settings RPC'leri + manage-bulletin-photos EF'inin fırlattığı düz
  // `Error(kod)` nesneleri — kart §3.6'nın SEKİZ literali eksiksiz (+
  // baglanti + bilinmeyen).
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    gecersiz_durum: 'Bu bülten zaten işlenmiş — liste güncellendi.',
    mukerrer_bulten: 'Bu sınıf için bu tarihte zaten bir bülten var.',
    foto_var: 'Bu taslakta fotoğraf var. Önce fotoğrafları silin.',
    riza_yok: 'Bu sınıftaki bazı öğrencilerin fotoğraf rızası yok. Rıza alınmadan fotoğraf eklenemez.',
    bulunamadi: 'Fotoğraf bulunamadı.',
    nesne_bulunamadi: 'Bülten bulunamadı, tekrar deneyin.',
    baglanti: 'İşlem şu anda yapılamıyor. İşlem tamamlanmadı — tekrar deneyin; sorun sürerse uygulamayı kapatıp yeniden açın.',
    bilinmeyen: HATA_GENEL,
  },
} as const;

// Label map'ler — `satisfies Record<…, string>` ile (Record<string,string>
// tuzağı YASAK: `official-letter` dersi — anahtar kümesi zod tipiyle
// KAPALI kalmalı, `satisfies` bunu derleme zamanında zorlar).
export const BULTEN_DURUM_METIN = {
  draft: 'Taslak',
  published: 'Hazır',
} satisfies Record<BulletinStatus, string>;

export const BULTEN_BOLUM_METIN = {
  etkinlikler: 'Etkinlikler',
  beslenme: 'Beslenme',
  uyku: 'Uyku',
  ruh_hali: 'Ruh Hâli',
  yarin_notlari: 'Yarın İçin Notlar',
  fotograflar: 'Fotoğraflar',
} satisfies Record<BulletinSectionKey, string>;

export const BULTEN_OGUN_METIN = {
  kahvalti: 'Kahvaltı',
  ogle: 'Öğle',
  ikindi: 'İkindi',
} satisfies Record<'kahvalti' | 'ogle' | 'ikindi', string>;

export const BULTEN_PORSIYON_METIN = {
  all: 'Hepsini yedi',
  some: 'Bir kısmını yedi',
  none: 'Yemedi',
} satisfies Record<MealPortion, string>;

// BULTEN_DURUM_METIN'in (yalnız METİN) Badge `tone` karşılığı —
// children/messages.ts:CHILD_STATUS_TONE İLE AYNI kalıp.
export const BULTEN_DURUM_TONE = {
  draft: 'warning',
  published: 'success',
} satisfies Record<BulletinStatus, BadgeTone>;

// "Güncellendi" (karar b, guncellendiMi türetimi) — NÖTR/INFO rozettir,
// DANGER DEĞİL (plan anti-pattern maddesi: kategori/kimlik etiketi asla
// semantic tone almaz kuralının DIŞINDA — bu bir DURUM rozetidir, ama bir
// "hata"/"risk" göstergesi DEĞİLDİR). `BadgeTone` TAM 5 tone'luk kapalı
// union'dır (components/ui/badge.tsx'teki `BadgeTone`) — genişletilmez.
export const GUNCELLENDI_TONE: BadgeTone = 'info';
export const GUNCELLENDI_METIN = 'Güncellendi';

// İnceleme düzeltmesi (I-3) — `bulletinDate` ('YYYY-AA-GG', saat dilimsiz
// takvim günü) ham ISO olarak EKRANA BASILAMAZ. medication/messages.ts:
// istanbulGunAnahtari/formatIlacSaati İLE AYNI Europe/Istanbul-
// çıpalı `Intl.DateTimeFormat` kalıbı — `new Date(iso).toLocaleDateString()`
// gibi yerel-saat-dilimine bağımlı bir çağrı KULLANILMAZ, biçim TR
// kullanıcı beklentisiyle (GG.AA.YYYY) üretilir.
export function formatBultenTarihi(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')}`;
}

// ⚠ SIRA DERSİ (BAĞLAYICI, media/messages.ts sonundaki DİKKAT bloğuyla
// AYNI ders): `nesne_bulunamadi` literali `bulunamadi` alt dizesini TAŞIR —
// bu yüzden `nesne_bulunamadi` genel `bulunamadi` kontrolünden ÖNCE
// denenir, aksi halde `nesne_bulunamadi` (EF `request-upload`/`finalize`'in
// hedef bülten satırı yok dalı) asla kendi metnine ulaşamaz, hep delete'in
// genel `bulunamadi` dalına düşerdi. Diğer yedi literal arasında alt-dize
// çakışması YOKTUR (kontrol edildi — kart §3.6) ama disiplin gereği YİNE DE
// özgülden genele sıralanır.
export function mapBulletinError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return BULTEN_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return BULTEN_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('gecersiz_durum')) return BULTEN_METIN.hatalar.gecersiz_durum;
    if (error.message.includes('riza_yok')) return BULTEN_METIN.hatalar.riza_yok;
    if (error.message.includes('mukerrer_bulten')) return BULTEN_METIN.hatalar.mukerrer_bulten;
    if (error.message.includes('foto_var')) return BULTEN_METIN.hatalar.foto_var;
    if (error.message.includes('nesne_bulunamadi')) return BULTEN_METIN.hatalar.nesne_bulunamadi;
    if (error.message.includes('bulunamadi')) return BULTEN_METIN.hatalar.bulunamadi;
    if (error.message.includes('Failed to fetch')) return BULTEN_METIN.hatalar.baglanti;
  }
  return BULTEN_METIN.hatalar.bilinmeyen;
}

// riza_yok'un eksik-çocuk SAYILI kullanıcı metni (plan Faz 5: "riza_yok
// [eksik-çocuk sayılı uyarı]"). Faz 6 bunu hem ön-uyarı bandında
// (fetchMissingPhotoConsents uzunluğu) hem BultenRizaHatasi.missingChildIds.
// length ile çağırır. Sayı-bağımsız genel `hatalar.riza_yok` metni AYRICA
// bulunur (mapBulletinError'ın dönüşü) — ikisi FARKLI bağlamlar (ön-uyarı
// vs. yüklemenin KENDİSİ reddedildiğinde).
export function rizaEksikUyarisi(adet: number): string {
  return `${adet} öğrencinin fotoğraf rızası yok. Rıza alınmadan bu sınıfa fotoğraf yüklenemez.`;
}
