import { useEffect, useMemo, useState, lazy, Suspense } from 'react';
import { Heart, Edit3, FileText, Printer } from 'lucide-react';
import { Card } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { ClassBadge, type ClassColorIndex } from '../../../components/ui/class-badge';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { VeriTablosu, VeriKarti } from '../../../components/ui/veri-tablosu';
import { toast } from '../../../components/ui/toast';
import { cn } from '../../../lib/cn';
import { belgeAdiylaYazdir } from '../../../lib/print';
import { YazdirmaAnteti } from '../../../components/ui/yazdirma-anteti';
import {
  hasHealthIssue,
  logHealthExport,
  type HealthConditionFilter,
  type HealthProfileListRow,
} from '../api';
import { HEALTH_METIN, allergyEtiket, illnessEtiket } from '../messages';
import { OFFICIAL_LETTER_MOUNT } from '../../official-letter/messages';

// Görev 14 — "Resmî Yazı" (saglik_bilgi türü, satır aksiyonu). React.lazy —
// router.tsx:HealthPage ZATEN lazy bir rota chunk'ı, ama modal yalnız
// kullanıcı satırdaki butona TIKLAYINCA gerekir; `resmiYaziChildId` null
// iken hiç render edilmediğinden import() TETİKLENMEZ (brief AYNEN "initial
// bundle'a girmez — kanıt", children/detail.tsx İLE AYNI kalıp).
const ResmiYaziModal = lazy(() => import('../../official-letter/components/resmi-yazi-modal'));

// features/health/components/saglik-tablosu.tsx — Görev 4 Adım 1/2:
// HealthPanel klonu (4ff0a4c :520-766; eski uygulama, silindi) arama+filtre çubuğu + ana envanter
// tablosu. `rows` FULL roster olarak gelir (yalnız şube-seçenekleri listesi
// TÜM şubeleri göstersin diye — seçili şube filtrelense bile diğer şubeler
// dropdown'dan KAYBOLMAZ); arama/şube/grup/durum'un stats/şube-özeti
// kartlarını ETKİLEMEMESİ gerekir (kaynak: `filteredStudents` yalnız tabloyu
// daraltır, `students`/`classSummaryList` TAM roster üzerinde kalır).
//
// G19 Görev 8 (B5) — filtre STATE'i (search/classId/shift/condition) ve
// `filterHealthRows` ÇAĞRISI artık BURADA DEĞİL, saglik-paneli.tsx'te: bu
// bileşen kontrollü (controlled) hale geldi — değerleri ve `onXChange`
// callback'lerini props'tan alır, filtrelenmiş sonucu da `filteredRows`
// prop'u olarak hazır alır (kendi `filterHealthRows` çağrısını YAPMAZ).
// Sebep: SaglikIstatistik'in yazdırma raporu ARTIK AYNI filtrelenmiş sonucu
// görmek zorunda (aksi halde tablo ve çıktı farklı listeler gösterebilirdi)
// — tek doğru kaynak panelde. EKRAN görünümü/davranışı BİREBİR AYNI kalır.
//
// "Rıza yok" rozeti (brief AYNEN "semantic-warning") — components/ui/
// consent-badge.tsx'in ConsentBadge'i BİLEREK KULLANILMAZ: o bileşen
// 'none'→danger tonuna SABİTLİDİR (KVKK ekranının yasal-ciddiyet çerçevesi),
// burada brief AÇIKÇA warning istiyor — bu yüzden düz `Badge tone="warning"`.
//
// Tekli "Sağlık Kartı" yazdırma (brief "window.print — kura tutanak emsali"):
// satırdaki Yazdır'a tıklanınca `printChildId` set edilir → useEffect DOM
// commit'ten SONRA `window.print()` çağırır (yazdir-onizleme.tsx'teki
// `data-print-area` + `window.print()` kalıbı, ayrı pencere/document.write YOK).
// G114 T10: printChildId tıklamada değil, erişim kaydı (logHealthExport(orgId, 'yazdir', 1))
// yazıldıktan SONRA set edilir (kartYazdir).
export interface SaglikTablosuProps {
  rows: HealthProfileListRow[];
  filteredRows: HealthProfileListRow[];
  search: string;
  onSearchChange: (value: string) => void;
  classId: string | null;
  onClassIdChange: (value: string | null) => void;
  shift: 'sabah' | 'ogle' | null;
  onShiftChange: (value: 'sabah' | 'ogle' | null) => void;
  condition: HealthConditionFilter;
  onConditionChange: (value: HealthConditionFilter) => void;
  orgId: string;
  orgAdi: string;
  onEdit: (row: HealthProfileListRow) => void;
  // G20 Faz 5C — features/locations/filter.ts:kampusCiktiEtiketi'nin dönüşü
  // (documents/components/evrak-ozet.tsx:EvrakOzetProps İLE AYNI ilke).
  kampusEtiketi?: string;
}

