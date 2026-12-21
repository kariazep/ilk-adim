import type { Workbook } from 'exceljs';
import type { ExcelKolon } from '../../lib/excel';
import { bosWorkbook, sayfaEkle } from '../../lib/excel';
import { DATA_EXPORT_METIN, sutunBaslik } from './messages';
import { MASAUSTU_METIN } from '../masaustu/messages';
import {
  PAKETLER,
  PAKET_KIMLIKLERI,
  SAGLIK_SAYFALARI,
  PERSONEL_SAYFALARI,
  COCUK_SAYFA,
  COCUK_SAYFA_SIRASI,
  tcknKolonu,
} from './paketler';
import type {
  CocukVerisi,
  KapakBilgisi,
  OkulPaketiSecimi,
  PaketVerisi,
  PersonelVerisi,
  PiiVerisi,
  Satir,
  SayfaTanimi,
} from './tipler';

// features/data-export/uret.ts — G69 Dalga B Görev 2 (Sonnet-B; spec
// docs/superpowers/specs/2026-09-18-g69-veri-disa-aktarma-design.md §2b/§3,
// PLAN Dalga B "GÖREV 2(b)"). Yan etkisiz üretim: hazır (önceden okunmuş)
// veriyi `bosWorkbook()` + ardışık `sayfaEkle(...)` çağrılarıyla çok sayfalı
// bir Workbook'a (okul paketi) ya da dört sayfalı bir Workbook + JSON dizesine
// (personel paketi) dönüştürür. Hiçbir ağ/DB çağrısı YOK — okuma api.ts'te
// (Sonnet-A), seçim/orkestrasyon Dalga C'nin `use-okul-paketi.ts`/
// `use-personel-paketi.ts`sinde (bu görevin KAPSAMI DIŞI).

const KK = DATA_EXPORT_METIN.okulPaketi.kapak;
const EVET = KK.evet;
const HAYIR = KK.hayir;

// ════════════════════════════════════════════════════════════════════
// Sayfa adı temizliği — Excel sayfa adları `[ ] : * ? / \` KARAKTERLERİNİ
// TAŞIYAMAZ ve 31 KARAKTERİ AŞAMAZ (exceljs bunu kendisi DOĞRULAMAZ, hatalı
// bir ad `workbook.xlsx.writeBuffer()` anında SESSİZCE ya da bir istisnayla
// başarısız olabilir — bu yüzden `sayfaEkle`ye ulaşmadan ÖNCE burada
// temizlenir). Çakışma (iki farklı sayfa TEMİZLENMİŞ hâliyle AYNI ada
// düşerse — bu görev kartındaki 35+4 sabit ad kümesinde OLMAZ ama gelecekte
// bir katalog genişlemesinde olabilir) sondan bir SAYAÇ ekiyle çözülür, 31
// karakter sınırı YİNE KORUNUR (ek karakterleri sığdırmak için gövde
// KIRPILIR).
// ════════════════════════════════════════════════════════════════════
const YASAK_SAYFA_ADI_KARAKTERLERI = /[[\]:*?/\\]/g;
const SAYFA_ADI_MAX = 31;

// Dışa aktarılır (yalnız test edilebilirlik için — `okulPaketiUret`/
// `personelPaketiUret` dışında BAŞKA hiçbir çağıran BEKLENMEZ): saf, yan
// etkisiz bir dize dönüşümü, dışa açmak tasarımı BOZMAZ.
export function sayfaAdiTemizle(ad: string, kullanilanlar: Set<string>): string {
  const temelTemiz = ad.replace(YASAK_SAYFA_ADI_KARAKTERLERI, '').slice(0, SAYFA_ADI_MAX);
  // G69 Dalga B Görev 2 düşük yaması (Opus denetimi) — ham 'Sayfa' yerine
  // messages.ts:kapak.varsayilanSayfaAdi (CLAUDE.md i18n kuralı).
  const temiz = temelTemiz.length > 0 ? temelTemiz : KK.varsayilanSayfaAdi;

  if (!kullanilanlar.has(temiz)) {
    kullanilanlar.add(temiz);
    return temiz;
  }

  let sayac = 2;
  for (;;) {
    const ek = String(sayac);
    const govde = temiz.slice(0, Math.max(0, SAYFA_ADI_MAX - ek.length));
    const aday = `${govde}${ek}`;
    if (!kullanilanlar.has(aday)) {
      kullanilanlar.add(aday);
      return aday;
    }
    sayac += 1;
  }
}

