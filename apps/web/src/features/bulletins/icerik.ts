import { BULLETIN_SECTION_KEYS, type BulletinContent, type BulletinSectionKey } from '@shared/bulletins';
import type { BulletinSettingsRow } from './api';
import { BULTEN_METIN, BULTEN_BOLUM_METIN, BULTEN_OGUN_METIN, BULTEN_PORSIYON_METIN, formatBultenTarihi } from './messages';

// features/bulletins/icerik.ts — G23 Faz 6: SAF (React'siz), testlenebilir
// içerik dönüşümleri. İki hüküm burada uygulanır:
//
// §3.5 (sahte-"Güncellendi" önlemi) — `save_daily_bulletin` yayımlı satırda
// içeriği `is distinct from` ile karşılaştırır (karar b, Task 5). Zod
// şemasındaki metin alanları `.optional()`dır: kullanıcı hiç dokunmadığı bir
// alan için form `''` gönderirse content jsonb'sinde YOK olan bir anahtar
// `""` olarak BELİRİR → içerik "değişmiş" sayılır → veliye SAHTE
// "Güncellendi" rozeti çıkar. `temizleIcerik` gönderim ÖNCESİ boş/dokunulmamış
// anahtarları TAMAMEN DÜŞÜRÜR (`undefined` ATAMAZ — anahtar hiç olmaz).
//
// §3.6 (gizli bölümün mevcut içeriği korunur) — `bulletin_settings`'te
// kapatılmış bir bölüm için form alanı render EDİLMEZ. Ancak düzenlenen
// bültenin content'inde o anahtar ZATEN doluysa, kaydetmede değer AYNEN
// taşınır (silinmez) — aksi halde bir ayarı kapatmak geçmiş bültenlerin
// içeriğini ilk düzenlemede yok ederdi. `gizliBolumleriKoru` bunu uygular.
//
// `BulletinSectionKey` içindeki `'fotograflar'` bir İÇERİK anahtarı DEĞİLDİR
// (`bulletin_photos` ayrı tabloda yaşar, `bulletinContentSchema`'da hiç
// geçmez — packages/shared/src/bulletins.ts başlık yorumu) — bu dosyadaki
// fonksiyonlar `fotograflar`ı content anahtarı olarak asla ele almaz, yalnız
// GÖRÜNÜRLÜK kümesinde (`gorunurBolumler`) yaşar.

// BulletinSectionKey → BulletinSettingsRow alanı eşlemesi (tek kaynak —
// api.ts:BulletinSettingsRow ile ELLE senkron, ikisi de Faz 4 şemasının
// aynası olduğundan drift riski düşük).
const AYAR_ANAHTARI = {
  etkinlikler: 'bolumEtkinlikler',
  beslenme: 'bolumBeslenme',
  uyku: 'bolumUyku',
  ruh_hali: 'bolumRuhHali',
  yarin_notlari: 'bolumYarinNotlari',
  fotograflar: 'bolumFotograflar',
} satisfies Record<BulletinSectionKey, keyof BulletinSettingsRow>;

/** Görünür bölüm kümesi — settings satırından türetilir (`fotograflar` DAHİL). */
export function gorunurBolumler(ayar: BulletinSettingsRow): Set<BulletinSectionKey> {
  return new Set(BULLETIN_SECTION_KEYS.filter((key) => ayar[AYAR_ANAHTARI[key]]));
}

type Beslenme = NonNullable<BulletinContent['beslenme']>;
type Uyku = NonNullable<BulletinContent['uyku']>;

function temizleBeslenme(beslenme: Beslenme): Beslenme | undefined {
  const sonuc: Beslenme = {};
  if (beslenme.kahvalti !== undefined) sonuc.kahvalti = beslenme.kahvalti;
  if (beslenme.ogle !== undefined) sonuc.ogle = beslenme.ogle;
  if (beslenme.ikindi !== undefined) sonuc.ikindi = beslenme.ikindi;
  return Object.keys(sonuc).length > 0 ? sonuc : undefined;
}

