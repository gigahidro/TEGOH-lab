import LogicLabGame from '@/games/logiclab/LogicLabGame.vue';

/**
 * Registry plugin game interaktif.
 * Untuk menambah game baru nanti:
 * 1) Buat komponen Vue di src/games/<nama-game>/
 * 2) Daftarkan game_type di sini
 * 3) Tambahkan data ke tabel `games` di database Learning Lab (tanpa ubah TEGOH2).
 */
export const GAME_REGISTRY = {
    logic_gates: LogicLabGame,
};
