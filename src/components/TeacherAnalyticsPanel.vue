<script setup>
import { ref, onMounted, watch } from 'vue';
import { api } from '@/api';

const props = defineProps({
    gameSlug: {
        type: String,
        required: true,
    },
});

const sourceFilter = ref('all');
const loading = ref(false);
const errorMsg = ref('');
const data = ref(null);

const loadAnalytics = async () => {
    loading.value = true;
    errorMsg.value = '';
    try {
        data.value = await api.getAnalytics(props.gameSlug, sourceFilter.value);
    } catch (err) {
        errorMsg.value = err.message || 'Gagal memuat data analitik.';
    } finally {
        loading.value = false;
    }
};

onMounted(loadAnalytics);
watch(sourceFilter, loadAnalytics);
</script>

<template>
    <div class="space-y-5">
        <div class="rounded-3xl bg-white border-2 border-sky-200 p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black uppercase">
                        Dashboard Analitik Guru / Penguji TP
                    </span>
                    <h2 class="font-gamedisplay text-xl font-bold text-slate-900 mt-1">
                        Rekap Capaian, Butir Soal, Refleksi & Uji Coba Media
                    </h2>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                    <select
                        v-model="sourceFilter"
                        class="rounded-xl border-2 border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700"
                    >
                        <option value="all">Semua Sesi</option>
                        <option value="tegoh_sso">Siswa TEGOH (SSO)</option>
                        <option value="guest_demo">Tamu / Uji Coba</option>
                    </select>
                    <button
                        type="button"
                        @click="loadAnalytics"
                        class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                        Muat Ulang
                    </button>
                    <a
                        :href="`/api/games/${encodeURIComponent(gameSlug)}/analytics/export.csv?source=${encodeURIComponent(sourceFilter)}`"
                        class="px-3.5 py-1.5 rounded-xl bg-[#355982] hover:bg-[#264263] text-white text-xs font-bold"
                    >
                        Ekspor CSV
                    </a>
                </div>
            </div>

            <div v-if="errorMsg" class="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-bold text-rose-700">
                {{ errorMsg }}
            </div>

            <div v-else-if="loading && !data" class="text-xs text-slate-500 py-6 text-center font-semibold">
                Memuat analitik pembelajaran...
            </div>

            <template v-else-if="data">
                <!-- Kartu KPI -->
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div class="rounded-2xl bg-sky-50 border border-sky-200 p-3.5">
                        <div class="text-[11px] font-bold text-sky-700">Total Siswa</div>
                        <div class="text-2xl font-black text-slate-900">{{ data.summary.total_students }}</div>
                        <div class="text-[11px] text-slate-500">Tuntas: {{ data.summary.pass_rate }}%</div>
                    </div>
                    <div class="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5">
                        <div class="text-[11px] font-bold text-emerald-700">Rata-Rata Sumatif</div>
                        <div class="text-2xl font-black text-slate-900">{{ data.summary.avg_best_score }}</div>
                        <div class="text-[11px] text-slate-500">{{ data.summary.total_attempts }} percobaan kuis</div>
                    </div>
                    <div class="rounded-2xl bg-indigo-50 border border-indigo-200 p-3.5">
                        <div class="text-[11px] font-bold text-indigo-700">Refleksi Terkumpul</div>
                        <div class="text-2xl font-black text-slate-900">{{ data.summary.reflections_count }}</div>
                        <div class="text-[11px] text-slate-500">Catatan belajar siswa</div>
                    </div>
                    <div class="rounded-2xl bg-amber-50 border border-amber-200 p-3.5">
                        <div class="text-[11px] font-bold text-amber-800">Skor Survei Media</div>
                        <div class="text-2xl font-black text-slate-900">{{ data.summary.avg_survey_score }} / 5</div>
                        <div class="text-[11px] text-slate-500">{{ data.summary.surveys_count }} responden</div>
                    </div>
                </div>

                <!-- Tabel Siswa -->
                <div class="space-y-2">
                    <h3 class="text-xs font-black uppercase text-slate-700">Capaian per Siswa</h3>
                    <div v-if="data.students.length === 0" class="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-500 text-center">
                        Belum ada data aktivitas siswa pada filter ini.
                    </div>
                    <div v-else class="overflow-x-auto border border-slate-200 rounded-2xl">
                        <table class="w-full text-xs text-left border-collapse">
                            <thead class="bg-slate-50 text-slate-600 border-b border-slate-200">
                                <tr>
                                    <th class="py-2 px-3 font-bold">Nama / Alias</th>
                                    <th class="py-2 px-3 font-bold">Kelas</th>
                                    <th class="py-2 px-3 font-bold text-center">Sumber</th>
                                    <th class="py-2 px-3 font-bold text-center">Lab</th>
                                    <th class="py-2 px-3 font-bold text-center">Misi</th>
                                    <th class="py-2 px-3 font-bold text-center">Skor</th>
                                    <th class="py-2 px-3 font-bold text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-slate-100">
                                <tr v-for="s in data.students" :key="s.session_id">
                                    <td class="py-2 px-3 font-bold text-slate-900">{{ s.student_name }}</td>
                                    <td class="py-2 px-3 text-slate-600">{{ s.class_name }}</td>
                                    <td class="py-2 px-3 text-center">
                                        <span class="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold text-slate-600">
                                            {{ s.auth_source === 'tegoh_sso' ? 'TEGOH SSO' : 'Tamu/Uji' }}
                                        </span>
                                    </td>
                                    <td class="py-2 px-3 text-center">{{ s.gates_count }}/5</td>
                                    <td class="py-2 px-3 text-center">{{ s.missions_count }}/4</td>
                                    <td class="py-2 px-3 text-center font-bold">{{ s.best_score ?? '-' }}</td>
                                    <td class="py-2 px-3 text-center">
                                        <span :class="[
                                            'px-2 py-0.5 rounded-md font-bold',
                                            s.is_passed ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                                        ]">
                                            {{ s.is_passed ? 'Tuntas' : 'Proses' }}
                                        </span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Analisis Butir Soal -->
                <div class="space-y-2">
                    <h3 class="text-xs font-black uppercase text-slate-700">Analisis Ketepatan Soal (Diurutkan dari Tersulit)</h3>
                    <div v-if="data.question_analytics.length === 0" class="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-500 text-center">
                        Belum ada percobaan kuis yang terekam.
                    </div>
                    <div v-else class="space-y-2">
                        <div
                            v-for="q in data.question_analytics.slice(0, 8)"
                            :key="q.question_id"
                            class="rounded-2xl border border-slate-200 p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                            <div class="space-y-0.5">
                                <span class="px-2 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-black">{{ q.tp_code }}</span>
                                <p class="font-semibold text-slate-800">{{ q.question_text }}</p>
                            </div>
                            <div class="shrink-0 text-right">
                                <span :class="[
                                    'px-2.5 py-1 rounded-lg font-black',
                                    q.accuracy_pct < 60 ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                                ]">
                                    {{ q.accuracy_pct }}% benar ({{ q.correct_count }}/{{ q.total_answered }})
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Hasil Survei & Refleksi -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="rounded-2xl border border-slate-200 p-4 space-y-2">
                        <h3 class="text-xs font-black uppercase text-slate-700">Rata-Rata Indikator Survei (Skala 1-5)</h3>
                        <div v-if="data.survey_summary.count === 0" class="text-xs text-slate-500">Belum ada responden survei.</div>
                        <div v-else class="space-y-1.5 text-xs">
                            <div class="flex justify-between"><span>Kejelasan Materi</span><strong>{{ data.survey_summary.clarity }}</strong></div>
                            <div class="flex justify-between"><span>Kemudahan Penggunaan</span><strong>{{ data.survey_summary.usability }}</strong></div>
                            <div class="flex justify-between"><span>Interaktivitas Lab & Misi</span><strong>{{ data.survey_summary.interactivity }}</strong></div>
                            <div class="flex justify-between"><span>Kejelasan Umpan Balik</span><strong>{{ data.survey_summary.feedback }}</strong></div>
                            <div class="flex justify-between border-t pt-1.5"><span>Kepuasan Keseluruhan</span><strong>{{ data.survey_summary.satisfaction }}</strong></div>
                        </div>
                    </div>

                    <div class="rounded-2xl border border-slate-200 p-4 space-y-2 max-h-60 overflow-y-auto">
                        <h3 class="text-xs font-black uppercase text-slate-700">Refleksi Siswa Terbaru</h3>
                        <div v-if="data.reflections.length === 0" class="text-xs text-slate-500">Belum ada refleksi siswa.</div>
                        <div v-for="r in data.reflections.slice(0, 6)" :key="r.id" class="border-b border-slate-100 pb-2 text-xs last:border-none">
                            <div class="font-bold text-slate-900">{{ r.alias }} ({{ r.class_name }})</div>
                            <div class="text-slate-600">Kendala: {{ r.difficulty_text }}</div>
                        </div>
                    </div>
                </div>
            </template>
        </div>
    </div>
</template>
