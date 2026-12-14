<script setup>
import { ref, computed, onMounted } from 'vue';
import { api } from '@/api';
import AuthModal from '@/components/AuthModal.vue';
import { GAME_REGISTRY } from '@/games/registry';

const loading = ref(true);
const session = ref(null);
const tegoMainUrl = ref('https://tegoh.id');
const catalog = ref([]);
const showAuthModal = ref(false);
const activeSlug = ref(null);
const activePayload = ref(null);
const gameLoading = ref(false);
const errorBanner = ref('');

const activeComponent = computed(() => {
    const type = activePayload.value?.game?.game_type;
    return type ? GAME_REGISTRY[type] || null : null;
});

const refreshSessionAndCatalog = async () => {
    loading.value = true;
    errorBanner.value = '';
    try {
        const params = new URLSearchParams(window.location.search);
        const ssoError = params.get('sso_error');
        if (ssoError) {
            errorBanner.value = `SSO gagal: ${ssoError}. Kamu tetap bisa masuk lewat Mode Tamu.`;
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
        errorBanner.value = err.message || 'Gagal memuat TEGOH Learning Lab.';
    } finally {
        loading.value = false;
    }
};

const openGame = async (slug) => {
    if (!session.value) {
        showAuthModal.value = true;
        return;
    }
    gameLoading.value = true;
    errorBanner.value = '';
    try {
        const data = await api.getGame(slug);
        activePayload.value = data;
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
    <div v-if="loading" class="min-h-dvh flex items-center justify-center bg-[#F8FAFC] text-sm font-bold text-slate-500">
        Memuat TEGOH Learning Lab...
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
        @back-hub="activeSlug = null; activePayload = null; refreshSessionAndCatalog()"
    />

    <div v-else class="min-h-dvh bg-[#F8FAFC] text-slate-800 flex flex-col">
        <header class="bg-white border-b border-slate-200 sticky top-0 z-30">
            <div class="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
                <div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-xl bg-[#355982] text-white flex items-center justify-center font-black">
                        L
                    </div>
                    <div>
                        <div class="font-bold text-sm text-slate-900 leading-tight">TEGOH Learning Lab</div>
                        <div class="text-[11px] font-semibold text-slate-500">lab.tegoh.id • Media Belajar Interaktif</div>
                    </div>
                </div>

                <div class="flex items-center gap-2">
                    <span
                        v-if="session"
                        class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-bold text-slate-700"
                    >
                        <span>{{ session.alias }}</span>
                        <span class="px-1.5 py-0.5 rounded bg-[#355982] text-white text-[10px]">
                            {{ session.role }}
                        </span>
                    </span>
                    <button
                        v-if="session"
                        type="button"
                        @click="handleLogout"
                        class="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                        Ganti Sesi
                    </button>
                    <button
                        v-else
                        type="button"
                        @click="showAuthModal = true"
                        class="px-3.5 py-1.5 rounded-xl bg-[#355982] text-white text-xs font-bold cursor-pointer"
                    >
                        Masuk
                    </button>
                    <a
                        :href="tegoMainUrl"
                        class="px-3 py-1.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs font-bold hover:bg-sky-100"
                    >
                        Ke tegoh.id
                    </a>
                </div>
            </div>
        </header>

        <main class="max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6 flex-1">
            <div v-if="errorBanner" class="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-bold text-rose-700">
                {{ errorBanner }}
            </div>

            <div class="rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div class="space-y-2 max-w-2xl">
                    <span class="inline-block px-2.5 py-1 rounded-lg bg-[#eef3f8] text-[#355982] text-[11px] font-extrabold uppercase tracking-wider">
                        Ekosistem Media Pembelajaran Terpisah
                    </span>
                    <h1 class="text-2xl sm:text-3xl font-bold text-slate-900">
                        Laboratorium & Game Edukasi Interaktif
                    </h1>
                    <p class="text-sm text-slate-600">
                        Dilengkapi materi konseptual, simulasi langsung, misi bertahap, kuis dengan penilaian server, refleksi siswa, kuesioner uji coba, dan analitik guru.
                    </p>
                </div>
            </div>

            <div class="grid grid-cols-1 gap-4">
                <div
                    v-for="mod in catalog"
                    :key="mod.id"
                    class="rounded-3xl bg-white border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-sky-300 transition"
                >
                    <div class="space-y-2">
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="px-2.5 py-1 rounded-lg bg-[#eef3f8] text-[#355982] text-xs font-bold">{{ mod.subject_name }}</span>
                            <span class="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">{{ mod.grade_level }}</span>
                            <span class="text-xs text-slate-500 font-medium">{{ mod.duration_label }}</span>
                            <span
                                v-if="mod.progress?.is_passed"
                                class="px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold"
                            >
                                Tuntas (Skor {{ mod.progress.best_score }})
                            </span>
                        </div>
                        <h2 class="text-lg font-bold text-slate-900">{{ mod.title }}</h2>
                        <p class="text-xs sm:text-sm text-slate-600 max-w-2xl">{{ mod.summary }}</p>
                    </div>

                    <button
                        type="button"
                        :disabled="gameLoading"
                        @click="openGame(mod.slug)"
                        class="font-gamedisplay px-5 py-3 rounded-2xl bg-[#355982] hover:bg-[#264263] text-white text-sm font-bold border-b-4 border-[#1d324b] shrink-0 cursor-pointer disabled:opacity-60"
                    >
                        {{ gameLoading ? 'Membuka...' : 'Buka Modul ▶' }}
                    </button>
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
