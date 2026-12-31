/** Race Control, penalti, dan track limits. */
import { useState } from 'react';
import { insiden, penalti, pesanRC, saatRC, trackLimits, type KelompokRC } from '../../../inti/pelanggaran.ts';
import { usePilihan, useSiaran, useSorot } from '../bersama/pakai.ts';
import { hukuman, sebab, terjemahRC } from '../../../inti/terjemah.ts';
import { Jelas } from '../bersama/Jelas.tsx';

const STATUS = { dicatat: 'Dicatat', diselidiki: 'Diselidiki', 'sesudah-race': 'Diputus sesudah balapan', selesai: 'Tanpa tindakan', penalti: 'Penalti' } as const;
const SARING: [KelompokRC | 'semua', string][] = [['semua', 'Semua pesan'], ['bendera', 'Bendera'], ['stewards', 'Stewards'], ['insiden', 'Insiden'], ['track-limits', 'Track limits'], ['lain', 'Lainnya']];
/** Tempat kejadian. Bila letak tikungannya diketahui, menyentuhnya membawa kamera ke sana. */
function Tikungan({ no }: { no: number }) { const s = useSiaran(), { terbang } = useSorot(), t = s.lintasan.berkas.tikungan?.find((x) => x.no === no); return t ? <button className="jelas" title="Lihat di lintasan" onClick={() => terbang(t.s)}>Tikungan {no}</button> : <span className="redup">Tikungan {no}</span>; }
export function Kabar({ banyak = 6 }: { banyak?: number }) {
  const s = useSiaran(), { pilih, ubah } = usePilihan(), [isi, setIsi] = useState<'pesan' | 'penalti' | 'limits'>('pesan'), [saring, setSaring] = useState<KelompokRC | 'semua'>('semua');
  const P = penalti(s.sesi), I = insiden(s.sesi).filter((x) => x.status === 'dicatat' || x.status === 'diselidiki' || x.status === 'sesudah-race'), T = trackLimits(s.sesi), kode = (m: string) => s.baris.find((b) => b.nomor === m)?.kode ?? m;
  // Bendera biru untuk mobil yang disalip ada puluhan dan tidak mengubah apa pun bagi penonton.
  const semua = pesanRC(s.sesi).filter((x) => !/BLUE FLAG/.test(x.teks)), pesan = semua.filter((x) => saring === 'semua' || x.kelompok === saring).slice(-banyak).reverse(), periksa = I.filter((x) => x.status === 'diselidiki').length, sesudah = I.filter((x) => x.status === 'sesudah-race').length;
  const siapa = (m: string[]) => m.slice(0, 3).map((n) => { const b = s.baris.find((x) => x.nomor === n); return b ? <button key={n} className="kabar-mobil" onClick={() => ubah(n)}>{n} {b.kode}</button> : null; });
  const tombol = ([['pesan', 'Pesan', 0], ['penalti', 'Penalti', P.length + I.length], ['limits', 'Track limits', T.length]] as const);
  return (
    <section className="kabar" aria-label="Race Control" data-gulir>
      <div className="pilah" role="group" aria-label="Isi panel Race Control">{tombol.map(([k, n, j]) => <button key={k} aria-pressed={isi === k} onClick={() => setIsi(k)}>{n}{j ? <small>{j}</small> : null}</button>)}</div>
      {isi === 'pesan' && <p className="kabar-saring"><label><span className="sr">Saring pesan</span><select value={saring} onChange={(e) => setSaring(e.target.value as KelompokRC)}>{SARING.map(([k, n]) => { const j = k === 'semua' ? semua.length : semua.filter((x) => x.kelompok === k).length; return <option key={k} value={k} disabled={!j}>{n}, {j}</option>; })}</select></label>{periksa + sesudah > 0 && <button className="jelas" onClick={() => setIsi('penalti')}>{periksa ? `${periksa} sedang diselidiki` : `${sesudah} diputus sesudah sesi`}</button>}</p>}
      {isi === 'pesan' && <ol className="kabar-pesan">{pesan.length ? pesan.map((x, i) => <li key={`${x.waktu}${x.teks}`} data-baru={!i || undefined}><span className="redup">{saatRC(s.sesi, x)}</span><span>{terjemahRC(x.teks).teks}{(x.mobil.length > 0 || x.tikungan !== null) && <span className="kabar-ujung">{siapa(x.mobil)}{x.tikungan !== null && <Tikungan no={x.tikungan} />}</span>}</span></li>) : <li className="redup">Belum ada pesan.</li>}</ol>}
      {isi === 'penalti' && <ol className="kabar-pesan">{P.map((x, i) => <li key={`p${i}`}><button onClick={() => ubah(x.mobil)}>{kode(x.mobil)}</button><span><b>{hukuman(x.hukuman)}</b>, {sebab(x.alasan)}, {saatRC(s.sesi, x).toLowerCase()}. {x.dijalani ? 'Sudah dijalani.' : 'Belum dijalani.'}</span></li>)}
        {I.map((x, i) => <li key={`i${i}`}><span>{x.mobil.slice(0, 2).map(kode).join(', ')}</span><span><b>{STATUS[x.status]}</b>{x.tikungan ? <>, <Tikungan no={x.tikungan} /></> : ''}, {saatRC(s.sesi, x).toLowerCase()}{x.alasan ? `, ${sebab(x.alasan)}` : ''}.</span></li>)}{!P.length && !I.length && <li className="redup">Belum ada penalti atau insiden yang diselidiki.</li>}</ol>}
      {isi === 'limits' && <p className="redup kabar-catatan">Batang: waktu dihapus. <Jelas i="limits">Apa itu track limits?</Jelas></p>}
      {isi === 'limits' && <ol className="limits">{T.length ? T.map((x) => <li key={x.mobil}><button aria-pressed={x.mobil === pilih} onClick={() => ubah(x.mobil)}><b>{kode(x.mobil)}</b><span className="limits-butir" aria-label={`${x.dihapus.length} waktu dihapus`}>{x.dihapus.map((_, i) => <i key={i} />)}{x.hitamPutih && <svg width="16" height="12" viewBox="0 0 16 12" role="img" aria-label="Bendera hitam-putih"><path d="M0 0H16V12H0Z" fill="#fff" stroke="currentColor" /><path d="M0 0 16 12H0Z" fill="#15171c" /></svg>}</span><span className="redup">{x.dihukum ? 'Dihukum' : x.terancam ? 'Berikutnya penalti' : `${x.dihapus.length} dihapus`}</span></button></li>) : <li className="redup">Belum ada waktu yang dihapus.</li>}</ol>}
    </section>
  );
}
