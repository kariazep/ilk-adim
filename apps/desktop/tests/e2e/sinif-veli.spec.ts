// Veli, sınıf, şube dağıtımı ve yıl devri pencere testleri (Y7-7 kartı P1, VL-1, SN-1 – SN-3; kaynak web spec'leri
// `veliler`, `sinif-ogretmen-atama`, `sube-dagitimi`, `yil-devri`). Tek tohumlu kök, testler sırayla koşar (G13).
// Veri tohumdan (Demo Veli, Murat Demir, Elif / Can / Zeynep, Papatya / Lale, bekleyen kişi talebi) ya da testin SQL
// ile eklediği satırlardan gelir; veritabanı kanıtı `sqlKos` ile. SN-3 eğitim yılını ilerletir: dosyanın SON testidir.
// Tarihe bağlı beklenti tohumdan türetilmez: SN-3'te testin kendi çocuklarının yaşı hedef yıla göre kurulur, ekran
// sayıları ekranın kendi karar adımından okunur.
import { test, expect, type ElectronApplication, type Locator, type Page } from '@playwright/test';
import { gezin, icerik, toast, tohumluKokKur, type TohumluKok } from './yardimci/ekran.ts';
import { sqlKos } from './yardimci/sql.ts';

const BUGUN_SQL = "(now() at time zone 'Europe/Istanbul')::date";
const OKUL_SQL = '(select id from public.organizations)';
// `cari_egitim_yili` oturum ister (`current_role`); süper kullanıcı bağlantısında aynı kural düz SQL ile: ayardaki yıl,
// yoksa bugünden (Ağustos ve sonrası yeni yıl).
const CARI_YIL_SQL = `coalesce((select current_academic_year from public.organization_settings),
  case when extract(month from ${BUGUN_SQL}) >= 8
    then extract(year from ${BUGUN_SQL})::int || '-' || (extract(year from ${BUGUN_SQL})::int + 1)
    else (extract(year from ${BUGUN_SQL})::int - 1) || '-' || extract(year from ${BUGUN_SQL})::int end)`;

