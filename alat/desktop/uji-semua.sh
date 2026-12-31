#!/bin/sh
# Uji aplikasi jadi beserta saksi dari Windows. Pakai: sh alat/desktop/uji-semua.sh [berkas exe] [bagian]
cd "$(dirname "$0")/../.." || exit 1; mkdir -p uji/sementara
EXE="$(cygpath -w "$(realpath "${1:-rilis/win-unpacked/DeltaMetric.exe}")")"; M=uji/sementara/henti; rm -f $M
powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File alat/desktop/saksi.ps1 -Exe "$EXE" -Berhenti "$M" > uji/sementara/saksi.txt 2>&1 &
sleep 2; timeout 200 node alat/desktop/uji-aplikasi.ts "$EXE" $2; K=$?; touch $M; wait; cat uji/sementara/saksi.txt
grep -q 'aktif 0 kali, menyentuh layar utama: *.$\|aktif 0 kali, menyentuh layar utama: *$' uji/sementara/saksi.txt || { echo 'GAGAL saksi: aturan layar pemakai dilanggar'; K=1; }; exit $K
