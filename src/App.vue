<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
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

const isTutor = computed(() => ['TUTOR', 'ADMIN'].includes(session.value?.role));

const parseHashRoute = () => {
    const raw = (window.location.hash || '').replace(/^#\/?/, '').trim();
    if (!raw) return { slug: null, screen: 'map' };
    const parts = raw.split('/').filter(Boolean);
    return {
        slug: parts[0] ? decodeURIComponent(parts[0]) : null,
        screen: parts[1] ? decodeURIComponent(parts[1]) : 'map',
    };
};

const buildRouteUrl = (slug, screen = 'map') => {
    const base = `${window.location.pathname}${window.location.search}`;
    if (!slug) return base;
    return `${base}#/${encodeURIComponent(slug)}/${encodeURIComponent(screen || 'map')}`;
};

const syncBrowserHistory = (slug, screen = 'map', replace = false) => {
    const nextState = { slug: slug || null, screen: slug ? (screen || 'map') : null };
    const nextUrl = buildRouteUrl(nextState.slug, nextState.screen || 'map');
    const cur = window.history.state;
    if (!replace && cur && cur.slug === nextState.slug && cur.screen === nextState.screen) {
        return;
    }
    if (replace) {
        window.history.replaceState(nextState, '', nextUrl);
    } else {
        window.history.pushState(nextState, '', nextUrl);
    }
};

const refreshCatalog = async () => {
    const cat = await api.getCatalog();
    catalog.value = cat.games || [];
};

const refreshSessionAndCatalog = async () => {
    loading.value = true;
    errorBanner.value = '';
    try {
        const params = new URLSearchParams(window.location.search);
        const ssoError = params.get('sso_error');
        if (ssoError) {
            errorBanner.value = `SSO gagal: ${ssoError}. Silakan masuk secara manual.`;
            window.history.replaceState({ slug: null, screen: null }, '', window.location.pathname);
        }

        const me = await api.getMe();
        session.value = me.session;
        tegoMainUrl.value = me.tegoh_main_url || 'https://tegoh.id';

        await refreshCatalog();

        if (!session.value) {
            showAuthModal.value = true;
            syncBrowserHistory(null, 'map', true);
            return;
        }

        const initialRoute = parseHashRoute();
        if (initialRoute.slug) {
            await openGame(initialRoute.slug, initialRoute.screen, { pushHistory: false });
            syncBrowserHistory(activeSlug.value, activeInitialScreen.value, true);
        } else {
            syncBrowserHistory(null, 'map', true);
        }
    } catch (err) {
        errorBanner.value = err.message || 'Gagal memuat TEGOH Lab.';
    } finally {
        loading.value = false;
    }
};

const openGame = async (slug, screen = 'map', { pushHistory = true } = {}) => {
    if (!session.value) {
        showAuthModal.value = true;
        return;
    }
    if (activeSlug.value === slug && activePayload.value) {
        activeInitialScreen.value = screen;
        if (pushHistory) syncBrowserHistory(slug, screen);
        return;
    }
    gameLoading.value = true;
    errorBanner.value = '';
    try {
        const data = await api.getGame(slug);
        activePayload.value = data;
        activeInitialScreen.value = screen;
        activeSlug.value = slug;
        if (pushHistory) syncBrowserHistory(slug, screen);
    } catch (err) {
        errorBanner.value = err.message || 'Gagal membuka modul game.';
        if (!pushHistory) syncBrowserHistory(null, 'map', true);
    } finally {
        gameLoading.value = false;
    }
};

const handleScreenChange = (screen) => {
    activeInitialScreen.value = screen;
    if (activeSlug.value) {
        syncBrowserHistory(activeSlug.value, screen);
    }
};

const closeGameToHub = async ({ pushHistory = true } = {}) => {
    activeSlug.value = null;
    activePayload.value = null;
    activeInitialScreen.value = 'map';
    if (pushHistory) syncBrowserHistory(null, 'map');
    try {
        await refreshCatalog();
    } catch (_) {}
};

const handlePopState = async (event) => {
    const target = event.state && 'slug' in event.state ? event.state : parseHashRoute();
    if (!target?.slug) {
        await closeGameToHub({ pushHistory: false });
        return;
    }
    if (target.slug === activeSlug.value && activePayload.value) {
        activeInitialScreen.value = target.screen || 'map';
        return;
    }
    await openGame(target.slug, target.screen || 'map', { pushHistory: false });
};

const handleAuthenticated = async (newSession) => {
    session.value = newSession;
    activeSlug.value = null;
    activePayload.value = null;
    activeInitialScreen.value = 'map';
    showAuthModal.value = false;
    syncBrowserHistory(null, 'map', true);
    await refreshCatalog();
};

const openSwitchSession = () => {
    showAuthModal.value = true;
};

onMounted(() => {
    window.addEventListener('popstate', handlePopState);
    refreshSessionAndCatalog();
});

onUnmounted(() => {
    window.removeEventListener('popstate', handlePopState);
});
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
        @screen-change="handleScreenChange"
        @back-hub="closeGameToHub()"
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

                <div class="flex items-center gap-2 sm:gap-2.5">
                    <div v-if="session" class="hidden sm:flex items-center gap-1.5 text-xs text-slate-600 mr-1">
                        <span class="font-bold text-slate-900">{{ session.alias }}</span>
                        <template v-if="isTutor">
                            <span class="text-slate-300">•</span>
                            <span class="font-semibold text-[#355982]">Pengajar</span>
                        </template>
                    </div>

                    <button
                        v-if="session"
                        type="button"
                        @click="openSwitchSession"
                        class="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 hover:border-slate-400 hover:-translate-y-0.5 active:translate-y-0 text-xs font-semibold text-slate-700 transition-all duration-150 cursor-pointer shadow-2xs"
                    >
                        Ganti Sesi
                    </button>
                    <button
                        v-else
                        type="button"
                        @click="showAuthModal = true"
                        class="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 hover:border-slate-400 hover:-translate-y-0.5 active:translate-y-0 text-xs font-bold text-slate-700 transition-all duration-150 cursor-pointer shadow-2xs"
                    >
                        Masuk
                    </button>

                    <a
                        :href="tegoMainUrl"
                        class="px-3.5 py-1.5 rounded-lg bg-[#355982] hover:bg-[#25405f] hover:-translate-y-0.5 hover:shadow-sm active:translate-y-0 text-white text-xs font-bold transition-all duration-150"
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

            <div class="border-b border-slate-200/80 pb-4">
                <h1 class="text-xl sm:text-2xl font-semibold text-slate-900">
                    Game &amp; Modul Belajar
                </h1>
                <p class="text-xs sm:text-sm text-slate-500 mt-1">
                    Pilih modul simulasi interaktif untuk mulai belajar dan mengerjakan misi.
                </p>
            </div>

            <div class="grid grid-cols-1 gap-3.5">
                <div
                    v-for="mod in catalog"
                    :key="mod.id"
                    role="button"
                    tabindex="0"
                    :aria-disabled="gameLoading"
                    @click="!gameLoading && openGame(mod.slug, 'map')"
                    @keydown.enter.prevent="!gameLoading && openGame(mod.slug, 'map')"
                    @keydown.space.prevent="!gameLoading && openGame(mod.slug, 'map')"
                    class="group rounded-xl border border-[#355982]/25 bg-white hover:bg-[#F4F8FD] hover:border-[#355982] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#355982]/40"
                    :class="gameLoading ? 'opacity-70 pointer-events-none' : ''"
                >
                    <div class="flex items-start sm:items-center gap-3.5 min-w-0">
                        <div class="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-gradient-to-br from-sky-50 via-blue-50 to-indigo-50 border border-sky-200/80 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs group-hover:scale-105 group-hover:border-[#355982]/40 transition-all duration-200">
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

                            <h2 class="text-base font-bold text-slate-900 group-hover:text-[#355982] transition-colors duration-200 leading-snug">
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

                    <div class="flex items-center justify-end gap-3 shrink-0 sm:flex-col sm:items-end">
                        <span class="inline-flex items-center gap-1.5 text-[#355982] text-xs sm:text-sm font-bold">
                            <span>{{ gameLoading ? 'Membuka...' : 'Mainkan Game' }}</span>
                            <svg class="w-4 h-4 group-hover:translate-x-1 transition-transform duration-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
                            </svg>
                        </span>
                        <button
                            v-if="isTutor"
                            type="button"
                            :disabled="gameLoading"
                            @click.stop="openGame(mod.slug, 'analytics')"
                            class="px-3.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 hover:-translate-y-0.5 text-amber-900 text-xs font-bold text-center transition-all duration-150 cursor-pointer disabled:opacity-60"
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
        :current-session="session"
        :tegoh-main-url="tegoMainUrl"
        @authenticated="handleAuthenticated"
        @close="showAuthModal = false"
    />
</template>
