import { ref, onUnmounted } from 'vue';

const BGM_TRACKS = {
    adventure: '/audio/logiclab/bgm-adventure.mp3',
    boss: '/audio/logiclab/bgm-boss.mp3',
};

const SFX_FILES = {
    click: '/audio/logiclab/sfx-click.mp3',
    switch: '/audio/logiclab/sfx-switch.mp3',
    pop: '/audio/logiclab/sfx-pop.mp3',
    snap: '/audio/logiclab/sfx-snap.mp3',
    tick: '/audio/logiclab/sfx-tick.mp3',
    win: '/audio/logiclab/sfx-win.mp3',
    success: '/audio/logiclab/sfx-win.mp3',
    wrong: '/audio/logiclab/sfx-wrong.mp3',
    error: '/audio/logiclab/sfx-wrong.mp3',
    hit: '/audio/logiclab/sfx-hit.mp3',
};

export function useGameAudio() {
    const musicEnabled = ref(true);
    const sfxEnabled = ref(true);
    const soundEnabled = ref(true);
    const audioUnlocked = ref(false);
    const currentTrack = ref('adventure');

    let bgmEl = null;
    let webAudioCtx = null;
    const sfxCache = new Map();

    const getWebAudio = () => {
        if (typeof window === 'undefined') return null;
        if (!webAudioCtx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) webAudioCtx = new Ctx();
        }
        if (webAudioCtx && webAudioCtx.state === 'suspended') {
            webAudioCtx.resume().catch(() => {});
        }
        return webAudioCtx;
    };

    const ensureBgmElement = () => {
        if (typeof window === 'undefined') return null;
        if (!bgmEl) {
            bgmEl = new Audio(BGM_TRACKS[currentTrack.value]);
            bgmEl.loop = true;
            bgmEl.volume = 0.42;
            bgmEl.preload = 'auto';
        }
        return bgmEl;
    };

    const startBgmIfAllowed = () => {
        if (!musicEnabled.value) return;
        const el = ensureBgmElement();
        if (!el) return;
        const targetSrc = BGM_TRACKS[currentTrack.value];
        if (!el.src.endsWith(targetSrc)) {
            el.src = targetSrc;
        }
        el.play()
            .then(() => {
                audioUnlocked.value = true;
            })
            .catch(() => {
                // Waiting for next user gesture if autoplay blocked
            });
    };

    const unlockAudio = () => {
        getWebAudio();
        startBgmIfAllowed();
    };

    const setBgmTrack = (trackName) => {
        if (!BGM_TRACKS[trackName]) return;
        if (currentTrack.value === trackName && bgmEl && !bgmEl.paused) return;
        currentTrack.value = trackName;
        if (bgmEl) {
            const wasPlaying = !bgmEl.paused;
            bgmEl.pause();
            bgmEl.src = BGM_TRACKS[trackName];
            bgmEl.currentTime = 0;
            if (musicEnabled.value && (wasPlaying || audioUnlocked.value)) {
                startBgmIfAllowed();
            }
        } else if (musicEnabled.value && audioUnlocked.value) {
            startBgmIfAllowed();
        }
    };

    const toggleSound = () => {
        const next = !soundEnabled.value;
        soundEnabled.value = next;
        musicEnabled.value = next;
        sfxEnabled.value = next;
        const el = ensureBgmElement();
        if (next) {
            startBgmIfAllowed();
            playSfx('pop');
        } else if (el) {
            el.pause();
        }
    };

    const playFallbackTone = (type) => {
        const ctx = getWebAudio();
        if (!ctx) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        if (type === 'win' || type === 'success') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(523.25, now);
            osc.frequency.setValueAtTime(659.25, now + 0.08);
            osc.frequency.setValueAtTime(783.99, now + 0.16);
            osc.frequency.setValueAtTime(1046.5, now + 0.24);
            gain.gain.setValueAtTime(0.14, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
            osc.start(now);
            osc.stop(now + 0.42);
        } else if (type === 'wrong' || type === 'error') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(320, now);
            osc.frequency.linearRampToValueAtTime(190, now + 0.22);
            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
            osc.start(now);
            osc.stop(now + 0.24);
        } else {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(680, now);
            osc.frequency.exponentialRampToValueAtTime(440, now + 0.06);
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
            osc.start(now);
            osc.stop(now + 0.07);
        }
    };

    const playSfx = (type = 'click') => {
        if (!sfxEnabled.value || typeof window === 'undefined') return;
        unlockAudio();
        const src = SFX_FILES[type] || SFX_FILES.click;
        try {
            let base = sfxCache.get(src);
            if (!base) {
                base = new Audio(src);
                base.preload = 'auto';
                sfxCache.set(src, base);
            }
            const instance = base.cloneNode();
            instance.volume = type === 'win' || type === 'success' ? 0.68 : type === 'tick' ? 0.38 : 0.58;
            instance.play().catch(() => {
                playFallbackTone(type);
            });
        } catch (_) {
            playFallbackTone(type);
        }
    };

    const attachAutoUnlock = () => {
        if (typeof window === 'undefined') return () => {};
        const handler = () => {
            if (!musicEnabled.value || audioUnlocked.value) return;
            unlockAudio();
        };
        window.addEventListener('pointerdown', handler, { passive: true });
        window.addEventListener('click', handler, { passive: true });
        window.addEventListener('keydown', handler, { passive: true });
        return () => {
            window.removeEventListener('pointerdown', handler);
            window.removeEventListener('click', handler);
            window.removeEventListener('keydown', handler);
        };
    };

    onUnmounted(() => {
        if (bgmEl) {
            bgmEl.pause();
            bgmEl.src = '';
            bgmEl = null;
        }
    });

    return {
        soundEnabled,
        musicEnabled,
        sfxEnabled,
        audioUnlocked,
        currentTrack,
        toggleSound,
        setBgmTrack,
        playSfx,
        unlockAudio,
        attachAutoUnlock,
    };
}
