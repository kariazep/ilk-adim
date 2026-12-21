# G76 — Küçük Borç Süpürmesi (Envanter Rev. 2 P2) — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` iş akışıyla koşulur (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler). Fable kod yazmaz.
> Her Workflow çağrısından ÖNCE `cd "E:/Proje/Kayıt"`. Bağımsız iş; temiz çalışma ağacıyla başlanır (`git status` boş, `dev` dalı, HEAD `7e8e975d`).

**Hedef:** Envanter Rev. 2 (`docs/superpowers/plans/2026-09-21-kalan-isler-envanteri-rev2.md`) §B1/§B2'nin sıfır-riskli kalemlerini tek dalgada
kapatmak: son ham `<button>` (kura sahne düğmesi) `Button`'a taşınır ve design-guard istisnası düşer · `components/ui` → `features/` yönündeki
tek içe aktarım (toast) kaldırılır ve bekçiye bağlanır · KVKK "Bu sayfada" çıpası bölüm koşuluyla birebir olur · `documents` debounce ref'i
render gövdesinden çıkar · 5 bayat yorum / 1 bayat test başlığı / 2 ölü sözlük anahtarı / 1 arayüz tipi / 1 test fikstürü düzeltilir.

**Mimari:** Hiçbir sözleşme değişmez; migration/RPC/RLS/EF davranışı YOK (EF'te yalnız 2 yorum satırı). Toast tekilleştirme metinleri
`components/ui/messages.ts` (`UI_METIN`) altına taşınır, `features/support-session/messages.ts` AYNI dizeleri oradan referans eder — dizeler
bayt-bayt aynı kalır, tüketiciler ve `toast-tekil.test.ts` değişmeden yeşil kalır. design-guard'a yeni bekçi: `components/ui/*` hiçbir dosyası
`../../features/` ithal etmez.

**Stack:** React 19 + react-router 7 + TanStack Query + Radix + Tailwind v4 token'ları; vitest (jsdom); Deno EF; pgTAP (yalnız yorum).

**Spec:** bu planın §0'ı (keşif + karar kaydı). Kaynak: envanter Rev. 2 §B1.1, B1.2, B1.4, B1.5, B1.7, B1.8, B2.1, B2.2, B2.9, B2.12 ve raporlar
56 §6, 57 §6, 63 §5, 67 §5, 70 §5.

---

## §0 Keşif ve karar kaydı (Fable, 2026-09-21)

| # | Kalem | Bulgu / karar |
|---|---|---|
| K1 | B1.9 `baslikZorunlu` "zorunluluk + uzunluk tek metinde" | **BAYAT** — `duyuru-form-dialog.tsx:62` `min(1, H.baslikZorunlu).max(120, H.baslikUzun)`, `platform-duyuru/messages.ts:88` `'Başlık zorunlu.'` — iki metin zaten ayrı. Plana GİRMEZ; envanter §0'a taşınır. |
| K2 | B1.6 `MFA_METIN.hatalar` çift görev · B2.3 çip X 4 px | **ERTELENDİ** (rapor 66 §5 #2 düşük; rapor 56 §6 #4 "kabul") — davranış yok, görünmez; P4 sepetinde kalır. |
| K3 | B2.1 kura sahne düğmesi | `button.tsx`'te `link` varyantı YOK (primary/secondary/ghost/danger; sm/md/lg). Yeni varyant AÇILMAZ (tasarım sistemi + showcase işi). `Button variant="ghost" size="sm"` + `className` ile bağlantı görünümü: `h-auto p-0 text-caption text-natural-accent underline-offset-4 hover:bg-transparent hover:underline`. Mevcut odak halkası cva tabanından gelir (kura.tsx'teki elle `focus-visible:*` sınıfları düşer). |
| K4 | B2.12 toast metinleri | `SUPPORT_SESSION_METIN.hatalar.{destek_oturumu_yasak, salt_okuma, bakim_modu}` üç dize `UI_METIN.toastTekil` altına taşınır; support-session sözlüğü bu üç anahtarı `UI_METIN.toastTekil.*`'dan okur (dize DEĞİŞMEZ). `components/ui/` içinde başka `features/` importu YOK (`grep -rn "from '../../features" apps/web/src/components/ui/` = yalnız `toast.tsx:7`). |
| K5 | B2.2 KVKK çıpası | `buSayfadaBolumleri` useMemo'su (`kvkk.tsx:169-178`) `childId`'ye bakar; bölüm (`:575`) `childId && !consentsQuery.isPending && !consentsQuery.isError` ile render edilir. Memo `consentsQuery` tanımından (`:204`) SONRAYA taşınır ve aynı üç koşulu kullanır. Rules of Hooks: memo yine erken dönüşlerden ÖNCE, koşulsuz. |
| K6 | B2.9 `documents/index.tsx:162` | `debounceRef.current = {…}` render gövdesinden `useEffect(() => { debounceRef.current = { filters, pushFilters }; })` (bağımlılık dizisi YOK — her commit sonrası) biçimine geçer. Zamanlayıcı 300 ms sonra ref'i okuduğu için davranış birebir; mevcut `documents.test.tsx:1502-1530` Select-sırasında-debounce senaryosu aynen kanıt. |
| K7 | B1.4 ölü `vazgec` anahtarları | `ConfirmDialog` yalnız `confirmLabel` alır (vazgeç metni `UI_METIN.confirmDialog.vazgec`); `distribution/messages.ts`'te `kapsamaDonOnay.vazgec` (:135) VE `uygulaOnay.vazgec` (:142) ikisi de kullanılmıyor (`grep -rn "\.vazgec" apps/web/src/features/distribution apps/web/tests/features/distribution` = 0). İkisi de kaldırılır. |
| K8 | B1.7 `useImlecliListe.dahaFazla` | Arayüz `() => void` (`use-imlecli-liste.ts:42`), uygulama `async function dahaFazla()` → `() => Promise<void>`. Tek tüketici `audit-listesi.tsx:620` `onClick={() => dahaFazlaYukle()}` — TS'te `MouseEventHandler` dönüşü serbest; `no-misused-promises` kuralı ESLint'te YOK. Tüketici değişmez. |
| K9 | B1.1 EF yorumları | `ai-assistant/index.ts:593` yorumu DOĞRU (üyelikte aynı havuz, destek oturumunda ayrı havuz); bayat olanlar yalnız `:765` ve `:955` ("chat İLE AYNI HAVUZ. ───"). |
| K10 | B1.5 pgTAP 93 `~` satır referansları | `:102` (satır ~139), `:109` (satır ~277), `:201` (satır ~99-113), `:205` (satır ~139) — gerçek konumlar `:148/:160` (`set local role authenticated`), `:190` (`create temp table t93_tumu`), `:99-113` blok. Satır numarası YERİNE adlandırılmış blok etiketi kullanılır (yeniden bayatlamasın): dosyaya `-- [A] Karşılaştırma tarafı`, `-- [B] set local role authenticated (ilk)`, `-- [C] t93_tumu` işaretçileri konur, yorumlar `bkz. [A]` biçimine döner. Yalnız yorum satırı değişir. |
| K11 | B1.2 bayat "Verilerimi İndir" | Güncel düğmeler `PARENT_PORTAL_METIN.…indirmeButonu = 'JSON olarak indir'` + Excel eşi (G69 F). `privacy/messages.ts:103,112` yorumları ve `parent-portal.test.tsx:2655` it() başlığı `veriPaketiIndir` / "JSON olarak indir" diline çekilir. |

## Küresel kısıtlar

- Migration/RPC/RLS YOK. EF'te yalnız yorum (`deno check` temiz). Yeni npm paketi YOK. Yeni kullanıcıya görünen metin YOK (taşınan
  dizeler bayt-bayt aynı). Ham `<button>`/`<input>` (ürün kodunda), ham hex, `dark:`, rastgele ölçü YASAK. `react-hooks/exhaustive-deps` 0.
