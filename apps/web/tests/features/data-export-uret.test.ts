// apps/web/tests/features/data-export-uret.test.ts — G69 Dalga B Görev 2
// (Sonnet-B). `features/data-export/uret.ts`in `okulPaketiUret`/
// `personelPaketiUret`sini GERÇEK exceljs ile (dinamik import; jsdom'da
// çağrılmayan `workbookIndir`e HİÇ ihtiyaç yok) uçtan uca test eder —
// `tests/lib/excel-sayfa.test.ts`teki `geriOku` (writeBuffer → yeniden
// yükle) kalıbı AYNEN.
import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import {
  okulPaketiUret,
  personelPaketiUret,
  cocukPaketiUret,
  sayfaAdiTemizle,
  dosyaAdiSlugla,
} from '../../src/features/data-export/uret';
import { DATA_EXPORT_METIN, sutunBaslik } from '../../src/features/data-export/messages';
import { MASAUSTU_METIN } from '../../src/features/masaustu/messages';
import type {
  CocukVerisi,
  KapakBilgisi,
  OkulPaketiSecimi,
  PaketVerisi,
  PersonelVerisi,
  PiiVerisi,
  Satir,
} from '../../src/features/data-export/tipler';

async function geriOku(workbook: ExcelJS.Workbook, sayfaAdi: string): Promise<ExcelJS.Worksheet> {
  const buffer = await workbook.xlsx.writeBuffer();
  const okunan = new ExcelJS.Workbook();
  await okunan.xlsx.load(buffer as unknown as ArrayBuffer);
  const worksheet = okunan.getWorksheet(sayfaAdi);
  if (!worksheet) throw new Error(`sayfa bulunamadı: ${sayfaAdi}`);
  return worksheet;
}

function tumHucreDegerleri(worksheet: ExcelJS.Worksheet): unknown[] {
  const degerler: unknown[] = [];
  worksheet.eachRow((row) => {
    row.eachCell({ includeEmpty: false }, (cell) => degerler.push(cell.value));
  });
  return degerler;
}

// G69 Dalga F-1 (rapor 70 §5 #1) — TCKN sütunu EKLENDİĞİNDE ama eşleme
// kaynağı BOŞ olduğunda hücrenin GERÇEKTEN null yazıldığını (yalnız "başlık
// var" değil) doğrulamak için: başlık satırını TARAYIP `national_id`
// başlığının sütun numarasını bulur, bir SONRAKİ satırdaki (ilk veri satırı)
// o sütunun değerini döner. Satır/sütun konumunu SABİT VARSAYMAZ (sayfaEkle
// başlık satırı sayısı değişse bile çalışır).
function tcknHucreDegeri(worksheet: ExcelJS.Worksheet): unknown {
  let baslikRowNo = -1;
  let kolonNo = -1;
  worksheet.eachRow((row, rowNumber) => {
    if (baslikRowNo !== -1) return;
    row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      if (cell.value === sutunBaslik('national_id')) {
        baslikRowNo = rowNumber;
        kolonNo = colNumber;
      }
    });
  });
  if (baslikRowNo === -1) throw new Error('TCKN başlığı bulunamadı');
  return worksheet.getRow(baslikRowNo + 1).getCell(kolonNo).value;
}

const KK = DATA_EXPORT_METIN.okulPaketi.kapak;

function kapakOlustur(secim: OkulPaketiSecimi, satirSayilari: Record<string, number> = {}): KapakBilgisi {
  return {
    okulAdi: 'Test Anaokulu',
    indiren: 'Ayşe Kurucu',
    tarih: '18.09.2026',
    secim,
    satirSayilari,
  };
}

function sayfaVerisi(sayfaId: string, satirlar: Satir[]) {
  return { sayfaId, satirlar };
}

