// data/default-challenges.js
// Seed content only — fully editable/deletable via Settings > Challenge Manager.

let _seq = 0;
const nextId = () => `seed-${++_seq}`;

const TRUTH_TEXT = [
  'Kebiasaan aneh apa yang masih kamu lakuin sampai sekarang?',
  'Pernah gak sengaja nge-chat orang yang salah? Ceritain!',
  'Barang paling gak penting yang pernah kamu beli itu apa?',
  'Kalau bisa tukar hidup sama 1 orang di ruangan ini, siapa dan kenapa?',
  'Hal paling memalukan yang pernah kejadian pas sekolah/kuliah?',
  'Kalau harus makan 1 makanan doang seumur hidup, pilih apa?',
  'Pernah nangis nonton film/drama? Judulnya apa?',
  'Screen time HP kamu kemarin berapa jam? Jujur!',
  'Hal yang paling kamu takutin tapi jarang kamu akuin?',
  'Siapa orang yang paling kamu kagumi dan kenapa?',
  'Pernah bohong demi menghindari acara kumpul-kumpul?',
  'Kalau menang lotre besok, 3 hal pertama yang kamu beli?',
  'Kebiasaan orang lain yang paling bikin kamu kesel itu apa?',
  'Pernah nyasar parah? Ceritain kejadiannya!',
  'Aplikasi apa yang paling sering kamu buka tapi malu ngaku?',
  'Kalau bisa balik ke umur berapa, kamu pilih umur berapa?',
  'Hal random yang kamu Google tengah malam, apa itu?',
  'Pernah ketiduran di tempat yang gak biasa? Di mana?',
  'Satu hal yang pengen banget kamu coba tapi belum kesampaian?',
  'Kalau harus ganti nama sekarang, kamu mau nama apa?',
];

const DARE_TEXT = [
  'Tirukan gaya jalan salah satu pemain di sini selama 15 detik.',
  'Nyanyi 1 baris lagu galau dengan suara paling dramatis.',
  'Bikin ekspresi wajah paling aneh dan tahan 10 detik.',
  'Kirim pesan "aku sayang kamu" ke kontak random di HP kamu.',
  'Joget bebas selama 15 detik, gaya sesuka hati.',
  'Ngomong pakai aksen daerah lain sampai giliran kamu berikutnya.',
  'Foto selfie paling jelek dan kirim ke grup chat manapun.',
  'Push up 10 kali di tempat, sekarang juga.',
  'Peragakan alur film apapun cuma pakai gerakan tangan, biar yang lain nebak.',
  'Panggil pemain di kanan kamu pakai julukan lucu sampai 3 giliran ke depan.',
  'Baca 1 pesan random di HP kamu dengan suara robot.',
  'Cium punggung tangan sendiri sambil bilang "you are welcome".',
  'Buat pantun 4 baris dadakan tentang pemain di kiri kamu.',
  'Peragakan gaya jalan model catwalk keliling ruangan.',
  'Ketawa ngakak palsu tanpa henti selama 10 detik.',
  'Ngomong semua kalimat kamu pakai rima sampai giliran berikutnya.',
  'Tebak umur salah satu pemain, langsung dan sopan-sopan aja.',
  'Videocall siapapun dan nyanyiin selamat ulang tahun walau bukan ultahnya.',
  'Duduk di lantai lalu berdiri lagi tanpa pakai bantuan tangan.',
  'Kasih pujian tulus ke semua pemain satu-satu, harus kedengeran serius.',
];

export const DEFAULT_CHALLENGES = {
  truth: TRUTH_TEXT.map((text) => ({ id: nextId(), type: 'truth', text })),
  dare: DARE_TEXT.map((text) => ({ id: nextId(), type: 'dare', text })),
};