- Bekçiler yeşil: `tests/design-guard.test.ts` (istisna listesi "bayat değil" testi dahil), `kontrast`, `appshell-lazy-guard`,
  `h1-parite-guard`, `toast-tekil`, `ef-cors-guard`.
- Sonnet'ler `npm run build` koşmaz, commit atmaz, atanmamış dosyaya dokunmaz (`engeller` alanına yazar); hedefli `npx vitest run <dosya>` +
  `npx tsc --noEmit` (apps/web içinde) + EF için `npx -y deno@2.9.6 check supabase/functions/ai-assistant/index.ts`.
- Opus kapısı: `git diff --name-only` sahiplik; `tsc`; listelenen vitest dosyaları; grep ölçütleri **yorum dışı** satırlarda ölçülür
  (G74 dersi); "yalnız yorum değişti" ölçütleri `git diff -U0 <dosya> | grep -E '^[-+]' | grep -vE '^(\+\+\+|---)' | grep -vE '^[-+]\s*(//|--|\*|/\*)'`
  ile ölçülür (kod satırı diff'i 0 olmalı).
- `frontend-design` skill'i kura düğmesi görünümü için devrede (bağlantı görünümlü düğme; tasarım dili değişmez).

---

## Dalga A — Kod (1 koşu · `G76-A`) — Sonnet-A ‖ Sonnet-B

> **A KAPANDI 2026-09-21** — `wf_7832242d` (4 ajan ≈ 0,56 M, 19,4 dk, kabul tur 0). Commit'ler `ef4342a1` (Sonnet-A) · `9096c403`
> (Sonnet-B). Opus: dosya sayısı 14 → 16 düzeltmesi; Sonnet-A kartına A6-b (mevcut "çocuk seçilince VAR" testinde senkron assert →
> `waitFor`) eklendi; düşük not: A6, A5'ten önce uygulandı (mutasyon c ile telafi). Fable kapısı: build 917 ms, bundle 241,85 KB,
> TAM vitest 383 / 6883, lint 0, deno 0. Rapor `docs/audit/76-kucuk-borc-supurmesi.md`.

**Arayüz (ÖNCEDEN sabit):**

| Öğe | Sözleşme |
|---|---|
| `components/ui/messages.ts` | `UI_METIN.toastTekil = { destekOturumuYasak: 'Bu işlem destek oturumunda yapılamaz.', saltOkuma: 'Bu destek oturumu salt-okuma; kayıt değiştirilemez.', bakimModu: 'Sistem bakımda; değişiklikler geçici olarak kapalı.' }` (`as const` içinde). |
| `features/support-session/messages.ts` | `hatalar.destek_oturumu_yasak: UI_METIN.toastTekil.destekOturumuYasak`, `hatalar.salt_okuma: UI_METIN.toastTekil.saltOkuma`, `hatalar.bakim_modu: UI_METIN.toastTekil.bakimModu` — dosya başına `import { UI_METIN } from '../../components/ui/messages';` (yaprak modül kalır: `messages.ts` react/query/supabase içermez). Diğer anahtarlar AYNEN. |
| `components/ui/toast.tsx` | `TEKILLESEN_METINLER = new Set([UI_METIN.toastTekil.destekOturumuYasak, UI_METIN.toastTekil.saltOkuma, UI_METIN.toastTekil.bakimModu])`; `features/` importu KALKAR; `:36-41` yorumundaki "support-session/messages.ts YAPRAK modüldür…" cümlesi "metinler `UI_METIN.toastTekil`te; support-session sözlüğü aynı sabitleri referans eder (§9.4 md.3 yön kuralı)" olarak güncellenir. |
| `features/platform-admin/use-imlecli-liste.ts` | `dahaFazla: () => Promise<void>;` (`:42`). |
| `tests/routes/kura.test.tsx` `renderPage` | `return { ...render(<QueryClientProvider …><RouterProvider router={router} /></QueryClientProvider>), router };` — mevcut `const { container } = renderPage(…)` çağrıları aynen çalışır. |

### Sonnet-A — UI/davranış: kura düğmesi + bekçiler + KVKK çıpası + documents ref + toast yön düzeltmesi

**Dosyalar (yalnız bunlar):**
- Modify: `apps/web/src/routes/kura.tsx` (:668-681 sahne modu düğmesi)
- Modify: `apps/web/tests/design-guard.test.ts` (:111 istisna satırı; yeni bekçi `describe`)
- Modify: `apps/web/tests/routes/kura.test.tsx` (:42-51 `renderPage`; yeni test)
- Modify: `apps/web/src/routes/settings/kayit/kvkk.tsx` (:161-178 memo → :204 sonrası; :575 koşulu memo ile ortak)
- Modify: `apps/web/tests/routes/settings-privacy.test.tsx` (yeni 2 test, "G55 Dalga 3" describe'ı içine)
- Modify: `apps/web/src/routes/documents/index.tsx` (:150-172)
- Modify: `apps/web/src/components/ui/messages.ts`, `apps/web/src/components/ui/toast.tsx` (:7, :36-45), `apps/web/src/features/support-session/messages.ts` (`hatalar` bloğu)

**Adımlar:**

- [ ] **A1. Kura sahne düğmesi — önce kırmızı test.** `kura.test.tsx` `renderPage` `router`'ı da döndürür. `KuraPage — ?sahne=1` describe'ının
  ALTINA yeni describe:

```tsx
describe('KuraPage — "Sahne modu" düğmesi (G76 — Button, ham <button> değil)', () => {
  it('drawn kurada düğme role=button ile bulunur; tıklayınca ?sahne=1 yazılır ve düğme kaybolur', async () => {
    const veri = await fazBVerisiUret({ status: 'drawn' });
    mockedFetchKuraStatus.mockResolvedValue({
      status: 'drawn', ceremonyStage: 'cekildi', ceremonyAt: veri.ceremonyAt, serverNow: new Date().toISOString(),
      drawnAt: veri.drawnAt, approvedAt: null, lockNo: 1, unlockCount: 0, eventCount: 1, publicUntil: veri.publicUntil,
    });
    mockedFetchKuraPublicPayload.mockResolvedValue(veri);
    const { router } = renderPage('a1b2c3d4e5f6a7b8');

    const dugme = await screen.findByRole('button', { name: KURA_PUBLIC_METIN.sahneModu.ac }, { timeout: 3000 });
    // Button cva tabanı — ham <button>'da `inline-flex` YOKTU (mutasyon kanıtı: kura.tsx'te Button → ham <button> geri alınırsa kırmızı).
    expect(dugme.className).toContain('inline-flex');
    expect(dugme.className).toContain('hover:underline');
    await userEvent.click(dugme);

    await waitFor(() => expect(router.state.location.search).toBe('?sahne=1'));
    expect(screen.queryByRole('button', { name: KURA_PUBLIC_METIN.sahneModu.ac })).not.toBeInTheDocument();
  });
});
```
  (`userEvent`/`waitFor` dosyada ithal değilse `@testing-library/user-event` + `@testing-library/react`'ten eklenir — dosyanın mevcut
  kalıbı neyse o.) Koş: `npx vitest run tests/routes/kura.test.tsx -t "Sahne modu"` → **KIRMIZI** (`inline-flex` ham düğmede yok).

- [ ] **A2. Uygula.** `kura.tsx` `:675-681` ham `<button …>` → `<Button type="button" variant="ghost" size="sm" className="h-auto p-0 text-caption text-natural-accent underline-offset-4 hover:bg-transparent hover:underline" onClick={() => sahneParametresiAyarla(true)}>{t.sahneModu.ac}</Button>`.
  `Button` dosyada ithal değilse `import { Button } from '../components/ui/button';` (dosyadaki mevcut `components/ui` import yolu kalıbı).
  `design-guard.test.ts:111` `/src/routes/kura.tsx` istisna satırı SİLİNİR. Koş: `npx vitest run tests/routes/kura.test.tsx tests/design-guard.test.ts` → yeşil
  (istisna silinmezse "istisna listesi bayat değil" testi kırmızı — çift yönlü kanıt).

- [ ] **A3. Yeni bekçi — `components/ui` → `features/` yön kuralı (önce kırmızı).** `design-guard.test.ts`'e:

```ts
describe('components/ui yön bekçisi (§9.4 md.3 — ui, features/ ithal etmez)', () => {
  it("components/ui/* hiçbir dosyası '../../features/' ithal etmez", () => {
    const ihlal = ALL_FILES.filter(
      (f) => f.startsWith('/src/components/ui/') && /from\s+['"]\.\.\/\.\.\/features\//.test(ALL_SOURCES[f]),
    );
    expect(ihlal).toEqual([]);
  });
});
```
  Koş → **KIRMIZI** (`/src/components/ui/toast.tsx`). (`ALL_FILES`/`ALL_SOURCES` dosyada mevcut — `hamIhlal` ile aynı kaynak.)

- [ ] **A4. Toast metinlerini taşı.** Arayüz tablosundaki üç değişiklik (`ui/messages.ts` → `support-session/messages.ts` → `toast.tsx`).
  Koş: `npx vitest run tests/design-guard.test.ts tests/components/toast-tekil.test.ts` → yeşil; `npx tsc --noEmit` 0.
  Kanıt: `grep -rn "from '../../features" apps/web/src/components/ui/` = 0; `git diff` `support-session/messages.ts`'te üç dize literali
  SİLİNİP `UI_METIN.toastTekil.*` referansı GELDİ, başka anahtar değişmedi.

- [ ] **A5. KVKK çıpası — önce kırmızı test.** `settings-privacy.test.tsx` "G55 Dalga 3" describe'ına (`:1653`) iki test; mevcut 9-link testi
  ile AYNI mock kurulumu (`mockedUseOrganization`, `mockedFetchConsentChildren.mockResolvedValue([child()])`):

```tsx
  it('rıza sorgusu SÜRERKEN "Rıza Tarihçesi" çıpası listede YOK (8 link), çözülünce gelir (9)', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([child()]);
    let coz!: (v: never[]) => void;
    mockedFetchChildConsents.mockReturnValue(new Promise((r) => { coz = r; }));
    renderPage();
    await waitFor(() => expect(mockedFetchChildConsents).toHaveBeenCalled());
    const nav = screen.getByRole('navigation', { name: SETTINGS_METIN.kabuk.buSayfada });
    expect(within(nav).queryByRole('link', { name: PRIVACY_METIN.tarihce.baslik })).not.toBeInTheDocument();
    expect(within(nav).getAllByRole('link')).toHaveLength(8);
    coz([]);
    await screen.findByRole('heading', { name: PRIVACY_METIN.tarihce.baslik });
    expect(within(nav).getAllByRole('link')).toHaveLength(9);
  });

  it('rıza sorgusu HATA verince "Rıza Tarihçesi" çıpası listede YOK', async () => {
    mockedUseOrganization.mockReturnValue(orgValue());
    mockedFetchConsentChildren.mockResolvedValue([child()]);
    mockedFetchChildConsents.mockRejectedValue(new Error('bilinmeyen'));
    renderPage();
    await waitFor(() => expect(mockedFetchChildConsents).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: PRIVACY_METIN.tarihce.baslik })).not.toBeInTheDocument(),
    );
    const nav = screen.getByRole('navigation', { name: SETTINGS_METIN.kabuk.buSayfada });
    expect(within(nav).queryByRole('link', { name: PRIVACY_METIN.tarihce.baslik })).not.toBeInTheDocument();
  });
```
  Esas ölçüt link SAYISI (8 → 9); `name` eşleşmesi için `BuSayfada` bileşeninin link metnine bak (`KVKK_BU_SAYFADA_BOLUMLERI[].ad` =
  `PRIVACY_METIN.tarihce.baslik`). Test `createQueryClient`'ında `retry` kapalıysa hata anında düşer; açıksa `waitFor` `{ timeout: 3000 }`.
  Koş → **KIRMIZI** (ilk test pending'de 8 bekler, bugün 9 gelir).

- [ ] **A6. Uygula.** `kvkk.tsx`: `buSayfadaBolumleri` memosu `consentsQuery` tanımının (`:204-209`) ALTINA taşınır; koşul
  `(b.id !== 'ayar-riza-tarihcesi' || (Boolean(childId) && !consentsQuery.isPending && !consentsQuery.isError))`, bağımlılık
  `[denetimYetkili, childId, consentsQuery.isPending, consentsQuery.isError]`. `:161-168` yorumu "sorgu sürerken/hata verirken de gizlenir
  (bölüm koşuluyla birebir — G56 §6 #2)" cümlesiyle güncellenir. `:575` bölüm koşulu DEĞİŞMEZ. Koş: `npx vitest run tests/routes/settings-privacy.test.tsx` → yeşil.

- [ ] **A7. `documents/index.tsx` ref yazımı.** `:162` `debounceRef.current = { filters, pushFilters };` satırı → hemen altına
  `useEffect(() => { debounceRef.current = { filters, pushFilters }; });` (bağımlılık dizisi yok). `:150-161` yorumuna "ref her commit'ten
  sonra efektle güncellenir (render gövdesinde yazılmaz — React rehberi)" eklenir. Koş: `npx vitest run tests/routes/documents.test.tsx` →
  yeşil (1502-1530 Select-sırasında-debounce senaryosu dahil); `npx eslint src/routes/documents/index.tsx` 0 (exhaustive-deps: dizisiz efekt serbest).

- [ ] **A8. Kapanış (Sonnet-A).** `npx tsc --noEmit` 0; `npx vitest run tests/routes/kura.test.tsx tests/design-guard.test.ts tests/components/toast-tekil.test.ts tests/routes/settings-privacy.test.tsx tests/routes/documents.test.tsx tests/kontrast.test.ts` yeşil;
  `npx eslint src/routes/kura.tsx src/routes/settings/kayit/kvkk.tsx src/routes/documents/index.tsx src/components/ui src/features/support-session` 0.

**Kabul ölçütleri (Sonnet-A):**
1. `grep -n "<button" apps/web/src/routes/kura.tsx` (yorum dışı) = 0; `design-guard.test.ts` istisna listesinde `kura.tsx` YOK; "istisna listesi bayat değil" testi yeşil.
2. `kura.test.tsx` yeni test yeşil; mutasyon kanıtı: `Button` → ham `<button>` geri alınınca `inline-flex` asserti kırmızı (Sonnet raporunda komut + çıktı).
3. `grep -rn "from '../../features" apps/web/src/components/ui/` = 0; yeni yön bekçisi yeşil; mutasyon: `toast.tsx`'e eski import geri konunca kırmızı.
4. `toast-tekil.test.ts` DEĞİŞMEDEN yeşil; `support-session/messages.ts` üç anahtarın DEĞERİ bayt-bayt aynı (test dosyası aynı dizeleri `SUPPORT_SESSION_METIN` üzerinden okur).
5. `settings-privacy.test.tsx` iki yeni test yeşil (pending → 8 link, çözülünce 9; hata → çıpa yok); mevcut 9-link testi yeşil.
6. `documents.test.tsx` yeşil; `git diff -U0 apps/web/src/routes/documents/index.tsx` kod satırı değişimi yalnız `debounceRef.current` atamasının efekte alınması.
7. `tsc` 0, eslint 0 (listelenen dosyalar), `react-hooks/exhaustive-deps` uyarısı 0.

### Sonnet-B — Hijyen: bayat yorumlar, ölü anahtarlar, arayüz tipi, fikstür

**Dosyalar (yalnız bunlar):**
- Modify: `supabase/functions/ai-assistant/index.ts` (:765, :955 — yalnız yorum)
- Modify: `apps/web/src/features/privacy/messages.ts` (:101-116 yorum bloğu)
- Modify: `apps/web/tests/routes/parent-portal.test.tsx` (:2655 it() başlığı)
- Modify: `apps/web/src/features/distribution/messages.ts` (:135, :142)
- Modify: `apps/web/src/features/platform-admin/use-imlecli-liste.ts` (:42)
- Modify: `supabase/tests/database/93_g43_liste_rpc.sql` (:99-113 blok başı, :102, :109, :148, :190, :201, :205 — yalnız `--` yorum satırları)
- Modify: `apps/web/tests/ui/group3a.test.tsx` (:88, :103)

**Adımlar:**

- [ ] **B1. EF yorumları.** `ai-assistant/index.ts:765` ve `:955` `// ── Kapı 3: hiz_siniri — chat İLE AYNI HAVUZ. ───…` →
  `// ── Kapı 3: hiz_siniri — anahtar oranAnahtari(baglam, organizationId): üyelikte chat ile aynı havuz, destek yazma oturumunda assistant-destek:{org} (G57 B1). ──`.
  Koş: `npx -y deno@2.9.6 check supabase/functions/ai-assistant/index.ts` → 0 hata. Kanıt: `grep -c "chat İLE AYNI HAVUZ\. ─" supabase/functions/ai-assistant/index.ts` = 0;
  `git diff -U0` kod satırı 0.

- [ ] **B2. "Verilerimi İndir" bayatlığı.** `privacy/messages.ts:101-116` yorum bloğunda "Verilerimi İndir" (2 yer) → `veriPaketiIndir`
  düğmeleri ("JSON olarak indir" / "Excel olarak indir", G69 F) ve `kvkk-karti.tsx`'teki "Verilerim (KVKK)" kartı ifadesi; anlam korunur.
  `parent-portal.test.tsx:2655` it başlığı → `'"JSON olarak indir" tıklanınca veriPaketiIndir seçili çocuk+org ile çağrılır ve buton loading gösterir'`.
  Koş: `npx vitest run tests/routes/parent-portal.test.tsx -t "JSON olarak indir"` → yeşil. Kanıt: `grep -rn "Verilerimi İndir" apps/web/src apps/web/tests` = 0.

- [ ] **B3. Ölü `vazgec` anahtarları.** `distribution/messages.ts` `kapsamaDonOnay.vazgec` (:135) ve `uygulaOnay.vazgec` (:142) satırları
  SİLİNİR. Koş: `npx tsc --noEmit` 0; `npx vitest run tests/features/distribution` yeşil. Kanıt: `grep -n "vazgec" apps/web/src/features/distribution/messages.ts` = 0.

- [ ] **B4. `dahaFazla` tipi.** `use-imlecli-liste.ts:42` → `dahaFazla: () => Promise<void>;`. Koş: `npx tsc --noEmit` 0;
  `npx vitest run tests/features/use-imlecli-liste.test.tsx` yeşil.

- [ ] **B5. pgTAP 93 blok etiketleri.** `:99` civarı karşılaştırma bloğunun başına `-- [A] Karşılaştırma tarafı (dosya başı)`, `:148` öncesine
  `-- [B] set local role authenticated (ilk geçiş)`, `:190` öncesine `-- [C] t93_tumu` yorum satırları; `:102` "(satır ~139)" → "(bkz. [B])",
  `:109` "(aşağıda satır ~277)" → "(bkz. [C])", `:201` "(yukarida, satir ~99-113)" → "(bkz. [A])", `:205` "(satir ~139)" → "(bkz. [B])".
  Kanıt: `grep -nE "satır ~|satir ~" supabase/tests/database/93_g43_liste_rpc.sql` = 0; `git diff -U0 … | grep -E '^[-+]' | grep -vE '^(\+\+\+|---)' | grep -vE '^[-+]\s*--'` = 0 satır
  (yalnız yorum). Yerel DB koşusu ZORUNLU DEĞİL (yorum); Docker ayaktaysa `npx -y supabase@2.116.0 test db` isteğe bağlı.

- [ ] **B6. Fikstür.** `group3a.test.tsx:88` `<button type="button">Talepleri gör</button>` → `<Button type="button" variant="ghost" size="sm">Talepleri gör</Button>`;
  `:103` aynı kalıpla `Destek taleplerini gör`. `Button` dosyada zaten ithal (`:6`). Koş: `npx vitest run tests/ui/group3a.test.tsx` yeşil.
  Kanıt: `grep -n "<button" apps/web/tests/ui/group3a.test.tsx` = 0.

- [ ] **B7. Kapanış (Sonnet-B).** `npx tsc --noEmit` 0; listelenen vitest dosyaları yeşil; `npx eslint src/features/distribution/messages.ts src/features/platform-admin/use-imlecli-liste.ts src/features/privacy/messages.ts` 0; deno check 0.

**Kabul ölçütleri (Sonnet-B):**
1. `ai-assistant/index.ts`: `grep -c "chat İLE AYNI HAVUZ\. ─"` = 0; deno check 0; diff yalnız 2 yorum satırı.
2. `grep -rn "Verilerimi İndir" apps/web/src apps/web/tests` = 0; parent-portal testi yeşil; diff yalnız yorum + it() başlığı.
3. `distribution/messages.ts`'te `vazgec` 0; tsc 0; distribution testleri yeşil.
4. `use-imlecli-liste.ts:42` `Promise<void>`; tsc 0; hook testi yeşil; tüketici dosyaları DEĞİŞMEDİ (`git diff --name-only` listede yok).
5. pgTAP 93: `satır ~`/`satir ~` 0; diff yalnız `--` satırları; [A]/[B]/[C] etiketleri var.
6. `group3a.test.tsx`'te ham `<button` 0; test yeşil.

### Opus kapısı (Dalga A)

- `git diff --name-only` = yalnız iki kartın dosya listesi (14 dosya); iki kart arasında ortak dosya YOK.
- `npx tsc --noEmit` 0 · `npx eslint . && npx eslint ../../packages/shared` (apps/web) 0 · `npx vitest run tests/routes/kura.test.tsx tests/design-guard.test.ts tests/components/toast-tekil.test.ts tests/routes/settings-privacy.test.tsx tests/routes/documents.test.tsx tests/kontrast.test.ts tests/routes/parent-portal.test.tsx tests/features/distribution tests/features/use-imlecli-liste.test.tsx tests/ui/group3a.test.tsx` yeşil · `npx -y deno@2.9.6 check supabase/functions/ai-assistant/index.ts` 0.
- Mutasyon kanıtlarını Opus kendisi yeniden üretir: (a) `kura.tsx` düğmesi ham `<button>`a geri alınınca `kura.test` + design-guard "bayat değil" testi kırmızı; (b) `toast.tsx`'e `features/` importu geri konunca yön bekçisi kırmızı; (c) `kvkk.tsx` memosundan `isPending` koşulu çıkarılınca settings-privacy yeni test kırmızı.
- "Yalnız yorum" ölçütleri kod-satırı diff'iyle ölçülür (Küresel kısıtlar); grep ölçütleri yorum dışı satırlarda.
- Sonnet raporundaki her sayısal iddia için komut + çıktı özeti; kanıtsız beyan bulgudur.

---

## Kapanış (Fable, Dalga A kabul sonrası)

1. `npm --prefix apps/web run build` · `npm --prefix apps/web run lint` · `npm --prefix apps/web run check:bundle` (≤ 260 KB; kura düğmesi
   `Button` importu zaten sayfada mevcutsa +0). TAM `npm --prefix apps/web run test`.
2. Commit'ler: `fix(g76): Dalga A — …` (Sonnet-A dosyaları) + `refactor(g76): Dalga A — …` (Sonnet-B dosyaları) — Türkçe gövde, trailer.
3. Rapor `docs/audit/76-kucuk-borc-supurmesi.md` (özet, karar tablosu K1-K11, commit tablosu, koşu maliyeti, kapanış kapısı, kapsam dışı) ·
   teknik-mimari §19 satırı · envanter Rev. 2: B1.1/B1.2/B1.4/B1.5/B1.7/B1.8/B2.1/B2.2/B2.9/B2.12 KAPANDI, B1.9 §0'a (bayat), B1.6/B2.3 P4 ·
   hafıza güncellemesi.
4. `dev`'e push paket kapanışında (kullanıcı kararı); `main` merge ayrı onay.
