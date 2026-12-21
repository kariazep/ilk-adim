// components/layout/komut-kutusu-mantik.ts — G73-A/1 (spec
// docs/superpowers/specs/2026-09-20-g73-okul-komut-kutusu-design.md §2,
// plan docs/superpowers/plans/2026-09-20-g73-okul-komut-kutusu.md "Sonnet-A
// adım 1"), G84-A/3'te genişletildi (plan docs/superpowers/plans/
// 2026-09-22-g84-komut-kutusu-genisletme.md §0 K1/K2/K3, Arayüzler). Okul
// tarafı komut kutusunun (⌘K/Ctrl+K) SAF mantığı — React/JSX İTHAL ETMEZ,
// `komut-kutusu.tsx` (render) bu modülü tüketir, tersi DEĞİL. Bölüm
// sıralaması ve `id`/`hedef` biçimleri Sonnet-B'nin (use-veliler.ts /
// routes/staff/index.tsx / routes/classes/detail.tsx / routes/announcements/
// index.tsx) OKUDUĞU sözleşmenin KENDİSİDİR — arayüzler tablosunda ÖNCEDEN
// sabit (plan "Arayüz (A-A ↔ A-B)").
import type { NavItem } from './nav-items';
// G86-A — beş veri bölümünün girdi tipleri artık RPC satır şekilleridir
// (`search_komut_kutusu`in jsonb dönüşü, `@shared/komut-arama`). YALNIZ
// `import type` (değer ithali YASAK — zod zinciri bu modüle girmez; bu
// disiplini ölçen web e2e ithal zinciri bekçisi Y7-7'de e2e ağacıyla kalktı,
// disiplin dosya-bazlı korunur).
import type {
  KomutAramaOgrenci,
  KomutAramaVeli,
  KomutAramaPersonel,
  KomutAramaSinif,
  KomutAramaDuyuru,
} from '@shared/komut-arama';
import type { ChildStatus } from '@shared/children-sabitler';
import { Settings } from 'lucide-react';
import type { HizliEylem } from './hizli-eylemler-katalog';
import { tumOgeleriDuzlestir, type NavAgaci } from './nav-aktiflik';
import { tumSekmeHedefleri } from './sekme-katalogu';
import { CHILDREN_METIN } from '../../features/children/messages';
import { personelRolEtiket } from '../../features/staff-members/messages';
import { formatDuyuruTarihi } from '../../features/announcements/messages';
import {
  AYAR_ROTALARI,
  listelenirMi,
  sayfaKimligi,
  type AyarRotasi,
} from '../../features/settings/ayar-rotalari';
import { sayfaBul } from '../../features/settings/ayar-gruplari';
import { LAYOUT_METIN, NAV_METIN } from './messages';

export interface KomutSatiri {
  id: string;
  bolum: 'son' | 'eylem' | 'sayfa' | 'ogrenci' | 'veli' | 'personel' | 'sinif' | 'duyuru';
  etiket: string;
  altEtiket?: string;
  hedef: string;
}

// G86-A — bu iki sabit `@shared/komut-arama`'nın `KOMUT_ARAMA_TAVAN`/
// `KOMUT_ARAMA_EN_KISA` DEĞERLERİYLE AYNI olmak ZORUNDADIR (sunucu RPC'sinin
// bölüm tavanı/en kısa sorgu kuralı istemcide tekrarlanır — savunma amaçlı
// dilimleme). Bu iki sabit için `@shared/komut-arama`'dan DEĞER ithali
// YAPILMAZ (dosya başı yorumu: bu modül `@shared/komut-arama`dan yalnız
// `import type` alır) — eşitlik burada değil,
// tests/components/komut-kutusu-mantik.test.ts'te bir assert ile kanıtlanır.
export const BOLUM_TAVANI = 5;
export const ARAMA_GECIKME_MS = 300;
export const EN_KISA_SORGU = 2;

// Sayfa süzgeci (boş/yalnız-boşluk
// sorgu → tüm öğeler; `toLocaleLowerCase('tr')` — Türkçe 'İ'→'i' duyarsızlık).
export function sayfalariSuz(ogeler: NavItem[], sorgu: string): NavItem[] {
  const kirpilmis = sorgu.trim();
  if (kirpilmis === '') return ogeler;
  const q = kirpilmis.toLocaleLowerCase('tr');
  return ogeler.filter((oge) => oge.label.toLocaleLowerCase('tr').includes(q));
}

// G113 T7 — ayar sayfaları komut kutusunda "Ayarlar · {sayfa adı}" etiketiyle aranır (ör. "Ayarlar · Kampüsler"):
// rota listesi ayar-rotalari.ts'tendir (router ve guard ile AYNI tek kaynak), sayfa adı ayar-gruplari.ts
// `sayfaBul`dan (ayar kabuğundaki sayfa şeridiyle AYNI metin).
// `AYAR_ROTALARI` her kaydı kendi dar tipinde tutar; `cokKampus` taşımayan kayıtlar `Pick<AyarRotasi, 'cokKampus'>`e
// "ortak özelliği yok" hatası verdiğinden genişletilmiş referans kullanılır (ayar-rotalari.ts `ROTALAR` ile aynı gerekçe).
const AYAR_SAYFALARI: readonly AyarRotasi[] = AYAR_ROTALARI;