// G69 Dalga D-1 (F-4) — Türkçe harf → ASCII eşlemesi, `dosyaAdiSlugla`
// tüketir. Büyük/küçük AYRI anahtarlar taşır ('İ'/'I' ayrımı yalnız BU
// eşlemede doğru yakalanır — `toLowerCase()` İKİSİNİ de 'i'ye indirger,
// tersi DEĞİL: `'İ'.toLowerCase()` yerel ayara göre 'i̇' (noktalı, iki
// karakter) üretebilir).
const TURKCE_HARF_ESLEMESI: Record<string, string> = {
  İ: 'i',
  I: 'i',
  ı: 'i',
  Ç: 'c',
  ç: 'c',
  Ğ: 'g',
  ğ: 'g',
  Ö: 'o',
  ö: 'o',
  Ş: 's',
  ş: 's',
  Ü: 'u',
  ü: 'u',
};

// İndirilen dosya adının GÖVDESİ — `workbookIndir`in KENDİSİ ekleyeceği
// `_YYYY-MM-DD.xlsx` ekinden ÖNCEKİ kısım — için ASCII güvenli bir slug
// üretir. Sıra KESİNDİR (masaüstü e2e `disa-aktar.spec.ts` indirilen dosya
// adını ölçer — sapma KIRMIZI e2e üretir): (1) Türkçe harf eşlemesi (büyük/küçük
// ayrımıyla, `toLowerCase()`'DEN ÖNCE); (2) `toLowerCase()`; (3) boşluk/alt
// çizgi/ardışık ayırıcılar TEK '-'; (4) `[^a-z0-9-]` atılır; (5) ardışık
// '-' TEK '-'e indirilir; (6) baş/son '-' kırpılır; (7) sonuç boşsa 'okul'
// döner (DATA_EXPORT_METIN'e BAĞIMLI DEĞİL — dosya adı gövdesi, ekranda
// GÖRÜNEN bir metin değil, i18n kapsamı DIŞI).
export function dosyaAdiSlugla(ad: string): string {
  const turkceDonusturulmus = ad.replace(/[İIıÇçĞğÖöŞşÜü]/g, (harf) => TURKCE_HARF_ESLEMESI[harf] ?? harf);
  const kucukHarf = turkceDonusturulmus.toLowerCase();
  const tireli = kucukHarf.replace(/[\s_]+/g, '-');
  const izinliKarakterler = tireli.replace(/[^a-z0-9-]/g, '');
  const tekTire = izinliKarakterler.replace(/-+/g, '-');
  const kirpilmis = tekTire.replace(/^-+|-+$/g, '');
  return kirpilmis.length > 0 ? kirpilmis : 'okul';
}

// `veri: PaketVerisi`nin (paket kimliği → sayfa listesi + ayrı `saglik`
// anahtarı) içinde verilen `sayfaId`ye ait satırları arar; bulunamazsa boş
// dizi döner (kabul ölçütü: "boş paket verisi → sayfa yine başlık
// satırlarıyla eklenir" — `sayfaEkle` boş `satirlar`la da başlık satırı +
// sütun başlığını YAZAR, yalnız veri satırı OLMAZ).
function sayfaSatirlariniBul(sayfaId: string, veri: PaketVerisi): Satir[] {
  for (const kimlik of PAKET_KIMLIKLERI) {
    const sayfalar = veri[kimlik];
    const bulunan = sayfalar?.find((sv) => sv.sayfaId === sayfaId);
    if (bulunan) return bulunan.satirlar;
  }
  const saglikBulunan = veri.saglik?.find((sv) => sv.sayfaId === sayfaId);
  return saglikBulunan ? saglikBulunan.satirlar : [];
}

