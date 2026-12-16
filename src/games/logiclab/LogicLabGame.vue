<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { api } from '@/api';
import LogicGateLab from '@/games/logiclab/LogicGateLab.vue';
import LogicGateMissions from '@/games/logiclab/LogicGateMissions.vue';
import ModuleQuizRunner from '@/games/logiclab/ModuleQuizRunner.vue';
import LogicMascot from '@/games/logiclab/LogicMascot.vue';
import ConceptMaterialPanel from '@/components/ConceptMaterialPanel.vue';
import ReflectionPanel from '@/components/ReflectionPanel.vue';
import SurveyPanel from '@/components/SurveyPanel.vue';
import RppModal from '@/components/RppModal.vue';
import TeacherAnalyticsPanel from '@/components/TeacherAnalyticsPanel.vue';
import { useGameAudio } from '@/composables/useGameAudio';

const props = defineProps({
    game: { type: Object, required: true },
    initialProgress: { type: Object, required: true },
    questionsByType: { type: Object, default: () => ({}) },
    initialAttempts: { type: Array, default: () => [] },
    initialReflections: { type: Array, default: () => [] },
    initialSurvey: { type: Object, default: null },
    session: { type: Object, required: true },
    initialScreen: { type: String, default: 'map' },
});

const emit = defineEmits(['back-hub', 'screen-change']);

const ALLOWED_SCREENS = ['map', 'materi', 'lab', 'missions', 'quiz', 'refleksi', 'survei', 'analytics'];
// 'map' | 'materi' | 'lab' | 'missions' | 'quiz' | 'refleksi' | 'survei' | 'analytics'
const activeScreen = ref(ALLOWED_SCREENS.includes(props.initialScreen) ? props.initialScreen : 'map');
const missionInitialLevel = ref(0);
const showRppModal = ref(false);
const showRankModal = ref(false);
const showGuideModal = ref(false);

const {
    soundEnabled,
    toggleSound,
    setBgmTrack,
    playSfx,
    unlockAudio,
    attachAutoUnlock,
} = useGameAudio();

let detachUnlock = null;
onMounted(() => {
    detachUnlock = attachAutoUnlock();
    unlockAudio();
});
onUnmounted(() => {
    if (detachUnlock) detachUnlock();
});

watch(activeScreen, (screen) => {
    setBgmTrack(screen === 'quiz' ? 'boss' : 'adventure');
});

const localProgress = ref({
    state: {
        explored_gates: [...(props.initialProgress?.state?.explored_gates || ['AND'])],
        completed_missions: [...(props.initialProgress?.state?.completed_missions || [])],
    },
    best_score: props.initialProgress?.best_score ?? null,
    is_passed: Boolean(props.initialProgress?.is_passed),
});

const localAttempts = ref([...(props.initialAttempts || [])]);
const localReflections = ref([...(props.initialReflections || [])]);
const localSurvey = ref(props.initialSurvey);

const exploredGates = computed(() => localProgress.value.state?.explored_gates || ['AND']);
const completedMissions = computed(() => localProgress.value.state?.completed_missions || []);
const isTutor = computed(() => ['TUTOR', 'ADMIN'].includes(props.session?.role));

const totalXp = computed(() => {
    const labXp = exploredGates.value.length * 20;
    const missionXp = completedMissions.value.length * 100;
    const quizXp = Math.round(Number(localProgress.value.best_score || 0) * 2);
    return labXp + missionXp + quizXp;
});

const XP_LEVELS = [
    { level: 1, minXp: 0, title: 'Teknisi Pemula', perk: 'Akses Lab & Misi Dasar' },
    { level: 2, minXp: 100, title: 'Perakit Sirkuit', perk: 'Lencana Perakit Sirkuit' },
    { level: 3, minXp: 250, title: 'Ahli Logika', perk: 'Siap Menantang Boss Sirkuit' },
    { level: 4, minXp: 450, title: 'Master Digital', perk: 'Membuka Mahkota Emas Kibo' },
    { level: 5, minXp: 650, title: 'Legenda LogicLab', perk: 'Gelar Tertinggi Bengkel Sirkuit' },
];

