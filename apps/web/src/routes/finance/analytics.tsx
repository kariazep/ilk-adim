import { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueries, keepPreviousData } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { formatTutar } from '@shared/fees';
import { PageContainer } from '../../components/layout/page-container';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '../../components/ui/sheet';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/card';
import { VeriTablosu, VeriKarti } from '../../components/ui/veri-tablosu';
import { DisaAktarMenusu } from '../../components/ui/disa-aktar-menusu';
import { UI_METIN } from '../../components/ui/messages';
import {
  financeKeys,
  fetchFinanceSummary,
  fetchExpenses,
  fetchIncomes,
  fetchFinanceItems,
  sikKullanilanKalemler,
  sonOnIkiAyAraligi,
  type ExpenseRow,
  type FinansDonemi,
  type IncomeRow,
} from '../../features/finance/api';
import { VARSAYILAN_DONEM, donemAraligi, donemOzeti, type DonemSecimi } from '../../features/finance/donem';
import { BOS_FILTRE, defterFiltrele, type DefterFiltresi } from '../../features/finance/filtre';
import { defterTanimiOlustur } from '../../features/finance/disa-aktarim';
import { FINANCE_METIN } from '../../features/finance/messages';
import { FinansIstatistik } from '../../features/finance/components/finans-istatistik';
import { FinansGrafikler } from '../../features/finance/components/finans-grafikler';
import { DonemSecici } from '../../features/finance/components/donem-secici';
import { GiderFormu } from '../../features/finance/components/gider-formu';
import { GiderListesi } from '../../features/finance/components/gider-listesi';
import { GelirFormu } from '../../features/finance/components/gelir-formu';
import { GelirListesi } from '../../features/finance/components/gelir-listesi';
import { KalemKatalogSheet } from '../../features/finance/components/kalem-katalog-sheet';
import { useCariYil } from '../../features/academic-year/use-cari-yil';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { kampusFiltresi, kampusAnahtari, kampusKolonuGorunur } from '../../features/locations/filter';
import { KampusRozeti } from '../classes';

// routes/finance/analytics.tsx — Aşama 16 Dalga 4 (operasyon) Görev 10:
// /finance/analytics (Gelir-Gider Analizi). AidatPanel.tsx analytics
// sekmesi klonu (4ff0a4c :1061-1387, eski uygulama, silindi) — G9'un expenses şemasını (save_expense/
// delete_expense/get_finance_summary) TÜKETİR.
//
// G99 (Gelir-Gider muhasebe genişletmesi): ilk sürümde dönem yalnız "son 12 ay"dı
// (kaynakta dönem seçici yoktu); artık başlıkta DÖNEM SEÇİCİ var (Bu ay · Geçen
// ay · Son 3 ay · Son 12 ay [varsayılan] · Eğitim yılı · Özel aralık,
// features/finance/components/donem-secici.tsx). Aralık saf yardımcı
// donemAraligi'ndan (features/finance/donem.ts) gelir; özet, grafikler, kampüs
// kırılımı ve iki defter AYNI aralığı kullanır. Dönem değişince eski veri
// ekranda kalır (placeholderData: keepPreviousData — G87 use-analitik.ts
// emsali), sayfa iskelete düşmez. Seçim bileşen durumundadır (URL ya da
// depolama yok). Defter süzgeçleri (grup/kalem/arama) bu rotada tutulur ve
// listelere verilir; başlıktaki "Dışa aktar" menüsü AYNI süzgeçli kümeyi (dönem
// sunucuda, süzgeç istemcide daraltılmış gelir ve gider) dışa aktarır (G109 T17:
// Excel öğesi mevcut iki sayfalı defteri, CSV ve PDF raporu birleşik defter tablosunu
// üretir; features/finance/disa-aktarim.ts), başlıktaki "Kalemler" düğmesi kalem
// kataloğu panelini açar (kalem-katalog-sheet.tsx).
//
// Durumlar (§10.3, fees/index.tsx İLE AYNI kalıp): yükleniyor
// (özet+gider+gelir+kalem kataloğu sorguları TAMAMI çözülene kadar tek iskelet) /
// hata (dördünden biri hata verirse, dördü de yeniden denenir) / içerik (4 stat
// + 3 grafik + iki defter [gelir, gider] + tek form Sheet'i + Kalemler paneli
// Sheet'i — G30 Faz 5/A Adım 2: incomes şemasını [save_income/delete_income] da
// TÜKETİR; G99 Koşu D'de yeni sorgu EKLENMEDİ: panel kalem kataloğunu aynı
// itemsQuery'den alır).
//
// Kalemler paneli ayrı bir Sheet'tir (`kalemPaneliAcik`); ikisi de modal olduğundan
// form Sheet'i ile aynı anda açılmaz.
//
// Form Sheet'i: iki ayrı Sheet yerine TEK Sheet (`formSheet` durumu). "Gelir
// Ekle" / "Gider Ekle" yeni kayıt açar; satır menüsündeki Düzenle ve Kopyala aynı
// formu dolu açar (kayit / kopya). Form başlangıç değerlerini mount anında
// okuduğundan her açılış kendi `key`ini taşır.
type FormSheetDurumu =
  | { tur: 'gider'; kayit?: ExpenseRow; kopya?: ExpenseRow }
  | { tur: 'gelir'; kayit?: IncomeRow; kopya?: IncomeRow };

