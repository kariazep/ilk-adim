import type { ChildContactStatus } from '@shared/contacts';
import type { BadgeTone } from '../../components/ui/badge';

// features/contacts/messages.ts — §10.7: kullanıcıya görünen tüm metinler
// burada. "Acil Kişiler" akışının personel tarafı (kisiler-bolumu.tsx,
// Veliler ekranı); veli kartı Y4-9a'da kalktı.
const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

export const CONTACTS_METIN = {
  hata: {
    baslik: 'Kişiler yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  // add_child_contact/resolve_child_contact/update_child_contact/
  // delete_child_contact'ın fırlattığı düz Error(kod)
  // literalleri — absence/messages.ts:ABSENCE_METIN.hatalar İLE AYNI
  // "includes" kalıbı (mapContactsError, aşağıda).
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    gecersiz_durum: 'Bu kayıt zaten işlenmiş — liste güncellendi.',
    // delete_child_contact'ın kayit_referansli literali (G22 Faz 2.5 fix
    // turu 2 — gecersiz_durum'dan AYRI: bu kişi bir teslim kaydında
    // referans veriliyor, "zaten işlenmiş" mesajı yanıltıcı olurdu).
    // Yönlendirici: "Teslim Alabilir" alanı update_child_contact ile
    // KAPATILABİLİR (kisiler-bolumu.tsx düzenle formu) — kayıt SİLİNMEDEN
    // pasif bırakılabilir, gerçekten mevcut bir eylem.
    kayit_referansli: 'Bu kişi teslim kayıtlarında yer alıyor, bu yüzden silinemez. "Teslim Alabilir" yetkisini kapatarak pasif bırakabilirsiniz.',
    bilinmeyen: HATA_GENEL,
  },
  durum: {
    pending: 'Bekliyor',
    approved: 'Onaylandı',
    rejected: 'Reddedildi',
  } satisfies Record<ChildContactStatus, string>,
  teslimAlabilir: 'Teslim Alabilir',
  alanlar: {
    name: { etiket: 'Ad Soyad' },
    relationship: { etiket: 'Yakınlık' },
    phone: { etiket: 'Telefon' },
    canPickup: { etiket: 'Teslim Alabilir' },
  },
  taleplerim: {
    baslik: 'Taleplerim',
    redNotuEtiketi: 'Okulun notu',
  },
  // Çocuk detayı "Kişiler" bölümü (kisiler-bolumu.tsx) — personel tarafı
  // metinleri.
  bolum: {
    baslik: 'Kişiler',
    altbaslik: 'Acil durum kişileri ve teslim yetkisi olan kişiler.',
    bos: {
      baslik: 'Henüz kişi kaydı yok',
      aciklama: 'Acil durum kişisi veya teslim yetkisi olan bir kişi ekleyin.',
    },
    ekleButonu: 'Kişi Ekle',
    ekleBasligi: 'Kişi Ekle',
    ekleBasari: 'Kişi eklendi.',
    // KisiFormDialog'un (Ekle VE Düzenle) paylaşılan DialogDescription'ı.
    formAciklamasi: 'Acil durumda ulaşılacak veya öğrenciyi teslim alabilecek kişinin bilgilerini girin.',
    duzenleButonu: 'Düzenle',
    duzenleBasligi: 'Kişiyi Düzenle',
    duzenleBasari: 'Kişi güncellendi.',
    silButonu: 'Kaldır',
    silOnay: {
      baslik: 'Kişiyi kaldır',
      aciklama: 'Bu kişiyi acil kişi/teslim yetkilisi listesinden kaldırmak istediğinize emin misiniz?',
      onayla: 'Kaldır',
      basari: 'Kişi kaldırıldı.',
    },
    bekleyenBaslik: 'Bekleyen Talepler',
    reddedilenBaslik: 'Reddedilen Talepler',
    onayla: 'Onayla',
    reddet: 'Reddet',
    basari: {
      onaylandi: 'Talep onaylandı.',
      reddedildi: 'Talep reddedildi.',
    },
    redDialog: {
      baslik: 'Kişi Talebini Reddet',
      aciklama: 'Bu kişi talebini reddetmek üzeresiniz. Red notu kayıtta saklanır.',
      notEtiketi: 'Red Notu',
      onaylaButonu: 'Reddet',
    },
    iptal: 'İptal',
    kaydet: 'Kaydet',
  },
} as const;

// CONTACTS_METIN.durum'un (yalnız METİN) Badge `tone` karşılığı —
// children/messages.ts:CHILD_STATUS_TONE İLE AYNI kalıp; kisiler-karti.tsx
// (veli) VE kisiler-bolumu.tsx (personel) İKİSİ DE BURADAN okur.
export const CONTACT_DURUM_TONE: Record<ChildContactStatus, BadgeTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

export function mapContactsError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return CONTACTS_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return CONTACTS_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('gecersiz_durum')) return CONTACTS_METIN.hatalar.gecersiz_durum;
    if (error.message.includes('kayit_referansli')) return CONTACTS_METIN.hatalar.kayit_referansli;
  }
  return CONTACTS_METIN.hatalar.bilinmeyen;
}
