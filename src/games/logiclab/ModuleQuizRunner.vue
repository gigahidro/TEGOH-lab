<script setup>
import { ref, computed, onUnmounted } from 'vue';
import { api } from '@/api';
import GateIcon from '@/games/logiclab/GateIcon.vue';
import LogicMascot from '@/games/logiclab/LogicMascot.vue';
import ConfettiBurst from '@/games/logiclab/ConfettiBurst.vue';
import { GATE_STYLES } from '@/games/logiclab/gatePalette';

const props = defineProps({
    moduleSlug: {
        type: String,
        required: true,
    },
    passingScore: {
        type: Number,
        default: 75,
    },
    questionsByType: {
        type: Object,
        default: () => ({}),
    },
    attempts: {
        type: Array,
        default: () => [],
    },
});

const emit = defineEmits(['submitted', 'play-tone', 'go-lab']);

const ASSESSMENT_TABS = [
    { key: 'DIAGNOSTIC', label: 'Pemanasan', hint: 'Cek Awal' },
    { key: 'FORMATIVE', label: 'Latihan', hint: 'Ronde 1' },
    { key: 'SUMMATIVE', label: 'Final Boss', hint: 'Nilai Lulus' },
];

const OPTION_BADGES = [
    'bg-sky-500 text-white border-sky-700',
    'bg-amber-400 text-slate-900 border-amber-600',
    'bg-emerald-500 text-white border-emerald-700',
    'bg-violet-500 text-white border-violet-700',
];

const activeType = ref('SUMMATIVE');
const currentIndex = ref(0);
const answers = ref({});
const isSubmitting = ref(false);
const submitError = ref('');
const resultData = ref(null);
const showReviewList = ref(false);
const bossMood = ref('idle'); // 'idle' | 'hit' | 'dizzy'
const bossHpPercent = ref(100);
const isAttacking = ref(false);
const attackBeamActive = ref(false);
const damagePopup = ref(null);
const showConfetti = ref(false);
const energyBurst = ref(false);
const slideDir = ref('next');
let attackTimers = [];

const clearAttackTimers = () => {
    attackTimers.forEach((id) => clearTimeout(id));
    attackTimers = [];
};

onUnmounted(() => {
    clearAttackTimers();
});

const currentQuestions = computed(() => props.questionsByType?.[activeType.value] || []);
const currentQuestion = computed(() => currentQuestions.value[currentIndex.value] || null);
const currentTabMeta = computed(() => ASSESSMENT_TABS.find((t) => t.key === activeType.value));

const answeredCount = computed(() =>
    currentQuestions.value.filter((q) => {
        const val = answers.value[q.id];
        return val !== undefined && val !== null && String(val).trim() !== '';
    }).length
);

const attackChargePercent = computed(() => {
    const total = currentQuestions.value.length || 1;
    return Math.round((answeredCount.value / total) * 100);
});

const resultBossHpPercent = computed(() => {
    if (!resultData.value) return 100;
    const score = Math.round(Number(resultData.value.attempt?.percentage || 0));
    return Math.max(0, 100 - score);
});

const detectedGateHint = computed(() => {
    const txt = (currentQuestion.value?.question_text || '').toUpperCase();
    for (const g of ['NAND', 'XOR', 'AND', 'NOT', 'OR']) {
        if (new RegExp(`\\b${g}\\b`).test(txt)) return g;
    }
    return null;
});

const isBinaryShortQuestion = computed(() => {
    if (!currentQuestion.value || currentQuestion.value.question_type !== 'SHORT_ANSWER') return false;
    const txt = (currentQuestion.value.question_text || '').toLowerCase();
    return txt.includes('0 atau 1') || txt.includes('dilambangkan angka');
});

const rankBadge = computed(() => {
    if (!resultData.value) return null;
    const pct = Number(resultData.value.attempt?.percentage || 0);
    if (pct >= 90) return { rank: 'RANK S', title: 'BOSS KALAH TELAK!', cls: 'bg-emerald-500 text-white border-emerald-700' };
    if (pct >= props.passingScore) return { rank: 'RANK A', title: 'MISI TUNTAS!', cls: 'bg-sky-500 text-white border-sky-700' };
    return { rank: 'RANK B', title: 'AYO COBA LAGI!', cls: 'bg-amber-400 text-slate-900 border-amber-600' };
});

