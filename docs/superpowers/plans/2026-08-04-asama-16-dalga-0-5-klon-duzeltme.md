# Aşama 16 Dalga 0.5 — Klon Düzeltme Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ürünün görünümünü İlkadım'a (ilkadim.netlify.app) birebir döndürmek: canlı paletin %100 kopyası + İlkadım'ın 21 sekmeli/6 kategorili menüsü ("Yakında" ekranlarıyla) + üst panel (MEB rozeti + Sabah/Öğle sayaçları) + alt panel telif bloğu + ürün genelinde "Öğrenci" terminolojisi.

**Architecture:** Tüm renkler token katmanından akar (app.css @theme + `.dark`); menü `nav-items.ts` veri dosyasından üretilir (sidebar.tsx render mantığı DEĞİŞMEZ); modülü olmayan sekmeler tek bir lazy `YakindaPage`'e gider; Sabah/Öğle sayaçları için `classes.shift` kolonu eklenir (İlkadım'ın öğrenci-grubu kavramının normalize karşılığı).

**Tech Stack:** React 19 + Vite + Tailwind v4 (@theme token'ları) + Supabase (migration + pgTAP) + vitest.

**Spec:** `docs/superpowers/specs/2026-08-04-ilkadim-tasarim-donusu-design.md` — "⚠️ KLON REVİZYONU" bölümü BAĞLAYICI.

## Global Kısıtlar

- **Tek görsel kaynak:** canlı `ilkadim.netlify.app` CSS'i (indirilmiş kopya bu planın "Kaynak envanteri" bölümünde) + eski kaynak kodu `git show a4ec366~1:src/...` (repo geçmişinde duruyor). STYLE_GUIDE.md KAYNAK DEĞİLDİR.
- **Renkler %100 birebir, AA-altı dahil** (kullanıcı kararı): `natural-accent` `#059669`'a GERİ döner (2026-07-27 AA düzeltmesi bilinçli geri alınır — §19'a Görev 7'de işlenir).
- Ham hex YALNIZ `app.css` token tanımında; bileşende ham hex/rastgele ölçü/renk-ailesi (`bg-white`, `text-slate-*`) YASAK; `dark:` öneki YASAK (tema token-tabanlı `.dark` override) — design-guard testleri bu kuralları kilitler, KALDIRILMAZ.
- Kodda okul adı sabiti YAZILMAZ ("İlkAdım" hardcode yasak — çok kiracılılık §4); okul adı her zaman `organization.name || URUN_ADI`.
- İlkadım'ın VERİSİ kopyalanamaz (Firestore erişilemez §20; içerik zaten simülasyondu) — klon görsel şablondur, veri Supabase'ten.
- Commit'ler Türkçe Conventional Commits + trailer `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`; izinli tipler YALNIZ `feat|fix|docs|test|refactor|chore`.
- npm işleri `apps/web` içinde koşar (kökte package.json YOK); `npx supabase` kökten.
- Bundle bütçesi: §10.4b 250 KB → bu dalgada **260 KB'a gerekçeli artırım** (Görev 3'te script, Görev 7'de doküman; gerekçe: 21-sekme menü paritesinin eager lucide ikon seti + üst panel — kalıcı ürün kararı).
- DB/kod içi adlar (children tablosu, `/children` rotası, değişkenler) DEĞİŞMEZ — yalnız kullanıcı-görünür metin "Öğrenci" olur.

## Kaynak envanteri (a4ec366~1 + canlı CSS'ten BİREBİR çıkarıldı — 2026-08-04)

**Canlı palet** (`--theme-*` değişkenleri; scratchpad `ilkadim.css`):

| Değişken | Açık | Koyu |
|---|---|---|
| bg | `#F4FAF6` | `#0E1512` |
| card-bg | `#FFFFFF` | `#16211B` |
| text | `#45534B` | `#C6D2CA` |
| dark-text | `#16241C` | `#E9F1EB` |
| text-muted | `#5D6F64` | `#8AA090` |
| primary | `#12A150` | `#34D399` |
| primary-light | `#46C97D` | `#6EE7B7` |
| gold | `#DF9A28` | `#F0B553` |
| accent | `#059669` | `#10B981` |
| border | `#DCEAE0` | `#22302A` |

Eski kodda ayrıca: `--color-natural-beige: var(--theme-card-bg)` (MEB rozeti zemini — card-bg alias'ı).

**Menü (22 nav anahtarı; canlıda GÖRÜNEN 21 — `telemetry` yalnız `isDemoMode && isDevMode`'da görünürdü, klona ALINMAZ, Görev 7'de belgelenir):**

Üst blok: Genel Durum `LayoutDashboard` · Öğretmen Portalı `GraduationCap` · Veli Portalı & Durum `Users`

| Kategori (id → başlık) | Sekmeler (etiket → ikon) |
|---|---|
| kayit → Kayıt & Yerleştirme | Başvurular & Bekleme `Inbox` · Öğrenci Kayıt `Users` · Kura & Sınıf Dağıtımı `Trophy` · Şube & Öğretmenler `GraduationCap` |
| ogrenci → Öğrenci İzleme | Evrak Takibi `FileText` · Sağlık & Özel Durum `HeartPulse` |
| finans → Finans & Muhasebe | Aidat Yönetimi `Wallet` · Gelir-Gider Analizi `BarChart3` · Manuel Hatırlatma Gönder `Sparkles` · Otomatik Hatırlatma Kuralları `Cpu` |
| personel → Personel & Servis | Personel & Vardiya `UserCog` · İzin Yönetimi `CalendarX2` · Servis & Taşıma `Bus` |
| egitim → İletişim & Takvim | Duyurular & İletişim `Megaphone` · Mesaj Merkezi `MessagesSquare` · Eğitim Takvimi `CalendarDays` |
| yonetim → Okul Yönetimi | Şube Karşılaştırma `Building2` · Sistem Ayarları `Settings` |

**Belgeli eklemeler** (İlkadım'da karşılığı yok, yeni ürün zorunluluğu — spec KLON ilkesi 3+7): Yoklama + Günlük Rapor (ogrenci kategorisine), AI Asistan + Abonelik + KVKK & Onaylar (yonetim kategorisine).

**Üst panel (App.tsx `id="app-topbar"`):** solda menü düğmesi + MEB rozeti (`bg-natural-beige text-natural-accent border border-natural-border/50 rounded-md font-bold uppercase`, metin "T.C. MİLLÎ EĞİTİM BAKANLIĞI") + `/` ayracı (`text-natural-border font-light`) + okul adı (`text-natural-dark-text font-semibold`); sağda Sabah/Öğle sayaçları (`<Sun size={12}/> Sabah: N` · `<Moon size={12}/> Öğle: M`, değerler `font-mono font-semibold text-natural-dark-text`) + profil alanı. (Dil değiştirici ve rol simülasyonu — korunan sapma, ALINMAZ.)

**Alt panel (sidebar footer) telif bloğu (TR sözlüğü birebir):** `"{Okul adı} Müdürlüğü"` (yarı-kalın, açık renk) / `"Anaokulu Kayıt Portalı"` / `"© 2026"`.

---

### Görev 1: Renk birebirleştirme (token katmanı)

**Files:**
- Modify: `apps/web/src/styles/app.css`
- Modify: `apps/web/tests/tokens.test.ts`
- Modify: `apps/web/src/routes/dev/showcase.tsx` (yeni token örnekleri)

**Interfaces:**
- Produces: yeni Tailwind sınıfları `bg-natural-beige`, `text-natural-text-strong`, `text-natural-sage-light` (Görev 2/5 kullanır). Token adları: `--color-natural-sage-light`, `--color-natural-text-strong`, `--color-natural-beige`.

- [ ] **Adım 1: tokens.test.ts'i yeni palete göre GÜNCELLE (önce kırmızı):**
  - `colorTokenNames` dizisine `'natural-sage-light'`, `'natural-text-strong'`, `'natural-beige'` ekle.
  - "AA düzeltmesi" ikilisini (satır 62-71) ŞU İKİ testle DEĞİŞTİR (gerekçe yorumuyla — kullanıcı kararı 2026-08-04, %100 birebir renk):

```ts
it('KLON: natural-accent canlı İlkadım değerine (#059669) GERİ döndü (AA geri-alma — §19)', () => {
  const acik = css.slice(0, css.indexOf('.dark {'));
  expect(acik).toContain('--color-natural-accent: #059669');
  expect(acik).not.toContain('#047857');
});

it('KLON: açık palet canlı ilkadim.netlify.app CSS’iyle birebir', () => {
  const acik = css.slice(0, css.indexOf('.dark {'));
  expect(acik).toMatch(/--color-natural-surface:\s*#F4FAF6/i);
  expect(acik).toMatch(/--color-natural-sage-light:\s*#46C97D/i);
  expect(acik).toMatch(/--color-natural-text-strong:\s*#16241C/i);
  expect(acik).toMatch(/--color-natural-beige:\s*#FFFFFF/i);
  expect(acik).toMatch(/--color-natural-border-subtle:\s*#DCEAE0/i);
});
```

  - `koyu tema` describe'ına ekle:

```ts
it('KLON: koyu blok yeni token’ların koyu karşılıklarını tanımlar', () => {
  const dark = css.slice(css.indexOf('.dark {'));
  expect(dark).toMatch(/--color-natural-sage-light:\s*#6EE7B7/i);
  expect(dark).toMatch(/--color-natural-text-strong:\s*#E9F1EB/i);
  expect(dark).toMatch(/--color-natural-beige:\s*#16211B/i);
});

it('KLON: başlıklar text-strong rengini alır (İlkadım dark-text — "soluk" düzeltmesi)', () => {
  expect(css).toMatch(/h1, h2, h3, h4, h5, h6 \{[^}]*color: var\(--color-natural-text-strong\)/);
});
```

- [ ] **Adım 2: Koş, kırmızıyı doğrula:** `npm run test -- tokens` (apps/web içinde). Beklenen: yeni assert'ler FAIL.
- [ ] **Adım 3: app.css'i güncelle:**
  - `--color-natural-surface: #F6F3ED` → `#F4FAF6`
  - `--color-natural-accent: #047857` → `#059669` (dosya başındaki AA yorumunu şu notla değiştir: "KLON 2026-08-04: canlı İlkadım CSS'i birebir — AA düzeltmesi kullanıcı kararıyla geri alındı, §19.")
  - `--color-natural-border-subtle: #E9E4DC` → `#DCEAE0` (canlıda tek kenarlık değeri; krem kalıntısı temizlendi)
  - Marka bloğuna ekle: `--color-natural-sage-light: #46C97D;` — yüzey bloğuna: `--color-natural-text-strong: #16241C;` ve `--color-natural-beige: #FFFFFF;` (yorum: İlkadım `--color-natural-beige: var(--theme-card-bg)` alias'ıydı — MEB rozeti zemini)
  - `.dark` bloğuna ekle: `--color-natural-sage-light: #6EE7B7;`, `--color-natural-text-strong: #E9F1EB;`, `--color-natural-beige: #16211B;`
  - `@layer base` h1-h6 kuralına `color: var(--color-natural-text-strong);` ekle.
- [ ] **Adım 4: Yeşili doğrula:** `npm run test -- tokens` PASS; ardından `npm run test -- design-guard` PASS (ham-hex taraması app.css'i muaf tutar, değişiklik gerekmez — kırmızıysa NEDENİNİ incele, kuralı gevşetme).
- [ ] **Adım 5: Showcase'e yeni token'ları ekle:** `/dev/showcase` palet bölümüne üç örnek (sage-light / text-strong / beige) — mevcut palet kartı deseniyle aynen.
- [ ] **Adım 6: Tam birim koşusu:** `npm run test` (tamamı yeşil; başlık rengi değişimi snapshot kırarsa assert'i yeni renge güncelle).
- [ ] **Adım 7: Commit:** `feat(tasarim): canlı İlkadım paleti birebir — nane zemin, accent geri, sage-light/text-strong/beige token'ları`

### Görev 2: YakindaPage + 12 rota

**Files:**
- Create: `apps/web/src/routes/yakinda.tsx`
- Modify: `apps/web/src/routes/router.tsx`
- Test: `apps/web/tests/ui/yakinda.test.tsx`

**Interfaces:**
- Produces: `default export function YakindaPage({ baslik }: { baslik: string })`; 12 rota: `/portal/teacher`, `/portal/parent`, `/documents`, `/health`, `/finance/analytics`, `/reminders/manual`, `/reminders/rules`, `/leave`, `/transport`, `/messages`, `/calendar`, `/branches` (Görev 3'ün nav öğeleri bu yollara bağlanır).
- Consumes: Görev 1'in `text-natural-text-strong` sınıfı.

- [ ] **Adım 1: Kırmızı test yaz** (`tests/ui/yakinda.test.tsx`; mevcut ui test dosyalarındaki render yardımcılarını/kalıbını aynen izle — MemoryRouter sarmalayıcısı):

```tsx
it('YakindaPage başlığı, açıklamayı ve Genel Durum bağlantısını gösterir', () => {
  render(<MemoryRouter><YakindaPage baslik="Evrak Takibi" /></MemoryRouter>);
  expect(screen.getByRole('heading', { name: 'Evrak Takibi' })).toBeInTheDocument();
  expect(screen.getByText(/İlkadım.*modül.*hazırlanıyor/i)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Genel Durum’a dön' })).toHaveAttribute('href', '/');
});
```

- [ ] **Adım 2: Koş, kırmızıyı doğrula** (`npm run test -- yakinda` — dosya yok hatası da kırmızı sayılır).
- [ ] **Adım 3: Bileşeni yaz** (`routes/yakinda.tsx`; Card/Button `components/ui`'den — ekranda ham `<button>` yasak; `Button asChild` destekliyorsa `<Link>` sar, desteklemiyorsa Button'ın mevcut link deseni neyse onu izle):

```tsx
import { Hammer } from 'lucide-react';
import { Link } from 'react-router';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';

export const YAKINDA_METIN = {
  aciklama:
    'Bu modül hazırlanıyor. İlkadım’daki tüm modüller sırayla bu panele taşınıyor — bu sekme hazır olduğunda gerçek ekranına bağlanacak.',
  geriDon: 'Genel Durum’a dön',
} as const;

export default function YakindaPage({ baslik }: { baslik: string }) {
  return (
    <div className="mx-auto max-w-2xl p-6">
      <Card className="animate-fade-in-up">
        <CardContent className="flex flex-col items-center gap-4 py-16 text-center">
          <span className="flex size-16 items-center justify-center rounded-3xl bg-natural-sage/10 text-natural-sage">
            <Hammer aria-hidden className="size-8" />
          </span>
          <h1 className="text-title font-bold">{baslik}</h1>
          <p className="max-w-md text-body text-natural-text-muted">{YAKINDA_METIN.aciklama}</p>
          <Button asChild variant="secondary">
            <Link to="/">{YAKINDA_METIN.geriDon}</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
```

  (Sayfa düzeni: mevcut ekranlar `PageContainer`/başka bir sarmalayıcı kullanıyorsa AYNI sarmalayıcıyı kullan — `routes/assistant.tsx`'e bak, kalıbı kopyala.)
- [ ] **Adım 4: Router'a 12 rotayı ekle** — `const YakindaPage = lazy(() => import('./yakinda'));` + AppShell children'a (settings rotalarından önce), her biri `suspended(<YakindaPage baslik="…" />)` ile; `baslik` değerleri İlkadım etiketlerinin AYNISI: Öğretmen Portalı, Veli Portalı & Durum, Evrak Takibi, Sağlık & Özel Durum, Gelir-Gider Analizi, Manuel Hatırlatma Gönder, Otomatik Hatırlatma Kuralları, İzin Yönetimi, Servis & Taşıma, Mesaj Merkezi, Eğitim Takvimi, Şube Karşılaştırma. Blok başına yorum: "Dalga 0.5 — İlkadım menü paritesi; modül geldikçe gerçek ekran bu yola bağlanır (spec KLON ilkesi 3)."
- [ ] **Adım 5: Yeşili doğrula:** `npm run test -- yakinda` PASS + `npm run test` tamamı.
- [ ] **Adım 6: Commit:** `feat(menu): Yakında ekranı + 12 modül rotası (İlkadım menü paritesi hazırlığı)`

### Görev 3: 21 sekmeli İlkadım menüsü (nav-items yeniden yazımı) + bundle bütçesi

**Files:**
- Modify: `apps/web/src/components/layout/nav-items.ts` (tam yeniden yazım)
- Modify: `apps/web/tests/ui/sidebar.test.tsx`, `apps/web/tests/ui/layout.test.tsx` (etiket assert'leri)
- Modify: `apps/web/scripts/check-bundle-budget.mjs` (250→260 KB)

**Interfaces:**
- Consumes: Görev 2'nin 12 rotası. `NavItem`/`NavKategori`/`KATEGORI_IZNI` tipleri ve export adları AYNEN KORUNUR (sidebar.tsx'e dokunulmaz).
- Produces: 6 kategori × İlkadım etiketleri; izin anahtarları: `lottery.manage` (Başvurular & Bekleme, Kura & Sınıf Dağıtımı), `member.invite` (Personel & Vardiya), `assistant.use` (AI Asistan), `org.subscription` (Abonelik), `org.privacy` (KVKK & Onaylar).

- [ ] **Adım 1: Sidebar testlerini yeni menüye göre GÜNCELLE (önce kırmızı):** `sidebar.test.tsx`/`layout.test.tsx` içindeki eski etiket assert'lerini ("Panel", "Çocuklar", "Okul Yönetimi" altındaki eski dizilim…) İlkadım etiketleriyle değiştir; şu üç yeni assert'i ekle: (a) üst blok üç öğe — Genel Durum / Öğretmen Portalı / Veli Portalı & Durum; (b) 6 kategori başlığı — Kayıt & Yerleştirme, Öğrenci İzleme, Finans & Muhasebe, Personel & Servis, İletişim & Takvim, Okul Yönetimi; (c) teacher rolünde "Personel & Vardiya", "Başvurular & Bekleme" ve "Kura & Sınıf Dağıtımı" GÖRÜNMEZ (izin kapıları). Koş: kırmızı.
- [ ] **Adım 2: nav-items.ts'i yeniden yaz** (dosyanın TAMAMI aşağıdaki içerik; başlık yorumunda kaynak: "İlkadım App.tsx a4ec366~1 birebir — spec KLON ilkesi 3; belgeli eklemeler işaretli"):

```ts
import {
  LayoutDashboard, GraduationCap, Users, Inbox, Trophy, FileText, HeartPulse,
  ClipboardCheck, NotebookPen, Wallet, BarChart3, Sparkles, Cpu, UserCog,
  CalendarX2, Bus, Megaphone, MessagesSquare, CalendarDays, Building2,
  Settings, CreditCard, ShieldCheck, type LucideIcon,
} from 'lucide-react';
import type { PermissionKey } from '@shared/permissions';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  izin?: PermissionKey;
  end?: boolean;
}

export interface NavKategori {
  id: string;
  baslik: string;
  items: NavItem[];
}

/** Üst blok — İlkadım portal öğeleri birebir (dashboard/teacher_portal/parent_portal). */
export const PORTAL_ITEMS: NavItem[] = [
  { label: 'Genel Durum', to: '/', icon: LayoutDashboard },
  { label: 'Öğretmen Portalı', to: '/portal/teacher', icon: GraduationCap },
  { label: 'Veli Portalı & Durum', to: '/portal/parent', icon: Users },
];

export const KATEGORILER: NavKategori[] = [
  {
    id: 'kayit',
    baslik: 'Kayıt & Yerleştirme',
    items: [
      { label: 'Başvurular & Bekleme', to: '/lottery/applications', icon: Inbox, izin: 'lottery.manage' },
      { label: 'Öğrenci Kayıt', to: '/children', icon: Users, end: false },
      { label: 'Kura & Sınıf Dağıtımı', to: '/lottery/draw', icon: Trophy, izin: 'lottery.manage' },
      { label: 'Şube & Öğretmenler', to: '/classes', icon: GraduationCap, end: false },
    ],
  },
  {
    id: 'ogrenci',
    baslik: 'Öğrenci İzleme',
    items: [
      { label: 'Evrak Takibi', to: '/documents', icon: FileText },
      { label: 'Sağlık & Özel Durum', to: '/health', icon: HeartPulse },
      // Belgeli ekleme (İlkadım'da öğretmen portalı içindeydi; bizde ayrı ekran):
      { label: 'Yoklama', to: '/attendance', icon: ClipboardCheck, end: false },
      { label: 'Günlük Rapor', to: '/reports/new', icon: NotebookPen },
    ],
  },
  {
    id: 'finans',
    baslik: 'Finans & Muhasebe',
    items: [
      { label: 'Aidat Yönetimi', to: '/fees', icon: Wallet, end: false },
      { label: 'Gelir-Gider Analizi', to: '/finance/analytics', icon: BarChart3 },
      { label: 'Manuel Hatırlatma Gönder', to: '/reminders/manual', icon: Sparkles },
      { label: 'Otomatik Hatırlatma Kuralları', to: '/reminders/rules', icon: Cpu },
    ],
  },
  {
    id: 'personel',
    baslik: 'Personel & Servis',
    items: [
      { label: 'Personel & Vardiya', to: '/settings/members', icon: UserCog, izin: 'member.invite' },
      { label: 'İzin Yönetimi', to: '/leave', icon: CalendarX2 },
      { label: 'Servis & Taşıma', to: '/transport', icon: Bus },
    ],
  },
  {
    id: 'egitim',
    baslik: 'İletişim & Takvim',
    items: [
      { label: 'Duyurular & İletişim', to: '/announcements', icon: Megaphone, end: false },
      { label: 'Mesaj Merkezi', to: '/messages', icon: MessagesSquare },
      { label: 'Eğitim Takvimi', to: '/calendar', icon: CalendarDays },
    ],
  },
  {
    id: 'yonetim',
    baslik: 'Okul Yönetimi',
    items: [
      { label: 'Şube Karşılaştırma', to: '/branches', icon: Building2 },
      { label: 'Sistem Ayarları', to: '/settings/organization', icon: Settings, end: false },
      // Belgeli eklemeler (İlkadım'da karşılığı olmayan yasal/ticari zorunluluk — spec KLON ilkesi 3):
      { label: 'AI Asistan', to: '/assistant', icon: NotebookPen, izin: 'assistant.use' },
      { label: 'Abonelik', to: '/settings/subscription', icon: CreditCard, izin: 'org.subscription' },
      { label: 'KVKK & Onaylar', to: '/settings/privacy', icon: ShieldCheck, izin: 'org.privacy' },
    ],
  },
];

/** Kategori-düzeyi izin artık YOK — kura sekmeleri öğe-düzeyi `lottery.manage`
 * taşır (İlkadım'ın kayit kategorisi role göre öğe-öğe süzülürdü, aynı davranış).
 * Mekanizma sidebar.tsx sözleşmesi için korunur. */
export const KATEGORI_IZNI: Record<string, PermissionKey | undefined> = {};
```

  NOT: `NotebookPen` iki öğede (Günlük Rapor + AI Asistan) — bilinçli; İlkadım'da da `Users` ve `GraduationCap` ikişer kez kullanılıyordu.
- [ ] **Adım 3: Yeşili doğrula:** `npm run test -- sidebar layout` PASS; `/lottery/results`'ın menüden çıkması güvenli mi kontrol et: `git grep -n "lottery/results" apps/web/src/routes/lottery/draw.tsx` — draw ekranında sonuç bağlantısı VAR (doğrulandı); yoksa draw başlığına `components/ui` Button/Link'iyle "Sonuçlar" bağlantısı ekle.
- [ ] **Adım 4: Bundle ölç + bütçeyi 260 KB yap:** `check-bundle-budget.mjs` → `const BUDGET_BYTES = 260 * 1024;` (yorum: "Dalga 0.5: 250→260 — İlkadım 21-sekme menü paritesinin eager ikon seti + üst panel; §10.4b + §19 kararı"). `npm run build` sonra `npm run check:bundle` — YEŞİL ve gerçek değeri rapor et (beklenti ~254-256 KB; 260'ı da aşarsa DUR, kontrolöre bildir).
- [ ] **Adım 5: Tam koşu:** `npm run test` tamamı yeşil.
- [ ] **Adım 6: Commit:** `feat(menu): İlkadım 21 sekme + 6 kategori birebir (Yakında bağlantılı) + bundle bütçesi 260KB gerekçeli artırım`

### Görev 4: `classes.shift` şeması + seed onarımı (Sabah/Öğle altyapısı)

**Files:**
- Create: `supabase/migrations/<timestamp>_classes_shift.sql` (`npx supabase migration new classes_shift` ile üret)
- Modify: `supabase/seed.sql` (auth onarımı + shift değerleri)
- Modify: classes pgTAP dosyası (`git grep -l "'classes'" supabase/tests` ile bul)
- Modify: `apps/web/src/features/classes/api.ts`, `apps/web/src/features/classes/components/class-form-dialog.tsx` + ClassFormInput tipinin/zod şemasının yaşadığı dosya (`git grep -rn "ClassFormInput"` ile bul)

**Interfaces:**
- Produces: `classes.shift text check (shift in ('sabah','ogle'))` (null serbest); `ClassFormInput.shift: 'sabah' | 'ogle' | null`; Görev 5'in sayaç sorgusu `classes(shift)` nested select'ini kullanır.

- [ ] **Adım 1: Migration yaz:**

```sql
-- İlkadım üst-panel Sabah/Öğle sayaçlarının veri temeli (Dalga 0.5 Görev 4).
-- İlkadım öğrenciye grup atardı; normalize karşılığı ŞUBEYE vardiya atamak —
-- öğrenci sayacı = o vardiyadaki şubelerin aktif öğrenci toplamı (§9.7).
alter table classes add column shift text check (shift in ('sabah','ogle'));
comment on column classes.shift is
  'Sabah/Öğle grubu (İlkadım klonu, üst panel sayaçları). null = belirtilmemiş.';
```

- [ ] **Adım 2: pgTAP ekle (önce kırmızı çalıştırma denemesi GEREKMEZ — kolon testi migration'la birlikte gelir):** classes pgTAP dosyasına `select has_column('public','classes','shift', 'classes.shift kolonu var');` + `select col_type_is('public','classes','shift','text','classes.shift text');` ekle ve dosya başındaki `plan(n)` sayısını +2 artır.
- [ ] **Adım 3: seed.sql auth bloğunu ONAR** (mevcut hâli şifresiz/eksik-alanlı kayıt üretiyor — GoTrue 500 veriyor; bu oturumda elle psql ile yamandı, `db reset` yamayı SİLER). Satır 3-6'daki insert'i şununla değiştir:

```sql
-- Demo girişler: demo-mudur@ornek.local / demo-ogretmen@ornek.local — şifre: DemoOkul2026!
-- GoTrue, token kolonlarında NULL ve eksik identities kaydında 500 döner ("converting NULL
-- to string is unsupported") — tüm string kolonlar '' ve identities satırı ZORUNLU.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  created_at, updated_at, confirmation_token, recovery_token, email_change,
  email_change_token_new, email_change_token_current,
  raw_app_meta_data, raw_user_meta_data
) values
  ('00000000-0000-0000-0000-000000000000','90000000-0000-0000-0000-000000000001',
   'authenticated','authenticated','demo-mudur@ornek.local',
   extensions.crypt('DemoOkul2026!', extensions.gen_salt('bf')), now(), now(), now(),
   '', '', '', '', '',
   '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Demo Müdür"}'::jsonb),
  ('00000000-0000-0000-0000-000000000000','90000000-0000-0000-0000-000000000002',
   'authenticated','authenticated','demo-ogretmen@ornek.local',
   extensions.crypt('DemoOkul2026!', extensions.gen_salt('bf')), now(), now(), now(),
   '', '', '', '', '',
   '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Demo Öğretmen"}'::jsonb)
on conflict (id) do nothing;

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.id in ('90000000-0000-0000-0000-000000000001','90000000-0000-0000-0000-000000000002')
on conflict (provider_id, provider) do nothing;
```

  Ayrıca classes seed'ine shift ver: Papatya satırına `'sabah'`, Lale satırına `'ogle'` (kolon listesine `shift` ekleyerek) — yerel sayaçlar gerçek sayı göstersin.
- [ ] **Adım 4: Uygula + doğrula:** kökten `npx supabase db reset` (migration + seed) → pgTAP koşumu (projenin mevcut pgTAP komutu neyse — `npx supabase test db`) TAMAMI yeşil → giriş dumanı: `curl -s -X POST "http://127.0.0.1:54321/auth/v1/token?grant_type=password" -H "apikey: <yerel anon key>" -H "Content-Type: application/json" -d '{"email":"demo-mudur@ornek.local","password":"DemoOkul2026!"}'` → `access_token` dönmeli.
- [ ] **Adım 5: Formu + tipleri güncelle:** `ClassFormInput`'a `shift: 'sabah' | 'ogle' | null` ekle (zod: `z.enum(['sabah','ogle']).nullable()`); `class-form-dialog.tsx`'e `components/ui` Select'iyle "Grup" alanı (seçenekler: `Sabah Grubu` / `Öğle Grubu` / `Belirtilmedi`, varsayılan Belirtilmedi→null); `api.ts` insert/update nesnelerine `shift: input.shift` ekle; TS DB tipleri elle tutuluyorsa (`git grep -n "shift" apps/web/src --include=*types*` ile yerini bul) Row/Insert/Update'e ekle. Mevcut class-form testi varsa yeni alanla güncelle.
- [ ] **Adım 6: Tam koşu:** `npm run test` yeşil.
- [ ] **Adım 7: Commit:** `feat(sema): classes.shift (Sabah/Öğle grubu) + seed auth onarımı (giriş yapılabilir demo hesaplar)`

### Görev 5: Üst panel klonu (MEB + sayaçlar) + alt panel telif bloğu

**Files:**
- Modify: `apps/web/src/components/layout/topbar.tsx`
- Modify: `apps/web/src/components/layout/sidebar.tsx` (footer telif + header altyazı)
- Modify: `apps/web/src/components/layout/messages.ts` (LAYOUT_METIN yeni anahtarlar)
- Create: `apps/web/src/components/layout/use-shift-counts.ts`
- Test: `apps/web/tests/ui/layout.test.tsx` ve/veya `sidebar.test.tsx`

**Interfaces:**
- Consumes: Görev 1 token'ları (`bg-natural-beige`, `text-natural-text-strong`), Görev 4 `classes.shift`.
- Produces: `useShiftCounts(): { data?: { sabah: number; ogle: number }, ... }` (TanStack Query).

- [ ] **Adım 1: LAYOUT_METIN'e ekle** (mevcut nesne desenine uyarak):

```ts
meb: 'T.C. MİLLÎ EĞİTİM BAKANLIĞI',
sayac: { sabah: 'Sabah:', ogle: 'Öğle:' },
telif: {
  mudurluk: (ad: string) => `${ad} Müdürlüğü`,
  portal: 'Anaokulu Kayıt Portalı',
  yil: '© 2026',
},
```

- [ ] **Adım 2: Kırmızı testler:** (a) Topbar testi — MEB metni + okul adı render; sayaçlar: query mock'uyla `Sabah: 2` / `Öğle: 1` görünür; (b) Sidebar testi — footer'da "… Müdürlüğü", "Anaokulu Kayıt Portalı", "© 2026" görünür. Mevcut test dosyalarının mock altyapısını (useOrganization/useSession mock kalıbı) aynen izle. Koş: kırmızı.
- [ ] **Adım 3: `use-shift-counts.ts` yaz:**

```ts
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { useOrganization } from '../../hooks/use-organization';

/** İlkadım üst-panel Sabah/Öğle sayaçları: vardiyalı şubelerdeki AKTİF öğrenci
 * toplamları (RLS süzer; shift'i null şubeler sayaca girmez). */
export function useShiftCounts() {
  const { organization } = useOrganization();
  const orgId = organization?.organization.id;
  return useQuery({
    queryKey: ['shift-counts', orgId],
    enabled: Boolean(orgId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('children')
        .select('id, class:classes(shift)')
        .eq('status', 'active')
        .is('deleted_at', null);
      if (error) throw error;
      let sabah = 0;
      let ogle = 0;
      for (const satir of data ?? []) {
        const shift = (satir.class as { shift: string | null } | null)?.shift;
        if (shift === 'sabah') sabah += 1;
        else if (shift === 'ogle') ogle += 1;
      }
      return { sabah, ogle };
    },
  });
}
```

  (supabase import yolu/nested-select tipleme kalıbı için `features/children/api.ts`'e bak, aynısını izle.)
- [ ] **Adım 4: Topbar'ı klonla:** sol blokta okul-adı `<span>`'ını ŞU üçlüyle değiştir (menü düğmeleri ve sağ profil DropdownMenu AYNEN kalır):

```tsx
<span className="hidden truncate rounded-md border border-natural-border/50 bg-natural-beige px-2.5 py-1 text-caption font-bold uppercase text-natural-accent sm:inline-block">
  {LAYOUT_METIN.meb}
</span>
<span className="hidden text-caption font-light text-natural-border sm:inline">/</span>
<span className="hidden truncate text-caption font-semibold text-natural-text-strong sm:inline">{schoolName}</span>
```

  Sağ blokta DropdownMenu'dan ÖNCE sayaçlar (`useShiftCounts()`; `Sun`/`Moon` lucide'den import — ThemeToggle zaten kullanıyor, bundle'a yeni ikon girmez; yüklenirken/hatada blok render EDİLMEZ — üst panelde iskelet/hata gürültüsü olmaz, karar yorumla belgelenir):

```tsx
{sayaclar ? (
  <div className="hidden items-center gap-4 text-caption text-natural-text-muted sm:flex">
    <span className="flex items-center gap-1.5">
      <Sun aria-hidden className="size-3" /> {LAYOUT_METIN.sayac.sabah}{' '}
      <span className="font-mono font-semibold text-natural-text-strong">{sayaclar.sabah}</span>
    </span>
    <span className="flex items-center gap-1.5">
      <Moon aria-hidden className="size-3" /> {LAYOUT_METIN.sayac.ogle}{' '}
      <span className="font-mono font-semibold text-natural-text-strong">{sayaclar.ogle}</span>
    </span>
  </div>
) : null}
```

- [ ] **Adım 5: Sidebar footer'a telif bloğu** (ThemeToggle'dan SONRA):

```tsx
<div className="space-y-0.5 text-caption text-sidebar-muted">
  <p className="truncate font-semibold text-sidebar-foreground">{LAYOUT_METIN.telif.mudurluk(okulAdi)}</p>
  <p>{LAYOUT_METIN.telif.portal}</p>
  <p>{LAYOUT_METIN.telif.yil}</p>
</div>
```

  Ayrıca sidebar header'daki mono altyazı İlkadım'la hizalanır: header de `LAYOUT_METIN.telif.portal`'ı ('Anaokulu Kayıt Portalı') kullanır; eski `kabuk.portalAltBaslik` anahtarı messages.ts'ten SİLİNİR (çift tanım bırakma — İlkadım header + footer aynı metni kullanıyordu).
- [ ] **Adım 6: Yeşil + tam koşu:** hedef testler PASS → `npm run test` tamamı → `npm run build` + `npm run check:bundle` (Sun/Moon eager'dı, artış beklenmez).
- [ ] **Adım 7: Commit:** `feat(panel): üst panel İlkadım klonu (MEB rozeti + Sabah/Öğle sayaçları) + sidebar telif bloğu`

### Görev 6: "Öğrenci" terminoloji süpürmesi

**Files:**
- Modify: `apps/web/src/**` + `packages/shared/src/**` içinde kullanıcı-görünür metin taşıyan dosyalar (messages.ts dosyaları, JSX metinleri, zod hata mesajları) + assert'leri değişen testler.

**Interfaces:** Yok (yalnız metin). DB kolonları, rota yolları (`/children`), değişken/fonksiyon adları, test fixture kimlikleri DEĞİŞMEZ.

- [ ] **Adım 1: Envanter çıkar:** `git grep -niE "çocu" -- apps/web/src packages/shared/src` — her eşleşmeyi sınıfla: (a) kullanıcı-görünür string literal → DEĞİŞİR; (b) yorum/kimlik/rota → KALIR. Sayıyı rapor et.
- [ ] **Adım 2: Değiştir (Türkçe ek uyumuyla, kör bulaştır-değiştir YAPMA):** Çocuklar→Öğrenciler · Çocuk→Öğrenci · çocuk→öğrenci · çocuğu→öğrenciyi · çocuğun→öğrencinin · çocuğa→öğrenciye · çocukta→öğrencide vb. — her değişimde cümleyi OKU, ek uyumunu elle doğrula ("çocuğunuz"→"öğrenciniz" gibi iyelik halleri dahil). "Kardeş" metinleri aynen kalır.
- [ ] **Adım 3: Test assert'lerini güncelle:** `npm run test` koş; "Çocuk" bekleyen assert'leri "Öğrenci"ye çevir (davranış assert'lerine dokunma).
- [ ] **Adım 4: Kanıt taraması:** `git grep -niE "çocu" -- apps/web/src packages/shared/src` — kalan eşleşmeler YALNIZ yorum/kimlik olmalı; listeyi commit gövdesine ekle.
- [ ] **Adım 5: Commit:** `refactor(metin): kullanıcı-görünür Çocuk→Öğrenci süpürmesi (kod/DB adları değişmedi) — kullanıcı kararı 2026-08-04`

### Görev 7: Doküman senkronu + tam kapı

**Files:**
- Modify: `teknik-mimari.md` (§9 palet tablosu · §9.7 menü kimliği · §10.4b bütçe · §14.3 dalga planı · §19 kararlar)
- Modify: `CLAUDE.md` (tasarım özeti)
- Modify: `docs/superpowers/specs/2026-08-04-ilkadim-tasarim-donusu-design.md` (sekme sayısı dipnotu)

- [ ] **Adım 1: teknik-mimari.md güncelle:**
  - §9 palet: yeni açık/koyu değerler (surface `#F4FAF6`, accent `#059669`, border-subtle `#DCEAE0`) + üç yeni token (sage-light/text-strong/beige) + "başlıklar text-strong" kuralı.
  - §9.7 menü kimliği: 21 sekme + 6 kategori tablosu (bu planın envanteri) + telemetry notu ("İlkadım'da yalnız demo+dev'de görünürdü — klona alınmadı") + belgeli eklemeler listesi + Yakında deseni + `classes.shift` sayaç kararı.
  - §10.4b: 250→260 KB, gerekçe + tarih.
  - §14.3: Dalga 0.5 satırı (tamamlandı olarak) + sonraki dalgaların "ekran şablonu İlkadım'dan klonlanır" notu.
  - §19'a DÖRT karar satırı (2026-08-04): (1) AA-düzeltmesi geri alındı — %100 birebir renk kullanıcı kararı; (2) "Çocuk→Öğrenci ALINMADI" kararı KAPANDI — ürün genelinde Öğrenci; (3) tam-klon kararı (tek görsel kaynak canlı site); (4) bundle 260 KB.
- [ ] **Adım 2: CLAUDE.md tasarım özetini güncelle:** "`dark:` YASAK (MVP tek tema)" → "`dark:` öneki YASAK (tema token-tabanlı `.dark` override; iki tema — açık/koyu)"; Badge/design-guard cümleleri aynen kalır.
- [ ] **Adım 3: Spec dipnotu:** KLON bölümündeki "22 sekme" ifadelerinin yanına düzeltme notu: "(canlıda görünen 21 — 22. anahtar `telemetry` yalnız demo+dev modundaydı, klona alınmadı)".
- [ ] **Adım 4: TAM KAPI:** `apps/web` içinde `npm run test` (tamamı) → `npm run build` → `npm run check:bundle` → `npm run check:headers`; kökten pgTAP koşumu. Hepsi yeşil; sayıları rapor et.
- [ ] **Adım 5: Commit:** `docs(mimari): Dalga 0.5 senkronu — birebir palet, 21-sekme menü kimliği, 260KB bütçe, §19 klon kararları`

---

## Görev sırası ve bağımlılıklar

1 (renkler) → 2 (Yakında rotaları) → 3 (menü, 2'ye bağımlı) → 4 (şema+seed, bağımsız) → 5 (paneller; 1 ve 4'e bağımlı) → 6 (terminoloji; 3'ten sonra — menü etiketleri çakışmasın) → 7 (doküman+kapı, en son).

## Kapsam DIŞI (sonraki dalgalar)

- Ekran içeriklerinin İlkadım şablonlarına dönüştürülmesi (tablolar/kartlar) — her ekran kendi modül dalgasında (D1 veli portalı → D2 iletişim → D3 sağlık/kayıt → D4 operasyon).
- Yakında sekmelerinin gerçek modülleri; veli/öğretmen portal ekranları.
- Sekme sürükle-sırala (v1.1 — İlkadım'da da erişilemez ölü koddu).
