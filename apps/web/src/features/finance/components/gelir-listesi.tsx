import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { HandCoins, MoreHorizontal } from 'lucide-react';
import { formatTutar } from '@shared/fees';
import { INCOME_CATEGORIES, DOCUMENT_TYPES, type FinanceItem } from '@shared/finance';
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
import { financeKeys, deleteIncome, kalemEtiketi, signFinanceFileView, type IncomeRow } from '../api';
import { BOS_FILTRE, defterFiltrele, toplamTutar, type DefterFiltresi } from '../filtre';
import { FINANCE_METIN, INCOME_CATEGORY_ACCENT_CLASSES, mapFinanceError } from '../messages';
import { KampusRozeti } from '../../../routes/classes';
import { DefterFiltre } from './defter-filtre';

const GRUP_ETIKET = new Map(INCOME_CATEGORIES.map((grup) => [grup.slug, grup.etiket]));
const BELGE_TUR_ETIKET = new Map(DOCUMENT_TYPES.map((tur) => [tur.slug, tur.etiket]));
const BELGE_ROZET_SINIF = 'inline-flex min-h-6 items-center rounded-lg px-2 py-0.5 text-caption font-semibold bg-natural-cream text-natural-text-secondary';
const BOS_KALEMLER: ReadonlyArray<FinanceItem> = [];

// features/finance/components/gelir-listesi.tsx — G30 Faz 5/A Adım 2:
// "Diğer Gelir Kayıtları" (gider-listesi.tsx İKİZİ — aynı kalem/grup accent-
// pill + tarih + açıklama + tutar, silme ConfirmDialog ile).
//
// G99: gelir defteri de gider defteri kadar eksiksizdir — başlıkta SÜZÜLEN
// kümenin "N kayıt · ₺ toplam" sayacı, süzgeç çubuğu (DefterFiltre), kalem pili
// + grup adı, tür · no rozeti, belge dosyası düğmesi (imzalı adres yeni sekmede
// açılır), karşı taraf ve Düzenle / Kopyala / Sil menüsü. Gider listesinden
// BİLİNÇLİ FARK tek noktadadır: gelirde belge türü ve numarası tabloda BAŞTAN
// NOT NULL (K-A2) olduğundan "Belge bilgisi yok" dalı hiç OLUŞMAZ, tür · no
// rozeti her satırda görünür (eski "belge sütunu yok" notu G99 ile kalktı;
// rozet metni gider tarafındaki liste.belge.ozet biçimini paylaşır).
export interface GelirListesiProps {
  orgId: string;
  incomes: IncomeRow[];
  // G20 Faz 5A kampüs pill'i İLE AYNI kalıp (gider-listesi.tsx'ten).
  kampusGorunur?: boolean;
  kampusAdi?: Map<string, string>;
  // G93-F-2 — boş durum eylemi; verilmezse düğme render EDİLMEZ. Route
  // (routes/finance/analytics.tsx) bunu Sheet açan state setter'ına bağlar.
  onGelirEkle?: () => void;
  // G99 — gider-listesi.tsx İLE AYNI dört isteğe bağlı prop grubu: kalem
  // kataloğu, satır menüsü geri çağrıları ve (denetimli ya da iç) süzgeç.
  items?: ReadonlyArray<FinanceItem>;
  onDuzenle?: (row: IncomeRow) => void;
  onKopyala?: (row: IncomeRow) => void;
  filtre?: DefterFiltresi;
  onFiltreChange?: (filtre: DefterFiltresi) => void;
}

// gider-listesi.tsx:BelgeGoruntuleDugmesi İKİZİ: imzalı adres ister ve yeni
// sekmede açar; yükleniyor durumu satır başınadır, hata toast olur.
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

