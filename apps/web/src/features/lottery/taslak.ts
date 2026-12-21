import type { ApplicationV2Input } from '@shared/lottery';

// features/lottery/taslak.ts — G45 Faz 3 Görev 10 (E24). teknik-mimari.md
// §10.4'ün repodaki İLK uygulaması. Emsal: features/dashboard/components/
// gorevler-checklist.tsx'teki `oku` + `isaretle` (try/catch'li oku/yaz — localStorage her
// ortamda çalışmaz; yazılamazsa/okunamazsa sessizce "taslak yok" davranışına
// düşülür, sihirbaz asla patlamaz).
//
// FINAL düzeltme (whole-branch review, Important #4) — anahtar biçimi
// ÖNCEDEN §10.4'ün kendi standardını (`draft:{orgId}:{ekran}:{anahtar}`)
// İZLEMİYORDU (`anaokulu.kura.basvuru-taslak.<org>.<id>` yazıyordu — bu
// dosyanın "İLK uygulaması" iddiasıyla ÇELİŞİYORDU) — kod standarda çekildi,
// aşağıdaki `taslakAnahtari` bkz.
//
// K-G45-17 (2026-09-05, kullanıcı kararı) — standart §10.4'te BİR KEZ DAHA
// değişti: `draft:{orgId}:{ekran}:{anahtar}` → `draft:{orgId}:{uid}:{ekran}:
// {anahtar}` (uid orgId'den SONRA, ekran'dan ÖNCE). Gerekçe: paylaşılan okul
// bilgisayarında kişisel veri (KVKK md.6 dahil) taşıyan taslak başka bir
// kullanıcıya teklif edilmemeli — org bazlı anahtar bunu ENGELLEMİYORDU.
// `draft:{orgId}` öneki KORUNUR. Bu artık ÜRÜN GENELİ standarttır, yalnız bu ekrana
// özgü değil. PR #121 (dev→main) bu satırdan ÖNCE merge edildiğinden canlıda/
// paylaşılan tarayıcıda GERÇEKTEN eski (uid'siz) biçimli taslaklar üretilmiş
// OLABİLİR — bu satırdan sonra onlar ARTIK ERİŞİLEMEZ olur (yeni anahtar hiç
// eşleşmez). Öksüz de kalmazlar ama TTL'den de DÜŞMEZLER: aşağıdaki
// `taslakOku`'nun `TTL_MS` (24 sa) kontrolü yalnız BULUNAN bir kayıt üzerinde
// çalışır — eski biçimli anahtar yeni kodla hiç ARANMADIĞINDAN bu kontrol o
// kayda hiç UĞRAMAZ, kayıt depoda süresiz kalır. Y7-7 (G7) — çıkıştaki toplu
// temizleyici (`draft:` önekli TÜM anahtarlar) çıkışla birlikte kalktı;
// masaüstünde çıkış hiç yoktu, davranış değişmedi.
//
// ⚠ Rıza onayları (consent*) taslağa YAZILMAZ: rıza bilinçli bir eylemdir,
// tarayıcı deposundan geri yüklenmesi anlamını zedeler. `TaslakDeger` bu
// yüzden `ApplicationV2Input`'un DÖRT consent* alanını (consentKvkkAydinlatma/
// consentPhoto/consentHealthData/consentChannel) `Omit`LAR — tip düzeyinde
// bir çağıran bu alanları taslağa YAZAMAZ (derleme hatası), ayrıca
// `taslakDegeriUret` (aşağıda) çağıranın elindeki tam `ApplicationV2Input`'tan
// bu dört alanı ÇIKARTAN TEK saf dönüştürücü — basvuru-sihirbazi.tsx (host)
// başka bir yerde elle ayıklama YAPMAZ, hep BURADAN geçer. Tarayıcıda (rıza
// DIŞINDAKİ) HER ŞEY 24 saat boyunca düz metin olarak durur: çocuğun adı/
// soyadı/doğum tarihi/cinsiyeti, velinin adı/telefonu/e-postası, kura notu
// (`positionNote`/`note`), `specialEducation` (KVKK md.6 özel nitelikli
// veri), öncelik bayrakları ve sınıf tercihleri. Bu alanlar kayıt/vazgeç/24 sa
// TTL'de silinir. Y7-7 (G7) — FINAL düzeltmenin (Minor #6) eklediği "her
// çıkışta sil" tetikleyicisi çıkışla birlikte kalktı (kilitlenince silmek
// seçilmedi: yarım başvuru kaybolurdu). Bilinen açık: 24 saati geçen taslak
// yalnız aynı form açılınca silinir (Y8-5 KVKK listesi).
const TTL_MS = 24 * 60 * 60 * 1000;

