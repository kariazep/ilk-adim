// apps/web/tests/platform-kimlik-kalinti-bekcisi.test.ts — Y3-7 platform ve kimlik kalıntı bekçisi.
//
// Yerel Windows geçişinin Y3 aşamasında (Y3-1 … Y3-6) web dönemine ait yüzeyler söküldü: ürün sahibi
// paneli, destek modülü ve destek oturumu, platform duyuruları, web kimlik akışları (kayıt, e-posta
// doğrulama, şifre sıfırlama, dış hesapla giriş, insan doğrulaması, iki aşamalı doğrulama), halka açık
// sayfalar ve çevrimiçi ön kayıt, yapay zekâ yardımcısı ve hız sınırlayıcı. Bu bekçi sökümün geri
// sızmasını kalıcı denetler: KAPSAMLAR'daki kaynaklarda, YORUM DIŞI satırlarda DESENLER'den birine
// uyan satır kalmaz. Yorumlar muaftır (tarihçe anlatımı serbest); dize, test başlığı, iddia açıklaması,
// fikstür değeri ve değişken adı yorum DEĞİLDİR ve taranır.
//
// İstisna deseni YOKTUR. Tek muafiyet IZIN_LISTESI'dir: dosya yolu + gerekçe; her girdi en az bir
// gerçek eşleşme taşımak zorundadır (bayat izin kırmızıdır) ve izin dosya YOLUNA bağlıdır — izinli bir
// dosyanın adını içeriğinde anan başka dosya muaf olmaz. Yeni bir ihlali listeye eklemek yerine
// kalıntıyı kaynaktan silmek beklenen yoldur; liste yalnız ileride yeniden yazılacak dosyalar (hukuki
// metin, iş akışları), tarihçe sabitleri ve sökümün yokluğunu iddia eden olumsuz testler içindir.
//
// Tarama kalıbı abonelik-kalinti-bekcisi.test.ts (Y2-5a) ile aynıdır: kapsam, satır-içi seçenekli glob
// çağrılarıyla ham metin olarak okunur; yorum ayıklama ve ihlal bulma ortak yardımcıdadır
// (`kalinti-tarama.ts`, Node dosya modülü kullanılmaz). `supabase/migrations` BİLEREK taranmaz: eski
// migration dosyaları değişmez, sökülen nesneleri yaratan ve düşüren tarihçe orada kalır. Hata gönderimi
// ve kısa mesaj sağlayıcısının adları bu bekçide YOKTUR: onları bulut-bekcisi.test.ts (Y7-8; önceden
// sentry-import-bekcisi, silindi) ölçer.
import { describe, it, expect } from 'vitest';
import {
  yolNormalle,
  eslesenSatirlar as ortakEslesenSatirlar,
  ihlalBul as ortakIhlalBul,
  ihlalMesaji,
  type Ihlal,
} from './kalinti-tarama';

