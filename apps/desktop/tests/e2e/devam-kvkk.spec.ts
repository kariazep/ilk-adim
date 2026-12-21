// Mazeret, devamsızlık uyarısı ve KVKK kayıtları pencere testleri (Y7-7 kartı P1, MZ-1, UY-1, KV-1; kaynak web
// spec'leri `mazeret-kaydi` + `saglik-kayit` mazeret adımı, `uyarilar` ilk testi, `kvkk-kayit`). Tek tohumlu kök,
// testler sırayla koşar. Veri tohumdan (Zeynep Kaya, Can Yılmaz, Demo Veli) ya da testin SQL ile eklediği uyarıdan;
// veritabanı kanıtı `sqlKos` ile. Bugünün tarihi İstanbul saatine göre veritabanından okunur.
import { test, expect, type Locator } from '@playwright/test';
import { gezin, icerik, tohumluKokKur, type TohumluKok } from './yardimci/ekran.ts';
import { sqlKos } from './yardimci/sql.ts';

const BUGUN_SQL = "(now() at time zone 'Europe/Istanbul')::date";

// Metinler apps/web ile birebir: NAV_METIN / LAYOUT_METIN (components/layout/messages.ts), absence ve attendance
// ekran metinleri (web spec'iyle aynı adlar), ATTENDANCE_ALERT_METIN (features/attendance-alerts/messages.ts),
// PRIVACY_METIN (features/privacy/messages.ts; web `kvkk-kayit` spec'indeki kaynak notlarıyla).
const M = {
  nav: { anaMenu: 'Ana menü', yoklama: 'Yoklama', sekmeler: 'Yoklama sekmeleri', mazeret: 'Mazeret Kayıtları', bugun: 'Bugün' },
  mazeret: {
    ekle: 'Mazeret Kaydı Ekle',
    cocukAra: 'Çocuk ara',
    hastalik: 'Hastalık',
    kaydet: 'Kaydet',
    onaylandi: 'Onaylandı',
    sinif: 'Sınıf',
    izinli: 'İzinli',
    yoklamaGrubu: (ad: string) => `${ad} yoklaması`,
    devamSekmesi: 'Devam',
  },
  uyari: {
    gecis: 'Devamsızlık uyarıları',
    sekmeler: { gonderilen: 'Gönderilen', hatali: 'Hatalı & İptal' },
    bos: { gonderilen: 'Gönderilmiş uyarı yok', hatali: 'Hatalı veya iptal edilmiş uyarı yok' },
    hata: 'Uyarılar yüklenemedi',
    cocukBaslik: 'Devamsızlık Uyarıları',
    cocukHata: 'Yüklenemedi',
    bekliyor: 'Bekliyor',
  },
  kvkk: {
    okul: 'Demo Anaokulu',
    cocukSecici: 'Öğrenci',
    foto: 'Fotoğraf',
    rizaVer: 'Rıza Ver',
    geriCek: 'Geri Çek',
    tarihce: 'Tarihçe',
    kagit: 'Kağıt',
    rizaFormu: 'Rıza formu yazdır',
    kapat: 'Kapat',
    pencereBaslik: (tur: string) => `Rıza formu: ${tur}`,
    formBaslik: (tur: string) => `${tur} rıza formu`,
    ozneCocuk: (ad: string) => `Öğrenci: ${ad}`,
    duzeltme: 'Düzeltme',
    iletisim: 'İletişim bilgileri',
    bekliyor: 'Bekliyor',
    islendi: 'İşlendi',
    isle: 'İşle',
    isleBaslik: 'Talebi işle',
    talepKaydet: 'Talep kaydet',
    talepBaslik: 'Veli talebini kaydet',
    veliAra: 'Veli ara',
    konu: 'Konu',
    not: 'Not',
    kaydet: 'Kaydet',
  },
} as const;

let kok: TohumluKok;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  kok = await tohumluKokKur('ilkadim-e2e-devamkvkk-');
});

test.afterAll(async () => {
  await kok?.kapat();
});

/** Başlıktan en yakın kart kabına (`Card` kökü `rounded-2xl` taşır). */
function kart(baslik: Locator): Locator {
  return baslik.locator('xpath=ancestor::div[contains(@class,"rounded-2xl")][1]');
}