function sheetBasligi(durum: FormSheetDurumu): string {
  const metin = durum.tur === 'gider' ? FINANCE_METIN.ekle : FINANCE_METIN.gelirEkle;
  if (durum.kayit) return metin.duzenleBaslik;
  if (durum.kopya) return metin.kopyaBaslik;
  return metin.baslik;
}

function formAnahtari(durum: FormSheetDurumu): string {
  const kip = durum.kayit ? `duzenle-${durum.kayit.id}` : durum.kopya ? `kopya-${durum.kopya.id}` : 'yeni';
  return `${durum.tur}-${kip}`;
}

export default function FinanceAnalyticsPage() {
  const { organization } = useOrganization();
  const { locations, activeLocationId } = useLocations();
  // G99 — dönem seçimi + özel aralık (başlangıç değeri "son 12 ay" aralığı),
  // tek form Sheet'i, iki defterin süzgeci ve Kalemler panelinin açık bilgisi.
  // Hepsi erken dönüşlerden ÖNCE (rules-of-hooks).
  const [donemSecim, setDonemSecim] = useState<DonemSecimi>(VARSAYILAN_DONEM);
  const [ozelAralik, setOzelAralik] = useState<FinansDonemi>(() => sonOnIkiAyAraligi());
  const [formSheet, setFormSheet] = useState<FormSheetDurumu | null>(null);
  const [giderFiltre, setGiderFiltre] = useState<DefterFiltresi>(BOS_FILTRE);
  const [gelirFiltre, setGelirFiltre] = useState<DefterFiltresi>(BOS_FILTRE);
  const [kalemPaneliAcik, setKalemPaneliAcik] = useState(false);

  const orgId = organization?.organizationId;
  // G111 D6/D7 — hızlı eylem derin bağlantısı (`/finance/analytics?ekle=gider` ya da `?ekle=gelir`,
  // hizli-eylemler-katalog.ts). Okuyucu routes/staff/index.tsx G93-F-2 `?ekle=1` okuyucusunun
  // kalıbıdır: form açılır ve yalnız kendi anahtarı silinir, aynı anda gelen başka parametreyle
  // yarışmaz. Başka ya da eksik değerde hiçbir şey yapılmaz. Durum erken kurulur; form Sheet'i veri
  // gelince açık render edilir.
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    const ekle = searchParams.get('ekle');
    if (ekle !== 'gider' && ekle !== 'gelir') return;
    setFormSheet({ tur: ekle });
    setSearchParams(
      (prev) => {
        prev.delete('ekle');
        return prev;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams]);
  // Eğitim yılı seçeneği okulun cari yılından türer (G80 K6); diğer seçenekler bugünden.
  const { yil: cariYil } = useCariYil(orgId);
  const aralik = useMemo(
    () => donemAraligi(donemSecim, new Date(), cariYil, ozelAralik),
    [donemSecim, cariYil, ozelAralik],
  );

  // Dönem bağımlı sorgular `keepPreviousData` taşır: dönem değişince yeni veri
  // gelene kadar önceki içerik ekranda kalır (iskelete düşmez).
  const summaryQuery = useQuery({
    queryKey: financeKeys.summary(orgId ?? 'yok', aralik.start, aralik.end, kampusAnahtari(activeLocationId)),
    queryFn: () => fetchFinanceSummary(orgId as string, aralik.start, aralik.end, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId),
    placeholderData: keepPreviousData,
  });

  const expensesQuery = useQuery({
    queryKey: financeKeys.expenses(orgId ?? 'yok', kampusAnahtari(activeLocationId), aralik),
    queryFn: () => fetchExpenses(orgId as string, kampusFiltresi(activeLocationId), aralik),
    enabled: Boolean(orgId),
    placeholderData: keepPreviousData,
  });

  // G30 Faz 5/A Adım 2 — expensesQuery İLE AYNI kalıp (financeKeys.incomes,
  // kampus ve dönem aralığı opsiyonel SON parçalar).
  const incomesQuery = useQuery({
    queryKey: financeKeys.incomes(orgId ?? 'yok', kampusAnahtari(activeLocationId), aralik),
    queryFn: () => fetchIncomes(orgId as string, kampusFiltresi(activeLocationId), aralik),
    enabled: Boolean(orgId),
    placeholderData: keepPreviousData,
  });

  // G99 — okulun kalem kataloğu (pasifler dahil): formlardaki kalem seçici, defter
  // süzgeci ve satırdaki kalem etiketi buradan beslenir. Döneme BAĞLI DEĞİL.
  const itemsQuery = useQuery({
    queryKey: financeKeys.items(orgId ?? 'yok'),
    queryFn: () => fetchFinanceItems(orgId as string),
    enabled: Boolean(orgId),
  });

  // G20 Faz 5B (K3) — "Tüm kampüsler" + çok kampüslü okulda manşetin ALTINDA
  // kampüs-bazlı kırılım: get_finance_summary dönüş şekli DEĞİŞMEDİ, kırılım
  // burada kampüs başına PARALEL çağrılarla (useQueries) kurulur — oran
  // alanları (tahsilat_orani) toplanamaz olduğundan İSTEMCİDE TOPLAMA
  // YAPILMAZ, her satır KENDİ RPC yanıtını gösterir (K3 kararı AYNEN). G99:
  // kırılım da seçili aralığı kullanır.
  const kirilimGorunur = kampusKolonuGorunur(locations, activeLocationId);
  const kirilimQueries = useQueries({
    queries: kirilimGorunur
      ? locations.map((loc) => ({
          queryKey: financeKeys.summary(orgId ?? 'yok', aralik.start, aralik.end, loc.id),
          queryFn: () => fetchFinanceSummary(orgId as string, aralik.start, aralik.end, loc.id),
          enabled: Boolean(orgId),
          placeholderData: keepPreviousData,
        }))
      : [],
  });

  if (summaryQuery.isPending || expensesQuery.isPending || incomesQuery.isPending || itemsQuery.isPending) {
    return (
      <PageContainer title={FINANCE_METIN.sayfa.baslik}>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (summaryQuery.isError || expensesQuery.isError || incomesQuery.isError || itemsQuery.isError) {
    return (
      <PageContainer title={FINANCE_METIN.sayfa.baslik}>
        <EmptyState
          title={FINANCE_METIN.hata.baslik}
          description={FINANCE_METIN.hata.aciklama}
          action={
            <Button
              onClick={() => {
                void summaryQuery.refetch();
                void expensesQuery.refetch();
                void incomesQuery.refetch();
                void itemsQuery.refetch();
              }}
            >
              {FINANCE_METIN.hata.tekrarDene}
            </Button>
          }
        />
      </PageContainer>
    );
  }

  const summary = summaryQuery.data;
  const expenses = expensesQuery.data;
  const incomes = incomesQuery.data;
  const items = itemsQuery.data;
  const kampusGorunur = kampusKolonuGorunur(locations, activeLocationId);
  const kampusAdi = new Map(locations.map((l) => [l.id, l.name]));
  // G99 Koşu D — Excel defterinin kampüs başlığı (G109 T17: "Dışa aktar" menüsünün rapor
  // başlığını da besler): seçili tek kampüsün adı; "Tüm kampüsler" seçiliyse
  // (kampusFiltresi undefined döner) ya da ad çözülemezse ortak etiket. Tüm
  // kampüs karşılaştırması burada yazılmaz (features/locations/filter.ts tek kaynak).
  const seciliKampus = kampusFiltresi(activeLocationId);
  const excelKampusAdi =
    seciliKampus === undefined
      ? FINANCE_METIN.excel.tumKampusler
      : (kampusAdi.get(seciliKampus) ?? FINANCE_METIN.excel.tumKampusler);
  // G109 T17 — "Dışa aktar" menüsünün tanımı: ekrandaki (dönem sunucuda, defter süzgeci
  // istemcide daraltılmış) gelir ve gider kümeleri. Tanıma DİZE olan `excelKampusAdi` verilir
  // (yukarıdaki `kampusAdi` bir Map'tir). Süzülmüş küme boşken menü kilitlidir (tetikte
  // disabled); tanım yine kurulur. İki defterin süzgeç durumları (`gelirFiltre`, `giderFiltre`)
  // rapor başlığındaki süzgeç özetini (K-G109-10) ve Excel defterinin dördüncü başlık satırını da
  // besler (K-G109-15).
  const defterGelirleri = defterFiltrele(incomes, gelirFiltre);
  const defterGiderleri = defterFiltrele(expenses, giderFiltre);
  const disaAktarimTanimi = defterTanimiOlustur({
    okulAdi: organization?.organization.name ?? '',
    logoUrl: organization?.organization.logoUrl ?? null,
    donemOzeti: donemOzeti(aralik),
    kampusAdi: excelKampusAdi,
    start: aralik.start,
    end: aralik.end,
    incomes: defterGelirleri,
    expenses: defterGiderleri,
    items,
    gelirFiltre,
    giderFiltre,
  });
  const { kirilim } = FINANCE_METIN;
  const kirilimYukleniyor = kirilimGorunur && kirilimQueries.some((q) => q.isPending);
  const kirilimHata = kirilimGorunur && !kirilimYukleniyor && kirilimQueries.some((q) => q.isError);

  const kirilimBolumu = kirilimGorunur ? (
    <Card data-testid="finans-kirilim-karti">
      <CardHeader>
        {/* G30 Faz 4c (§0.B) — kart başlığı v2 diline geçti. */}
        <CardTitle className="font-display font-bold">{kirilim.baslik}</CardTitle>
        <p className="text-caption text-natural-text-secondary">{kirilim.aciklama}</p>
      </CardHeader>
      <CardContent>
        {kirilimYukleniyor ? (
          <Skeleton className="h-32 w-full" />
        ) : kirilimHata ? (
          <EmptyState
            title={FINANCE_METIN.hata.baslik}
            description={FINANCE_METIN.hata.aciklama}
            action={
              <Button onClick={() => kirilimQueries.forEach((q) => void q.refetch())}>
                {FINANCE_METIN.hata.tekrarDene}
              </Button>
            }
          />
        ) : (
          <VeriTablosu
            etiket={kirilim.baslik}
            kolonlar={[kirilim.kolonlar.kampus, kirilim.kolonlar.gelir, kirilim.kolonlar.gider, kirilim.kolonlar.net, kirilim.kolonlar.oran]}
            kartlar={locations.map((loc, i) => {
              const veri = kirilimQueries[i]?.data;
              if (!veri) return null;
              return (
                <VeriKarti
                  key={loc.id}
                  baslik={<KampusRozeti>{loc.name}</KampusRozeti>}
                  ariaLabel={loc.name}
                  alanlar={[
                    { etiket: kirilim.kolonlar.gelir, deger: <span className="tabular-nums">{formatTutar(veri.toplam_gelir)}</span> },
                    { etiket: kirilim.kolonlar.gider, deger: <span className="tabular-nums">{formatTutar(veri.toplam_gider)}</span> },
                    {
                      etiket: kirilim.kolonlar.net,
                      deger: <span className="font-semibold tabular-nums">{formatTutar(veri.net)}</span>,
                    },
                    { etiket: kirilim.kolonlar.oran, deger: <span className="tabular-nums">{`%${Math.round(veri.tahsilat_orani)}`}</span> },
                  ]}
                />
              );
            })}
          >
            {locations.map((loc, i) => {
              const veri = kirilimQueries[i]?.data;
              if (!veri) return null;
              return (
                <tr key={loc.id} className="border-b border-natural-border-subtle last:border-b-0">
                  <td className="px-4 py-3">
                    <KampusRozeti>{loc.name}</KampusRozeti>
                  </td>
                  <td className="px-4 py-3 text-body text-natural-text">{formatTutar(veri.toplam_gelir)}</td>
                  <td className="px-4 py-3 text-body text-natural-text">{formatTutar(veri.toplam_gider)}</td>
                  <td className="px-4 py-3 text-body font-semibold text-natural-text">{formatTutar(veri.net)}</td>
                  <td className="px-4 py-3 text-body text-natural-text">{`%${Math.round(veri.tahsilat_orani)}`}</td>
                </tr>
              );
            })}
          </VeriTablosu>
        )}
      </CardContent>
    </Card>
  ) : null;

  return (
    <PageContainer
      title={FINANCE_METIN.sayfa.baslik}
      description={FINANCE_METIN.sayfa.aciklama}
      actions={
        <>
          {/* G99 — dönem seçici iki primary tetiğin SOLUNDA; etiketi üstte
              olduğundan tetikler sarmalayıcıda alta (select kutusuyla aynı
              hizaya) yaslanır. G93-F/B1 — form-önce: liste önce görünür, iki
              primary tetik tek Sheet'i yeni kayıt kipinde açar (aşağıda).
              G99 Koşu D — sıra (spec §6.1): Gelir Ekle · Gider Ekle · Dışa
              aktar · Kalemler; son ikisi ikincil düğmedir. G109 T17 — "Dışa
              aktar" menüsü eski Excel düğmesinin yerindedir. */}
          <DonemSecici secim={donemSecim} onSecim={setDonemSecim} ozel={ozelAralik} onOzel={setOzelAralik} />
          <div className="flex flex-wrap items-center gap-3 self-end">
            <Button onClick={() => setFormSheet({ tur: 'gelir' })}>{FINANCE_METIN.gelirEkle.tetik}</Button>
            <Button onClick={() => setFormSheet({ tur: 'gider' })}>{FINANCE_METIN.ekle.tetik}</Button>
            <DisaAktarMenusu
              tanim={disaAktarimTanimi}
              disabled={defterGelirleri.length + defterGiderleri.length === 0}
              disabledNedeni={UI_METIN.disaAktar.bos}
            />
            <Button variant="secondary" data-testid="kalemler-tetik" onClick={() => setKalemPaneliAcik(true)}>
              {FINANCE_METIN.kalemler.tetik}
            </Button>
          </div>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <FinansIstatistik summary={summary} />
        <FinansGrafikler
          summary={summary}
          onGelirEkle={() => setFormSheet({ tur: 'gelir' })}
          onGiderEkle={() => setFormSheet({ tur: 'gider' })}
        />
        {kirilimBolumu}
        {/* G30 Faz 5/A Adım 2 — gelir bloğu GİDER'den ÖNCE (sayfa başlığı
            "Gelir-Gider" sırasını yansıtır). */}
        <GelirListesi
          orgId={orgId as string}
          incomes={incomes}
          kampusGorunur={kampusGorunur}
          kampusAdi={kampusAdi}
          onGelirEkle={() => setFormSheet({ tur: 'gelir' })}
          items={items}
          onDuzenle={(row) => setFormSheet({ tur: 'gelir', kayit: row })}
          onKopyala={(row) => setFormSheet({ tur: 'gelir', kopya: row })}
          filtre={gelirFiltre}
          onFiltreChange={setGelirFiltre}
        />
        <GiderListesi
          orgId={orgId as string}
          expenses={expenses}
          kampusGorunur={kampusGorunur}
          kampusAdi={kampusAdi}
          onGiderEkle={() => setFormSheet({ tur: 'gider' })}
          items={items}
          onDuzenle={(row) => setFormSheet({ tur: 'gider', kayit: row })}
          onKopyala={(row) => setFormSheet({ tur: 'gider', kopya: row })}
          filtre={giderFiltre}
          onFiltreChange={setGiderFiltre}
        />
      </div>
      {/* G99 — TEK Sheet: açıksa `formSheet` dolu, kapanınca null. Başlık tür ve
          kipe (yeni / düzenle / kopya) göre; form her açılışta taze `key` alır.
          "Sık kullanılanlar" görünen defterin (dönem + kampüs) kalemlerinden. */}
      <Sheet
        open={formSheet !== null}
        onOpenChange={(acik) => {
          if (!acik) setFormSheet(null);
        }}
      >
        <SheetContent side="right" className="w-full overflow-y-auto sm:w-96">
          {formSheet ? (
            <>
              <SheetHeader>
                <SheetTitle>{sheetBasligi(formSheet)}</SheetTitle>
              </SheetHeader>
              {formSheet.tur === 'gider' ? (
                <GiderFormu
                  key={formAnahtari(formSheet)}
                  orgId={orgId as string}
                  items={items}
                  sikKullanilanlar={sikKullanilanKalemler(expenses)}
                  kayit={formSheet.kayit}
                  kopya={formSheet.kopya}
                  onBasari={() => setFormSheet(null)}
                />
              ) : (
                <GelirFormu
                  key={formAnahtari(formSheet)}
                  orgId={orgId as string}
                  items={items}
                  sikKullanilanlar={sikKullanilanKalemler(incomes)}
                  kayit={formSheet.kayit}
                  kopya={formSheet.kopya}
                  onBasari={() => setFormSheet(null)}
                />
              )}
            </>
          ) : null}
        </SheetContent>
      </Sheet>
      {/* G99 Koşu D — Kalemler paneli: kalem kataloğu rotanın itemsQuery'sinden gelir; panel
          kayıt sonrası financeKeys.items'ı geçersiz kılar, liste kendiliğinden tazelenir. */}
      <KalemKatalogSheet
        orgId={orgId as string}
        items={items}
        acik={kalemPaneliAcik}
        onAcikChange={setKalemPaneliAcik}
      />
    </PageContainer>
  );
}