describe('okulPaketiUret — Kapak sayfası', () => {
  it('başlık satırları okul/tarih/indiren/seçilen paketler/hassas bayraklarını taşır', async () => {
    const secim: OkulPaketiSecimi = { paketler: ['veliler'], hassas: { tckn: false, saglik: false } };
    const veri: PaketVerisi = { veliler: [sayfaVerisi('veliler.guardians', [])] };
    const kapak = kapakOlustur(secim);

    const workbook = await okulPaketiUret(secim, veri, null, kapak);
    const worksheet = await geriOku(workbook, KK.baslik);
    const degerler = tumHucreDegerleri(worksheet);

    expect(degerler).toContain(`${KK.okul}: Test Anaokulu`);
    expect(degerler).toContain(`${KK.tarih}: 18.09.2026`);
    expect(degerler).toContain(`${KK.indiren}: Ayşe Kurucu`);
    expect(degerler.some((d) => typeof d === 'string' && d.includes('Veliler'))).toBe(true);
    expect(
      degerler.some(
        (d) => typeof d === 'string' && d === `${DATA_EXPORT_METIN.okulPaketi.hassas.tckn}: ${KK.hayir}`,
      ),
    ).toBe(true);
  });

  it('manifesto tablosu her eklenen sayfanın adı + satır sayısını içerir', async () => {
    const secim: OkulPaketiSecimi = { paketler: ['veliler'], hassas: { tckn: false, saglik: false } };
    const veri: PaketVerisi = {
      veliler: [
        sayfaVerisi('veliler.guardians', [
          { id: 'g1', full_name: 'Ada Veli', organization_id: 'org1' },
          { id: 'g2', full_name: 'Deniz Veli', organization_id: 'org1' },
        ]),
      ],
    };
    const kapak = kapakOlustur(secim);

    const workbook = await okulPaketiUret(secim, veri, null, kapak);
    const worksheet = await geriOku(workbook, KK.baslik);
    const degerler = tumHucreDegerleri(worksheet);

    expect(degerler).toContain('Veliler');
    expect(degerler).toContain(2);
  });
});

describe('okulPaketiUret — yalnız seçilen paketlerin sayfaları eklenir', () => {
  it('paketler=[veliler] → yalnız Kapak + Veliler (2 sayfa)', async () => {
    const secim: OkulPaketiSecimi = { paketler: ['veliler'], hassas: { tckn: false, saglik: false } };
    const veri: PaketVerisi = { veliler: [sayfaVerisi('veliler.guardians', [])] };
    const workbook = await okulPaketiUret(secim, veri, null, kapakOlustur(secim));

    expect(workbook.worksheets.map((w) => w.name)).toEqual([KK.baslik, 'Veliler']);
  });

  it('paketler=[] → yalnız Kapak sayfası (hiçbir katalog sayfası eklenmez)', async () => {
    const secim: OkulPaketiSecimi = { paketler: [], hassas: { tckn: false, saglik: false } };
    const workbook = await okulPaketiUret(secim, {}, null, kapakOlustur(secim));

    expect(workbook.worksheets.map((w) => w.name)).toEqual([KK.baslik]);
  });

  // G69 Dalga B Görev 2 düşük yaması (Opus denetimi) — ham '—' yerine
  // messages.ts:kapak.bos'tan okunduğunun kanıtı (boş paket listesi özeti).
  it('paketler=[] → Kapak sayfasında "Seçilen Paketler" satırı KK.bos ("—") ile biter', async () => {
    const secim: OkulPaketiSecimi = { paketler: [], hassas: { tckn: false, saglik: false } };
    const workbook = await okulPaketiUret(secim, {}, null, kapakOlustur(secim));
    const worksheet = await geriOku(workbook, KK.baslik);

    expect(tumHucreDegerleri(worksheet)).toContain(`${KK.paketler}: ${KK.bos}`);
  });
});

