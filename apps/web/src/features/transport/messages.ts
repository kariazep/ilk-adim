import type { BadgeTone } from '../../components/ui/badge';

// features/transport/messages.ts — §10.7: /transport ekranının tükettiği tüm
// metinler. Kaynak: git show 4ff0a4c:src/lib/i18n/translations/service.ts
// ('service.*' anahtarları — ekle/liste/atama alt kümesi BİREBİR aktarılır;
// 'service.parentCardTitle' vd. veli-görünümü anahtarları G8'in kapsamı,
// BURADA YOK; 'medication.*' anahtarları BAŞKA bir dikey, BURADA YOK).
const HATA_GENEL = 'Bir şeyler ters gitti. Lütfen tekrar deneyin.';

// Badge tone haritası (staff-members/personel-listesi.tsx'teki `row.active ?
// 'success' : 'neutral'` İLE AYNI kalıp — aktif/pasif bir DURUM, kategori/
// kimlik etiketi değil, §9.4 ilkesiyle UYUMLU semantic tone kullanır).
export const TRANSPORT_ROUTE_STATUS_TONE: Record<'active' | 'inactive', BadgeTone> = {
  active: 'success',
  inactive: 'neutral',
};

export const TRANSPORT_METIN = {
  sayfa: {
    baslik: 'Servis',
    aciklama: 'Servis güzergâhları, şoförler ve öğrenci atamaları.',
  },
  hata: {
    baslik: 'Servis bilgileri yüklenemedi',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  // save_service_route/delete_service_route/assign_child_route'un fırlattığı
  // düz Error(kod) literalleri — staff-members/messages.ts:mapPersonelError
  // İLE AYNI "includes" kalıbı.
  hatalar: {
    yetkisiz: 'Bu işlem için yetkiniz yok.',
    gecersiz_girdi: 'Girilen bilgileri kontrol edin.',
    // D3 final-fix kalıbı — metin dürüst: kayıt gerçekten güncellendi (liste
    // yeniden çekiliyor), yalnız kullanıcının istediği geçiş ARTIK geçerli
    // değil (assign_child_route'un PASİF rotaya atama guard'ı).
    gecersiz_durum: 'Bu güzergahın durumu değişmiş. Liste güncellendi.',
    bilinmeyen: HATA_GENEL,
  },

  ekle: {
    baslik: 'Güzergah Ekle',
    alanlar: {
      name: { etiket: 'Güzergah adı' },
      plate: { etiket: 'Araç plakası (isteğe bağlı)' },
      // G21 Faz 5-B düzeltme turu (Opus KARAR 3) — kaynak parantezi kalktı:
      // Select artık `drivers` tablosundan besleniyor (Faz 5-B Adım 5),
      // "Servis personelinden" ifadesi ARTIK YANLIŞ (o kaynak SÖKÜLDÜ).
      driver: { etiket: 'Şoför', yok: 'Şoför seçilmedi' },
      phone: { etiket: 'İletişim telefonu (isteğe bağlı)' },
      capacity: { etiket: 'Kapasite (isteğe bağlı)' },
    },
    kaydet: 'Güzergah Ekle',
    basarili: 'Güzergah eklendi.',
    // G21 Faz 5-B düzeltme turu (Opus KARAR 3) — eski metin "aktif 'Servis'
    // rolünde personel yok" diyordu (ESKİ staff-role kaynağının izi); şoför
    // listesi artık AYRI bir sekmede (Şoförler) yönetiliyor, metin buna göre.
    soforYok: 'Henüz şoför eklenmemiş. Şoförler sekmesinden ekleyebilirsiniz.',
  },

  liste: {
    baslik: 'Güzergahlar',
    sayacEtiket: (count: number) => `${count} güzergah`,
    bos: { baslik: 'Henüz güzergah tanımlanmadı. İlk güzergah eklendiğinde burada listelenir.' },
    durum: {
      active: 'Aktif',
      inactive: 'Pasif',
    },
    soforYok: 'Şoför atanmadı',
    ogrenciSayisiEtiket: (count: number) => `${count} öğrenci`,
    ogrenciSayisiKapasiteEtiket: (count: number, capacity: number) => `${count}/${capacity} öğrenci`,
    deaktifEt: 'Pasifleştir',
    aktifEt: 'Aktifleştir',
    sil: 'Sil',
    silOnay: {
      baslik: 'Güzergahı sil',
      aciklama: (name: string) => `${name} güzergahı silinsin mi? Öğrenci atamaları kaldırılacak.`,
      onayla: 'Sil',
      basarili: 'Güzergah silindi.',
    },
    durumBasarili: {
      aktif: 'Güzergah aktifleştirildi.',
      pasif: 'Güzergah pasifleştirildi.',
    },
    genisletAc: (name: string) => `${name} öğrenci atamasını düzenle`,
    genisletKapat: (name: string) => `${name} atama panelini kapat`,

    atama: {
      baslik: 'Öğrenci Atama',
      ogrencilerBaslik: 'Güzergah Öğrencileri',
      ogrenciYok: 'Bu güzergaha atanmış öğrenci yok.',
      cikarButon: 'Çıkar',
      cikarAria: (name: string) => `${name} öğrencisini güzergahtan çıkar`,
      // capacityFullWarning (kaynak) — dolu olsa da atama ENGEL DEĞİL, yalnız
      // bilgi notu (assign_child_route'ta kapasite kontrolü YOK, G6 kararı).
      kapasiteDoluUyarisi: (count: number, capacity: number) => `Kapasite dolu (${count}/${capacity}) — yine de atama yapılabilir.`,
      aramaYerTutucu: 'Atanacak öğrenciyi ara...',
      aramaSonucuYok: 'Bu aramaya uyan atanmamış öğrenci yok.',
      ataButon: 'Ata',
      ataAria: (name: string) => `${name} öğrencisini bu güzergaha ata`,
      ataBasarili: 'Öğrenci güzergaha atandı.',
      cikarBasarili: 'Öğrenci güzergahtan çıkarıldı.',
    },
  },

  // G109 T11 — "Dışa aktar" menüsünün (Excel / CSV / PDF raporu) servis listesi tanımı
  // (features/transport/disa-aktarim.ts tüketir). `kolonlar` anahtar sırası sütun sırasıdır.
  // Şoför telefonu ekranda maskesiz göründüğünden dosyada da yer alır; öğrenci ve veli iletişim
  // bilgisi yoktur.
  disaAktar: {
    belgeAdi: 'Servis Listesi',
    dosyaAdiGovdesi: 'servis-listesi',
    kolonlar: {
      guzergah: 'Güzergâh',
      plaka: 'Plaka',
      sofor: 'Şoför',
      soforTelefonu: 'Şoför Telefonu',
      kapasite: 'Kapasite',
      ogrenci: 'Öğrenci',
      durum: 'Güzergâh Durumu',
    },
    ozet: {
      guzergah: 'Güzergâh sayısı',
      tasinan: 'Taşınan öğrenci',
    },
    filtre: {
      kampus: 'Kampüs',
    },
  },
} as const;

export function mapTransportError(error: unknown): string {
  if (error instanceof Error) {
    if (error.message.includes('yetkisiz')) return TRANSPORT_METIN.hatalar.yetkisiz;
    if (error.message.includes('gecersiz_girdi')) return TRANSPORT_METIN.hatalar.gecersiz_girdi;
    if (error.message.includes('gecersiz_durum')) return TRANSPORT_METIN.hatalar.gecersiz_durum;
  }
  return TRANSPORT_METIN.hatalar.bilinmeyen;
}
