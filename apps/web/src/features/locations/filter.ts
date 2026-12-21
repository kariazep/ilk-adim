// features/locations/filter.ts — G20 Faz 5A: TEK kaynak yardımcı. Seçili
// kampüsün ('all' | uuid) sorgu filtresine ve query key parçasına
// çevrilmesi + kampüs kolonunun görünürlük kuralı BURADA yaşar — 17 okuma
// fonksiyonu ve 6 liste ekranı bu üç fonksiyonu çağırır, `=== 'all'`
// karşılaştırması BAŞKA HİÇBİR yerde yazılmaz (kart açık gereği).
//
// KURAL (G20 Faz 5A düzeltme turu — Opus incelemesi ÖNEMLİ-1, evrak-matrisi.tsx
// bulgusu): Query key YALNIZ `kampusAnahtari` ile üretilir; `kampusFiltresi`
// YALNIZ `.eq()` yüklemi içindir. İkisini KARIŞTIRMAK 'all' durumunda İKİ
// FARKLI anahtar üretir — `kampusFiltresi('all')` → `undefined` (segment YOK),
// `kampusAnahtari('all')` → `'all'` (segment VAR). Bir query'nin useQuery
// anahtarını `kampusAnahtari` ile kurup, AYNI query'nin cache'ine
// setQueryData/getQueryData ile YAZAN bir mutasyonun anahtarını `kampusFiltresi`
// ile kurmak (veya tam tersi) — invalidateQueries'in önek eşleşmesiyle
// GİZLENEBİLEN, ama setQueryData/getQueryData'nın TAM eşitlik gerektirmesiyle
// AÇIĞA ÇIKAN bir hataya yol açar (çok-kampüslü org + "Tüm kampüsler"de
// optimistic güncelleme var olmayan bir cache girdisine yazar).
import type { LocationRow } from './api';
import { LOCATIONS_METIN } from './messages';

// 'all' → filtre YOK (undefined). RLS zaten çağıranın erişim kümesine
// kısıtlar (Faz 2), bu yüzden 'all' güvenli bir "hepsi" anlamına gelir.
export function kampusFiltresi(activeLocationId: string): string | undefined {
  return activeLocationId === 'all' ? undefined : activeLocationId;
}

// Query key parçası — HER ZAMAN string olsun ki cache anahtarı kararlı kalsın.
export function kampusAnahtari(activeLocationId: string): string {
  return activeLocationId === 'all' ? 'all' : activeLocationId;
}

// Kampüs kolonu (6 liste) YALNIZ ikisi birden doğruyken görünür: birden
// fazla kampüs var VE "Tüm kampüsler" seçili — tek kampüste veya belirli bir
// kampüs seçiliyken kolon gereksiz bilgi taşır (satırların hepsi zaten aynı
// kampüste).
export function kampusKolonuGorunur(locations: LocationRow[], activeLocationId: string): boolean {
  return locations.length > 1 && activeLocationId === 'all';
}

// G20 Faz 5C — Excel/print çıktı üst bilgisi. Sorgu filtresi/query key/kolon
// GÖRÜNÜRLÜĞÜ ile İLGİSİZ, DÖRDÜNCÜ bir amaç (yukarıdaki üç yardımcının
// "kart açık gereği" ilişkilendirdiği fonksiyon/ekranlar bu fonksiyonu
// ÇAĞIRMAZ): tek kampüslü okulda çıktıya HİÇBİR satır eklenmez (undefined —
// mevcut çıktı BİREBİR aynı kalır), çok kampüslü okulda "Tüm kampüsler"
// (LOCATIONS_METIN.secici.tumKampusler İLE AYNI kaynak — kampüs seçicisinin
// kendi etiketi, ayrı bir kopya AÇILMAZ) veya seçili kampüsün adı döner.
export function kampusCiktiEtiketi(locations: LocationRow[], activeLocationId: string): string | undefined {
  if (locations.length <= 1) return undefined;
  if (activeLocationId === 'all') return LOCATIONS_METIN.secici.tumKampusler;
  return locations.find((l) => l.id === activeLocationId)?.name;
}

// G114 Koşu D (kaynak: C15 / KK17) — kampüs ALANI zorunluluğu, BEŞİNCİ bir amaç (sorgu
// filtresi / query key / kolon görünürlüğü / çıktı etiketinden bağımsız): okulun birden çok
// AKTİF kampüsü varsa ekleme/oluşturma yüzeylerinde kampüs alanı çizilir ve doldurulması
// zorunludur; tek aktif kampüste alan ÇİZİLMEZ ve yüke kampüs konmaz (sunucu tek kampüsü
// kendisi damgalar). Pasif kampüs sayılmaz — yeni kayıt pasif kampüse açılmaz.
export function kampusSecimiZorunlu(locations: LocationRow[]): boolean {
  return locations.filter((l) => l.isActive).length >= 2;
}

// Alanın başlangıç değeri: seçili kampüs ('all' değilse) AKTİF bir kampüsse o kampüsün id'si;
// "Tüm kampüsler" görünümünde önerilecek TEK bir kampüs yoktur, pasif ya da listede olmayan
// kampüs de önerilmez — boş döner (kullanıcı kendisi seçer). `=== 'all'` karşılaştırması bu
// dosyada kalır: çağıranlar ham `activeLocationId`yi bu işleve verir.
export function kampusVarsayilani(locations: LocationRow[], activeLocationId: string): string {
  if (activeLocationId === 'all') return '';
  return locations.some((l) => l.id === activeLocationId && l.isActive) ? activeLocationId : '';
}
