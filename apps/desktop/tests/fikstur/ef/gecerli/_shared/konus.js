/* global console, setTimeout, Response */
// ef-kabuk testi: gövdedeki { satir, bekle } ile önce bekler, sonra satırı console.error'a yazar.
export async function konus(istek) {
  const { satir, bekle = 0, ekler = [] } = await istek.json();
  await new Promise((coz) => setTimeout(coz, bekle));
  console.error(satir, ...ekler);
  return new Response('tamam');
}
