<script setup>
import { ref, computed, watch, onUnmounted } from 'vue';
import GateIcon from '@/games/logiclab/GateIcon.vue';
import LogicMascot from '@/games/logiclab/LogicMascot.vue';
import ConfettiBurst from '@/games/logiclab/ConfettiBurst.vue';
import { GATE_STYLES } from '@/games/logiclab/gatePalette';

const props = defineProps({
    initialLevel: {
        type: Number,
        default: 0,
    },
    completedMissions: {
        type: Array,
        default: () => [],
    },
});

const emit = defineEmits(['mission-completed', 'play-tone', 'go-quiz']);

const evalGate = (gate, a, b = 0) => {
    switch (gate) {
        case 'AND':
            return a & b;
        case 'OR':
            return a | b;
        case 'NOT':
            return a === 1 ? 0 : 1;
        case 'NAND':
            return (a & b) === 1 ? 0 : 1;
        case 'XOR':
            return a ^ b;
        default:
            return 0;
    }
};

const MISSIONS = [
    {
        id: 0,
        code: 'M1',
        name: 'Brankas Emas',
        objectType: 'vault',
        goalText: 'Buka brankas: Kartu (A) DAN PIN (B) harus ON!',
        slots: [{ id: 'G1', xPct: 48.2, yPct: 50, label: 'G1' }],
        tray: ['AND', 'OR', 'XOR', 'NAND'],
        diagramType: 'single2in',
        inputsCount: 2,
        validate: (slots) => slots.G1 === 'AND',
        hint: 'Pakai chip AND supaya kedua syarat harus 1.',
    },
    {
        id: 1,
        code: 'M2',
        name: 'Lampu Taman',
        objectType: 'lamp',
        goalText: 'Nyalakan lampu otomatis saat sensor gelap (A = 0)!',
        slots: [{ id: 'G1', xPct: 48.2, yPct: 50, label: 'G1' }],
        tray: ['NOT', 'AND', 'OR', 'XOR'],
        diagramType: 'single1in',
        inputsCount: 1,
        validate: (slots) => slots.G1 === 'NOT',
        hint: 'Pakai chip pembalik sinyal (NOT).',
    },
    {
        id: 2,
        code: 'M3',
        name: 'Menara Alarm',
        objectType: 'alarm',
        goalText: 'Alarm bunyi jika (A ATAU B) ditekan DAN Master (C) ON!',
        slots: [
            { id: 'G1', xPct: 39.3, yPct: 41.5, label: 'G1' },
            { id: 'G2', xPct: 67.0, yPct: 51.5, label: 'G2' },
        ],
        tray: ['AND', 'OR', 'NOT', 'XOR'],
        diagramType: 'cascade2',
        inputsCount: 3,
        validate: (slots) => slots.G1 === 'OR' && slots.G2 === 'AND',
        hint: 'G1 = OR untuk A/B, lalu G2 = AND dengan Master C.',
    },
    {
        id: 3,
        code: 'M4',
        name: 'Lampu Tangga',
        objectType: 'stair',
        goalText: 'Lampu tangga nyala jika Saklar A ≠ Saklar B!',
        slots: [{ id: 'G1', xPct: 48.2, yPct: 50, label: 'G1' }],
        tray: ['AND', 'OR', 'NAND', 'XOR'],
        diagramType: 'single2in',
        inputsCount: 2,
        validate: (slots) => slots.G1 === 'XOR',
        hint: 'Chip yang menyala saat input berbeda adalah XOR.',
    },
];

const currentLevel = ref(props.initialLevel || 0);
const slotValues = ref({});
const selectedChip = ref(null);
const liveInputs = ref(currentLevel.value === 1 ? { A: 0, B: 0, C: 1 } : { A: 1, B: 1, C: 1 });
const verifyStatus = ref(null); // null | 'testing' | 'success' | 'error'
const feedbackMessage = ref('');
const testStepText = ref('');
const shakeBoard = ref(false);
const showConfetti = ref(false);

const dragState = ref({
    active: false,
    gate: null,
    x: 0,
    y: 0,
    hoverSlotId: null,
});

watch(
    () => props.initialLevel,
    (val) => {
        if (typeof val === 'number' && val >= 0 && val < MISSIONS.length) {
            selectLevel(val);
        }
    }
);

const mission = computed(() => MISSIONS[currentLevel.value]);

const liveSignal = computed(() => {
    const { A, B, C } = liveInputs.value;
    const g1 = slotValues.value.G1;
    const g2 = slotValues.value.G2;

    if (mission.value.diagramType === 'single1in') {
        const y = g1 ? evalGate(g1, A) : 0;
        return { g1Out: y, y };
    }
    if (mission.value.diagramType === 'cascade2') {
        const g1Out = g1 ? evalGate(g1, A, B) : 0;
        const y = g1 && g2 ? evalGate(g2, g1Out, C) : 0;
        return { g1Out, y };
    }
    const y = g1 ? evalGate(g1, A, B) : 0;
    return { g1Out: y, y };
});

