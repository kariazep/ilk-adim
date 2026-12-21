import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MoreHorizontal, Receipt } from 'lucide-react';
import { formatTutar } from '@shared/fees';
import { EXPENSE_CATEGORIES, DOCUMENT_TYPES, type FinanceItem } from '@shared/finance';
import { cn } from '../../../lib/cn';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '../../../components/ui/dropdown-menu';
import { toast } from '../../../components/ui/toast';
import { formatTarih } from '../../children/messages';
import { financeKeys, deleteExpense, kalemEtiketi, signFinanceFileView, type ExpenseRow } from '../api';
import { BOS_FILTRE, defterFiltrele, toplamTutar, type DefterFiltresi } from '../filtre';
import { FINANCE_METIN, EXPENSE_CATEGORY_ACCENT_CLASSES, mapFinanceError } from '../messages';
import { KampusRozeti } from '../../../routes/classes';
import { DefterFiltre } from './defter-filtre';

const GRUP_ETIKET = new Map(EXPENSE_CATEGORIES.map((grup) => [grup.slug, grup.etiket]));
// G30 Faz 5/A Adım 2 — belge sütunu (K-A2).
const BELGE_TUR_ETIKET = new Map(DOCUMENT_TYPES.map((tur) => [tur.slug, tur.etiket]));
const BELGE_ROZET_SINIF = 'inline-flex min-h-6 items-center rounded-lg px-2 py-0.5 text-caption font-semibold bg-natural-cream text-natural-text-secondary';
const BOS_KALEMLER: ReadonlyArray<FinanceItem> = [];

// features/finance/components/gider-listesi.tsx — Dalga 4 (operasyon) Görev
// 10 Adım 2: "Harcama Defteri & Gider Kayıtları" (eski uygulama, silindi — AidatPanel.tsx :1319-1386
// klonu — kalem/grup accent-pill + tarih + açıklama + tutar, silme ConfirmDialog
// ile — kaynağın çıplak `window.confirm`'ünden FARKLI, teknik-mimari.md §10.3
// kalıbı).
//
// G99 (Gelir-Gider muhasebe genişletmesi): kaynakta düzenleme yoktu ve ilk sürüm
// yalnız sil sunuyordu; defter artık bir muhasebe defteridir. Başlıkta SÜZÜLEN
// kümenin "N kayıt · ₺ toplam" sayacı, kart gövdesinde süzgeç çubuğu
// (DefterFiltre), satırda kalem pili (grup tonu) + grup adı, tür · no rozeti,
// belge dosyası düğmesi (imzalı adres yeni sekmede açılır), karşı taraf ve sağda
// tutar + eylem menüsü (Düzenle / Kopyala / Sil) bulunur. Düzenle ve Kopyala
// çağıranın verdiği geri çağrılardır (verilmezse menüde görünmez); silme bu
// bileşenin kendi onay akışıdır. Süzgeç çağıranca denetlenebilir (rota Excel
// defteri aynı süzgeci kullansın diye verir) ya da bileşenin kendi durumudur.
export interface GiderListesiProps {
  orgId: string;
  expenses: ExpenseRow[];
  // G20 Faz 5A — kampüs pill'i. Opsiyonel: yalnız analytics.tsx besliyor,
  // görünürlük kuralı (locations.length > 1 && 'Tüm kampüsler') çağıran
  // route'ta hesaplanır (kampusKolonuGorunur).
  kampusGorunur?: boolean;
  kampusAdi?: Map<string, string>;
  // G93-F-2 — boş durum eylemi; verilmezse düğme render EDİLMEZ. Route
  // (routes/finance/analytics.tsx) bunu Sheet açan state setter'ına bağlar.
  onGiderEkle?: () => void;
  // G99 — kalem kataloğu (pil metni ve süzgeç seçenekleri); verilmezse kalem
  // etiketi çözülemez ve pil grup adını gösterir.
  items?: ReadonlyArray<FinanceItem>;
  // G99 — satır menüsü: verilmeyen eylem menüde GÖRÜNMEZ.
  onDuzenle?: (row: ExpenseRow) => void;
  onKopyala?: (row: ExpenseRow) => void;
  // G99 — süzgeç: ikisi BİRLİKTE verilirse denetimli, aksi hâlde iç durum.
  filtre?: DefterFiltresi;
  onFiltreChange?: (filtre: DefterFiltresi) => void;
}

