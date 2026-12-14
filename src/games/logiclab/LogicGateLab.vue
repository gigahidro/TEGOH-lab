<script setup>
import { ref, computed, onUnmounted } from 'vue';
import GateIcon from '@/games/logiclab/GateIcon.vue';
import LogicMascot from '@/games/logiclab/LogicMascot.vue';
import { GATE_STYLES } from '@/games/logiclab/gatePalette';

const props = defineProps({
    exploredGates: {
        type: Array,
        default: () => ['AND'],
    },
});

const emit = defineEmits(['gate-explored', 'play-tone', 'start-missions']);

const GATES_INFO = {
    AND: {
        formula: 'A · B',
        inputs: 2,
        shortRule: 'Lampu menyala hanya jika Saklar A DAN B ON!',
        eval: (a, b) => a & b,
    },
    OR: {
        formula: 'A + B',
        inputs: 2,
        shortRule: 'Lampu menyala jika A ATAU B (atau keduanya) ON!',
        eval: (a, b) => a | b,
    },
    NOT: {
        formula: "A'",
        inputs: 1,
        shortRule: 'Kebalikan! Saat A mati (0), lampu malah menyala (1)!',
        eval: (a) => (a === 1 ? 0 : 1),
    },
    NAND: {
        formula: "(A · B)'",
        inputs: 2,
        shortRule: 'Kebalikan AND: padam hanya saat A=1 dan B=1!',
        eval: (a, b) => ((a & b) === 1 ? 0 : 1),
    },
    XOR: {
        formula: 'A ⊕ B',
        inputs: 2,
        shortRule: 'Menyala hanya jika kedua saklar posisinya BERBEDA!',
        eval: (a, b) => a ^ b,
    },
};

const gateKeys = Object.keys(GATES_INFO);
const activeGate = ref('AND');
const inputA = ref(0);
const inputB = ref(0);
const pulseTimer = ref(null);
const pulseStep = ref(0);

const currentInfo = computed(() => GATES_INFO[activeGate.value]);
const outputY = computed(() => currentInfo.value.eval(inputA.value, inputB.value));
const activeStyle = computed(() => GATE_STYLES[activeGate.value]);

const kiboBubble = computed(() => {
    if (outputY.value === 1) {
        return `${activeGate.value} menghasilkan 1 (ON)! Arus mengalir ke lampu!`;
    }
    return currentInfo.value.shortRule;
});

const truthRows = computed(() => {
    const info = currentInfo.value;
    if (info.inputs === 1) {
        return [0, 1].map((a) => ({
            a,
            b: null,
            y: info.eval(a),
            active: a === inputA.value,
        }));
    }
    return [
        [0, 0],
        [0, 1],
        [1, 0],
        [1, 1],
    ].map(([a, b]) => ({
        a,
        b,
        y: info.eval(a, b),
        active: a === inputA.value && b === inputB.value,
    }));
});

const selectGate = (gate) => {
    emit('play-tone', 'pop');
    activeGate.value = gate;
    emit('gate-explored', gate);
};

const toggleInput = (which) => {
    emit('play-tone', 'switch');
    if (which === 'A') {
        inputA.value = inputA.value === 1 ? 0 : 1;
    } else {
        inputB.value = inputB.value === 1 ? 0 : 1;
    }
};

const stopPulse = () => {
    if (pulseTimer.value) {
        clearInterval(pulseTimer.value);
        pulseTimer.value = null;
    }
};

const toggleAutoPulse = () => {
    if (pulseTimer.value) {
        emit('play-tone', 'click');
        stopPulse();
        return;
    }
    emit('play-tone', 'pop');
    pulseStep.value = 0;

    const runStep = () => {
        emit('play-tone', 'tick');
        if (currentInfo.value.inputs === 1) {
            inputA.value = pulseStep.value % 2;
        } else {
            const combos = [
                [0, 0],
                [0, 1],
                [1, 0],
                [1, 1],
            ];
            const [a, b] = combos[pulseStep.value % 4];
            inputA.value = a;
            inputB.value = b;
        }
        pulseStep.value += 1;
    };

    runStep();
    pulseTimer.value = setInterval(runStep, 1000);
};