// ---- Kapsam -----------------------------------------------------------------------------------
// Desen kökleri: '/...' = apps/web kökü; '../../../...' = bu dosyadan repo kökü. vite:import-glob
// seçenekleri satır-içi obje literal İSTER (sabite alınamaz); bu yüzden her kapsam ayrı glob çağrısıdır.
const WEB_SRC = import.meta.glob('/src/**/*.{ts,tsx}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const WEB_TESTS = import.meta.glob('/tests/**/*.{ts,tsx}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const SHARED_SRC = import.meta.glob('../../../packages/shared/src/**/*.ts', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const FONKSIYONLAR = import.meta.glob('../../../supabase/functions/**/*.ts', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const PGTAP = import.meta.glob('../../../supabase/tests/**/*.sql', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const TOHUM = import.meta.glob('../../../supabase/seed.sql', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const OLCUM = import.meta.glob('../../../supabase/perf/*.sql', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const IS_AKISLARI = import.meta.glob('../../../.github/workflows/*.yml', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
// Y8-7 (2026-12-21): `supabase/config.toml` silindi (Supabase komut satırı aracı projeden çıktı); glob'u kalktı.

interface Kapsam {
  ad: string;
  kaynaklar: Record<string, string>;
  /**
   * Boş / daralmış glob "temiz" değil "kör" demektir: dosya sayısı bu tabanın altına inemez. Taban
   * bilerek geniş paylıdır — Y4 / Y5 silmelerinde her koşuda oynamasın.
   */
  taban: number;
}

const KAPSAMLAR: readonly Kapsam[] = [
  { ad: 'apps/web/src', kaynaklar: WEB_SRC, taban: 400 },
  { ad: 'apps/web/tests', kaynaklar: WEB_TESTS, taban: 250 },
  // Y7-7 (2026-12-15): tarayıcı e2e ağacı (`apps/web/e2e`) silindi; kapsam satırı kalktı.
  { ad: 'packages/shared/src', kaynaklar: SHARED_SRC, taban: 30 },
  { ad: 'supabase/functions', kaynaklar: FONKSIYONLAR, taban: 25 },
  { ad: 'supabase/tests', kaynaklar: PGTAP, taban: 60 },
  { ad: 'supabase/seed.sql', kaynaklar: TOHUM, taban: 1 },
  { ad: 'supabase/perf', kaynaklar: OLCUM, taban: 1 },
  { ad: '.github/workflows', kaynaklar: IS_AKISLARI, taban: 1 },
  // Y8-7 (2026-12-21): `supabase/config.toml` kapsamı kalktı (dosya silindi).
];

// ---- Desenler ---------------------------------------------------------------------------------
// Her girdi bir düzenli ifade parçası ve onun yakalaması gereken gerçekçi bir kod örneğidir. Parçalar
// `|` ile tek ifadede birleşir, büyük / küçük harf duyarsız; `g` bayrağı YOK (ortak yardımcının
// sözleşmesi). Bazı dar parçalar daha geniş bir parçanın alt kümesidir — onaylı plandaki sözcüklerle
// bire bir izlenebilirlik için ayrı yazılır. Sıra bağlayıcıdır (Y3 koşularına göre gruplu).
const DESENLER: readonly { kaynak: string; ornek: string }[] = [
  // Ürün sahibi paneli (Y3-1)
  { kaynak: 'platform[-_]?admin', ornek: "navigate('/platform-admin');" },
  { kaynak: '\\bis_platform_admin\\b', ornek: "supabase.from('profiles').select('is_platform_admin');" },
  { kaynak: 'RequirePlatformAdmin', ornek: '<RequirePlatformAdmin><Outlet /></RequirePlatformAdmin>' },
  { kaynak: 'PLATFORM_AUDIT_ACTIONS', ornek: 'PLATFORM_AUDIT_ACTIONS.includes(eylem)' },
  { kaynak: '\\badmin_[a-z]+_[a-z]', ornek: "supabase.rpc('admin_list_audit', { p_limit: 50 });" },
  // Destek, destek oturumu, platform duyurusu (Y3-2a / Y3-2b)
  { kaynak: 'support_(session|ticket|message)', ornek: "supabase.from('support_tickets').select('*');" },
  { kaynak: 'destekOturumu', ornek: 'const destekOturumu = useDestekDurumu();' },
  { kaynak: 'destekKesmeKodu', ornek: 'if (destekKesmeKodu(hata)) return;' },
  { kaynak: 'destek_yazma', ornek: "supabase.rpc('destek_yazma_karari', { p_karar: true });" },
  { kaynak: 'manage-support', ornek: "supabase.functions.invoke('manage-support', { body });" },
  { kaynak: 'platform_announcement', ornek: "supabase.from('platform_announcements').select('*');" },
  { kaynak: 'platform[-_]duyuru', ornek: "navigate('/platform-duyurular');" },
  { kaynak: 'get_my_suspended_orgs', ornek: "supabase.rpc('get_my_suspended_orgs');" },
  // Kimlik: kayıt, e-posta doğrulama, şifre sıfırlama, dış hesapla giriş, insan doğrulaması,
  // iki aşamalı doğrulama (Y3-4a / Y3-4b)
  { kaynak: 'mfa_aal2', ornek: 'create policy mfa_aal2_kapisi on public.children as restrictive' },
  { kaynak: 'mfa_recovery_codes', ornek: "supabase.from('mfa_recovery_codes').delete();" },
  { kaynak: 'mfa_oturumlarim', ornek: "supabase.rpc('mfa_oturumlarim');" },
  { kaynak: 'MfaChallengeGate', ornek: '<MfaChallengeGate>{children}</MfaChallengeGate>' },
  { kaynak: 'manage-mfa', ornek: "supabase.functions.invoke('manage-mfa', { body });" },
  { kaynak: 'eposta_dogrulanmis', ornek: 'select public.eposta_dogrulanmis();' },
  { kaynak: 'turnstile', ornek: '<Turnstile siteKey={anahtar} onSuccess={setJeton} />' },
  { kaynak: 'captchaToken', ornek: 'options: { captchaToken: jeton }' },
  { kaynak: 'signInWithGoogle', ornek: 'await signInWithGoogle();' },
  { kaynak: 'VITE_GOOGLE_GIRIS', ornek: "const acik = ortam.VITE_GOOGLE_GIRIS === 'true';" },
  { kaynak: 'signUpOwner', ornek: 'await signUpOwner(form);' },
  { kaynak: 'sendPasswordReset', ornek: 'await sendPasswordReset(eposta);' },
  { kaynak: 'resendSignupEmail', ornek: 'await resendSignupEmail(eposta);' },
  // Halka açık sayfalar + ön kayıt (Y3-3)
  { kaynak: 'prereg', ornek: "navigate('/prereg');" },
  { kaynak: 'prereg_submission', ornek: "supabase.from('prereg_submissions').insert(satir);" },
  { kaynak: 'public-prereg', ornek: "supabase.functions.invoke('public-prereg', { body });" },
  { kaynak: 'lottery_public_takip', ornek: "supabase.rpc('lottery_public_takip', { p_kod: kod });" },
  // Hız sınırlayıcı (Y3-6)
  { kaynak: 'rate_limit_(hit|peek)', ornek: "select public.rate_limit_hit('giris', 5, 60);" },
  { kaynak: 'rate_limits\\b', ornek: 'delete from public.rate_limits;' },
  { kaynak: 'assertRate', ornek: 'await assertRate(istek, anahtar);' },
  { kaynak: 'hitRate\\b', ornek: 'const kalan = await hitRate(anahtar);' },
  { kaynak: 'peekRate', ornek: 'const durum = await peekRate(anahtar);' },
  { kaynak: 'RateLimitExceededError', ornek: 'throw new RateLimitExceededError(60);' },
  { kaynak: 'hiz[-_]siniri', ornek: "import { sinirla } from '../_shared/hiz-siniri';" },
  // Yapay zekâ (Y3-5a)
  { kaynak: 'ai-assistant', ornek: "supabase.functions.invoke('ai-assistant', { body });" },
  { kaynak: 'help-center', ornek: "supabase.functions.invoke('help-center', { body });" },
  { kaynak: 'assistant\\.use', ornek: "roleCan(rol, 'assistant.use')" },
  { kaynak: 'GEMINI_API_KEY', ornek: "Deno.env.get('GEMINI_API_KEY')" },
];

const SOZCUK_KUMESI = new RegExp(DESENLER.map((d) => d.kaynak).join('|'), 'i');

// ---- İzin listesi -----------------------------------------------------------------------------
interface Izin {
  yol: string;
  gerekce: string;
}

const IZIN_LISTESI: readonly Izin[] = [
  {
    yol: 'apps/web/src/features/legal/metinler.ts',
    gerekce: 'hukuki metin gövdesi; Y10\'da yeniden yazılır, değişikliği kullanıcı onayı ister (K-YW-53)',
  },
  // Y8-7 (2026-12-21): `saas-deploy.yml` silindi; izin girdisi kalktı.
  {
    yol: 'apps/web/tests/shared/audit-actions.test.ts',
    gerekce: 'Y3 tarihçe sabiti: düşen üretici anahtarları',
  },
  {
    yol: 'apps/web/tests/functions/rol-mantik.test.ts',
    gerekce: 'olumsuz iddia: eski rol adı tanınmaz',
  },
  {
    yol: 'supabase/tests/database/15_saglamlastirma.sql',
    gerekce: 'yokluk iddiaları: sayaç tablosu, üç işlevi ve zamanlanmış işi (Y3-6); Y5 yeniden yazımında güncellenir',
  },
  {
    yol: 'supabase/tests/database/43_role_can.sql',
    gerekce: 'olumsuz iddia: kaldırılan izin anahtarı reddedilir; Y5 yeniden yazımında güncellenir',
  },
];

const IZINLI_YOLLAR: ReadonlySet<string> = new Set(IZIN_LISTESI.map((i) => i.yol));
const KENDI_YOLU = 'apps/web/tests/platform-kimlik-kalinti-bekcisi.test.ts';
const KENDI_HARIC: ReadonlySet<string> = new Set([KENDI_YOLU]);

// ---- Ortak yardımcıya bağlama -----------------------------------------------------------------
const eslesenSatirlar = (yol: string, icerik: string): Ihlal[] => ortakEslesenSatirlar(yol, icerik, SOZCUK_KUMESI);
const ihlalBul = (k: Record<string, string>, izinli: ReadonlySet<string>, haric: ReadonlySet<string>): Ihlal[] =>
  ortakIhlalBul(k, SOZCUK_KUMESI, izinli, haric);

/** Tüm kapsamlar, anahtarları depo-göreli yola çevrilmiş tek harita. */
const TUM_ICERIK: Record<string, string> = {};
for (const kapsam of KAPSAMLAR) {
  for (const [anahtar, icerik] of Object.entries(kapsam.kaynaklar)) {
    TUM_ICERIK[yolNormalle(anahtar)] = icerik;
  }
}

describe('platform ve kimlik kalıntı bekçisi (Y3-7)', () => {
  it('kapsam özdenetimi: her glob gerçekten dosya buluyor', () => {
    // Boş glob sonucu "temiz" değil "kör" demektir (yol kayması bu iddiayla yakalanır).
    for (const kapsam of KAPSAMLAR) {
      const sayi = Object.keys(kapsam.kaynaklar).length;
      expect(sayi, `${kapsam.ad}: ${sayi} dosya, taban ${kapsam.taban}`).toBeGreaterThanOrEqual(kapsam.taban);
    }
  });

  it('öz-test: her desen kendi örneğini yakalar', () => {
    expect(DESENLER).toHaveLength(41);
    for (const { kaynak, ornek } of DESENLER) {
      expect(new RegExp(kaynak, 'i').test(ornek), `${kaynak} ← ${ornek}`).toBe(true);
      expect(eslesenSatirlar('apps/web/src/ornek.tsx', `${ornek}\n`), ornek).toHaveLength(1);
    }
  });

  it('öz-test: kod satırındaki sözcük yakalanır; // /* */ -- # yorumlarındaki yakalanmaz', () => {
    const sahte: Record<string, string> = {
      '/src/kod.ts': "export const a = 'turnstile';\nexport const b = 1;\n",
      '/src/satir-yorumu.ts': '// prereg\nexport const b = 1; // captchaToken\n',
      '/src/blok-yorumu.tsx':
        '/* manage-mfa\n   help-center */\nexport const b = 1;\nexport const x = <p>{/* hitRate */}</p>;\nexport const y = <RequirePlatformAdmin />;\n',
      '/src/blok-sonrasi.ts': "/* gecmis */ export const c = 'signUpOwner';\n",
      '../../../supabase/tests/database/a.sql': "-- rate_limits\nselect 1; /* mfa_aal2 */\nselect 'prereg';\n",
      '../../../supabase/tests/database/b.sql': "select '--turnstile';\n/* a /* iç */ prereg */\nselect 2;\n",
      '../../../.github/workflows/a.yml': '# turnstile\nrun: echo ok # prereg\nenv: VITE_GOOGLE_GIRIS\n',
      // Y8-7 (2026-12-21): `supabase/config.toml` yorum örneği kalktı (dosya ve kapsamı silindi).
    };
    const bulunan = ihlalBul(sahte, new Set(), new Set()).map((x) => ({ dosya: x.dosya, satir: x.satir }));
    expect(bulunan).toEqual([
      { dosya: '.github/workflows/a.yml', satir: 3 },
      { dosya: 'apps/web/src/blok-sonrasi.ts', satir: 1 },
      { dosya: 'apps/web/src/blok-yorumu.tsx', satir: 5 },
      { dosya: 'apps/web/src/kod.ts', satir: 1 },
      { dosya: 'supabase/tests/database/a.sql', satir: 3 },
      { dosya: 'supabase/tests/database/b.sql', satir: 1 },
    ]);
  });

  it('öz-test: yaşayan adlar yakalanmaz', () => {
    // Geniş desenlerin bugün yaşayan koddaki komşuları: biri yakalanırsa desen daraltılır.
    const yasayanAdlar = [
      'mapReportError(error)',
      'over_request_rate_limit',
      '[auth.rate_limit]',
      'admin_email = "admin@email.com"',
      "roller: ['owner', 'admin']",
      'lottery_sahne_durum',
      'lottery_sahne_yuk',
      'request_ip()',
      'reminders.use',
      'manage-attendance-alerts',
      'on_kayit_basvurusu',
      'hataGunlugeYaz',
    ];
    expect(yasayanAdlar).toHaveLength(12);
    for (const ad of yasayanAdlar) {
      expect(eslesenSatirlar('apps/web/src/yasayan.ts', `${ad}\n`), ad).toEqual([]);
      expect(eslesenSatirlar('supabase/tests/database/yasayan.sql', `${ad}\n`), ad).toEqual([]);
    }
  });

  it('öz-test: Türkçe büyük İ ve ASCII büyük I yazımı yakalanır', () => {
    const sahte: Record<string, string> = {
      '/src/buyuk-i.ts': "export const a = 'PLATFORM_ADMİN';\nexport const b = 'TURNSTİLE';\n// PLATFORM_ADMİN TURNSTİLE\n",
      '/src/ascii-i.ts': "export const c = 'PLATFORM_ADMIN';\nexport const d = 'TURNSTILE';\n// PLATFORM_ADMIN TURNSTILE\n",
    };
    const bulunan = ihlalBul(sahte, new Set(), new Set()).map((x) => ({ dosya: x.dosya, satir: x.satir }));
    expect(bulunan).toEqual([
      { dosya: 'apps/web/src/ascii-i.ts', satir: 1 },
      { dosya: 'apps/web/src/ascii-i.ts', satir: 2 },
      { dosya: 'apps/web/src/buyuk-i.ts', satir: 1 },
      { dosya: 'apps/web/src/buyuk-i.ts', satir: 2 },
    ]);
  });

  it('öz-test: izin dosya YOLUNA bağlıdır; izinli dosyanın adını anan başka dosya yakalanır', () => {
    const izinliYol = 'apps/web/src/features/legal/metinler.ts';
    const sahte: Record<string, string> = {
      '/src/features/legal/metinler.ts': "export const m = 'turnstile';\n",
      '/src/baska.ts': `export const dosya = '${izinliYol}';\nexport const a = 'prereg';\n`,
      '/src/ucuncu.ts': `// ${izinliYol} izinlidir\nexport const a = 'captchaToken';\n`,
    };
    const izinli = new Set([izinliYol]);
    const bulunan = ihlalBul(sahte, izinli, new Set()).map((x) => x.dosya);
    expect(bulunan).toEqual(['apps/web/src/baska.ts', 'apps/web/src/ucuncu.ts']);
    // İzin kaldırılınca izinli dosyanın kendisi de yakalanır; hariç tutulan dosya hiç yakalanmaz.
    expect(ihlalBul(sahte, new Set(), new Set()).map((x) => x.dosya)).toContain(izinliYol);
    expect(ihlalBul(sahte, new Set(), new Set([izinliYol])).map((x) => x.dosya)).not.toContain(izinliYol);
  });

  it('öz-test: bekçi kendi dosyasını açıkça dışlar, aynı içerik başka adla yakalanır', () => {
    // Vite, glob sonucundan çağıran modülü zaten çıkarır; açık dışlama o davranışa yaslanmadan aynı
    // sonucu garanti eder (bu dosyanın kendi desen listesi kalıntı sayılmaz).
    const icerik = "export const a = 'prereg';\n";
    const kendi = { '/tests/platform-kimlik-kalinti-bekcisi.test.ts': icerik };
    expect(ihlalBul(kendi, new Set(), KENDI_HARIC)).toEqual([]);
    expect(ihlalBul(kendi, new Set(), new Set())).toHaveLength(1);
    expect(ihlalBul({ '/tests/baska-bekci.test.ts': icerik }, new Set(), KENDI_HARIC)).toHaveLength(1);
  });

  it('izin listesi: tam 5 girdi, benzersiz yol, gerekçeli', () => {
    // Y7-7 (2026-12-15): `.github/workflows/saas-e2e.yml` silindi (K-Y7-30), girdisi kalktı, 8 → 7.
    // Y7-8 (2026-12-16): `saas-ci.yml`den sahte derleme ortam değişkenleri kalktı (K-Y7-34), eşleşmesi kalmadı;
    // girdisi kalktı, 7 → 6.
    // Y8-7 (2026-12-21): `saas-deploy.yml` silindi, girdisi kalktı, 6 → 5.
    expect(IZIN_LISTESI).toHaveLength(5);
    expect(IZINLI_YOLLAR.size).toBe(5);
    for (const izin of IZIN_LISTESI) expect(izin.gerekce.trim().length, izin.yol).toBeGreaterThan(10);
  });

  it.each(IZIN_LISTESI.map((i) => i.yol))(
    'izin girdisi %s: dosya var ve en az 1 yorum-dışı eşleşme taşıyor (bayat izin kırmızıdır)',
    (yol) => {
      const icerik = TUM_ICERIK[yol];
      expect(icerik, `${yol}: dosya kapsamda bulunamadı`).toBeDefined();
      expect(eslesenSatirlar(yol, icerik).length, `${yol}: izinli ama eşleşme yok`).toBeGreaterThanOrEqual(1);
    },
  );

  it('kalıntı: izin dışı yorum-dışı eşleşme yok', () => {
    const ihlaller = ihlalBul(TUM_ICERIK, IZINLI_YOLLAR, KENDI_HARIC);
    expect(ihlaller.length, ihlalMesaji('Platform / kimlik kalıntısı', ihlaller)).toBe(0);
  });
});