// uyudu=false iken sure_dakika asla taşınmaz — bulletinContentSchema.uyku'nun
// AYNI kısıtı (RPC'nin gecersiz_girdi dalının aynası), burada da güvenceye alınır.
function temizleUyku(uyku: Uyku): Uyku {
  return uyku.uyudu && uyku.sure_dakika !== undefined ? { uyudu: true, sure_dakika: uyku.sure_dakika } : { uyudu: uyku.uyudu };
}

/** §3.5 — boş metin/dokunulmamış bölüm anahtarlarını DÜŞÜRÜR (undefined ATAMAZ). */
export function temizleIcerik(icerik: BulletinContent): BulletinContent {
  const sonuc: BulletinContent = {};

  if (icerik.etkinlikler !== undefined) {
    const deger = icerik.etkinlikler.trim();
    if (deger !== '') sonuc.etkinlikler = deger;
  }
  if (icerik.ruh_hali !== undefined) {
    const deger = icerik.ruh_hali.trim();
    if (deger !== '') sonuc.ruh_hali = deger;
  }
  if (icerik.yarin_notlari !== undefined) {
    const deger = icerik.yarin_notlari.trim();
    if (deger !== '') sonuc.yarin_notlari = deger;
  }
  if (icerik.beslenme !== undefined) {
    const beslenme = temizleBeslenme(icerik.beslenme);
    if (beslenme) sonuc.beslenme = beslenme;
  }
  if (icerik.uyku !== undefined) {
    sonuc.uyku = temizleUyku(icerik.uyku);
  }

  return sonuc;
}

/**
 * §3.6 — `yeni` (formdan gelen, yalnız GÖRÜNÜR bölümleri taşıyan) içeriğe,
 * `mevcut` bültendeki GİZLİ bölüm anahtarlarını AYNEN geri koyar. `mevcut`
 * null ise (yeni/boş bülten) hiçbir gizli anahtar oluşturulmaz.
 */
export function gizliBolumleriKoru(
  yeni: BulletinContent,
  mevcut: BulletinContent | null,
  gorunur: Set<BulletinSectionKey>,
): BulletinContent {
  if (!mevcut) return yeni;
  const sonuc: BulletinContent = { ...yeni };

  if (!gorunur.has('etkinlikler') && mevcut.etkinlikler !== undefined) sonuc.etkinlikler = mevcut.etkinlikler;
  if (!gorunur.has('beslenme') && mevcut.beslenme !== undefined) sonuc.beslenme = mevcut.beslenme;
  if (!gorunur.has('uyku') && mevcut.uyku !== undefined) sonuc.uyku = mevcut.uyku;
  if (!gorunur.has('ruh_hali') && mevcut.ruh_hali !== undefined) sonuc.ruh_hali = mevcut.ruh_hali;
  if (!gorunur.has('yarin_notlari') && mevcut.yarin_notlari !== undefined) sonuc.yarin_notlari = mevcut.yarin_notlari;

  return sonuc;
}

/**
 * karar d — "Dünü kopyala": önceki bültenin İÇERİĞİNİ gizli bölümler
 * ELENMİŞ hâlde döndürür (yeni bültende gizli anahtar HİÇ oluşmaz — aksi
 * halde kapalı bir bölümün dünkü değeri yeni bültene sızardı).
 */
export function kopyalanacakIcerik(onceki: BulletinContent, gorunur: Set<BulletinSectionKey>): BulletinContent {
  const sonuc: BulletinContent = {};

  if (gorunur.has('etkinlikler') && onceki.etkinlikler !== undefined) sonuc.etkinlikler = onceki.etkinlikler;
  if (gorunur.has('beslenme') && onceki.beslenme !== undefined) sonuc.beslenme = onceki.beslenme;
  if (gorunur.has('uyku') && onceki.uyku !== undefined) sonuc.uyku = onceki.uyku;
  if (gorunur.has('ruh_hali') && onceki.ruh_hali !== undefined) sonuc.ruh_hali = onceki.ruh_hali;
  if (gorunur.has('yarin_notlari') && onceki.yarin_notlari !== undefined) sonuc.yarin_notlari = onceki.yarin_notlari;

  return sonuc;
}

