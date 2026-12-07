# Studio Penukar Haba LMTD & ε-NTU (Hex LMTD Studio)

WebApp P&P interaktif bagi topik **Analisis Penukar Haba (Kaedah LMTD, Faktor Pembetulan F & ε-NTU)** peringkat sarjana muda, seragam dengan tema & seni bina *Natural & Mixed Convection Studio*, sedia untuk hos di **Vercel** dan sematan (*Embed URL*) di **Google Sites**.

## Ciri Utama
- **2 Mod Pengajaran:** Mod Reka Bentuk (*Design*: cari Luas $A$ & Panjang Tiub $L$) dan Mod Analisis (*Rating*: kaedah $\varepsilon$-NTU cari $Q$, $T_{h,out}$, $T_{c,out}$).
- **3 Konfigurasi Aliran dengan Faktor $F$ Automatik:** Tiub Berganda Berlawanan ($F=1$), Tiub Berganda Selari ($F=1$), dan 1-Shell 2n-Tube Pass ($F(P,R)$ dikira secara analitikal automatik lengkap dengan pengesanan asimptot & had $F < 0.75$).
- **Visualisasi Canvas 2D Masa Nyata:** Animasi zarah bendalir panas & sejuk bertukar warna mengikut profil suhu analitikal sebenar $\Delta T(x) = \Delta T_1 (\Delta T_2/\Delta T_1)^{x/L}$, anak panah fluks haba tempatan $q''(x)$ merentasi dinding tiub, **Prob Pengukur Maya**, dan **Kad Terapung**.
- **2 Graf Analitikal:** Profil Suhu $T_h(x)$ & $T_c(x)$ serta Taburan Fluks Haba Tempatan $q''(x)$ dengan perbandingan garis purata LMTD vs. AMTD.
- **Mod Uji Pemahaman (*Quiz Mode*):** Menyembunyikan keputusan metrik & jalan kerja bagi latihan manual pelajar.
- **4 Tab P&P:** Simulasi & Visualisasi, Pengiraan Langkah demi Langkah, Bandingkan Aliran & Anggaran Kos (RM), dan Nota Teori.

## Cara Deploy ke Vercel & Semat di Google Sites
1. Muat naik (*push*) folder ini ke repositori GitHub.
2. Import repositori di [Vercel](https://vercel.com) (Vite akan dikesan secara automatik).
3. Di Google Sites: **Insert -> Embed -> By URL**, tampal pautan Vercel, dan pilih **Whole page**.
