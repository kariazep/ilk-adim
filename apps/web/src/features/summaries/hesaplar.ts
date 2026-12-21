// features/summaries/hesaplar.ts — G30 Faz 6: /ozet/ogretmen + /ozet/veli
// ekranlarının SAF hesap katmanı (kart §7: "Hesaplar saf fonksiyon olarak
// hesaplar.ts'te, bileşenden AYRI — test edilebilirlik için"). React'e/
// supabase'e HİÇ bağımlı DEĞİL, yalnız girdi→çıktı — tüm testler bu dosyayı
// gerçek ağ/DB olmadan doğrudan çağırır.

// ════════════════════════════════════════════════════════════════════
// /ozet/ogretmen (bugün odaklı)
// ════════════════════════════════════════════════════════════════════

export interface OgretmenKadroOzeti {
  gorevde: number;
  izinli: number;
}

export function hesaplaKadroOzeti(gorevdeSayisi: number, izinliSayisi: number): OgretmenKadroOzeti {
  return { gorevde: gorevdeSayisi, izinli: izinliSayisi };
}

// Bugünkü Rapor oranı — payda GELEN çocuk sayısıdır (kart §4 AYNEN: "izinli/
// gelmeyen çocuk paydaya GİRMEZ"). Payda 0 ise (bugün hiç yoklama kaydı yok)
// oran HESAPLANAMAZ — `null` döner, uydurma bir "%0" YAZILMAZ (Faz 3 ilkesi).
export function hesaplaRaporOrani(raporSayisi: number, gelenCocukSayisi: number): number | null {
  if (gelenCocukSayisi <= 0) return null;
  return Math.round((raporSayisi / gelenCocukSayisi) * 100);
}

// Bugünkü Katılım % — bugün KAYDI ALINAN tüm çocuklar içinde gelenlerin
// (present+late) payı. `hesaplaRaporOrani`'nın paydasından FARKLI bir
// paydadır (o yalnız "gelen"i sayar, bu ise "bugün kayıt alınan herkes"i).
export function hesaplaKatilimYuzdesi(gelenCocukSayisi: number, kayitliToplam: number): number | null {
  if (kayitliToplam <= 0) return null;
  return Math.round((gelenCocukSayisi / kayitliToplam) * 100);
}

export interface SinifTeacherLink {
  classId: string;
  className: string;
  staffId: string;
}

// İzinli öğretmenin sınıfı — Uyarı satırı (kart §4 "Uyarı satırı": bugün
// izinli öğretmenin sınıfı). Eşleme personel kimliğiyle (Y4-7). Bir öğretmen
// birden fazla sınıfa atanmışsa (co-teaching) HEPSİ listelenir; vekil atama
// eylemi YOK (kart §4 AYNEN), bu fonksiyon yalnız GÖSTERİLECEK sınıfları üretir.
export function bulIzinliOgretmenSiniflari(
  izinliStaffIds: readonly string[],
  siniflar: readonly SinifTeacherLink[],
): SinifTeacherLink[] {
  const izinliSet = new Set(izinliStaffIds);
  return siniflar.filter((s) => izinliSet.has(s.staffId));
}

export interface SinifOgretmenBilgisi {
  classId: string;
  className: string;
  ogretmenAdi: string;
}

export interface BugunkuYoklamaSatiri {
  classId: string;
  status: 'present' | 'absent' | 'late' | 'excused';
}

export interface SinifSatiri {
  classId: string;
  className: string;
  ogretmenAdi: string;
  gelenSayisi: number;
  izinliSayisi: number;
  yokSayisi: number;
  raporYazildiMi: boolean;
}

// Ana tablo satırları — kart §4 "Sütunlar: Öğretmen · Sınıf · geldi/izinli/
// yok · Günlük Rapor · Durum". `attendance.status` sözlüğü
// (20260727223254_operations.sql:16): present|absent|late|excused — 'excused' İZİNLİ
// (mazeretli), 'absent' YOK (bildirimsiz), 'present'/'late' GELDİ.
export function hesaplaSinifSatirlari(
  siniflar: readonly SinifOgretmenBilgisi[],
  yoklama: readonly BugunkuYoklamaSatiri[],
  raporYazilanSinifIds: ReadonlySet<string>,
): SinifSatiri[] {
  return siniflar.map((sinif) => {
    const sinifYoklama = yoklama.filter((y) => y.classId === sinif.classId);
    return {
      classId: sinif.classId,
      className: sinif.className,
      ogretmenAdi: sinif.ogretmenAdi,
      gelenSayisi: sinifYoklama.filter((y) => y.status === 'present' || y.status === 'late').length,
      izinliSayisi: sinifYoklama.filter((y) => y.status === 'excused').length,
      yokSayisi: sinifYoklama.filter((y) => y.status === 'absent').length,
      raporYazildiMi: raporYazilanSinifIds.has(sinif.classId),
    };
  });
}

// ════════════════════════════════════════════════════════════════════
// /ozet/veli (cari dönem odaklı)
// ════════════════════════════════════════════════════════════════════