test('MZ-1 — mazeret kaydı: ekle → listede "Onaylandı" → Yoklama › Bugün\'de "İzinli" → öğrencinin Devam sekmesinde; veritabanı kanıtı', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  const govde = icerik(sayfa);
  const cocuk = 'Zeynep Kaya';
  const aciklama = 'Veli telefonla bildirdi; ateşi var.';
  const [cocukId, bugun] = (
    await sqlKos(
      uygulama,
      veriKoku,
      `select id from public.children where first_name = 'Zeynep' and last_name = 'Kaya';
       select to_char(${BUGUN_SQL}, 'DD.MM.YYYY');`,
    )
  ).split(/\r?\n/);

  await gezin(sayfa, '/');
  await sayfa
    .getByRole('navigation', { name: M.nav.anaMenu })
    .getByRole('link', { name: new RegExp(`^${M.nav.yoklama}( \\d+)?$`) })
    .click();
  await expect(sayfa).toHaveURL(/\/attendance$/);
  const sekmeler = govde.getByRole('navigation', { name: M.nav.sekmeler });
  await sekmeler.getByRole('link', { name: M.nav.mazeret, exact: true }).click();
  await expect(sayfa).toHaveURL(/\/attendance\/excuses$/);

  // Boş durum da aynı adlı eylem düğmesi taşıyabilir: sayfa başlığındaki (ilk) düğme.
  await govde.getByRole('button', { name: M.mazeret.ekle, exact: true }).first().click();
  const pencere = sayfa.getByRole('dialog');
  await expect(pencere.getByRole('heading', { name: M.mazeret.ekle, exact: true })).toBeVisible();
  await pencere.getByLabel(M.mazeret.cocukAra, { exact: true }).fill('Zeynep');
  await pencere.getByRole('radio', { name: new RegExp(`^${cocuk}`) }).click();
  await pencere.getByRole('radio', { name: M.mazeret.hastalik, exact: true }).click();
  await pencere.getByRole('textbox', { name: /^Açıklama/ }).fill(aciklama);
  await pencere.getByRole('button', { name: M.mazeret.kaydet, exact: true }).click();
  await expect(pencere).toBeHidden();

  const satir = govde.getByTestId('mazeret-kayitlari-tablosu').getByRole('row', { name: new RegExp(cocuk) });
  await expect(satir).toHaveCount(1);
  await expect(satir).toContainText(aciklama);
  await expect(satir).toContainText(M.mazeret.hastalik);
  await expect(satir).toContainText(M.mazeret.onaylandi);

  await sekmeler.getByRole('link', { name: M.nav.bugun, exact: true }).click();
  await expect(sayfa).toHaveURL(/\/attendance$/);
  await govde.getByRole('combobox', { name: M.mazeret.sinif, exact: true }).click();
  await sayfa.getByRole('option', { name: 'Lale', exact: true }).click();
  const yoklama = govde.getByRole('radiogroup', { name: M.mazeret.yoklamaGrubu(cocuk), exact: true });
  await expect(yoklama.getByRole('radio', { name: M.mazeret.izinli, exact: true })).toHaveAttribute('aria-checked', 'true');

  await gezin(sayfa, `/children/${cocukId}`);
  await govde.getByRole('tab', { name: M.mazeret.devamSekmesi, exact: true }).click();
  const devamSatiri = govde.locator('tr', { hasText: bugun });
  await expect(devamSatiri).toBeVisible();
  await expect(devamSatiri.getByText(M.mazeret.izinli, { exact: true })).toBeVisible();

  expect(
    await sqlKos(
      uygulama,
      veriKoku,
      `select n.status || ':' || n.reason_type || ':' || a.status
       from public.absence_notices n
       join public.attendance a on a.child_id = n.child_id and a.date = ${BUGUN_SQL}
       where n.child_id = '${cocukId}' and n.description = '${aciklama}';`,
    ),
  ).toBe('approved:hastalik:excused');
});