// Satırdaki belge dosyası düğmesi: imzalı adres ister ve yeni sekmede açar.
// Yükleniyor durumu SATIR başınadır (her düğmenin kendi durumu); hata toast olur.
function BelgeGoruntuleDugmesi({ filePath }: { filePath: string }) {
  const [yukleniyor, setYukleniyor] = useState(false);

  async function goruntule() {
    setYukleniyor(true);
    try {
      const url = await signFinanceFileView(filePath);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      toast.error(mapFinanceError(error));
    } finally {
      setYukleniyor(false);
    }
  }

  return (
    <Button type="button" variant="ghost" size="sm" loading={yukleniyor} onClick={() => void goruntule()}>
      {FINANCE_METIN.belge.goruntule}
    </Button>
  );
}

export function GiderListesi({
  orgId,
  expenses,
  kampusGorunur = false,
  kampusAdi,
  onGiderEkle,
  items = BOS_KALEMLER,
  onDuzenle,
  onKopyala,
  filtre,
  onFiltreChange,
}: GiderListesiProps) {
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<ExpenseRow | null>(null);
  const [icFiltre, setIcFiltre] = useState<DefterFiltresi>(BOS_FILTRE);
  const { liste } = FINANCE_METIN;

  const etkinFiltre = filtre !== undefined && onFiltreChange !== undefined ? filtre : icFiltre;
  const filtreDegistir = filtre !== undefined && onFiltreChange !== undefined ? onFiltreChange : setIcFiltre;
  const filtrelenmis = defterFiltrele(expenses, etkinFiltre);

  function invalidateListe() {
    void queryClient.invalidateQueries({ queryKey: financeKeys.expenses(orgId) });
    void queryClient.invalidateQueries({ queryKey: ['org', orgId, 'finance', 'summary'] });
  }

  const deleteMutation = useMutation({
    mutationFn: (expense: ExpenseRow) => deleteExpense(orgId, expense.id),
    onSuccess: () => {
      toast.success(liste.silOnay.basarili);
      setDeleteTarget(null);
      invalidateListe();
    },
    onError: (error: unknown) => {
      toast.error(mapFinanceError(error));
      // D3 final-fix kalıbı AYNEN (transport/leave İLE AYNI çift assert
      // dersi) — gecersiz_durum = çift-silme denemesi (delete_expense'in
      // ZATEN-SİLİK guard'ı); metin "liste güncellendi" DİYORSA sorgu
      // GERÇEKTEN invalidate edilmeli.
      if (error instanceof Error && error.message.includes('gecersiz_durum')) {
        invalidateListe();
      }
    },
  });

  return (
    <Card data-testid="gider-listesi-karti">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
        {/* G30 Faz 4c (§0.B) — kart başlığı v2 diline geçti. */}
        <CardTitle className="flex items-center gap-2 font-display font-bold">
          <Receipt size={16} aria-hidden className="text-natural-sage" /> {liste.baslik}
        </CardTitle>
        <span className="text-caption font-semibold text-natural-text-secondary">
          {liste.toplamEtiket(filtrelenmis.length, formatTutar(toplamTutar(filtrelenmis)))}
        </span>
      </CardHeader>
      <CardContent>
        <DefterFiltre tur="gider" items={items} filtre={etkinFiltre} onChange={filtreDegistir} idOneki="gider" />
        {expenses.length === 0 ? (
          // G93-F-2 — G93-F'nin form-önce geçişinden (4cf3a12d) sonra
          // "Gider Ekle" formu artık aynı sayfada DEĞİL, ayrı bir Sheet'te
          // (routes/finance/analytics.tsx). Boş durum düğmesi artık DOM'da
          // olmayan bir karta kaydırmaz — route'tan gelen `onGiderEkle`
          // callback'iyle o Sheet'i açar. Callback verilmezse düğme HİÇ
          // render EDİLMEZ, ölü düğme kalmaz.
          <EmptyState
            icon={<Receipt size={28} aria-hidden />}
            title={liste.bos.baslik}
            description={liste.bos.aciklama}
            action={onGiderEkle ? <Button onClick={onGiderEkle}>{FINANCE_METIN.ekle.baslik}</Button> : undefined}
          />
        ) : filtrelenmis.length === 0 ? (
          // G99 — kayıt VAR ama süzgeç hepsini eledi: süzgeci temizleme eylemi.
          <EmptyState
            icon={<Receipt size={28} aria-hidden />}
            title={liste.bosFiltre.baslik}
            description={liste.bosFiltre.aciklama}
            action={
              <Button variant="secondary" onClick={() => filtreDegistir(BOS_FILTRE)}>
                {liste.filtre.temizle}
              </Button>
            }
          />
        ) : (
          <ul className="flex flex-col gap-2.5">
            {filtrelenmis.map((expense) => {
              const grupEtiketi = GRUP_ETIKET.get(expense.category) ?? expense.category;
              const kalemAdi = kalemEtiketi(items, expense.kalem);
              return (
                <li
                  key={expense.id}
                  data-testid="gider-satiri"
                  className="flex flex-col gap-2 rounded-2xl border border-natural-border-subtle p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                >
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Kalem pili grup tonunu taşır (kategori/kimlik etiketi asla
                          semantic tone almaz); kalem etiketi çözülemezse (kalemsiz
                          eski satır ya da katalogda olmayan kalem) pil grup adını
                          gösterir. */}
                      <span
                        className={cn(
                          'inline-flex min-h-6 items-center rounded-lg px-2 py-0.5 text-caption font-semibold',
                          EXPENSE_CATEGORY_ACCENT_CLASSES[expense.category],
                        )}
                      >
                        {kalemAdi ?? grupEtiketi}
                      </span>
                      <span className="tabular-nums text-caption text-natural-text-muted">
                        {formatTarih(expense.expenseDate)}
                      </span>
                      {/* G30 Faz 5/A Adım 2 — belge sütunu + rozet (K-A2): eski
                          (G30-öncesi) satırlarda documentType/documentNo NULL
                          olabilir, uydurma bir değer ÜRETİLMEZ — nötr "Belge
                          bilgisi yok" rozeti gösterilir (semantic tone ALMAZ). */}
                      {expense.documentType && expense.documentNo ? (
                        <span className={BELGE_ROZET_SINIF}>
                          {liste.belge.ozet(BELGE_TUR_ETIKET.get(expense.documentType) ?? expense.documentType, expense.documentNo)}
                        </span>
                      ) : (
                        <span className={BELGE_ROZET_SINIF}>{liste.belge.yok}</span>
                      )}
                      {/* G99 — kayıt başına TEK belge dosyası: varsa görüntüleme
                          düğmesi, yoksa nötr rozet. */}
                      {expense.filePath ? (
                        <BelgeGoruntuleDugmesi filePath={expense.filePath} />
                      ) : (
                        <span className={BELGE_ROZET_SINIF}>{FINANCE_METIN.belge.yok}</span>
                      )}
                      {kampusGorunur && expense.locationId && kampusAdi?.get(expense.locationId) ? (
                        <KampusRozeti>{kampusAdi.get(expense.locationId) as string}</KampusRozeti>
                      ) : null}
                    </div>
                    {kalemAdi ? <p className="text-caption text-natural-text-muted">{grupEtiketi}</p> : null}
                    <p className="truncate text-body font-semibold text-natural-text">{expense.description}</p>
                    {expense.counterparty ? (
                      <p className="truncate text-caption text-natural-text-secondary">{expense.counterparty}</p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                    <span className="tabular-nums text-body font-semibold text-semantic-danger">
                      {formatTutar(expense.amount)}
                    </span>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" variant="ghost" size="md" aria-label={liste.eylemAria(expense.description)}>
                          <MoreHorizontal size={16} aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {onDuzenle ? (
                          <DropdownMenuItem onSelect={() => onDuzenle(expense)}>{liste.duzenle}</DropdownMenuItem>
                        ) : null}
                        {onKopyala ? (
                          <DropdownMenuItem onSelect={() => onKopyala(expense)}>{liste.kopyala}</DropdownMenuItem>
                        ) : null}
                        {onDuzenle || onKopyala ? <DropdownMenuSeparator /> : null}
                        <DropdownMenuItem className="text-semantic-danger" onSelect={() => setDeleteTarget(expense)}>
                          {liste.sil}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={liste.silOnay.baslik}
        description={deleteTarget ? liste.silOnay.aciklama(deleteTarget.description) : ''}
        confirmLabel={liste.silOnay.onayla}
        tone="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </Card>
  );
}
