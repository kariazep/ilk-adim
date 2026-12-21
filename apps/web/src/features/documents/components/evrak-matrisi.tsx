import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { LucideIcon } from 'lucide-react';
import {
  Check,
  CheckCheck,
  Circle,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Mail,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { kayitFormuSluguMu, type BelgeDurumInput, type DocumentDurum } from '@shared/documents';
import { Card } from '../../../components/ui/card';
import { Badge, type BadgeTone } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { toast } from '../../../components/ui/toast';
import { cn } from '../../../lib/cn';
import {
  documentKeys,
  setChildDocument,
  type DocumentMatrix,
  type DocumentMatrixRow,
  type DocumentBelgeHucresi,
  type DocumentComplianceFilter,
  type DocumentFilters,
} from '../api';
import { DOCUMENTS_METIN, mapDocumentsError, BELGE_DURUM_ETIKETLERI, BELGE_DURUM_TONE } from '../messages';
import { gecikmeGunSayisi } from '../gecikme';
import { TebligatModal } from './tebligat-modal';
import { EvrakHucreMenu } from './evrak-hucre-menu';
import { EvrakSatirDetay } from './evrak-satir-detay';
import { useLocations } from '../../../hooks/use-locations';
import { useKartGorunumu } from '../../../hooks/use-kart-gorunumu';
import { kampusAnahtari } from '../../locations/filter';
import { SAYFA_BOYUTU } from '../filtreler';

// features/documents/components/evrak-matrisi.tsx — G45 E13 (Görev 10) uyarlaması:
// CompliancePanel klonu (4ff0a4c) `rows`/`docs: Record<slug,{isSubmitted,filePath}>`
// yapısını okuyordu (eski istemci modeli; is_submitted kolonu G59'da düşürüldü);
// artık `DocumentMatrixRow.belgeler: DocumentBelgeHucresi[]`
// okur (etiket/kısa-etiket/açıklama artık VERİDEN gelir — kolon başlıkları
// statik @shared/documents sabiti DEĞİL, roster'ın ilk satırının `belgeler`
// dizisinden türetilir; tüm org tek bir aktif katalog paylaştığından — Görev 4
// sözleşmesi — bu dizi satırlar arasında AYNI sıra/kümeyi taşır).
//
// R2 kapsam sınırı (kontrolör ruling'i, Görev 5 dönemi) — "Grup" (sabah/öğle)
// filtresi/kolonu KALDIRILDI: get_document_compliance dönüşü shift TAŞIMAZ
// (bkz. api.ts başlık yorumu) — veri kaynağı yok, icat edilmedi.
//
// G45 Faz 2 Görev 7 — hücre artık DÖRT DURUMLU bir kontrol (spec §7):
// bekleniyor → teslim_edildi → onaylandi | duzeltme_istendi. Hücreye tıklamak
// hâlâ bekleniyor⇄teslim_edildi'yi hızlıca değiştirir (evrak-hucre-menu.tsx'in
// yanına eklenen ikinci bir eylem düğmesi, İKİ ayrı 44px dokunma hedefi);
// Onayla/Düzeltme iste eylemleri artık `EvrakHucreMenu`'nün (yeni dosya)
// menüsünden gelir — durum yalnız SQL enum değerleri arasında taşınır
// (CLAUDE.md: enum DEĞİŞMEZ, yalnız gösterim etiketi messages.ts'te). Satır
// genişletmesi artık `EvrakSatirDetay`'e (yeni dosya) devredildi — belge
// başına son tarih/teslim tarihi/düzeltme notu/dosya eylemleri orada.
//
// G45 Faz 2 Görev 5 — filtre state'i artık `filters`/`onFiltersChange`
// prop çiftiyle akar (bugünkü altı ayrı prop YERİNE); state'in kendisi
// routes/documents/index.tsx'te useSearchParams'a taşındı (filtreler.ts).
// Üçüncü bir Select eklendi: sınıf filtresi (K-G45-9), seçenekler `rows`'tan
// (TAM roster, filtrelenmemiş) türetilen benzersiz classId/sinif çiftleri.
//
// Düzeltme turu 1 (Important #1) — arama kutusu AYRI bir `onSearchChange`
// prop'u aldı (Select'lerin kullandığı `onFiltersChange`'DEN FARKLI): metin
// girişi, çağıranın (routes/documents/index.tsx) debounce'ladığı yerel bir
// tampona yazar — `filters.search`'e (URL'den, trim'li) DOĞRUDAN bağlı
// kontrollü bir Input, kullanıcı kelimeler arasına boşluk yazarken URL'e her
// tuşta yazılan trim'li değerin input'un DOM değerini ANINDA "geri almasına"
// (boşluğu silmesine) yol açıyordu. Select'ler (docType/compliance/classId)
// bu sorunu YAŞAMAZ — ayrık tek-tıkla seçimlerdir, `onFiltersChange` AYNEN
// kalır.
//
// Dosya "Görüntüle" düğmesi Görev 5 turunda BURADAN kaldırılmıştı çünkü
// get_document_compliance `file_path` DÖNDÜRMEZ. Görev 4'ün eklediği
// `acDocumentDosyasi(orgId, childId, docType)` (api.ts) bu boşluğu ayrı bir
// dar-kapsamlı sorguyla (tıklama anında `child_documents`'tan TEK SATIR)
// kapatır — path roster RPC'sinden DEĞİL, buradan gelir. Görev 7 bu yüzden
// "Görüntüle"yi HEM hücre menüsünde (evrak-hucre-menu.tsx) HEM satır
// detayında (evrak-satir-detay.tsx) `acDocumentDosyasi` üzerinden geri
// getirir — `signDocumentView`'ın KENDİSİ hâlâ bu bileşenden DOĞRUDAN
// çağrılmaz (acDocumentDosyasi'nin İÇİNDE sarmalanır).
export interface EvrakMatrisiProps {
  rows: DocumentMatrixRow[];
  filteredRows: DocumentMatrixRow[];
  filters: DocumentFilters;
  // Düzeltme turu 1 (Important #1) — arama kutusu YALNIZ bunu çağırır (bkz.
  // dosya başlığı yorumu); `onFiltersChange` yalnız Select'lerden gelir.
  onSearchChange: (value: string) => void;
  onFiltersChange: (next: DocumentFilters) => void;
  orgId: string;
  orgAdi: string;
  // G20 Faz 5C — features/locations/filter.ts:kampusCiktiEtiketi'nin dönüşü,
  // TebligatModal'ın print çıktısına AYNEN iletilir.
  kampusEtiketi?: string;
  // G46 Dalga D — kayitFormu.formuHazirla iletimi (modal ROTADA mount edilir; bu dosya kayıt
  // formu modülünü İTHAL ETMEZ — P3). EvrakSatiri → EvrakHucre →
  // EvrakHucreMenu'ye iletilir.
  onFormuHazirla?: (childId: string, docType: string) => void;
}

const BELGE_TUMU = '__tumu__';
const SINIF_TUMU = '__tumu__';

// G59 C-4 (Dalga E, kullanıcı kararı 2026-09-12) — Eylemler kolonu YAPIŞKAN.
// Tablo `min-w-5xl` tabanını KORUR: 1280 px'te kart içi yatay kaydırma bilinçli
// davranıştır; "Tebliğ Hazırla" / "Eksiksiz" kaydırmadan bağımsız görünür kalır.
// Sol kenar çizgisi border DEĞİL ::after: `border-collapse` tabloda hücre
// border'ı sticky hücreyle hareket etmez (Chromium), pseudo-element eder.
// Zemin OPAK olmalı (altından kayan hücreler görünmesin) — th/td kendi
// zeminini ekler (thead cream, gövde Card zemini). Hover tonu td'de ::before:
// satırın yarı saydam `hover:bg-natural-cream/30` tonu opak zemine bindirilir,
// içerik `relative` sarmalayıcıyla tonun ÜSTÜNDE kalır (docs/audit/59 §4 C-4).
// E-1 (tarayıcı turu 2026-09-12): sticky yalnız `md:` (768 px+) — 375 px'te kolon
// kabın %59'unu kaplıyordu; telefonda tüm tablo kayar, sayfa kaymaz (C-1 kalır).
const YAPISKAN_EYLEM_SINIFI =
  'md:sticky md:right-0 md:z-10 after:pointer-events-none after:absolute after:inset-y-0 after:left-0 after:w-px after:bg-natural-border-subtle';
const YAPISKAN_EYLEM_HOVER_SINIFI =
  'before:pointer-events-none before:absolute before:inset-0 before:bg-natural-cream/30 before:opacity-0 group-hover:before:opacity-100';

export function EvrakMatrisi({
  rows,
  filteredRows,
  filters,
  onSearchChange,
  onFiltersChange,
  orgId,
  orgAdi,
  kampusEtiketi,
  onFormuHazirla,
}: EvrakMatrisiProps) {
  const [expandedChildId, setExpandedChildId] = useState<string | null>(null);
  const [noticeRow, setNoticeRow] = useState<DocumentMatrixRow | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  // G93-C-2 — VeriTablosu BURADA KULLANILMAZ (bkz. dosya sonu EvrakKarti
  // yorumu): masaüstü sticky "Eylemler" sütunu ve `evrak-matrisi-kaydirma`
  // sarmalayıcısı documents.test.tsx'in kesin sınıf/testid assert'lerine
  // bağlı — kanca doğrudan burada tüketilir.
  const kartGorunumu = useKartGorunumu();

  // Kolon kümesi — org'un TEK aktif kataloğundan (Görev 4 sözleşmesi: her
  // satır AYNI `belgeler` kümesini, `sira`ya göre sıralı taşır) türetilir.
  // `rows` (filtrelenmemiş TAM roster) boşsa bu bileşen zaten mount EDİLMEZ
  // (routes/documents/index.tsx'in "rows.length===0" boş-durum dalı).
  const kolonlar: DocumentBelgeHucresi[] = rows[0]?.belgeler ?? [];

  // Sınıf seçenekleri — TAM roster'daki (rows) benzersiz classId/sinif
  // çiftleri, sınıf adına göre Türkçe sıralı (K-G45-9). `rows.filter` yerine
  // `Map` kullanımı: aynı sınıftaki N öğrenci N kez DEĞİL, bir kez listelenir.
  const siniflar: { classId: string; sinif: string }[] = (() => {
    const map = new Map<string, string>();
    for (const row of rows) {
      if (row.classId && row.sinif && !map.has(row.classId)) map.set(row.classId, row.sinif);
    }
    return [...map.entries()]
      .map(([classId, sinif]) => ({ classId, sinif }))
      .sort((a, b) => a.sinif.localeCompare(b.sinif, 'tr'));
  })();

  // G59 Görev A2 (D1a) — birikimli liste. Sıfırlama nesne kimliğine DEĞİL değer
  // anahtarına bağlı: rotanın URL yazımı (debounce sonrası setSearchParams) AYNI
  // değerlerle yeni bir `filters` nesnesi üretebilir; hücre toggle'ı ise `rows`u
  // değiştirir, `filters`ı değil — o durumda gösterim KORUNUR.
  const filtreAnahtari = `${filters.search}|${filters.docType ?? ''}|${filters.compliance}|${filters.classId ?? ''}`;
  const [gosterilen, setGosterilen] = useState(SAYFA_BOYUTU);
  useEffect(() => {
    setGosterilen(SAYFA_BOYUTU);
  }, [filtreAnahtari]);
  const gorunenSatirlar = filteredRows.slice(0, gosterilen);
  const kalan = filteredRows.length - gorunenSatirlar.length;

  return (
    <>
      {/* G93-E (Görev B2) — `print:hidden` yerine `data-print-govde`: bu
          Card ekran içeriğidir, yazdırma alanı (`data-print-area`) mount
          olunca print.css `:has` kuralı gizler; alan yokken (düz Ctrl+P)
          ekran görünümü basılır. Arama/filtre çubuğu ise araç şeridi —
          alan olsun olmasın yazdırmada HER ZAMAN gizli (`data-print-hidden`). */}
      <Card className="flex flex-col gap-0 overflow-hidden" data-print-govde data-testid="evrak-matrisi">
        <div
          data-print-hidden
          className="flex flex-col gap-3 border-b border-natural-border-subtle p-5 sm:flex-row sm:items-end sm:justify-between"
        >
          <div className="flex w-full flex-col gap-1 sm:w-auto">
            <Label htmlFor="evrak-arama">{DOCUMENTS_METIN.filtre.aramaEtiket}</Label>
            <Input
              id="evrak-arama"
              value={filters.search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={DOCUMENTS_METIN.filtre.aramaYerTutucu}
              className="w-full sm:w-64"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-end">
            <div className="flex flex-col gap-1">
              <Label htmlFor="evrak-belge-filtre">{DOCUMENTS_METIN.filtre.belgeEtiket}</Label>
              <Select
                value={filters.docType ?? BELGE_TUMU}
                onValueChange={(v) => onFiltersChange({ ...filters, docType: v === BELGE_TUMU ? null : v })}
              >
                <SelectTrigger
                  id="evrak-belge-filtre"
                  aria-label={DOCUMENTS_METIN.filtre.belgeEtiket}
                  className="w-full truncate sm:w-48"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={BELGE_TUMU}>{DOCUMENTS_METIN.filtre.belgeTumu}</SelectItem>
                  {kolonlar.map((k) => (
                    <SelectItem key={k.docType} value={k.docType}>
                      {DOCUMENTS_METIN.filtre.belgeEksik(k.kisaEtiket)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="evrak-durum-filtre">{DOCUMENTS_METIN.filtre.durumEtiket}</Label>
              <Select
                value={filters.compliance}
                onValueChange={(v) => onFiltersChange({ ...filters, compliance: v as DocumentComplianceFilter })}
              >
                <SelectTrigger id="evrak-durum-filtre" aria-label={DOCUMENTS_METIN.filtre.durumEtiket} className="w-full sm:w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tumu">{DOCUMENTS_METIN.filtre.durumTumu}</SelectItem>
                  <SelectItem value="tam">{DOCUMENTS_METIN.filtre.durumTam}</SelectItem>
                  <SelectItem value="eksik">{DOCUMENTS_METIN.filtre.durumEksik}</SelectItem>
                  <SelectItem value="geciken">{DOCUMENTS_METIN.filtre.durumGeciken}</SelectItem>
                  <SelectItem value="inceleme">{DOCUMENTS_METIN.filtre.durumInceleme}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1">
              <Label htmlFor="evrak-sinif-filtre">{DOCUMENTS_METIN.filtre.sinifEtiket}</Label>
              <Select
                value={filters.classId ?? SINIF_TUMU}
                onValueChange={(v) => onFiltersChange({ ...filters, classId: v === SINIF_TUMU ? null : v })}
              >
                <SelectTrigger
                  id="evrak-sinif-filtre"
                  aria-label={DOCUMENTS_METIN.filtre.sinifEtiket}
                  className="w-full truncate sm:w-48"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SINIF_TUMU}>{DOCUMENTS_METIN.filtre.sinifTumu}</SelectItem>
                  {siniflar.map((s) => (
                    <SelectItem key={s.classId} value={s.classId}>
                      {s.sinif}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1 border-b border-natural-border-subtle bg-natural-cream/40 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-body font-semibold text-natural-text">{DOCUMENTS_METIN.tablo.baslik}</h3>
            <p className="text-caption text-natural-text-muted">{DOCUMENTS_METIN.tablo.aciklama}</p>
          </div>
          <span className="w-fit rounded-lg border border-natural-border-subtle bg-natural-surface-raised px-2 py-0.5 text-caption font-semibold text-natural-accent">
            {DOCUMENTS_METIN.tablo.listelenen(filteredRows.length, rows.length)}
          </span>
        </div>

        {filteredRows.length === 0 ? (
          <p className="p-12 text-center text-body text-natural-text-muted">{DOCUMENTS_METIN.tablo.kayitBulunamadi}</p>
        ) : (
          <>
            {kartGorunumu ? (
              <div role="list" aria-label={DOCUMENTS_METIN.tablo.baslik} className="flex flex-col gap-3 p-4">
                {gorunenSatirlar.map((row) => (
                  <EvrakKarti
                    key={row.childId}
                    row={row}
                    orgId={orgId}
                    expanded={expandedChildId === row.childId}
                    onToggleExpand={() => setExpandedChildId((current) => (current === row.childId ? null : row.childId))}
                    onTebligHazirla={() => {
                      setNoticeRow(row);
                      setModalOpen(true);
                    }}
                    onFormuHazirla={onFormuHazirla}
                  />
                ))}
              </div>
            ) : (
              // G59 C-1 — koşulsuz boş hücrenin sr-only span'ı position:absolute'tur; kap konumlandırılmazsa containing block sayfa olur ve span 375 px'te gövdeyi yatay kaydırır (docs/audit/59 §4).
              <div data-testid="evrak-matrisi-kaydirma" className="relative overflow-x-auto">
                <table className="w-full border-collapse text-left text-caption">
                  <thead>
                    <tr className="border-b border-natural-border-subtle bg-natural-cream text-caption font-semibold text-natural-text-muted">
                      {/* G93-E (Görev B2) — scope="col" süpürmesi. */}
                      <th scope="col" className="px-4 py-3 font-semibold">{DOCUMENTS_METIN.tablo.kolonOgrenci}</th>
                      {kolonlar.map((k) => (
                        <th
                          key={k.docType}
                          scope="col"
                          className="cursor-help whitespace-normal px-1 py-3 text-center font-semibold"
                          title={k.aciklama ? `${k.etiket} — ${k.aciklama}` : k.etiket}
                        >
                          {k.kisaEtiket}
                        </th>
                      ))}
                      <th scope="col" className={cn(YAPISKAN_EYLEM_SINIFI, 'bg-natural-cream px-4 py-3 text-center font-semibold')}>
                        {DOCUMENTS_METIN.tablo.kolonEylemler}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {gorunenSatirlar.map((row) => (
                      <EvrakSatiri
                        key={row.childId}
                        row={row}
                        orgId={orgId}
                        expanded={expandedChildId === row.childId}
                        onToggleExpand={() => setExpandedChildId((current) => (current === row.childId ? null : row.childId))}
                        onTebligHazirla={() => {
                          setNoticeRow(row);
                          setModalOpen(true);
                        }}
                        onFormuHazirla={onFormuHazirla}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {kalan > 0 ? (
              <div className="flex flex-col items-center gap-2 border-t border-natural-border-subtle p-4 sm:flex-row sm:justify-center sm:gap-4">
                <span className="text-caption text-natural-text-muted">
                  {DOCUMENTS_METIN.tablo.gosterilen(gorunenSatirlar.length, filteredRows.length)}
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => setGosterilen((mevcut) => mevcut + SAYFA_BOYUTU)}
                >
                  {DOCUMENTS_METIN.tablo.dahaFazla(Math.min(kalan, SAYFA_BOYUTU))}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </Card>

      <TebligatModal
        open={modalOpen}
        onOpenChange={(next) => {
          setModalOpen(next);
          if (!next) setNoticeRow(null);
        }}
        row={noticeRow}
        orgAdi={orgAdi}
        orgId={orgId}
        kampusEtiketi={kampusEtiketi}
      />
    </>
  );
}

interface EvrakSatiriProps {
  row: DocumentMatrixRow;
  orgId: string;
  expanded: boolean;
  onToggleExpand: () => void;
  onTebligHazirla: () => void;
  onFormuHazirla?: (childId: string, docType: string) => void;
}

function EvrakSatiri({
  row,
  orgId,
  expanded,
  onToggleExpand,
  onTebligHazirla,
  onFormuHazirla,
}: EvrakSatiriProps) {
  const isim = `${row.ad} ${row.soyad}`;
  const compliant = row.eksikSayisi === 0;

  return (
    <>
      <tr className="group border-b border-natural-border-subtle last:border-b-0 hover:bg-natural-cream/30">
        <td className="px-4 py-3">
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="md"
              onClick={onToggleExpand}
              aria-expanded={expanded}
              aria-label={expanded ? DOCUMENTS_METIN.tablo.genisletKapat(isim) : DOCUMENTS_METIN.tablo.genisletAc(isim)}
            >
              {expanded ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
            </Button>
            <div className="flex flex-col gap-0.5">
              <span className="flex items-center gap-1.5 font-semibold text-natural-text" data-testid="evrak-satir-isim">
                {isim}
                {compliant ? (
                  <span title={DOCUMENTS_METIN.tablo.tumuTamamTitle}>
                    <CheckCircle2 size={13} className="text-semantic-success" aria-hidden />
                  </span>
                ) : (
                  <span title={DOCUMENTS_METIN.tablo.eksikSayisiTitle(row.eksikSayisi)}>
                    <AlertTriangle size={13} className="text-semantic-warning" aria-hidden />
                  </span>
                )}
              </span>
              {row.guardianName ? (
                <span className="text-caption text-natural-text-muted">
                  {DOCUMENTS_METIN.tablo.veliEtiketi} {row.guardianName}
                </span>
              ) : null}
            </div>
          </div>
        </td>

        {row.belgeler.map((belge) => (
          <EvrakHucre
            key={belge.docType}
            row={row}
            orgId={orgId}
            belge={belge}
            isim={isim}
            onFormuHazirla={onFormuHazirla}
          />
        ))}

        <td
          data-testid="evrak-eylem-hucre"
          className={cn(YAPISKAN_EYLEM_SINIFI, YAPISKAN_EYLEM_HOVER_SINIFI, 'bg-natural-surface-raised px-4 py-3 text-center')}
        >
          <div className="relative">
            {compliant ? (
              <Badge tone="success">{DOCUMENTS_METIN.tablo.eksiksizRozet}</Badge>
            ) : (
              <Button type="button" variant="secondary" size="md" onClick={onTebligHazirla}>
                <Mail size={12} aria-hidden /> {DOCUMENTS_METIN.tablo.tebligHazirla}
              </Button>
            )}
          </div>
        </td>
      </tr>

      {expanded ? (
        <tr className="bg-natural-cream/30">
          <td colSpan={row.belgeler.length + 2} className="border-b border-t border-natural-border-subtle p-4">
            <EvrakSatirDetay row={row} orgId={orgId} isim={isim} />
          </td>
        </tr>
      ) : null}
    </>
  );
}

interface EvrakHucreProps {
  row: DocumentMatrixRow;
  orgId: string;
  belge: DocumentBelgeHucresi;
  isim: string;
  onFormuHazirla?: (childId: string, docType: string) => void;
  // G93-C-2 — 'hucre' (varsayılan) masaüstü <td>; çıktısı BYTE-AYNI kalır.
  // 'cip' EvrakKarti'nin (mobil) belge çipi: AYNI düğme/menü, <td> sarmalı
  // YOK.
  gorunum?: 'hucre' | 'cip';
}

interface ToggleContext {
  previous: DocumentMatrix | undefined;
}

// Durum → simge eşlemesi (spec §7, brief tablosu AYNEN) — `geciken=true`
// iken bu eşleme KULLANILMAZ, AlertTriangle/danger her zaman ÖNCELİKLİDİR
// (bkz. aşağıdaki `ikon`/`tone` hesaplaması). Yalnız RENKLE ayrım YASAK
// (spec §7 erişilebilirlik maddesi) — dört durum + gecikmiş hâl BEŞ farklı
// simgeyle ayırt edilir.
const DURUM_IKON: Record<DocumentDurum, LucideIcon> = {
  bekleniyor: Circle,
  teslim_edildi: Check,
  onaylandi: CheckCheck,
  duzeltme_istendi: RotateCcw,
};

// Badge'in kendi TONE_CLASSES'ı (badge.tsx) dışa AÇILMAZ — hücre burada bir
// <Badge> DEĞİL, tıklanabilir dairesel bir simge düğmesi (eski ikili
// toggle'ın AYNI görsel dili, dört tona genişletildi); bu yüzden AYNI beş
// semantic token çiftinin yerel bir kopyası tutulur (Badge'in `TONE_CLASSES`'ı
// İLE AYNI token'lar — bkz. components/ui/badge.tsx).
const TONE_HUCRE_SINIFLARI: Record<BadgeTone, string> = {
  neutral: 'bg-semantic-neutral-bg text-semantic-neutral hover:bg-semantic-neutral-bg',
  info: 'bg-semantic-info-bg text-semantic-info-text hover:bg-semantic-info-bg',
  success: 'bg-semantic-success-bg text-semantic-success hover:bg-semantic-success-bg',
  warning: 'bg-semantic-warning-bg text-semantic-warning hover:bg-semantic-warning-bg',
  danger: 'bg-semantic-danger-bg text-semantic-danger hover:bg-semantic-danger-bg',
};

function EvrakHucre({
  row,
  orgId,
  belge,
  isim,
  onFormuHazirla,
  gorunum = 'hucre',
}: EvrakHucreProps) {
  const queryClient = useQueryClient();
  const { activeLocationId } = useLocations();
  const queryKey = documentKeys.matrix(orgId, kampusAnahtari(activeLocationId));

  // ⚠ HOOK SIRASI (Faz 1'in son bulgusu, Görev 1'in rules-of-hooks bekçisi
  // artık bunu KIRMIZI düşürür) — `useMutation` KOŞULSUZ çağrılmalı;
  // `gerekli=false` erken dönüşü hook'lardan SONRA durur (aşağıda). Mount
  // edilmiş bir hücrenin `gerekli`si false→true dönerse (special_education
  // sonradan işaretlenir ya da /settings/kayit/evrak katalog kuralı değişip matris
  // refetch edilirse) hook sırası SABİT kalmalı — aksi halde React bileşeni
  // tanımsız duruma sokar.
  const mutation = useMutation<void, Error, BelgeDurumInput, ToggleContext>({
    mutationFn: (girdi) => setChildDocument(orgId, row.childId, girdi),
    onMutate: async (girdi) => {
      await queryClient.cancelQueries({ queryKey });
      // ÖNEMLİ — routes/documents/index.tsx'in useQuery'si `DocumentMatrix`
      // ({satirlar, ozet}) döner, ÇIPLAK bir dizi DEĞİL.
      const previous = queryClient.getQueryData<DocumentMatrix>(queryKey);
      const tamamlandi = girdi.durum === 'teslim_edildi' || girdi.durum === 'onaylandi';
      queryClient.setQueryData<DocumentMatrix>(queryKey, (mevcut) =>
        mevcut
          ? {
              ...mevcut,
              satirlar: mevcut.satirlar.map((satir: DocumentMatrixRow) =>
                satir.childId === row.childId
                  ? {
                      ...satir,
                      belgeler: satir.belgeler.map((b) =>
                        b.docType === belge.docType
                          ? {
                              ...b,
                              durum: girdi.durum,
                              notMetni: girdi.notMetni ?? null,
                              eksik: !tamamlandi,
                              // ⚠ `yenilenmeli` bayrağına DOKUNULMAZ — istemcide
                              // hesaplanamaz (yıllık yenileme kuralı SQL'de
                              // `aktif_egitim_yili()` ile belirlenir); onSettled'ın
                              // invalidate'i gerçek değeri geri getirir.
                              geciken: !tamamlandi && b.geciken,
                            }
                          : b,
                      ),
                    }
                  : satir,
              ),
            }
          : mevcut,
      );
      return { previous };
    },
    onError: (error, _girdi, context) => {
      if (context) queryClient.setQueryData(queryKey, context.previous);
      toast.error(mapDocumentsError(error));
    },
    // P3 kontrolör kararı — yalnız `matrix` DEĞİL, `documentKeys.all(orgId)`
    // ÖNEKİNİ invalidate eder: Görev 10 çocuk detayına eklenecek Evraklar
    // sekmesi `documentKeys.compliance`'ı okuyacak; yalnız matrix invalidate
    // edilirse personel /documents'ta bir belgeyi onayladıktan sonra çocuk
    // detayına geçince ESKİ sayıyı görür. `all` = ['org', orgId, 'documents']
    // her iki anahtarın da öneki olduğundan TanStack önek eşleşmesiyle
    // ikisini de tazeler; yalnız AKTİF sorgular yeniden çekilir (ölçülebilir
    // maliyet yok). I-3 düzeltmesi (final bütün-dal incelemesi) — AYNI
    // gerekçeyle evrak-yukleme-widget.tsx'in onSuccess'i de `matrix(orgId)`
    // yerine `all(orgId)`'a çevrildi (o widget'ın yüklediği dosya da
    // `dosyaVar` alanı üzerinden ikisine BİRDEN yansır).
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: documentKeys.all(orgId) });
    },
  });

  // I2 inceleme düzeltmesi (final bütün-dal incelemesi) + G45 Faz 2 Görev 7
  // — `gerekli=false` hücreler (örn. özel eğitimi OLMAYAN bir çocukta koşullu
  // RAM raporu) toggle/menü BUTONU DEĞİL, nötr/devre dışı bir hücre olarak
  // çizilir (spec §6.1). Filtreleme (satırı ATLAMA) burada UYGULANAMAZ:
  // matris satır başına AYNI kolon kümesini paylaşır (kolon başlıkları
  // rows[0]'dan türetilir, bkz. EvrakMatrisi) — bir satırda hücre atlanırsa
  // kolon hizası bozulur. Koşulsuz boş hücre `aria-hidden` DEĞİL (spec §7
  // erişilebilirlik maddesi) — tire GÖRSEL olarak `aria-hidden`, sr-only
  // sabit metin ekran okuyucuya "Bu çocuk için istenmiyor" der. Bu kontrol
  // yukarıdaki hook'lardan (useMutation) SONRA durur — hook-sırası düzeltmesi
  // (yukarıdaki not) gereği.
  if (!belge.gerekli) {
    // 'cip' modunda gerekmeyen belge HİÇ ÇİP ÜRETMEZ (mobil kartta sabit-
    // kolon hizası zorunluluğu yok — plan §4).
    if (gorunum === 'cip') return null;
    return (
      <td className="px-1 py-3 text-center">
        <span className="mx-auto flex size-7 items-center justify-center text-natural-text-muted" aria-hidden>
          —
        </span>
        <span className="sr-only">{DOCUMENTS_METIN.tablo.gerekliDegilSrOnly}</span>
      </td>
    );
  }

  const durumEtiketi = BELGE_DURUM_ETIKETLERI[belge.durum];
  const gecikmeGun = belge.geciken && belge.sonTarih ? gecikmeGunSayisi(belge.sonTarih) : null;
  const tone: BadgeTone = belge.geciken ? 'danger' : BELGE_DURUM_TONE[belge.durum];
  const Ikon = belge.geciken ? AlertTriangle : DURUM_IKON[belge.durum];
  const erisilebilirAd = DOCUMENTS_METIN.tablo.hucreEtiket(isim, belge.kisaEtiket, durumEtiketi, gecikmeGun);

  // Kontrolör kararı (düzeltme turu 1) — hücreye tıklama artık DÖRT durumun
  // hepsinde AYNI kaba "diğerine ⇄ bekleniyor" mantığını İZLEMEZ: bu, onaylı
  // bir belgenin yanlış tıklamayla (menü/onay GEREKMEDEN) onaysızlaşmasına
  // yol açıyordu — sessiz bir veri bozulması. Yeni durum makinesi:
  //   bekleniyor        → tıklama → teslim_edildi
  //   teslim_edildi     → tıklama → bekleniyor
  //   duzeltme_istendi  → tıklama → teslim_edildi (veli düzeltilmiş belgeyi
  //                                  getirdi — doğal yol, gerekçe SIFIRLANIR)
  //   onaylandi         → tıklama ETKİSİZ (hem `disabled` hem bu erken dönüş
  //                        — savunma iki katmanlı); geri dönüş İÇİN menüde
  //                        bilinçli bir "Onayı kaldır" eylemi GEREKİR.
  function handleToggle() {
    if (belge.durum === 'onaylandi') return;
    const next: DocumentDurum = belge.durum === 'teslim_edildi' ? 'bekleniyor' : 'teslim_edildi';
    mutation.mutate({ docType: belge.docType, durum: next });
  }

  const onaylandi = belge.durum === 'onaylandi';

  // 'hucre' VE 'cip' modu AYNI düğme+menü çiftini paylaşır — çıktı yalnız
  // dış sarmalayıcıda (td vs. çip div'i) farklılaşır.
  const dugmeVeMenu = (
    <>
      <Button
        type="button"
        variant="ghost"
        size="md"
        disabled={onaylandi}
        onClick={handleToggle}
        aria-label={erisilebilirAd}
        title={erisilebilirAd}
        className={cn('size-11 shrink-0 rounded-full p-0', TONE_HUCRE_SINIFLARI[tone])}
      >
        <Ikon size={16} strokeWidth={2.5} aria-hidden />
      </Button>
      <EvrakHucreMenu
        isim={isim}
        orgId={orgId}
        childId={row.childId}
        belge={belge}
        onOnayla={() => mutation.mutate({ docType: belge.docType, durum: 'onaylandi' })}
        onDuzeltmeIste={(notMetni) =>
          mutation.mutate({ docType: belge.docType, durum: 'duzeltme_istendi', notMetni })
        }
        onOnayiKaldir={() => mutation.mutate({ docType: belge.docType, durum: 'teslim_edildi' })}
        onFormuHazirla={
          onFormuHazirla && kayitFormuSluguMu(belge.docType)
            ? () => onFormuHazirla(row.childId, belge.docType)
            : undefined
        }
      />
    </>
  );

  if (gorunum === 'cip') {
    return (
      <div className="flex items-center gap-1 rounded-full border border-natural-border-subtle bg-natural-surface-raised py-0.5 pl-0.5 pr-2">
        {dugmeVeMenu}
        <span className="text-caption text-natural-text">{belge.kisaEtiket}</span>
      </div>
    );
  }

  return (
    <td className="px-1 py-3">
      <div className="mx-auto flex w-fit items-center gap-1">{dugmeVeMenu}</div>
    </td>
  );
}

// EvrakKarti — G93-C-2 (Görev C-2 madde 4). `EvrakSatiri`nin mobil karşılığı
// (`useKartGorunumu` true iken `EvrakMatrisi` bunu render eder). VeriTablosu/
// VeriKarti BİLEREK KULLANILMAZ (dosya başındaki `kartGorunumu` yorumuna
// bkz.) — sabit-genişlikli sütunlar yerine belge çipleri `flex-wrap` akar.
function EvrakKarti({
  row,
  orgId,
  expanded,
  onToggleExpand,
  onTebligHazirla,
  onFormuHazirla,
}: EvrakSatiriProps) {
  const isim = `${row.ad} ${row.soyad}`;
  const compliant = row.eksikSayisi === 0;

  return (
    <Card role="listitem" aria-label={isim} data-testid="evrak-karti" className="flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={onToggleExpand}
            aria-expanded={expanded}
            aria-label={expanded ? DOCUMENTS_METIN.tablo.genisletKapat(isim) : DOCUMENTS_METIN.tablo.genisletAc(isim)}
          >
            {expanded ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
          </Button>
          <span className="flex items-center gap-1.5 font-semibold text-natural-text" data-testid="evrak-satir-isim">
            {isim}
            {compliant ? (
              <span title={DOCUMENTS_METIN.tablo.tumuTamamTitle}>
                <CheckCircle2 size={13} className="text-semantic-success" aria-hidden />
              </span>
            ) : (
              <span title={DOCUMENTS_METIN.tablo.eksikSayisiTitle(row.eksikSayisi)}>
                <AlertTriangle size={13} className="text-semantic-warning" aria-hidden />
              </span>
            )}
          </span>
        </div>
        {row.guardianName ? (
          <span className="text-caption text-natural-text-muted">
            {DOCUMENTS_METIN.tablo.veliEtiketi} {row.guardianName}
          </span>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        {row.belgeler.map((belge) => (
          <EvrakHucre
            key={belge.docType}
            row={row}
            orgId={orgId}
            belge={belge}
            isim={isim}
            onFormuHazirla={onFormuHazirla}
            gorunum="cip"
          />
        ))}
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        {compliant ? (
          <Badge tone="success">{DOCUMENTS_METIN.tablo.eksiksizRozet}</Badge>
        ) : (
          <Button type="button" variant="secondary" size="md" onClick={onTebligHazirla}>
            <Mail size={12} aria-hidden /> {DOCUMENTS_METIN.tablo.tebligHazirla}
          </Button>
        )}
      </div>

      {expanded ? <EvrakSatirDetay row={row} orgId={orgId} isim={isim} /> : null}
    </Card>
  );
}

// EvrakYuklemeWidget — G45 Faz 2 Görev 7 düzeltme turu 1 (Minor #2):
// `features/documents/components/evrak-yukleme-widget.tsx`'e TAŞINDI (dairesel
// import düzeltmesi — bu dosyanın başındaki yorum bloğuna bakın). Burada
// ARTIK TANIMLI DEĞİL; `evrak-satir-detay.tsx` yeni konumundan import eder.