const kiboMood = computed(() => {
    if (verifyStatus.value === 'success') return 'happy';
    if (verifyStatus.value === 'error') return 'oops';
    return 'idle';
});

const kiboCoachText = computed(() => {
    if (feedbackMessage.value) return feedbackMessage.value;
    if (selectedChip.value) return `Ketuk soket di papan untuk memasang chip ${selectedChip.value}!`;
    return mission.value.goalText;
});

const toggleLiveInput = (key) => {
    if (verifyStatus.value === 'testing') return;
    emit('play-tone', 'switch');
    liveInputs.value = {
        ...liveInputs.value,
        [key]: liveInputs.value[key] === 1 ? 0 : 1,
    };
};

const selectLevel = (idx) => {
    emit('play-tone', 'click');
    currentLevel.value = idx;
    slotValues.value = {};
    selectedChip.value = null;
    verifyStatus.value = null;
    feedbackMessage.value = '';
    testStepText.value = '';
    shakeBoard.value = false;
    showConfetti.value = false;
    liveInputs.value = idx === 1 ? { A: 0, B: 0, C: 1 } : { A: 1, B: 1, C: 1 };
};

const resetSlots = () => {
    emit('play-tone', 'click');
    slotValues.value = {};
    selectedChip.value = null;
    verifyStatus.value = null;
    feedbackMessage.value = '';
    testStepText.value = '';
    shakeBoard.value = false;
    showConfetti.value = false;
};

const assignGate = (slotId, gate) => {
    emit('play-tone', 'snap');
    slotValues.value = { ...slotValues.value, [slotId]: gate };
    verifyStatus.value = null;
    feedbackMessage.value = '';
    shakeBoard.value = false;
};

const clearSlot = (slotId) => {
    if (!slotValues.value[slotId]) return;
    emit('play-tone', 'click');
    const copy = { ...slotValues.value };
    delete copy[slotId];
    slotValues.value = copy;
    verifyStatus.value = null;
    feedbackMessage.value = '';
};

const onSocketTap = (slotId) => {
    if (selectedChip.value) {
        assignGate(slotId, selectedChip.value);
        selectedChip.value = null;
    } else if (slotValues.value[slotId]) {
        clearSlot(slotId);
    }
};

const findSlotUnderPointer = (clientX, clientY) => {
    const els = document.querySelectorAll('[data-circuit-socket]');
    for (const el of els) {
        const rect = el.getBoundingClientRect();
        if (clientX >= rect.left - 12 && clientX <= rect.right + 12 && clientY >= rect.top - 12 && clientY <= rect.bottom + 12) {
            return el.getAttribute('data-circuit-socket');
        }
    }
    return null;
};

let startPos = { x: 0, y: 0 };
let didMove = false;

const onChipPointerDown = (event, gate) => {
    if (event.button && event.button !== 0) return;
    event.preventDefault();
    emit('play-tone', 'pop');
    startPos = { x: event.clientX, y: event.clientY };
    didMove = false;

    dragState.value = {
        active: true,
        gate,
        x: event.clientX,
        y: event.clientY,
        hoverSlotId: null,
    };

    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerUp);
};

const onWindowPointerMove = (event) => {
    if (!dragState.value.active) return;
    const dx = Math.abs(event.clientX - startPos.x);
    const dy = Math.abs(event.clientY - startPos.y);
    if (dx > 6 || dy > 6) didMove = true;

    dragState.value.x = event.clientX;
    dragState.value.y = event.clientY;
    dragState.value.hoverSlotId = findSlotUnderPointer(event.clientX, event.clientY);
};

const onWindowPointerUp = (event) => {
    window.removeEventListener('pointermove', onWindowPointerMove);
    window.removeEventListener('pointerup', onWindowPointerUp);
    window.removeEventListener('pointercancel', onWindowPointerUp);

    if (!dragState.value.active) return;
    const gate = dragState.value.gate;
    const droppedSlot = findSlotUnderPointer(event.clientX, event.clientY);

    dragState.value = { active: false, gate: null, x: 0, y: 0, hoverSlotId: null };

    if (droppedSlot && didMove) {
        assignGate(droppedSlot, gate);
        selectedChip.value = null;
    } else if (!didMove) {
        selectedChip.value = selectedChip.value === gate ? null : gate;
    }
};

let testTimers = [];
const clearTestTimers = () => {
    testTimers.forEach((t) => clearTimeout(t));
    testTimers = [];
};

const triggerShake = () => {
    shakeBoard.value = false;
    requestAnimationFrame(() => {
        shakeBoard.value = true;
        setTimeout(() => {
            shakeBoard.value = false;
        }, 450);
    });
};

const triggerConfetti = () => {
    showConfetti.value = false;
    requestAnimationFrame(() => {
        showConfetti.value = true;
        setTimeout(() => {
            showConfetti.value = false;
        }, 2300);
    });
};

