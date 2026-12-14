<script setup>
defineProps({
    active: {
        type: Boolean,
        default: false,
    },
});

const pieces = Array.from({ length: 26 }, (_, idx) => ({
    id: idx,
    left: `${(idx * 3.8 + (idx % 3) * 2) % 96}%`,
    delay: `${(idx % 7) * 0.08}s`,
    duration: `${1.3 + (idx % 5) * 0.25}s`,
    color: ['#10b981', '#0ea5e9', '#f59e0b', '#f43f5e', '#8b5cf6', '#facc15'][idx % 6],
    size: idx % 2 === 0 ? 'w-2.5 h-3.5' : 'w-3 h-3 rounded-full',
}));
</script>

<template>
    <div v-if="active" class="pointer-events-none fixed inset-0 z-[90] overflow-hidden" aria-hidden="true">
        <span
            v-for="p in pieces"
            :key="p.id"
            :class="['confetti-piece absolute -top-6 rounded-sm', p.size]"
            :style="{
                left: p.left,
                backgroundColor: p.color,
                animationDelay: p.delay,
                animationDuration: p.duration,
            }"
        ></span>
    </div>
</template>

<style scoped>
.confetti-piece {
    animation-name: confettiFall;
    animation-timing-function: cubic-bezier(0.25, 0.46, 0.45, 0.94);
    animation-fill-mode: forwards;
}

@keyframes confettiFall {
    0% {
        transform: translateY(0) rotate(0deg) scale(1);
        opacity: 1;
    }
    75% {
        opacity: 1;
    }
    100% {
        transform: translateY(105vh) rotate(680deg) scale(0.8);
        opacity: 0;
    }
}
</style>
