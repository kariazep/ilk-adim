import { YONETICI_PORTAL_OGELERI, YONETICI_KATEGORILER, type NavItem, type NavKategori } from './nav-items';
import { SEKME_GRUPLARI } from './sekme-katalogu';

// components/layout/nav-aktiflik.ts — G30 Faz 2 (K4). sidebar.tsx'teki
// ağaç SEÇİMİ + aktiflik eşleşmesi mantığı (`ogeAktifMi`/`hedefParcala`)
// BURAYA taşındı — sidebar.tsx (nav render'ı) VE topbar.tsx (K4 görsel
// başlık: aktif rotanın nav etiketi) AYNI mantığı TÜKETİR, dosya-içi kopya
// ÇIKARILMADI. `nav-items.ts`'e DOKUNULMADI (kapsam dışı — o dosya yalnız
// ham NavItem/NavKategori veri kataloğunu taşımaya devam eder, davranış
// EKLENMEZ); bu dosya nav-items.ts'in TÜKETİCİSİDİR (G15 Görev 1'in
// sidebar.tsx'teki ORİJİNAL "hangi ağacı kullanacağına karar ver" mantığının
// BİREBİR taşınmış hâli — davranış DEĞİŞMEDİ).

export interface Konum {
  pathname: string;
  search: string;
  hash: string;
}

/** `to` değerini pathname/?search/#hash bileşenlerine ayırır (sidebar.tsx
 * G15 Görev 3 AYNEN). */
export function hedefParcala(to: string): Konum {
  const hashIndex = to.indexOf('#');
  const hash = hashIndex >= 0 ? to.slice(hashIndex) : '';
  const yolVeSorgu = hashIndex >= 0 ? to.slice(0, hashIndex) : to;
  const searchIndex = yolVeSorgu.indexOf('?');
  const search = searchIndex >= 0 ? yolVeSorgu.slice(searchIndex) : '';
  const pathname = searchIndex >= 0 ? yolVeSorgu.slice(0, searchIndex) : yolVeSorgu;
  return { pathname, search, hash };
}

/** `onek` ile TAM eşleşme ya da `onek` + `/` altında bir yol (NavLink'in `end:false` önek algoritması). */
function onekEslesir(pathname: string, onek: string): boolean {
  return pathname === onek || (pathname.startsWith(onek) && pathname.charAt(onek.length) === '/');
}

/** NavLink'in KENDİ `end` önek algoritmasını + search/hash karşılaştırmasını
 * taşır (sidebar.tsx G15 Görev 3 AYNEN — davranış BİREBİR korunur). G113 T7:
 * `item.ekYollar` önekleri `end` değerinden BAĞIMSIZ olarak aynı önek algoritmasıyla
 * sayılır (grup öğesi, grubun `to`sunun altında olmayan sekme adreslerinde de aktif kalır:
 * `/lottery/results` → Kayıt ve Kura, `/reminders/manual` → Aidatlar). */
export function ogeAktifMi(item: NavItem, tumOgeler: NavItem[], konum: Konum): boolean {
  const hedef = hedefParcala(item.to);
  const end = item.end ?? true;
  const yolAktif =
    konum.pathname === hedef.pathname ||
    (!end && onekEslesir(konum.pathname, hedef.pathname)) ||
    (item.ekYollar?.some((onek) => onekEslesir(konum.pathname, onek)) ?? false);
  if (!yolAktif) return false;
  if (hedef.hash) return konum.hash === hedef.hash;
  if (hedef.search) return konum.search === hedef.search;
  return !tumOgeler.some((diger) => {
    if (diger === item) return false;
    const digerHedef = hedefParcala(diger.to);
    if (digerHedef.pathname !== hedef.pathname) return false;
    if (digerHedef.hash) return konum.hash === digerHedef.hash;
    if (digerHedef.search) return konum.search === digerHedef.search;
    return false;
  });
}

export interface NavAgaci {
  portalOgeleri: NavItem[];
  kategoriler: NavKategori[];
}

/** Grup sayfası öğesinin (`grup` alanı) `to`sunu grubun ilk sekmesine çözer (G113 T7, sekme-katalogu.ts).
 * `grup`suz öğe ve değişmeyen `to` AYNI nesneyle döner (kimlik korunur). */
function grupHedefiniCoz(item: NavItem): NavItem {
  if (!item.grup) return item;
  const hedef = SEKME_GRUPLARI[item.grup].sekmeler[0].to;
  return hedef === item.to ? item : { ...item, to: hedef };
}

/** Nav ağacı: üst blok ve kategoriler (nav-items.ts tek yönetici ağacı). Y5-5 — ağaç rol ve izin sormadan
 * kurulur; G113 T7: `grup` taşıyan öğenin `to`su grubun ilk sekmesine çözülür. */
export function navAgaciSec(): NavAgaci {
  return {
    portalOgeleri: YONETICI_PORTAL_OGELERI.map((item) => grupHedefiniCoz(item)),
    kategoriler: YONETICI_KATEGORILER.map((kategori) => ({
      ...kategori,
      items: kategori.items.map((item) => grupHedefiniCoz(item)),
    })),
  };
}

/** `NavAgaci` → düzleştirilmiş tek dizi (üst blok + kategori öğeleri). */
export function tumOgeleriDuzlestir(agac: NavAgaci): NavItem[] {
  return [...agac.portalOgeleri, ...agac.kategoriler.flatMap((kategori) => kategori.items)];
}

/** K4 (topbar görsel başlık) — verilen konumda aktif olan nav öğesinin
 * `label`'ını döndürür; eşleşme yoksa `null` (uydurma başlık üretilmez,
 * kart §K4 AYNEN). */
export function aktifOgeEtiketi(agac: NavAgaci, konum: Konum): string | null {
  const tumOgeler = tumOgeleriDuzlestir(agac);
  const aktif = tumOgeler.find((item) => ogeAktifMi(item, tumOgeler, konum));
  return aktif?.label ?? null;
}