const verifyMission = () => {
    clearTestTimers();
    const allFilled = mission.value.slots.every((s) => Boolean(slotValues.value[s.id]));
    if (!allFilled) {
        emit('play-tone', 'wrong');
        verifyStatus.value = 'error';
        feedbackMessage.value = 'Pasang chip gerbang ke semua soket kosong dulu ya!';
        triggerShake();
        return;
    }

    verifyStatus.value = 'testing';
    feedbackMessage.value = 'Menguji aliran sinyal...';
    const sampleCombos =
        mission.value.inputsCount === 1
            ? [
                  { A: 0, B: 0, C: 1 },
                  { A: 1, B: 0, C: 1 },
              ]
            : mission.value.inputsCount === 3
                ? [
                      { A: 0, B: 0, C: 1 },
                      { A: 1, B: 0, C: 0 },
                      { A: 1, B: 0, C: 1 },
                  ]
                : [
                      { A: 0, B: 1, C: 1 },
                      { A: 1, B: 0, C: 1 },
                      { A: 1, B: 1, C: 1 },
                  ];

    sampleCombos.forEach((combo, idx) => {
        const t = setTimeout(() => {
            emit('play-tone', 'tick');
            liveInputs.value = { ...combo };
            testStepText.value = `Uji ${idx + 1}/${sampleCombos.length}`;
        }, idx * 260);
        testTimers.push(t);
    });

    const finalTimer = setTimeout(() => {
        testStepText.value = '';
        if (mission.value.validate(slotValues.value)) {
            emit('play-tone', 'win');
            verifyStatus.value = 'success';
            if (mission.value.id === 1) {
                liveInputs.value = { A: 0, B: 0, C: 1 };
            } else if (mission.value.id === 3) {
                liveInputs.value = { A: 1, B: 0, C: 1 };
            } else {
                liveInputs.value = { A: 1, B: 1, C: 1 };
            }
            feedbackMessage.value = 'YEAY! STAGE CLEAR! +100 XP & 3 Bintang';
            triggerConfetti();
            emit('mission-completed', currentLevel.value);
        } else {
            emit('play-tone', 'wrong');
            verifyStatus.value = 'error';
            feedbackMessage.value = `Ups, belum tepat! ${mission.value.hint}`;
            triggerShake();
        }
    }, sampleCombos.length * 260 + 130);
    testTimers.push(finalTimer);
};

const nextMission = () => {
    if (currentLevel.value < MISSIONS.length - 1) {
        selectLevel(currentLevel.value + 1);
    } else {
        emit('go-quiz');
    }
};

onUnmounted(() => {
    clearTestTimers();
    window.removeEventListener('pointermove', onWindowPointerMove);
    window.removeEventListener('pointerup', onWindowPointerUp);
    window.removeEventListener('pointercancel', onWindowPointerUp);
});
</script>