const selectAssessmentType = (key) => {
    if (isAttacking.value || isSubmitting.value) return;
    clearAttackTimers();
    emit('play-tone', 'click');
    activeType.value = key;
    currentIndex.value = 0;
    answers.value = {};
    resultData.value = null;
    submitError.value = '';
    showReviewList.value = false;
    bossMood.value = 'idle';
    bossHpPercent.value = 100;
    isAttacking.value = false;
    attackBeamActive.value = false;
    damagePopup.value = null;
    showConfetti.value = false;
};

const triggerEnergyBurst = () => {
    energyBurst.value = false;
    requestAnimationFrame(() => {
        energyBurst.value = true;
        setTimeout(() => {
            energyBurst.value = false;
        }, 650);
    });
};

const selectOption = (qId, optIdx) => {
    emit('play-tone', 'pop');
    triggerEnergyBurst();
    answers.value = { ...answers.value, [qId]: optIdx };
};

const updateShortAnswer = (qId, val) => {
    answers.value = { ...answers.value, [qId]: val };
};

const quickPickShort = (qId, val) => {
    emit('play-tone', 'pop');
    triggerEnergyBurst();
    answers.value = { ...answers.value, [qId]: val };
};

const prevQuestion = () => {
    if (currentIndex.value > 0) {
        emit('play-tone', 'click');
        slideDir.value = 'prev';
        currentIndex.value -= 1;
    }
};

const nextQuestion = () => {
    if (currentIndex.value < currentQuestions.value.length - 1) {
        emit('play-tone', 'click');
        slideDir.value = 'next';
        currentIndex.value += 1;
    }
};

const submitAssessment = async () => {
    if (isSubmitting.value || isAttacking.value) return;
    submitError.value = '';
    isSubmitting.value = true;
    try {
        const data = await api.submitQuiz(props.moduleSlug, {
            assessment_type: activeType.value,
            answers: answers.value,
        });
        isSubmitting.value = false;

        const scorePct = Math.round(Number(data?.attempt?.percentage || 0));
        const remainingHp = Math.max(0, 100 - scorePct);
        const passed = Boolean(data?.attempt?.is_passed);
        const reduceMotion = typeof window !== 'undefined'
            && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

        const finalizeResult = () => {
            isAttacking.value = false;
            attackBeamActive.value = false;
            damagePopup.value = null;
            resultData.value = data;
            showReviewList.value = false;
            bossMood.value = passed ? 'dizzy' : 'idle';
            if (passed) {
                showConfetti.value = true;
                const confettiTimer = setTimeout(() => {
                    showConfetti.value = false;
                }, 2500);
                attackTimers.push(confettiTimer);
            }
            emit('play-tone', passed ? 'win' : 'wrong');
            emit('submitted', data);
        };

        if (reduceMotion) {
            bossHpPercent.value = remainingHp;
            finalizeResult();
            return;
        }

        clearAttackTimers();
        isAttacking.value = true;
        attackBeamActive.value = true;
        emit('play-tone', 'hit');

        attackTimers.push(setTimeout(() => {
            bossMood.value = scorePct > 0 ? 'hit' : 'idle';
            bossHpPercent.value = remainingHp;
            damagePopup.value = {
                text: scorePct > 0 ? `-${scorePct} HP!` : 'MELESET! 0 HP',
                critical: passed,
                zero: scorePct === 0,
            };
        }, 220));

        attackTimers.push(setTimeout(() => {
            bossMood.value = passed ? 'dizzy' : 'idle';
        }, 820));

        attackTimers.push(setTimeout(finalizeResult, 1300));
    } catch (error) {
        submitError.value = error.message || 'Gagal mengirim jawaban. Coba lagi.';
        emit('play-tone', 'wrong');
        isSubmitting.value = false;
        isAttacking.value = false;
    }
};

const restartAssessment = () => {
    clearAttackTimers();
    emit('play-tone', 'click');
    currentIndex.value = 0;
    answers.value = {};
    resultData.value = null;
    submitError.value = '';
    showReviewList.value = false;
    bossMood.value = 'idle';
    bossHpPercent.value = 100;
    isAttacking.value = false;
    attackBeamActive.value = false;
    damagePopup.value = null;
    showConfetti.value = false;
};
</script>

