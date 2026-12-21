import { useMemo, useState } from 'react';
import { SaglikIstatistik } from './saglik-istatistik';
import { SaglikTablosu } from './saglik-tablosu';
import { SaglikDuzenleModal } from './saglik-duzenle-modal';
import { filterHealthRows, type HealthConditionFilter, type HealthListFilters, type HealthProfileListRow } from '../api';
import { HEALTH_METIN } from '../messages';

// features/health/components/saglik-paneli.tsx — Görev 4: /health ekranının
// orkestratörü. routes/health/index.tsx üç durumu (yükleniyor/hata/boş)
// ELE ALIR ve yalnız "içerik hazır + en az bir öğrenci var" olduğunda
// bu bileşeni mount eder (children/index.tsx'in EmptyState-önce kalıbı AYNEN)
// — bu yüzden bu bileşen `rows`i olduğu gibi alır, kendi başına bir yükleme/
// hata dalı TAŞIMAZ. Düzenleme modalı BURADA yaşar (editingRow state) —
// tablo yalnız `onEdit` callback'i çağırır, modalın kendisini BİLMEZ
// (EtkinlikModal/CalendarPage İLE AYNI sorumluluk ayrımı).
//
// G19 Görev 8 (B5, kullanıcı kararı) — arama/şube/grup/durum filtre state'i
// ÖNCEDEN saglik-tablosu.tsx'te yereldi (yalnız tabloyu daraltıyordu, yazdırma
// bundan HABERSİZDİ — TÜM okulun listesini basıyordu). Filtre state'i BURAYA
// taşındı ki `filterHealthRows` TEK yerde (burada) çağrılsın; SaglikTablosu
// artık kontrollü bir bileşen (filtreleri props'tan alır, EKRAN davranışı
// AYNI kalır) ve SaglikIstatistik'in yazdırma raporu AYNI filtrelenmiş
// sonucu görür (istatistik KARTLARI ise mevcut `rows` (TAM liste) üzerinden
// hesaplanmaya devam eder — yalnız YAZDIRMA filtreyi izler).
export interface SaglikPaneliProps {
  rows: HealthProfileListRow[];
  orgId: string;
  orgAdi: string;
  // G20 Faz 5C — features/locations/filter.ts:kampusCiktiEtiketi'nin dönüşü;
  // SaglikIstatistik'in Excel/liste raporuna VE SaglikTablosu'nun tekli
  // Sağlık Kartı yazdırmasına AYNEN iletilir.
  kampusEtiketi?: string;
}

export function SaglikPaneli({ rows, orgId, orgAdi, kampusEtiketi }: SaglikPaneliProps) {
  const [editingRow, setEditingRow] = useState<HealthProfileListRow | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [classId, setClassId] = useState<string | null>(null);
  const [shift, setShift] = useState<'sabah' | 'ogle' | null>(null);
  const [condition, setCondition] = useState<HealthConditionFilter>('tumu');

  // G19 Görev 11 (katlanan minor, Görev 8 M1) — `filters` ÖNCEDEN her
  // render'da YENİDEN oluşan düz bir nesneydi; aşağıdaki iki türev memo
  // kendi bağımlılık dizilerinde alanları (search/classId/shift/condition)
  // TEK TEK sayıyordu — ileride filtreye yeni bir alan eklenip bu iki dizi
  // GÜNCELLENMEZSE memo'lar SESSİZCE bayatlardı (derleyici bunu yakalamaz).
  // `filters` artık kendi memo'suna alınır, türevler yalnız `[rows, filters]`
  // izler — yeni alan eklendiğinde tek değişiklik noktası burasıdır.
  const filters: HealthListFilters = useMemo(
    () => ({ search, classId, shift, condition }),
    [search, classId, shift, condition],
  );

  const filteredRows = useMemo(() => filterHealthRows(rows, filters), [rows, filters]);

  const filtreOzeti = useMemo(() => buildFiltreOzeti(rows, filters), [rows, filters]);

  return (
    <div className="flex flex-col gap-6">
      <SaglikIstatistik
        orgId={orgId}
        rows={rows}
        orgAdi={orgAdi}
        filtreliSatirlar={filteredRows}
        filtreOzeti={filtreOzeti}
        kampusEtiketi={kampusEtiketi}
      />
      <SaglikTablosu
        rows={rows}
        filteredRows={filteredRows}
        search={search}
        onSearchChange={setSearch}
        classId={classId}
        onClassIdChange={setClassId}
        shift={shift}
        onShiftChange={setShift}
        condition={condition}
        onConditionChange={setCondition}
        orgId={orgId}
        orgAdi={orgAdi}
        kampusEtiketi={kampusEtiketi}
        onEdit={(row) => {
          setEditingRow(row);
          setModalOpen(true);
        }}
      />
      <SaglikDuzenleModal
        key={editingRow?.childId ?? 'kapali'}
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open);
          if (!open) setEditingRow(null);
        }}
        orgId={orgId}
        row={editingRow}
      />
    </div>
  );
}

