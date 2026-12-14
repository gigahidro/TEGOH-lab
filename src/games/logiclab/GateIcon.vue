<script setup>
defineProps({
    gate: {
        type: String,
        required: true,
    },
    sizeClass: {
        type: String,
        default: 'w-6 h-4',
    },
});
</script>

<template>
    <svg :class="sizeClass" viewBox="0 0 40 24" fill="none" aria-hidden="true">
        <path v-if="gate === 'AND'" d="M8 4h11a8 8 0 010 16H8V4z" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round" />
        <path v-else-if="gate === 'OR'" d="M8 4q5 8 0 16 14 0 22-8-8-8-22-8z" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round" />
        <g v-else-if="gate === 'NOT'">
            <polygon points="8,4 8,20 26,12" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round" />
            <circle cx="30" cy="12" r="2.6" stroke="currentColor" stroke-width="2.4" />
        </g>
        <g v-else-if="gate === 'NAND'">
            <path d="M6 4h10a8 8 0 010 16H6V4z" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round" />
            <circle cx="29" cy="12" r="2.6" stroke="currentColor" stroke-width="2.4" />
        </g>
        <g v-else>
            <path d="M5 4q4 8 0 16" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" />
            <path d="M10 4q5 8 0 16 13 0 21-8-8-8-21-8z" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round" />
        </g>
    </svg>
</template>