<template>
    <div class="space-y-4">
        <ConfettiBurst :active="showConfetti" />

        <!-- Cheerful Boss Arena Mode Tabs -->
        <div class="flex flex-wrap gap-2">
            <button
                v-for="tab in ASSESSMENT_TABS"
                :key="tab.key"
                type="button"
                @click="selectAssessmentType(tab.key)"
                :class="[
                    'px-4 py-2 rounded-2xl text-xs font-black border-2 border-b-4 active:border-b-2 active:translate-y-0.5 transition cursor-pointer min-h-[40px]',
                    activeType === tab.key
                        ? 'bg-rose-500 text-white border-rose-700'
                        : 'bg-white text-slate-700 border-sky-200 hover:border-rose-300'
                ]"
            >
                {{ tab.label }}
                <span class="ml-1 opacity-75 font-bold">({{ tab.hint }})</span>
            </button>
        </div>

        <!-- Victory / Result Celebration Card -->
        <div v-if="resultData" class="result-pop rounded-3xl bg-white border-2 border-sky-200 shadow-[0_6px_0_0_#BAE6FD] p-5 sm:p-6 space-y-5">
            <div class="flex flex-col items-center text-center space-y-2.5">
                <LogicMascot
                    :variant="resultData.attempt.is_passed ? 'kibo' : 'boss'"
                    :mood="resultData.attempt.is_passed ? 'happy' : 'idle'"
                    size-class="w-24 h-24"
                />
                <span
                    v-if="rankBadge"
                    :class="['inline-block px-4 py-1.5 rounded-2xl border-2 text-xs font-black tracking-wider', rankBadge.cls]"
                >
                    {{ rankBadge.rank }} • {{ rankBadge.title }}
                </span>
                <h3 class="font-gamedisplay text-xl sm:text-2xl font-bold text-slate-900">{{ currentTabMeta?.label }}</h3>
                <p class="text-xs font-bold text-slate-500">Syarat Lulus: {{ passingScore }} • Progres otomatis tersimpan</p>

                <!-- Real Boss HP Remaining Based on Actual Correct Score -->
                <div class="w-full max-w-md pt-1 space-y-1">
                    <div class="flex items-center justify-between text-[11px] font-black">
                        <span class="text-rose-700">Sisa HP Prof. Konslet</span>
                        <span class="font-gamemono text-rose-700">{{ resultBossHpPercent }}% (Damage: {{ Math.round(Number(resultData.attempt.percentage || 0)) }}%)</span>
                    </div>
                    <div class="w-full h-3 bg-rose-100 border border-rose-200 rounded-full overflow-hidden p-0.5">
                        <div
                            class="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-500"
                            :style="{ width: `${resultBossHpPercent}%` }"
                        ></div>
                    </div>
                </div>
            </div>

            <div class="grid grid-cols-3 gap-3">
                <div class="rounded-2xl bg-sky-50 border-2 border-sky-200 p-3.5 text-center">
                    <div :class="['text-2xl font-black', resultData.attempt.is_passed ? 'text-emerald-600' : 'text-amber-600']">
                        {{ resultData.attempt.percentage }}
                    </div>
                    <div class="text-[11px] font-bold text-slate-500 mt-0.5">Skor Akhir</div>
                </div>
                <div class="rounded-2xl bg-sky-50 border-2 border-sky-200 p-3.5 text-center">
                    <div class="text-2xl font-black text-slate-800">
                        {{ resultData.attempt.mc_correct }}/{{ resultData.attempt.mc_total }}
                    </div>
                    <div class="text-[11px] font-bold text-slate-500 mt-0.5">Pilihan Ganda</div>
                </div>
                <div class="rounded-2xl bg-sky-50 border-2 border-sky-200 p-3.5 text-center">
                    <div class="text-2xl font-black text-slate-800">
                        {{ resultData.attempt.short_correct }}/{{ resultData.attempt.short_total }}
                    </div>
                    <div class="text-[11px] font-bold text-slate-500 mt-0.5">Isian</div>
                </div>
            </div>

            <div class="flex flex-wrap items-center justify-center gap-2.5">
                <button
                    type="button"
                    @click="emit('play-tone', 'click'); showReviewList = !showReviewList"
                    class="px-4 py-2.5 rounded-2xl border-2 border-slate-300 border-b-4 active:border-b-2 active:translate-y-0.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-black cursor-pointer min-h-[44px]"
                >
                    {{ showReviewList ? 'Tutup Pembahasan' : `Lihat Pembahasan (${resultData.review.length})` }}
                </button>
                <button
                    type="button"
                    @click="emit('go-lab')"
                    class="px-4 py-2.5 rounded-2xl border-2 border-sky-300 border-b-4 active:border-b-2 active:translate-y-0.5 bg-sky-100 hover:bg-sky-200 text-sky-900 text-xs font-black cursor-pointer min-h-[44px]"
                >
                    Kembali ke Peta
                </button>
                <button
                    type="button"
                    @click="restartAssessment"
                    class="px-5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 border-2 border-emerald-700 border-b-4 active:border-b-2 active:translate-y-0.5 text-white text-xs font-black cursor-pointer min-h-[44px]"
                >
                    Main Lagi
                </button>
            </div>

            <div v-if="showReviewList" class="space-y-2.5 pt-3 border-t-2 border-sky-100">
                <div
                    v-for="(item, idx) in resultData.review"
                    :key="item.question_id"
                    :class="[
                        'rounded-2xl border-2 p-3.5 text-xs space-y-1',
                        item.is_correct ? 'border-emerald-300 bg-emerald-50' : 'border-rose-300 bg-rose-50'
                    ]"
                >
                    <div class="flex items-center justify-between gap-2">
                        <span class="font-black text-slate-500">Ronde {{ idx + 1 }}</span>
                        <span :class="['font-black', item.is_correct ? 'text-emerald-700' : 'text-rose-700']">
                            {{ item.is_correct ? 'BENAR' : 'SALAH' }} ({{ item.points_earned }}/{{ item.points_max }})
                        </span>
                    </div>
                    <p class="font-bold text-slate-900">{{ item.question_text }}</p>
                    <p class="text-slate-700">
                        Jawaban: <strong>{{ item.user_answer_display }}</strong> • Kunci: <strong class="text-emerald-700">{{ item.correct_answer_display }}</strong>
                    </p>
                    <p v-if="item.explanation" class="text-slate-600">{{ item.explanation }}</p>
                </div>
            </div>
        </div>

        <!-- Active Playful Boss Arena -->
        <div v-else-if="currentQuestion" class="rounded-3xl bg-white border-2 border-sky-200 shadow-[0_6px_0_0_#BAE6FD] p-4 sm:p-6 space-y-4">
            <!-- Prof. Konslet Boss Bar + Attack Energy Charge -->
            <div
                :class="[
                    'relative overflow-hidden rounded-2xl border-2 p-3.5 flex items-center gap-3.5 transition-all duration-200',
                    bossMood === 'hit'
                        ? 'bg-rose-100 border-rose-400 ring-4 ring-rose-300/60 arena-flash'
                        : 'bg-gradient-to-r from-rose-50 to-amber-50 border-rose-200'
                ]"
            >
                <!-- Animated Attack Beam Sweeping Toward Boss -->
                <div
                    v-if="attackBeamActive"
                    class="pointer-events-none absolute inset-y-0 left-0 right-0 z-10 overflow-hidden"
                    aria-hidden="true"
                >
                    <div class="attack-beam h-full w-28 bg-gradient-to-r from-transparent via-sky-400/55 to-amber-300/75 blur-[1px]"></div>
                </div>

                <div class="relative w-16 h-16 rounded-2xl bg-white border-2 border-rose-200 flex items-center justify-center shrink-0 z-20">
                    <LogicMascot variant="boss" :mood="bossMood" size-class="w-14 h-14" />
                    <span
                        v-if="damagePopup"
                        :class="[
                            'damage-float pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-full border-2 text-[11px] font-black shadow-md z-30',
                            damagePopup.zero
                                ? 'bg-slate-100 border-slate-400 text-slate-700'
                                : damagePopup.critical
                                    ? 'bg-amber-300 border-rose-600 text-rose-900'
                                    : 'bg-rose-500 border-rose-800 text-white'
                        ]"
                    >
                        {{ damagePopup.text }}
                    </span>
                </div>
                <div class="relative z-20 flex-1 min-w-0 space-y-2">
                    <div class="space-y-1">
                        <div class="flex items-center justify-between text-xs">
                            <span class="font-gamedisplay font-bold text-rose-700 tracking-wide">PROF. KONSLET</span>
                            <span class="font-gamemono px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">HP {{ bossHpPercent }}%</span>
                        </div>
                        <div class="w-full h-2.5 bg-white border border-rose-200 rounded-full overflow-hidden p-0.5">
                            <div
                                class="h-full rounded-full bg-gradient-to-r from-rose-500 to-orange-400 transition-all duration-700 ease-out"
                                :style="{ width: `${bossHpPercent}%` }"
                            ></div>
                        </div>
                    </div>
                    <div class="relative space-y-1">
                        <div class="flex items-center justify-between text-[11px]">
                            <span class="font-extrabold text-sky-800">
                                {{ isAttacking ? 'Melepaskan Serangan Logika!' : 'Energi Seranganmu (Siap di Soal Akhir)' }}
                            </span>
                            <div class="flex items-center gap-1.5">
                                <span v-if="energyBurst" class="energy-float text-[10px] font-black text-emerald-700 bg-emerald-100 border border-emerald-300 px-1.5 py-0.5 rounded-full">
                                    +ENERGI!
                                </span>
                                <span class="font-gamemono font-bold text-sky-800">{{ attackChargePercent }}%</span>
                            </div>
                        </div>
                        <div class="w-full h-2.5 bg-white border border-sky-200 rounded-full overflow-hidden p-0.5">
                            <div
                                class="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-300"
                                :style="{ width: `${attackChargePercent}%` }"
                            ></div>
                        </div>
                    </div>
                </div>
            </div>

            <Transition :name="slideDir === 'next' ? 'q-next' : 'q-prev'" mode="out-in">
                <div :key="currentQuestion.id" class="space-y-4">
                    <!-- Round & Attack Status -->
                    <div class="flex items-center justify-between gap-2 flex-wrap">
                        <div class="flex items-center gap-2">
                            <span class="px-3 py-1 rounded-xl bg-sky-100 border border-sky-300 text-sky-900 text-xs font-black">
                                RONDE {{ currentIndex + 1 }}/{{ currentQuestions.length }}
                            </span>
                            <span :class="[
                                'px-2.5 py-1 rounded-xl text-[11px] font-black border',
                                currentQuestion.question_type === 'MULTIPLE_CHOICE'
                                    ? 'bg-violet-100 text-violet-800 border-violet-300'
                                    : 'bg-amber-100 text-amber-800 border-amber-300'
                            ]">
                                {{ currentQuestion.question_type === 'MULTIPLE_CHOICE' ? 'Pilihan Ganda' : 'Isian Singkat' }}
                            </span>
                        </div>
                        <span class="text-xs font-extrabold text-slate-600">
                            Siap Serang: <strong class="text-emerald-600">{{ answeredCount }}/{{ currentQuestions.length }}</strong>
                        </span>
                    </div>

                    <!-- Question Box + Gate Badge -->
                    <div class="rounded-2xl bg-[#F0F9FF] border-2 border-sky-200 p-4 flex flex-col sm:flex-row sm:items-center gap-3.5">
                        <div
                            v-if="detectedGateHint"
                            :class="[
                                'shrink-0 flex items-center gap-2 self-start sm:self-center rounded-xl border-2 px-3 py-2',
                                GATE_STYLES[detectedGateHint]?.soft || 'bg-white border-sky-300 text-sky-800'
                            ]"
                        >
                            <GateIcon :gate="detectedGateHint" size-class="w-6 h-4" />
                            <span class="text-xs font-black tracking-wider">{{ detectedGateHint }}</span>
                        </div>
                        <h3 class="text-sm sm:text-base font-extrabold text-slate-900 leading-relaxed">
                            {{ currentQuestion.question_text }}
                        </h3>
                    </div>

                    <!-- Colorful Tactile Options -->
                    <div v-if="currentQuestion.question_type === 'MULTIPLE_CHOICE'" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                            v-for="(opt, optIdx) in currentQuestion.options"
                            :key="optIdx"
                            type="button"
                            @click="selectOption(currentQuestion.id, optIdx)"
                            :class="[
                                'w-full text-left px-3.5 py-3 rounded-2xl border-2 border-b-4 active:border-b-2 active:translate-y-0.5 text-xs sm:text-sm flex items-center gap-3 transition cursor-pointer min-h-[54px]',
                                Number(answers[currentQuestion.id]) === optIdx
                                    ? 'border-emerald-500 bg-emerald-50 text-emerald-950 font-black ring-4 ring-emerald-200'
                                    : 'border-sky-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/40 font-bold'
                            ]"
                        >
                            <span :class="[
                                'w-8 h-8 rounded-xl border-b-2 text-xs font-black flex items-center justify-center shrink-0',
                                Number(answers[currentQuestion.id]) === optIdx
                                    ? 'bg-emerald-500 text-white border-emerald-700'
                                    : OPTION_BADGES[optIdx % 4]
                            ]">
                                {{ ['A', 'B', 'C', 'D'][optIdx] || optIdx + 1 }}
                            </span>
                            <span>{{ opt }}</span>
                        </button>
                    </div>

                    <!-- Short Answer + Binary Arcade Quick-Tap -->
                    <div v-else class="space-y-3">
                        <div v-if="isBinaryShortQuestion" class="grid grid-cols-2 gap-3">
                            <button
                                v-for="bit in ['0', '1']"
                                :key="bit"
                                type="button"
                                @click="quickPickShort(currentQuestion.id, bit)"
                                :class="[
                                    'py-3 rounded-2xl border-2 border-b-4 active:border-b-2 active:translate-y-0.5 text-base font-black transition cursor-pointer min-h-[52px]',
                                    String(answers[currentQuestion.id] ?? '').trim() === bit
                                        ? 'border-emerald-600 bg-emerald-500 text-white'
                                        : 'border-sky-200 bg-white text-slate-800 hover:border-sky-400'
                                ]"
                            >
                                {{ bit === '0' ? '0 (OFF)' : '1 (ON)' }}
                            </button>
                        </div>
                        <input
                            type="text"
                            :value="answers[currentQuestion.id] ?? ''"
                            @input="updateShortAnswer(currentQuestion.id, $event.target.value)"
                            placeholder="Ketik jawaban singkat..."
                            class="w-full rounded-2xl border-2 border-sky-200 bg-[#F8FAFC] px-4 py-3 text-sm font-bold text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:ring-sky-500 min-h-[48px]"
                        />
                    </div>
                </div>
            </Transition>

            <div v-if="submitError" class="rounded-2xl bg-rose-50 border-2 border-rose-300 px-4 py-2.5 text-xs text-rose-700 font-bold">
                {{ submitError }}
            </div>

            <!-- Question Number Dots -->
            <div class="flex flex-wrap gap-1.5 pt-2 border-t-2 border-sky-100">
                <button
                    v-for="(q, idx) in currentQuestions"
                    :key="q.id"
                    type="button"
                    @click="emit('play-tone', 'click'); currentIndex = idx"
                    :class="[
                        'w-8 h-8 rounded-xl text-xs font-black border-2 cursor-pointer transition',
                        currentIndex === idx
                            ? 'bg-sky-500 text-white border-sky-700'
                            : answers[q.id] !== undefined && String(answers[q.id]).trim() !== ''
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-400'
                                : 'bg-white text-slate-500 border-slate-200'
                    ]"
                >
                    {{ idx + 1 }}
                </button>
            </div>

            <!-- Prev / Next / Attack Footer -->
            <div class="flex items-center justify-between gap-2 pt-1">
                <button
                    type="button"
                    :disabled="currentIndex === 0"
                    @click="prevQuestion"
                    class="inline-flex items-center gap-1 px-4 py-2.5 rounded-2xl border-2 border-slate-300 border-b-4 active:border-b-2 active:translate-y-0.5 bg-white text-slate-700 text-xs font-black hover:bg-slate-50 disabled:opacity-40 cursor-pointer min-h-[44px]"
                >
                    <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
                    </svg>
                    <span>Mundur</span>
                </button>
                <div class="flex items-center gap-2">
                    <button
                        v-if="currentIndex < currentQuestions.length - 1"
                        type="button"
                        @click="nextQuestion"
                        class="inline-flex items-center gap-1 px-4 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-400 border-2 border-sky-700 border-b-4 active:border-b-2 active:translate-y-0.5 text-white text-xs font-black cursor-pointer transition min-h-[44px]"
                    >
                        <span>Lanjut</span>
                        <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
                        </svg>
                    </button>
                    <button
                        v-else
                        type="button"
                        :disabled="isSubmitting || isAttacking"
                        @click="submitAssessment"
                        class="font-gamedisplay px-5 py-2.5 rounded-2xl bg-rose-500 hover:bg-rose-400 border-2 border-rose-700 border-b-4 active:border-b-2 active:translate-y-0.5 text-white text-xs sm:text-sm font-bold disabled:opacity-50 cursor-pointer transition min-h-[44px]"
                    >
                        {{ isAttacking ? 'Menyerang Boss...' : isSubmitting ? 'Menilai...' : 'SERANG BOSS!' }}
                    </button>
                </div>
            </div>
        </div>

        <!-- Last Attempt Strip -->
        <div v-if="attempts.length > 0" class="rounded-2xl border-2 border-sky-200 bg-white px-4 py-3 flex items-center justify-between gap-2 flex-wrap text-xs">
            <span class="font-extrabold text-slate-600">Rekor Terakhir ({{ attempts[0].assessment_type }}):</span>
            <div class="flex items-center gap-2">
                <span class="font-black text-slate-900">{{ attempts[0].percentage }}</span>
                <span :class="[
                    'px-2.5 py-0.5 rounded-full font-black border',
                    attempts[0].is_passed ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-amber-100 text-amber-800 border-amber-300'
                ]">
                    {{ attempts[0].is_passed ? 'Tuntas' : 'Belum Tuntas' }}
                </span>
            </div>
        </div>
    </div>