const rankInfo = computed(() => {
    const xp = totalXp.value;
    let current = XP_LEVELS[0];
    let next = XP_LEVELS[1];
    for (let i = 0; i < XP_LEVELS.length; i++) {
        if (xp >= XP_LEVELS[i].minXp) {
            current = XP_LEVELS[i];
            next = XP_LEVELS[i + 1] || null;
        }
    }
    const pct = next
        ? Math.min(100, Math.round(((xp - current.minXp) / (next.minXp - current.minXp)) * 100))
        : 100;
    return { current, next, pct };
});

const totalStars = computed(() => {
    const missionStars = completedMissions.value.length * 3;
    const bossStars = localProgress.value.is_passed ? 3 : (localProgress.value.best_score >= 50 ? 1 : 0);
    return missionStars + bossStars;
});

const nextMissionIndex = computed(() => {
    for (let i = 0; i < 4; i++) {
        if (!completedMissions.value.includes(i)) return i;
    }
    return 0;
});

const kiboGreeting = computed(() => {
    if (localProgress.value.is_passed) {
        return 'Hebat! Semua sirkuit menyala & Prof. Konslet sudah kalah!';
    }
    if (completedMissions.value.length === 4) {
        return 'Semua misi beres! Saatnya Langkah 3: lawan Prof. Konslet!';
    }
    if (exploredGates.value.length < 2) {
        return 'Hai! Mulai dari baca materi IPO atau coba Lab dulu!';
    }
    return `Mantap! Lanjut Stage ${nextMissionIndex.value + 1}!`;
});

const primaryCta = computed(() => {
    if (exploredGates.value.length < 2) {
        return { label: 'COBA LAB GERBANG', action: () => openScreen('lab') };
    }
    if (completedMissions.value.length < 4) {
        return {
            label: `MAIN STAGE ${nextMissionIndex.value + 1}`,
            action: () => openScreen('missions', nextMissionIndex.value),
        };
    }
    return {
        label: localProgress.value.is_passed ? 'ULANGI BOSS BATTLE' : 'LAWAN BOSS SEKARANG',
        action: () => openScreen('quiz'),
    };
});

const stageCards = computed(() => [
    { id: 0, code: 'STAGE 1', title: 'Brankas Emas', tag: '2 Input • Kunci Ganda', icon: 'vault' },
    { id: 1, code: 'STAGE 2', title: 'Lampu Taman', tag: '1 Input • Sensor Gelap', icon: 'lamp' },
    { id: 2, code: 'STAGE 3', title: 'Menara Alarm', tag: '3 Input • 2 Gerbang', icon: 'alarm' },
    { id: 3, code: 'STAGE 4', title: 'Lampu Tangga', tag: '2 Input • Saklar Beda', icon: 'stair' },
].map((card) => ({
    ...card,
    done: completedMissions.value.includes(card.id),
    isNext: nextMissionIndex.value === card.id && !completedMissions.value.includes(card.id),
})));

const handleGateExplored = async (gate) => {
    const nextGates = exploredGates.value.includes(gate)
        ? exploredGates.value
        : [...exploredGates.value, gate];
    localProgress.value.state.explored_gates = nextGates;
    try {
        const res = await api.saveProgress(props.game.slug, { explored_gates: nextGates });
        if (res.progress) localProgress.value = res.progress;
    } catch (_) {}
};

const handleMissionCompleted = async (levelIdx) => {
    const nextMissions = completedMissions.value.includes(levelIdx)
        ? completedMissions.value
        : [...completedMissions.value, levelIdx];
    localProgress.value.state.completed_missions = nextMissions;
    try {
        const res = await api.saveProgress(props.game.slug, { completed_missions: nextMissions });
        if (res.progress) localProgress.value = res.progress;
    } catch (_) {}
};

const handleQuizSubmitted = (payload) => {
    if (payload?.attempt) {
        localAttempts.value = [payload.attempt, ...localAttempts.value].slice(0, 10);
    }
    if (payload?.progress) {
        localProgress.value = payload.progress;
    }
};

