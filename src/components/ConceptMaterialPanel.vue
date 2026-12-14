<script setup>
defineProps({
    materials: {
        type: Object,
        default: () => ({}),
    },
    capaianPembelajaran: {
        type: String,
        default: '',
    },
});

const emit = defineEmits(['go-lab', 'go-missions']);
</script>

<template>
    <div class="space-y-5">
        <!-- Ringkasan Konsep IPO Von Neumann -->
        <div class="rounded-3xl bg-white border-2 border-sky-200 shadow-[0_6px_0_0_#BAE6FD] p-5 sm:p-6 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <span class="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-black uppercase">
                        Tahap 1 • Orientasi Konsep
                    </span>
                    <h2 class="font-gamedisplay text-xl font-bold text-slate-900 mt-1">
                        Model Input - Process - Output (Von Neumann)
                    </h2>
                </div>
                <button
                    type="button"
                    @click="emit('go-lab')"
                    class="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 border-2 border-amber-600 border-b-4 text-slate-900 text-xs font-black cursor-pointer"
                >
                    Lanjut ke Lab Simulasi ▶
                </button>
            </div>

            <p v-if="capaianPembelajaran" class="text-xs text-slate-600 bg-sky-50 border border-sky-200 rounded-2xl p-3.5 leading-relaxed">
                <strong class="text-sky-900">Capaian Pembelajaran:</strong> {{ capaianPembelajaran }}
            </p>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div
                    v-for="(blk, idx) in materials.ipo_blocks || []"
                    :key="blk.stage"
                    class="rounded-2xl border-2 border-sky-200 bg-gradient-to-b from-sky-50/70 to-white p-4 space-y-2"
                >
                    <div class="flex items-center justify-between">
                        <span class="px-2.5 py-0.5 rounded-lg bg-[#355982] text-white text-xs font-black">
                            {{ idx + 1 }}. {{ blk.stage }}
                        </span>
                        <span class="text-[11px] font-bold text-sky-700">{{ blk.role }}</span>
                    </div>
                    <p class="text-xs text-slate-700 leading-relaxed font-semibold">
                        {{ blk.detail }}
                    </p>
                    <div class="text-[11px] text-slate-500 pt-1 border-t border-sky-100">
                        <strong>Contoh:</strong> {{ blk.examples }}
                    </div>
                </div>
            </div>
        </div>

        <!-- Ringkasan 5 Gerbang Logika -->
        <div class="rounded-3xl bg-white border-2 border-emerald-200 shadow-[0_6px_0_0_#A7F3D0] p-5 sm:p-6 space-y-4">
            <div>
                <span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase">
                    Bekal Simulasi
                </span>
                <h2 class="font-gamedisplay text-xl font-bold text-slate-900 mt-1">
                    Lima Gerbang Logika Dasar di dalam ALU
                </h2>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div
                    v-for="gate in materials.gates || []"
                    :key="gate.code"
                    class="rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-4 space-y-1.5"
                >
                    <div class="flex items-center justify-between">
                        <span class="font-gamedisplay text-base font-bold text-slate-900">{{ gate.code }}</span>
                        <span class="font-gamemono text-xs font-bold px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-sky-800">
                            {{ gate.formula }}
                        </span>
                    </div>
                    <p class="text-xs text-slate-700 font-semibold">{{ gate.rule }}</p>
                    <p class="text-[11px] text-slate-500"><strong>Analogi:</strong> {{ gate.analogy }}</p>
                </div>
            </div>
        </div>

        <!-- Miskonsepsi Umum & Glosarium -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="rounded-3xl bg-amber-50 border-2 border-amber-200 p-5 space-y-3">
                <h3 class="font-gamedisplay text-base font-bold text-amber-950">
                    Hati-Hati Miskonsepsi!
                </h3>
                <ul class="space-y-2 text-xs text-amber-950/90 font-semibold list-disc pl-4">
                    <li v-for="(item, i) in materials.misconceptions || []" :key="i">
                        {{ item }}
                    </li>
                </ul>
            </div>

            <div class="rounded-3xl bg-white border-2 border-slate-200 p-5 space-y-3">
                <h3 class="font-gamedisplay text-base font-bold text-slate-900">
                    Glosarium Ringkas
                </h3>
                <div class="space-y-2">
                    <div
                        v-for="g in materials.glossary || []"
                        :key="g.term"
                        class="text-xs border-b border-slate-100 pb-2 last:border-none last:pb-0"
                    >
                        <strong class="text-slate-900">{{ g.term }}:</strong>
                        <span class="text-slate-600"> {{ g.desc }}</span>
                    </div>
                </div>
            </div>
        </div>

        <div class="flex flex-wrap justify-end gap-3">
            <button
                type="button"
                @click="emit('go-lab')"
                class="font-gamedisplay px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 border-2 border-amber-600 border-b-4 text-slate-900 text-sm font-bold cursor-pointer"
            >
                Coba Lab Gerbang Logika ▶
            </button>
            <button
                type="button"
                @click="emit('go-missions')"
                class="font-gamedisplay px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-2 border-emerald-700 border-b-4 text-white text-sm font-bold cursor-pointer"
            >
                Langsung ke Misi Sirkuit ▶
            </button>
        </div>
    </div>
</template>
