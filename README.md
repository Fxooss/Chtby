# Ell - ChtBot

Web chatbot AI dengan API Enrai (model: Chatgpt, Deepseek, GLM).

## Jalankan di HP (Termux) atau PC
Butuh Node.js 18 ke atas. Tidak perlu npm install.

    pkg install nodejs        # khusus Termux
    cd ell-chtbot
    node server.js

Lalu buka http://localhost:3000

Jangan buka public/index.html langsung: chat butuh server.js.

## Online lewat GitHub + Vercel
1. Upload isi folder ini ke repo GitHub, JANGAN sertakan file .env
2. Di vercel.com: Add New > Project > pilih repo, preset "Other"
3. Environment Variables: ENRAI_API_KEY = key kamu
4. Deploy

GitHub Pages tidak bisa dipakai karena tidak menjalankan server.

Catatan: siapa pun yang tahu alamat web-mu akan memakai kuota key itu.

## API key
- Lokal: ada di file .env (file tersembunyi)
- Atau isi sendiri di menu Pengaturan