// Y4-8 (F10) — `listelenirMi`: tek kampüste "Ayarlar · Kampüsler" listelenmez (rota adresle açılır).
export function ayarSayfaOgeleri(kampusSayisi: number): NavItem[] {
  return AYAR_SAYFALARI.filter((rota) => listelenirMi(rota, kampusSayisi)).map((rota) => ({
    label: `${NAV_METIN.oge.ayarlar} · ${sayfaBul(sayfaKimligi(rota)).ad}`,
    to: rota.rota,
    icon: Settings,
  }));
}

// G113 T7 — "Sayfalar" bölümünün kaynağı: menü öğeleri, sekme kataloğu hedefleri ("Aidatlar · Planlar") ve
// ayar sayfaları; `to`ya göre TEKİLLEŞTİRİLİR, ilk gelen kalır (menü öğesi öncelikli, çakışan sekme hedefi
// atlanır). Menü öğesiyle grubunun ilk sekmesi aynı `to`yu taşır (/attendance, /fees, /staff …):
// `bolumleriBirlestir` satır kimliğini `sayfa:${to}` kurduğundan tekilleştirme olmasa React anahtarı ve
// `aria-activedescendant` çakışırdı.
export function sayfaKaynagi(agac: NavAgaci, kampusSayisi: number): NavItem[] {
  const gorulen = new Set<string>();
  const ogeler = [...tumOgeleriDuzlestir(agac), ...tumSekmeHedefleri(), ...ayarSayfaOgeleri(kampusSayisi)];
  return ogeler.filter((oge) => {
    if (gorulen.has(oge.to)) return false;
    gorulen.add(oge.to);
    return true;
  });
}