export type TaslakDeger = Omit<
  ApplicationV2Input,
  'consentKvkkAydinlatma' | 'consentPhoto' | 'consentHealthData' | 'consentChannel'
>;

// Disk üzerindeki zarf (envelope) — `savedAt` TTL denetimi İÇİN, `taslakOku`nun
// DÖNÜŞ tipinin (`TaslakDeger`) parçası DEĞİL (çağıran taslağın NE ZAMAN
// yazıldığıyla ilgilenmez, yalnız TTL geçerliyse İÇERİĞİYLE ilgilenir).
interface TaslakKaydi {
  savedAt: number;
  veri: TaslakDeger;
}

// K-G45-17 — teknik-mimari.md §10.4'ün GÜNCEL standardı AYNEN:
// `draft:{orgId}:{uid}:{ekran}:{anahtar}` (`ekran`='basvuru',
// `anahtar`=applicationId ya da 'yeni' create modunda). org + uid + (varsa)
// applicationId'ye göre AYRIŞIR: create modunun ('yeni') taslağı, farklı
// bir başvuruyu düzenlerken YANLIŞLIKLA geri yüklenmez; uid ayrımı da AYNI
// paylaşılan tarayıcıdaki BAŞKA bir kullanıcıya taslağın teklif edilmesini
// engeller.
export function taslakAnahtari(orgId: string, userId: string, applicationId: string | null): string {
  return `draft:${orgId}:${userId}:basvuru:${applicationId ?? 'yeni'}`;
}

// TTL'i geçmiş (24 saatten eski) ya da biçimsiz bir kayıt bulunursa SESSİZCE
// siler ve `null` döner — çağıran (host) "taslak yok" ile "taslak bayat"
// arasında bir fark GÖRMEZ, ikisi de aynı sonuca (geri yükleme SORULMAZ) çıkar.
export function taslakOku(anahtar: string, simdi: number): TaslakDeger | null {
  try {
    const kayit = localStorage.getItem(anahtar);
    if (!kayit) return null;
    const cozulen = JSON.parse(kayit) as Partial<TaslakKaydi> | null;
    if (!cozulen || typeof cozulen.savedAt !== 'number' || !cozulen.veri) {
      taslakSil(anahtar);
      return null;
    }
    if (simdi - cozulen.savedAt > TTL_MS) {
      taslakSil(anahtar);
      return null;
    }
    return cozulen.veri;
  } catch {
    return null;
  }
}

export function taslakYaz(anahtar: string, deger: TaslakDeger, simdi: number): void {
  try {
    const kayit: TaslakKaydi = { savedAt: simdi, veri: deger };
    localStorage.setItem(anahtar, JSON.stringify(kayit));
  } catch {
    // Yazılamazsa yalnız bu oturumda geçerli olur (gorevler-checklist.tsx İLE AYNI ilke).
  }
}

export function taslakSil(anahtar: string): void {
  try {
    localStorage.removeItem(anahtar);
  } catch {
    // Silinemezse yoksay — en kötü ihtimalle bayat bir kayıt TTL'de kendiliğinden düşer.
  }
}

// Host'un birikmiş `deger`inden (ApplicationV2Input) taslağa YAZILACAK
// biçimi üreten TEK saf dönüştürücü — AÇIK bir alan listesiyle kurulur
// (rest-destructuring/spread YERİNE — dört consent* alanını "hariç tutmak"
// YERİNE TaslakDeger'in TAŞIDIĞI alanları TEK TEK saymak, yeni bir consent*
// alanı eklenince onu OTOMATİK sızdırma riski TAŞIMAZ). Mutasyon hedefi: bu
// fonksiyon `{ ...deger }` ile TAM spread yaparsa (ya da consent* alanlarını
// tek tek geri eklerse) TaslakDeger'in `Omit`ını tip düzeyinde ihlal eder VE
// runtime'da taslağa rıza sızar — ilgili test bunu doğrudan (DOM'suz) sınar.
export function taslakDegeriUret(deger: ApplicationV2Input): TaslakDeger {
  return {
    period: deger.period,
    childFirstName: deger.childFirstName,
    childLastName: deger.childLastName,
    birthDate: deger.birthDate,
    gender: deger.gender,
    guardianName: deger.guardianName,
    guardianPhone: deger.guardianPhone,
    guardianEmail: deger.guardianEmail,
    priorityFlags: deger.priorityFlags,
    note: deger.note,
    lotteryPosition: deger.lotteryPosition,
    positionReasonCode: deger.positionReasonCode,
    positionNote: deger.positionNote,
    ageGroupKeyOverride: deger.ageGroupKeyOverride,
    specialEducation: deger.specialEducation,
    preferredClassIds: deger.preferredClassIds,
  };
}
