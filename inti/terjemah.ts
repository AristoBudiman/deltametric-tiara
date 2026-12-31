/** Pesan Race Control dalam bahasa Indonesia. Yang polanya tidak dikenal dikembalikan apa adanya, tidak ditebak. */

/** Sebab yang lazim disebut stewards. Yang tidak ada di sini ditulis dalam bahasa aslinya. */
const SEBAB: [RegExp, string][] = [
  [/YELLOW FLAG INFRINGEMENT/, 'melanggar bendera kuning'], [/RED FLAG INFRINGEMENT/, 'melanggar red flag'], [/VSC INFRINGEMENT|VIRTUAL SAFETY CAR INFRINGEMENT/, 'melanggar VSC'], [/SAFETY CAR INFRINGEMENT/, 'melanggar aturan Safety Car'],
  [/LEAVING THE TRACK AND GAINING/, 'keluar lintasan dan mendapat keuntungan'], [/CAUSING A COLLISION/, 'menyebabkan tabrakan'], [/FORCING ANOTHER DRIVER/, 'memaksa pembalap lain keluar lintasan'],
  [/REJOINING UNSAFELY/, 'kembali ke lintasan dengan berbahaya'], [/UNSAFE RELEASE/, 'dilepas dari box dengan berbahaya'], [/FALSE START/, 'salah start'], [/MOVING UNDER BRAKING/, 'berpindah garis saat mengerem'],
  [/IMPEDING/, 'menghalangi pembalap lain'], [/DRIVING ERRATICALLY/, 'mengemudi tidak menentu'], [/REVERSING IN THE PIT LANE/, 'mundur di pit lane'], [/PIT LANE SPEEDING|SPEEDING IN THE PIT LANE/, 'terlalu cepat di pit lane'],
  [/PRACTICE START/, 'latihan start tidak sesuai aturan'], [/MAXIMUM DELTA TIME/, 'lap terlalu lambat'], [/RACE DIRECTORS INSTRUCTIONS/, 'tidak mengikuti arahan race director'], [/TRACK LIMITS/, 'track limits'], [/DANGEROUS DRIVING/, 'mengemudi berbahaya'],
];
export function sebab(t: string): string { return SEBAB.find(([p]) => p.test(t))?.[1] ?? turunkan(t); }
/** Race Control menulis semuanya kapital; diturunkan supaya enak dibaca, kode pembalap dan singkatan dibiarkan. */
function turunkan(t: string): string { return t.replace(/[A-Z][A-Z']+/g, (k, i: number) => (/^(FIA|VSC|DRS|SQ|Q)$/.test(k) || (t[i - 1] === '(' && k.length === 3) ? k : k.toLowerCase())); }
export function hukuman(t: string): string {
  const d = /(\d+) SECOND/.exec(t)?.[1], g = /(\d+) PLACE GRID/.exec(t)?.[1];
  return d ? (/STOP/.test(t) ? `Stop-and-go ${d} detik` : `Penalti ${d} detik`) : g ? `Mundur ${g} tempat di grid` : /DRIVE.THROUGH/.test(t) ? 'Drive-through' : /STOP.AND.GO/.test(t) ? 'Stop-and-go' : /REPRIMAND/.test(t) ? 'Teguran' : /DISQUALIF/.test(t) ? 'Didiskualifikasi' : turunkan(t);
}

const TETAP: Record<string, string> = {
  'RACE START': 'Balapan dimulai', 'SESSION STARTED': 'Sesi dimulai', 'SESSION FINISHED': 'Sesi selesai', 'SESSION ABORTED': 'Sesi dihentikan', 'CHEQUERED FLAG': 'Bendera finis', 'RED FLAG': 'Red flag',
  'TRACK CLEAR': 'Lintasan bersih', 'GREEN LIGHT - PIT EXIT OPEN': 'Pit lane dibuka', 'PIT EXIT CLOSED': 'Pit lane ditutup', 'YELLOW IN PIT LANE': 'Kuning di pit lane', 'PIT LANE CLEAR': 'Pit lane bersih',
  'OVERTAKE ENABLED': 'Mode Overtake boleh dipakai', 'OVERTAKE DISABLED': 'Mode Overtake dimatikan', 'DRS ENABLED': 'DRS boleh dipakai', 'DRS DISABLED': 'DRS dimatikan',
  'SAFETY CAR DEPLOYED': 'Safety Car keluar', 'SAFETY CAR IN THIS LAP': 'Safety Car masuk di akhir lap ini', 'VSC DEPLOYED': 'Virtual Safety Car', 'VSC ENDING': 'VSC segera berakhir',
  'LOW GRIP CONDITIONS': 'Lintasan licin', 'NORMAL GRIP CONDITIONS': 'Cengkeraman kembali normal', 'LOW GRIP DELTA ACTIVE': 'Delta lintasan licin berlaku', 'NORMAL GRIP DELTA ACTIVE': 'Delta normal berlaku',
  'WET TRACK': 'Lintasan basah', 'AWNINGS MAY BE USED': 'Tenda di grid boleh dipakai', 'ALL PASS HOLDERS MAY ACCESS THE PIT LANE': 'Pit lane terbuka untuk pemegang izin',
};
const TINDAK: [RegExp, string][] = [
  [/WILL BE INVESTIGATED AFTER/, 'diputus sesudah sesi'], [/NO FURTHER INVESTIGATION|NO FURTHER ACTION/, 'tidak ditindak'], [/UNDER INVESTIGATION/, 'diselidiki'], [/NOTED/, 'dicatat'],
];

export function terjemahRC(asli: string): { teks: string; dikenal: boolean } {
  const m = asli.replace(/^FIA STEWARDS: /, '').replace(/\s*\(?\d\d:\d\d:\d\d\)?\s*(\(PIT\))?\s*$/, '').trim(), ya = (teks: string) => ({ teks, dikenal: true });
  if (TETAP[m]) return ya(TETAP[m]);
  const kode = [...m.matchAll(/\d{1,2} \(([A-Z]{3})\)/g)].map((x) => x[1]!), siapa = kode.length > 1 ? `${kode.slice(0, -1).join(', ')} dan ${kode.at(-1)}` : kode[0] ?? '', tik = /\bTURN (\d+)/.exec(m)?.[1], di = tik ? ` di tikungan ${tik}` : '';
  const karena = m.split(/ [-–] /).slice(1).join(' - '), sebabnya = karena ? `, ${sebab(karena)}` : '';
  let r: RegExpExecArray | null;
  if ((r = /^(DOUBLE YELLOW|YELLOW|CLEAR) IN TRACK SECTOR (\d+)$/.exec(m))) return ya(`${{ 'DOUBLE YELLOW': 'Kuning ganda', YELLOW: 'Kuning', CLEAR: 'Bersih' }[r[1]!]} di sektor marshal ${r[2]}`);
  if ((r = /^TRACK SURFACE SLIPPERY IN TRACK SECTOR (\d+)$/.exec(m))) return ya(`Licin di sektor marshal ${r[1]}`);
  if (kode.length) {
    if (/^WAVED BLUE FLAG/.test(m)) return ya(`Bendera biru untuk ${siapa}`);
    if (/^FIRST CAR TO TAKE THE FLAG/.test(m)) return ya(`${siapa} yang pertama melewati bendera finis`);
    if ((r = /^CAR .* (?:TIME ([\d:.]+)|LAP) DELETED - (.+)$/.exec(m))) return ya(`${r[1] ? `Waktu ${siapa} ${r[1]}` : `Lap ${siapa}`} dihapus, ${/DOUBLE YELLOW/.test(r[2]!) ? 'kuning ganda' : sebab(r[2]!)}${di}`);
    if (/^BLACK AND WHITE FLAG/.test(m)) return ya(`Bendera hitam-putih untuk ${siapa}${sebabnya}`);
    if (/PENALTY SERVED/.test(m)) return ya(`${siapa} sudah menjalani ${hukuman(m).replace(/^P/, 'p')}`);
    if (/PENALTY FOR|REPRIMAND|DISQUALIF/.test(m)) return ya(`${hukuman(m)} untuk ${siapa}${sebabnya}`);
    const t = TINDAK.find(([p]) => p.test(m));
    if (t && /INCIDENT/.test(m)) return ya(`Insiden ${siapa}${di} ${t[1]}${sebabnya}`);
  }
  if ((r = /^RISK OF RAIN .* IS (\d+)%$/.exec(m))) return ya(`Kemungkinan hujan saat balapan ${r[1]}%`);
  if ((r = /^(S?Q\d|SESSION|RACE) WILL (START|RESUME) AT (\d\d:\d\d)$/.exec(m))) return ya(`${{ SESSION: 'Sesi', RACE: 'Balapan' }[r[1]!] ?? r[1]} ${r[2] === 'START' ? 'mulai' : 'lanjut'} pukul ${r[3]} waktu setempat`);
  if ((r = /^(S?Q\d|SESSION|RACE) WILL NOT BE RESUMED$/.exec(m))) return ya(`${{ SESSION: 'Sesi', RACE: 'Balapan' }[r[1]!] ?? r[1]} tidak dilanjutkan`);
  if ((r = /^START OF (S?Q\d|SESSION|RACE) WILL BE DELAYED$/.exec(m))) return ya(`Mulainya ${{ SESSION: 'sesi', RACE: 'balapan' }[r[1]!] ?? r[1]} ditunda`);
  if ((r = /^RECOVERY VEHICLE ON TRACK/.exec(m))) return ya(`Kendaraan derek di lintasan${di}`);
  const t = turunkan(m);
  return { teks: t.charAt(0).toUpperCase() + t.slice(1), dikenal: false };
}