// Sekiz bölümü (son kullanılan → hızlı eylem → sayfa → öğrenci → veli →
// personel → sınıf → duyuru) TEK düz diziye birleştirir (K1 sırası, plan
// §0 K1, DEĞİŞTİRİLEMEZ). G73-D1 (görsel tur V-4, Opus bulgusu — spec K2
// sapması): "sayfa" bölümü `BOLUM_TAVANI` ile KESİLMEZ (nav ağacındaki TÜM
// eşleşen sayfalar döner) — spec §2 K2 "boş sorgu → sayfalar TAM liste" der;
// liste zaten `ul.max-h-80 overflow-y-auto` ile kaydırmalıdır
// (komut-kutusu.tsx), bu yüzden uzun bir sayfa listesi taşmayı DEĞİL
// kaydırmayı tetikler. "eylem" (hızlı eylemler) bölümü de AYNI gerekçeyle
// KESİLMEZ (plan Küresel Kısıtlar: "sayfalar ve hızlı eylemler tam liste").
// VERİ bölümleri (öğrenci/veli/personel/sınıf/duyuru) her biri en çok
// `BOLUM_TAVANI` satır taşımaya DEVAM eder — bunlar organizasyon geneli
// olabilir ve API sayfalama sınırını (`BOLUM_TAVANI`) burada istemci
// tarafında da yansıtır. "son kullanılan" bölümü zaten ≤ `BOLUM_TAVANI`
// uzunluğundadır (son-kullanilanlar.ts SON_KULLANILAN_TAVANI = BOLUM_TAVANI
// = 5), yine de aynı tavanla dilimlenir (savunma amaçlı, iki sabit
// ayrışırsa sessizce taşmasın diye). `id`/`hedef` biçimleri Sonnet-B'nin
// `/guardians?veli=<id>`, `/staff?personel=<id>`, `/classes/<id>`,
// `/announcements?duyuru=<id>` okuyucularıyla PAYLAŞILAN sözleşmedir (plan
// "İKTİSADİ BAĞIMSIZLIK").
//
// Dört yeni alan (`sonKullanilanlar`, `eylemler`, `siniflar`, `duyurular`)
// OPSİYONELDİR (verilmezse `[]` sayılır) — gerekçe: çağıranın (komut-kutusu.tsx)
// tek `useQuery`si henüz veri döndürmemişken bile bu dosyanın tip denetimi
// YEŞİL kalmalıdır. Süzme bu fonksiyonda YAPILMAZ (G86-A'dan itibaren beş veri
// bölümünün SUNUCUSU zaten süzülmüş/limitlenmiş satırlar döner —
// `search_komut_kutusu` RPC'si — bu fonksiyon yalnız savunma amaçlı yeniden
// dilimler ve satıra dönüştürür; `siniflariSuz`/`duyurulariSuz` istemci
// süzgeçleri G86-A'da SİLİNDİ, tek tüketicileri komut-kutusu.tsx'in eski beş-
// sorgu mimarisiydi).
export function bolumleriBirlestir(p: {
  sayfalar: NavItem[];
  ogrenciler: KomutAramaOgrenci[];
  veliler: KomutAramaVeli[];
  personel: KomutAramaPersonel[];
  sonKullanilanlar?: KomutSatiri[];
  eylemler?: readonly HizliEylem[];
  siniflar?: KomutAramaSinif[];
  duyurular?: KomutAramaDuyuru[];
}): KomutSatiri[] {
  const sonSatirlari: KomutSatiri[] = (p.sonKullanilanlar ?? []).slice(0, BOLUM_TAVANI).map((s) => ({
    id: `son:${s.id}`,
    bolum: 'son',
    etiket: s.etiket,
    altEtiket: s.altEtiket,
    hedef: s.hedef,
  }));
  const eylemSatirlari: KomutSatiri[] = (p.eylemler ?? []).map((e) => ({
    id: `eylem:${e.to}`,
    bolum: 'eylem',
    etiket: e.etiket,
    hedef: e.to,
  }));
  const sayfaSatirlari: KomutSatiri[] = p.sayfalar.map((oge) => ({
    id: `sayfa:${oge.to}`,
    bolum: 'sayfa',
    etiket: oge.label,
    hedef: oge.to,
  }));
  // G86-A — RPC satırının `status`/`role` alanları `z.string()`dir (şema
  // yorumu: beklenmeyen bir DB değeri tüm aramayı çökertmesin diye z.enum
  // DEĞİL); etiket/rol haritaları burada `as` ile daraltılır — DB'nin dönmesi
  // BEKLENMEYEN bir değer (kuramsal, sunucu zaten kendi enum'undan seçer)
  // `undefined` altEtiket üretir, uygulama ÇÖKMEZ.
  const ogrenciSatirlari: KomutSatiri[] = p.ogrenciler.slice(0, BOLUM_TAVANI).map((row) => ({
    id: `ogrenci:${row.id}`,
    bolum: 'ogrenci',
    etiket: `${row.first_name} ${row.last_name}`,
    altEtiket: CHILDREN_METIN.durum[row.status as ChildStatus],
    hedef: `/children/${row.id}`,
  }));
  const veliSatirlari: KomutSatiri[] = p.veliler.slice(0, BOLUM_TAVANI).map((row) => ({
    id: `veli:${row.id}`,
    bolum: 'veli',
    etiket: row.full_name,
    altEtiket: LAYOUT_METIN.arama.cocukSayisi(row.cocuk_sayisi),
    hedef: `/guardians?veli=${row.id}`,
  }));
  const personelSatirlari: KomutSatiri[] = p.personel.slice(0, BOLUM_TAVANI).map((row) => ({
    id: `personel:${row.id}`,
    bolum: 'personel',
    etiket: row.name,
    altEtiket: personelRolEtiket(row.role as Parameters<typeof personelRolEtiket>[0]),
    hedef: `/staff?personel=${row.id}`,
  }));
  const sinifSatirlari: KomutSatiri[] = (p.siniflar ?? []).slice(0, BOLUM_TAVANI).map((row) => ({
    id: `sinif:${row.id}`,
    bolum: 'sinif',
    etiket: row.name,
    altEtiket: LAYOUT_METIN.arama.sinifAlt(row.age_group, row.academic_year ?? ''),
    hedef: `/classes/${row.id}`,
  }));
  // `published_at` RPC şemasında nullable (`z.string().nullable()`) —
  // `formatDuyuruTarihi(iso: string)` null KABUL ETMEZ, bu yüzden yayın
  // tarihi yoksa altEtiket YOK (`undefined`) — komut-kutusu.tsx'in
  // `satir.altEtiket ? … : null` render kalıbı bunu zaten dürüst gösterir.
  const duyuruSatirlari: KomutSatiri[] = (p.duyurular ?? []).slice(0, BOLUM_TAVANI).map((row) => ({
    id: `duyuru:${row.id}`,
    bolum: 'duyuru',
    etiket: row.title,
    altEtiket: row.published_at ? LAYOUT_METIN.arama.duyuruAlt(formatDuyuruTarihi(row.published_at)) : undefined,
    hedef: `/announcements?duyuru=${row.id}`,
  }));
  return [
    ...sonSatirlari,
    ...eylemSatirlari,
    ...sayfaSatirlari,
    ...ogrenciSatirlari,
    ...veliSatirlari,
    ...personelSatirlari,
    ...sinifSatirlari,
    ...duyuruSatirlari,
  ];
}

// Roving index — sarmalı (negatife düşerse sona, sona taşarsa başa döner);
// boş listede her zaman 0.
export function sonrakiIndex(i: number, uzunluk: number, yon: 1 | -1): number {
  if (uzunluk === 0) return 0;
  return ((i + yon) % uzunluk + uzunluk) % uzunluk;
}