// Metinler apps/web ile birebir: GUARDIANS_METIN, CONTACTS_METIN.durum, MASKELEME_METIN.gosterAria,
// CHILDREN_METIN (yakinlik, detay.sekmeler.genel, kunye.sinifOgretmeni), CLASSES_METIN (baslik, detay.ogretmenler),
// DISTRIBUTION_METIN, ACADEMIC_YEAR_METIN, NAV_METIN (features/<x>/messages.ts, components/layout/messages.ts).
const M = {
  veli: {
    baslik: 'Veliler',
    sekmeVeliler: 'Veliler',
    sekmeKisiler: 'Diğer kişiler',
    sayi: (n: number) => `(${n})`,
    arama: 'Ad, telefon ya da e-posta ara',
    ac: 'Aç',
    iletisim: 'İletişim',
    cocuklar: 'Çocuklar',
    duzenle: 'Düzenle',
    duzenleBaslik: 'Veliyi düzenle',
    telefon: 'Telefon',
    kaydet: 'Kaydet',
    kaydedildi: 'Veli bilgileri güncellendi.',
    cocukBagla: 'Çocuk bağla',
    cocukAra: 'Öğrenci ara',
    iliski: 'Yakınlık',
    baba: 'Baba',
    teslimAlabilir: 'Teslim alabilir',
    bagla: 'Bağla',
    baglandi: 'Çocuk bağlandı.',
    sinifSuzgeci: 'Sınıf',
    tumSiniflar: 'Tüm sınıflar',
    bekliyor: 'Bekliyor',
    onayla: 'Onayla',
    onaylandi: 'Talep onaylandı.',
    bos: 'Kayıt bulunamadı.',
    gosterAria: (alan: string, ad: string) => `${ad} — ${alan} bilgisini göster`,
  },
  sinif: {
    listeBaslik: 'Sınıflar',
    ogretmenler: 'Öğretmenler',
    atanmadi: 'Öğretmen atanmadı',
    sec: 'Öğretmen seç',
    ata: 'Ata',
    kaldir: 'Kaldır',
    genelSekme: 'Genel',
    sinifOgretmeni: 'Sınıf öğretmeni',
  },
  dagitim: {
    baslik: 'Kayıt ve Kura',
    sekmeler: 'Kayıt ve Kura sekmeleri',
    sekme: 'Şube dağıtımı',
    oneriUret: 'Öneri üret',
    uygula: 'Uygula',
    yerlesemedi: 'Yerleşemedi',
    kapasite: 'Hiçbir sınıfta yer yok.',
    onayBaslik: 'Dağıtım uygulansın mı?',
    onayAciklama: (yerlesecek: number, degisecek: number) =>
      `${yerlesecek} öğrenci yerleşecek, ${degisecek} öğrencinin sınıfı değişecek.`,
    onayla: 'Uygula',
    sonuc: (yerlesti: number, degisti: number) => `${yerlesti} öğrenci yerleşti, ${degisti} öğrencinin sınıfı değişti.`,
  },
  yil: {
    cariYil: 'Cari eğitim yılı',
    kaynakAyar: 'Ayarlardan',
    devret: 'Yeni yıla devret',
    kilit: (yil: string) => `${yil} için devir zaten uygulandı.`,
    ileri: 'İleri',
    yenidenUret: 'Yeniden üret',
    mezun: 'Mezun',
    ayrildi: 'Ayrıldı',
    sinifsiz: 'Sınıfsız',
    sayilar: { yeniSinif: 'Yeni sınıf', terfi: 'Terfi', sinifsiz: 'Sınıfsız', mezun: 'Mezun', ayrildi: 'Ayrıldı' },
    geriAlinamaz: 'Bu işlem geri alınamaz.',
    acikBorc: 'Devir faturalara dokunmaz; bu çocukların açık faturaları olduğu gibi kalır.',
    aidatEkrani: 'Aidat ekranına git',
    uygula: 'Uygula',
    onayBaslik: 'Yıl devredilsin mi?',
    onayla: 'Devret',
    sonuc: (o: { terfi: number; sinifsiz: number; mezun: number; ayrildi: number }, yeniSinif: number, yil: string) =>
      `${yil} eğitim yılına devredildi: ${yeniSinif} yeni sınıf, ${o.terfi} terfi, ${o.sinifsiz} sınıfsız, ${o.mezun} mezun, ${o.ayrildi} ayrıldı.`,
    gecmisSatir: (from: string, to: string) => `${from} → ${to}`,
    uygulandi: 'Uygulandı',
  },
} as const;

let kok: TohumluKok;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  kok = await tohumluKokKur('ilkadim-e2e-sinifveli-');
});

test.afterAll(async () => {
  await kok?.kapat();
});

function satirlar(cikti: string): string[] {
  return cikti === '' ? [] : cikti.split(/\r?\n/);
}

/** "Öğretmenler" kartı (sınıf detayı). */
function ogretmenlerKarti(sayfa: Page): Locator {
  return icerik(sayfa)
    .getByRole('heading', { name: M.sinif.ogretmenler })
    .locator('xpath=ancestor::div[contains(@class,"rounded-2xl")][1]');
}

async function ogretmenAta(sayfa: Page, ad: string): Promise<Locator> {
  const kart = ogretmenlerKarti(sayfa);
  await kart.getByRole('combobox', { name: M.sinif.sec }).click();
  await sayfa.getByRole('option', { name: ad }).click();
  await kart.getByRole('button', { name: M.sinif.ata, exact: true }).click();
  await expect(kart.getByRole('listitem').filter({ hasText: ad })).toBeVisible();
  return kart;
}

