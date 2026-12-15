<script setup>
import { ref, computed, onMounted } from 'vue';
import { api } from '@/api';
import AuthModal from '@/components/AuthModal.vue';
import LogicMascot from '@/games/logiclab/LogicMascot.vue';
import { GAME_REGISTRY } from '@/games/registry';

const loading = ref(true);
const session = ref(null);
const tegoMainUrl = ref('https://tegoh.id');
const catalog = ref([]);
const showAuthModal = ref(false);
const activeSlug = ref(null);
const activePayload = ref(null);
const activeInitialScreen = ref('map');
const gameLoading = ref(false);
const errorBanner = ref('');

const activeComponent = computed(() => {
    const type = activePayload.value?.game?.game_type;
    return type ? GAME_REGISTRY[type] || null : null;
});

const roleLabel = computed(() => {
    const r = session.value?.role;
    if (r === 'ADMIN') return 'Admin';
    if (r === 'TUTOR') return 'Pengajar';
    return 'Siswa';
});

const isTutor = computed(() => ['TUTOR', 'ADMIN'].includes(session.value?.role));

const refreshSessionAndCatalog = async () => {
    loading.value = true;
    errorBanner.value = '';
    try {
        const params = new URLSearchParams(window.location.search);
        const ssoError = params.get('sso_error');
        if (ssoError) {
            errorBanner.value = `SSO gagal: ${ssoError}. Silakan masuk secara manual.`;
            window.history.replaceState({}, '', window.location.pathname);
        }

        const me = await api.getMe();
        session.value = me.session;
        tegoMainUrl.value = me.tegoh_main_url || 'https://tegoh.id';

        const cat = await api.getCatalog();
        catalog.value = cat.games || [];

        if (!session.value) {
            showAuthModal.value = true;
        }
    } catch (err) {
        errorBanner.value = err.message || 'Gagal memuat TEGOH Lab.';
    } finally {
        loading.value = false;
    }
};

const openGame = async (slug, screen = 'map') => {
    if (!session.value) {
        showAuthModal.value = true;
        return;
    }
    gameLoading.value = true;
    errorBanner.value = '';
    try {
        const data = await api.getGame(slug);
        activePayload.value = data;
        activeInitialScreen.value = screen;
        activeSlug.value = slug;
    } catch (err) {
        errorBanner.value = err.message || 'Gagal membuka modul game.';
    } finally {
        gameLoading.value = false;
    }
};

const handleAuthenticated = async (newSession) => {
    session.value = newSession;
    showAuthModal.value = false;
    const cat = await api.getCatalog();
    catalog.value = cat.games || [];
};

const handleLogout = async () => {
    await api.logout();
    session.value = null;
    activeSlug.value = null;
    activePayload.value = null;
    showAuthModal.value = true;
};

onMounted(refreshSessionAndCatalog);
</script>

