<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { api } from '@/api';

const emit = defineEmits(['authenticated', 'logged-out', 'close']);

const props = defineProps({
    closable: {
        type: Boolean,
        default: false,
    },
    currentSession: {
        type: Object,
        default: null,
    },
    tegohMainUrl: {
        type: String,
        default: 'https://tegoh.id',
    },
});

const alias = ref('');
const className = ref('');
const isTutorMode = ref(false);
const tutorCode = ref('');
const loading = ref(false);
const loggingOut = ref(false);
const errorMsg = ref('');

const handleKeydown = (e) => {
    if (e.key === 'Escape' && props.closable) {
        emit('close');
    }
};

onMounted(() => window.addEventListener('keydown', handleKeydown));
onUnmounted(() => window.removeEventListener('keydown', handleKeydown));

const submitGuest = async () => {
    errorMsg.value = '';
    loading.value = true;
    try {
        const res = await api.loginGuest({
            alias: alias.value,
            class_name: className.value,
            tutor_code: isTutorMode.value ? tutorCode.value : '',
        });
        emit('authenticated', res.session);
    } catch (err) {
        errorMsg.value = err.message || 'Gagal memulai sesi.';
    } finally {
        loading.value = false;
    }
};

const logoutSession = async () => {
    if (loggingOut.value || loading.value) return;
    errorMsg.value = '';
    loggingOut.value = true;
    try {
        await api.logout();
        alias.value = '';
        className.value = '';
        isTutorMode.value = false;
        tutorCode.value = '';
        emit('logged-out');
    } catch (err) {
        errorMsg.value = err.message || 'Gagal keluar dari sesi.';
    } finally {
        loggingOut.value = false;
    }
};
</script>

<template>
    <div
        class="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
        @click.self="closable && $emit('close')"
    >
        <div class="bg-white rounded-3xl border-2 border-sky-200 shadow-2xl max-w-md w-full p-6 space-y-5">
            <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-3">
                    <img src="/images/logo-lab.png" alt="TEGOH Lab" class="w-11 h-11 rounded-xl shadow-xs object-cover shrink-0" />
                    <div>
                        <h2 class="text-xl font-semibold text-slate-900">
                            {{ currentSession ? 'Ganti Sesi Belajar' : 'Masuk ke TEGOH Lab' }}
                        </h2>
                        <p v-if="currentSession" class="text-xs text-slate-500">
                            Sesi aktif: <strong class="text-slate-800">{{ currentSession.alias }}</strong>
                        </p>
                    </div>
                </div>
                <button
                    v-if="closable"
                    type="button"
                    @click="$emit('close')"
                    class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                    Batal
                </button>
            </div>

            <p class="text-xs text-slate-600 leading-relaxed">
                Gunakan nama atau alias untuk menyimpan progres simulasi, skor kuis, dan refleksi. Siswa/Tentor TEGOH juga dapat masuk otomatis dari portal utama tanpa mengisi form ini.
            </p>

            <form @submit.prevent="submitGuest" class="space-y-3.5">
                <div>
                    <label class="block text-xs font-bold text-slate-700 mb-1">Nama / Alias</label>
                    <input
                        v-model="alias"
                        type="text"
                        required
                        minlength="2"
                        placeholder="Masukkan nama atau alias"
                        class="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
                    />
                </div>

                <div>
                    <label class="block text-xs font-bold text-slate-700 mb-1">Kelas / Instansi</label>
                    <input
                        v-model="className"
                        type="text"
                        placeholder="Masukkan kelas atau instansi"
                        class="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
                    />
                </div>

                <label class="flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer select-none pt-1">
                    <input v-model="isTutorMode" type="checkbox" class="rounded border-slate-300 text-[#355982]" />
                    <span>Masuk sebagai Guru / Tentor (akses Analitik)</span>
                </label>

                <div v-if="isTutorMode">
                    <label class="block text-xs font-bold text-slate-700 mb-1">Kode Akses Guru / Tentor</label>
                    <input
                        v-model="tutorCode"
                        type="password"
                        required
                        placeholder="Masukkan kode akses guru"
                        class="w-full rounded-xl border-2 border-amber-200 bg-amber-50/40 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
                    />
                </div>

                <div v-if="errorMsg" class="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                    {{ errorMsg }}
                </div>

                <div class="flex items-center gap-2.5 pt-1">
                    <button
                        v-if="closable"
                        type="button"
                        @click="$emit('close')"
                        class="px-4 py-3 rounded-xl border-2 border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-sm font-bold transition cursor-pointer"
                    >
                        Batal
                    </button>
                    <button
                        v-if="currentSession"
                        type="button"
                        :disabled="loggingOut || loading"
                        @click="logoutSession"
                        class="px-4 py-3 rounded-xl border-2 border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-bold transition disabled:opacity-60 cursor-pointer"
                    >
                        {{ loggingOut ? 'Keluar...' : 'Keluar Sesi' }}
                    </button>
                    <button
                        type="submit"
                        :disabled="loading || loggingOut"
                        class="flex-1 py-3 rounded-xl bg-[#355982] hover:bg-[#25405f] text-white text-sm font-bold transition disabled:opacity-60 cursor-pointer"
                    >
                        {{ loading ? 'Memulai Sesi...' : currentSession ? 'Ganti ke Sesi Baru' : 'Mulai Belajar' }}
                    </button>
                </div>
            </form>

            <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>Punya akun TEGOH?</span>
                <a :href="tegohMainUrl" class="font-bold text-[#355982] hover:underline">
                    Masuk lewat tegoh.id
                </a>
            </div>
        </div>
    </div>
</template>
