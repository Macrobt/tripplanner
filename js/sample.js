// Example trip: synthetic data, labeled as such in the interface.
// Dates are computed relative to today so that the "today" state can always be shown.

const CITIES = [
  { id: 'tokyo', name: 'Tokyo', country: 'Giappone', tz: 'Asia/Tokyo' },
  { id: 'kyoto', name: 'Kyoto', country: 'Giappone', tz: 'Asia/Tokyo' },
  { id: 'osaka', name: 'Osaka', country: 'Giappone', tz: 'Asia/Tokyo' },
];

// Each day: city and stops. Times are local times of the place.
const DAYS = [
  { city: 'tokyo', stops: [
    { time: '12:55', name: 'Volo Roma → Tokyo', kind: 'flight', address: 'Aeroporto di Fiumicino, Terminal 1',
      lat: 41.8003, lng: 12.2389, tz: 'Europe/Rome',
      arrive: { time: '09:40', tz: 'Asia/Tokyo', dayOffset: 1, place: 'Tokyo Haneda, Terminal 3' },
      booking: { type: 'Volo', code: 'XK7P2M', details: [['Volo', 'AZ 792'], ['Posti', '32A · 32B · 32C · 32D'], ['Bagaglio', '1 × 23 kg a testa']] },
      note: 'Check-in online dalle 24 ore prima. Passaporti!' },
  ]},
  { city: 'tokyo', stops: [
    { time: '09:40', name: 'Arrivo a Haneda', kind: 'flight', address: 'Haneda Airport Terminal 3, Ōta', lat: 35.5494, lng: 139.7798,
      transfer: { mode: 'train', minutes: 35, label: 'Keikyū + JR Yamanote' } },
    { time: '11:30', name: 'Hotel Gracery Shinjuku', kind: 'hotel', address: '1-19-1 Kabukichō, Shinjuku', lat: 35.6948, lng: 139.7020,
      booking: { type: 'Hotel', code: 'GRC-558213', details: [['Check-in', 'dalle 14:00, deposito bagagli prima'], ['Notti', '5'], ['Camere', '2 doppie']] },
      transfer: { mode: 'walk', minutes: 15 } },
    { time: '13:00', name: 'Shinjuku Gyoen', kind: 'place', address: '11 Naitomachi, Shinjuku', lat: 35.6852, lng: 139.7101,
      note: 'Ingresso ¥500, chiuso il lunedì.', transfer: { mode: 'walk', minutes: 20 } },
    { time: '19:00', name: 'Omoide Yokochō', kind: 'food', address: '1-2 Nishishinjuku, Shinjuku', lat: 35.6933, lng: 139.6993,
      note: 'Quasi tutti i banconi accettano solo contanti.' },
  ]},
  { city: 'tokyo', stops: [
    { time: '08:30', name: 'Mercato esterno di Tsukiji', kind: 'food', address: '4-16-2 Tsukiji, Chūō', lat: 35.6654, lng: 139.7707,
      transfer: { mode: 'metro', minutes: 25, label: 'Linea Hibiya + Ginza' } },
    { time: '10:30', name: 'Sensō-ji', kind: 'place', address: '2-3-1 Asakusa, Taitō', lat: 35.7148, lng: 139.7967,
      transfer: { mode: 'metro', minutes: 30, label: 'Linea Toei Asakusa' } },
    { time: '15:00', name: 'teamLab Planets', kind: 'place', address: '6-1-16 Toyosu, Kōtō', lat: 35.6491, lng: 139.7898,
      booking: { type: 'Biglietti', code: 'TLP-26-90417', details: [['Ingresso', 'fascia 15:00–15:30'], ['Persone', '4 adulti']] },
      note: 'Si cammina scalzi nell’acqua: pantaloncini o pantaloni da arrotolare.' },
  ]},
  { city: 'tokyo', stops: [
    { time: '09:00', name: 'Meiji Jingū', kind: 'place', address: '1-1 Yoyogikamizonochō, Shibuya', lat: 35.6764, lng: 139.6993,
      transfer: { mode: 'walk', minutes: 25 } },
    { time: '12:00', name: 'Incrocio di Shibuya', kind: 'place', address: '2-2-1 Dōgenzaka, Shibuya', lat: 35.6595, lng: 139.7005,
      transfer: { mode: 'train', minutes: 20, label: 'JR Yamanote' } },
    { time: '16:00', name: 'Akihabara', kind: 'place', address: 'Sotokanda, Chiyoda', lat: 35.6984, lng: 139.7731 },
  ]},
  { city: 'tokyo', stops: [] },
  { city: 'kyoto', stops: [
    { time: '09:03', name: 'Shinkansen Tokyo → Kyoto', kind: 'train', address: 'Stazione di Tokyo, binari 14–19', lat: 35.6812, lng: 139.7671,
      booking: { type: 'Treno', code: 'JR-4471-NZM', details: [['Treno', 'Nozomi 21'], ['Carrozza', '7, posti 12A–12D'], ['Arrivo', '11:15 a Kyoto']] },
      transfer: { mode: 'train', minutes: 132, label: 'Nozomi 21' } },
    { time: '11:40', name: 'Ryokan Yachiyo', kind: 'hotel', address: '34 Nanzenji Fukuchichō, Sakyō', lat: 35.0115, lng: 135.7900,
      booking: { type: 'Ryokan', code: '4821-KY', details: [['Check-in', 'dalle 15:00, bagagli accettati prima'], ['Notti', '4'], ['Cena kaiseki', 'inclusa la prima sera']] },
      transfer: { mode: 'walk', minutes: 10 } },
    { time: '14:00', name: 'Ginkaku-ji e Sentiero del Filosofo', kind: 'place', address: '2 Ginkakujichō, Sakyō', lat: 35.0270, lng: 135.7982 },
  ]},
  { city: 'kyoto', stops: [
    { time: '08:00', name: 'Fushimi Inari Taisha', kind: 'place', address: '68 Fukakusa Yabunouchichō, Fushimi', lat: 34.9671, lng: 135.7727,
      note: 'Fino a Yotsutsuji basta: 45 minuti di salita.', transfer: { mode: 'train', minutes: 22, label: 'Keihan fino a Gion-Shijō' } },
    { time: '11:30', name: 'Mercato di Nishiki', kind: 'food', address: 'Nishikikōji-dōri, Nakagyō', lat: 35.0050, lng: 135.7649,
      note: 'Pranzo libero, ci si ritrova all\'uscita est alle 13:15.', transfer: { mode: 'bus', minutes: 22, label: 'Bus 207' } },
    { time: '14:00', name: 'Kiyomizu-dera', kind: 'place', address: '1-294 Kiyomizu, Higashiyama', lat: 34.9949, lng: 135.7850,
      booking: { type: 'Biglietti', code: 'KYM-0415-4', details: [['Ingresso', 'giornaliero'], ['Persone', '4']] },
      transfer: { mode: 'walk', minutes: 18 } },
    { time: '17:30', name: 'Passeggiata a Gion', kind: 'place', address: 'Hanamikōji-dōri, Higashiyama', lat: 35.0037, lng: 135.7752,
      transfer: { mode: 'walk', minutes: 5 } },
    { time: '19:30', name: 'Cena da Gion Karyō', kind: 'food', address: '570-235 Gionmachi Minamigawa, Higashiyama', lat: 35.0029, lng: 135.7748,
      booking: { type: 'Ristorante', code: 'GK-119', details: [['Tavolo', '4 persone, ore 19:30'], ['Menu', 'kaiseki serale']] } },
  ]},
  { city: 'kyoto', stops: [
    { time: '08:30', name: 'Boschetto di bambù di Arashiyama', kind: 'place', address: 'Sagaogurayama, Ukyō', lat: 35.0170, lng: 135.6713,
      transfer: { mode: 'bus', minutes: 40, label: 'Bus 11 + 59' } },
    { time: '13:00', name: 'Kinkaku-ji', kind: 'place', address: '1 Kinkakujichō, Kita', lat: 35.0394, lng: 135.7292 },
  ]},
  { city: 'kyoto', stops: [
    { time: '09:15', name: 'Gita a Nara: Tōdai-ji', kind: 'place', address: '406-1 Zōshichō, Nara', lat: 34.6890, lng: 135.8398,
      note: 'Treno da Kyoto, JR Nara Line, 45 min. I cervi del parco mordono le mappe.' },
  ]},
  { city: 'osaka', stops: [
    { time: '10:00', name: 'Cross Hotel Osaka', kind: 'hotel', address: '2-5-15 Shinsaibashisuji, Chūō', lat: 34.6699, lng: 135.5006,
      booking: { type: 'Hotel', code: 'CHO-77310', details: [['Check-in', 'dalle 15:00'], ['Notti', '3']] },
      transfer: { mode: 'walk', minutes: 12 } },
    { time: '12:00', name: 'Mercato di Kuromon', kind: 'food', address: '2-4-1 Nipponbashi, Chūō', lat: 34.6654, lng: 135.5066,
      transfer: { mode: 'walk', minutes: 10 } },
    { time: '19:00', name: 'Dōtonbori', kind: 'food', address: 'Dōtonbori, Chūō', lat: 34.6687, lng: 135.5013 },
  ]},
  { city: 'osaka', stops: [
    { time: '10:00', name: 'Castello di Osaka', kind: 'place', address: '1-1 Ōsakajō, Chūō', lat: 34.6873, lng: 135.5262,
      transfer: { mode: 'metro', minutes: 25, label: 'Linea Tanimachi + JR' } },
    { time: '17:30', name: 'Umeda Sky Building', kind: 'place', address: '1-1-88 Ōyodonaka, Kita', lat: 34.7053, lng: 135.4896,
      booking: { type: 'Biglietti', code: 'UMS-3390', details: [['Ingresso', 'osservatorio al tramonto'], ['Persone', '4']] } },
  ]},
  { city: 'osaka', stops: [
    { time: '09:00', name: 'Treno per l\'aeroporto del Kansai', kind: 'train', address: 'Stazione di Namba', lat: 34.6641, lng: 135.5005,
      transfer: { mode: 'train', minutes: 40, label: 'Nankai Rapi:t' } },
    { time: '12:30', name: 'Volo Osaka → Roma', kind: 'flight', address: 'Kansai International Airport, Terminal 1', lat: 34.4320, lng: 135.2304,
      arrive: { time: '19:05', tz: 'Europe/Rome', dayOffset: 0, place: 'Roma Fiumicino' },
      booking: { type: 'Volo', code: 'XK7P2M', details: [['Volo', 'AZ 795'], ['Posti', '28A · 28B · 28C · 28D']] } },
  ]},
];

function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function makeSampleTrip(todayIso) {
  const today = new Date(`${todayIso}T12:00:00`);
  const start = new Date(today);
  start.setDate(start.getDate() - 6); // today = day 7
  let n = 0;
  return {
    sample: true,
    title: 'Giappone in primavera',
    travellers: 4,
    cities: CITIES,
    days: DAYS.map((day, i) => {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      return {
        date: isoDate(d),
        city: day.city,
        stops: day.stops.map((s) => ({ id: `s${++n}`, ...structuredClone(s) })),
      };
    }),
  };
}