interface KapakManifestSatiri {
  ad: string;
  sayi: number;
}

const KAPAK_MANIFEST_KOLONLARI: ExcelKolon<KapakManifestSatiri>[] = [
  { baslik: sutunBaslik('name'), tip: 'metin', deger: (r) => r.ad },
  { baslik: KK.satirSayilari, tip: 'sayi', deger: (r) => r.sayi },
];

// ════════════════════════════════════════════════════════════════════
// okulPaketiUret — Kapak sayfası (okul/tarih/indiren/seçilen paketler/
// hassas bayrakları başlık satırlarında; sayfa-adı → satır-sayısı manifesto
// tablosu) → seçilen paketlerin sayfaları KATALOG SIRASIYLA (`PAKETLER`
// sırası, `secim.paketler`in kendi sırası DEĞİL — determinizm) →
// `hassas.saglik` açıksa `SAGLIK_SAYFALARI` (2 sayfa) SONA eklenir.
// `hassas.tckn && pii` ise Veliler VE Şoförler sayfalarına
// `national_id` (id eşlemesiyle, satır KOPYALANARAK — `veri`/`pii` MUTASYONU
// YOK) + son kolon olarak `tcknKolonu()` eklenir.
// ════════════════════════════════════════════════════════════════════
export async function okulPaketiUret(
  secim: OkulPaketiSecimi,
  veri: PaketVerisi,
  pii: PiiVerisi | null,
  kapak: KapakBilgisi,
): Promise<Workbook> {
  const workbook = await bosWorkbook();
  const kullanilanAdlar = new Set<string>();

  // Katalog sırası korunur — kullanıcının `secim.paketler`i hangi sırayla
  // topladığı (checkbox tıklama sırası vb.) ÖNEMSİZDİR.
  const secilenPaketler = PAKETLER.filter((p) => secim.paketler.includes(p.kimlik));
  const eklenecekSayfalar: SayfaTanimi[] = secilenPaketler.flatMap((p) => p.sayfalar);
  if (secim.hassas.saglik) eklenecekSayfalar.push(...SAGLIK_SAYFALARI);

  // G69 Dalga B Görev 2 düşük yaması — ham '—' yerine messages.ts:kapak.bos.
  const paketEtiketleri = secilenPaketler.length > 0 ? secilenPaketler.map((p) => p.etiket).join(', ') : KK.bos;

  const kapakBaslikSatirlari = [
    `${KK.okul}: ${kapak.okulAdi}`,
    `${KK.tarih}: ${kapak.tarih}`,
    `${KK.indiren}: ${kapak.indiren}`,
    `${KK.paketler}: ${paketEtiketleri}`,
    `${DATA_EXPORT_METIN.okulPaketi.hassas.tckn}: ${secim.hassas.tckn ? EVET : HAYIR}`,
    `${DATA_EXPORT_METIN.okulPaketi.hassas.saglik}: ${secim.hassas.saglik ? EVET : HAYIR}`,
  ];

  // Manifesto tablosu — `kapak.satirSayilari` (sayfaId → satır sayısı,
  // çağıranın ilerleme takibinden geldiği için ÖNCELİKLİ okunur) sağlanmamışsa
  // `veri`den SAYILARAK tamamlanır (çağıran o alanı doldurmayı unutursa yine
  // DOĞRU bir manifesto üretilir — tek doğruluk kaynağı `veri`nin kendisidir).
  const kapakSatirlari: KapakManifestSatiri[] = eklenecekSayfalar.map((s) => {
    const verilenSayi = kapak.satirSayilari[s.id];
    const sayi = typeof verilenSayi === 'number' ? verilenSayi : sayfaSatirlariniBul(s.id, veri).length;
    return { ad: s.ad, sayi };
  });

  sayfaEkle(workbook, {
    sayfaAdi: sayfaAdiTemizle(KK.baslik, kullanilanAdlar),
    baslikSatirlari: kapakBaslikSatirlari,
    kolonlar: KAPAK_MANIFEST_KOLONLARI,
    satirlar: kapakSatirlari,
  });

  for (const sayfaTanimi of eklenecekSayfalar) {
    const hamSatirlar = sayfaSatirlariniBul(sayfaTanimi.id, veri);
    let satirlar = hamSatirlar;
    let kolonlar = sayfaTanimi.kolonlar;

    const tcknHedefi =
      sayfaTanimi.id === 'veliler.guardians'
        ? 'guardians'
        : sayfaTanimi.id === 'servis.drivers'
          ? 'drivers'
          : null;

    if (secim.hassas.tckn && pii && tcknHedefi) {
      const eslemeMap: Map<string, string | null> =
        tcknHedefi === 'guardians'
          ? new Map(pii.guardians.map((k) => [k.id, k.national_id]))
          : new Map(pii.drivers.map((k) => [k.id, k.national_id]));
      // Girdi mutasyonu YOK — her satır KOPYALANIR, orijinal `hamSatirlar`
      // dizisi/nesneleri DEĞİŞMEZ.
      satirlar = hamSatirlar.map((satir) => {
        const id = satir['id'];
        const tckn = typeof id === 'string' ? (eslemeMap.get(id) ?? null) : null;
        return { ...satir, national_id: tckn };
      });
      kolonlar = [...kolonlar, tcknKolonu()];
    }

    sayfaEkle(workbook, {
      sayfaAdi: sayfaAdiTemizle(sayfaTanimi.ad, kullanilanAdlar),
      baslikSatirlari: [kapak.okulAdi, sayfaTanimi.ad, kapak.tarih],
      kolonlar,
      satirlar,
    });
  }

  return workbook;
}