describe('okulPaketiUret — hassas.tckn', () => {
  // G69 Dalga D-1 (F-5) — TCKN sütun başlığı artık `DATA_EXPORT_METIN.
  // okulPaketi.hassas.tckn` ("TCKN (veli, şoför)", hassas-kutu ONAY metni)
  // DEĞİL, `sutunBaslik('national_id')` ("TCKN", messages.ts:SUTUNLAR).
  it('kapalı → Veliler sayfasında TCKN sütun başlığı YOK', async () => {
    const secim: OkulPaketiSecimi = { paketler: ['veliler'], hassas: { tckn: false, saglik: false } };
    const veri: PaketVerisi = { veliler: [sayfaVerisi('veliler.guardians', [{ id: 'g1', full_name: 'Ada' }])] };
    const workbook = await okulPaketiUret(secim, veri, null, kapakOlustur(secim));

    const worksheet = await geriOku(workbook, 'Veliler');
    expect(tumHucreDegerleri(worksheet)).not.toContain(sutunBaslik('national_id'));
  });

  it('açık + pii → Veliler VE Şoförler sayfalarında national_id VAR, id eşlemesi doğru', async () => {
    const secim: OkulPaketiSecimi = { paketler: ['veliler', 'servis'], hassas: { tckn: true, saglik: false } };
    const veri: PaketVerisi = {
      veliler: [sayfaVerisi('veliler.guardians', [{ id: 'g1', full_name: 'Ada Veli' }])],
      servis: [
        sayfaVerisi('servis.drivers', [{ id: 'd1', name: 'Şoför Ali' }]),
        sayfaVerisi('servis.service_routes', []),
        sayfaVerisi('servis.driver_route_assignments', []),
      ],
    };
    const pii: PiiVerisi = {
      guardians: [{ id: 'g1', national_id: '11111111110' }],
      drivers: [{ id: 'd1', national_id: '22222222220' }],
    };

    const workbook = await okulPaketiUret(secim, veri, pii, kapakOlustur(secim));

    const veliSayfa = await geriOku(workbook, 'Veliler');
    const veliDegerler = tumHucreDegerleri(veliSayfa);
    expect(veliDegerler).toContain(sutunBaslik('national_id'));
    expect(veliDegerler).toContain('11111111110');

    const soforSayfa = await geriOku(workbook, 'Şoförler');
    const soforDegerler = tumHucreDegerleri(soforSayfa);
    expect(soforDegerler).toContain(sutunBaslik('national_id'));
    expect(soforDegerler).toContain('22222222220');
  });

  it('açık ama pii=null → TCKN kolonu EKLENMEZ (birleştirme yapılamaz)', async () => {
    const secim: OkulPaketiSecimi = { paketler: ['veliler'], hassas: { tckn: true, saglik: false } };
    const veri: PaketVerisi = { veliler: [sayfaVerisi('veliler.guardians', [{ id: 'g1', full_name: 'Ada' }])] };
    const workbook = await okulPaketiUret(secim, veri, null, kapakOlustur(secim));

    const worksheet = await geriOku(workbook, 'Veliler');
    expect(tumHucreDegerleri(worksheet)).not.toContain(sutunBaslik('national_id'));
  });

  // Y3-3: ön kayıt sayfasının üç aynı amaçlı iddiası kalktı; eşleme kaynağı BOŞ
  // olduğunda (pii.guardians boş dizi) TCKN başlığı YİNE eklenir ve hücre null
  // yazılır sigortası Veliler sayfasında yeniden kuruldu.
  it('açık + pii.guardians BOŞ dizi → TCKN sütunu YİNE eklenir, hücreler null olur', async () => {
    const secim: OkulPaketiSecimi = { paketler: ['veliler'], hassas: { tckn: true, saglik: false } };
    const veri: PaketVerisi = { veliler: [sayfaVerisi('veliler.guardians', [{ id: 'g1', full_name: 'Ada' }])] };
    const pii: PiiVerisi = { guardians: [], drivers: [] };

    const workbook = await okulPaketiUret(secim, veri, pii, kapakOlustur(secim));

    const worksheet = await geriOku(workbook, 'Veliler');
    const degerler = tumHucreDegerleri(worksheet);
    expect(degerler).toContain(sutunBaslik('national_id')); // başlık YİNE eklenir
    expect(degerler).toContain('Ada'); // satır YİNE var
    expect(tcknHucreDegeri(worksheet)).toBeNull(); // yalnız national_id hücresi null
  });
});

describe('okulPaketiUret — hassas.saglik', () => {
  it('açık → Sağlık + İlaç Kayıtları sayfaları eklenir', async () => {
    const secim: OkulPaketiSecimi = { paketler: [], hassas: { tckn: false, saglik: true } };
    const workbook = await okulPaketiUret(secim, {}, null, kapakOlustur(secim));

    expect(workbook.worksheets.map((w) => w.name)).toEqual([KK.baslik, 'Sağlık', 'İlaç Kayıtları']);
  });

  it('kapalı → Sağlık sayfaları eklenmez', async () => {
    const secim: OkulPaketiSecimi = { paketler: [], hassas: { tckn: false, saglik: false } };
    const workbook = await okulPaketiUret(secim, {}, null, kapakOlustur(secim));

    expect(workbook.worksheets.map((w) => w.name)).toEqual([KK.baslik]);
  });
});

