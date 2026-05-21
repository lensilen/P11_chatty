# Chatty

Nama: Benita Aryani  
NIM: 2410501023  
Kelas: B

Chatty adalah aplikasi mobile chat real-time berbasis React Native, Expo, Firebase Authentication, dan Cloud Firestore.

## Kebutuhan

- Node.js 18 atau lebih baru.
- npm.
- Expo Go di perangkat Android/iOS, atau emulator/simulator yang sudah siap.

## Instalasi

Install dependency:

```bash
npm install
```

Buat file `.env` di root project, lalu isi konfigurasi Firebase dengan nama variable berikut:

```bash
EXPO_PUBLIC_FIREBASE_API_KEY=your_api_key
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your_auth_domain
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your_storage_bucket
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
EXPO_PUBLIC_FIREBASE_APP_ID=your_app_id
```

## Menjalankan Project

Jalankan Metro/Expo development server:

```bash
npm start
```

Pilihan lain:

```bash
npm run android
npm run ios
```

Untuk mengecek lint:

```bash
npm run lint
```

## Catatan Firebase

Pastikan Firebase Authentication sudah mengaktifkan provider Email/Password. Firestore juga perlu tersedia karena aplikasi menyimpan data pengguna dan pesan di collection `users` dan `messages`.