export interface VeliKayitOzeti {
  veliSayisi: number;
}

export function hesaplaKayitOzeti(veliSayisi: number): VeliKayitOzeti {
  return { veliSayisi };
}

// Genel oran yardımcısı ("pay/payda %" biçimi; bugün Aidatı Güncel oranı
// kullanır — Y4-5a'da okuma ve mesaj oranları kalktı). Payda 0 ise `null` (hesaplanamadı — "%0" uydurma DEĞİL).
export function hesaplaOran(pay: number, payda: number): number | null {
  if (payda <= 0) return null;
  return Math.round((pay / payda) * 100);
}

export interface CocukVeliBaglantisi {
  childId: string;
  guardianId: string;
}

// Aktif çocuğa bağlı veliler (G58 3.3/D2a, adı+kapsamı D4/D6'da netleşti) —
// kapsam HER ZAMAN `fetchVeliOzetiFinansalVeRiza`'nın döndürdüğü AKTİF çocuk
// bağlarıdır (org geneli çağrıldıysa org geneli, kampüs filtresiyle
// çağrıldıysa o kampüs). `guardians`/`child_guardians`'ta `location_id` YOK
// (G20 19-tablo listesinde değil) — bu yüzden veli her durumda yalnız
// KAPSAMDAKİ aktif bir çocuğa bağlıysa sayılır; bağsız (hiçbir aktif çocuğa
// bağlı olmayan) veli ORG GENELİNDE bile DÜŞER — tutarlılık kararı (D6):
// "veli sayısı" her zaman "aktif çocuğu olan veli sayısı" anlamına gelir.
export function aktifCocugaBagliVeliler<T extends { id: string }>(
  guardians: readonly T[],
  baglantilar: readonly CocukVeliBaglantisi[],
): T[] {
  const idler = new Set(baglantilar.map((b) => b.guardianId));
  return guardians.filter((g) => idler.has(g.id));
}

// KVKK bekleyen — fotoğraf izni AÇIK OLARAK VERİLMEMİŞ çocuk kimlikleri.
// Kaynak `children.photo_consent` (senkron kopya — G26 rıza taşıma
// RPC'lerinin senkronize ettiği ALAN, `consents` denetim tablosunun
// AYRIŞTIRILMASI GEREKMEZ; 18_kura_islem.sql'in "children.photo_consent=true
// (senkron kopya çalıştı)" yorumuyla AYNI kaynak).
export function hesaplaKvkkBekleyenCocukIds(
  cocuklar: readonly { id: string; photoConsent: boolean }[],
): Set<string> {
  return new Set(cocuklar.filter((c) => !c.photoConsent).map((c) => c.id));
}

// Geciken aidat — invoices.status='overdue' (DB'nin KENDİ hesapladığı durum,
// bkz. payments_overdue.sql — burada TARİH KARŞILAŞTIRMASI YENİDEN İCAT
// EDİLMEZ, DB'nin sözleşmesine güvenilir).
export function hesaplaGecikenCocukIds(faturalar: readonly { childId: string; status: string }[]): Set<string> {
  return new Set(faturalar.filter((f) => f.status === 'overdue').map((f) => f.childId));
}

export type IlgiGerektirenSebep = 'geciken_aidat' | 'kvkk_bekliyor';

export interface IlgiGerektirenVeli {
  guardianId: string;
  adSoyad: string;
  sebepler: IlgiGerektirenSebep[];
}

// K-E2 (BAĞLAYICI) — ikili ölçüt: ① geciken aidat ② bekleyen KVKK onayı.
// Y4-5a: ③ "son 14 günde hiç günlük akış okumamış" ölçütü okundu izleriyle
// birlikte kalktı. HERHANGİ BİRİ yeterli (VEYA, ikisi birden ŞART DEĞİL) —
// ölçüt metni ekranda AYRICA render edilir
// (route bileşeni, bu fonksiyon DEĞİL — kart §4 "ölçüt ekranda yazılı olacak").
export function hesaplaIlgiGerektirenVeliler(
  guardians: readonly { id: string; fullName: string }[],
  cocukVeliBaglantilari: readonly CocukVeliBaglantisi[],
  gecikenCocukIds: ReadonlySet<string>,
  kvkkBekleyenCocukIds: ReadonlySet<string>,
): IlgiGerektirenVeli[] {
  const sonuc: IlgiGerektirenVeli[] = [];
  for (const veli of guardians) {
    const cocukIds = cocukVeliBaglantilari.filter((b) => b.guardianId === veli.id).map((b) => b.childId);
    const sebepler: IlgiGerektirenSebep[] = [];
    if (cocukIds.some((id) => gecikenCocukIds.has(id))) sebepler.push('geciken_aidat');
    if (cocukIds.some((id) => kvkkBekleyenCocukIds.has(id))) sebepler.push('kvkk_bekliyor');
    if (sebepler.length > 0) sonuc.push({ guardianId: veli.id, adSoyad: veli.fullName, sebepler });
  }
  return sonuc;
}
