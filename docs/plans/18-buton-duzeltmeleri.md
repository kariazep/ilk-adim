# G18 · Buton Düzeltmeleri — Uygulama Planı

> **KAPANIŞ ŞERHİ 2026-08-21:** TARİHSEL BELGE — buradaki `git checkout -b feat/…` adımları
> 2026-08-20 tarihli dal politikasıyla YÜRÜRLÜKTEN KALKTI: repoda yalnız `dev` ve `main` yaşar,
> feature dalı AÇILMAZ, tüm iş doğrudan `dev`'de yapılır ve her iş kendi commit'iyle kapanır
> (bkz. `CLAUDE.md` → "Süreç: push/deploy"). Komut satırları kayıt olarak DEĞİŞTİRİLMEDİ.

> **Ajanlar için:** Bu plan superpowers:subagent-driven-development döngüsüyle, görev görev
> uygulanır. Adımlar onay kutusu (`- [ ]`) sözdizimiyle izlenir. Orkestrasyon: Fable planlar
> (bu belge), Opus görev kartlarını dağıtır/denetler, TÜM kod Sonnet tarafından yazılır.
> Aynı anda en fazla 3 ajan.

**Hedef:** docs/audit/04-buton-envanteri.md raporundaki 22 kesin sorunlu butonu düzeltmek ve
kullanıcı kararı verilmiş 3 kaldırma maddesini uygulamak (görev kartı:
docs/gorev-kartlari/G18-buton-duzeltmeleri.md).

**Mimari yaklaşım:** Tekrarlanan pano-kopyalama hatası tek bir yardımcı fonksiyonda
(`lib/clipboard.ts`) çözülür; sekiz çağrı noktası bu yardımcıya taşınır. Çıkış (signOut)
hataları Topbar'daki mevcut doğru kalıba (catch + `toast.error(AUTH_METIN.hata.genel)`)
getirilir. Buton stillerine/tasarımına DOKUNULMAZ (G28 kapsamı).

**Teknoloji:** React 19 + TypeScript + TanStack Query + vitest. i18n: her feature'ın kendi
`messages.ts` METIN sabitleri (ham string YASAK).

## Küresel Kısıtlar (görev kartından — her görev için geçerli)

