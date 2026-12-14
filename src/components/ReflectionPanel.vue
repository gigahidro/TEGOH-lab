<script setup>
import { ref } from 'vue';
import { api } from '@/api';

const props = defineProps({
    gameSlug: {
        type: String,
        required: true,
    },
    reflections: {
        type: Array,
        default: () => [],
    },
});

const emit = defineEmits(['saved', 'go-survey']);

const conceptUnderstood = ref('');
const difficultyText = ref('');
const realWorldBenefit = ref('');
const saving = ref(false);
const errorMsg = ref('');
const successMsg = ref('');

const submitReflection = async () => {
    errorMsg.value = '';
    successMsg.value = '';
    saving.value = true;
    try {
        const res = await api.saveReflection(props.gameSlug, {
            concept_understood: conceptUnderstood.value,
            difficulty_text: difficultyText.value,
            real_world_benefit: realWorldBenefit.value,
        });
        conceptUnderstood.value = '';
        difficultyText.value = '';
        realWorldBenefit.value = '';
        successMsg.value = 'Refleksi belajar berhasil disimpan ke database!';
        emit('saved', res.reflection);
    } catch (err) {
        errorMsg.value = err.message || 'Gagal menyimpan refleksi.';
    } finally {
        saving.value = false;
    }
};
</script>

<template>
    <div class="space-y-5">
        <div class="rounded-3xl bg-white border-2 border-sky-200 shadow-[0_6px_0_0_#BAE6FD] p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <span class="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-black uppercase">
                        Refleksi Pembelajaran
                    </span>
                    <h2 class="font-gamedisplay text-xl font-bold text-slate-900 mt-1">
                        Catat Pemahaman & Kendalamu
                    </h2>
                    <p class="text-xs text-slate-500 font-semibold">
                        Refleksi ini membantu guru/tentor mengetahui bagian konsep yang masih sulit dipahami siswa.
                    </p>
                </div>
                <button
                    type="button"
                    @click="emit('go-survey')"
                    class="px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-300 text-emerald-800 text-xs font-extrabold cursor-pointer"
                >
                    Lanjut Isi Survei Media &rarr;
                </button>
            </div>

            <form @submit.prevent="submitReflection" class="space-y-3.5">
                <div>
                    <label class="block text-xs font-extrabold text-slate-700 mb-1">
                        1. Konsep apa yang paling kamu pahami setelah mencoba LogicLab?
                    </label>
                    <textarea
                        v-model="conceptUnderstood"
                        rows="2"
                        required
                        minlength="5"
                        placeholder="Contoh: Saya jadi paham perbedaan OR dan XOR saat kedua saklar bernilai 1."
                        class="w-full rounded-2xl border-2 border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
                    ></textarea>
                </div>

                <div>
                    <label class="block text-xs font-extrabold text-slate-700 mb-1">
                        2. Kesulitan atau bagian mana yang sempat membuatmu bingung?
                    </label>
                    <textarea
                        v-model="difficultyText"
                        rows="2"
                        required
                        minlength="5"
                        placeholder="Contoh: Awalnya tertukar antara gerbang AND dan NAND pada rangkaian bertingkat."
                        class="w-full rounded-2xl border-2 border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
                    ></textarea>
                </div>

                <div>
                    <label class="block text-xs font-extrabold text-slate-700 mb-1">
                        3. Menurutmu, di mana penerapan gerbang logika ini dalam kehidupan sehari-hari?
                    </label>
                    <textarea
                        v-model="realWorldBenefit"
                        rows="2"
                        required
                        minlength="5"
                        placeholder="Contoh: Sistem kunci ganda brankas, sensor lampu taman otomatis, dan saklar tangga."
                        class="w-full rounded-2xl border-2 border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
                    ></textarea>
                </div>

                <div v-if="errorMsg" class="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-bold text-rose-700">
                    {{ errorMsg }}
                </div>
                <div v-if="successMsg" class="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-bold text-emerald-700">
                    {{ successMsg }}
                </div>

                <button
                    type="submit"
                    :disabled="saving"
                    class="font-gamedisplay px-6 py-3 rounded-2xl bg-[#355982] hover:bg-[#264263] text-white text-sm font-bold border-b-4 border-[#1d324b] cursor-pointer disabled:opacity-60"
                >
                    {{ saving ? 'Menyimpan...' : 'Simpan Refleksi Belajar' }}
                </button>
            </form>
        </div>

        <div v-if="reflections.length > 0" class="rounded-3xl bg-white border-2 border-slate-200 p-5 space-y-3">
            <h3 class="text-sm font-black text-slate-800">Riwayat Refleksi Kamu</h3>
            <div
                v-for="r in reflections"
                :key="r.id"
                class="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1.5"
            >
                <div class="text-[11px] font-bold text-slate-400">{{ r.created_at }}</div>
                <p><strong>Paham:</strong> {{ r.concept_understood }}</p>
                <p><strong>Kendala:</strong> {{ r.difficulty_text }}</p>
                <p><strong>Manfaat:</strong> {{ r.real_world_benefit }}</p>
            </div>
        </div>
    </div>
</template>