async function ogretmenEkle(uygulama: ElectronApplication, veriKoku: string, ad: string): Promise<void> {
  await sqlKos(
    uygulama,
    veriKoku,
    `insert into public.staff_members (organization_id, name, role, default_shift) select ${OKUL_SQL}, '${ad}', 'ogretmen', 'sabah';`,
  );
}

test('VL-1 — veliler: telefonla arama → detay → telefon düzenleme → çocuk bağlama → sınıf süzgeci → bekleyen kişi talebini onaylama; veritabanı kanıtı', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  const govde = icerik(sayfa);

  await gezin(sayfa, '/guardians');
  await expect(govde.getByRole('heading', { name: M.veli.baslik, level: 1 })).toBeVisible();
  await expect(govde.getByRole('cell', { name: 'Demo Veli', exact: true })).toBeVisible();
  await expect(govde.getByRole('cell', { name: 'Murat Demir', exact: true })).toBeVisible();
  await expect(govde.getByRole('row')).toHaveCount(3);
  await expect(govde.getByRole('tab', { name: `${M.veli.sekmeVeliler} ${M.veli.sayi(2)}`, exact: true })).toBeVisible();

  await govde.getByLabel(M.veli.arama).fill('0555 345');
  await expect(govde.getByRole('row')).toHaveCount(2);
  await expect(govde.getByRole('cell', { name: 'Murat Demir', exact: true })).toBeVisible();
  await expect(govde.getByRole('cell', { name: 'Demo Veli', exact: true })).toHaveCount(0);

  const sheet = sayfa.getByRole('dialog', { name: 'Murat Demir' });
  await govde.getByRole('row', { name: /Murat Demir/ }).getByRole('button', { name: M.veli.ac }).click();
  await expect(sheet.getByRole('heading', { name: M.veli.iletisim, level: 3 })).toBeVisible();
  await sheet.getByRole('button', { name: M.veli.gosterAria(M.veli.telefon, 'Murat Demir') }).click();
  await expect(sheet.getByText('0555 345 67 89', { exact: true })).toBeVisible();

  await sheet.getByRole('button', { name: M.veli.duzenle }).click();
  const duzenle = sayfa.getByRole('dialog', { name: M.veli.duzenleBaslik });
  await duzenle.getByRole('textbox', { name: new RegExp(`^${M.veli.telefon}`) }).fill('0555 345 67 80');
  await duzenle.getByRole('button', { name: M.veli.kaydet }).click();
  await expect(toast(sayfa, M.veli.kaydedildi)).toBeVisible();
  await expect(sheet.getByText('0555 345 67 80', { exact: true })).toBeVisible();

  await sheet.getByRole('button', { name: M.veli.cocukBagla }).click();
  const bagla = sayfa.getByRole('dialog', { name: M.veli.cocukBagla });
  await bagla.getByLabel(M.veli.cocukAra).fill('Can');
  await bagla.getByRole('radio', { name: /Can Yılmaz/ }).click();
  await bagla.getByRole('combobox', { name: M.veli.iliski }).click();
  await sayfa.getByRole('option', { name: M.veli.baba, exact: true }).click();
  await expect(bagla.getByRole('checkbox', { name: M.veli.teslimAlabilir })).toBeChecked();
  await bagla.getByRole('button', { name: M.veli.bagla }).click();
  await expect(toast(sayfa, M.veli.baglandi)).toBeVisible();

  const cocuklarBolumu = sheet
    .getByRole('heading', { name: M.veli.cocuklar, level: 3 })
    .locator('xpath=ancestor::section[1]');
  await expect(cocuklarBolumu.getByRole('listitem')).toHaveCount(2);
  await expect(cocuklarBolumu.getByText('Elif Demir')).toBeVisible();
  const canSatiri = cocuklarBolumu.getByRole('listitem').filter({ hasText: 'Can Yılmaz' });
  await expect(canSatiri.getByText(M.veli.baba, { exact: true })).toBeVisible();
  await expect(canSatiri.getByText(M.veli.teslimAlabilir, { exact: true })).toBeVisible();

  // Sınıf süzgeci açıkken de satır velinin TÜM çocuklarını sayar: Demo Veli'nin üçüncü çocuğu Zeynep Kaya (Lale)
  // süzgeç dışındadır; hücre iki adı (sırası sabit değil) yazıp kalanı "+1" ile kısaltır — daralmış listede yalnız
  // iki Papatya çocuğu kalır, "+1" olmazdı.
  await sayfa.keyboard.press('Escape');
  await govde.getByLabel(M.veli.arama).fill('');
  await govde.getByRole('combobox', { name: M.veli.sinifSuzgeci }).click();
  await sayfa.getByRole('option', { name: 'Papatya', exact: true }).click();
  await expect(govde.getByRole('row')).toHaveCount(3);
  const demoVeliSatiri = govde.getByRole('row', { name: /Demo Veli/ });
  await expect(demoVeliSatiri).toContainText('+1');
  const muratSatiri = govde.getByRole('row', { name: /Murat Demir/ });
  await expect(muratSatiri.getByText('Can Yılmaz')).toBeVisible();
  await govde.getByRole('combobox', { name: M.veli.sinifSuzgeci }).click();
  await sayfa.getByRole('option', { name: M.veli.tumSiniflar, exact: true }).click();

  await sayfa.keyboard.press('Escape');
  await expect(govde.getByRole('tab', { name: `${M.veli.sekmeKisiler} ${M.veli.sayi(1)}`, exact: true })).toBeVisible();
  await govde.getByRole('tab', { name: M.veli.sekmeKisiler }).click();
  await expect(sayfa).toHaveURL(/sekme=kisiler/);
  const mehmetSatiri = govde.getByRole('row', { name: /Mehmet Demir/ });
  await expect(mehmetSatiri.getByText(M.veli.bekliyor, { exact: true })).toBeVisible();
  await mehmetSatiri.getByRole('button', { name: M.veli.onayla }).click();
  await expect(toast(sayfa, M.veli.onaylandi)).toBeVisible();
  await expect(govde.getByRole('cell', { name: 'Mehmet Demir' })).toHaveCount(0);
  await expect(govde.getByText(M.veli.bos, { exact: true })).toBeVisible();
  await expect(govde.getByRole('tab', { name: `${M.veli.sekmeKisiler} ${M.veli.sayi(0)}`, exact: true })).toBeVisible();

  // Veritabanı kanıtı (arayüzden bağımsız).
  const kanit = await sqlKos(
    uygulama,
    veriKoku,
    `select (select string_agg(full_name, ',') from public.guardians where phone = '0555 345 67 80' and deleted_at is null)
      || '|' || (select count(*) from public.child_guardians cg join public.children c on c.id = cg.child_id
                 where c.first_name = 'Can' and c.last_name = 'Yılmaz')
      || '|' || (select count(*) from public.child_guardians cg join public.children c on c.id = cg.child_id
                 join public.guardians g on g.id = cg.guardian_id
                 where c.first_name = 'Can' and c.last_name = 'Yılmaz' and g.full_name = 'Murat Demir'
                   and cg.relation = 'baba' and cg.can_pickup)
      || '|' || (select status from public.child_contacts where name = 'Mehmet Demir');`,
  );
  expect(kanit).toBe('Murat Demir|2|1|approved');
});

