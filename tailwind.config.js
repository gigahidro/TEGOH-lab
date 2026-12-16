import defaultTheme from 'tailwindcss/defaultTheme';

/** @type {import('tailwindcss').Config} */
export default {
    future: {
        hoverOnlyWhenSupported: true,
    },
    content: [
        './index.html',
        './src/**/*.{vue,js,ts}',
    ],
    theme: {
        extend: {
            fontFamily: {
                sans: ['"Source Sans 3"', ...defaultTheme.fontFamily.sans],
                serif: ['Lora', ...defaultTheme.fontFamily.serif],
                heading: ['Lora', ...defaultTheme.fontFamily.serif],
                game: ['Nunito', ...defaultTheme.fontFamily.sans],
                gamedisplay: ['Fredoka', 'Nunito', ...defaultTheme.fontFamily.sans],
                gamemono: ['"JetBrains Mono"', ...defaultTheme.fontFamily.mono],
            },
            colors: {
                tegoh: {
                    navy: '#355982',
                    'navy-hover': '#264263',
                    'navy-dark': '#1d324b',
                    canvas: '#F8FAFC',
                },
            },
        },
    },
    plugins: [],
};
