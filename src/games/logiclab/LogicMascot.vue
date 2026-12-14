<script setup>
defineProps({
    variant: {
        type: String,
        default: 'kibo', // 'kibo' | 'boss'
    },
    mood: {
        type: String,
        default: 'idle', // 'idle' | 'happy' | 'oops' | 'thinking' | 'hit' | 'dizzy'
    },
    sizeClass: {
        type: String,
        default: 'w-20 h-20',
    },
    powered: {
        type: Boolean,
        default: true,
    },
    crowned: {
        type: Boolean,
        default: false,
    },
});
</script>

<template>
    <!-- KIBO: Cheerful Helper Robot Mascot -->
    <svg
        v-if="variant === 'kibo'"
        :class="[sizeClass, mood === 'happy' ? 'animate-bounce' : 'kibo-float']"
        viewBox="0 0 120 120"
        fill="none"
        aria-hidden="true"
    >
        <!-- Soft Ground Shadow -->
        <ellipse cx="60" cy="112" rx="30" ry="5" fill="#bae6fd" opacity="0.7" />
        <!-- Master Golden Crown (Unlocked via XP!) -->
        <path
            v-if="crowned"
            d="M42 26 L45 13 L53 20 L60 10 L67 20 L75 13 L78 26 Z"
            fill="#facc15"
            stroke="#ca8a04"
            stroke-width="2.5"
            stroke-linejoin="round"
        />
        <!-- Antenna -->
        <line x1="60" y1="26" x2="60" y2="14" stroke="#0284c7" stroke-width="5" stroke-linecap="round" />
        <circle
            cx="60"
            cy="11"
            r="7"
            :fill="mood === 'oops' ? '#fb7185' : powered ? '#facc15' : '#94a3b8'"
            stroke="#0369a1"
            stroke-width="3"
        />
        <circle v-if="powered && mood !== 'oops'" cx="60" cy="11" r="12" fill="#fde047" opacity="0.35" />

        <!-- Ears / Headphones -->
        <rect x="13" y="50" width="12" height="24" rx="6" fill="#f59e0b" stroke="#b45309" stroke-width="3" />
        <rect x="95" y="50" width="12" height="24" rx="6" fill="#f59e0b" stroke="#b45309" stroke-width="3" />

        <!-- Body / Legs -->
        <rect x="38" y="88" width="14" height="16" rx="6" fill="#0ea5e9" stroke="#0369a1" stroke-width="3" />
        <rect x="68" y="88" width="14" height="16" rx="6" fill="#0ea5e9" stroke="#0369a1" stroke-width="3" />

        <!-- Cute Hands -->
        <path
            d="M22 72 Q12 66 15 56"
            stroke="#0284c7"
            stroke-width="6"
            stroke-linecap="round"
        />
        <path
            :d="mood === 'happy' ? 'M98 68 Q110 50 106 38' : 'M98 72 Q108 66 105 56'"
            stroke="#0284c7"
            stroke-width="6"
            stroke-linecap="round"
        />

        <!-- Main Head-Body Shell -->
        <rect x="22" y="26" width="76" height="66" rx="22" fill="#ffffff" stroke="#0284c7" stroke-width="4" />
        <rect x="28" y="32" width="64" height="54" rx="17" fill="#e0f2fe" />

        <!-- Face Visor -->
        <rect x="31" y="38" width="58" height="36" rx="13" fill="#0f172a" />

        <!-- Eyes based on Mood -->
        <template v-if="mood === 'happy'">
            <path d="M40 55 Q46 47 52 55" stroke="#34d399" stroke-width="4" stroke-linecap="round" fill="none" />
            <path d="M68 55 Q74 47 80 55" stroke="#34d399" stroke-width="4" stroke-linecap="round" fill="none" />
            <path d="M51 63 Q60 71 69 63" stroke="#fde047" stroke-width="3.5" stroke-linecap="round" fill="none" />
        </template>
        <template v-else-if="mood === 'oops'">
            <path d="M41 50 L50 58 M50 50 L41 58" stroke="#fb7185" stroke-width="3.5" stroke-linecap="round" />
            <path d="M70 50 L79 58 M79 50 L70 58" stroke="#fb7185" stroke-width="3.5" stroke-linecap="round" />
            <path d="M52 66 Q60 60 68 66" stroke="#fda4af" stroke-width="3" stroke-linecap="round" fill="none" />
        </template>
        <template v-else>
            <circle cx="46" cy="54" r="6" fill="#38bdf8" class="kibo-blink" />
            <circle cx="74" cy="54" r="6" fill="#38bdf8" class="kibo-blink" />
            <circle cx="44" cy="52" r="2" fill="#ffffff" />
            <circle cx="72" cy="52" r="2" fill="#ffffff" />
            <path d="M53 63 Q60 69 67 63" stroke="#34d399" stroke-width="3" stroke-linecap="round" fill="none" />
        </template>

        <!-- Rosy Cheeks -->
        <circle cx="38" cy="63" r="3" fill="#f472b6" opacity="0.6" />
        <circle cx="82" cy="63" r="3" fill="#f472b6" opacity="0.6" />

        <!-- Chest Badge -->
        <rect x="46" y="77" width="28" height="8" rx="4" :fill="powered ? '#10b981' : '#94a3b8'" />
    </svg>

    <!-- PROF. KONSLET: Playful Cartoon Boss Character -->
    <svg
        v-else
        :class="[sizeClass, mood === 'hit' ? 'boss-shake' : mood === 'dizzy' ? 'opacity-80' : 'kibo-float']"
        viewBox="0 0 120 120"
        fill="none"
        aria-hidden="true"
    >
        <ellipse cx="60" cy="112" rx="34" ry="5" fill="#fecdd3" opacity="0.8" />
        <!-- Twin Spark Horns -->
        <path d="M35 28 L26 12 L41 20 Z" fill="#f59e0b" stroke="#b45309" stroke-width="3" stroke-linejoin="round" />
        <path d="M85 28 L94 12 L79 20 Z" fill="#f59e0b" stroke="#b45309" stroke-width="3" stroke-linejoin="round" />

        <!-- Cape / Shoulders -->
        <path d="M18 82 Q60 68 102 82 L94 104 Q60 96 26 104 Z" fill="#e11d48" stroke="#9f1239" stroke-width="3" />

        <!-- Boss Chassis -->
        <rect x="24" y="24" width="72" height="66" rx="20" fill="#fff1f2" stroke="#e11d48" stroke-width="4" />
        <!-- Goggles Band -->
        <rect x="24" y="42" width="72" height="18" fill="#881337" />
        <!-- Left & Right Goggles -->
        <circle cx="44" cy="51" r="14" fill="#ffffff" stroke="#f59e0b" stroke-width="4" />
        <circle cx="76" cy="51" r="14" fill="#ffffff" stroke="#f59e0b" stroke-width="4" />

        <template v-if="mood === 'dizzy'">
            <path d="M39 47 L49 55 M49 47 L39 55" stroke="#e11d48" stroke-width="3.5" stroke-linecap="round" />
            <path d="M71 47 L81 55 M81 47 L71 55" stroke="#e11d48" stroke-width="3.5" stroke-linecap="round" />
            <circle cx="60" cy="73" r="6" fill="#0f172a" />
        </template>
        <template v-else-if="mood === 'hit'">
            <path d="M39 51 L49 47 L39 55" stroke="#e11d48" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M81 51 L71 47 L81 55" stroke="#e11d48" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
            <rect x="46" y="70" width="28" height="8" rx="4" fill="#0f172a" />
        </template>
        <template v-else>
            <circle cx="46" cy="51" r="5" fill="#e11d48" />
            <circle cx="74" cy="51" r="5" fill="#e11d48" />
            <path d="M35 39 L53 44" stroke="#9f1239" stroke-width="3.5" stroke-linecap="round" />
            <path d="M85 39 L67 44" stroke="#9f1239" stroke-width="3.5" stroke-linecap="round" />
            <!-- Zigzag Robot Mouth -->
            <path d="M44 74 L52 69 L60 74 L68 69 L76 74" stroke="#881337" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
        </template>
    </svg>
</template>

<style scoped>
.kibo-float {
    animation: kiboFloat 2.8s ease-in-out infinite;
}

.kibo-blink {
    transform-origin: center;
    animation: kiboBlink 4s infinite;
}

.boss-shake {
    animation: bossShake 0.45s ease-in-out;
}

@keyframes kiboFloat {
    0%, 100% {
        transform: translateY(0px);
    }
    50% {
        transform: translateY(-5px);
    }
}

@keyframes kiboBlink {
    0%, 92%, 100% {
        transform: scaleY(1);
    }
    96% {
        transform: scaleY(0.15);
    }
}

@keyframes bossShake {
    0%, 100% { transform: translateX(0); }
    20% { transform: translateX(-8px) rotate(-5deg); }
    40% { transform: translateX(8px) rotate(5deg); }
    60% { transform: translateX(-5px) rotate(-3deg); }
    80% { transform: translateX(5px) rotate(3deg); }
}
</style>