test('SN-1 — öğretmen sınıfa atanır: sınıf detayı, Sınıflar kartı ve çocuk künyesinde görünür; kaldırılınca üçünden de gider', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  const ogretmen = 'Selin Atamaci';
  await ogretmenEkle(uygulama, veriKoku, ogretmen);
  const [laleId, zeynepId] = satirlar(
    await sqlKos(
      uygulama,
      veriKoku,
      `select id from public.classes where name = 'Lale';
       select id from public.children where first_name = 'Zeynep' and last_name = 'Kaya';`,
    ),
  );
  const zeynepKunyesi = async (): Promise<Locator> => {
    await gezin(sayfa, `/children/${zeynepId}`);
    const genel = icerik(sayfa).getByRole('tabpanel', { name: M.sinif.genelSekme });
    await expect(genel.locator('p', { hasText: new RegExp(`^${M.sinif.sinifOgretmeni}$`) })).toBeVisible();
    return genel;
  };
  const laleKarti = (): Locator => icerik(sayfa).getByRole('link').filter({ hasText: 'Lale' });

  await gezin(sayfa, `/classes/${laleId}`);
  const kart = ogretmenlerKarti(sayfa);
  await expect(kart.getByText(M.sinif.atanmadi, { exact: true })).toBeVisible();
  await kart.getByRole('combobox', { name: M.sinif.sec }).click();
  await expect(sayfa.getByRole('option', { name: ogretmen })).toBeVisible();
  await expect(sayfa.getByRole('option', { name: 'Fatma Şahin' })).toHaveCount(0); // aşçı listelenmez
  await sayfa.keyboard.press('Escape');
  await ogretmenAta(sayfa, ogretmen);
  await expect(kart.getByText(M.sinif.atanmadi, { exact: true })).toHaveCount(0);

  await gezin(sayfa, '/classes');
  await expect(icerik(sayfa).getByRole('heading', { name: M.sinif.listeBaslik, level: 1 })).toBeVisible();
  await expect(laleKarti()).toContainText(ogretmen);

  const genel = await zeynepKunyesi();
  await expect(
    genel.locator('p', { hasText: new RegExp(`^${M.sinif.sinifOgretmeni}$`) }).locator('xpath=following-sibling::div[1]'),
  ).toHaveText(ogretmen);

  await gezin(sayfa, `/classes/${laleId}`);
  await kart.getByRole('listitem').filter({ hasText: ogretmen }).getByRole('button', { name: M.sinif.kaldir, exact: true }).click();
  await expect(kart.getByText(M.sinif.atanmadi, { exact: true })).toBeVisible();
  await expect(kart.getByRole('listitem').filter({ hasText: ogretmen })).toHaveCount(0);

  await gezin(sayfa, '/classes');
  await expect(laleKarti()).toBeVisible();
  await expect(laleKarti()).not.toContainText(ogretmen);
  const genelSonra = await zeynepKunyesi();
  await expect(genelSonra.getByText(ogretmen)).toHaveCount(0);
  expect(
    await sqlKos(
      uygulama,
      veriKoku,
      `select count(*) from public.class_teachers ct join public.staff_members s on s.id = ct.staff_member_id
       where s.name = '${ogretmen}';`,
    ),
  ).toBe('0');
});