// ════════════════════════════════════════════════════════════════════
// personelPaketiUret — G69 Dalga D-1 (F-1): Kapak sayfası (okul/tarih/
// personel adı başlık satırlarında; sayfa-adı → satır-sayısı manifesto
// tablosu, `okulPaketiUret`teki KAPAK_MANIFEST_KOLONLARI'nın AYNEN yeniden
// kullanımı) → dört sabit sayfa (Kimlik & İletişim/Vardiya/İzinler/Sınıf
// Atamaları, `PERSONEL_SAYFALARI` sırası) + AYNI içerikli JSON dizesi
// (KVKK m.11 taşınabilirlik, `surum: 1` şeması — JSON'a `personelAdi`
// EKLENMEZ, yalnız Kapak sayfasında görünür). `kapak` parametresi okul
// paketininkinden FARKLI — `okulAdi`/`tarih`/`personelAdi` taşır (seçim/
// indiren bu pakette ANLAMSIZ, tek bir personelin sabit dört parçası her
// zaman TAMAMEN indirilir).
// ════════════════════════════════════════════════════════════════════
export async function personelPaketiUret(
  veri: PersonelVerisi,
  kapak: { okulAdi: string; tarih: string; personelAdi: string },
): Promise<{ workbook: Workbook; json: string }> {
  const workbook = await bosWorkbook();
  const kullanilanAdlar = new Set<string>();

  const [kimlikTanimi, vardiyaTanimi, izinlerTanimi, sinifAtamalariTanimi] = PERSONEL_SAYFALARI;
  const sayfalar: { tanim: SayfaTanimi; satirlar: Satir[] }[] = [
    { tanim: kimlikTanimi, satirlar: [veri.kimlik] },
    { tanim: vardiyaTanimi, satirlar: veri.vardiya },
    { tanim: izinlerTanimi, satirlar: veri.izinler },
    { tanim: sinifAtamalariTanimi, satirlar: veri.sinifAtamalari },
  ];

  const kapakSatirlari: KapakManifestSatiri[] = sayfalar.map(({ tanim, satirlar }) => ({
    ad: tanim.ad,
    sayi: satirlar.length,
  }));

  sayfaEkle(workbook, {
    sayfaAdi: sayfaAdiTemizle(KK.baslik, kullanilanAdlar),
    baslikSatirlari: [
      `${KK.okul}: ${kapak.okulAdi}`,
      `${KK.tarih}: ${kapak.tarih}`,
      `${DATA_EXPORT_METIN.personelPaketi.kapakPersonel}: ${kapak.personelAdi}`,
    ],
    kolonlar: KAPAK_MANIFEST_KOLONLARI,
    satirlar: kapakSatirlari,
  });

  for (const { tanim, satirlar } of sayfalar) {
    sayfaEkle(workbook, {
      sayfaAdi: sayfaAdiTemizle(tanim.ad, kullanilanAdlar),
      baslikSatirlari: [kapak.okulAdi, tanim.ad, kapak.tarih],
      kolonlar: tanim.kolonlar,
      satirlar,
    });
  }

  const json = JSON.stringify(
    {
      surum: 1,
      okul: kapak.okulAdi,
      tarih: kapak.tarih,
      ...veri,
    },
    null,
    2,
  );

  return { workbook, json };
}

