// packages/shared/src/mask.ts — G26 Bölüm 2 Görev S1: merkezi KVKK (Kişisel
// Verilerin Korunması Kanunu — Türkiye'nin veri koruma mevzuatı) maskeleme
// yardımcıları.
//
// ÖNEMLİ — bu modül SALT GÖRSELDİR: veri istemciye zaten RLS (Row Level
// Security — satır bazlı erişim kontrolü, Postgres'in veriyi HANGİ satırların
// sorguya dahil olacağını belirleyen mekanizması) ve/veya RPC (Remote
// Procedure Call — istemcinin çağırdığı sunucu tarafı fonksiyon) katmanından
// süzülmüş halde gelir. Buradaki fonksiyonlar zaten-görünür bir metni ekranda
// yıldızlarken, gerçek erişim kapısı ASLA burada değildir — kapı her zaman
// RLS/RPC'dedir (bkz. supabase/migrations/20260813120000_g21_sofor_rpc.sql:
// 44-50 — TC kimlik no'nun ham hâli listede hiç yoktur, maskeleme SQL'de
// yapılır; burası yalnız SQL'in ZATEN maskeli döndürdüğü ya da başka bir
// yerde ham gelen ama ekranda gizlenmesi istenen değerleri biçimlendirir).
// Bu modül asla bir yetki kontrolü YERİNE GEÇMEZ.
//
// TC kimlik no ve telefon biçimleri, supabase/migrations/
// 20260813120000_g21_sofor_rpc.sql:84-85'teki SQL maskesiyle BİLEREK BİREBİR
// tutulur (`substr(d.national_id, 1, 3) || '*****' || right(d.national_id, 2)`)
// — istemci tarafında aynı alanı ikinci kez maskeleyen bir ekran, SQL'in
// ürettiğiyle FARKLI bir biçim üretirse kullanıcı için tutarsız görünür.
//
// Hepsi saf fonksiyon: yalnız yıldız/rakam üretir, Türkçe arayüz metni
// İÇERMEZ (boş girdide dönen '' için "—" gibi bir "boş hücre" metnini
// çağıran ekran kendi messages.ts'inden verir — CLAUDE.md kuralı: arayüzde
// görünen metin koda gömülmez, i18n anahtarı üzerinden gelir).
//
// Not (G33 P-4, 2026-08-21): `maskeleIBAN`/`maskeleAdres`'in bugün hiçbir
// ekran tüketicisi yok — G26 KVKK altyapısının parçası olarak ileriye dönük
// tutulur (`tests/shared/mask.test.ts` ikisini de test eder).

function sadeceRakamlar(deger: string): string {
  return deger.replace(/[^0-9]/g, '');
}

// maskeleTC — yalnız rakamlar alınır. 11 haneden farklıysa (eksik/taşkın
// girdi, veri kalitesi sorunu) tam maske döner — kısmi bir maske yanlış
// pozisyonlarda "son iki hane" izlenimi verip yanıltıcı olurdu. 11 hane ise
// SQL emsaliyle BİREBİR: ilk3 + sabit 5 yıldız + son2.
export function maskeleTC(deger: string | null | undefined): string {
  if (!deger) return '';
  const rakamlar = sadeceRakamlar(deger);
  if (rakamlar.length === 0) return '';
  if (rakamlar.length !== 11) return '*'.repeat(rakamlar.length);
  return `${rakamlar.slice(0, 3)}*****${rakamlar.slice(-2)}`;
}

// maskeleTelefon — yalnız rakamlar alınır. 4 haneden az ise (son iki hanenin
// bile ayırt edicilik taşımadığı bozuk/eksik girdi) tam maske döner. Aksi
// halde son iki hane kalır, geri kalanı yıldızlanır.
export function maskeleTelefon(deger: string | null | undefined): string {
  if (!deger) return '';
  const rakamlar = sadeceRakamlar(deger);
  if (rakamlar.length === 0) return '';
  if (rakamlar.length < 4) return '*'.repeat(rakamlar.length);
  return `${'*'.repeat(rakamlar.length - 2)}${rakamlar.slice(-2)}`;
}

// maskeleIBAN — boşluklar silinir, büyük harfe çevrilir (IBAN'ın kanonik
// yazımı büyük harf + boşluksuzdur). 8 karakterden kısaysa (ülke kodu + kontrol
// basamağı + banka kodu bile tam gelmemiş, bozuk girdi) tam maske döner. Aksi
// halde ilk 4 (ülke kodu + kontrol basamağı) ve son 4 hane kalır.
export function maskeleIBAN(deger: string | null | undefined): string {
  if (!deger) return '';
  const normalize = deger.replace(/\s+/g, '').toUpperCase();
  if (normalize.length === 0) return '';
  if (normalize.length < 8) return '*'.repeat(normalize.length);
  return `${normalize.slice(0, 4)}${'*'.repeat(normalize.length - 8)}${normalize.slice(-4)}`;
}

// maskeleAdres — DİĞER dördünden BİLEREK farklı: tam maske, sabit uzunluk
// (8 yıldız), UZUNLUK BİLGİSİ BİLE SIZMAZ. Gerekçe: TC kimlik no/telefon/
// IBAN'da son haneler OPERASYONEL bir gereklilik karşılar — personel/veli bu
// kısmi görünümle "hangi kayıt bu" ayrımını yapabilir (örn. aynı ada sahip iki
// şoförü son iki telefon hanesiyle ayırt etmek). Adreste böyle bir ayırt etme
// gerekliliği YOKTUR; kısmi ifşa (ör. ilk N karakter ya da uzunluğun kendisi)
// hiçbir operasyonel fayda üretmeden ek risk üretir — bu yüzden adres HER
// ZAMAN aynı sabit 8 yıldıza indirgenir.
export function maskeleAdres(deger: string | null | undefined): string {
  if (!deger) return '';
  if (deger.trim().length === 0) return '';
  return '*'.repeat(8);
}

// maskeleEposta — '@' yoksa ya da metnin başında/sonunda ise (bozuk/geçersiz
// e-posta) tam maske (8 yıldız) döner. Aksi halde yerel kısmın (@ öncesi) ilk
// karakteri kalır, geri kalanı yıldızlanır (en az 1 yıldız), alan adı (@
// sonrası) DEĞİŞMEDEN kalır — alan adı tek başına kişiyi ayırt etmez.
export function maskeleEposta(deger: string | null | undefined): string {
  if (!deger) return '';
  const trimmed = deger.trim();
  if (trimmed.length === 0) return '';
  const atIndex = trimmed.indexOf('@');
  if (atIndex <= 0 || atIndex === trimmed.length - 1) return '*'.repeat(8);
  const yerel = trimmed.slice(0, atIndex);
  const alanAdi = trimmed.slice(atIndex + 1);
  const ilkKarakter = yerel.slice(0, 1);
  const yildizSayisi = Math.max(1, yerel.length - 1);
  return `${ilkKarakter}${'*'.repeat(yildizSayisi)}@${alanAdi}`;
}