describe('okulPaketiUret — boş paket verisi', () => {
  it('veri boş dizi/olmayan sayfa için bile sayfa başlık satırlarıyla EKLENİR (yalnız veri satırı olmaz)', async () => {
    const secim: OkulPaketiSecimi = { paketler: ['veliler'], hassas: { tckn: false, saglik: false } };
    // `veri` bilerek `veliler.guardians`i HİÇ İÇERMİYOR (undefined) — uret.ts
    // yine de sayfayı başlık satırlarıyla eklemeli.
    const workbook = await okulPaketiUret(secim, {}, null, kapakOlustur(secim));

    const worksheet = await geriOku(workbook, 'Veliler');
    expect(worksheet).toBeDefined();
    const degerler = tumHucreDegerleri(worksheet);
    expect(degerler).toContain('Test Anaokulu');
    expect(degerler).toContain('Veliler');
  });
});

describe('sayfaAdiTemizle — 31 karakter sınırı + yasak karakterler', () => {
  it('yasak karakterler [ ] : * ? / \\ kaldırılır', () => {
    const kullanilanlar = new Set<string>();
    expect(sayfaAdiTemizle('A[B]C:D*E?F/G\\H', kullanilanlar)).toBe('ABCDEFGH');
  });

  it('31 karakteri aşan ad kırpılır', () => {
    const kullanilanlar = new Set<string>();
    const uzunAd = 'A'.repeat(50);
    const sonuc = sayfaAdiTemizle(uzunAd, kullanilanlar);
    expect(sonuc).toHaveLength(31);
    expect(sonuc).toBe('A'.repeat(31));
  });

  it('çakışan iki ad — ikincisi sayaç ekiyle çözülür, 31 karakter sınırı KORUNUR', () => {
    const kullanilanlar = new Set<string>();
    const uzunAd = 'B'.repeat(50);
    const birinci = sayfaAdiTemizle(uzunAd, kullanilanlar);
    const ikinci = sayfaAdiTemizle(uzunAd, kullanilanlar);
    expect(birinci).toBe('B'.repeat(31));
    expect(ikinci).not.toBe(birinci);
    expect(ikinci.length).toBeLessThanOrEqual(31);
    expect(ikinci.endsWith('2')).toBe(true);
  });

  // G69 Dalga B Görev 2 düşük yaması — ham 'Sayfa' yerine
  // messages.ts:kapak.varsayilanSayfaAdi'tan okunduğunun kanıtı (tüm
  // karakterler yasaklı olduğunda geri düşüş).
  it('tüm karakterler yasaklıysa (boş kalır) KK.varsayilanSayfaAdi ("Sayfa") geri düşüşü kullanılır', () => {
    const kullanilanlar = new Set<string>();
    expect(sayfaAdiTemizle('[]::??/\\*', kullanilanlar)).toBe(KK.varsayilanSayfaAdi);
  });
});

