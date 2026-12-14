<script setup>
defineProps({
    game: {
        type: Object,
        required: true,
    },
});

defineEmits(['close']);

const printPage = () => {
    window.print();
};
</script>

<template>
    <div
        class="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        @click.self="$emit('close')"
    >
        <div class="bg-white text-slate-900 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 max-w-2xl w-full max-h-[85vh] overflow-y-auto space-y-4 shadow-2xl border-2 border-sky-200">
            <div class="flex items-start justify-between gap-3">
                <div>
                    <span class="text-[11px] font-black uppercase tracking-wider text-sky-700">
                        Perangkat Ajar ({{ game.grade_level }})
                    </span>
                    <h2 class="text-base sm:text-lg font-black text-slate-900 mt-0.5">{{ game.title }}</h2>
                    <p class="text-xs text-slate-500 font-semibold mt-0.5">
                        Model: {{ game.learning_model }} • {{ game.duration_label }}
                    </p>
                </div>
                <button
                    type="button"
                    @click="$emit('close')"
                    class="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-extrabold hover:bg-slate-200 cursor-pointer no-print"
                >
                    Tutup
                </button>
            </div>

            <div class="flex flex-wrap gap-2 no-print">
                <button
                    type="button"
                    @click="printPage"
                    class="px-4 py-2 rounded-xl bg-[#355982] text-white text-xs font-extrabold hover:bg-[#264263] cursor-pointer"
                >
                    Cetak / Simpan PDF Ringkasan RPP
                </button>
            </div>

            <div class="space-y-2 border-t border-slate-100 pt-3">
                <h3 class="text-xs font-black uppercase text-slate-700">Tujuan Pembelajaran (ABCD)</h3>
                <div
                    v-for="obj in game.objectives || []"
                    :key="obj.code"
                    class="rounded-2xl bg-sky-50 border border-sky-200 p-3 text-xs text-slate-700"
                >
                    <strong class="text-sky-800">{{ obj.code }} ({{ obj.level }}):</strong>
                    {{ obj.condition }}, {{ obj.audience.toLowerCase() }} mampu
                    <strong>{{ obj.behavior.toLowerCase() }}</strong> ({{ obj.degree }}).
                </div>
            </div>

            <div v-if="game.lesson_plan?.meetings" class="space-y-2 border-t border-slate-100 pt-3">
                <h3 class="text-xs font-black uppercase text-slate-700">Alur Kegiatan Pembelajaran</h3>
                <div
                    v-for="mt in game.lesson_plan.meetings"
                    :key="mt.number"
                    class="rounded-2xl border border-slate-200 p-3.5 space-y-2 text-xs"
                >
                    <div class="font-black text-slate-900">Pertemuan {{ mt.number }}: {{ mt.title }} ({{ mt.duration }})</div>
                    <div v-for="st in mt.steps" :key="st.phase" class="text-slate-600">
                        <strong class="text-slate-800">{{ st.phase }}:</strong> {{ st.activity }}
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