- Onaylanmayan buton kaldırılmaz; raporda olmayan butona dokunulmaz.
- İşlevi belirsiz butona işlev uydurulmaz — kullanıcıya sorulur.
- Buton stili/tasarımı değiştirilmez (G28'de).
- Arayüz metni koda gömülmez — METIN sabitlerinden gelir.
- Commit'ler Türkçe, izinli tipler: `feat|fix|docs|test|refactor|chore`, trailer:
  `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.
- Push YOK — yalnız yerel commit.
- Dal: `feat/g18-buton-duzeltmeleri` (feat/g17-tema-duzeltmeleri üzerine).

## Bulgu → Görev eşlemesi

| Bulgu | Tip | Görev |
|---|---|---|
| S04, S05, S06, S08, S09, S10, S11, S12, S13 | YAKALANMAYAN (pano) | Görev 1-2 |
| S01, S02, S03 | YAKALANMAYAN (signOut) | Görev 3 |
| S15 | GERI_BILDIRIMSIZ (admin çıkış) | Görev 3 |
| S07 | GERI_BILDIRIMSIZ (yeniden gönder) | Görev 4 |
| S14 | GERI_BILDIRIMSIZ (yazdır tekrar tıklama) | Görev 4 |
| S16 | CIFT (takvim) | Görev 4 |
| §3.1 madde 1-2 (şerit linki + panel kısayolları) | Kaldırma kararı | Görev 5 |
| §3.1 madde 3 (/classes üst buton) | Kaldırma kararı | Görev 5 (yalnız doğrulama — kod ZATEN `classes.length > 0` koşullu, apps/web/src/routes/classes/index.tsx:89) |
| S17-S22 | OLU (dev/showcase) | Görev 6 (kullanıcı kararına göre) |
| Elle test listesi + kapanış raporu | — | Görev 7 |

---

### Görev 0: Dal aç

- [ ] `git checkout -b feat/g18-buton-duzeltmeleri` (feat/g17-tema-duzeltmeleri üzerindeyken)

### Görev 1: Pano kopyalama yardımcısı (`panoyaKopyala`) + birim testi

**Dosyalar:**
- Oluştur: `apps/web/src/lib/clipboard.ts`
- Test: `apps/web/tests/clipboard.test.ts`

**Arayüz (sonraki görevler buna bağımlı):**
`panoyaKopyala(metin: string, basariMesaji: string, hataMesaji: string): Promise<boolean>`
— başarıda `toast.success(basariMesaji)` + `true`; hatada `toast.error(hataMesaji)` + `false`.
Asla throw etmez.

- [ ] **Adım 1: Başarısız testi yaz** — `apps/web/tests/clipboard.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/components/ui/toast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { panoyaKopyala } from '../src/lib/clipboard';
import { toast } from '../src/components/ui/toast';

describe('panoyaKopyala', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('başarıda success toast gösterir ve true döner', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    await expect(panoyaKopyala('metin', 'kopyalandı', 'kopyalanamadı')).resolves.toBe(true);
    expect(toast.success).toHaveBeenCalledWith('kopyalandı');
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('yazma reddedilirse error toast gösterir ve false döner', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('izin yok')) } });
    await expect(panoyaKopyala('metin', 'kopyalandı', 'kopyalanamadı')).resolves.toBe(false);
    expect(toast.error).toHaveBeenCalledWith('kopyalanamadı');
    expect(toast.success).not.toHaveBeenCalled();
  });
});
```

- [ ] **Adım 2: Testin BAŞARISIZ olduğunu doğrula** — `npm run test -- clipboard` (apps/web
  içinde). Beklenen: `panoyaKopyala` bulunamadığı için hata.
- [ ] **Adım 3: Yardımcıyı yaz** — `apps/web/src/lib/clipboard.ts`:

```ts
import { toast } from '../components/ui/toast';

// Pano yazımı tarayıcı izni/güvensiz bağlam nedeniyle reddedilebilir; sekiz
// ekrandaki kopyala butonu bu tek yardımcıyı kullanır (denetim 04 §2, G18).
export async function panoyaKopyala(
  metin: string,
  basariMesaji: string,
  hataMesaji: string,
): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(metin);
    toast.success(basariMesaji);
    return true;
  } catch {
    toast.error(hataMesaji);
    return false;
  }
}
```

- [ ] **Adım 4: Testin geçtiğini doğrula** — `npm run test -- clipboard`. Beklenen: 2 test PASS.
- [ ] **Adım 5: Commit** — `feat(pano): panoya kopyalama yardımcısı hata bildirimiyle eklendi`

### Görev 2: Sekiz kopyala noktasını yardımcıya taşı (S04-S06, S08-S13)

**Dosyalar (Değiştir):**
1. `apps/web/src/features/onboarding/components/success-step.tsx:20-23` (S04)
2. `apps/web/src/routes/settings/members.tsx:156-159` (S05+S06 — paylaşılan `kopyala`)
3. `apps/web/src/routes/children/detail.tsx:255-262` (S08 — mutation `onSuccess` içinde)
4. `apps/web/src/features/reminders/components/hatirlatma-taslak.tsx:79-83` (S09)
5. `apps/web/src/routes/lottery/draw.tsx:326-335` (S10)
6. `apps/web/src/features/documents/components/evrak-ozet.tsx:32-35` (S11)
7. `apps/web/src/features/documents/components/tebligat-modal.tsx:76-80` (S12)
8. `apps/web/src/features/official-letter/components/resmi-yazi-modal.tsx:158-162` (S13)

İlgili `messages.ts` dosyalarına, mevcut `kopyalandi` anahtarının YANINA yeni anahtar:
`kopyalanamadi: 'Bağlantı kopyalanamadı. Tarayıcı pano erişimine izin vermiyor olabilir.'`
(metin kopyalayan ekranlarda: `'Metin kopyalanamadı. Tarayıcı pano erişimine izin vermiyor
olabilir.'`). Dosyalar: onboarding, staff (davetLinki), children (veliler.portal), reminders
(taslak), lottery (cekim.sonucOzeti), documents (ozet VE modal), official-letter.

