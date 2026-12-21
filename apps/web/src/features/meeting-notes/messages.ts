import type { GorusmeKanali } from '@shared/meeting-notes';
import type { BadgeTone } from '../../components/ui/badge';
import type { TakipDurumu } from './api';

// features/meeting-notes/messages.ts — Y4-2: /meeting-notes ekranının tüm metinleri.
// Kanal veritabanı değeri ekranda yalnız `KANAL_ETIKETI` eşlemesiyle görünür (kart F2).

export const KANAL_ETIKETI: Record<GorusmeKanali, string> = {
  telefon: 'Telefon',
  yuz_yuze: 'Yüz yüze',
  whatsapp: 'WhatsApp',
  diger: 'Diğer',
};

export const TAKIP_ETIKETI: Record<Exclude<TakipDurumu, 'yok'>, string> = {
  bekliyor: 'Takip bekliyor',
  planli: 'Planlandı',
  tamamlandi: 'Tamamlandı',
};

export const TAKIP_TONU: Record<Exclude<TakipDurumu, 'yok'>, BadgeTone> = {
  bekliyor: 'warning',
  planli: 'neutral',
  tamamlandi: 'success',
};

export const GORUSME_METIN = {
  sayfa: {
    baslik: 'Görüşme Notları',
    aciklama: 'Velilerle yapılan görüşmeler ve takip edilecek konular.',
    ekle: 'Görüşme Notu Ekle',
  },
  hata: {
    baslik: 'Görüşme notları yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
  },
  bos: {
    baslik: 'Henüz görüşme notu yok',
    aciklama: 'Bir veliyle telefonda ya da yüz yüze konuştuğunuzda notunu buraya ekleyin.',
  },
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    bulunamadi: 'Bu görüşme notu artık yok. Liste güncellendi.',
    bilinmeyen: 'Bir şeyler ters gitti. Lütfen yeniden deneyin.',
  },
  suzgec: {
    aramaEtiketi: 'Notlarda ara',
    aramaYerTutucu: 'Çocuk adı ya da özet',
    cocukEtiketi: 'Çocuk',
    tumCocuklar: 'Tüm çocuklar',
    takipBekleyenler: 'Takip bekleyenler',
    sayac: (adet: number) => `${adet} not`,
    sonucYok: 'Bu süzgeçlere uyan görüşme notu yok.',
  },
  tablo: {
    etiket: 'Görüşme notları',
    kolonlar: {
      tarih: 'Tarih',
      cocuk: 'Çocuk',
      kanal: 'Görüşme şekli',
      ozet: 'Özet',
      takip: 'Takip',
      eylemler: 'Eylemler',
    },
    takipYok: 'Yok',
    duzenle: 'Düzenle',
    takipTamamla: 'Takip tamamlandı',
    sil: 'Sil',
  },
  silOnay: {
    baslik: 'Görüşme notu silinsin mi?',
    aciklama: (cocuk: string) => `${cocuk} için kaydedilen bu görüşme notu kalıcı olarak silinecek. Bu işlem geri alınamaz.`,
    onayla: 'Notu sil',
  },
  basari: {
    kaydedildi: 'Görüşme notu kaydedildi.',
    takipTamamlandi: 'Takip tamamlandı olarak işaretlendi.',
    silindi: 'Görüşme notu silindi.',
  },
  form: {
    yeniBaslik: 'Görüşme Notu Ekle',
    duzenleBaslik: 'Görüşme Notunu Düzenle',
    aciklama: 'Görüşmenin tarihini, nasıl yapıldığını ve konuşulanları yazın.',
    cocukAra: 'Çocuk ara',
    cocukAraYerTutucu: 'Ad ya da soyad yazın',
    cocuk: 'Çocuk',
    cocukYok: 'Aramaya uyan çocuk bulunamadı.',
    tarih: 'Görüşme tarihi',
    kanal: 'Görüşme şekli',
    ozet: 'Konuşulanlar',
    ozetSayac: (adet: number, enFazla: number) => `${adet} / ${enFazla}`,
    takipGunu: 'Takip günü (isteğe bağlı)',
    takipAciklama: 'Bu gün geldiğinde not panoda hatırlatılır.',
    vazgec: 'Vazgeç',
    kaydet: 'Kaydet',
  },
  // "Dışa aktar" menüsünün tanımı (disa-aktarim.ts tüketir). `kolonlar` anahtar sırası sütun sırasıdır.
  disaAktar: {
    belgeAdi: 'Görüşme Notları',
    dosyaAdiGovdesi: 'gorusme-notlari',
    kolonlar: {
      tarih: 'Tarih',
      cocuk: 'Çocuk',
      kanal: 'Görüşme Şekli',
      ozet: 'Özet',
      takipGunu: 'Takip Günü',
      takipDurumu: 'Takip Durumu',
    },
    ozet: {
      toplam: 'Toplam not',
      takipBekleyen: 'Takip bekleyen',
    },
    filtre: {
      cocuk: 'Çocuk',
      takip: 'Yalnız takip bekleyenler',
      arama: 'Arama',
    },
  },
} as const;

export function mapGorusmeError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return GORUSME_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return GORUSME_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('bulunamadi')) return GORUSME_METIN.hatalar.bulunamadi;
  }
  return GORUSME_METIN.hatalar.bilinmeyen;
}

// 'YYYY-AA-GG' → 'GG.AA.YYYY' (saat dilimsiz takvim günü; Date nesnesi kullanılmaz).
export function formatGorusmeTarihi(iso: string): string {
  const [yil, ay, gun] = iso.split('-');
  return `${gun}.${ay}.${yil}`;
}
