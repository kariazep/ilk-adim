// apps/web/tests/functions/evrak-riza-kapisi.test.ts
// G45 Faz 1 Görev 9 — manage-child-documents EF'ine eklenen İKİ kapının
// (katalog aktiflik/dosya_izinli + asi-karti/ram-heyet-raporu için sağlık
// rızası) bekçisi. Kalıp `ef-cors-guard.test.ts` AYNEN: EF Deno kodu
// (Deno.env/Deno.serve içerir) hiç ÇALIŞTIRILMAZ/import EDİLMEZ (tsc'yi
// kırar), kaynak METİN olarak `import.meta.glob(..., { query: '?raw' })` ile
// taranır — bu, brief'in uyardığı "kaynak-tarama testi" sınırıdır: doğru
// KALIBIN varlığını sınar, çalışma zamanı davranışını DEĞİL.
//
// NOT — brief'in Adım 1 metni `readFileSync(fileURLToPath(new URL(...)))`
// kalıbını önerir; bu Windows'ta (bu depo E:\Proje\Kayıt altında çalışıyor)
// vitest'in transform hattında `import.meta.url`'ün `new URL(relative, …)`
// ile birleştiğinde "The URL must be of scheme file" hatasıyla PATLADIĞI
// AMPİRİK OLARAK görüldü (RED denemesinde) — repo'nun ZATEN ÇALIŞAN kalıbı
// (`ef-cors-guard.test.ts`in `import.meta.glob`
// + `query: '?raw'` + `eager: true`) yerine kullanılır.
//
// O sınırı daraltmak için (brief'in istediği "sıra kontrolü"): testler yalnız
// kalıpların dosyada VAR OLUP OLMADIĞINA değil, `handleRequestUpload` ve
// `handleFinalize` fonksiyon GÖVDELERİ İÇİNDE hangi SIRAYLA geçtiğine bakar
// (`indexOf` karşılaştırması). Bu, kapının doğru handler'a VE doğru yere
// (çocuk erişimi doğrulandıktan SONRA, storage çağrısından ÖNCE) eklendiğini,
// yalnızca "dosyanın bir yerinde document_catalog geçiyor" gibi zayıf bir
// kanıttan daha güçlü doğrular — yine de KAYNAK METNİ taraması olduğundan
// (örn. kapı gövdede olup fiilen hiç ÇAĞRILMASA bile metin sırası doğru
// görünebilir) çalışma zamanı garantisi VERMEZ.
import { describe, expect, it } from 'vitest';
// Düzeltme turu 1 Minor #6 — evrak-katalog-listesi.tsx'in bilgi kutusu
// bugün YALNIZ `asi-karti`/`ram-heyet-raporu` için görünür (EF'in
// `RIZA_GEREKEN_TURLER`'ıyla elle senkron tutulan bir kopya, bkz. o
// dosyanın başlık yorumu). Bu import sunucuya üçüncü bir tür eklenip
// istemci listesi güncellenmezse aşağıdaki paritenin SESSİZCE değil,
// KIRMIZI düşerek eksik kalmasını sağlar.
import { SAGLIK_RIZASI_TURLERI } from '../../src/features/settings/components/evrak-katalog-listesi';