<template>
    <div class="space-y-3.5 select-none">
        <ConfettiBurst :active="showConfetti" />

        <!-- Cheerful Stage Pill Switcher -->
        <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex flex-wrap gap-2">
                <button
                    v-for="(item, idx) in MISSIONS"
                    :key="item.id"
                    type="button"
                    @click="selectLevel(idx)"
                    :class="[
                        'px-3.5 py-2 rounded-2xl text-xs font-black border-2 border-b-4 active:border-b-2 active:translate-y-0.5 transition cursor-pointer flex items-center gap-1.5 min-h-[40px]',
                        currentLevel === idx
                            ? 'bg-sky-500 text-white border-sky-700'
                            : completedMissions.includes(idx)
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-400'
                                : 'bg-white text-slate-700 border-sky-200 hover:border-sky-400'
                    ]"
                >
                    <span>{{ item.code }}</span>
                    <span class="hidden sm:inline font-bold opacity-90">{{ item.name }}</span>
                    <svg
                        v-if="completedMissions.includes(idx)"
                        class="w-3.5 h-3.5"
                        :class="currentLevel === idx ? 'text-amber-200' : 'text-amber-500'"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        aria-hidden="true"
                    >
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                </button>
            </div>

            <button
                type="button"
                @click="resetSlots"
                class="px-3.5 py-2 rounded-2xl border-2 border-slate-300 border-b-4 active:border-b-2 active:translate-y-0.5 bg-white text-slate-700 text-xs font-black hover:bg-slate-50 cursor-pointer min-h-[40px]"
            >
                Ulangi
            </button>
        </div>

        <!-- Main Cheerful Toy Workbench -->
        <div :class="[
            'rounded-3xl bg-white border-2 border-sky-200 shadow-[0_6px_0_0_#BAE6FD] p-3.5 sm:p-5 space-y-3.5',
            { 'animate-shake': shakeBoard }
        ]">
            <!-- Kibo Coach Bubble + Stage Badge -->
            <div class="flex items-center justify-between gap-3 flex-wrap">
                <div class="flex items-center gap-2.5 flex-1 min-w-0">
                    <LogicMascot
                        variant="kibo"
                        :mood="kiboMood"
                        :powered="liveSignal.y === 1 || verifyStatus === 'success'"
                        size-class="w-12 h-12 shrink-0"
                    />
                    <div :class="[
                        'rounded-2xl border-2 px-3.5 py-2 text-xs sm:text-sm font-extrabold flex-1',
                        verifyStatus === 'success'
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                            : verifyStatus === 'error'
                                ? 'bg-rose-50 border-rose-400 text-rose-800'
                                : 'bg-sky-50 border-sky-200 text-slate-800'
                    ]">
                        <span class="inline-block px-2 py-0.5 rounded-lg bg-white border border-sky-200 text-sky-700 text-[10px] font-black mr-2">
                            STAGE {{ currentLevel + 1 }}
                        </span>
                        <span>{{ kiboCoachText }}</span>
                    </div>
                </div>
                <span v-if="testStepText" class="px-3 py-1 rounded-xl bg-amber-100 border border-amber-300 text-xs font-black text-amber-800 animate-pulse">
                    {{ testStepText }}
                </span>
            </div>

            <!-- Interactive Bright Blueprint Circuit Canvas -->
            <div class="relative w-full rounded-2xl bg-[#F0F9FF] border-2 border-sky-200 overflow-hidden">
                <svg viewBox="0 0 560 220" class="w-full h-auto block font-gamedisplay" aria-label="Papan Misi Sirkuit">
                    <defs>
                        <pattern id="cheerfulMissionGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                            <circle cx="2" cy="2" r="1.5" fill="#bae6fd" />
                        </pattern>
                    </defs>
                    <rect width="560" height="220" fill="url(#cheerfulMissionGrid)" />

                    <!-- Single 1-Input Layout (Full continuous trace into G1 center 270,110) -->
                    <template v-if="mission.diagramType === 'single1in'">
                        <path d="M 110 110 L 270 110" :class="['m-wire', { 'is-high': liveInputs.A === 1 }]" />
                        <path d="M 270 110 L 434 110" :class="['m-wire', { 'is-high': liveSignal.y === 1 }]" />
                        <circle v-if="liveInputs.A === 1" r="5" fill="#fde047" stroke="#047857" stroke-width="2">
                            <animateMotion dur="0.9s" repeatCount="indefinite" path="M 110 110 L 270 110" />
                        </circle>
                        <circle v-if="liveSignal.y === 1" r="5.5" fill="#fde047" stroke="#047857" stroke-width="2">
                            <animateMotion dur="0.9s" repeatCount="indefinite" path="M 270 110 L 434 110" />
                        </circle>
                        <circle cx="114" cy="110" r="4.5" :fill="liveInputs.A === 1 ? '#10b981' : '#94a3b8'" />
                        <circle cx="432" cy="110" r="4.5" :fill="liveSignal.y === 1 ? '#10b981' : '#94a3b8'" />

                        <g class="cursor-pointer" @click="toggleLiveInput('A')">
                            <rect
                                x="16" y="82" width="98" height="58" rx="14"
                                :fill="liveInputs.A === 1 ? '#10b981' : '#ffffff'"
                                :stroke="liveInputs.A === 1 ? '#047857' : '#94a3b8'"
                                stroke-width="3.5"
                            />
                            <text x="65" y="103" text-anchor="middle" font-size="10" font-weight="800" :fill="liveInputs.A === 1 ? '#ecfdf5' : '#64748b'">SENSOR A</text>
                            <text x="65" y="125" text-anchor="middle" font-size="12.5" font-weight="900" :fill="liveInputs.A === 1 ? '#ffffff' : '#334155'">
                                {{ liveInputs.A === 1 ? '1 • TERANG' : '0 • GELAP' }}
                            </text>
                        </g>
                    </template>

                    <!-- Cascade 2-Gate Layout (Continuous traces behind G1 at 220,91 & G2 at 375,113) -->
                    <template v-else-if="mission.diagramType === 'cascade2'">
                        <path d="M 104 54 L 160 54 L 160 84 L 220 84" :class="['m-wire', { 'is-high': liveInputs.A === 1 }]" />
                        <path d="M 104 114 L 160 114 L 160 98 L 220 98" :class="['m-wire', { 'is-high': liveInputs.B === 1 }]" />
                        <path d="M 220 91 L 315 91 L 315 106 L 375 106" :class="['m-wire', { 'is-high': liveSignal.g1Out === 1 }]" />
                        <path d="M 104 174 L 315 174 L 315 120 L 375 120" :class="['m-wire', { 'is-high': liveInputs.C === 1 }]" />
                        <path d="M 375 113 L 448 113" :class="['m-wire', { 'is-high': liveSignal.y === 1 }]" />
                        <circle v-if="liveInputs.A === 1" r="4.5" fill="#fde047" stroke="#047857" stroke-width="2">
                            <animateMotion dur="0.9s" repeatCount="indefinite" path="M 104 54 L 160 54 L 160 84 L 220 84" />
                        </circle>
                        <circle v-if="liveInputs.B === 1" r="4.5" fill="#fde047" stroke="#047857" stroke-width="2">
                            <animateMotion dur="0.9s" begin="0.15s" repeatCount="indefinite" path="M 104 114 L 160 114 L 160 98 L 220 98" />
                        </circle>
                        <circle v-if="liveSignal.g1Out === 1" r="4.5" fill="#fde047" stroke="#047857" stroke-width="2">
                            <animateMotion dur="0.85s" repeatCount="indefinite" path="M 220 91 L 315 91 L 315 106 L 375 106" />
                        </circle>
                        <circle v-if="liveInputs.C === 1" r="4.5" fill="#fde047" stroke="#047857" stroke-width="2">
                            <animateMotion dur="1.1s" repeatCount="indefinite" path="M 104 174 L 315 174 L 315 120 L 375 120" />
                        </circle>
                        <circle v-if="liveSignal.y === 1" r="5" fill="#fde047" stroke="#047857" stroke-width="2">
                            <animateMotion dur="0.7s" repeatCount="indefinite" path="M 375 113 L 448 113" />
                        </circle>
                        <circle cx="106" cy="54" r="4" :fill="liveInputs.A === 1 ? '#10b981' : '#94a3b8'" />
                        <circle cx="106" cy="114" r="4" :fill="liveInputs.B === 1 ? '#10b981' : '#94a3b8'" />
                        <circle cx="106" cy="174" r="4" :fill="liveInputs.C === 1 ? '#10b981' : '#94a3b8'" />
                        <circle cx="446" cy="113" r="4" :fill="liveSignal.y === 1 ? '#10b981' : '#94a3b8'" />

                        <g class="cursor-pointer" @click="toggleLiveInput('A')">
                            <rect x="14" y="32" width="92" height="44" rx="12" :fill="liveInputs.A === 1 ? '#10b981' : '#ffffff'" :stroke="liveInputs.A === 1 ? '#047857' : '#94a3b8'" stroke-width="3" />
                            <text x="60" y="50" text-anchor="middle" font-size="10" font-weight="800" :fill="liveInputs.A === 1 ? '#ecfdf5' : '#64748b'">LT 1 (A)</text>
                            <text x="60" y="67" text-anchor="middle" font-size="13" font-weight="900" :fill="liveInputs.A === 1 ? '#ffffff' : '#334155'">{{ liveInputs.A }}</text>
                        </g>
                        <g class="cursor-pointer" @click="toggleLiveInput('B')">
                            <rect x="14" y="92" width="92" height="44" rx="12" :fill="liveInputs.B === 1 ? '#10b981' : '#ffffff'" :stroke="liveInputs.B === 1 ? '#047857' : '#94a3b8'" stroke-width="3" />
                            <text x="60" y="110" text-anchor="middle" font-size="10" font-weight="800" :fill="liveInputs.B === 1 ? '#ecfdf5' : '#64748b'">LT 2 (B)</text>
                            <text x="60" y="127" text-anchor="middle" font-size="13" font-weight="900" :fill="liveInputs.B === 1 ? '#ffffff' : '#334155'">{{ liveInputs.B }}</text>
                        </g>
                        <g class="cursor-pointer" @click="toggleLiveInput('C')">
                            <rect x="14" y="152" width="92" height="44" rx="12" :fill="liveInputs.C === 1 ? '#10b981' : '#ffffff'" :stroke="liveInputs.C === 1 ? '#047857' : '#94a3b8'" stroke-width="3" />
                            <text x="60" y="170" text-anchor="middle" font-size="10" font-weight="800" :fill="liveInputs.C === 1 ? '#ecfdf5' : '#64748b'">MASTER (C)</text>
                            <text x="60" y="187" text-anchor="middle" font-size="13" font-weight="900" :fill="liveInputs.C === 1 ? '#ffffff' : '#334155'">{{ liveInputs.C }}</text>
                        </g>
                    </template>

                    <!-- Single 2-Input Layout (Continuous bent PCB traces into G1 center 270,110) -->
                    <template v-else>
                        <path d="M 112 70 L 188 70 L 188 101 L 270 101" :class="['m-wire', { 'is-high': liveInputs.A === 1 }]" />
                        <path d="M 112 150 L 188 150 L 188 119 L 270 119" :class="['m-wire', { 'is-high': liveInputs.B === 1 }]" />
                        <path d="M 270 110 L 434 110" :class="['m-wire', { 'is-high': liveSignal.y === 1 }]" />
                        <circle v-if="liveInputs.A === 1" r="5" fill="#fde047" stroke="#047857" stroke-width="2">
                            <animateMotion dur="0.95s" repeatCount="indefinite" path="M 112 70 L 188 70 L 188 101 L 270 101" />
                        </circle>
                        <circle v-if="liveInputs.B === 1" r="5" fill="#fde047" stroke="#047857" stroke-width="2">
                            <animateMotion dur="0.95s" begin="0.2s" repeatCount="indefinite" path="M 112 150 L 188 150 L 188 119 L 270 119" />
                        </circle>
                        <circle v-if="liveSignal.y === 1" r="5.5" fill="#fde047" stroke="#047857" stroke-width="2">
                            <animateMotion dur="0.85s" repeatCount="indefinite" path="M 270 110 L 434 110" />
                        </circle>
                        <circle cx="114" cy="70" r="4.5" :fill="liveInputs.A === 1 ? '#10b981' : '#94a3b8'" />
                        <circle cx="114" cy="150" r="4.5" :fill="liveInputs.B === 1 ? '#10b981' : '#94a3b8'" />
                        <circle cx="432" cy="110" r="4.5" :fill="liveSignal.y === 1 ? '#10b981' : '#94a3b8'" />

                        <g class="cursor-pointer" @click="toggleLiveInput('A')">
                            <rect x="16" y="42" width="98" height="58" rx="14" :fill="liveInputs.A === 1 ? '#10b981' : '#ffffff'" :stroke="liveInputs.A === 1 ? '#047857' : '#94a3b8'" stroke-width="3.5" />
                            <text x="65" y="63" text-anchor="middle" font-size="10" font-weight="800" :fill="liveInputs.A === 1 ? '#ecfdf5' : '#64748b'">
                                {{ mission.id === 0 ? 'KARTU (A)' : 'BAWAH (A)' }}
                            </text>
                            <text x="65" y="85" text-anchor="middle" font-size="15" font-weight="900" :fill="liveInputs.A === 1 ? '#ffffff' : '#334155'">
                                {{ liveInputs.A === 1 ? '1 • ON' : '0 • OFF' }}
                            </text>
                        </g>
                        <g class="cursor-pointer" @click="toggleLiveInput('B')">
                            <rect x="16" y="122" width="98" height="58" rx="14" :fill="liveInputs.B === 1 ? '#10b981' : '#ffffff'" :stroke="liveInputs.B === 1 ? '#047857' : '#94a3b8'" stroke-width="3.5" />
                            <text x="65" y="143" text-anchor="middle" font-size="10" font-weight="800" :fill="liveInputs.B === 1 ? '#ecfdf5' : '#64748b'">
                                {{ mission.id === 0 ? 'PIN (B)' : 'ATAS (B)' }}
                            </text>
                            <text x="65" y="165" text-anchor="middle" font-size="15" font-weight="900" :fill="liveInputs.B === 1 ? '#ffffff' : '#334155'">
                                {{ liveInputs.B === 1 ? '1 • ON' : '0 • OFF' }}
                            </text>
                        </g>
                    </template>

                    <!-- Bright Cartoon Animated Target Objects -->
                    <!-- 1. Golden Treasure Vault -->
                    <g v-if="mission.objectType === 'vault'" transform="translate(432, 48)">
                        <rect x="0" y="0" width="114" height="122" rx="18" fill="#fef3c7" :stroke="liveSignal.y === 1 ? '#10b981' : '#f59e0b'" stroke-width="4" />
                        <!-- Treasure Gem revealed when unlocked -->
                        <circle cx="57" cy="48" r="24" :fill="liveSignal.y === 1 ? '#a7f3d0' : '#fde68a'" />
                        <polygon v-if="liveSignal.y === 1" points="57,30 71,44 57,64 43,44" fill="#0ea5e9" stroke="#0369a1" stroke-width="2.5" class="gem-float" />
                        <!-- Sliding Golden Vault Door -->
                        <g :style="{ transform: liveSignal.y === 1 ? 'translateY(-40px) scaleY(0.32)' : 'translateY(0px) scaleY(1)', transformOrigin: '57px 14px', transition: 'transform 0.38s cubic-bezier(0.22, 1, 0.36, 1)' }">
                            <rect x="14" y="14" width="86" height="68" rx="12" fill="#fbbf24" stroke="#b45309" stroke-width="3.5" />
                            <circle cx="57" cy="48" r="16" fill="#fef3c7" stroke="#b45309" stroke-width="3" />
                            <line x1="47" y1="48" x2="67" y2="48" stroke="#92400e" stroke-width="3" stroke-linecap="round" />
                            <line x1="57" y1="38" x2="57" y2="58" stroke="#92400e" stroke-width="3" stroke-linecap="round" />
                        </g>
                        <text x="57" y="106" text-anchor="middle" font-size="11.5" font-weight="900" :fill="liveSignal.y === 1 ? '#047857' : '#92400e'">
                            {{ liveSignal.y === 1 ? 'TERBUKA!' : 'TERKUNCI' }}
                        </text>
                    </g>

                    <!-- 2. Cheerful Glowing Lamp / Stair Light -->
                    <g v-else-if="mission.objectType === 'lamp' || mission.objectType === 'stair'" transform="translate(432, 48)">
                        <rect x="0" y="0" width="114" height="122" rx="18" :fill="liveSignal.y === 1 ? '#fef9c3' : '#ffffff'" :stroke="liveSignal.y === 1 ? '#eab308' : '#94a3b8'" stroke-width="4" />
                        <polygon v-if="liveSignal.y === 1" points="57,44 12,102 102,102" fill="rgba(250, 204, 21, 0.38)" class="beam-pulse" />
                        <circle cx="57" cy="46" r="24" :fill="liveSignal.y === 1 ? '#fde047' : '#e2e8f0'" :stroke="liveSignal.y === 1 ? '#ca8a04' : '#94a3b8'" stroke-width="3.5" />
                        <path d="M 48 46 Q 57 34 66 46" fill="none" :stroke="liveSignal.y === 1 ? '#a16207' : '#64748b'" stroke-width="3" stroke-linecap="round" />
                        <rect x="47" y="69" width="20" height="8" rx="3" fill="#64748b" />
                        <text x="57" y="106" text-anchor="middle" font-size="11.5" font-weight="900" :fill="liveSignal.y === 1 ? '#a16207' : '#64748b'">
                            {{ liveSignal.y === 1 ? 'MENYALA!' : 'PADAM' }}
                        </text>
                    </g>

                    <!-- 3. Bouncy Red Emergency Siren -->
                    <g v-else transform="translate(446, 52)">
                        <circle v-if="liveSignal.y === 1" cx="49" cy="46" r="44" fill="rgba(244, 63, 94, 0.25)" class="animate-ping" />
                        <rect x="0" y="0" width="98" height="114" rx="18" :fill="liveSignal.y === 1 ? '#ffe4e6' : '#ffffff'" :stroke="liveSignal.y === 1 ? '#f43f5e' : '#94a3b8'" stroke-width="4" />
                        <g :class="{ 'siren-rock': liveSignal.y === 1 }">
                            <path d="M 32 64 L 32 42 A 17 17 0 0 1 66 42 L 66 64 Z" :fill="liveSignal.y === 1 ? '#f43f5e' : '#e2e8f0'" :stroke="liveSignal.y === 1 ? '#be123c' : '#94a3b8'" stroke-width="3.5" />
                        </g>
                        <rect x="25" y="64" width="48" height="9" rx="4" fill="#64748b" />
                        <text x="49" y="98" text-anchor="middle" font-size="11.5" font-weight="900" :fill="liveSignal.y === 1 ? '#be123c' : '#64748b'">
                            {{ liveSignal.y === 1 ? 'SIRINE ON!' : 'DIAM' }}
                        </text>
                    </g>
                </svg>

                <!-- Interactive Circuit Sockets with Color-Coded Placed Chip -->
                <div
                    v-for="slot in mission.slots"
                    :key="slot.id"
                    :data-circuit-socket="slot.id"
                    @click="onSocketTap(slot.id)"
                    :style="{ left: `${slot.xPct}%`, top: `${slot.yPct}%` }"
                    :class="[
                        'absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-2xl border-2 px-2 py-1 sm:px-3 sm:py-1.5 min-w-[68px] sm:min-w-[94px] min-h-[48px] sm:min-h-[60px] flex flex-col items-center justify-center text-center cursor-pointer transition shadow-md',
                        slotValues[slot.id]
                            ? GATE_STYLES[slotValues[slot.id]].chip
                            : dragState.hoverSlotId === slot.id
                                ? 'border-emerald-500 bg-emerald-100 text-emerald-800 scale-110 border-solid'
                                : selectedChip
                                    ? 'border-amber-500 bg-amber-100 text-amber-900 border-dashed animate-pulse'
                                    : 'border-sky-400 bg-white/95 text-sky-700 border-dashed hover:border-sky-600'
                    ]"
                >
                    <template v-if="slotValues[slot.id]">
                        <div :key="slotValues[slot.id]" class="chip-snap flex flex-col items-center">
                            <GateIcon :gate="slotValues[slot.id]" size-class="w-6 h-4 sm:w-7 sm:h-5 mb-0.5" />
                            <strong class="font-gamedisplay text-[11px] sm:text-xs font-bold tracking-wide">{{ slotValues[slot.id] }}</strong>
                        </div>
                    </template>
                    <template v-else>
                        <span class="text-[9px] font-black uppercase opacity-75">{{ slot.label }}</span>
                        <strong class="text-[10px] sm:text-xs font-black">PASANG</strong>
                    </template>
                </div>
            </div>

            <!-- Tactile Toy Chip Tray + Verify Arcade Button -->
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div class="flex flex-wrap items-center gap-2">
                    <button
                        v-for="gate in mission.tray"
                        :key="gate"
                        type="button"
                        @pointerdown="onChipPointerDown($event, gate)"
                        :style="{ touchAction: 'none' }"
                        :class="[
                            'px-3.5 py-2 rounded-2xl border-2 text-xs font-black cursor-grab active:cursor-grabbing transition min-h-[48px] flex items-center gap-2 shadow-xs',
                            GATE_STYLES[gate].chip,
                            selectedChip === gate ? 'ring-4 ring-amber-300 scale-105' : ''
                        ]"
                    >
                        <GateIcon :gate="gate" size-class="w-6 h-4 shrink-0" />
                        <span>{{ gate }}</span>
                    </button>
                </div>

                <div class="flex items-center gap-2">
                    <button
                        type="button"
                        :disabled="verifyStatus === 'testing'"
                        @click="verifyMission"
                        class="font-gamedisplay flex-1 sm:flex-none px-5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white border-2 border-emerald-700 border-b-4 active:border-b-2 active:translate-y-0.5 text-xs sm:text-sm font-bold transition cursor-pointer disabled:opacity-60 min-h-[48px]"
                    >
                        {{ verifyStatus === 'testing' ? 'MENGUJI...' : 'UJI SIRKUIT' }}
                    </button>
                    <button
                        v-if="verifyStatus === 'success'"
                        type="button"
                        @click="nextMission"
                        class="font-gamedisplay flex-1 sm:flex-none px-5 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white border-2 border-sky-700 border-b-4 active:border-b-2 active:translate-y-0.5 text-xs sm:text-sm font-bold transition cursor-pointer min-h-[48px]"
                    >
                        {{ currentLevel < MISSIONS.length - 1 ? 'LANJUT STAGE' : 'LAWAN BOSS' }}
                    </button>
                </div>
            </div>

            <div class="text-[11px] font-bold text-slate-500">
                Tips: Seret chip berwarna ke soket (atau ketuk chip lalu ketuk soket). Ketuk saklar A/B untuk mencoba manual!
            </div>
        </div>

        <!-- Floating Drag Ghost -->
        <Teleport to="body">
            <div
                v-if="dragState.active"
                :style="{
                    position: 'fixed',
                    left: `${dragState.x}px`,
                    top: `${dragState.y}px`,
                    transform: 'translate(-50%, -50%) scale(1.12)',
                    pointerEvents: 'none',
                    zIndex: 9999,
                }"
                :class="[
                    'px-4 py-2 rounded-2xl text-sm font-black shadow-2xl border-2 flex items-center gap-2',
                    GATE_STYLES[dragState.gate]?.chip || 'bg-amber-400 text-slate-900'
                ]"
            >
                <GateIcon v-if="dragState.gate" :gate="dragState.gate" size-class="w-6 h-4" />
                <span>{{ dragState.gate }}</span>
            </div>
        </Teleport>
    </div>
