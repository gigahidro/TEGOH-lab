<script setup>
import { ref } from 'vue';
import { api } from '@/api';

const emit = defineEmits(['authenticated', 'close']);

defineProps({
    closable: {
        type: Boolean,
        default: false,
    },
    tegohMainUrl: {
        type: String,
        default: 'https://tegoh.id',
    },
});

const alias = ref('');
const className = ref('X SMA / Fase E');
const isTutorMode = ref(false);
const tutorCode = ref('');
const loading = ref(false);
const errorMsg = ref('');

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
</script>

<template>
    <div class="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
        <div class="bg-white rounded-3xl border-2 border-sky-200 shadow-2xl max-w-md w-full p-6 space-y-5">
            <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-3">
                    <div class="w-11 h-11 rounded-2xl bg-[#355982] text-white flex items-center justify-center font-black text-lg shadow-sm">
                        L
                    </div>
                    <div>
                        <div class="text-[11px] font-extrabold uppercase tracking-wider text-[#355982]">
                            TEGOH Learning Lab
                        </div>
                        <h2 class="font-gamedisplay text-xl font-bold text-slate-900">
                            Masuk ke Sesi Belajar
                        </h2>
                    </div>
                </div>
                <button
                    v-if="closable"
                    type="button"
                    @click="$emit('close')"
                    class="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-600 text-xs font-bold hover:bg-slate-200"
                >
                    Tutup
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
                        placeholder="Contoh: Nadia / Penguji TP"
                        class="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
                    />
                </div>

                <div>
                    <label class="block text-xs font-bold text-slate-700 mb-1">Kelas / Instansi</label>
                    <input
                        v-model="className"
                        type="text"
                        placeholder="Contoh: X IPA 1 / PTIK UNS"
                        class="w-full rounded-xl border-2 border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
                    />
                </div>

                <label class="flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer select-none pt-1">
                    <input v-model="isTutorMode" type="checkbox" class="rounded border-slate-300 text-[#355982]" />
                    <span>Masuk sebagai Guru / Dosen Penguji (akses Dashboard Analitik)</span>
                </label>

                <div v-if="isTutorMode">
                    <label class="block text-xs font-bold text-slate-700 mb-1">Kode Akses Guru / Penguji</label>
                    <input
                        v-model="tutorCode"
                        type="password"
                        required
                        placeholder="Masukkan kode akses demo guru"
                        class="w-full rounded-xl border-2 border-amber-200 bg-amber-50/40 px-3.5 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
                    />
                </div>

                <div v-if="errorMsg" class="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                    {{ errorMsg }}
                </div>

                <button
                    type="submit"
                    :disabled="loading"
                    class="w-full font-gamedisplay py-3 rounded-2xl bg-[#355982] hover:bg-[#264263] text-white text-sm font-bold border-b-4 border-[#1d324b] active:border-b-2 active:translate-y-0.5 transition disabled:opacity-60"
                >
                    {{ loading ? 'Memulai Sesi...' : 'Mulai Belajar ▶' }}
                </button>
            </form>

            <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>Punya akun TEGOH?</span>
                <a :href="tegohMainUrl" class="font-bold text-[#355982] hover:underline">
                    Masuk lewat tegoh.id &rarr;
                </a>
            </div>
        </div>
    </div>
</template>