// ════════════════════════════════════════════════════════════════════
// cocukPaketiUret — Y4-1: Kapak (okul / tarih / öğrenci / sağlık verisi
// rızası + sayfa-adı → satır-sayısı manifestosu) → `COCUK_SAYFA_SIRASI`
// sırasıyla 14 veri sayfası; toplam 15 sayfa (Y4-2: Görüşme Notları eklendi). Yalnız Excel (JSON eşi YOK,
// lider kararı F2). Rıza yoksa Sağlık ve İlaç Kayıtları sayfaları satırsız
// eklenir ve başlık satırlarının sonunda gerekçe notu taşır.
// Y6-7 envanter 9 — `saglikAtla` (disk şifrelemesi açık değil): Sağlık ve İlaç
// Kayıtları sayfaları ne kapak manifestosuna ne çalışma kitabına girer; kapakta
// rıza satırının yerine "sağlık bölümü eklenmedi" notu yazılır.
// ════════════════════════════════════════════════════════════════════
export async function cocukPaketiUret(
  veri: CocukVerisi,
  kapak: { okulAdi: string; tarih: string; cocukAdi: string },
  secenek: { saglikAtla?: boolean } = {},
): Promise<Workbook> {
  const CP = DATA_EXPORT_METIN.cocukPaketi;
  const workbook = await bosWorkbook();
  const kullanilanAdlar = new Set<string>();
  const sayfalar = secenek.saglikAtla
    ? COCUK_SAYFA_SIRASI.filter((kimlik) => kimlik !== 'saglik' && kimlik !== 'ilacKayitlari')
    : COCUK_SAYFA_SIRASI;

  sayfaEkle(workbook, {
    sayfaAdi: sayfaAdiTemizle(KK.baslik, kullanilanAdlar),
    baslikSatirlari: [
      `${KK.okul}: ${kapak.okulAdi}`,
      `${KK.tarih}: ${kapak.tarih}`,
      `${CP.kapakOgrenci}: ${kapak.cocukAdi}`,
      secenek.saglikAtla
        ? MASAUSTU_METIN.diskSifreleme.saglikEklenmedi
        : `${CP.kapakSaglikRizasi}: ${veri.saglikRizasi ? EVET : HAYIR}`,
    ],
    kolonlar: KAPAK_MANIFEST_KOLONLARI,
    satirlar: sayfalar.map((kimlik) => ({ ad: COCUK_SAYFA[kimlik].ad, sayi: veri.satirlar[kimlik].length })),
  });

  for (const kimlik of sayfalar) {
    const tanim = COCUK_SAYFA[kimlik];
    const rizaNotu = !veri.saglikRizasi && (kimlik === 'saglik' || kimlik === 'ilacKayitlari');
    const baslikSatirlari = [kapak.okulAdi, tanim.ad, kapak.tarih];
    if (rizaNotu) baslikSatirlari.push(CP.saglikRizasiYok);
    sayfaEkle(workbook, {
      sayfaAdi: sayfaAdiTemizle(tanim.ad, kullanilanAdlar),
      baslikSatirlari,
      kolonlar: tanim.kolonlar,
      satirlar: rizaNotu ? [] : veri.satirlar[kimlik],
    });
  }

  return workbook;
}