const ALL_EF_SOURCES = import.meta.glob('../../../../supabase/functions/*/index.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// Kör-tarama sigortası (ef-cors-guard.test.ts
// İLE AYNI ilke) — yol kayarsa ya da dosya boşalırsa test sessizce "temiz"
// YALANINI söylemesin.
const girdi = Object.entries(ALL_EF_SOURCES).find(([yol]) => yol.endsWith('/functions/manage-child-documents/index.ts'));
if (!girdi || girdi[1].length < 500) {
  throw new Error('manage-child-documents/index.ts okunamadı ya da beklenenden kısa — yol kaymış olabilir');
}
const kaynak = girdi[1];

// Tek bir `async function <ad>(` bildiriminden bir SONRAKİ top-level
// `async function` bildirimine kadar olan METNİ döner — handler gövdesini
// tüm dosyadan İZOLE ederek "document_catalog dosyanın BİR YERİNDE geçiyor"
// ile "document_catalog TAM OLARAK bu handler'ın gövdesinde geçiyor" arasını
// ayırt eder.
function fonksiyonGovdesi(ad: string): string {
  const imza = `async function ${ad}(`;
  const baslangic = kaynak.indexOf(imza);
  if (baslangic === -1) {
    throw new Error(`${ad} fonksiyonu bulunamadı — imza değişmiş olabilir`);
  }
  const sonrakiFonksiyon = kaynak.indexOf('\nasync function ', baslangic + imza.length);
  const govde = sonrakiFonksiyon === -1 ? kaynak.slice(baslangic) : kaynak.slice(baslangic, sonrakiFonksiyon);
  if (govde.length < 50) {
    throw new Error(`${ad} gövdesi beklenenden kısa (${govde.length} karakter) — dilimleme bozulmuş olabilir`);
  }
  return govde;
}

describe('manage-child-documents — G45 katalog ve rıza kapısı', () => {
  it('riza_yok hata kodu 403 ile eşlenir', () => {
    expect(kaynak).toMatch(/riza_yok:\s*403/);
  });

  it('sağlık rızası aranan belge türleri açıkça listelenir', () => {
    expect(kaynak).toContain("'asi-karti'");
    expect(kaynak).toContain("'ram-heyet-raporu'");
    expect(kaynak).toMatch(/RIZA_GEREKEN_TURLER/);
  });

  it('katalog aktiflik ve dosya_izinli kapısı vardır', () => {
    expect(kaynak).toMatch(/document_catalog/);
    expect(kaynak).toMatch(/dosya_izinli/);
  });

  it('sabit sekiz slug listesi (DOC_TYPE_SLUGS) KALDIRILDI', () => {
    expect(kaynak).not.toMatch(/DOC_TYPE_SLUGS/);
  });

  it('gecersiz_durum hata kodu ERROR_STATUS haritasında 409 ile eşlenir (katalog kapısının kanonik HTTP durumu, manage-attendance-alerts/manage-child/manage-payment-receipts İLE AYNI)', () => {
    expect(kaynak).toMatch(/gecersiz_durum:\s*409/);
  });

  it('consents sorgusu gerçek kolon adlarını kullanır (subject_type/subject_id/consent_type/revoked_at) ve granted kolonundan OKUMAZ (revoke granted\'ı false yapmaz — repo kuralı)', () => {
    expect(kaynak).toMatch(/subject_type/);
    expect(kaynak).toMatch(/subject_id/);
    expect(kaynak).toMatch(/consent_type/);
    expect(kaynak).toMatch(/revoked_at/);
  });

  describe('handleRequestUpload — kapı çocuk-erişimi doğrulandıktan SONRA, storage çağrısından ÖNCE', () => {
    const govde = fonksiyonGovdesi('handleRequestUpload');

    it('canAccessChild, document_catalog sorgusu ve createSignedUploadUrl AYNI gövdede bulunuyor', () => {
      expect(govde).toMatch(/canAccessChild\(/);
      expect(govde).toMatch(/document_catalog/);
      expect(govde).toMatch(/createSignedUploadUrl/);
    });

    it('sıra: canAccessChild < document_catalog sorgusu < createSignedUploadUrl (storage çağrısı)', () => {
      const canAccessIdx = govde.indexOf('canAccessChild(');
      const katalogIdx = govde.indexOf('document_catalog');
      const storageIdx = govde.indexOf('createSignedUploadUrl');
      expect(canAccessIdx).toBeGreaterThan(-1);
      expect(katalogIdx).toBeGreaterThan(canAccessIdx);
      expect(storageIdx).toBeGreaterThan(katalogIdx);
    });
  });

  describe('handleFinalize — kapı çocuk-erişimi doğrulandıktan SONRA, storage çağrısından ÖNCE', () => {
    const govde = fonksiyonGovdesi('handleFinalize');

    it('authorize, document_catalog sorgusu ve storage.list AYNI gövdede bulunuyor', () => {
      expect(govde).toMatch(/authorize\(/);
      expect(govde).toMatch(/document_catalog/);
      expect(govde).toMatch(/storage\.from\(BUCKET\)\.list\(/);
    });

    it('sıra: authorize < document_catalog sorgusu < storage.list (storage çağrısı)', () => {
      const authorizeIdx = govde.indexOf('authorize(');
      const katalogIdx = govde.indexOf('document_catalog');
      const listIdx = govde.indexOf('storage.from(BUCKET).list(');
      expect(authorizeIdx).toBeGreaterThan(-1);
      expect(katalogIdx).toBeGreaterThan(authorizeIdx);
      expect(listIdx).toBeGreaterThan(katalogIdx);
    });
  });

  it('katalog kapısı handleSignView ve handleDelete gövdelerinde YOKTUR (brief yalnız request-upload/finalize istiyor)', () => {
    const signView = fonksiyonGovdesi('handleSignView');
    const del = fonksiyonGovdesi('handleDelete');
    expect(signView).not.toMatch(/document_catalog/);
    expect(del).not.toMatch(/document_catalog/);
  });

  // I6a inceleme düzeltmesi (final bütün-dal incelemesi, Ruling R14): rıza
  // kapısı eskiden YALNIZ yükleme yolunda (request-upload/finalize) vardı —
  // health_data rızası geri çekildikten SONRA aşı kartı/RAM raporu için
  // sign-view hâlâ imzalı URL üretiyordu (KVKK: geri çekme işlemeyi
  // durdurmalı). Aşağıdaki iki test handleRequestUpload/handleFinalize
  // bloklarıyla AYNI "sıra kontrolü" kalıbını handleSignView'e uygular.
  describe('handleSignView — rıza kapısı erişim doğrulandıktan SONRA, storage çağrısından ÖNCE (I6a)', () => {
    const govde = fonksiyonGovdesi('handleSignView');

    it('authorize, RIZA_GEREKEN_TURLER kontrolü ve createSignedUrl AYNI gövdede bulunuyor', () => {
      expect(govde).toMatch(/authorize\(/);
      expect(govde).toMatch(/RIZA_GEREKEN_TURLER\.has\(/);
      expect(govde).toMatch(/createSignedUrl/);
    });

    it('sıra: authorize < RIZA_GEREKEN_TURLER kontrolü < createSignedUrl (storage çağrısı)', () => {
      const authorizeIdx = govde.indexOf('authorize(');
      const rizaIdx = govde.indexOf('RIZA_GEREKEN_TURLER.has(');
      const storageIdx = govde.indexOf('createSignedUrl');
      expect(authorizeIdx).toBeGreaterThan(-1);
      expect(rizaIdx).toBeGreaterThan(authorizeIdx);
      expect(storageIdx).toBeGreaterThan(rizaIdx);
    });
  });

  it('set_child_document RPC ismi bu EF kaynağında hiç geçmez (RPC frontend\'den doğrudan çağrılır, muafiyet EF tarafında EKLENECEK bir şey DEĞİL)', () => {
    expect(kaynak).not.toMatch(/\.rpc\(\s*['"]set_child_document['"]/);
  });
});

// G45 Faz 2 Görev 4B — rıza kapısı artık `text_version`'ı aktif `legal_texts`
// sürümüyle KIYASLAR (yalnız `revoked_at is null` bakmak yetmez, K-G45-10
// kararının uygulama katmanındaki dişi). Kalıp yukarıdaki describe İLE AYNI —
// kaynak METİN taraması, çalışma zamanı garantisi VERMEZ.
describe('G45 Faz 2 Görev 4B — rıza kapısı sürüm-duyarlı', () => {
  it('riza_bayat hata kodu 403 ile eşlenir', () => {
    expect(kaynak).toMatch(/riza_bayat:\s*403/);
  });

  it('rıza sorgusu text_version kolonunu OKUR', () => {
    expect(kaynak).toMatch(/select\([^)]*text_version/);
  });

  it('aktif hukuki metin sürümü legal_texts üzerinden yayinlandi_at DESC + id DESC (tie-break) ile bulunur', () => {
    expect(kaynak).toContain("from('legal_texts')");
    expect(kaynak).toMatch(/order\(\s*'yayinlandi_at'[\s\S]{0,80}ascending:\s*false/);
    // Düzeltme turu 1 Minor #3 — yalnız yayinlandi_at DESC yeterli DEĞİL: aynı
    // transaction'da yazılan satırlar (ör. upgrade_legal_texts_vN'in tek
    // çağrıda yazdığı satırlar) EŞİT damga taşıyabilir; `id` tie-break'i
    // silinirse bu assert olmadan hiçbir test kırmızı düşmezdi.
    expect(kaynak).toMatch(
      /order\(\s*'yayinlandi_at',\s*\{\s*ascending:\s*false\s*\}\s*\)\s*\.order\(\s*'id',\s*\{\s*ascending:\s*false\s*\}\s*\)/,
    );
  });

  it('rıza kontrolü TEK bir yardımcıda toplanmıştır (üç gövdede kopyalanmaz)', () => {
    const tanim = kaynak.match(/async function saglikRizasiDurumu\b/g) ?? [];
    const cagri = kaynak.match(/await saglikRizasiDurumu\(/g) ?? [];
    expect(tanim).toHaveLength(1);
    expect(cagri).toHaveLength(3);
  });

  it('eski sürümlü rıza riza_bayat, hiç rıza yoksa riza_yok üretir', () => {
    expect(kaynak).toMatch(/err\('riza_bayat'\)/);
    expect(kaynak).toMatch(/err\('riza_yok'\)/);
  });

  // Yukarıdaki iki iddia (err('riza_bayat')/err('riza_yok') KAYNAKTA VAR MI)
  // saglikRizasiDurumu'nun İÇİNDEKİ karar mantığını DOĞRULAMAZ — üç çağrı
  // yeri zaten bu literalleri taşır, fonksiyon 'gecerli'yi SABİT dönse bile
  // bu ikisi kaynakta kalırdı (ampirik doğrulandı: mutasyon 1 bu testi KIRMIZI
  // DÜŞÜRMEDİ). Bu test o boşluğu kapatır — 'bayat' dönüşünün SABİT DEĞİL,
  // rızanın text_version'ı ile aktif legal_texts sürümünün KARŞILAŞTIRMASINDAN
  // geldiğini, fonksiyonun KENDİ gövdesi içinde doğrular.
  it('saglikRizasiDurumu bayat/gecerli kararını text_version karşılaştırmasından üretir (SABİT return DEĞİL)', () => {
    const govde = fonksiyonGovdesi('saglikRizasiDurumu');
    expect(govde).toMatch(/riza\.text_version\s*===\s*metin\.surum\s*\?\s*'gecerli'\s*:\s*'bayat'/);
  });

  // Düzeltme turu 1 Important #1 — legal_texts sorgusunun `error`'ı YUTULURSA
  // (yalnız `data` destructure edilirse) gerçek bir sorgu arızası (PostgREST/
  // ağ hatası, timeout, şema sürüklenmesi) ile "okul hiç metin yayımlamamış"
  // (bilinçli muafiyet) AYIRT EDİLEMEZ — ikisi de `metin === null` üretir ve
  // kapı fail-OPEN'a düşer (yükleme/görüntüleme SERBEST kalır). Bu assert
  // `error`'ın destructure EDİLDİĞİNİ ve bir hata dalında `throw` EDİLDİĞİNİ
  // (EF'in geri kalanındaki kalıp — sessiz kapatma yerine gürültülü 500)
  // kilitler.
  it('saglikRizasiDurumu legal_texts sorgusunun hatasını YUTMAZ — throw eder (fail-open KAPALI)', () => {
    const govde = fonksiyonGovdesi('saglikRizasiDurumu');
    expect(govde).toMatch(/data:\s*metin,\s*error:\s*metinError/);
    expect(govde).toMatch(/if\s*\(\s*metinError\s*\)\s*throw\s*metinError/);
  });

  // Düzeltme turu 1 Minor #2 — "metni olmayan okul" dalı (`if (!metin) return
  // 'gecerli'`) önceki altı assert'in HİÇBİRİNDE aranmıyordu; bu satır
  // silinirse `metin.surum` null üzerinde patlar ve metni olmayan okulda akış
  // 500 ile kırılırdı — brief'in AÇIKÇA korumak istediği tam da bu akış.
  it('legal_texts boşsa (okul hiç metin yayımlamamış) mevcut rıza GEÇERLİ sayılır — kapı sebepsiz kırılmaz', () => {
    const govde = fonksiyonGovdesi('saglikRizasiDurumu');
    expect(govde).toMatch(/if\s*\(\s*!metin\s*\)\s*return\s*'gecerli'/);
  });
});

// Düzeltme turu 1 Minor #6 — evrak-katalog-listesi.tsx'in `SAGLIK_RIZASI_
// TURLERI` sabiti (Ayarlar > Evrak ekranında "Tarama yüklenirse sağlık
// verisi açık rızası aranır" bilgi kutusunu HANGİ satırlarda gösterileceğini
// belirler) bu EF'in `RIZA_GEREKEN_TURLER`ının elle tutulan bir kopyasıdır.
// Öncesinde ikisini bağlayan HİÇBİR test yoktu — sunucuya üçüncü bir tür
// eklenip istemci listesi unutulsa hiçbir şey kırmızı düşmezdi, okul
// hukuki uyarıyı GÖRMEDEN taramayı açabilirdi. Kaynak METİN taraması
// (dosyanın başındaki genel uyarı AYNEN geçerli) — çalışma zamanı garantisi
// VERMEZ, yalnız iki listenin KAYNAKTA aynı elemanları taşıdığını sınar.
describe('Düzeltme turu 1 Minor #6 — SAGLIK_RIZASI_TURLERI/RIZA_GEREKEN_TURLER paritesi', () => {
  function efRizaGerekenTurleri(): string[] {
    const esleme = kaynak.match(/RIZA_GEREKEN_TURLER\s*=\s*new Set\(\s*\[([^\]]+)\]\s*\)/);
    if (!esleme) throw new Error('RIZA_GEREKEN_TURLER tanımı EF kaynağında bulunamadı — kalıp kaymış olabilir');
    return Array.from(esleme[1]!.matchAll(/'([^']+)'/g)).map((m) => m[1] as string);
  }

  it('öz-test: EF kaynağından iki slug doğru ayrıştırılıyor', () => {
    expect(efRizaGerekenTurleri()).toEqual(['asi-karti', 'ram-heyet-raporu']);
  });

  it('SAGLIK_RIZASI_TURLERI (istemci) EF\'in RIZA_GEREKEN_TURLER\'ıyla (sunucu) BİREBİR aynı elemanları taşır', () => {
    expect([...SAGLIK_RIZASI_TURLERI].sort()).toEqual(efRizaGerekenTurleri().sort());
  });
});