onUnmounted(() => {
    stopPulse();
});
</script>

<template>
    <div class="space-y-4">
        <!-- Colorful Toy Gate Selector Bar -->
        <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap gap-2">
                <button
                    v-for="gate in gateKeys"
                    :key="gate"
                    type="button"
                    @click="selectGate(gate)"
                    :class="[
                        'px-3.5 py-2 rounded-2xl text-xs font-black border-2 border-b-4 active:border-b-2 active:translate-y-0.5 transition cursor-pointer flex items-center gap-2 min-h-[42px]',
                        activeGate === gate
                            ? GATE_STYLES[gate].chip
                            : 'bg-white text-slate-700 border-sky-200 hover:border-sky-400'
                    ]"
                >
                    <GateIcon :gate="gate" size-class="w-5 h-3.5" />
                    <span>{{ gate }}</span>
                    <span
                        v-if="exploredGates.includes(gate)"
                        :class="['w-2 h-2 rounded-full', activeGate === gate ? 'bg-white' : 'bg-emerald-500']"
                    ></span>
                </button>
            </div>

            <button
                type="button"
                @click="toggleAutoPulse"
                :class="[
                    'px-4 py-2 rounded-2xl text-xs font-black border-2 border-b-4 active:border-b-2 active:translate-y-0.5 transition cursor-pointer min-h-[42px]',
                    pulseTimer
                        ? 'bg-rose-500 text-white border-rose-700'
                        : 'bg-amber-300 text-slate-900 border-amber-500 hover:bg-amber-200'
                ]"
            >
                {{ pulseTimer ? 'Berhenti ■' : 'Auto-Uji ▶' }}
            </button>
        </div>

        <!-- Bright Interactive Workbench + Truth Table -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div class="lg:col-span-8 rounded-3xl bg-white border-2 border-sky-200 shadow-[0_6px_0_0_#BAE6FD] p-4 sm:p-5 flex flex-col justify-between gap-3.5">
                <!-- Kibo Mini Helper Strip -->
                <div class="flex items-center justify-between gap-3 flex-wrap">
                    <div class="flex items-center gap-2.5 min-w-0">
                        <LogicMascot variant="kibo" :mood="outputY === 1 ? 'happy' : 'idle'" :powered="outputY === 1" size-class="w-11 h-11 shrink-0" />
                        <div class="rounded-2xl bg-sky-50 border-2 border-sky-200 px-3 py-1.5 text-xs font-bold text-slate-700">
                            <span :class="['font-gamemono inline-block px-2 py-0.5 rounded-lg text-[10px] font-extrabold mr-1.5 border', activeStyle.soft]">
                                {{ activeGate }} • {{ currentInfo.formula }}
                            </span>
                            <span>{{ kiboBubble }}</span>
                        </div>
                    </div>
                    <span :class="[
                        'font-gamemono px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 shrink-0',
                        outputY === 1 ? 'bg-emerald-100 text-emerald-800 border-emerald-400' : 'bg-slate-100 text-slate-500 border-slate-300'
                    ]">
                        Output Y = {{ outputY }}
                    </span>
                </div>

                <!-- Bright Blueprint Circuit Canvas -->
                <div class="relative rounded-2xl bg-[#F0F9FF] border-2 border-sky-200 p-2 sm:p-4 overflow-hidden">
                    <svg viewBox="0 0 560 220" class="w-full h-auto block select-none font-gamedisplay" aria-label="Papan Sirkuit Lab">
                        <defs>
                            <pattern id="cheerfulLabGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                                <circle cx="2" cy="2" r="1.5" fill="#bae6fd" />
                            </pattern>
                        </defs>
                        <rect width="560" height="220" fill="url(#cheerfulLabGrid)" rx="12" />

                        <!-- Wires + Moving Glowing Signal Orbs -->
                        <path :d="currentInfo.inputs === 1 ? 'M 122 110 L 235 110' : 'M 122 70 L 235 70'" :class="['toy-wire', { 'is-high': inputA === 1 }]" />
                        <path v-if="currentInfo.inputs === 2" d="M 122 150 L 235 150" :class="['toy-wire', { 'is-high': inputB === 1 }]" />
                        <path d="M 334 110 L 434 110" :class="['toy-wire', { 'is-high': outputY === 1 }]" />

                        <circle v-if="inputA === 1" r="5" fill="#fde047" stroke="#047857" stroke-width="2">
                            <animateMotion dur="0.9s" repeatCount="indefinite" :path="currentInfo.inputs === 1 ? 'M 122 110 L 235 110' : 'M 122 70 L 235 70'" />
                        </circle>
                        <circle v-if="currentInfo.inputs === 2 && inputB === 1" r="5" fill="#fde047" stroke="#047857" stroke-width="2">
                            <animateMotion dur="0.9s" begin="0.2s" repeatCount="indefinite" path="M 122 150 L 235 150" />
                        </circle>
                        <circle v-if="outputY === 1" r="5.5" fill="#fde047" stroke="#047857" stroke-width="2">
                            <animateMotion dur="0.8s" repeatCount="indefinite" path="M 334 110 L 434 110" />
                        </circle>

                        <!-- Tactile Switch A -->
                        <g class="cursor-pointer" :transform="currentInfo.inputs === 1 ? 'translate(0, 40)' : 'translate(0, 0)'" @click="toggleInput('A')">
                            <rect x="16" y="42" width="108" height="58" rx="14" :fill="inputA === 1 ? '#10b981' : '#ffffff'" :stroke="inputA === 1 ? '#047857' : '#94a3b8'" stroke-width="3.5" />
                            <text x="70" y="63" text-anchor="middle" font-size="10" font-weight="800" :fill="inputA === 1 ? '#ecfdf5' : '#64748b'">SAKLAR A</text>
                            <text x="70" y="85" text-anchor="middle" font-size="15" font-weight="900" :fill="inputA === 1 ? '#ffffff' : '#334155'">{{ inputA === 1 ? '1 • ON' : '0 • OFF' }}</text>
                        </g>

                        <!-- Tactile Switch B -->
                        <g v-if="currentInfo.inputs === 2" class="cursor-pointer" @click="toggleInput('B')">
                            <rect x="16" y="122" width="108" height="58" rx="14" :fill="inputB === 1 ? '#10b981' : '#ffffff'" :stroke="inputB === 1 ? '#047857' : '#94a3b8'" stroke-width="3.5" />
                            <text x="70" y="143" text-anchor="middle" font-size="10" font-weight="800" :fill="inputB === 1 ? '#ecfdf5' : '#64748b'">SAKLAR B</text>
                            <text x="70" y="165" text-anchor="middle" font-size="15" font-weight="900" :fill="inputB === 1 ? '#ffffff' : '#334155'">{{ inputB === 1 ? '1 • ON' : '0 • OFF' }}</text>
                        </g>

                        <!-- Cheerful Colorful Gate Body -->
                        <g v-if="activeGate === 'AND'">
                            <path d="M 235 56 L 282 56 A 54 54 0 0 1 282 164 L 235 164 Z" :fill="activeStyle.hex" stroke="#065f46" stroke-width="4" />
                            <text x="275" y="116" text-anchor="middle" font-size="15" font-weight="900" fill="#ffffff">AND</text>
                        </g>
                        <g v-else-if="activeGate === 'OR'">
                            <path d="M 230 56 Q 252 110 230 164 Q 290 162 330 110 Q 290 58 230 56 Z" :fill="activeStyle.hex" stroke="#075985" stroke-width="4" />
                            <text x="276" y="116" text-anchor="middle" font-size="15" font-weight="900" fill="#ffffff">OR</text>
                        </g>
                        <g v-else-if="activeGate === 'NOT'">
                            <polygon points="235,60 235,160 315,110" :fill="activeStyle.hex" stroke="#9a3412" stroke-width="4" stroke-linejoin="round" />
                            <circle cx="323" cy="110" r="8" fill="#ffffff" stroke="#9a3412" stroke-width="3.5" />
                            <text x="266" y="115" text-anchor="middle" font-size="14" font-weight="900" fill="#ffffff">NOT</text>
                        </g>
                        <g v-else-if="activeGate === 'NAND'">
                            <path d="M 235 56 L 274 56 A 54 54 0 0 1 274 164 L 235 164 Z" :fill="activeStyle.hex" stroke="#5b21b6" stroke-width="4" />
                            <circle cx="334" cy="110" r="7" fill="#ffffff" stroke="#5b21b6" stroke-width="3.5" />
                            <text x="272" y="116" text-anchor="middle" font-size="14" font-weight="900" fill="#ffffff">NAND</text>
                        </g>
                        <g v-else>
                            <path d="M 222 56 Q 242 110 222 164" fill="none" stroke="#b45309" stroke-width="4.5" stroke-linecap="round" />
                            <path d="M 235 56 Q 256 110 235 164 Q 292 162 330 110 Q 292 58 235 56 Z" :fill="activeStyle.hex" stroke="#b45309" stroke-width="4" />
                            <text x="280" y="116" text-anchor="middle" font-size="15" font-weight="900" fill="#0f172a">XOR</text>
                        </g>

                        <!-- Cheerful Glowing Cartoon Bulb Output -->
                        <g transform="translate(432, 42)">
                            <circle v-if="outputY === 1" cx="56" cy="56" r="50" fill="rgba(250, 204, 21, 0.35)" class="bulb-halo" />
                            <g v-if="outputY === 1" stroke="#f59e0b" stroke-width="4" stroke-linecap="round" class="bulb-rays">
                                <line x1="56" y1="6" x2="56" y2="16" />
                                <line x1="18" y1="22" x2="26" y2="30" />
                                <line x1="94" y1="22" x2="86" y2="30" />
                                <line x1="10" y1="56" x2="20" y2="56" />
                                <line x1="92" y1="56" x2="102" y2="56" />
                            </g>
                            <circle cx="56" cy="56" r="30" :fill="outputY === 1 ? '#fde047' : '#e2e8f0'" :stroke="outputY === 1 ? '#ca8a04' : '#94a3b8'" stroke-width="4" />
                            <rect x="44" y="84" width="24" height="12" rx="4" fill="#64748b" />
                            <text x="56" y="63" text-anchor="middle" font-size="22" font-weight="900" :fill="outputY === 1 ? '#713f12' : '#64748b'">{{ outputY }}</text>
                            <text x="56" y="116" text-anchor="middle" font-size="11" font-weight="800" :fill="outputY === 1 ? '#b45309' : '#64748b'">
                                {{ outputY === 1 ? 'LAMPU ON!' : 'PADAM' }}
                            </text>
                        </g>
                    </svg>
                </div>

                <!-- Chunky Arcade Action Row -->
                <div class="flex items-center justify-between gap-2 flex-wrap">
                    <div class="flex items-center gap-2">
                        <button
                            type="button"
                            @click="toggleInput('A')"
                            :class="[
                                'px-4 py-2.5 rounded-2xl text-xs font-black border-2 border-b-4 active:border-b-2 active:translate-y-0.5 transition cursor-pointer min-h-[44px]',
                                inputA === 1
                                    ? 'bg-emerald-500 text-white border-emerald-700'
                                    : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                            ]"
                        >
                            Saklar A: {{ inputA === 1 ? 'ON (1)' : 'OFF (0)' }}
                        </button>
                        <button
                            v-if="currentInfo.inputs === 2"
                            type="button"
                            @click="toggleInput('B')"
                            :class="[
                                'px-4 py-2.5 rounded-2xl text-xs font-black border-2 border-b-4 active:border-b-2 active:translate-y-0.5 transition cursor-pointer min-h-[44px]',
                                inputB === 1
                                    ? 'bg-emerald-500 text-white border-emerald-700'
                                    : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                            ]"
                        >
                            Saklar B: {{ inputB === 1 ? 'ON (1)' : 'OFF (0)' }}
                        </button>
                    </div>
                    <button
                        type="button"
                        @click="emit('start-missions')"
                        class="px-5 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white border-2 border-sky-700 border-b-4 active:border-b-2 active:translate-y-0.5 text-xs font-black cursor-pointer transition min-h-[44px]"
                    >
                        Mainkan Misi ▶
                    </button>
                </div>
            </div>

            <!-- Bright Truth Table + Von Neumann IPO -->
            <div class="lg:col-span-4 rounded-3xl border-2 border-sky-200 bg-white shadow-[0_6px_0_0_#BAE6FD] p-4 flex flex-col justify-between gap-3">
                <div>
                    <div class="flex items-center justify-between mb-2.5">
                        <h4 class="text-xs font-black uppercase tracking-wider text-slate-700">Tabel Kebenaran</h4>
                        <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-black">LIVE</span>
                    </div>
                    <div class="overflow-hidden rounded-2xl border-2 border-sky-100">
                        <table class="font-gamemono w-full text-xs sm:text-sm text-center border-collapse">
                            <thead>
                                <tr class="bg-sky-50 text-sky-900 border-b-2 border-sky-100">
                                    <th class="py-2 font-black">A</th>
                                    <th v-if="currentInfo.inputs === 2" class="py-2 font-black">B</th>
                                    <th class="py-2 font-black">Y</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr
                                    v-for="(row, rIdx) in truthRows"
                                    :key="rIdx"
                                    :class="[
                                        'border-b border-sky-50 transition',
                                        row.active ? 'bg-emerald-100 text-emerald-900 font-black' : 'text-slate-600 font-semibold'
                                    ]"
                                >
                                    <td class="py-2">{{ row.a }}</td>
                                    <td v-if="currentInfo.inputs === 2" class="py-2">{{ row.b }}</td>
                                    <td class="py-2">{{ row.y }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <div class="rounded-2xl bg-amber-50 border-2 border-amber-200 p-3 text-xs space-y-1.5">
                    <div class="font-black text-amber-800 text-[11px] uppercase">Alur Kerja Komputer (IPO)</div>
                    <div class="flex items-center justify-between text-[11px] font-extrabold text-slate-700">
                        <span class="px-2 py-1 rounded-lg bg-white border border-amber-200">In ({{ inputA }}<template v-if="currentInfo.inputs === 2">,{{ inputB }}</template>)</span>
                        <span class="text-amber-500 font-black">→</span>
                        <span class="px-2 py-1 rounded-lg bg-white border border-amber-200 text-sky-700">ALU ({{ activeGate }})</span>
                        <span class="text-amber-500 font-black">→</span>
                        <span :class="['px-2 py-1 rounded-lg border', outputY === 1 ? 'bg-emerald-500 text-white border-emerald-600' : 'bg-white border-amber-200']">Out ({{ outputY }})</span>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.toy-wire {
    fill: none;
    stroke: #cbd5e1;
    stroke-width: 5.5;
    stroke-linecap: round;
    transition: stroke 0.2s ease;
}

.toy-wire.is-high {
    stroke: #10b981;
    stroke-dasharray: 12 7;
    animation: toyFlow 0.7s linear infinite;
}

@keyframes toyFlow {
    from {
        stroke-dashoffset: 38;
    }
    to {
        stroke-dashoffset: 0;
    }
}

.bulb-halo {
    transform-origin: 56px 56px;
    animation: bulbPulse 1.6s ease-in-out infinite;
}

.bulb-rays {
    transform-origin: 56px 56px;
    animation: raysPulse 1.4s ease-in-out infinite alternate;
}

@keyframes bulbPulse {
    0%, 100% {
        transform: scale(0.95);
        opacity: 0.7;
    }
    50% {
        transform: scale(1.08);
        opacity: 1;
    }
}

@keyframes raysPulse {
    0% {
        transform: scale(0.94);
    }
    100% {
        transform: scale(1.06);
    }
}

@media (prefers-reduced-motion: reduce) {
    .toy-wire.is-high,
    .bulb-halo,
    .bulb-rays {
        animation: none;
    }
}
</style>