// Y4-5b (F3) — Günlük Akış çıktısı. Yalnız ayarlarda AÇIK ve dolu bölümler çıkar; bölümler
// içerikteki BİLİNEN anahtarlardan tek tek okunur (öğrenciye özel notlar ayrı tabloda yaşar ve
// bu işlevlere hiç verilmez; `fotograflar` bir içerik anahtarı değildir, çıktıya girmez).
// Öğün ve porsiyon ham değerleri etiket eşlemeleriyle yazılır. Yazdırma alanı
// (bulten-cikti.tsx) ve panoya giden düz metin AYNI bölüm listesinden üretilir.
export interface BultenCiktiBolumu {
  anahtar: BulletinSectionKey;
  baslik: string;
  satirlar: string[];
}

const OGUNLER = ['kahvalti', 'ogle', 'ikindi'] as const;

function metinSatirlari(deger: string | undefined): string[] {
  const temiz = deger?.trim();
  return temiz ? [temiz] : [];
}

export function bultenCiktiBolumleri(icerik: BulletinContent, gorunur: Set<BulletinSectionKey>): BultenCiktiBolumu[] {
  const bolumler: BultenCiktiBolumu[] = [];
  const ekle = (anahtar: BulletinSectionKey, satirlar: string[]) => {
    if (gorunur.has(anahtar) && satirlar.length > 0) {
      bolumler.push({ anahtar, baslik: BULTEN_BOLUM_METIN[anahtar], satirlar });
    }
  };

  ekle('etkinlikler', metinSatirlari(icerik.etkinlikler));
  ekle(
    'beslenme',
    OGUNLER.flatMap((ogun) => {
      const porsiyon = icerik.beslenme?.[ogun];
      return porsiyon ? [BULTEN_METIN.cikti.etiketliSatir(BULTEN_OGUN_METIN[ogun], BULTEN_PORSIYON_METIN[porsiyon])] : [];
    }),
  );
  ekle(
    'uyku',
    icerik.uyku
      ? [BULTEN_METIN.cikti.uykuMetni(icerik.uyku.uyudu, icerik.uyku.uyudu ? icerik.uyku.sure_dakika : undefined)]
      : [],
  );
  ekle('ruh_hali', metinSatirlari(icerik.ruh_hali));
  ekle('yarin_notlari', metinSatirlari(icerik.yarin_notlari));

  return bolumler;
}

export interface BultenDuzMetniArgs {
  baslik: string;
  sinifAdi: string;
  /** Bülten günü, 'YYYY-AA-GG'. */
  tarih: string;
  icerik: BulletinContent;
  gorunur: Set<BulletinSectionKey>;
}

/** "Metni kopyala" metni: başlık, sınıf, tarih, ardından her açık bölüm boş satırla ayrılmış. */
export function bultenDuzMetni({ baslik, sinifAdi, tarih, icerik, gorunur }: BultenDuzMetniArgs): string {
  const satirlar = [
    baslik,
    BULTEN_METIN.cikti.etiketliSatir(BULTEN_METIN.form.sinifEtiketi, sinifAdi),
    BULTEN_METIN.cikti.etiketliSatir(BULTEN_METIN.form.tarihEtiketi, formatBultenTarihi(tarih)),
  ];
  for (const bolum of bultenCiktiBolumleri(icerik, gorunur)) {
    satirlar.push('', bolum.baslik, ...bolum.satirlar);
  }
  return satirlar.join('\n');
}