describe('personelPaketiUret', () => {
  const veri: PersonelVerisi = {
    kimlik: { id: 'p1', name: 'Ayşe Öğretmen', role: 'ogretmen', active: true },
    vardiya: [{ gun: 'Pazartesi', vardiya: 'Sabah' }],
    izinler: [{ type: 'yillik', status: 'approved' }],
    sinifAtamalari: [{ sinif: 'Papatya', egitim_yili: '2026-2027', is_lead: true }],
  };
  // G69 Dalga D-1 (F-1/F-2) — kapak fikstürüne `personelAdi` eklendi, `tarih`
  // artık Türkçe okunur biçimin bir örneği ('18.09.2026 10:00' — gerçek
  // biçimlendirme use-personel-paketi.ts'te `date-fns:format`, bu dosya
  // saf bir dize ile test eder).
  const kapak = { okulAdi: 'Test Anaokulu', tarih: '18.09.2026 10:00', personelAdi: 'Ayşe Öğretmen' };

  it('5 sayfa üretir: ilk sayfa Kapak (KK.baslik), ardından Kimlik & İletişim/Vardiya/İzinler/Sınıf Atamaları', async () => {
    const { workbook } = await personelPaketiUret(veri, kapak);
    const P = DATA_EXPORT_METIN.personelPaketi.sayfalar;
    expect(workbook.worksheets.map((w) => w.name)).toEqual([KK.baslik, P.kimlik, P.vardiya, P.izinler, P.sinifAtamalari]);
    expect(workbook.worksheets[0]!.name).toBe(KK.baslik);
  });

  it('Kapak sayfası okul/tarih/personel başlık satırları + dört sayfanın manifesto satırlarını (ad + satır sayısı) taşır', async () => {
    const { workbook } = await personelPaketiUret(veri, kapak);
    const worksheet = await geriOku(workbook, KK.baslik);
    const degerler = tumHucreDegerleri(worksheet);
    const P = DATA_EXPORT_METIN.personelPaketi.sayfalar;

    expect(degerler).toContain(`${KK.okul}: Test Anaokulu`);
    expect(degerler).toContain(`${KK.tarih}: 18.09.2026 10:00`);
    expect(degerler).toContain(`${DATA_EXPORT_METIN.personelPaketi.kapakPersonel}: Ayşe Öğretmen`);

    // Manifesto — dört sayfa adı (kimlik/vardiya/izinler/sinifAtamalari)
    // sırasıyla, her biri fikstürde TEK satır taşıdığından satır sayısı 1.
    expect(degerler).toContain(P.kimlik);
    expect(degerler).toContain(P.vardiya);
    expect(degerler).toContain(P.izinler);
    expect(degerler).toContain(P.sinifAtamalari);
    expect(degerler.filter((d) => typeof d === 'number')).toEqual([1, 1, 1, 1]);
  });

  it('JSON çıktısı surum:1 şemasıyla okul/tarih/kimlik/vardiya/izinler/sinifAtamalari taşır (personelAdi JSON’A EKLENMEZ)', async () => {
    const { json } = await personelPaketiUret(veri, kapak);
    const ayristirilmis = JSON.parse(json) as Record<string, unknown>;

    expect(ayristirilmis.surum).toBe(1);
    expect(ayristirilmis.okul).toBe('Test Anaokulu');
    expect(ayristirilmis.tarih).toBe('18.09.2026 10:00');
    expect(ayristirilmis.kimlik).toEqual(veri.kimlik);
    expect(ayristirilmis.vardiya).toEqual(veri.vardiya);
    expect(ayristirilmis.izinler).toEqual(veri.izinler);
    expect(ayristirilmis.sinifAtamalari).toEqual(veri.sinifAtamalari);
    expect(ayristirilmis).not.toHaveProperty('personelAdi');
  });

  it('Kimlik sayfası personelin adını + rolünü Türkçe etikete çevrilmiş içerir', async () => {
    const { workbook } = await personelPaketiUret(veri, kapak);
    const P = DATA_EXPORT_METIN.personelPaketi.sayfalar;
    const buffer = await workbook.xlsx.writeBuffer();
    const okunan = new ExcelJS.Workbook();
    await okunan.xlsx.load(buffer as unknown as ArrayBuffer);
    const worksheet = okunan.getWorksheet(P.kimlik)!;
    const degerler = tumHucreDegerleri(worksheet);

    expect(degerler).toContain('Ayşe Öğretmen');
    expect(degerler).toContain('Öğretmen'); // 'ogretmen' → Türkçe etiket, ham DEĞİL
    expect(degerler).not.toContain('ogretmen');
  });
});

