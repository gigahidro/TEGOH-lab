<script setup>
import { ref } from 'vue';
import { api } from '@/api';

const props = defineProps({
    gameSlug: {
        type: String,
        required: true,
    },
    existingSurvey: {
        type: Object,
        default: null,
    },
});

const emit = defineEmits(['saved']);

const items = [
    { key: 'q_clarity', label: 'Kejelasan materi & alur Input-Process-Output' },
    { key: 'q_usability', label: 'Kemudahan penggunaan & navigasi tampilan' },
    { key: 'q_interactivity', label: 'Keefektifan Lab Simulasi & Misi Drag & Drop dalam membantu memahami gerbang logika' },
    { key: 'q_feedback', label: 'Kejelasan umpan balik langsung & pembahasan kuis' },
    { key: 'q_satisfaction', label: 'Kepuasan keseluruhan terhadap media pembelajaran TEGOH Learning Lab' },
];

const form = ref({
    q_clarity: props.existingSurvey?.q_clarity || 5,
    q_usability: props.existingSurvey?.q_usability || 5,
    q_interactivity: props.existingSurvey?.q_interactivity || 5,
    q_feedback: props.existingSurvey?.q_feedback || 5,
    q_satisfaction: props.existingSurvey?.q_satisfaction || 5,
    comment: props.existingSurvey?.comment || '',
});

const saving = ref(false);
const errorMsg = ref('');
const successMsg = ref('');

const submitSurvey = async () => {
    errorMsg.value = '';
    successMsg.value = '';
    saving.value = true;
    try {
        const res = await api.saveSurvey(props.gameSlug, form.value);
        successMsg.value = 'Terima kasih! Hasil evaluasi kelayakan media telah tersimpan untuk data uji coba.';
        emit('saved', res.survey);
    } catch (err) {
        errorMsg.value = err.message || 'Gagal menyimpan survei.';
    } finally {
        saving.value = false;
    }
};
</script>

<template>
    <div class="rounded-3xl bg-white border-2 border-emerald-200 shadow-[0_6px_0_0_#A7F3D0] p-5 sm:p-6 space-y-5">
        <div>
            <span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
                Evaluasi Kelayakan Media (Uji Coba TP)
            </span>
            <h2 class="font-gamedisplay text-xl font-bold text-slate-900 mt-1">
                Kuesioner Penilaian Media Pembelajaran
            </h2>
            <p class="text-xs text-slate-600 font-semibold">
                Berikan penilaian jujur pada skala 1 (Sangat Kurang) sampai 5 (Sangat Baik) setelah mencoba simulasi, misi, dan kuis.
            </p>
        </div>

        <form @submit.prevent="submitSurvey" class="space-y-4">
            <div
                v-for="(item, idx) in items"
                :key="item.key"
                class="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
            >
                <div class="text-xs font-bold text-slate-800">
                    {{ idx + 1 }}. {{ item.label }}
                </div>
                <div class="flex items-center gap-2 flex-wrap">
                    <button
                        v-for="n in 5"
                        :key="n"
                        type="button"
                        @click="form[item.key] = n"
                        :class="[
                            'px-3.5 py-1.5 rounded-xl border-2 text-xs font-black transition cursor-pointer',
                            form[item.key] === n
                                ? 'bg-[#355982] text-white border-[#1d324b]'
                                : 'bg-white text-slate-600 border-slate-200 hover:border-sky-400'
                        ]"
                    >
                        {{ n }} {{ n === 1 ? '(Kurang)' : n === 5 ? '(Sangat Baik)' : '' }}
                    </button>
                </div>
            </div>

            <div>
                <label class="block text-xs font-extrabold text-slate-700 mb-1">
                    Saran Perbaikan / Komentar (Opsional)
                </label>
                <textarea
                    v-model="form.comment"
                    rows="2"
                    placeholder="Masukan untuk penyempurnaan materi, tampilan, atau game..."
                    class="w-full rounded-2xl border-2 border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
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
                class="font-gamedisplay px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-bold border-b-4 border-emerald-700 cursor-pointer disabled:opacity-60"
            >
                {{ saving ? 'Mengirim Penilaian...' : 'Kirim Penilaian Media' }}
            </button>
        </form>
    </div>
</template>
