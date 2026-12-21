// Yetim temizliği (Y7-1 kartı A3, G6): dosyası olmayan kayıt silinir, kaydı olmayan dosya silinir, .gecici
// boşaltılır; boyutu kayıttakiyle uyuşmayan dosya düzeltilmez, yalnız sayılır.
//
// Sıra bilinçlidir:
//   1. Dosyalar ÖNCE listelenir, kayıtlar SONRA okunur. Yükleme kaydı dosyayı taşımadan önce yazar (G5); bu yüzden
//      listede görünen her yeni dosyanın kaydı kayıt listesinde de vardır ve yeni yükleme "kayıtsız" sayılmaz.
//   2. Listede dosyası görünmeyen kayıt için dosya bir kez daha sorulur: listeden sonra taşınmış olabilir.
//   3. Önce kayıtlar silinir; ancak o başarılıysa dosyalara dokunulur. Herhangi bir adım hata verirse işlev fırlatmaz,
//      HİÇBİR dosya silinmez ve günlüğe uyarı yazılır: veritabanı o an yanıt vermiyor diye sağlam dosyalar yetim
//      sayılmaz.
// Günlüğe yalnız sayılar ve aşama adı yazılır; kimlik, yol ve hata metni yazılmaz.
import type { Gunluk } from '../gunluk.ts';
import { KOVALAR, kovaMi, type DosyaDeposu, type Kova } from './depo.ts';

interface TemizlikSonucu {
  dosyasizKayit: number;
  kayitsizDosya: number;
  gecici: number;
  boyutFarki: number;
}

export async function yetimleriTemizle(girdi: {
  depo: DosyaDeposu;
  kayitlar: () => Promise<Array<{ kova: string; kimlik: string; boyut: number | null }>>;
  kayitSil: (kova: string, kimlikler: readonly string[]) => Promise<number>;
  gunluk: Gunluk;
}): Promise<TemizlikSonucu> {
  const { depo, gunluk } = girdi;
  let asama = 'dosya-listesi';
  try {
    const dosyalar = new Map<Kova, Set<string>>();
    for (const kova of KOVALAR) dosyalar.set(kova, new Set(await depo.kimlikler(kova)));

    asama = 'kayit-listesi';
    const liste = await girdi.kayitlar();

    asama = 'karsilastirma';
    const kayitli = new Map<Kova, Set<string>>(KOVALAR.map((kova) => [kova, new Set<string>()]));
    const dosyasiz = new Map<Kova, string[]>();
    let boyutFarki = 0;
    for (const kayit of liste) {
      if (!kovaMi(kayit.kova)) continue; // bilinmeyen kovanın dosyası diskte olamaz
      const kova = kayit.kova;
      kayitli.get(kova)!.add(kayit.kimlik);
      const diskteki = await depo.boyut(kova, kayit.kimlik); // kalıba uymayan kimlik burada durdurur
      if (diskteki === null) {
        dosyasiz.set(kova, [...(dosyasiz.get(kova) ?? []), kayit.kimlik]);
      } else if (kayit.boyut !== null && diskteki !== kayit.boyut) {
        boyutFarki++;
      }
    }

    asama = 'kayit-silme';
    let dosyasizKayit = 0;
    for (const [kova, kimlikler] of dosyasiz) dosyasizKayit += await girdi.kayitSil(kova, kimlikler);

    asama = 'dosya-silme';
    let kayitsizDosya = 0;
    for (const [kova, kimlikler] of dosyalar) {
      for (const kimlik of kimlikler) {
        if (!kayitli.get(kova)!.has(kimlik) && (await depo.sil(kova, kimlik))) kayitsizDosya++;
      }
    }
    const gecici = await depo.geciciyiBosalt();

    const sonuc = { dosyasizKayit, kayitsizDosya, gecici, boyutFarki };
    gunluk.bilgi('dosya-temizlik', { ...sonuc });
    return sonuc;
  } catch {
    gunluk.uyari('dosya-temizlik-atlandi', { asama });
    return { dosyasizKayit: 0, kayitsizDosya: 0, gecici: 0, boyutFarki: 0 };
  }
}
