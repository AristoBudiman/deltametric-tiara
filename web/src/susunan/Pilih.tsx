/** Memilih, menyimpan, dan berbagi susunan. Dipakai PC dan HP; isinya berbeda karena susunannya terpisah. */
import { useId, useRef, useState } from 'react';
import { PANEL, type Panel } from '../../../inti/susunan.ts';
import { NAMA_KELOMPOK, type Susunan } from '../data/susunan.ts';

export function PilihSusunan({ u, hp, atur }: { u: Susunan; hp: boolean; atur: () => void }) {
  const id = useId(), kotak = useRef<HTMLDivElement>(null), [nama, setNama] = useState(''), [kabar, setKabar] = useState(''), tutup = () => kotak.current?.hidePopover();
  const ekspor = () => { const a = document.createElement('a'), b = u.berkas(); a.href = URL.createObjectURL(new Blob([JSON.stringify(b, null, 2)], { type: 'application/json' })); a.download = `susunan-${b.nama.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  return <><button className="tombol" popoverTarget={id}>Susunan</button><div ref={kotak} id={id} popover="auto" className="lembar susunan-pilih"><h2>Susunan {NAMA_KELOMPOK[u.kelompok]}{hp ? ' di HP' : ''}</h2>
    <ul>{u.jadi.map((j) => <li key={j.kunci}><button aria-pressed={u.dari === j.kunci} onClick={() => { u.pilih(j.kunci); setKabar(''); }}><b>{j.nama}</b><span>{j.untuk}{u.dari === j.kunci && u.berubah ? '. Sudah kamu ubah' : ''}</span></button></li>)}{u.sendiri.map((j) => <li key={j.id}><button aria-pressed={u.dari === j.id} onClick={() => u.pilih(j.id)}><b>{j.nama}</b><span>Susunan sendiri</span></button><button className="jelas" aria-label={`Hapus susunan ${j.nama}`} onClick={() => u.hapus(j.id)}>Hapus</button></li>)}</ul>
    <p className="susunan-aksi"><button className="tombol" onClick={() => { tutup(); atur(); }}>{hp ? 'Atur isi tab' : 'Atur panel'}</button>{u.berubah && <button className="tombol" onClick={u.kembalikan}>Kembalikan seperti semula</button>}</p>
    {u.asli !== u.kelompok || u.pisah ? <label className="pilihan"><input type="checkbox" checked={u.pisah} onChange={(e) => u.setPisah(e.target.checked)} /><span><b>{NAMA_KELOMPOK[u.asli]} punya susunan sendiri</b>Tanpa ini, susunannya sama dengan {NAMA_KELOMPOK[u.asli === 'sprint' ? 'race' : 'qualifying']}.</span></label> : null}
    <form className="susunan-simpan" onSubmit={(e) => { e.preventDefault(); u.simpan(nama); setNama(''); setKabar('Tersimpan.'); }}><label><span className="sr">Nama susunan</span><input value={nama} maxLength={40} placeholder="Simpan dengan nama" onChange={(e) => setNama(e.target.value)} required /></label><button className="tombol">Simpan</button></form>
    <p className="susunan-aksi"><button className="jelas" onClick={ekspor}>Simpan ke berkas</button><label className="jelas">Buka dari berkas<input className="sr" type="file" accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void f.text().then((t) => setKabar(u.impor(t))); }} /></label></p>{kabar && <p role="status">{kabar}</p>}</div></>;
}
const TAB_MAKS = 6;
/** HP: urutan dan isi tab, dengan tombol yang cukup besar untuk jempol. */
export function AturHp({ u, selesai }: { u: Susunan; selesai: () => void }) {
  const h = u.hp, tukar = (i: number, d: number) => { const a = [...h]; [a[i], a[i + d]] = [a[i + d]!, a[i]!]; u.ubah({ hp: a }); }, lain = u.tersedia.filter((p) => !h.includes(p));
  return <section className="atur-hp gulir" data-gulir aria-label="Atur isi tab"><header><h2>Tab {NAMA_KELOMPOK[u.kelompok]}</h2><button className="tombol" onClick={selesai}>Selesai</button></header><p className="redup">Yang pertama terbuka lebih dulu. Paling banyak {TAB_MAKS}.</p>
    <ol>{h.map((p, i) => <li key={p}><b>{PANEL[p]}</b><button disabled={!i} aria-label={`Naikkan ${PANEL[p]}`} onClick={() => tukar(i, -1)}>↑</button><button disabled={i === h.length - 1} aria-label={`Turunkan ${PANEL[p]}`} onClick={() => tukar(i, 1)}>↓</button><button disabled={h.length === 1} onClick={() => u.ubah({ hp: h.filter((x) => x !== p) })}>Lepas</button></li>)}</ol>
    {h.length < TAB_MAKS && <><h3>Tambahkan</h3><ul>{lain.map((p: Panel) => <li key={p}><b>{PANEL[p]}</b><button onClick={() => u.ubah({ hp: [...h, p] })}>Tambah</button></li>)}</ul></>}{u.berubah && <button className="tombol" onClick={u.kembalikan}>Kembalikan seperti semula</button>}</section>;
}