test('SN-2 — şube dağıtımı: kapsam → öneri → uygula → sonuç; sınıfsız öğrenciler kapasiteyi aşmadan yerleşir', async () => {
  test.setTimeout(300_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  // İki boş sınıf (kapasite 1, yaş kısıtı yok) ve üç sınıfsız öğrenci (velisiz: kardeş değil). Doğum yılı cari
  // eğitim yılının ilk yılından türetilir.
  const [ariId, ugurId] = satirlar(
    await sqlKos(
      uygulama,
      veriKoku,
      `insert into public.classes (organization_id, name, age_group, capacity, academic_year)
         select id, 'Arılar', null, 1, ${CARI_YIL_SQL} from public.organizations returning id;
       insert into public.classes (organization_id, name, age_group, capacity, academic_year)
         select id, 'Uğur Böcekleri', null, 1, ${CARI_YIL_SQL} from public.organizations returning id;
       insert into public.children (organization_id, first_name, last_name, birth_date, gender)
         select o.id, a.ad, 'Dagitimli', make_date(left(${CARI_YIL_SQL}, 4)::int - 4, 3, 15), 'female'
         from public.organizations o cross join (values ('Bir'), ('İki'), ('Üç')) as a(ad);`,
    ),
  );

  await gezin(sayfa, '/branches');
  await expect(icerik(sayfa).getByRole('heading', { name: M.dagitim.baslik, level: 1 })).toBeVisible();
  await expect(
    icerik(sayfa).getByRole('navigation', { name: M.dagitim.sekmeler }).getByRole('link', { name: M.dagitim.sekme, exact: true }),
  ).toHaveAttribute('aria-current', 'page');

  await expect(sayfa.locator('#dagitim-mod-sinifsizlar')).toBeChecked();
  await sayfa.locator(`#dagitim-sinif-${ariId}`).click();
  await sayfa.locator(`#dagitim-sinif-${ugurId}`).click();
  await icerik(sayfa).getByRole('button', { name: M.dagitim.oneriUret, exact: true }).click();

  const kartSatirlari = (ad: string): Locator =>
    icerik(sayfa)
      .getByRole('heading', { name: ad, level: 2, exact: true })
      .locator('xpath=ancestor::div[contains(@class,"rounded-2xl")][1]')
      .locator('li');
  await expect(icerik(sayfa).getByRole('heading', { name: 'Arılar', level: 2, exact: true })).toBeVisible();
  await expect(kartSatirlari('Arılar')).toHaveCount(1);
  await expect(kartSatirlari('Uğur Böcekleri')).toHaveCount(1);
  const yerlesemedi = icerik(sayfa)
    .getByRole('heading', { name: M.dagitim.yerlesemedi, level: 3 })
    .locator('xpath=ancestor::div[contains(@class,"gap-3")][1]');
  await expect(yerlesemedi.locator('li')).toHaveCount(1);
  await expect(yerlesemedi.getByText(M.dagitim.kapasite, { exact: true })).toBeVisible();

  await icerik(sayfa).getByRole('button', { name: M.dagitim.uygula, exact: true }).click();
  const onay = sayfa.getByRole('dialog');
  await expect(onay.getByRole('heading', { name: M.dagitim.onayBaslik })).toBeVisible();
  await expect(onay.getByText(M.dagitim.onayAciklama(2, 0), { exact: true })).toBeVisible();
  await onay.getByRole('button', { name: M.dagitim.onayla, exact: true }).click();
  await expect(icerik(sayfa).getByText(M.dagitim.sonuc(2, 0), { exact: true })).toBeVisible({ timeout: 30_000 });

  // Her sınıfa en çok bir öğrenci (kapasite 1), bir öğrenci sınıfsız kalır.
  expect(
    await sqlKos(
      uygulama,
      veriKoku,
      `select string_agg(coalesce(k.name, '-') || ':' || n, ',' order by coalesce(k.name, '-')) from (
         select class_id, count(*) n from public.children where last_name = 'Dagitimli' group by class_id) s
       left join public.classes k on k.id = s.class_id;`,
    ),
  ).toBe('-:1,Arılar:1,Uğur Böcekleri:1');
});

test('SN-3 — yıl devri: plan → karar → önizleme → uygula → sonuç; yeni yılın sınıfları ve kayıtları veritabanında (yılı değiştirir)', async () => {
  test.setTimeout(400_000);
  const { sayfa, uygulama, veriKoku } = await kok.ac();
  const govde = icerik(sayfa);
  const sinifAdi = 'Yıldızlar Devir';
  const ogretmen = 'Devir Ogretmeni';
  const cari = await sqlKos(uygulama, veriKoku, `select ${CARI_YIL_SQL};`);
  const ilkYil = Number(cari.slice(0, 4));
  const hedefYil = `${ilkYil + 1}-${ilkYil + 2}`;

  // Testin kendi sınıfı (cari yıl, 3-4 yaş) ve hedef yılın ilk yılında 3 / 4 / 7 yaşında üç öğrenci; 7 yaşındakinin
  // açık faturası var. Tohumda "5-6 yaş" sınıfı (Lale) olduğu için planın en büyük yaş sınırı 6: mezun adayı 7 yaşında
  // (web fikstüründe yalnız 3-4 yaş sınıfı vardı, orada 6 yeterliydi). Yaş grubu boş sınıf (SN-2'nin sınıfları) planda
  // yaş sınırı koymaz ve 7 yaşındakini terfi ettirir: test, sıradan bağımsız olsun diye cari yılın yaş grubu boş
  // sınıflarına "3-4 yaş" yazar. Öğretmen sınıfa ekrandan atanır.
  await ogretmenEkle(uygulama, veriKoku, ogretmen);
  const [sinifId] = satirlar(
    await sqlKos(
      uygulama,
      veriKoku,
      `update public.classes set age_group = '3-4 yaş' where academic_year = '${cari}' and age_group is null;
       insert into public.classes (organization_id, name, age_group, capacity, academic_year)
         select id, '${sinifAdi}', '3-4 yaş', 30, '${cari}' from public.organizations returning id;
       insert into public.children (organization_id, class_id, first_name, last_name, birth_date, gender)
         select k.organization_id, k.id, a.ad, 'Devirli', make_date(${ilkYil + 1} - a.yas, 3, 15), 'male'
         from public.classes k cross join (values ('Üç', 3), ('Dört', 4), ('Yedi', 7)) as a(ad, yas)
         where k.name = '${sinifAdi}';
       insert into public.invoices (organization_id, child_id, due_date, amount, status)
         select organization_id, id, ${BUGUN_SQL}, 1000, 'pending' from public.children
         where first_name = 'Yedi' and last_name = 'Devirli';`,
    ),
  );
  const mezunAdi = 'Yedi Devirli';

  await gezin(sayfa, `/classes/${sinifId}`);
  await ogretmenAta(sayfa, ogretmen);

  const cariYilKarti = govde
    .getByRole('heading', { name: M.yil.cariYil, level: 2 })
    .locator('xpath=ancestor::div[contains(@class,"rounded-2xl")][1]');
  await gezin(sayfa, '/settings/okul/egitim-yili');
  await expect(cariYilKarti.getByText(cari, { exact: true })).toBeVisible();

  // Adım 1 — sınıf planı.
  await govde.getByRole('button', { name: M.yil.devret, exact: true }).click();
  const kaynakHucre = govde.locator('td.text-natural-text-secondary', { hasText: sinifAdi });
  await expect(kaynakHucre).toHaveText(sinifAdi);
  const planSatiri = await govde.getByRole('textbox', { name: /satır — Ad$/ }).count();
  expect(planSatiri).toBeGreaterThan(0);
  await govde.getByRole('button', { name: M.yil.ileri, exact: true }).click();

  // Adım 2 — çocuk kararları: testin çocukları doğru bölümde; sayılar ekranın kendi listelerinden okunur.
  await expect(govde.getByRole('button', { name: M.yil.yenidenUret, exact: true })).toBeVisible();
  const bolum = (baslik: string): Locator =>
    govde.getByRole('heading', { name: baslik, level: 2 }).locator('xpath=ancestor::div[contains(@class,"rounded-2xl")][1]');
  const bolumSayisi = async (baslik: string): Promise<number> =>
    (await govde.getByRole('heading', { name: baslik, level: 2 }).count()) === 0 ? 0 : bolum(baslik).locator('li').count();
  const terfiIzgarasi = govde
    .getByRole('button', { name: M.yil.yenidenUret, exact: true })
    .locator('xpath=ancestor::div[contains(@class,"gap-6")][1]')
    .locator('.grid.grid-cols-1.gap-4.md\\:grid-cols-2');
  await expect(bolum(M.yil.mezun).locator('li').filter({ hasText: mezunAdi })).toHaveCount(1);
  await expect(terfiIzgarasi.locator('li').filter({ hasText: 'Devirli' })).toHaveCount(2);
  await expect(terfiIzgarasi.locator('li').filter({ hasText: mezunAdi })).toHaveCount(0);
  const ozet = {
    terfi: await terfiIzgarasi.locator('li').count(),
    sinifsiz: await bolumSayisi(M.yil.sinifsiz),
    mezun: await bolumSayisi(M.yil.mezun),
    ayrildi: await bolumSayisi(M.yil.ayrildi),
  };
  await govde.getByRole('button', { name: M.yil.ileri, exact: true }).click();

  // Adım 3 — önizleme: sayılar karar adımıyla aynı; açık borçlu mezun listelenir.
  const stat = (etiket: string): Locator => govde.getByText(etiket, { exact: true }).locator('xpath=following-sibling::p[1]');
  await expect(stat(M.yil.sayilar.yeniSinif)).toHaveText(String(planSatiri));
  await expect(stat(M.yil.sayilar.terfi)).toHaveText(String(ozet.terfi));
  await expect(stat(M.yil.sayilar.sinifsiz)).toHaveText(String(ozet.sinifsiz));
  await expect(stat(M.yil.sayilar.mezun)).toHaveText(String(ozet.mezun));
  await expect(stat(M.yil.sayilar.ayrildi)).toHaveText(String(ozet.ayrildi));
  await expect(govde.getByText(M.yil.geriAlinamaz, { exact: true })).toBeVisible();
  await expect(govde.getByText(M.yil.acikBorc, { exact: true })).toBeVisible();
  await expect(govde.getByText(mezunAdi)).toBeVisible();
  await expect(govde.getByRole('link', { name: M.yil.aidatEkrani, exact: true })).toBeVisible();
  await govde.getByRole('button', { name: M.yil.uygula, exact: true }).click();
  const onay = sayfa.getByRole('dialog');
  await expect(onay.getByRole('heading', { name: M.yil.onayBaslik })).toBeVisible();
  await onay.getByRole('button', { name: M.yil.onayla, exact: true }).click();

  // Adım 4 — sonuç ve veritabanı.
  await expect(govde.getByText(M.yil.sonuc(ozet, planSatiri, hedefYil), { exact: true })).toBeVisible({ timeout: 60_000 });
  const [yeniSinifSayisi, yeniSinifId, cocuklar] = satirlar(
    await sqlKos(
      uygulama,
      veriKoku,
      `select count(*) from public.classes where academic_year = '${hedefYil}';
       select id from public.classes where academic_year = '${hedefYil}' and name = '${sinifAdi}';
       select string_agg(c.first_name || ':' || c.status || ':' ||
                case when c.class_id = '${sinifId}' then 'eski' when k.academic_year = '${hedefYil}' then 'yeni' else '?' end,
                ',' order by c.birth_date)
       from public.children c left join public.classes k on k.id = c.class_id where c.last_name = 'Devirli';`,
    ),
  );
  expect(Number(yeniSinifSayisi)).toBe(planSatiri);
  expect(yeniSinifId).toMatch(/^[0-9a-f-]{36}$/);
  expect(yeniSinifId).not.toBe(sinifId);
  expect(cocuklar).toBe('Yedi:graduated:eski,Dört:active:yeni,Üç:active:yeni');

  await sayfa.reload();
  await expect(cariYilKarti.getByText(hedefYil, { exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(cariYilKarti.getByText(M.yil.kaynakAyar, { exact: true })).toBeVisible();
  await expect(govde.getByText(M.yil.gecmisSatir(cari, hedefYil), { exact: true })).toBeVisible();
  await expect(govde.getByText(M.yil.uygulandi, { exact: true })).toBeVisible();
  await expect(govde.getByRole('button', { name: M.yil.devret, exact: true })).toBeEnabled();
  await expect(govde.getByText(M.yil.kilit(hedefYil), { exact: true })).toHaveCount(0);

  // Devirden önce atanan öğretmen yeni yılın sınıfında görünür.
  await gezin(sayfa, `/classes/${yeniSinifId}`);
  await expect(ogretmenlerKarti(sayfa).getByRole('listitem').filter({ hasText: ogretmen })).toBeVisible();
});
