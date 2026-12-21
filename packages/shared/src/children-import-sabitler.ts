// packages/shared/src/children-import-sabitler.ts — G68 Dalga F1. Bu modül
// HİÇBİR ŞEY ithal etmez (özellikle zod YOK): YAPRAK sabit modülüdür.
// @shared/children-import bu tanımları AYNEN yeniden dışa açar (dış API
// DEĞİŞMEZ).

// G85-A — 500 artık PARTİ (batch) tavanıdır: RPC/EF tek transaction başına
// AYNEN 500 satır alır (DEĞİŞMEDİ), ama DOSYA artık daha büyük olabilir
// (IMPORT_DOSYA_SATIR_TAVAN) — istemci dosyayı 500'lük partilere böler
// (features/children/import/dogrula.ts:partileriOlustur), her parti kendi
// dry_run/yazma çağrısını AYRI yapar (K3, plan §0).
export const IMPORT_SATIR_TAVAN = 500;
// G85-A — dosya BOYUT tavanı 2 MB'dan 5 MB'a çıkarıldı (K3): CSV (T2) metin
// dosyaları xlsx'e göre daha büyük satır sayısını daha küçük bayta sığdırır,
// 2 000 satırlık bir CSV dosyası kolayca 2 MB'ı geçebilir.
export const IMPORT_DOSYA_TAVAN_BYTE = 5 * 1024 * 1024;
// G85-A — dosya SATIR tavanı (T3): tek dosyada en fazla bu kadar veri satırı
// kabul edilir; IMPORT_SATIR_TAVAN'dan (parti) BÜYÜK olmalı ki birden fazla
// parti anlamlı olsun. Sihirbaz `dosyayiAyristir`i bu değerle çağırır
// (varsayılan hâlâ IMPORT_SATIR_TAVAN — Dalga B personel sihirbazı tek
// partiyle çalıştığından varsayılanı DEĞİŞTİRMEDEN kullanır).
export const IMPORT_DOSYA_SATIR_TAVAN = 2000;

// Şablonun 18 sütunu — sıra, `CHILDREN_METIN.iceAktar.sutunlar`'ın (başlık
// metinleri) TEK doğru anahtar kümesi; şablon üretimi VE ayrıştırma bunu kullanır.
// G88-B — 'servis'/'aidatPlani' SONA eklendi (K1); İKİSİ DE İSTEĞE BAĞLIDIR
// (features/children/import/ayristir.ts:IMPORT_OPSIYONEL_ALANLAR — eski 16
// sütunlu dosyalar/şablonlar bu iki başlık OLMADAN çalışmaya devam eder).
export const IMPORT_ALANLAR = [
  'ad',
  'soyad',
  'dogumTarihi',
  'cinsiyet',
  'sinif',
  'veli1AdSoyad',
  'veli1Telefon',
  'veli1Eposta',
  'veli1Yakinlik',
  'veli1YasalTemsilci',
  'veli2AdSoyad',
  'veli2Telefon',
  'veli2Eposta',
  'veli2Yakinlik',
  'veli2YasalTemsilci',
  'birincilVeli',
  'servis',
  'aidatPlani',
] as const;
export type ImportAlan = (typeof IMPORT_ALANLAR)[number];

export const IMPORT_GENDERS = ['female', 'male', 'unspecified'] as const;
export type ImportGender = (typeof IMPORT_GENDERS)[number];

// K1 — 'vasi' BİLEREK burada YOK: vasi mahkeme kararıyla çocuk formundan
// eklenir, toplu içe aktarmadan eklenemez (relation alanı bu değeri görürse
// ayrı bir kod döner — children-import.ts:importGuardianSchema.relation).
export const IMPORT_RELATIONS = ['anne', 'baba', 'anneanne', 'babaanne', 'dede', 'diger'] as const;
export type ImportRelation = (typeof IMPORT_RELATIONS)[number];

// zod mesajları KOD'dur (UI metni CHILDREN_METIN.iceAktar.hatalar[kod]);
// IceAktarHataKodu bu kodların union'ıdır.
export const ICE_AKTAR_HATA_KODLARI = [
  'adKisa',
  'soyadKisa',
  'dogumTarihiGecersiz',
  'dogumTarihiGelecek',
  'cinsiyetTanimsiz',
  'sinifUzun',
  'veliAdKisa',
  'veliTelefon',
  'veliEposta',
  'veliYakinlik',
  'veliVasi',
  'veli2Eksik',
  'veli2AyniTelefon',
  'birincilGecersiz',
  'birincil2VeliYok',
  'yasalTemsilciYok',
  'evetHayirTanimsiz',
  'dosyaIciMukerrer',
] as const;
export type IceAktarHataKodu = (typeof ICE_AKTAR_HATA_KODLARI)[number];

// Sunucunun (dry_run) döndürdüğü önizleme sonucu — spec §3 dönüş şekli.
// G85-A — 'guncellenecek' eklendi (K1, T1): p.guncelle=true iken 'zaten_
// kayitli' bir satır artık bu durumu alır (sunucu güncelleyecek, atlamaz).
export type ImportSatirDurumu = 'yeni' | 'zaten_kayitli' | 'guncellenecek' | 'hata';
// G88-A/B — 'gecersiz_servis'/'gecersiz_aidat_plani' eklendi (K1): servis
// güzergâhı/aidat planı adı org içinde eşleşmezse (0 ya da >1 eşleşme)
// import_children RPC'sinin döndürdüğü satır hatası kodları.
export type ImportSatirKodu =
  | 'sinif_bulunamadi'
  | 'sinif_belirsiz'
  | 'kampus_gerekli'
  | 'gecersiz_girdi'
  | 'gecersiz_servis'
  | 'gecersiz_aidat_plani';