const SUBE_TUMU = '__tumu__';
const GRUP_TUMU = '__tumu__';

interface ClassOption {
  classId: string;
  className: string;
  classColorIndex: ClassColorIndex;
}

export function SaglikTablosu({
  rows,
  filteredRows,
  search,
  onSearchChange,
  classId,
  onClassIdChange,
  shift,
  onShiftChange,
  condition,
  onConditionChange,
  orgId,
  orgAdi,
  onEdit,
  kampusEtiketi,
}: SaglikTablosuProps) {
  const [printChildId, setPrintChildId] = useState<string | null>(null);
  // G114 T10: tek çocuğun kart kaydı yazılırken o satırın yazdır düğmesi meşguldür (Button `loading`
  // = disabled + aria-busy); çift tıklama ikinci bir kayıt ve ikinci bir yazdırma başlatmaz.
  const [kartKaydiYazilanId, setKartKaydiYazilanId] = useState<string | null>(null);
  // Görev 14 — "Resmî Yazı" (saglik_bilgi) satır aksiyonu; SaglikDuzenleModal'ın
  // `editingRow`'unun (saglik-paneli.tsx) AKSİNE bu state childId YETER (modal
  // kendi verisini kendi çeker, orgId/childId dışında dışarıdan veri almaz).
  const [resmiYaziChildId, setResmiYaziChildId] = useState<string | null>(null);

  // printRow AYNI render'da (effect'in DIŞINDA) türetilir; `useMemo` ile
  // sabitlenir ki `rows` prop'unun referans kararlılığı ÇAĞIRANA bağlı
  // KALMASIN — deps [rows, printChildId] değişmedikçe printRow referansı
  // GARANTİLİ aynı kalır, effect'e eklenmesi gereksiz tekrar YARATMAZ
  // (düzeltme turu 1 — tür1 yerine tür2: kanıtlanmamış varsayım yerine
  // garantili kararlılık).
  const printRow = useMemo(
    () => rows.find((row) => row.childId === printChildId) ?? null,
    [rows, printChildId],
  );

  // G114 T10: kart yazdırması erişim kaydından SONRA açılır (kartYazdir); kayıt yazılamazsa
  // printChildId set edilmez, print alanı DOM'a girmez, window.print çağrılmaz.
  useEffect(() => {
    if (printChildId) {
      // Düzeltme turu 1 (M1) — printRow bulunamazsa (kuramsal: rows henüz
      // gelmemiş/childId artık listede yok) ARTIK window.print() ile boş
      // sayfa BASILMAZ: yazdırma alanı (aşağıda) KOŞULLU olduğundan böyle
      // bir durumda kullanıcı yalnız boş bir sayfa yazdırırdı.
      if (!printRow) {
        setPrintChildId(null);
        return;
      }
      belgeAdiylaYazdir(HEALTH_METIN.tablo.yazdirBelgeAdi(`${printRow.firstName} ${printRow.lastName}`));
      setPrintChildId(null);
    }
  }, [printChildId, printRow]);

  async function kartYazdir(childId: string): Promise<void> {
    if (kartKaydiYazilanId) return;
    setKartKaydiYazilanId(childId);
    try {
      await logHealthExport(orgId, 'yazdir', 1);
      setPrintChildId(childId);
    } catch {
      toast.error(HEALTH_METIN.istatistik.erisimKaydiHata);
    } finally {
      setKartKaydiYazilanId(null);
    }
  }

  const classOptions = useMemo<ClassOption[]>(() => {
    const seen = new Map<string, ClassOption>();
    for (const row of rows) {
      if (row.classId && row.className && !seen.has(row.classId)) {
        seen.set(row.classId, {
          classId: row.classId,
          className: row.className,
          classColorIndex: row.classColorIndex ?? 1,
        });
      }
    }
    return Array.from(seen.values()).sort((a, b) => a.className.localeCompare(b.className, 'tr'));
  }, [rows]);

  return (
    // data-print-govde Card İÇİNE DEĞİL Card'IN KENDİSİNE uygulanır — yazdır
    // raporu (aşağıda) bu Card'ın DIŞINDA bir KARDEŞ olarak durur (saglik-
    // istatistik.tsx'teki AYNI gerekçe: bir üst öğenin display:none'ı
    // İÇİNDEKİ HER ŞEYİ gizler, raporun kendisi de dahil). G93-E — `print:
    // hidden` yerine `data-print-govde`: yazdırma alanı mount OLMADIĞI sürece
    // (düz Ctrl+P) bu tablo KAĞIDA BASILIR.
    <>
    <Card className="flex flex-col gap-0 overflow-hidden" data-print-govde data-testid="saglik-tablosu">
      {/* G93-E DÜZELTME TURU 1 — arama+filtre şeridi (data-print-govde Card'ın
          İÇİNDE): yazdırma alanı yokken düz Ctrl+P'de Card basılıyor, bu
          şerit araç/filtre olduğu için AYRICA data-print-hidden alır. */}
      <div
        className="flex flex-col gap-3 border-b border-natural-border-subtle p-5 sm:flex-row sm:items-end sm:justify-between"
        data-print-hidden
      >
        <div className="flex flex-col gap-1">
          <Label htmlFor="saglik-arama">{HEALTH_METIN.filtre.aramaEtiket}</Label>
          <Input
            id="saglik-arama"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={HEALTH_METIN.filtre.aramaYerTutucu}
            className="w-full sm:w-64"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-end">
          <div className="flex flex-col gap-1">
            <Label htmlFor="saglik-sube-filtre">{HEALTH_METIN.filtre.subeEtiket}</Label>
            <Select value={classId ?? SUBE_TUMU} onValueChange={(v) => onClassIdChange(v === SUBE_TUMU ? null : v)}>
              <SelectTrigger id="saglik-sube-filtre" aria-label={HEALTH_METIN.filtre.subeEtiket} className="w-full sm:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={SUBE_TUMU}>{HEALTH_METIN.filtre.subeTumu}</SelectItem>
                {classOptions.map((opt) => (
                  <SelectItem key={opt.classId} value={opt.classId}>
                    {opt.className}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="saglik-grup-filtre">{HEALTH_METIN.filtre.grupEtiket}</Label>
            <Select
              value={shift ?? GRUP_TUMU}
              onValueChange={(v) => onShiftChange(v === GRUP_TUMU ? null : (v as 'sabah' | 'ogle'))}
            >
              <SelectTrigger id="saglik-grup-filtre" aria-label={HEALTH_METIN.filtre.grupEtiket} className="w-full sm:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={GRUP_TUMU}>{HEALTH_METIN.filtre.grupTumu}</SelectItem>
                <SelectItem value="sabah">{HEALTH_METIN.filtre.grupSabah}</SelectItem>
                <SelectItem value="ogle">{HEALTH_METIN.filtre.grupOgle}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="saglik-durum-filtre">{HEALTH_METIN.filtre.durumEtiket}</Label>
            <Select value={condition} onValueChange={(v) => onConditionChange(v as HealthConditionFilter)}>
              <SelectTrigger id="saglik-durum-filtre" aria-label={HEALTH_METIN.filtre.durumEtiket} className="w-full sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="tumu">{HEALTH_METIN.filtre.durumTumu}</SelectItem>
                <SelectItem value="alerji">{HEALTH_METIN.filtre.durumAlerji}</SelectItem>
                <SelectItem value="hastalik">{HEALTH_METIN.filtre.durumHastalik}</SelectItem>
                <SelectItem value="ozel">{HEALTH_METIN.filtre.durumOzel}</SelectItem>
                <SelectItem value="yok">{HEALTH_METIN.filtre.durumYok}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1 border-b border-natural-border-subtle bg-natural-cream/40 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-body font-semibold text-natural-text">{HEALTH_METIN.tablo.baslik}</h3>
          <p className="text-caption text-natural-text-muted">{HEALTH_METIN.tablo.aciklama}</p>
        </div>
        <span className="w-fit rounded-lg border border-natural-border-subtle bg-natural-surface-raised px-2 py-0.5 text-caption font-semibold text-natural-accent">
          {HEALTH_METIN.tablo.filtrelenen(filteredRows.length, rows.length)}
        </span>
      </div>

      {filteredRows.length === 0 ? (
        <p className="p-12 text-center text-body text-natural-text-muted">{HEALTH_METIN.tablo.kayitBulunamadi}</p>
      ) : (
        <VeriTablosu
          etiket={HEALTH_METIN.tablo.baslik}
          kolonlar={[
            HEALTH_METIN.tablo.kolonAd,
            HEALTH_METIN.tablo.kolonGrup,
            HEALTH_METIN.tablo.kolonSinif,
            HEALTH_METIN.tablo.kolonAlerji,
            HEALTH_METIN.tablo.kolonHastalik,
            HEALTH_METIN.tablo.kolonDiyet,
            HEALTH_METIN.tablo.kolonIlac,
            { anahtar: 'kart', icerik: HEALTH_METIN.tablo.kolonKart },
          ]}
          kartlar={filteredRows.map((row) => (
            <SaglikKart
              key={row.childId}
              row={row}
              onEdit={() => onEdit(row)}
              onPrint={() => void kartYazdir(row.childId)}
              yazdirMesgul={kartKaydiYazilanId === row.childId}
              onResmiYazi={() => setResmiYaziChildId(row.childId)}
            />
          ))}
        >
          {filteredRows.map((row) => (
            <SaglikSatiri
              key={row.childId}
              row={row}
              onEdit={() => onEdit(row)}
              onPrint={() => void kartYazdir(row.childId)}
              yazdirMesgul={kartKaydiYazilanId === row.childId}
              onResmiYazi={() => setResmiYaziChildId(row.childId)}
            />
          ))}
        </VeriTablosu>
      )}

    </Card>

    {printRow ? (
      <div className="hidden print:block" data-print-area>
        <SaglikKartiYazdir row={printRow} orgAdi={orgAdi} kampusEtiketi={kampusEtiketi} />
      </div>
    ) : null}

    {resmiYaziChildId ? (
      <Suspense fallback={null}>
        <ResmiYaziModal
          open={resmiYaziChildId !== null}
          onOpenChange={(open) => {
            if (!open) setResmiYaziChildId(null);
          }}
          orgId={orgId}
          childId={resmiYaziChildId}
          defaultType="saglik_bilgi"
        />
      </Suspense>
    ) : null}
    </>
  );
}

interface SaglikSatiriProps {
  row: HealthProfileListRow;
  onEdit: () => void;
  onPrint: () => void;
  yazdirMesgul: boolean;
  onResmiYazi: () => void;
}

function SaglikSatiri({ row, onEdit, onPrint, yazdirMesgul, onResmiYazi }: SaglikSatiriProps) {
  const isim = `${row.firstName} ${row.lastName}`;
  const issue = hasHealthIssue(row);

  // G17 T20 — vurgu warning-bg/30 → warning/15: warning-bg açık-tema değeri
  // koyu zeminle bileşince beklenmedik zeytin tonu üretiyordu; güçlü warning
  // renginden %15 tint iki temada da doğru yönde (açıkta sıcak açık şerit,
  // koyuda sıcak koyu şerit). Asıl sinyal satırdaki Heart ikonu + riza
  // rozeti — tint ikincil ipucu.
  return (
    <tr className={cn('border-b border-natural-border-subtle last:border-b-0', issue && 'bg-semantic-warning/15')}>
      <td className="px-4 py-3">
        <div className="flex flex-col gap-1">
          <span className="flex items-center gap-1.5 font-semibold text-natural-text">
            {issue ? (
              <Heart size={12} className="shrink-0 text-semantic-warning" aria-hidden />
            ) : null}
            {isim}
          </span>
          {!row.rizaVar ? <Badge tone="warning">{HEALTH_METIN.tablo.rizaYokRozeti}</Badge> : null}
        </div>
      </td>
      <td className="px-4 py-3">
        {row.shift ? (
          <span
            className={cn(
              'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
              row.shift === 'sabah' ? 'bg-accent-amber-bg text-accent-amber' : 'bg-accent-sky-bg text-accent-sky',
            )}
          >
            {row.shift === 'sabah' ? HEALTH_METIN.filtre.grupSabah : HEALTH_METIN.filtre.grupOgle}
          </span>
        ) : (
          <span className="text-caption text-natural-text-muted">—</span>
        )}
      </td>
      <td className="px-4 py-3">
        {row.className && row.classColorIndex ? (
          <ClassBadge colorIndex={row.classColorIndex} name={row.className} />
        ) : (
          <span className="text-caption text-natural-text-muted">{HEALTH_METIN.tablo.sinifYok}</span>
        )}
      </td>
      <td className="px-4 py-3">
        {row.allergies && row.allergies.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {row.allergies.map((slug) => (
              <Badge key={slug} tone="danger">
                {allergyEtiket(slug)}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-caption italic text-natural-text-muted">{HEALTH_METIN.tablo.alerjiYok}</span>
        )}
      </td>
      <td className="px-4 py-3">
        {row.illnesses && row.illnesses.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {row.illnesses.map((slug) => (
              <Badge key={slug} tone="warning">
                {illnessEtiket(slug)}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="text-caption italic text-natural-text-muted">{HEALTH_METIN.tablo.hastalikYok}</span>
        )}
      </td>
      <td className="px-4 py-3">
        {row.dietNotes ? (
          <span className="block max-w-40 truncate text-caption text-natural-text" title={row.dietNotes}>
            {row.dietNotes}
          </span>
        ) : (
          <span className="text-caption italic text-natural-text-muted">{HEALTH_METIN.tablo.normalDiyet}</span>
        )}
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-col gap-1">
          {row.medicationNotes ? (
            <span className="block max-w-40 truncate text-caption text-natural-text" title={row.medicationNotes}>
              {HEALTH_METIN.tablo.ilacOnEk(row.medicationNotes)}
            </span>
          ) : null}
          {row.specialCondition ? (
            <span className="rounded-lg border border-natural-border-subtle bg-natural-cream px-2 py-1 text-caption font-semibold text-natural-text">
              {HEALTH_METIN.tablo.oncelikliKayit(row.specialCondition)}
            </span>
          ) : row.emergencyNotes ? (
            <span className="text-caption italic text-natural-text-secondary">{row.emergencyNotes}</span>
          ) : null}
          {!row.medicationNotes && !row.specialCondition && !row.emergencyNotes ? (
            <span className="text-caption italic text-natural-text-muted">{HEALTH_METIN.tablo.normalRutin}</span>
          ) : null}
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center justify-start gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={onEdit}
            aria-label={HEALTH_METIN.tablo.duzenleTitle(row.firstName)}
            title={HEALTH_METIN.tablo.duzenleTitle(row.firstName)}
          >
            <Edit3 size={14} aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={onPrint}
            loading={yazdirMesgul}
            aria-label={HEALTH_METIN.tablo.yazdirTitle(row.firstName)}
            title={HEALTH_METIN.tablo.yazdirTitle(row.firstName)}
          >
            <Printer size={14} aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={onResmiYazi}
            aria-label={OFFICIAL_LETTER_MOUNT.satirAria(`${row.firstName} ${row.lastName}`)}
            title={OFFICIAL_LETTER_MOUNT.buton}
          >
            <FileText size={14} aria-hidden />
          </Button>
        </div>
      </td>
    </tr>
  );
}

// G93-C-2 — SaglikSatiri'nin kart karşılığı (`useKartGorunumu` true iken
// VeriTablosu bunu render eder). Aynı verileri AYNI alt bileşenlerle
// (Badge/ClassBadge) gösterir; sütun sırası kartta "alanlar" sırasına
// döner. Alerjili (issue) satırın masaüstündeki zemin vurgusu (`bg-semantic-
// warning/15`) VeriKarti'ye TAŞINMAZ (VeriKarti className almaz) — aynı
// sinyal başlıktaki Heart simgesiyle KORUNUR (kategori etiketine semantic
// tone eklenmez, Global Kısıtlar AYNEN).
function SaglikKart({ row, onEdit, onPrint, yazdirMesgul, onResmiYazi }: SaglikSatiriProps) {
  const isim = `${row.firstName} ${row.lastName}`;
  const issue = hasHealthIssue(row);

  return (
    <VeriKarti
      baslik={
        <span className="flex items-center gap-1.5">
          {issue ? <Heart size={12} className="shrink-0 text-semantic-warning" aria-hidden /> : null}
          {isim}
        </span>
      }
      ariaLabel={isim}
      rozet={!row.rizaVar ? <Badge tone="warning">{HEALTH_METIN.tablo.rizaYokRozeti}</Badge> : undefined}
      alanlar={[
        {
          etiket: HEALTH_METIN.tablo.kolonGrup,
          deger: row.shift ? (
            <span
              className={cn(
                'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
                row.shift === 'sabah' ? 'bg-accent-amber-bg text-accent-amber' : 'bg-accent-sky-bg text-accent-sky',
              )}
            >
              {row.shift === 'sabah' ? HEALTH_METIN.filtre.grupSabah : HEALTH_METIN.filtre.grupOgle}
            </span>
          ) : (
            <span className="text-caption text-natural-text-muted">—</span>
          ),
        },
        {
          etiket: HEALTH_METIN.tablo.kolonSinif,
          deger:
            row.className && row.classColorIndex ? (
              <ClassBadge colorIndex={row.classColorIndex} name={row.className} />
            ) : (
              <span className="text-caption text-natural-text-muted">{HEALTH_METIN.tablo.sinifYok}</span>
            ),
        },
        {
          etiket: HEALTH_METIN.tablo.kolonAlerji,
          deger:
            row.allergies && row.allergies.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {row.allergies.map((slug) => (
                  <Badge key={slug} tone="danger">
                    {allergyEtiket(slug)}
                  </Badge>
                ))}
              </div>
            ) : (
              <span className="text-caption italic text-natural-text-muted">{HEALTH_METIN.tablo.alerjiYok}</span>
            ),
        },
        {
          etiket: HEALTH_METIN.tablo.kolonHastalik,
          deger:
            row.illnesses && row.illnesses.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {row.illnesses.map((slug) => (
                  <Badge key={slug} tone="warning">
                    {illnessEtiket(slug)}
                  </Badge>
                ))}
              </div>
            ) : (
              <span className="text-caption italic text-natural-text-muted">{HEALTH_METIN.tablo.hastalikYok}</span>
            ),
        },
        {
          etiket: HEALTH_METIN.tablo.kolonDiyet,
          deger: row.dietNotes ? (
            <span className="block max-w-40 truncate text-caption text-natural-text" title={row.dietNotes}>
              {row.dietNotes}
            </span>
          ) : (
            <span className="text-caption italic text-natural-text-muted">{HEALTH_METIN.tablo.normalDiyet}</span>
          ),
        },
        {
          etiket: HEALTH_METIN.tablo.kolonIlac,
          deger: (
            <div className="flex flex-col gap-1">
              {row.medicationNotes ? (
                <span className="block max-w-40 truncate text-caption text-natural-text" title={row.medicationNotes}>
                  {HEALTH_METIN.tablo.ilacOnEk(row.medicationNotes)}
                </span>
              ) : null}
              {row.specialCondition ? (
                <span className="rounded-lg border border-natural-border-subtle bg-natural-cream px-2 py-1 text-caption font-semibold text-natural-text">
                  {HEALTH_METIN.tablo.oncelikliKayit(row.specialCondition)}
                </span>
              ) : row.emergencyNotes ? (
                <span className="text-caption italic text-natural-text-secondary">{row.emergencyNotes}</span>
              ) : null}
              {!row.medicationNotes && !row.specialCondition && !row.emergencyNotes ? (
                <span className="text-caption italic text-natural-text-muted">{HEALTH_METIN.tablo.normalRutin}</span>
              ) : null}
            </div>
          ),
        },
      ]}
      islemler={
        <>
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={onEdit}
            aria-label={HEALTH_METIN.tablo.duzenleTitle(row.firstName)}
            title={HEALTH_METIN.tablo.duzenleTitle(row.firstName)}
          >
            <Edit3 size={14} aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={onPrint}
            loading={yazdirMesgul}
            aria-label={HEALTH_METIN.tablo.yazdirTitle(row.firstName)}
            title={HEALTH_METIN.tablo.yazdirTitle(row.firstName)}
          >
            <Printer size={14} aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={onResmiYazi}
            aria-label={OFFICIAL_LETTER_MOUNT.satirAria(`${row.firstName} ${row.lastName}`)}
            title={OFFICIAL_LETTER_MOUNT.buton}
          >
            <FileText size={14} aria-hidden />
          </Button>
        </>
      }
    />
  );
}

interface SaglikKartiYazdirProps {
  row: HealthProfileListRow;
  orgAdi: string;
  kampusEtiketi?: string;
}

function SaglikKartiYazdir({ row, orgAdi, kampusEtiketi }: SaglikKartiYazdirProps) {
  const K = HEALTH_METIN.saglikKarti;
  return (
    <div className="flex flex-col gap-4 p-8">
      <YazdirmaAnteti okulAdi={orgAdi} belgeAdi={K.baslik} kampusEtiketi={kampusEtiketi} />
      <dl className="grid grid-cols-1 gap-3 text-body sm:grid-cols-2">
        <div>
          <dt className="text-caption font-semibold text-natural-text-muted">{K.ad}</dt>
          <dd>{row.firstName} {row.lastName}</dd>
        </div>
        <div>
          <dt className="text-caption font-semibold text-natural-text-muted">{K.sinif}</dt>
          <dd>{row.className ?? K.yokDegeri}</dd>
        </div>
        <div>
          <dt className="text-caption font-semibold text-natural-text-muted">{K.kanGrubu}</dt>
          <dd>{row.bloodType ?? K.yokDegeri}</dd>
        </div>
        <div>
          <dt className="text-caption font-semibold text-natural-text-muted">{K.alerjiler}</dt>
          <dd>{row.allergies && row.allergies.length > 0 ? row.allergies.map(allergyEtiket).join(', ') : K.yokDegeri}</dd>
        </div>
        <div>
          <dt className="text-caption font-semibold text-natural-text-muted">{K.hastaliklar}</dt>
          <dd>{row.illnesses && row.illnesses.length > 0 ? row.illnesses.map(illnessEtiket).join(', ') : K.yokDegeri}</dd>
        </div>
        <div>
          <dt className="text-caption font-semibold text-natural-text-muted">{K.diyet}</dt>
          <dd>{row.dietNotes ?? K.yokDegeri}</dd>
        </div>
        <div>
          <dt className="text-caption font-semibold text-natural-text-muted">{K.ilac}</dt>
          <dd>{row.medicationNotes ?? K.yokDegeri}</dd>
        </div>
        <div>
          <dt className="text-caption font-semibold text-natural-text-muted">{K.acil}</dt>
          <dd>{row.emergencyNotes ?? K.yokDegeri}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-caption font-semibold text-natural-text-muted">{K.ozelDurum}</dt>
          <dd>{row.specialCondition ?? K.yokDegeri}</dd>
        </div>
      </dl>
    </div>
  );
}
