import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { config } from './config.js';

let dbInstance = null;

export function createDatabase(dbPath = config.dbPath) {
    if (dbPath !== ':memory:') {
        fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    const db = new DatabaseSync(dbPath);
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA foreign_keys = ON;');
    initSchema(db);
    seedDefaultGames(db);
    return db;
}

export function getDb() {
    if (!dbInstance) {
        dbInstance = createDatabase();
    }
    return dbInstance;
}

export function initSchema(db) {
    db.exec(`
        CREATE TABLE IF NOT EXISTS games (
            id TEXT PRIMARY KEY,
            slug TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            subject_name TEXT NOT NULL,
            grade_level TEXT NOT NULL DEFAULT 'Kelas X SMA / Fase E',
            element_name TEXT,
            learning_model TEXT NOT NULL DEFAULT 'Problem Based Learning (PBL)',
            duration_label TEXT NOT NULL DEFAULT '2 Pertemuan × 2 JP (180 Menit)',
            summary TEXT,
            capaian_pembelajaran TEXT,
            objectives_json TEXT NOT NULL DEFAULT '[]',
            lesson_plan_json TEXT NOT NULL DEFAULT '{}',
            materials_content_json TEXT NOT NULL DEFAULT '{}',
            game_type TEXT NOT NULL DEFAULT 'logic_gates',
            game_config_json TEXT NOT NULL DEFAULT '{}',
            passing_score INTEGER NOT NULL DEFAULT 75,
            is_published INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS sessions (
            id TEXT PRIMARY KEY,
            tegoh_user_id TEXT,
            alias TEXT NOT NULL,
            class_name TEXT NOT NULL DEFAULT 'X SMA',
            role TEXT NOT NULL DEFAULT 'STUDENT',
            auth_source TEXT NOT NULL DEFAULT 'guest_demo',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            last_seen_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_tegoh_user_id
            ON sessions(tegoh_user_id) WHERE tegoh_user_id IS NOT NULL;

        CREATE TABLE IF NOT EXISTS game_progress (
            id TEXT PRIMARY KEY,
            game_id TEXT NOT NULL,
            session_id TEXT NOT NULL,
            state_json TEXT NOT NULL DEFAULT '{}',
            best_score REAL,
            is_passed INTEGER NOT NULL DEFAULT 0,
            last_accessed_at TEXT NOT NULL DEFAULT (datetime('now')),
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
            FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
            UNIQUE (game_id, session_id)
        );

        CREATE TABLE IF NOT EXISTS questions (
            id TEXT PRIMARY KEY,
            game_id TEXT NOT NULL,
            assessment_type TEXT NOT NULL DEFAULT 'SUMMATIVE',
            question_type TEXT NOT NULL DEFAULT 'MULTIPLE_CHOICE',
            tp_code TEXT,
            question_text TEXT NOT NULL,
            options_json TEXT,
            accepted_answers_json TEXT NOT NULL,
            display_answer TEXT NOT NULL,
            explanation TEXT,
            points REAL NOT NULL DEFAULT 10,
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
            UNIQUE (game_id, assessment_type, sort_order)
        );
        CREATE INDEX IF NOT EXISTS idx_questions_lookup
            ON questions(game_id, assessment_type, sort_order);

        CREATE TABLE IF NOT EXISTS attempts (
            id TEXT PRIMARY KEY,
            game_id TEXT NOT NULL,
            session_id TEXT NOT NULL,
            assessment_type TEXT NOT NULL DEFAULT 'SUMMATIVE',
            score REAL NOT NULL DEFAULT 0,
            max_score REAL NOT NULL DEFAULT 100,
            percentage REAL NOT NULL DEFAULT 0,
            mc_correct INTEGER NOT NULL DEFAULT 0,
            mc_total INTEGER NOT NULL DEFAULT 0,
            short_correct INTEGER NOT NULL DEFAULT 0,
            short_total INTEGER NOT NULL DEFAULT 0,
            is_passed INTEGER NOT NULL DEFAULT 0,
            answers_payload_json TEXT NOT NULL DEFAULT '[]',
            completed_at TEXT NOT NULL DEFAULT (datetime('now')),
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
            FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_attempts_game_session
            ON attempts(game_id, session_id, created_at);

        CREATE TABLE IF NOT EXISTS reflections (
            id TEXT PRIMARY KEY,
            game_id TEXT NOT NULL,
            session_id TEXT NOT NULL,
            concept_understood TEXT NOT NULL,
            difficulty_text TEXT NOT NULL,
            real_world_benefit TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
            FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_reflections_game_session
            ON reflections(game_id, session_id, created_at);

        CREATE TABLE IF NOT EXISTS usability_surveys (
            id TEXT PRIMARY KEY,
            game_id TEXT NOT NULL,
            session_id TEXT NOT NULL,
            respondent_role TEXT NOT NULL DEFAULT 'STUDENT',
            q_clarity INTEGER NOT NULL,
            q_usability INTEGER NOT NULL,
            q_interactivity INTEGER NOT NULL,
            q_feedback INTEGER NOT NULL,
            q_satisfaction INTEGER NOT NULL,
            avg_score REAL NOT NULL,
            comment TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
            FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_surveys_game_session
            ON usability_surveys(game_id, session_id, created_at);
    `);
}

export function seedDefaultGames(db) {
    const slug = 'informatika-x-ipo-gerbang-logika';
    const existing = db.prepare('SELECT id FROM games WHERE slug = ?').get(slug);
    const gameId = existing?.id || randomUUID();

    const objectives = [
        {
            code: 'TP 1',
            meeting: 1,
            level: 'LOTS (C2)',
            audience: 'Peserta didik kelas X',
            behavior: 'Menjelaskan dinamika Input-Process-Output (peran ALU Von Neumann), sinyal biner, serta fungsi gerbang AND, OR, dan NOT',
            condition: 'Setelah mengamati demonstrasi dan mengeksplorasi Lab Simulasi TEGOH (LogicLab)',
            degree: 'Nilai minimal 75 pada kuis formatif',
        },
        {
            code: 'TP 2',
            meeting: 1,
            level: 'LOTS (C3)',
            audience: 'Peserta didik kelas X',
            behavior: 'Menentukan nilai output gerbang AND, OR, dan NOT menggunakan tabel kebenaran',
            condition: 'Diberikan kombinasi sinyal input biner pada suatu kasus',
            degree: 'Ketepatan minimal 75% pada LKPD 1',
        },
        {
            code: 'TP 3',
            meeting: 2,
            level: 'LOTS (C2-C3)',
            audience: 'Peserta didik kelas X',
            behavior: 'Menjelaskan prinsip kerja dan menentukan output gerbang NAND serta XOR pada berbagai kombinasi input',
            condition: 'Setelah bereksperimen pada Lab Simulasi TEGOH (LogicLab)',
            degree: 'Nilai minimal 75 pada asesmen sumatif',
        },
        {
            code: 'TP 4',
            meeting: 2,
            level: 'HOTS (C4)',
            audience: 'Peserta didik kelas X',
            behavior: 'Menganalisis syarat logika kasus dan merangkai kombinasi gerbang yang tepat beserta alasannya',
            condition: 'Diberikan studi kasus sistem kendali digital sederhana pada Misi Drag & Drop',
            degree: 'Nilai minimal 75 pada LKPD 2 dan asesmen sumatif',
        },
    ];

    const lessonPlan = {
        approach: 'Pembelajaran Mendalam (Berkesadaran, Bermakna, Menggembirakan)',
        dimensions: [
            'Keimanan dan Ketakwaan terhadap Tuhan YME',
            'Penalaran Kritis',
            'Kreativitas',
            'Kolaborasi',
            'Komunikasi',
            'Kemandirian',
        ],
        meetings: [
            {
                number: 1,
                title: 'Model Input-Process-Output (Von Neumann) & Gerbang Dasar (AND, OR, NOT)',
                duration: '2 JP (90 Menit)',
                steps: [
                    { phase: 'Pendahuluan (10 Menit)', activity: 'Doa, cek kesiapan, asesmen awal diagnostik, apersepsi saklar & keyboard, serta penyampaian TP 1-TP 2.' },
                    { phase: 'Inti: Memahami (30 Menit)', activity: 'Orientasi masalah kunci ganda & lampu otomatis, pembagian peran, serta eksplorasi alur IPO + gerbang AND, OR, NOT di Lab Simulasi TEGOH LogicLab.' },
                    { phase: 'Inti: Mengaplikasi (30 Menit)', activity: 'Melengkapi tabel kebenaran LKPD 1, analisis kasus ruang arsip dan koridor, serta presentasi temuan kelompok.' },
                    { phase: 'Inti: Merefleksi & Penutup (20 Menit)', activity: 'Pelurusan miskonsepsi, Kuis Formatif TP 1, kesimpulan bersama, dan refleksi digital.' },
                ],
            },
            {
                number: 2,
                title: 'Gerbang NAND, XOR, dan Misi Rangkaian Kendali Digital',
                duration: '2 JP (90 Menit)',
                steps: [
                    { phase: 'Pendahuluan (10 Menit)', activity: 'Doa, review tabel kebenaran Pertemuan 1, pertanyaan pemantik saklar tangga dua arah & alarm darurat, penyampaian TP 3-TP 4.' },
                    { phase: 'Inti: Memahami (20 Menit)', activity: 'Orientasi masalah alarm bertingkat & saklar dua arah, rotasi peran kelompok, dan eksplorasi NAND serta XOR di Lab Simulasi TEGOH LogicLab.' },
                    { phase: 'Inti: Mengaplikasi (30 Menit)', activity: 'Menyelesaikan 4 Level Misi Drag & Drop (Brankas Emas, Lampu Taman, Menara Alarm, Lampu Tangga), mengisi LKPD 2, dan demonstrasi solusi.' },
                    { phase: 'Inti: Merefleksi & Penutup (30 Menit)', activity: 'Penguatan rangkaian bertingkat, Asesmen Sumatif (Pilihan Ganda & Isian Singkat), refleksi diri, dan survei evaluasi media.' },
                ],
            },
        ],
    };

    const materialsContent = {
        ipo_blocks: [
            {
                stage: 'Input',
                role: 'Perangkat Masukan',
                examples: 'Keyboard, Mouse, Sensor Cahaya, Saklar Akses',
                detail: 'Mengubah aksi fisik atau data mentah menjadi sinyal biner 0 (OFF) dan 1 (ON).',
            },
            {
                stage: 'Process',
                role: 'CPU (CU + ALU) & Memori',
                examples: 'Arithmetic Logic Unit (ALU), Control Unit (CU), RAM',
                detail: 'Control Unit mengatur instruksi dari memori, lalu ALU mengolah sinyal biner memakai rangkaian gerbang logika.',
            },
            {
                stage: 'Output',
                role: 'Perangkat Keluaran',
                examples: 'Monitor, Lampu Indikator, Kunci Otomatis, Alarm',
                detail: 'Menampilkan hasil keputusan logika (0 = mati/terkunci, 1 = menyala/terbuka) kepada pengguna.',
            },
        ],
        gates: [
            { code: 'AND', formula: 'Y = A · B', rule: 'Output bernilai 1 hanya jika semua input bernilai 1.', analogy: 'Dua saklar dipasang seri; lampu menyala jika keduanya ON.' },
            { code: 'OR', formula: 'Y = A + B', rule: 'Output bernilai 1 jika minimal satu input bernilai 1.', analogy: 'Dua saklar dipasang paralel; bel bunyi jika salah satu ditekan.' },
            { code: 'NOT', formula: "Y = A'", rule: 'Membalik nilai input tunggal (0 menjadi 1, 1 menjadi 0).', analogy: 'Lampu taman otomatis yang menyala saat cahaya gelap (0).' },
            { code: 'NAND', formula: "Y = (A · B)'", rule: 'Kebalikan AND: bernilai 0 hanya jika semua input bernilai 1.', analogy: 'Sistem pengaman yang mati hanya ketika kedua kunci pengaman aktif.' },
            { code: 'XOR', formula: 'Y = A ⊕ B', rule: 'Output bernilai 1 hanya jika kedua input saling berbeda (0,1 atau 1,0).', analogy: 'Saklar lampu tangga dua arah (lantai bawah dan lantai atas).' },
        ],
        misconceptions: [
            'XOR sering disamakan dengan OR pada input (1, 1). Pada OR hasilnya 1, sedangkan pada XOR hasilnya 0 karena kedua input sama.',
            'NAND bukan berarti output 1 hanya saat (0, 0). NAND adalah kebalikan AND, sehingga bernilai 1 pada (0,0), (0,1), dan (1,0).',
            'Pada rangkaian bertingkat, selesaikan output gerbang pertama terlebih dahulu sebelum memasukkannya sebagai input gerbang berikutnya.',
        ],
        glossary: [
            { term: 'ALU (Arithmetic Logic Unit)', desc: 'Bagian CPU yang melakukan operasi aritmatika dan keputusan logika biner.' },
            { term: 'Arsitektur Von Neumann', desc: 'Model komputer yang memisahkan unit input, memori utama (data & program), CPU, dan output.' },
            { term: 'Biner', desc: 'Sistem bilangan berbasis 2 yang hanya menggunakan simbol 0 dan 1.' },
            { term: 'Tabel Kebenaran', desc: 'Tabel yang memetakan seluruh kombinasi input biner dan hasil output gerbang logika.' },
        ],
    };

    const gameConfig = {
        missions_count: 4,
        gates_count: 5,
        default_state: { explored_gates: ['AND'], completed_missions: [] },
        scope_note: 'Simulator edukatif berbasis logika biner tingkat gerbang dasar (bukan simulator kelistrikan analog atau SPICE).',
    };

    if (!existing) {
        db.prepare(`
            INSERT INTO games (
                id, slug, title, subject_name, grade_level, element_name,
                learning_model, duration_label, summary, capaian_pembelajaran,
                objectives_json, lesson_plan_json, materials_content_json,
                game_type, game_config_json, passing_score, is_published
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
        `).run(
            gameId,
            slug,
            'Pemrosesan Data Digital: Model Input-Process-Output & Gerbang Logika Dasar',
            'Informatika SMA',
            'Kelas X SMA / Fase E',
            'Sistem Komputer (Integrasi Berpikir Komputasional)',
            'Problem Based Learning (PBL)',
            '2 Pertemuan × 2 JP (180 Menit)',
            'Modul interaktif untuk memahami alur Input-Process-Output (arsitektur Von Neumann & ALU), sinyal biner 0/1, serta merangkai 5 gerbang logika dasar (AND, OR, NOT, NAND, XOR) melalui simulasi sirkuit dan misi drag & drop.',
            'Pada akhir Fase E, peserta didik mampu memahami model dan menyimulasikan dinamika Input-Process-Output dalam sebuah komputer Von Neumann; memahami peran sistem operasi dan mekanisme internal yang terjadi pada interaksi antara perangkat keras, perangkat lunak, dan pengguna; serta menerapkan pemikiran logis untuk menyelesaikan persoalan komputasi secara sistematis.',
            JSON.stringify(objectives),
            JSON.stringify(lessonPlan),
            JSON.stringify(materialsContent),
            'logic_gates',
            JSON.stringify(gameConfig),
            75
        );
    }

    const questions = [
        // DIAGNOSTIC (5)
        {
            assessment_type: 'DIAGNOSTIC',
            question_type: 'MULTIPLE_CHOICE',
            tp_code: 'Prasyarat',
            question_text: 'Bagian CPU yang bertugas melakukan perhitungan matematika dan operasi logika adalah...',
            options: ['Monitor', 'ALU (Arithmetic Logic Unit)', 'Hard Disk', 'Keyboard'],
            accepted_answers: [1],
            display_answer: 'ALU (Arithmetic Logic Unit)',
            explanation: 'ALU memproses operasi aritmatika dan logika di dalam CPU.',
            points: 20,
            sort_order: 1,
        },
        {
            assessment_type: 'DIAGNOSTIC',
            question_type: 'MULTIPLE_CHOICE',
            tp_code: 'Prasyarat',
            question_text: 'Dalam sistem digital komputer, dua simbol bilangan biner yang digunakan adalah...',
            options: ['1 dan 2', '0 dan 1', 'A dan B', '0 dan 9'],
            accepted_answers: [1],
            display_answer: '0 dan 1',
            explanation: 'Bilangan biner (basis 2) hanya terdiri atas angka 0 dan 1.',
            points: 20,
            sort_order: 2,
        },
        {
            assessment_type: 'DIAGNOSTIC',
            question_type: 'SHORT_ANSWER',
            tp_code: 'Prasyarat',
            question_text: 'Jika kondisi lampu menyala dilambangkan 1, maka kondisi lampu padam dilambangkan angka...',
            options: null,
            accepted_answers: ['0', 'nol'],
            display_answer: '0',
            explanation: 'Kondisi mati/OFF/False dalam sinyal biner diwakili angka 0.',
            points: 20,
            sort_order: 3,
        },
        {
            assessment_type: 'DIAGNOSTIC',
            question_type: 'MULTIPLE_CHOICE',
            tp_code: 'Prasyarat',
            question_text: 'Penekanan tombol pada keyboard merupakan contoh tahapan...',
            options: ['Input', 'Process', 'Output', 'Storage'],
            accepted_answers: [0],
            display_answer: 'Input',
            explanation: 'Keyboard berfungsi memasukkan data/perintah awal ke sistem komputer.',
            points: 20,
            sort_order: 4,
        },
        {
            assessment_type: 'DIAGNOSTIC',
            question_type: 'MULTIPLE_CHOICE',
            tp_code: 'Prasyarat',
            question_text: 'Jika pintu brankas mensyaratkan kartu akses DAN PIN harus benar keduanya, apakah pintu terbuka jika hanya kartu yang benar?',
            options: ['Ya, tetap terbuka', 'Tidak, tetap terkunci', 'Terbuka sebagian', 'Tergantung waktu'],
            accepted_answers: [1],
            display_answer: 'Tidak, tetap terkunci',
            explanation: 'Kata hubung DAN menuntut kedua syarat terpenuhi bersamaan.',
            points: 20,
            sort_order: 5,
        },

        // FORMATIVE (5)
        {
            assessment_type: 'FORMATIVE',
            question_type: 'MULTIPLE_CHOICE',
            tp_code: 'TP 1',
            question_text: 'Dalam arsitektur Von Neumann, urutan alur dasar pemrosesan data komputer adalah...',
            options: [
                'Output -> Process -> Input',
                'Input -> Process -> Output',
                'Process -> Input -> Output',
                'Output -> Input -> Process',
            ],
            accepted_answers: [1],
            display_answer: 'Input -> Process -> Output',
            explanation: 'Komputer menerima Input, mengolahnya di CPU/ALU (Process), lalu menghasilkan Output.',
            points: 20,
            sort_order: 1,
        },
        {
            assessment_type: 'FORMATIVE',
            question_type: 'SHORT_ANSWER',
            tp_code: 'TP 1',
            question_text: 'Jika gerbang OR menerima input A = 0 dan B = 1, berapakah output Y? (Jawab 0 atau 1)',
            options: null,
            accepted_answers: ['1'],
            display_answer: '1',
            explanation: 'Gerbang OR menghasilkan 1 apabila minimal salah satu input bernilai 1.',
            points: 20,
            sort_order: 2,
        },
        {
            assessment_type: 'FORMATIVE',
            question_type: 'SHORT_ANSWER',
            tp_code: 'TP 1',
            question_text: 'Jika gerbang NOT menerima sinyal input 1, berapakah nilai outputnya? (Jawab 0 atau 1)',
            options: null,
            accepted_answers: ['0'],
            display_answer: '0',
            explanation: 'Gerbang NOT (inverter) membalik sinyal 1 menjadi 0.',
            points: 20,
            sort_order: 3,
        },
        {
            assessment_type: 'FORMATIVE',
            question_type: 'MULTIPLE_CHOICE',
            tp_code: 'TP 1',
            question_text: 'Kapan gerbang logika AND menghasilkan nilai output 1?',
            options: [
                'Saat salah satu input bernilai 1',
                'Hanya saat semua input bernilai 1',
                'Saat semua input bernilai 0',
                'Saat kedua input berbeda',
            ],
            accepted_answers: [1],
            display_answer: 'Hanya saat semua input bernilai 1',
            explanation: 'Operasi AND (A · B) hanya bernilai 1 jika A = 1 dan B = 1.',
            points: 20,
            sort_order: 4,
        },
        {
            assessment_type: 'FORMATIVE',
            question_type: 'SHORT_ANSWER',
            tp_code: 'TP 1',
            question_text: 'Hitung output dari 1 AND 0! (Jawab 0 atau 1)',
            options: null,
            accepted_answers: ['0'],
            display_answer: '0',
            explanation: 'Karena salah satu input bernilai 0, hasil 1 AND 0 adalah 0.',
            points: 20,
            sort_order: 5,
        },

        // SUMMATIVE (12 = 8 MC * 7.5 + 4 Short * 10 = 100)
        {
            assessment_type: 'SUMMATIVE',
            question_type: 'MULTIPLE_CHOICE',
            tp_code: 'TP 1',
            question_text: 'Dalam arsitektur Von Neumann, komponen di dalam CPU yang melakukan perhitungan aritmatika sekaligus keputusan logika (AND, OR, NOT) adalah...',
            options: ['Control Unit (CU)', 'Arithmetic Logic Unit (ALU)', 'RAM', 'Output Device'],
            accepted_answers: [1],
            display_answer: 'Arithmetic Logic Unit (ALU)',
            explanation: 'ALU bertanggung jawab menjalankan operasi aritmatika dan gerbang logika di dalam CPU.',
            points: 7.5,
            sort_order: 1,
        },
        {
            assessment_type: 'SUMMATIVE',
            question_type: 'MULTIPLE_CHOICE',
            tp_code: 'TP 1',
            question_text: 'Dalam model Input-Process-Output, penekanan tombol saklar oleh pengguna termasuk tahap ..., sedangkan menyalanya lampu indikator termasuk tahap ...',
            options: ['Process - Input', 'Output - Process', 'Input - Output', 'Storage - Input'],
            accepted_answers: [2],
            display_answer: 'Input - Output',
            explanation: 'Penekanan saklar adalah masukan (Input) dan menyalanya lampu adalah keluaran (Output).',
            points: 7.5,
            sort_order: 2,
        },
        {
            assessment_type: 'SUMMATIVE',
            question_type: 'MULTIPLE_CHOICE',
            tp_code: 'TP 2',
            question_text: 'Gerbang logika manakah yang menghasilkan output 1 HANYA jika semua inputnya bernilai 1?',
            options: ['OR', 'AND', 'XOR', 'NOT'],
            accepted_answers: [1],
            display_answer: 'AND',
            explanation: 'Gerbang AND menerapkan perkalian logika (A · B), sehingga 1 · 1 = 1.',
            points: 7.5,
            sort_order: 3,
        },
        {
            assessment_type: 'SUMMATIVE',
            question_type: 'MULTIPLE_CHOICE',
            tp_code: 'TP 2',
            question_text: 'Jika Input A = 0 dan Input B = 1 masuk ke gerbang OR, berapakah nilai output Y?',
            options: ['0', '1', 'Tidak terdefinisi', 'Sama dengan nilai A'],
            accepted_answers: [1],
            display_answer: '1',
            explanation: 'Pada gerbang OR, cukup satu input bernilai 1 untuk menghasilkan output 1 (0 + 1 = 1).',
            points: 7.5,
            sort_order: 4,
        },
        {
            assessment_type: 'SUMMATIVE',
            question_type: 'MULTIPLE_CHOICE',
            tp_code: 'TP 1',
            question_text: 'Manakah fungsi utama dari gerbang NOT dalam rangkaian digital?',
            options: [
                'Menggabungkan dua sinyal positif',
                'Membalik kondisi logika input (inverter)',
                'Membandingkan perbedaan dua input',
                'Mengalikan dua nilai biner',
            ],
            accepted_answers: [1],
            display_answer: 'Membalik kondisi logika input (inverter)',
            explanation: 'Gerbang NOT disebut inverter karena mengubah 0 menjadi 1 dan 1 menjadi 0.',
            points: 7.5,
            sort_order: 5,
        },
        {
            assessment_type: 'SUMMATIVE',
            question_type: 'MULTIPLE_CHOICE',
            tp_code: 'TP 3',
            question_text: 'Sebuah sistem menghasilkan output 1 saat A = 1 dan B = 1, tetapi setelah ditambah gerbang pembalik di ujungnya output berubah menjadi 0. Kombinasi tersebut setara dengan gerbang...',
            options: ['XOR', 'OR', 'NAND', 'Buffer'],
            accepted_answers: [2],
            display_answer: 'NAND',
            explanation: 'AND yang dibalik dengan NOT menghasilkan gerbang NAND (Not-AND).',
            points: 7.5,
            sort_order: 6,
        },
        {
            assessment_type: 'SUMMATIVE',
            question_type: 'MULTIPLE_CHOICE',
            tp_code: 'TP 4',
            question_text: 'Gerbang apakah yang paling tepat digunakan pada sistem saklar tangga dua arah yang menyalakan lampu ketika kedua posisi saklar BERBEDA?',
            options: ['AND', 'NAND', 'XOR', 'NOT'],
            accepted_answers: [2],
            display_answer: 'XOR',
            explanation: 'XOR (Exclusive OR) bernilai 1 hanya saat kedua input saling berbeda (0,1 atau 1,0).',
            points: 7.5,
            sort_order: 7,
        },
        {
            assessment_type: 'SUMMATIVE',
            question_type: 'MULTIPLE_CHOICE',
            tp_code: 'TP 4',
            question_text: 'Pada sistem alarm darurat, alarm aktif (1) jika tombol Lantai 1 (A) ATAU Lantai 2 (B) ditekan, DAN Saklar Master (C) aktif (1). Susunan logika yang tepat adalah...',
            options: ['(A AND B) OR C', '(A OR B) AND C', '(A XOR B) OR C', '(A NAND B) AND C'],
            accepted_answers: [1],
            display_answer: '(A OR B) AND C',
            explanation: 'A dan B digabung memakai OR terlebih dahulu, kemudian diproses bersama Master C memakai AND.',
            points: 7.5,
            sort_order: 8,
        },
        {
            assessment_type: 'SUMMATIVE',
            question_type: 'SHORT_ANSWER',
            tp_code: 'TP 3',
            question_text: 'Hitung nilai output Y jika Input A = 1 dan Input B = 0 masuk ke gerbang NAND. (Jawab dengan angka 0 atau 1)',
            options: null,
            accepted_answers: ['1'],
            display_answer: '1',
            explanation: '1 AND 0 = 0, lalu dibalik oleh NOT pada gerbang NAND menjadi 1.',
            points: 10,
            sort_order: 9,
        },
        {
            assessment_type: 'SUMMATIVE',
            question_type: 'SHORT_ANSWER',
            tp_code: 'TP 1',
            question_text: 'Tuliskan nama gerbang logika ber-input tunggal yang mengubah sinyal 1 menjadi 0.',
            options: null,
            accepted_answers: ['not', 'inverter', 'gerbang not'],
            display_answer: 'NOT',
            explanation: 'Gerbang NOT (atau Inverter) membalik nilai biner tunggal.',
            points: 10,
            sort_order: 10,
        },
        {
            assessment_type: 'SUMMATIVE',
            question_type: 'SHORT_ANSWER',
            tp_code: 'TP 4',
            question_text: 'Berapakah hasil dari ekspresi (1 OR 0) AND (NOT 0)? (Jawab dengan angka 0 atau 1)',
            options: null,
            accepted_answers: ['1'],
            display_answer: '1',
            explanation: '(1 OR 0) = 1 dan (NOT 0) = 1, sehingga 1 AND 1 = 1.',
            points: 10,
            sort_order: 11,
        },
        {
            assessment_type: 'SUMMATIVE',
            question_type: 'SHORT_ANSWER',
            tp_code: 'TP 3',
            question_text: 'Jika gerbang XOR menerima input A = 1 dan B = 1, berapakah nilai outputnya? (Jawab dengan angka 0 atau 1)',
            options: null,
            accepted_answers: ['0'],
            display_answer: '0',
            explanation: 'Input A dan B sama (1 dan 1), sehingga gerbang XOR menghasilkan 0.',
            points: 10,
            sort_order: 12,
        },
    ];

    const upsertQuestion = db.prepare(`
        INSERT INTO questions (
            id, game_id, assessment_type, question_type, tp_code,
            question_text, options_json, accepted_answers_json,
            display_answer, explanation, points, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (game_id, assessment_type, sort_order) DO UPDATE SET
            question_type = excluded.question_type,
            tp_code = excluded.tp_code,
            question_text = excluded.question_text,
            options_json = excluded.options_json,
            accepted_answers_json = excluded.accepted_answers_json,
            display_answer = excluded.display_answer,
            explanation = excluded.explanation,
            points = excluded.points
    `);

    for (const q of questions) {
        upsertQuestion.run(
            randomUUID(),
            gameId,
            q.assessment_type,
            q.question_type,
            q.tp_code,
            q.question_text,
            q.options ? JSON.stringify(q.options) : null,
            JSON.stringify(q.accepted_answers),
            q.display_answer,
            q.explanation,
            q.points,
            q.sort_order
        );
    }
}