- [ ] **Adım 1:** Her messages.ts'e `kopyalanamadi` anahtarını ekle (mevcut `kopyalandi`
  komşusu olarak; obje yolu birebir aynı seviye).
- [ ] **Adım 2:** Çağrı noktalarını dönüştür. Kalıplar:

Basit kopyala (success-step, members, draw, evrak-ozet — log YOK):

```ts
const kopyala = (link: string) =>
  panoyaKopyala(link, ONBOARDING_METIN.basari.kopyalandi, ONBOARDING_METIN.basari.kopyalanamadi);
```

(Çağrı yerlerindeki `void kopyala(...)` kullanımı aynen kalır; artık async sarmalayıcıya
gerek yok. Yerel `toast` import'u başka yerde kullanılmıyorsa kaldırılır.)

Loglu kopyala (hatirlatma-taslak, tebligat-modal, resmi-yazi-modal — log YALNIZ başarıda):

```ts
async function handleKopyala() {
  const basarili = await panoyaKopyala(draftText, taslak.kopyalandiBanner, taslak.kopyalanamadi);
  if (basarili) void logla('kopyalandi');
}
```

Mutation onSuccess içi (children/detail.tsx S08):

```ts
onSuccess: async (data) => {
  const link = parentInviteLink(data.token);
  await panoyaKopyala(link, CHILDREN_METIN.veliler.portal.kopyalandi, CHILDREN_METIN.veliler.portal.kopyalanamadi);
  if (orgId && childId) {
    void queryClient.invalidateQueries({ queryKey: childrenKeys.pendingGuardianInvites(orgId, childId) });
  }
},
```

(`panoyaKopyala` throw etmediği için invalidate artık kopyalama hatasında da çalışır.)

- [ ] **Adım 3:** `npm run test` + `npm run build` (apps/web) — hatasız.
- [ ] **Adım 4: Commit** — `fix(butonlar): pano kopyalama hatalari kullaniciya bildiriliyor (S04-S13)`

### Görev 3: signOut hata yakalama (S01-S03) + admin çıkış geri bildirimi (S15)

**Dosyalar (Değiştir):**
- `apps/web/src/routes/auth/invite.tsx:90-98` (S01)
- `apps/web/src/routes/no-organization.tsx:25-33` (S02 — `toast` import'u EKLENECEK)
- `apps/web/src/routes/subscription-expired.tsx:40-48` (S03)
- `apps/web/src/routes/admin/organizations.tsx:103-120` (S15)

Referans doğru kalıp: `topbar.tsx:93-100` — `catch { toast.error(AUTH_METIN.hata.genel) }`.

- [ ] **Adım 1:** Üç `signOut` fonksiyonuna catch dalı ekle (üçü de aynı kalıp):

```ts
const cikis = async () => {
  setSigningOut(true);
  try {
    await signOut();
    navigate('/login', { replace: true });
  } catch {
    toast.error(AUTH_METIN.hata.genel);
  } finally {
    setSigningOut(false);
  }
};
```

(invite.tsx'te fonksiyon adı `cikisVeGiris`, subscription-expired.tsx'te `cikisYap`.
`AUTH_METIN` üç dosyada da zaten import'lu; `toast` import'u eksikse
`components/ui/toast`'tan eklenir.)

- [ ] **Adım 2 (S15):** `admin/organizations.tsx` — `signingOut` state'i ekle, butona bağla:

```ts
const [signingOut, setSigningOut] = useState(false);

const cikisYap = async () => {
  setSigningOut(true);
  try {
    await signOut();
    navigate('/login', { replace: true });
  } catch {
    toast.error(PLATFORM_ADMIN_METIN.hatalar.bilinmeyen);
  } finally {
    setSigningOut(false);
  }
};
```

```tsx
<Button variant="ghost" loading={signingOut} onClick={() => void cikisYap()}>
  {PLATFORM_ADMIN_METIN.cikisYap}
</Button>
```

- [ ] **Adım 3:** `npm run build` — hatasız.
- [ ] **Adım 4: Commit** — `fix(oturum): cikis hatasi kullaniciya bildiriliyor (S01-S03, S15)`

### Görev 4: Yükleniyor/tekrar-tıklama/çift buton (S07, S14, S16)

**Dosyalar (Değiştir):**
- `apps/web/src/routes/settings/members.tsx:428-430` (S07)
- `apps/web/src/features/health/components/saglik-tablosu.tsx:73-75` (S14)
- `apps/web/src/routes/calendar/index.tsx:165` (S16)

- [ ] **Adım 1 (S07):** "Yeniden Gönder" butonuna satır-bazlı loading (children/detail.tsx'teki
  `.variables` kalıbı; invitation nesnesinde `id` alanı var — members.tsx:406):

```tsx
<Button
  variant="ghost"
  size="sm"
  loading={resendMutation.isPending && resendMutation.variables?.id === invitation.id}
  onClick={() => resendMutation.mutate(invitation)}
>
  {STAFF_METIN.davetler.islem.yenidenGonder}
</Button>
```

- [ ] **Adım 2 (S14):** Yazdırma sonrası state sıfırlanır ki aynı satıra ikinci tıklama da
  çalışsın (`window.print()` bloklayıcıdır; dönüşte diyalog kapanmıştır):

```ts
useEffect(() => {
  if (printChildId) {
    window.print();
    setPrintChildId(null);
  }
}, [printChildId]);
```

- [ ] **Adım 3 (S16):** Takvimde liste boşken üst "Yeni Etkinlik" gizlenir (kullanıcının
  /classes için verdiği kararla — §3 satır 5 — aynı kalıp; boş durumda yalnız
  EmptyState'teki "Etkinlik Ekle" kalır):

```tsx
actions={canManage && events.length > 0 ? <Button onClick={etkinlikEkle}>{CALENDAR_METIN.sayfa.yeniEtkinlik}</Button> : undefined}
```

- [ ] **Adım 4:** `npm run build` — hatasız.
- [ ] **Adım 5: Commit** — `fix(butonlar): yeniden-gonder yukleniyor durumu, yazdir tekrar tiklama, takvim cift buton (S07, S14, S16)`

### Görev 5: Onaylı kaldırmalar (§3.1 karar maddeleri)

**Dosyalar:**
- Değiştir: `apps/web/src/components/layout/app-shell.tsx:53-69` (madde 1)
- Değiştir: `apps/web/src/routes/dashboard.tsx:290-299` (madde 2)
- Değiştir: `apps/web/src/features/dashboard/messages.ts:38-39` (madde 2 — artık kullanılmayan anahtarlar)
- Doğrula (değişiklik YOK): `apps/web/src/routes/classes/index.tsx:88-92` (madde 3)

- [ ] **Adım 1 (madde 1):** TrialBanner'daki `can('org.subscription') ? <Link …>` bloğunu
  (app-shell.tsx:62-66) tamamen kaldır — şerit yalnız bilgi metni gösterir. Artık
  kullanılmayanları temizle: `usePermission` çağrısı/import'u; `Link` import'u dosyanın
  başka yerinde kullanılmıyorsa o da (satır 3'teki `Outlet, Link` — kontrol et).
  `SUBSCRIPTION_METIN.suresiBitti.aboneligiGoruntule` anahtarı SİLİNMEZ
  (subscription-expired.tsx hâlâ kullanıyor).
- [ ] **Adım 2 (madde 2):** dashboard.tsx 290-299 `{isTeacher ? (…iki kısayol…) : null}`
  bloğunu kaldır. `DASHBOARD_METIN.ogretmen.yoklamaAksiyonu` ve `.raporAksiyonu`
  anahtarlarını sil (yalnız burada kullanılıyor — doğrulandı; `ogretmen.sinirlarimBaslik`
  KALIR). `isTeacher` değişkeni ve `Button` import'u dosyada başka yerde kullanılıyorsa
  bırakılır — kullanılmıyorsa temizlenir.
- [ ] **Adım 3 (madde 3):** classes/index.tsx:89'da `canManage && classes.length > 0`
  koşulunun var olduğunu DOĞRULA (karar bu dalda zaten uygulanmış durumda — kod
  değişikliği yapılmaz, kapanış raporuna not düşülür).
- [ ] **Adım 4:** `npm run build` + `npm run lint` — hatasız (kullanılmayan import kalmadığının kanıtı).
- [ ] **Adım 5: Commit** — `fix(panel): karar geregi yinelenen butonlar kaldirildi (serit linki, ogretmen kisayollari)`

### Görev 6: /dev/showcase ölü demo butonları (S17-S22) — KULLANICI KARARINA GÖRE

**Dosyalar (Değiştir):** `apps/web/src/routes/dev/showcase/group2-section.tsx:65,93`,
`group3-section.tsx:63,165,190`, `overlay-section.tsx:81`

**KULLANICI KARARI (2026-08-11): Demo toast bağlanacak.** Altı butona tıklanınca örnek
olduğunu söyleyen bir toast gösterilir. Showcase dosyaları mevcut durumda metinleri
hardcoded tutar (dev-only rota, design-guard kapsamı ayrı) — toast metni de aynı dosya
geleneneğiyle yazılır; tek bir ortak sabit (`ORNEK_BUTON_TOAST` gibi) showcase içinde
tanımlanıp altı noktada kullanılabilir.

- [ ] **Adım 1:** 6 butona `onClick={() => toast.info(...)}` (veya showcase'deki mevcut
  toast kalıbı neyse o) bağla: group2-section.tsx:65 "Detay", :93 "Yeni Kayıt";
  group3-section.tsx:63 "Öğrenci Ekle", :165 "Düzenle", :190 "Öğrenci Ekle";
  overlay-section.tsx:81 "Kaydet".
- [ ] **Adım 2:** `npm run build` — hatasız; commit —
  `fix(showcase): olu demo butonlarina ornek toast geri bildirimi baglandi (S17-S22)`

### Görev 7: Elle test listesi + kapanış raporu

**Dosyalar:**
- Değiştir: `docs/audit/04-buton-envanteri.md` (yalnız §4 elle test listesi satırları)
- Oluştur: `docs/audit/18-buton-duzeltmeleri.md`

- [ ] **Adım 1:** §4'te davranışı değişen maddeleri güncelle:
  - Kaldırılan butonların maddeleri: "KALDIRILDI (G18)" notuyla işaretle (şerit linki,
    2 öğretmen kısayolu).
  - Kopyala butonu maddelerine beklenen sonuç ek cümlesi: "pano erişimi engelliyse hata
    bildirimi görünür".
  - Çıkış Yap maddelerine: "hata durumunda toast görünür"; admin çıkışına "tıklamada dönen
    gösterge".
  - Yeniden Gönder maddesine "işlem sırasında dönen gösterge"; Sağlık yazdır maddesine
    "aynı satıra art arda tıklanınca her seferinde yazdırma açılır"; takvim maddesine
    "liste boşken üst buton görünmez".
- [ ] **Adım 2:** `docs/audit/18-buton-duzeltmeleri.md` kapanış raporu: bulgu → çözüm
  tablosu (S01-S22 + §3.1 üç madde), /classes maddesinin "zaten uygulanmış" notu,
  koşulan komut çıktıları (build/lint/test), kalan 🔒 kullanıcı adımı (canlı duman testi).
- [ ] **Adım 3: Commit** — `docs(audit): G18 buton duzeltmeleri kapanis raporu + elle test listesi guncellendi`

### Görev 8: Son doğrulama

- [ ] `apps/web` içinde: `npm run build` + `npm run lint` + `npm run test` — üçü de temiz,
  çıktılar kapanış raporuna işlenir.
- [ ] Kabul kriterlerinin tamamı işaretlenir (görev kartı G18).

## Kapsam dışı bulgular (görev sırasında not edilecek)

- privacy.tsx:480 "İptal" metni hardcoded (rapor #59 notu) — G18 kapsamı DIŞI, rapora not.