</template>

<style scoped>
.m-wire {
    fill: none;
    stroke: #cbd5e1;
    stroke-width: 5.5;
    stroke-linecap: round;
    stroke-linejoin: round;
    transition: stroke 0.2s ease;
}

.m-wire.is-high {
    stroke: #10b981;
    stroke-dasharray: 12 7;
    animation: mFlow 0.7s linear infinite;
}

@keyframes mFlow {
    from {
        stroke-dashoffset: 38;
    }
    to {
        stroke-dashoffset: 0;
    }
}

.animate-shake {
    animation: boardShake 0.42s ease-in-out;
}

@keyframes boardShake {
    0%, 100% { transform: translateX(0); }
    20% { transform: translateX(-7px); }
    40% { transform: translateX(7px); }
    60% { transform: translateX(-5px); }
    80% { transform: translateX(5px); }
}

.chip-snap {
    animation: chipSnap 0.34s cubic-bezier(0.34, 1.56, 0.64, 1);
}

@keyframes chipSnap {
    0% {
        transform: scale(0.55);
        opacity: 0.4;
    }
    70% {
        transform: scale(1.14);
        opacity: 1;
    }
    100% {
        transform: scale(1);
    }
}

.gem-float {
    transform-origin: 57px 47px;
    animation: gemFloat 1.5s ease-in-out infinite alternate;
}

@keyframes gemFloat {
    0% {
        transform: translateY(2px) scale(0.96);
    }
    100% {
        transform: translateY(-3px) scale(1.06);
    }
}

.beam-pulse {
    animation: beamPulse 1.3s ease-in-out infinite alternate;
}

@keyframes beamPulse {
    0% {
        opacity: 0.25;
    }
    100% {
        opacity: 0.55;
    }
}

.siren-rock {
    transform-origin: 49px 64px;
    animation: sirenRock 0.45s ease-in-out infinite alternate;
}

@keyframes sirenRock {
    0% {
        transform: rotate(-5deg);
    }
    100% {
        transform: rotate(5deg);
    }
}

@media (prefers-reduced-motion: reduce) {
    .m-wire.is-high,
    .chip-snap,
    .gem-float,
    .beam-pulse,
    .siren-rock {
        animation: none;
    }
}
</style>
