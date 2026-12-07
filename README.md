# Smart_Health_RAW
Smart Health &amp; Emergency Response System

## Milestone 1: LBS & Interactive Mapping

- `react-native-maps` menampilkan peta interaktif dan marker lokasi.
- `expo-location` meminta izin lokasi foreground saat pengguna mengaktifkan pelacakan.
- Hook `useLocationTracking` menyesuaikan `distanceInterval` berdasarkan kecepatan: 5 m saat lambat, 15 m saat kecepatan sedang, dan 30 m saat cepat.
- Jarak garis lurus dari posisi pengguna ke marker contoh dihitung dengan rumus Haversine.
- Marker "Pos Medis Demo" adalah data simulasi di sekitar lokasi pertama yang didapat; ganti dengan data fasilitas kesehatan nyata sebelum digunakan sebagai layanan.

Jalankan `npm run android` atau `npm run ios` untuk menguji pada perangkat/simulator. Peta dapat diuji dengan Expo Go; distribusi app binary dengan Google Maps memerlukan API key dan konfigurasi sesuai panduan `react-native-maps`.

## Milestone 4: Advanced UI Polish

- `orientation: "default"` mengizinkan rotasi dan `useWindowDimensions` menata ulang antarmuka berdasarkan ukuran serta orientasi layar.
- Layar kecil memakai navigasi bawah; tablet menggunakan sidebar berdasarkan sisi layar terpendek agar ponsel landscape tetap memakai navigasi mobile.
- Tombol navigasi dan pelacakan memiliki mikro-interaksi skala menggunakan Reanimated.
- Halaman notifikasi menampilkan skeleton loader animatif saat data pertama kali dimuat.
- Halaman dokumen dan Secure Storage memakai `KeyboardAvoidingView`; seluruh layar tetap berada di dalam `SafeAreaProvider` dan `SafeAreaView`.
