import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { useMemo } from 'react';
import type { TooltipContentProps } from 'recharts';
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent';
import { TrendingUp, Receipt, HandCoins } from 'lucide-react';
import { formatTutar } from '@shared/fees';
import { EXPENSE_CATEGORIES, GELIR_DAGILIM_KATEGORILERI, type FinanceSummary } from '@shared/finance';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { ayEtiketi } from '../api';
import { FINANCE_METIN } from '../messages';
import { useTheme } from '../../../hooks/use-theme';
import { grafikTemelRenkleri } from '../../../lib/grafik-renk';

// features/finance/components/finans-grafikler.tsx — Dalga 4 (operasyon)
// Görev 10 Adım 1-2: recharts YALNIZ BU DOSYADA VE `features/analytics/
// components/grafikler.tsx`de import edilir (Global Kısıtlar recharts kuralı
// — brief Adım 4 BUNDLE KANITI; G87 Dalga B — ikinci izinli dosya, spec §0
// K10). Bu dosya YALNIZ routes/finance/analytics.tsx'ten (lazy rota)
// tüketilir; AreaChart (aylık Gelir-Gider, AidatPanel.tsx :1140-1173 klonu, eski uygulama, silindi)
// + BarChart (kategori dağılımı, :1197-1217 klonu; eski uygulama, silindi).
//
// RENK KALIBI — G87 Dalga B Sonnet-A: `temaRengi`/renk-okuma yardımcıları
// `lib/grafik-renk.ts`e TAŞINDI (TEK kaynak, iki tüketici — dosya başı
// yorumu orada). Burada yalnız BU dosyaya özgü `gelir=başarı/gider=tehlike`
// eşlemesi kalır (kaynak: `grafikTemelRenkleri()`nin `basari`/`tehlike`
// alanları — 4'lü istatistik kartıyla [finans-istatistik.tsx Stat
// tone="success"/"danger"] AYNI token, sayfa genelinde tutarlı bir
// "gelir=yeşil/gider=kırmızı" anlatısı). Davranış/test-id BİREBİR AYNI.
interface GrafikRenkleri {
  gelir: string;
  gider: string;
  bar: string;
  izgara: string;
  eksenMetni: string;
}

function GrafikTooltip({ active, payload, label }: TooltipContentProps<ValueType, NameType>) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-2xl border border-natural-border bg-natural-surface-raised px-3 py-2 shadow-popover">
      {label !== undefined ? <p className="text-caption font-semibold text-natural-text">{label}</p> : null}
      {payload.map((entry) => (
        <p key={String(entry.dataKey ?? entry.name)} className="text-caption text-natural-text-secondary">
          {entry.name}: {formatTutar(Number(entry.value ?? 0))}
        </p>
      ))}
    </div>
  );
}

const KATEGORI_ETIKET = new Map(EXPENSE_CATEGORIES.map((kategori) => [kategori.slug, kategori.etiket]));
// G30 Faz 5/A Adım 2 — gelir kırılımı etiketleri; G99 ile 9 yazılabilir grup +
// türetilmiş 'aidat' (@shared/finance — okuma listesi, K-A1).
const GELIR_KATEGORI_ETIKET = new Map(GELIR_DAGILIM_KATEGORILERI.map((kategori) => [kategori.slug, kategori.etiket]));

export interface FinansGrafiklerProps {
  summary: FinanceSummary;
  // G93-F-2 — kategori boş durumu eylemleri; verilmezse ilgili düğme
  // render EDİLMEZ. Route (routes/finance/analytics.tsx) bunları Sheet
  // açan state setter'larına bağlar.
  onGelirEkle?: () => void;
  onGiderEkle?: () => void;
}