test('UY-1 — bekleyen devamsızlık uyarısı: Bekleyen sekmesinde, Gönderilen ve Hatalı & İptal boş, hata yok; çocuğun Devam bölümünde "Bekliyor" ve tarih', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  const govde = icerik(sayfa);
  const cocuk = 'Can Yılmaz';
  // Tohumun org-genel resmî yazı kuralı seçilir (web `devamsizlikUyarisiEkle` gibi); aynı dönemde satır varsa
  // (gece taraması üretmişse) yeniden yazılmaz.
  const [cocukId, tarih] = (
    await sqlKos(
      uygulama,
      veriKoku,
      `insert into public.attendance_alerts
         (organization_id, child_id, rule_id, donem, tetiklenme_tarihi, devamsizlik_gun_sayisi, alici_guardian_id, kanal)
       select c.organization_id, c.id, r.id, public.egitim_yili(${BUGUN_SQL}), ${BUGUN_SQL}, 1,
         (select cg.guardian_id from public.child_guardians cg where cg.child_id = c.id limit 1), 'resmi_yazi'
       from public.children c join public.attendance_alert_rules r
         on r.organization_id = c.organization_id and r.bildirim_tipi = 'resmi_yazi' and r.aktif
       where c.first_name = 'Can' and c.last_name = 'Yılmaz'
         and not exists (select 1 from public.attendance_alerts x
                         where x.child_id = c.id and x.donem = public.egitim_yili(${BUGUN_SQL}))
       limit 1;
       select id from public.children where first_name = 'Can' and last_name = 'Yılmaz';
       select to_char(tetiklenme_tarihi, 'DD.MM.YYYY') from public.attendance_alerts
         where child_id = (select id from public.children where first_name = 'Can' and last_name = 'Yılmaz')
           and durum = 'bekliyor' order by tetiklenme_tarihi desc limit 1;`,
    )
  ).split(/\r?\n/);
  expect(tarih).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);

  await gezin(sayfa, '/attendance/alerts');
  await expect(govde.getByRole('heading', { name: M.nav.yoklama, exact: true, level: 1 })).toBeVisible();
  await expect(
    govde.getByRole('navigation', { name: M.nav.sekmeler }).getByRole('link', { name: M.uyari.gecis, exact: true }),
  ).toHaveAttribute('aria-current', 'page');
  const panel = govde.getByRole('tabpanel');
  await expect(panel.getByRole('link', { name: cocuk, exact: true })).toBeVisible();
  await expect(panel.getByText(M.uyari.hata, { exact: true })).toHaveCount(0);

  await govde.getByRole('tab', { name: M.uyari.sekmeler.gonderilen, exact: true }).click();
  await expect(panel.getByText(M.uyari.bos.gonderilen, { exact: true })).toBeVisible();
  await expect(panel.getByText(M.uyari.hata, { exact: true })).toHaveCount(0);

  await govde.getByRole('tab', { name: M.uyari.sekmeler.hatali, exact: true }).click();
  await expect(panel.getByText(M.uyari.bos.hatali, { exact: true })).toBeVisible();
  await expect(panel.getByText(M.uyari.hata, { exact: true })).toHaveCount(0);

  await gezin(sayfa, `/children/${cocukId}?sekme=devam`);
  const uyariKarti = kart(govde.getByRole('heading', { name: M.uyari.cocukBaslik, exact: true }));
  await expect(uyariKarti.getByText(M.uyari.bekliyor, { exact: true })).toBeVisible();
  await expect(uyariKarti.getByText(tarih, { exact: true })).toBeVisible();
  await expect(uyariKarti.getByText(M.uyari.cocukHata, { exact: true })).toHaveCount(0);
});