<template>
    <div v-if="loading" class="min-h-dvh flex items-center justify-center bg-[#F8FAFC] text-sm font-semibold text-slate-500">
        Memuat TEGOH Lab...
    </div>

    <component
        :is="activeComponent"
        v-else-if="activeSlug && activePayload && activeComponent"
        :game="activePayload.game"
        :initial-progress="activePayload.progress"
        :questions-by-type="activePayload.questionsByType"
        :initial-attempts="activePayload.attempts"
        :initial-reflections="activePayload.reflections"
        :initial-survey="activePayload.survey"
        :session="session"
        :initial-screen="activeInitialScreen"
        @back-hub="activeSlug = null; activePayload = null; refreshSessionAndCatalog()"
    />

    <div v-else class="min-h-dvh bg-[#F8FAFC] text-slate-800 flex flex-col">
        <header class="bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30 shadow-xs">
            <div class="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
                <div class="flex items-center gap-2.5 shrink-0">
                    <img
                        src="/images/logo-lab.png"
                        alt="TEGOH Lab"
                        class="w-9 h-9 rounded-xl shadow-xs object-cover shrink-0"
                    />
                    <span class="font-extrabold text-lg tracking-wider text-[#355982]">
                        TEGOH <span class="font-semibold text-slate-600">Lab</span>
                    </span>
                </div>

                <div class="flex items-center gap-3 sm:gap-4">
                    <div v-if="session" class="hidden sm:flex items-center gap-1.5 text-xs text-slate-600">
                        <span class="font-bold text-slate-900">{{ session.alias }}</span>
                        <span class="text-slate-300">•</span>
                        <span>{{ roleLabel }}</span>
                    </div>

                    <button
                        v-if="session"
                        type="button"
                        @click="handleLogout"
                        class="text-xs font-semibold text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition cursor-pointer"
                    >
                        Ganti Sesi
                    </button>
                    <button
                        v-else
                        type="button"
                        @click="showAuthModal = true"
                        class="px-3.5 py-1.5 rounded-lg bg-[#355982] hover:bg-[#25405f] text-white text-xs font-bold transition cursor-pointer"
                    >
                        Masuk
                    </button>

                    <a
                        :href="tegoMainUrl"
                        class="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#355982] transition"
                    >
                        Portal TEGOH
                    </a>
                </div>
            </div>
        </header>

        <main class="max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5 flex-1">
            <div v-if="errorBanner" class="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-semibold text-rose-700">
                {{ errorBanner }}
            </div>

            <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-slate-200/80 pb-4">
                <div>
                    <h1 class="text-xl sm:text-2xl font-semibold text-slate-900">
                        Game &amp; Modul Belajar
                    </h1>
                    <p class="text-xs sm:text-sm text-slate-500 mt-1">
                        Pilih modul simulasi interaktif untuk mulai belajar dan mengerjakan misi.
                    </p>
                </div>
                <div v-if="session" class="sm:hidden text-xs text-slate-600">
                    Sesi: <strong class="text-slate-900">{{ session.alias }}</strong> ({{ roleLabel }})
                </div>
            </div>

            <div class="grid grid-cols-1 gap-3.5">
                <div
                    v-for="mod in catalog"
                    :key="mod.id"
                    class="rounded-xl border border-[#355982]/20 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs hover:border-[#355982]/40 transition"
                >
                    <div class="flex items-start sm:items-center gap-3.5 min-w-0">
                        <div class="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-50 border border-sky-200/80 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs">
                            <LogicMascot
                                variant="kibo"
                                :mood="mod.progress?.is_passed ? 'happy' : 'idle'"
                                size-class="w-12 h-12 sm:w-14 sm:h-14"
                                :powered="true"
                                :crowned="Boolean(mod.progress?.is_passed)"
                            />
                        </div>

                        <div class="space-y-1 min-w-0">
                            <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span class="font-bold text-[#355982]">{{ mod.subject_name }}</span>
                                <span class="text-slate-300">•</span>
                                <span class="text-slate-500 font-medium">{{ mod.grade_level }}</span>
                                <span
                                    v-if="mod.progress?.best_score !== null && mod.progress?.best_score !== undefined"
                                    :class="[
                                        'px-2 py-0.5 rounded-md font-bold',
                                        mod.progress.is_passed ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
                                    ]"
                                >
                                    {{ mod.progress.is_passed ? `Tuntas (${mod.progress.best_score})` : `Skor ${mod.progress.best_score}` }}
                                </span>
                            </div>

                            <h2 class="text-base font-bold text-slate-900 leading-snug">
                                {{ mod.title }}
                            </h2>

                            <p class="text-xs text-slate-600 line-clamp-2">
                                {{ mod.summary }}
                            </p>

                            <div class="text-[11px] font-medium text-slate-500 pt-0.5">
                                Materi IPO • Lab Sirkuit • 4 Misi • Boss Kuis • Refleksi
                            </div>
                        </div>
                    </div>

                    <div class="flex items-center gap-2 shrink-0 sm:flex-col sm:items-stretch">
                        <button
                            type="button"
                            :disabled="gameLoading"
                            @click="openGame(mod.slug, 'map')"
                            class="px-4 py-2.5 rounded-lg bg-[#355982] hover:bg-[#25405f] text-white text-xs font-bold text-center transition cursor-pointer disabled:opacity-60"
                        >
                            {{ gameLoading ? 'Membuka...' : 'Mainkan Game' }}
                        </button>
                        <button
                            v-if="isTutor"
                            type="button"
                            :disabled="gameLoading"
                            @click="openGame(mod.slug, 'analytics')"
                            class="px-4 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold text-center transition cursor-pointer disabled:opacity-60"
                        >
                            Analitik Guru
                        </button>
                    </div>
                </div>
            </div>
        </main>
    </div>

    <AuthModal
        v-if="showAuthModal"
        :closable="Boolean(session)"
        :tegoh-main-url="tegoMainUrl"
        @authenticated="handleAuthenticated"
        @close="showAuthModal = false"
    />
</template>
