import type { DocumentFilters, DocumentComplianceFilter, DocumentMatrixRow } from './api';

// features/documents/filtreler.ts — G45 Faz 2 Görev 5 (spec §6.1). Filtre
// state'i useState'ten useSearchParams'a taşındı: zil ve dashboard
// `?durum=eksik` ile derin bağlanabilsin. Emsal: routes/lottery/
// applications.tsx'in useSearchParams filtre kalıbı (TUMU, normalizePeriod).
//
// Varsayılan değerler URL'e YAZILMAZ — adres çubuğu temiz kalır ve "hiç
// filtre yok" ile "her filtre varsayılanda" AYNI adrese düşer.

const DURUMLAR: DocumentComplianceFilter[] = ['tumu', 'tam', 'eksik', 'geciken', 'inceleme'];

export const VARSAYILAN_FILTRELER: DocumentFilters = {
  search: '',
  docType: null,
  compliance: 'tumu',
  classId: null,
};

export function filtreleriOku(params: URLSearchParams): DocumentFilters {
  const durumHam = params.get('durum');
  const durum = DURUMLAR.find((d) => d === durumHam) ?? 'tumu';
  return {
    search: params.get('q') ?? '',
    docType: params.get('belge'),
    compliance: durum,
    classId: params.get('sinif'),
  };
}

export function filtreleriYaz(filters: DocumentFilters): Record<string, string> {
  const cikti: Record<string, string> = {};
  if (filters.search.trim() !== '') cikti.q = filters.search.trim();
  if (filters.docType) cikti.belge = filters.docType;
  if (filters.compliance !== 'tumu') cikti.durum = filters.compliance;
  if (filters.classId) cikti.sinif = filters.classId;
  return cikti;
}

// M-2 düzeltmesi (final bütün-dal incelemesi) — "inceleme bekliyor" tanımı
// eskiden api.ts:filterDocumentRows VE bu dosyanın sortDocumentRows'unda AYRI
// AYRI yazılıydı; tanım genişlerse biri sessizce geride kalıp filtre ile
// sıralama AYRIŞIRDI. Yardımcı BURADA (tüketicilerden biri) tanımlanır,
// api.ts BURADAN import eder — tersi (api.ts'te tanımlayıp burası import
// etmek) DAİRESEL olurdu: bu dosya zaten api.ts'ten `DocumentMatrixRow` vb.
// tip import ediyor (`import type` — derleme zamanında SİLİNİR, çalışma
// zamanı çevrimi YOK); api.ts'in buradan (değer olarak) import etmesi güvenli
// TEK yön. Görev 7'de evrak-matrisi.tsx↔evrak-satir-detay.tsx arasında AYNI
// sınıf bir dairesel import gerçek bir sorun çıkarmıştı (bkz.
// evrak-yukleme-widget.tsx'in taşınma gerekçesi) — burada yön BİLEREK tersine
// kurulur, aynı hataya düşülmez.
export function incelemeBekliyor(row: DocumentMatrixRow): boolean {
  return row.belgeler.some((b) => b.gerekli && b.durum === 'teslim_edildi');
}

// Sıralama (spec §6.1): gecikeni olan önce, sonra inceleme bekleyen, sonra ad.
// Türkçe harf sırası için localeCompare('tr') — turkce-yerel bekçisi bu
// çağrının 'tr' etiketiyle yapılmasını ZORUNLU kılar.
export function sortDocumentRows(rows: DocumentMatrixRow[]): DocumentMatrixRow[] {
  const oncelik = (row: DocumentMatrixRow): number => {
    if (row.gecikenSayisi > 0) return 0;
    if (incelemeBekliyor(row)) return 1;
    return 2;
  };
  return [...rows].sort((a, b) => {
    const fark = oncelik(a) - oncelik(b);
    if (fark !== 0) return fark;
    return `${a.ad} ${a.soyad}`.localeCompare(`${b.ad} ${b.soyad}`, 'tr');
  });
}

// G59 Görev A2 (yol haritası 4.4, karar D1a) — ekran matrisi "birikimli liste":
// ilk SAYFA_BOYUTU satır çizilir, "N öğrenci daha göster" her tıkta bir bu kadar
// ekler; filtre/arama değişince gösterim başa döner. YALNIZ ekran matrisini
// sınırlar — Excel/Yazdır/Kopyala/Toplu tebligat (evrak-ozet.tsx) hâlâ
// filtrelenmiş satırların TAMAMINI alır (E34 seçim kümesi değişmez).
export const SAYFA_BOYUTU = 50;