// Y4-1 — çocuk veri paketi (yalnız Excel).
describe('cocukPaketiUret', () => {
  const CP = DATA_EXPORT_METIN.cocukPaketi;
  const kapak = { okulAdi: 'Test Anaokulu', tarih: '17.11.2026 10:00', cocukAdi: 'Zeynep Aydın' };

  function cocukVerisi(saglikRizasi: boolean): CocukVerisi {
    return {
      saglikRizasi,
      satirlar: {
        ogrenci: [{ first_name: 'Zeynep', last_name: 'Aydın' }],
        veliler: [{ kisi_turu: 'veli', full_name: 'Elif Aydın', yakinlik: 'anne' }],
        yoklama: [],
        gunlukRaporlar: [],
        faturalar: [],
        rizalar: [],
        kvkkTalepleri: [],
        gorusmeNotlari: [{ meeting_date: '2026-11-17', channel: 'yuz_yuze', summary: 'Uyum görüşmesi' }],
        saglik: saglikRizasi ? [{ kan_grubu: 'A Rh+' }] : [],
        ilacKayitlari: saglikRizasi ? [{ medication: 'Parasetamol' }] : [],
        mazeretler: [],
        evraklar: [],
        servis: [],
        medya: [{ title: 'Bahar şenliği', description: null, content_type: 'image/jpeg', created_at: null }],
      },
    };
  }

  // Y4-2: 14 → 15 — "Görüşme Notları" KVKK Talepleri'nden hemen sonra (lider kararı F6).
  it('15 sayfa üretir; adlar ve sıra kartla birebir', async () => {
    const workbook = await cocukPaketiUret(cocukVerisi(true), kapak);
    expect(workbook.worksheets).toHaveLength(15);
    expect(workbook.worksheets.map((w) => w.name)).toEqual([
      'Kapak',
      'Öğrenci',
      'Veliler ve Acil Kişiler',
      'Yoklama',
      'Günlük Raporlar',
      'Faturalar',
      'Rızalar',
      'KVKK Talepleri',
      'Görüşme Notları',
      'Sağlık',
      'İlaç Kayıtları',
      'Mazeret Kayıtları',
      'Evraklar',
      'Servis',
      'Medya',
    ]);
  });

  it('Kapak okul / tarih / öğrenci / rıza satırlarını ve manifestoyu taşır', async () => {
    const workbook = await cocukPaketiUret(cocukVerisi(true), kapak);
    const degerler = tumHucreDegerleri(await geriOku(workbook, KK.baslik));
    expect(degerler).toContain(`${KK.okul}: Test Anaokulu`);
    expect(degerler).toContain(`${KK.tarih}: 17.11.2026 10:00`);
    expect(degerler).toContain(`${CP.kapakOgrenci}: Zeynep Aydın`);
    expect(degerler).toContain(`${CP.kapakSaglikRizasi}: ${KK.evet}`);
    expect(degerler).toContain(CP.sayfalar.medya);
    expect(degerler).toContain(CP.sayfalar.gorusmeNotlari);
  });

  it('Görüşme Notları sayfası özeti yazar, kanalı etikete çevirir', async () => {
    const workbook = await cocukPaketiUret(cocukVerisi(true), kapak);
    const degerler = tumHucreDegerleri(await geriOku(workbook, CP.sayfalar.gorusmeNotlari));
    expect(degerler).toContain('Uyum görüşmesi');
    expect(degerler).toContain('Yüz yüze');
    expect(degerler).not.toContain('yuz_yuze');
  });

  it('rıza varken Sağlık ve İlaç Kayıtları satırları yazılır, not satırı yok', async () => {
    const workbook = await cocukPaketiUret(cocukVerisi(true), kapak);
    expect(tumHucreDegerleri(await geriOku(workbook, CP.sayfalar.saglik))).toContain('A Rh+');
    const ilac = tumHucreDegerleri(await geriOku(workbook, CP.sayfalar.ilacKayitlari));
    expect(ilac).toContain('Parasetamol');
    expect(ilac).not.toContain(CP.saglikRizasiYok);
  });

  it('rıza yokken Sağlık ve İlaç Kayıtları boş + not satırı; Kapak rıza "Hayır"', async () => {
    const veri = cocukVerisi(false);
    // Savunma: çağıran yanlışlıkla satır geçirse bile rızasız sayfaya yazılmaz.
    veri.satirlar.saglik = [{ kan_grubu: 'A Rh+' }];
    const workbook = await cocukPaketiUret(veri, kapak);
    for (const ad of [CP.sayfalar.saglik, CP.sayfalar.ilacKayitlari]) {
      const degerler = tumHucreDegerleri(await geriOku(workbook, ad));
      expect(degerler).toContain(CP.saglikRizasiYok);
      expect(degerler).not.toContain('A Rh+');
    }
    expect(tumHucreDegerleri(await geriOku(workbook, KK.baslik))).toContain(`${CP.kapakSaglikRizasi}: ${KK.hayir}`);
  });

  // Y6-7 envanter 9 — disk şifrelemesi açık değilken paket sağlık bölümü olmadan üretilir.
  it('envanter 9: saglikAtla ile Sağlık ve İlaç Kayıtları sayfaları ve kapak sayımları yok; rıza satırı yerine not var', async () => {
    const workbook = await cocukPaketiUret(cocukVerisi(false), kapak, { saglikAtla: true });
    const adlar = workbook.worksheets.map((w) => w.name);
    expect(adlar).toHaveLength(13);
    expect(adlar).not.toContain(CP.sayfalar.saglik);
    expect(adlar).not.toContain(CP.sayfalar.ilacKayitlari);
    expect(adlar).toContain(CP.sayfalar.mazeretler);

    const kapakDegerleri = tumHucreDegerleri(await geriOku(workbook, KK.baslik));
    expect(kapakDegerleri).not.toContain(CP.sayfalar.saglik);
    expect(kapakDegerleri).not.toContain(CP.sayfalar.ilacKayitlari);
    expect(kapakDegerleri).toContain(CP.sayfalar.medya);
    expect(kapakDegerleri).not.toContain(`${CP.kapakSaglikRizasi}: ${KK.hayir}`);
    expect(kapakDegerleri).not.toContain(`${CP.kapakSaglikRizasi}: ${KK.evet}`);
    expect(kapakDegerleri).toContain(MASAUSTU_METIN.diskSifreleme.saglikEklenmedi);
  });

  it('saglikAtla verilmezse (ya da false) üretim değişmez: 15 sayfa, rıza satırı var, not yok', async () => {
    for (const workbook of [
      await cocukPaketiUret(cocukVerisi(true), kapak),
      await cocukPaketiUret(cocukVerisi(true), kapak, { saglikAtla: false }),
    ]) {
      expect(workbook.worksheets).toHaveLength(15);
      const kapakDegerleri = tumHucreDegerleri(await geriOku(workbook, KK.baslik));
      expect(kapakDegerleri).toContain(`${CP.kapakSaglikRizasi}: ${KK.evet}`);
      expect(kapakDegerleri).toContain(CP.sayfalar.saglik);
      expect(kapakDegerleri).not.toContain(MASAUSTU_METIN.diskSifreleme.saglikEklenmedi);
    }
  });

  it('Medya sayfasında dosya yolu / imzalı adres kolonu yok', async () => {
    const workbook = await cocukPaketiUret(cocukVerisi(true), kapak);
    const degerler = tumHucreDegerleri(await geriOku(workbook, CP.sayfalar.medya));
    expect(degerler).toContain('Bahar şenliği');
    expect(degerler).toContain(sutunBaslik('content_type'));
    for (const d of degerler) {
      expect(String(d)).not.toMatch(/storage|path|url|Dosya/i);
    }
  });
});