</template>

<style scoped>
.q-next-enter-active,
.q-next-leave-active,
.q-prev-enter-active,
.q-prev-leave-active {
    transition: opacity 0.2s cubic-bezier(0.22, 1, 0.36, 1), transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}

.q-next-enter-from {
    opacity: 0;
    transform: translateX(18px);
}

.q-next-leave-to {
    opacity: 0;
    transform: translateX(-18px);
}

.q-prev-enter-from {
    opacity: 0;
    transform: translateX(-18px);
}

.q-prev-leave-to {
    opacity: 0;
    transform: translateX(18px);
}

.energy-float {
    animation: energyPop 0.6s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

@keyframes energyPop {
    0% {
        opacity: 0;
        transform: translateY(4px) scale(0.8);
    }
    40% {
        opacity: 1;
        transform: translateY(-3px) scale(1.1);
    }
    100% {
        opacity: 0;
        transform: translateY(-8px) scale(0.95);
    }
}

.result-pop {
    animation: resultPop 0.36s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes resultPop {
    0% {
        opacity: 0;
        transform: scale(0.94) translateY(8px);
    }
    100% {
        opacity: 1;
        transform: scale(1) translateY(0);
    }
}

.attack-beam {
    animation: attackBeamSweep 0.36s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

@keyframes attackBeamSweep {
    0% {
        transform: translateX(340%);
        opacity: 0.2;
    }
    50% {
        opacity: 1;
    }
    100% {
        transform: translateX(-40%);
        opacity: 0;
    }
}

.damage-float {
    animation: damageFloat 0.95s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

@keyframes damageFloat {
    0% {
        opacity: 0;
        transform: translate(-50%, 8px) scale(0.75);
    }
    25% {
        opacity: 1;
        transform: translate(-50%, -4px) scale(1.12);
    }
    80% {
        opacity: 1;
        transform: translate(-50%, -10px) scale(1);
    }
    100% {
        opacity: 0.9;
        transform: translate(-50%, -12px) scale(0.98);
    }
}

.arena-flash {
    animation: arenaFlash 0.35s ease-out;
}

@keyframes arenaFlash {
    0% { filter: brightness(1.12); }
    100% { filter: brightness(1); }
}

@media (prefers-reduced-motion: reduce) {
    .q-next-enter-active,
    .q-next-leave-active,
    .q-prev-enter-active,
    .q-prev-leave-active,
    .energy-float,
    .result-pop,
    .attack-beam,
    .damage-float,
    .arena-flash {
        animation: none;
        transition: opacity 0.1s linear;
    }
}
</style>