test('KV-1 — KVKK: rıza formu penceresi, kâğıt kanallı rıza ver / geri çek ve tarihçe, yöneticinin veli talebi kaydı ve işlenmesi; veritabanı kanıtı', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  const govde = icerik(sayfa);
  const cocuk = 'Can Yılmaz';
  const veli = 'Demo Veli';
  const fotoSatiri = govde.locator('#ayar-riza-photo');
  const talepler = govde.locator('#ayar-veli-talepleri');
  const canTalebi = talepler
    .getByRole('listitem')
    .filter({ hasText: M.kvkk.ozneCocuk(cocuk) })
    .filter({ hasText: M.kvkk.duzeltme });

  await gezin(sayfa, '/settings/kayit/kvkk');
  await govde.getByRole('combobox', { name: M.kvkk.cocukSecici, exact: true }).click();
  await sayfa.getByRole('listbox').getByRole('option', { name: cocuk, exact: true }).click();
  await expect(fotoSatiri.getByRole('button', { name: M.kvkk.rizaVer, exact: true })).toBeVisible();

  // Rıza formu penceresi okul ve çocuk adını gösterir.
  await fotoSatiri.getByRole('button', { name: M.kvkk.rizaFormu, exact: true }).click();
  const formPenceresi = sayfa.getByRole('dialog');
  await expect(formPenceresi.getByRole('heading', { name: M.kvkk.pencereBaslik(M.kvkk.foto), exact: true })).toBeVisible();
  const onizleme = formPenceresi.getByTestId('riza-formu-onizleme');
  await expect(onizleme.getByText(M.kvkk.okul, { exact: true })).toBeVisible();
  await expect(onizleme.getByText(cocuk, { exact: true })).toBeVisible();
  await expect(onizleme.getByText(M.kvkk.formBaslik(M.kvkk.foto), { exact: true })).toBeVisible();
  await formPenceresi.getByRole('button', { name: M.kvkk.kapat, exact: true }).first().click();
  await expect(formPenceresi).toBeHidden();

  // Yönetici veli adına düzeltme talebi kaydeder.
  await talepler.getByRole('button', { name: M.kvkk.talepKaydet, exact: true }).click();
  const talepPenceresi = sayfa.getByRole('dialog');
  await expect(talepPenceresi.getByRole('heading', { name: M.kvkk.talepBaslik, exact: true })).toBeVisible();
  await talepPenceresi.getByRole('searchbox', { name: M.kvkk.veliAra, exact: true }).fill(veli);
  await talepPenceresi.getByRole('radio', { name: veli, exact: true }).click();
  await talepPenceresi.getByRole('combobox', { name: M.kvkk.cocukSecici, exact: true }).click();
  await sayfa.getByRole('listbox').getByRole('option', { name: cocuk, exact: true }).click();
  await talepPenceresi.getByRole('radio', { name: M.kvkk.duzeltme, exact: true }).click();
  await talepPenceresi.getByRole('combobox', { name: M.kvkk.konu, exact: true }).click();
  await sayfa.getByRole('listbox').getByRole('option', { name: M.kvkk.iletisim, exact: true }).click();
  await talepPenceresi.getByRole('textbox', { name: M.kvkk.not, exact: true }).fill('Veli telefon numarasının değiştiğini bildirdi.');
  await talepPenceresi.getByRole('button', { name: M.kvkk.kaydet, exact: true }).click();
  await expect(talepPenceresi).toBeHidden();
  await expect(canTalebi).toHaveCount(1);
  await expect(canTalebi.getByText(M.kvkk.bekliyor, { exact: true })).toBeVisible();

  // Fotoğraf rızası verilir; tarihçede kanal "Kağıt".
  await fotoSatiri.getByRole('button', { name: M.kvkk.rizaVer, exact: true }).click();
  const verOnayi = sayfa.getByRole('dialog');
  await verOnayi.getByRole('button', { name: M.kvkk.rizaVer, exact: true }).click();
  await expect(verOnayi).toBeHidden();
  await expect(fotoSatiri.getByRole('button', { name: M.kvkk.geriCek, exact: true })).toBeVisible();
  const tarihce = govde.locator('#ayar-riza-tarihcesi');
  await tarihce.getByRole('button', { name: new RegExp(M.kvkk.tarihce) }).click();
  const fotoKaydi = tarihce.getByRole('row').filter({ hasText: M.kvkk.foto });
  await expect(fotoKaydi).toHaveCount(1);
  await expect(fotoKaydi.getByRole('cell', { name: M.kvkk.kagit, exact: true })).toBeVisible();

  // Talep işlenir.
  await canTalebi.getByRole('button', { name: M.kvkk.isle, exact: true }).click();
  const islePenceresi = sayfa.getByRole('dialog');
  await expect(islePenceresi.getByRole('heading', { name: M.kvkk.isleBaslik, exact: true })).toBeVisible();
  await islePenceresi.getByRole('textbox').fill('Telefon numarası veli kartında güncellendi.');
  await islePenceresi.getByRole('button', { name: M.kvkk.isle, exact: true }).click();
  await expect(islePenceresi).toBeHidden();
  await expect(canTalebi.getByText(M.kvkk.islendi, { exact: true })).toBeVisible();

  // Rıza geri çekilir.
  await fotoSatiri.getByRole('button', { name: M.kvkk.geriCek, exact: true }).click();
  const cekOnayi = sayfa.getByRole('dialog');
  await cekOnayi.getByRole('button', { name: M.kvkk.geriCek, exact: true }).click();
  await expect(cekOnayi).toBeHidden();
  await expect(fotoSatiri.getByRole('button', { name: M.kvkk.rizaVer, exact: true })).toBeVisible();

  // Veritabanı: Can'ın kâğıt kanallı tek fotoğraf rızası verildi ve açık rıza kalmadı; düzeltme talebi işlendi.
  expect(
    await sqlKos(
      uygulama,
      veriKoku,
      `with can as (select id from public.children where first_name = 'Can' and last_name = 'Yılmaz')
       select (select count(*) from public.consents where subject_type = 'child' and subject_id = (select id from can)
                 and consent_type = 'photo' and granted and channel = 'paper')
         || ':' || (select count(*) from public.consents where subject_type = 'child' and subject_id = (select id from can)
                 and consent_type = 'photo' and granted and revoked_at is null)
         || ':' || (select string_agg(r.request_type || '/' || r.status, ',') from public.kvkk_requests r
                 join public.guardians g on g.id = r.guardian_id
                 where r.child_id = (select id from can) and g.full_name = 'Demo Veli');`,
    ),
  ).toBe('1:0:duzeltme/islendi');
});