// buildFiltreOzeti — brief AYNEN "panelde küçük saf fonksiyon": aktif
// filtreleri "Etiket: değer" biçiminde birleştirir (şube/grup/durum
// HEALTH_METIN.filtre'deki MEVCUT etiketleri kullanır, arama G19 Görev 11'den
// İTİBAREN filtreOzeti.aramaEtiketUzun — yukarıdaki M2 notu), hiçbiri aktif
// değilse null döner (SaglikIstatistik bu durumda METIN'deki
// `filtreOzeti.yok` — "Filtre yok — tam liste" — satırını basar). classId
// için className, `rows` (TAM liste, filtrelenmemiş) üzerinden aranır —
// filtrelenmiş sonuçta o şube hiç kalmasa bile özet satırı hangi şubenin
// seçili olduğunu göstermeye devam eder; className hiç bulunamazsa (M3 notu)
// o parça özetten çıkar.
function buildFiltreOzeti(rows: HealthProfileListRow[], filters: HealthListFilters): string | null {
  const parcalar: string[] = [];

  if (filters.classId) {
    // G19 Görev 11 (katlanan minor, Görev 8 M3) — ÖNCEDEN şube adı
    // `rows`ta bulunamazsa (ör. rows dışarıdan güncellendi, seçili şube
    // artık listede yok ama filtre state'i KALICI) ham `filters.classId`
    // (bir UUID) kağıda BASILIYORDU. Artık className bulunamazsa bu parça
    // özetten TAMAMEN ÇIKARILIR.
    const className = rows.find((row) => row.classId === filters.classId)?.className;
    if (className) {
      parcalar.push(`${HEALTH_METIN.filtre.subeEtiket}: ${className}`);
    }
  }

  if (filters.shift) {
    const grupDegeri = filters.shift === 'sabah' ? HEALTH_METIN.filtre.grupSabah : HEALTH_METIN.filtre.grupOgle;
    parcalar.push(`${HEALTH_METIN.filtre.grupEtiket}: ${grupDegeri}`);
  }

  if (filters.condition !== 'tumu') {
    const durumDegerleri: Record<Exclude<HealthConditionFilter, 'tumu'>, string> = {
      alerji: HEALTH_METIN.filtre.durumAlerji,
      hastalik: HEALTH_METIN.filtre.durumHastalik,
      ozel: HEALTH_METIN.filtre.durumOzel,
      yok: HEALTH_METIN.filtre.durumYok,
    };
    parcalar.push(`${HEALTH_METIN.filtre.durumEtiket}: ${durumDegerleri[filters.condition]}`);
  }

  const aramaDegeri = filters.search.trim();
  if (aramaDegeri !== '') {
    // G19 Görev 11 (katlanan minor, Görev 8 M2) — form etiketi `filtre.
    // aramaEtiket` ("Ara") DEĞİL, özete özgü tam kelimeli anahtar.
    parcalar.push(`${HEALTH_METIN.filtreOzeti.aramaEtiketUzun}: "${aramaDegeri}"`);
  }

  if (parcalar.length === 0) return null;
  return `${HEALTH_METIN.filtreOzeti.onEk} ${parcalar.join(' · ')}`;
}
