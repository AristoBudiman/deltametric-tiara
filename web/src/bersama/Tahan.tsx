import { Component, type ReactNode } from 'react';
/** Panel yang mogok tidak menjatuhkan layar: hanya tempatnya sendiri yang diganti pesan, dan ia mencoba lagi sendiri sesudah data berganti. */
export class Tahan extends Component<{ nama: string; children: ReactNode }, { galat: string | null; coba: number }> {
  override state = { galat: null as string | null, coba: 0 }; #jam = 0;
  static getDerivedStateFromError(e: unknown) { return { galat: String((e as Error)?.message ?? e) }; }
  override componentDidCatch(e: unknown) { console.warn(`Panel ${this.props.nama} mogok:`, e); clearTimeout(this.#jam); if (this.state.coba < 20) this.#jam = window.setTimeout(this.ulang, Math.min(30_000, 2000 * 2 ** this.state.coba)); }
  override componentWillUnmount() { clearTimeout(this.#jam); }
  ulang = () => { this.setState({ galat: null, coba: this.state.coba + 1 }); };
  override render() { return this.state.galat === null ? this.props.children : <section className="mogok" role="alert"><p><b>{this.props.nama} berhenti sebentar</b></p><p className="redup">Ada data yang tidak bisa dibaca. Panel lain tetap berjalan, dan yang ini dicoba lagi sendiri.</p><button className="tombol" onClick={this.ulang}>Coba sekarang</button></section>; }
}