export function FinansGrafikler({ summary, onGelirEkle, onGiderEkle }: FinansGrafiklerProps) {
  // G17 T37 — renkler yalnız render anında okunuyordu; bileşen temaya abone
  // değildi (kullanıcı grafik sayfasındayken temayı değiştirirse grafik eski
  // renklerde kalırdı). useTheme paylaşımlı depo (G16): tema değişince
  // yeniden render tetiklenir; `uygulaTema` .dark sınıfını ÖNCE değiştirir,
  // dinleyiciler SONRA çağrılır — getComputedStyle yeni değerleri okur.
  const { tema } = useTheme();
  const renk = useMemo(() => {
    // `tema` grafikRenkleriniOku() gövdesinde DOĞRUDAN okunmaz (CSS
    // token'ları zaten `.dark` sınıfı üstünden getComputedStyle ile
    // okunuyor) — ama bu satır useMemo'nun deps dizisindeki `tema`yı GERÇEK
    // bir bağımlılığa çevirir: tema değişince `.dark` sınıfı ÖNCE değişir,
    // bu memo SONRA yeniden koşup CSS token'larını taze okur (G17 T37,
    // düzeltme turu 1 — eslint-disable yerine gerçek bağımlılık).
    void tema;
    // Kategori BarChart'ı TEK renk (kaynak :1217, eski uygulama, silindi — tek sabit `fill` değeri,
    // kategori başına FARKLI renk YOK — kaynak sayımı AYNEN korunur).
    const temel = grafikTemelRenkleri();
    const renkler: GrafikRenkleri = {
      gelir: temel.basari,
      gider: temel.tehlike,
      bar: temel.bar,
      izgara: temel.izgara,
      eksenMetni: temel.eksenMetni,
    };
    return renkler;
  }, [tema]);
  const { grafik } = FINANCE_METIN;

  // generate_series'in ürettiği HER ay 0/0 dahil (get_finance_summary
  // TASARIM KARARI 8 — grafik sürekliliği), G9 devir notu AYNEN.
  const nakitAkisVerisi = summary.aylik.map((satir) => ({
    ay: ayEtiketi(satir.ay),
    [grafik.gelirSeri]: satir.gelir,
    [grafik.giderSeri]: satir.gider,
  }));

  // Kategori dağılımı yalnız-dolu (get_finance_summary TASARIM KARARI 8) —
  // BarChart boş kategori çubuğu ÇİZMEZ, kaynağın categoryExpenseData'sı
  // İLE AYNI davranış.
  const kategoriVerisi = summary.kategori_dagilimi.map((satir) => ({
    kategori: KATEGORI_ETIKET.get(satir.category) ?? satir.category,
    [grafik.tutarSeri]: satir.toplam,
  }));

  // G30 Faz 5/A Adım 2 — gelir kategori kırılımı (yalnız-dolu, GİDER İLE AYNI
  // ilke). 'aidat' dahil olabilir — etiketi GELIR_KATEGORI_ETIKET'ten gelir
  // ("Aidat (otomatik)", K-A1'in "yazılamaz" vurgusunu grafikte de taşır).
  const gelirKategoriVerisi = summary.gelir_kategori_dagilimi.map((satir) => ({
    kategori: GELIR_KATEGORI_ETIKET.get(satir.category) ?? satir.category,
    [grafik.tutarSeri]: satir.toplam,
  }));

  return (
    <div className="flex flex-col gap-6" data-testid="finans-grafikler-grid">
      <Card>
        <CardHeader>
          {/* G30 Faz 4c (§0.B) — kart başlığı v2 diline geçti. */}
          <CardTitle className="flex items-center gap-2 font-display font-bold">
            <TrendingUp size={16} aria-hidden className="text-natural-sage" /> {grafik.nakitBaslik}
          </CardTitle>
          <p className="text-caption text-natural-text-secondary">{grafik.nakitAciklama}</p>
        </CardHeader>
        <CardContent>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={nakitAkisVerisi} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="finansGelirGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={renk.gelir} stopOpacity={0.4} />
                    <stop offset="95%" stopColor={renk.gelir} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="finansGiderGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={renk.gider} stopOpacity={0.4} />
                    <stop offset="95%" stopColor={renk.gider} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={renk.izgara} opacity={0.4} />
                <XAxis dataKey="ay" tick={{ fontSize: 12, fill: renk.eksenMetni }} />
                <YAxis
                  tickFormatter={(deger: number) => `${deger / 1000}k`}
                  tick={{ fontSize: 12, fill: renk.eksenMetni }}
                />
                <Tooltip content={(props) => <GrafikTooltip {...props} />} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                <Area
                  type="monotone"
                  dataKey={grafik.gelirSeri}
                  stroke={renk.gelir}
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#finansGelirGradient)"
                />
                <Area
                  type="monotone"
                  dataKey={grafik.giderSeri}
                  stroke={renk.gider}
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#finansGiderGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* G30 Faz 5/A Adım 2 — nakit akışı TAM GENİŞLİK üstte, iki kategori
          kırılımı (gider + gelir) altta yan yana. Kart §4 AYNEN: recharts bu
          dosyadan ÇIKMAZ, gelir BarChart'ı GİDER'in ikizi (aynı Tooltip/boş-
          durum kalıbı) — TEK renk farkı: gelir çubuğu renk.gelir (yeşil,
          AreaChart'taki "gelir=yeşil" anlatısıyla TUTARLI), gider çubuğu
          renk.bar (marka yeşili sage, DEĞİŞMEDİ) — iki çubuk yan yana aynı
          tonda olsaydı ayrım kaybolurdu. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            {/* G30 Faz 4c (§0.B) — kart başlığı v2 diline geçti. */}
            <CardTitle className="flex items-center gap-2 font-display font-bold">
              <Receipt size={16} aria-hidden className="text-natural-sage" /> {grafik.kategoriBaslik}
            </CardTitle>
            <p className="text-caption text-natural-text-secondary">{grafik.kategoriAciklama}</p>
          </CardHeader>
          <CardContent>
            <div className="flex h-72 w-full items-center justify-center">
              {kategoriVerisi.length === 0 ? (
                // G93-F-2 — G93-F'nin form-önce geçişinden sonra "Gider Ekle"
                // formu artık aynı sayfada DEĞİL, ayrı bir Sheet'te
                // (routes/finance/analytics.tsx, gider-listesi.tsx İLE AYNI
                // hedef/gerekçe). Boş durum düğmesi route'tan gelen
                // `onGiderEkle` callback'iyle o Sheet'i açar; callback
                // verilmezse düğme HİÇ render EDİLMEZ.
                <EmptyState
                  icon={<Receipt size={32} aria-hidden />}
                  title={grafik.kategoriBos.baslik}
                  description={grafik.kategoriBos.aciklama}
                  action={onGiderEkle ? <Button onClick={onGiderEkle}>{FINANCE_METIN.ekle.baslik}</Button> : undefined}
                />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={kategoriVerisi} margin={{ top: 10, right: 10, left: 10, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={renk.izgara} opacity={0.4} />
                    <XAxis dataKey="kategori" tick={{ fontSize: 12, fill: renk.eksenMetni }} />
                    <YAxis tickFormatter={(deger: number) => formatTutar(deger)} tick={{ fontSize: 12, fill: renk.eksenMetni }} />
                    <Tooltip content={(props) => <GrafikTooltip {...props} />} />
                    <Bar dataKey={grafik.tutarSeri} fill={renk.bar} radius={[10, 10, 0, 0]} maxBarSize={50} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-display font-bold">
              <HandCoins size={16} aria-hidden className="text-natural-sage" /> {grafik.gelirKategoriBaslik}
            </CardTitle>
            <p className="text-caption text-natural-text-secondary">{grafik.gelirKategoriAciklama}</p>
          </CardHeader>
          <CardContent>
            <div className="flex h-72 w-full items-center justify-center">
              {gelirKategoriVerisi.length === 0 ? (
                // gider kategori boş-durumunun İKİZİ — route'tan gelen
                // `onGelirEkle` callback'iyle Gelir Ekle Sheet'i açılır;
                // callback verilmezse düğme HİÇ render EDİLMEZ (G93-F-2).
                <EmptyState
                  icon={<HandCoins size={32} aria-hidden />}
                  title={grafik.gelirKategoriBos.baslik}
                  description={grafik.gelirKategoriBos.aciklama}
                  action={onGelirEkle ? <Button onClick={onGelirEkle}>{FINANCE_METIN.gelirEkle.baslik}</Button> : undefined}
                />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={gelirKategoriVerisi} margin={{ top: 10, right: 10, left: 10, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={renk.izgara} opacity={0.4} />
                    <XAxis dataKey="kategori" tick={{ fontSize: 12, fill: renk.eksenMetni }} />
                    <YAxis tickFormatter={(deger: number) => formatTutar(deger)} tick={{ fontSize: 12, fill: renk.eksenMetni }} />
                    <Tooltip content={(props) => <GrafikTooltip {...props} />} />
                    <Bar dataKey={grafik.tutarSeri} fill={renk.gelir} radius={[10, 10, 0, 0]} maxBarSize={50} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