// G69 Dalga D-1 (F-4) — dosyaAdiSlugla, ADIM 5'teki yedi kurallı algoritma
// (Sonnet-B e2e'de bunun YEREL bir kopyasını yazar — sapma KIRMIZI e2e).
describe('dosyaAdiSlugla — Türkçe harf → ASCII, boşluk/alt çizgi → tire, boş/sembol → "okul"', () => {
  it('Türkçe karakterler (büyük/küçük) ASCII karşılığına döner ve tüm sonuç küçük harfe çevrilir', () => {
    expect(dosyaAdiSlugla('Yıldız Anaokulu')).toBe('yildiz-anaokulu');
    expect(dosyaAdiSlugla('İSTANBUL Çiçek Öğretmen Şule Ünlü Ğğ')).toBe('istanbul-cicek-ogretmen-sule-unlu-gg');
  });

  it('boşluk/alt çizgi/ardışık ayırıcılar TEK "-"ye indirilir; baş/son "-" kırpılır', () => {
    expect(dosyaAdiSlugla('  Ada   Veli__Okulu  ')).toBe('ada-veli-okulu');
  });

  it('boş ya da yalnız sembol içeren ad "okul" geri düşüşünü döner', () => {
    expect(dosyaAdiSlugla('')).toBe('okul');
    expect(dosyaAdiSlugla('!!!???///')).toBe('okul');
  });
});