watch(
    () => props.initialScreen,
    (nextScreen) => {
        const target = ALLOWED_SCREENS.includes(nextScreen) ? nextScreen : 'map';
        if (target === 'analytics' && !isTutor.value) return;
        showRppModal.value = false;
        showRankModal.value = false;
        showGuideModal.value = false;
        if (activeScreen.value !== target) {
            activeScreen.value = target;
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }
);

const openScreen = (screen, missionIdx = null) => {
    unlockAudio();
    playSfx('click');
    if (missionIdx !== null) {
        missionInitialLevel.value = missionIdx;
    }
    if (activeScreen.value !== screen) {
        activeScreen.value = screen;
        emit('screen-change', screen);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
};
</script>

<template>
    <div class="relative min-h-dvh font-game bg-gradient-to-b from-[#DFF2FF] via-[#F2FAFF] to-[#E9F9F0] text-slate-800 flex flex-col overflow-x-clip">
        <!-- Soft Cartoon Sky Clouds Backdrop -->
        <div class="pointer-events-none fixed inset-x-0 top-14 z-0 overflow-hidden opacity-75 no-print" aria-hidden="true">
            <svg class="w-full h-36" viewBox="0 0 1200 140" preserveAspectRatio="none" fill="none">
                <g class="cloud-slow">
                    <ellipse cx="140" cy="48" rx="52" ry="22" fill="#ffffff" />
                    <ellipse cx="170" cy="40" rx="36" ry="22" fill="#ffffff" />
                    <ellipse cx="115" cy="50" rx="30" ry="18" fill="#ffffff" />
                </g>
                <g class="cloud-med">
                    <ellipse cx="640" cy="34" rx="56" ry="20" fill="#ffffff" />
                    <ellipse cx="672" cy="28" rx="38" ry="20" fill="#ffffff" />
                </g>
                <g class="cloud-slow">
                    <ellipse cx="1040" cy="54" rx="48" ry="20" fill="#ffffff" />
                    <ellipse cx="1065" cy="44" rx="32" ry="18" fill="#ffffff" />
                </g>
            </svg>
        </div>

        <!-- TOP GAME HUD -->
        <header class="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b-2 border-sky-200 shadow-xs no-print">
            <div class="max-w-5xl mx-auto px-2.5 sm:px-5 h-14 flex items-center justify-between gap-1.5 sm:gap-2">
                <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <button
                        v-if="activeScreen === 'map'"
                        type="button"
                        @click="playSfx('click'); emit('back-hub')"
                        class="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-200 border-b-4 active:border-b-2 active:translate-y-0.5 text-slate-700 text-xs font-extrabold transition cursor-pointer shrink-0"
                        title="Keluar ke Daftar Modul"
                    >
                        <svg class="w-4 h-4 sm:w-3.5 sm:h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
                        </svg>
                        <span class="hidden sm:inline">Keluar</span>
                    </button>
                    <button
                        v-else
                        type="button"
                        @click="openScreen('map')"
                        class="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 border-2 border-sky-300 border-b-4 active:border-b-2 active:translate-y-0.5 text-sky-800 text-xs font-extrabold transition cursor-pointer shrink-0"
                        title="Kembali ke Peta"
                    >
                        <svg class="w-4 h-4 sm:w-3.5 sm:h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
                        </svg>
                        <span class="hidden sm:inline">Peta</span>
                    </button>

                    <div class="hidden md:flex items-center gap-2 shrink-0">
                        <img src="/images/logo-lab.png" alt="TEGOH Lab" class="w-7 h-7 rounded-lg object-cover shrink-0" />
                        <span class="text-base font-gamedisplay font-bold tracking-wide text-sky-900">
                            LOGICLAB
                        </span>
                    </div>
                </div>

                <div class="flex items-center gap-1 sm:gap-1.5 shrink-0">
                    <span
                        class="inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 text-[11px] sm:text-xs font-black text-amber-700 whitespace-nowrap select-none"
                        title="Total Bintang Terkumpul (Statistik)"
                    >
                        <svg class="w-4 h-4 text-amber-500" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                        </svg>
                        <span>{{ totalStars }}/15</span>
                    </span>
                    <button
                        type="button"
                        @click="playSfx('click'); showRankModal = true"
                        class="px-2 sm:px-2.5 py-1 rounded-xl bg-indigo-100 hover:bg-indigo-200 border-2 border-indigo-300 border-b-4 hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 text-indigo-800 text-[11px] sm:text-xs font-black cursor-pointer transition-all duration-150 whitespace-nowrap"
                    >
                        Lv.{{ rankInfo.current.level }}<span class="hidden sm:inline"> • {{ totalXp }} XP</span>
                    </button>
                    <button
                        type="button"
                        @click="toggleSound"
                        :class="[
                            'px-2 sm:px-2.5 py-1.5 rounded-xl border-2 border-b-4 hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 text-[11px] font-black flex items-center gap-1.5 transition-all duration-150 cursor-pointer',
                            soundEnabled
                                ? 'bg-emerald-100 hover:bg-emerald-200 border-emerald-400 text-emerald-800'
                                : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-600'
                        ]"
                    >
                        <span>{{ soundEnabled ? 'Suara ON' : 'OFF' }}</span>
                    </button>
                    <button
                        type="button"
                        @click="playSfx('click'); showGuideModal = true"
                        class="px-2 sm:px-2.5 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 border-2 border-sky-300 border-b-4 hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 text-sky-900 text-[11px] font-black cursor-pointer transition-all duration-150"
                        title="Panduan Belajar"
                    >
                        ?
                    </button>
                    <button
                        type="button"
                        @click="playSfx('click'); showRppModal = true"
                        class="px-2 sm:px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border-2 border-slate-200 hover:border-slate-300 border-b-4 hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 text-slate-700 text-[11px] font-extrabold cursor-pointer transition-all duration-150"
                        title="Lihat Perangkat Ajar / RPP"
                    >
                        RPP
                    </button>
                    <button
                        v-if="isTutor"
                        type="button"
                        @click="openScreen('analytics')"
                        class="px-2 sm:px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 border-2 border-amber-500 border-b-4 hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 text-slate-900 text-[11px] font-black cursor-pointer transition-all duration-150"
                    >
                        Analitik
                    </button>
                </div>
            </div>
        </header>

        <!-- MAIN STAGE -->
        <div class="relative z-10 flex-1 max-w-5xl w-full mx-auto px-3 sm:px-5 py-4 sm:py-6 space-y-5">
            <Transition name="game-screen" mode="out-in">
                <!-- SCREEN 1: PETA PETUALANGAN -->
                <div v-if="activeScreen === 'map'" key="map" class="space-y-5">
                    <div class="rounded-3xl bg-white border-2 border-sky-200 shadow-[0_6px_0_0_#BAE6FD] p-4 sm:p-6">
                        <div class="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
                            <div class="shrink-0 bg-sky-50 rounded-3xl border-2 border-sky-200 p-3">
                                <LogicMascot
                                    variant="kibo"
                                    :mood="completedMissions.length === 4 ? 'happy' : 'idle'"
                                    :crowned="totalXp >= 450"
                                    size-class="w-24 h-24 sm:w-28 sm:h-28"
                                />
                            </div>

                            <div class="flex-1 text-center sm:text-left space-y-3">
                                <h1 class="font-gamedisplay text-2xl sm:text-3xl font-bold text-slate-900 leading-snug">
                                    {{ kiboGreeting }}
                                </h1>
                                <p class="text-xs sm:text-sm font-bold text-slate-500 max-w-lg mx-auto sm:mx-0">
                                    Pelajari alur Input-Process-Output, coba 5 gerbang di Lab, selesaikan 4 misi alat, lawan Prof. Konslet, lalu isi refleksi.
                                </p>
                                <div class="pt-1 flex flex-wrap justify-center sm:justify-start gap-2.5">
                                    <button
                                        type="button"
                                        @click="openScreen('materi')"
                                        class="font-gamedisplay px-4 py-3 rounded-2xl bg-sky-100 hover:bg-sky-200 border-2 border-sky-300 border-b-4 hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 text-sky-900 text-sm font-bold transition-all duration-150 cursor-pointer"
                                    >
                                        Baca Materi IPO
                                    </button>
                                    <button
                                        type="button"
                                        @click="primaryCta.action"
                                        class="inline-flex items-center gap-2 font-gamedisplay px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-2 border-emerald-600 border-b-4 hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 text-white text-sm font-bold transition-all duration-150 cursor-pointer shadow-sm"
                                    >
                                        <span>{{ primaryCta.label }}</span>
                                        <svg class="w-4 h-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                                            <path fill-rule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clip-rule="evenodd" />
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <button
                        type="button"
                        @click="openScreen('lab')"
                        class="group w-full text-left rounded-3xl bg-amber-50 hover:bg-amber-100/80 border-2 border-amber-300 border-b-4 hover:-translate-y-1 hover:shadow-md active:translate-y-0.5 active:border-b-2 p-4 sm:p-5 transition-all duration-200 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                        <div class="space-y-1">
                            <div class="text-xs font-extrabold text-amber-700">
                                Lab Uji Coba • {{ exploredGates.length }}/5 Gerbang Dicoba
                            </div>
                            <h2 class="font-gamedisplay text-base sm:text-lg font-bold text-slate-900">
                                Lab Uji Coba (AND, OR, NOT, NAND, XOR)
                            </h2>
                            <p class="text-xs font-semibold text-slate-600">
                                Latihan bebas: klik saklar 0/1 dan amati tabel kebenaran sebelum masuk misi.
                            </p>
                        </div>
                        <span class="inline-flex items-center gap-1.5 text-amber-800 text-xs sm:text-sm font-black shrink-0 self-end sm:self-center">
                            <span>Buka Lab</span>
                            <svg class="w-4 h-4 group-hover:translate-x-1 transition-transform duration-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3" aria-hidden="true">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
                            </svg>
                        </span>
                    </button>

                    <div class="rounded-3xl bg-white/90 border-2 border-sky-200 shadow-[0_6px_0_0_#BAE6FD] p-4 sm:p-6 space-y-4">
                        <div class="flex items-center justify-between gap-2 flex-wrap">
                            <div>
                                <div class="text-xs font-extrabold text-sky-700">
                                    Misi Rangkaian • {{ completedMissions.length }}/4 Selesai
                                </div>
                                <h2 class="font-gamedisplay text-base sm:text-lg font-bold text-slate-800">
                                    Misi Rangkaian (Stage 1 - 4)
                                </h2>
                            </div>
                            <span class="px-2.5 py-1 rounded-full bg-sky-100 text-sky-700 text-[11px] font-extrabold">
                                Ketuk stage untuk mulai
                            </span>
                        </div>

                        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                            <button
                                v-for="st in stageCards"
                                :key="st.id"
                                type="button"
                                @click="openScreen('missions', st.id)"
                                :class="[
                                    'relative text-left rounded-2xl border-2 border-b-4 p-3.5 sm:p-4 transition-all duration-200 hover:-translate-y-1 hover:shadow-md active:translate-y-0.5 active:border-b-2 cursor-pointer flex flex-col justify-between gap-3 min-h-[145px] group',
                                    st.done
                                        ? 'bg-emerald-50 hover:bg-emerald-100/70 border-emerald-400'
                                        : st.isNext
                                            ? 'bg-amber-50 hover:bg-amber-100/70 border-amber-400 ring-4 ring-amber-300/40'
                                            : 'bg-white border-sky-200 hover:border-sky-400 hover:bg-sky-50/50'
                                ]"
                            >
                                <span v-if="st.isNext" class="absolute -top-3 right-3 px-2.5 py-0.5 rounded-full bg-amber-400 border-2 border-amber-600 text-slate-900 text-[10px] font-black animate-bounce">
                                    MAIN!
                                </span>
                                <div class="flex items-center justify-between gap-1">
                                    <span :class="['px-2 py-0.5 rounded-lg text-[10px] font-black', st.done ? 'bg-emerald-500 text-white' : 'bg-sky-100 text-sky-800']">
                                        {{ st.code }}
                                    </span>
                                    <span class="inline-flex items-center gap-0.5" :class="st.done ? 'text-amber-500' : 'text-slate-300'">
                                        <svg v-for="star in 3" :key="star" class="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                                        </svg>
                                    </span>
                                </div>

                                <div class="flex items-center justify-center py-1">
                                    <svg v-if="st.icon === 'vault'" class="w-11 h-11" viewBox="0 0 64 64" fill="none">
                                        <rect x="10" y="12" width="44" height="40" rx="8" fill="#FBBF24" stroke="#B45309" stroke-width="3.5" />
                                        <rect x="16" y="18" width="32" height="28" rx="4" fill="#FEF3C7" stroke="#D97706" stroke-width="2.5" />
                                        <circle cx="32" cy="32" r="8" fill="#F59E0B" stroke="#92400E" stroke-width="2.5" />
                                        <path d="M28 32h8M32 28v8" stroke="#FFFBEB" stroke-width="2.5" stroke-linecap="round" />
                                    </svg>
                                    <svg v-else-if="st.icon === 'lamp'" class="w-11 h-11" viewBox="0 0 64 64" fill="none">
                                        <circle cx="32" cy="26" r="16" fill="#FDE047" stroke="#CA8A04" stroke-width="3.5" />
                                        <path d="M26 42h12l-2 10h-8l-2-10z" fill="#94A3B8" stroke="#475569" stroke-width="2.5" />
                                        <path d="M27 26q5-8 10 0" stroke="#B45309" stroke-width="2.5" stroke-linecap="round" fill="none" />
                                    </svg>
                                    <svg v-else-if="st.icon === 'alarm'" class="w-11 h-11" viewBox="0 0 64 64" fill="none">
                                        <path d="M20 44V28a12 12 0 0124 0v16H20z" fill="#FB7185" stroke="#BE123C" stroke-width="3.5" />
                                        <rect x="14" y="44" width="36" height="8" rx="4" fill="#64748B" stroke="#334155" stroke-width="2.5" />
                                        <path d="M12 24l6 4M52 24l-6 4M32 8v6" stroke="#F43F5E" stroke-width="3" stroke-linecap="round" />
                                    </svg>
                                    <svg v-else class="w-11 h-11" viewBox="0 0 64 64" fill="none">
                                        <path d="M12 48h14V36h14V24h14v24H12z" fill="#38BDF8" stroke="#0369A1" stroke-width="3.5" stroke-linejoin="round" />
                                        <circle cx="32" cy="14" r="6" fill="#FACC15" stroke="#CA8A04" stroke-width="2.5" />
                                    </svg>
                                </div>
                                <div>
                                    <div class="font-gamedisplay text-sm sm:text-base font-bold text-slate-900">{{ st.title }}</div>
                                    <div class="text-[11px] font-bold text-slate-500">{{ st.tag }}</div>
                                </div>
                            </button>
                        </div>
                    </div>

                    <button
                        type="button"
                        @click="openScreen('quiz')"
                        class="group w-full text-left rounded-3xl bg-gradient-to-r from-rose-500 via-orange-500 to-amber-500 border-2 border-rose-700 border-b-4 hover:-translate-y-1 hover:shadow-xl hover:brightness-105 active:translate-y-0.5 active:border-b-2 p-4 sm:p-5 transition-all duration-200 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md"
                    >
                        <div class="flex items-center gap-4">
                            <div class="w-16 h-16 rounded-2xl bg-white border-2 border-rose-200 flex items-center justify-center shrink-0 p-1 group-hover:scale-105 transition-transform duration-200">
                                <LogicMascot variant="boss" mood="idle" size-class="w-14 h-14" />
                            </div>
                            <div class="text-white">
                                <div class="flex items-center gap-2 flex-wrap">
                                    <span class="px-2.5 py-0.5 rounded-full bg-white text-rose-600 text-[10px] font-black uppercase">
                                        UJIAN AKHIR (BOSS BATTLE)
                                    </span>
                                    <span v-if="localProgress.best_score !== null" class="px-2.5 py-0.5 rounded-full bg-black/20 text-amber-100 text-[11px] font-black">
                                        Skor Terbaik: {{ localProgress.best_score }}
                                    </span>
                                </div>
                                <h3 class="font-gamedisplay text-base sm:text-lg font-bold mt-1">
                                    Tantang Prof. Konslet di Kastil Boss!
                                </h3>
                                <p class="text-xs text-rose-50 font-semibold">
                                    Diagnostik, Formatif, & Sumatif (Target Skor {{ game.passing_score }}+).
                                </p>
                            </div>
                        </div>
                        <span class="inline-flex items-center gap-1.5 text-white text-xs sm:text-sm font-black shrink-0 self-end sm:self-center">
                            <span>{{ localProgress.is_passed ? 'Tantang Lagi' : 'Lawan Boss' }}</span>
                            <svg class="w-4 h-4 group-hover:translate-x-1 transition-transform duration-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3" aria-hidden="true">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
                            </svg>
                        </span>
                    </button>

                    <!-- Refleksi & Survei Quick Cards -->
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <button
                            type="button"
                            @click="openScreen('refleksi')"
                            class="text-left rounded-3xl bg-white hover:bg-indigo-50/50 border-2 border-indigo-200 hover:border-indigo-400 border-b-4 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0.5 active:border-b-2 p-4 transition-all duration-200 cursor-pointer"
                        >
                            <div class="text-[11px] font-black uppercase text-indigo-700">
                                Refleksi • {{ localReflections.length }} Catatan
                            </div>
                            <div class="font-gamedisplay text-base font-bold text-slate-900 mt-0.5">
                                Isi Refleksi Belajar Siswa
                            </div>
                            <p class="text-xs text-slate-500 mt-1">
                                Catat pemahaman konsep, kesulitan, dan manfaat gerbang logika.
                            </p>
                        </button>

                        <button
                            type="button"
                            @click="openScreen('survei')"
                            class="text-left rounded-3xl bg-white hover:bg-emerald-50/50 border-2 border-emerald-200 hover:border-emerald-400 border-b-4 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0.5 active:border-b-2 p-4 transition-all duration-200 cursor-pointer"
                        >
                            <div class="text-[11px] font-black uppercase text-emerald-700">
                                Umpan Balik • {{ localSurvey ? `Sudah Diisi (${localSurvey.avg_score}/5)` : 'Belum Diisi' }}
                            </div>
                            <div class="font-gamedisplay text-base font-bold text-slate-900 mt-0.5">
                                Kuesioner Penilaian Media
                            </div>
                            <p class="text-xs text-slate-500 mt-1">
                                Berikan penilaian dan masukan untuk pengembangan media ini.
                            </p>
                        </button>
                    </div>
                </div>

                <!-- SCREEN 2: MATERI KONSEPTUAL IPO -->
                <div v-else-if="activeScreen === 'materi'" key="materi">
                    <ConceptMaterialPanel
                        :materials="game.materials_content"
                        :capaian-pembelajaran="game.capaian_pembelajaran"
                        @go-lab="openScreen('lab')"
                        @go-missions="openScreen('missions', nextMissionIndex)"
                    />
                </div>

                <!-- SCREEN 3: LAB -->
                <div v-else-if="activeScreen === 'lab'" key="lab">
                    <LogicGateLab
                        :explored-gates="exploredGates"
                        @gate-explored="handleGateExplored"
                        @play-tone="playSfx"
                        @start-missions="openScreen('missions', nextMissionIndex)"
                    />
                </div>

                <!-- SCREEN 4: MISI -->
                <div v-else-if="activeScreen === 'missions'" key="missions">
                    <LogicGateMissions
                        :initial-level="missionInitialLevel"
                        :completed-missions="completedMissions"
                        @mission-completed="handleMissionCompleted"
                        @play-tone="playSfx"
                        @go-quiz="openScreen('quiz')"
                    />
                </div>

                <!-- SCREEN 5: KUIS -->
                <div v-else-if="activeScreen === 'quiz'" key="quiz">
                    <ModuleQuizRunner
                        :module-slug="game.slug"
                        :passing-score="game.passing_score"
                        :questions-by-type="questionsByType"
                        :attempts="localAttempts"
                        @submitted="handleQuizSubmitted"
                        @play-tone="playSfx"
                        @go-lab="openScreen('map')"
                    />
                </div>

                <!-- SCREEN 6: REFLEKSI -->
                <div v-else-if="activeScreen === 'refleksi'" key="refleksi">
                    <ReflectionPanel
                        :game-slug="game.slug"
                        :reflections="localReflections"
                        @saved="(r) => localReflections = [r, ...localReflections]"
                        @go-survey="openScreen('survei')"
                    />
                </div>

                <!-- SCREEN 7: SURVEI -->
                <div v-else-if="activeScreen === 'survei'" key="survei">
                    <SurveyPanel
                        :game-slug="game.slug"
                        :existing-survey="localSurvey"
                        @saved="(s) => localSurvey = s"
                    />
                </div>

                <!-- SCREEN 8: ANALITIK GURU -->
                <div v-else-if="activeScreen === 'analytics'" key="analytics">
                    <TeacherAnalyticsPanel :game-slug="game.slug" />
                </div>
            </Transition>
        </div>

        <!-- MODAL PANDUAN -->
        <div
            v-if="showGuideModal"
            class="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            @click.self="showGuideModal = false"
        >
            <div class="bg-white text-slate-900 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 max-w-lg w-full max-h-[85vh] overflow-y-auto space-y-4 shadow-2xl border-2 border-sky-200">
                <div class="flex items-start justify-between gap-3">
                    <div>
                        <span class="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-black uppercase">Panduan Belajar</span>
                        <h2 class="font-gamedisplay text-lg font-bold text-slate-900 mt-1">Alur Belajar di LogicLab</h2>
                    </div>
                    <button type="button" @click="showGuideModal = false" class="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-extrabold">Tutup</button>
                </div>
                <div class="space-y-2.5 text-xs text-slate-700 font-semibold">
                    <p>1. <strong>Materi IPO:</strong> Pahami alur Input-Process-Output (Von Neumann) dan fungsi 5 gerbang logika.</p>
                    <p>2. <strong>Lab Gerbang:</strong> Eksplorasi saklar biner 0/1 dan amati tabel kebenaran secara langsung.</p>
                    <p>3. <strong>Misi Sirkuit:</strong> Pasang chip gerbang yang tepat pada 4 studi kasus kendali digital.</p>
                    <p>4. <strong>Evaluasi Kuis:</strong> Kerjakan Diagnostik, Formatif, dan Boss Battle Sumatif (target {{ game.passing_score }}+).</p>
                    <p>5. <strong>Refleksi & Survei:</strong> Catat pemahaman/kendala dan isi penilaian media.</p>
                    <p v-if="game.game_config?.scope_note" class="text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                        <strong>Batasan Simulator:</strong> {{ game.game_config.scope_note }}
                    </p>
                </div>
            </div>
        </div>

        <!-- MODAL PANGKAT -->
        <div
            v-if="showRankModal"
            class="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            @click.self="showRankModal = false"
        >
            <div class="bg-white text-slate-900 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 max-w-lg w-full max-h-[85vh] overflow-y-auto space-y-4 shadow-2xl border-2 border-indigo-200">
                <div class="flex items-start justify-between gap-3">
                    <div>
                        <span class="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-black uppercase">
                            Level {{ rankInfo.current.level }} • {{ totalXp }} XP
                        </span>
                        <h2 class="text-base sm:text-lg font-black text-slate-900 mt-1">{{ rankInfo.current.title }}</h2>
                    </div>
                    <button type="button" @click="showRankModal = false" class="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-extrabold">Tutup</button>
                </div>
                <div class="w-full h-3.5 rounded-full bg-indigo-100 overflow-hidden p-0.5">
                    <div class="h-full rounded-full bg-gradient-to-r from-indigo-500 to-sky-400" :style="{ width: `${rankInfo.pct}%` }"></div>
                </div>
                <div class="space-y-2">
                    <div
                        v-for="lv in XP_LEVELS"
                        :key="lv.level"
                        :class="['rounded-2xl border-2 px-3.5 py-2 flex items-center justify-between text-xs', totalXp >= lv.minXp ? 'bg-emerald-50 border-emerald-300' : 'bg-slate-50 border-slate-200 text-slate-500']"
                    >
                        <div><strong>Lv.{{ lv.level }} {{ lv.title }} ({{ lv.minXp }} XP)</strong><div class="text-[11px]">{{ lv.perk }}</div></div>
                        <span class="font-black text-[11px]">{{ totalXp >= lv.minXp ? 'TERBUKA' : 'TERKUNCI' }}</span>
                    </div>
                </div>
            </div>
        </div>

        <RppModal v-if="showRppModal" :game="game" @close="showRppModal = false" />
    </div>
</template>

<style scoped>
.cloud-slow { animation: driftSlow 34s linear infinite; }
.cloud-med { animation: driftSlow 24s linear infinite reverse; }
@keyframes driftSlow {
    0%, 100% { transform: translateX(0px); }
    50% { transform: translateX(28px); }
}
.game-screen-enter-active { transition: opacity 0.24s ease, transform 0.24s ease; }
.game-screen-leave-active { transition: opacity 0.16s ease, transform 0.16s ease; }
.game-screen-enter-from { opacity: 0; transform: translateY(10px) scale(0.985); }
.game-screen-leave-to { opacity: 0; transform: translateY(-6px) scale(0.99); }
</style>