export function GelirListesi({
  orgId,
  incomes,
  kampusGorunur = false,
  kampusAdi,
  onGelirEkle,
  items = BOS_KALEMLER,
  onDuzenle,
  onKopyala,
  filtre,
  onFiltreChange,
}: GelirListesiProps) {
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<IncomeRow | null>(null);
  const [icFiltre, setIcFiltre] = useState<DefterFiltresi>(BOS_FILTRE);
  const { gelirListe } = FINANCE_METIN;

  const etkinFiltre = filtre !== undefined && onFiltreChange !== undefined ? filtre : icFiltre;
  const filtreDegistir = filtre !== undefined && onFiltreChange !== undefined ? onFiltreChange : setIcFiltre;
  const filtrelenmis = defterFiltrele(incomes, etkinFiltre);

  function invalidateListe() {
    void queryClient.invalidateQueries({ queryKey: financeKeys.incomes(orgId) });
    void queryClient.invalidateQueries({ queryKey: ['org', orgId, 'finance', 'summary'] });
  }

  const deleteMutation = useMutation({
    mutationFn: (income: IncomeRow) => deleteIncome(orgId, income.id),
    onSuccess: () => {
      toast.success(gelirListe.silOnay.basarili);
      setDeleteTarget(null);
      invalidateListe();
    },
    onError: (error: unknown) => {
      toast.error(mapFinanceError(error));
      // D3 final-fix kalıbı AYNEN (gider-listesi.tsx İLE AYNI çift assert
      // dersi) — gecersiz_durum = çift-silme denemesi (delete_income'ın
      // ZATEN-SİLİK guard'ı); metin "liste güncellendi" DİYORSA sorgu
      // GERÇEKTEN invalidate edilmeli.
      if (error instanceof Error && error.message.includes('gecersiz_durum')) {
        invalidateListe();
      }
    },
  });

  return (
    <Card data-testid="gelir-listesi-karti">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2 font-display font-bold">
          <HandCoins size={16} aria-hidden className="text-natural-sage" /> {gelirListe.baslik}
        </CardTitle>
        <span className="text-caption font-semibold text-natural-text-secondary">
          {gelirListe.toplamEtiket(filtrelenmis.length, formatTutar(toplamTutar(filtrelenmis)))}
        </span>
      </CardHeader>
      <CardContent>
        <DefterFiltre tur="gelir" items={items} filtre={etkinFiltre} onChange={filtreDegistir} idOneki="gelir" />
        {incomes.length === 0 ? (
          // G93-F-2 — G93-F'nin form-önce geçişinden (4cf3a12d) sonra
          // "Gelir Ekle" formu artık aynı sayfada DEĞİL, ayrı bir Sheet'te
          // (routes/finance/analytics.tsx). Boş durum düğmesi artık DOM'da
          // olmayan bir karta kaydırmaz — route'tan gelen `onGelirEkle`
          // callback'iyle o Sheet'i açar. Callback verilmezse (ör. izinsiz
          // kullanım) düğme HİÇ render EDİLMEZ, ölü düğme kalmaz.
          <EmptyState
            icon={<HandCoins size={28} aria-hidden />}
            title={gelirListe.bos.baslik}
            description={gelirListe.bos.aciklama}
            action={onGelirEkle ? <Button onClick={onGelirEkle}>{FINANCE_METIN.gelirEkle.baslik}</Button> : undefined}
          />
        ) : filtrelenmis.length === 0 ? (
          // G99 — kayıt VAR ama süzgeç hepsini eledi: süzgeci temizleme eylemi.
          <EmptyState
            icon={<HandCoins size={28} aria-hidden />}
            title={gelirListe.bosFiltre.baslik}
            description={gelirListe.bosFiltre.aciklama}
            action={
              <Button variant="secondary" onClick={() => filtreDegistir(BOS_FILTRE)}>
                {gelirListe.filtre.temizle}
              </Button>
            }
          />
        ) : (
          <ul className="flex flex-col gap-2.5">
            {filtrelenmis.map((income) => {
              const grupEtiketi = GRUP_ETIKET.get(income.category) ?? income.category;
              const kalemAdi = kalemEtiketi(items, income.kalem);
              return (
                <li
                  key={income.id}
                  data-testid="gelir-satiri"
                  className="flex flex-col gap-2 rounded-2xl border border-natural-border-subtle p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                >
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {/* Kalem pili grup tonunu taşır (kategori/kimlik etiketi asla
                          semantic tone almaz); kalem etiketi çözülemezse pil grup
                          adını gösterir. */}
                      <span
                        className={cn(
                          'inline-flex min-h-6 items-center rounded-lg px-2 py-0.5 text-caption font-semibold',
                          INCOME_CATEGORY_ACCENT_CLASSES[income.category],
                        )}
                      >
                        {kalemAdi ?? grupEtiketi}
                      </span>
                      <span className="tabular-nums text-caption text-natural-text-muted">
                        {formatTarih(income.incomeDate)}
                      </span>
                      {/* K-A2: gelirde belge türü + numarası NOT NULL — nötr rozet
                          (semantic tone ALMAZ) her satırda görünür. */}
                      <span className={BELGE_ROZET_SINIF}>
                        {FINANCE_METIN.liste.belge.ozet(
                          BELGE_TUR_ETIKET.get(income.documentType) ?? income.documentType,
                          income.documentNo,
                        )}
                      </span>
                      {/* G99 — kayıt başına TEK belge dosyası: varsa görüntüleme
                          düğmesi, yoksa nötr rozet. */}
                      {income.filePath ? (
                        <BelgeGoruntuleDugmesi filePath={income.filePath} />
                      ) : (
                        <span className={BELGE_ROZET_SINIF}>{FINANCE_METIN.belge.yok}</span>
                      )}
                      {kampusGorunur && income.locationId && kampusAdi?.get(income.locationId) ? (
                        <KampusRozeti>{kampusAdi.get(income.locationId) as string}</KampusRozeti>
                      ) : null}
                    </div>
                    {kalemAdi ? <p className="text-caption text-natural-text-muted">{grupEtiketi}</p> : null}
                    <p className="truncate text-body font-semibold text-natural-text">{income.description}</p>
                    {income.counterparty ? (
                      <p className="truncate text-caption text-natural-text-secondary">{income.counterparty}</p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                    <span className="tabular-nums text-body font-semibold text-semantic-success">
                      {formatTutar(income.amount)}
                    </span>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" variant="ghost" size="md" aria-label={gelirListe.eylemAria(income.description)}>
                          <MoreHorizontal size={16} aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {onDuzenle ? (
                          <DropdownMenuItem onSelect={() => onDuzenle(income)}>{gelirListe.duzenle}</DropdownMenuItem>
                        ) : null}
                        {onKopyala ? (
                          <DropdownMenuItem onSelect={() => onKopyala(income)}>{gelirListe.kopyala}</DropdownMenuItem>
                        ) : null}
                        {onDuzenle || onKopyala ? <DropdownMenuSeparator /> : null}
                        <DropdownMenuItem className="text-semantic-danger" onSelect={() => setDeleteTarget(income)}>
                          {gelirListe.sil}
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
        title={gelirListe.silOnay.baslik}
        description={deleteTarget ? gelirListe.silOnay.aciklama(deleteTarget.description) : ''}
        confirmLabel={gelirListe.silOnay.onayla}
        tone="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </Card>
  );
}
