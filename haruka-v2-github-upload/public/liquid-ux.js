/* Haruka V2 — Apple Liquid Glass Sensory, Motion, Haptics, Audio FX, Tilt, Swipe & PWA Engine
 * 100% Zero-Dependency Vanilla JS / Standard W3C Web APIs (MIT / Commercial-Safe)
 */
(function () {
  'use strict';

  const SFX_KEY = 'haruka_v2_sfx';
  const THEME_KEY = 'haruka_v2_theme';
  let audioCtx = null;
  let deferredInstallPrompt = null;

  function isSfxEnabled() {
    try { return localStorage.getItem(SFX_KEY) !== '0'; } catch (_) { return true; }
  }
  function setSfxEnabled(on) {
    try { localStorage.setItem(SFX_KEY, on ? '1' : '0'); } catch (_) {}
  }

  function ensureAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  // 1. 0KB Web Audio Liquid Sound Design
  function playSound(type) {
    if (!isSfxEnabled()) return;
    try {
      const ctx = ensureAudioCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const tone = (freq, start, dur, vol, wave = 'sine', endFreq = null) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + start);
        if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + start + dur);
        gain.gain.setValueAtTime(0.0001, now + start);
        gain.gain.linearRampToValueAtTime(vol, now + start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.02);
      };

      if (type === 'send') {
        tone(520, 0, 0.09, 0.06, 'sine', 780);
      } else if (type === 'receive') {
        tone(660, 0, 0.11, 0.045, 'triangle', 880);
      } else if (type === 'mission' || type === 'ok') {
        tone(587.33, 0, 0.11, 0.06, 'sine');
        tone(880, 0.07, 0.18, 0.065, 'sine');
      } else if (type === 'heart') {
        tone(523.25, 0, 0.1, 0.055, 'sine');
        tone(659.25, 0.06, 0.12, 0.055, 'sine');
        tone(1046.5, 0.12, 0.22, 0.06, 'triangle');
      } else if (type === 'err') {
        tone(260, 0, 0.12, 0.055, 'sawtooth', 190);
      } else if (type === 'tap') {
        tone(440, 0, 0.04, 0.025, 'sine', 520);
      }
    } catch (_) {}
  }

  // 2. Mobile Haptic Feedback
  function haptic(kind = 'light') {
    try {
      if (!navigator.vibrate) return;
      if (kind === 'light') navigator.vibrate(10);
      else if (kind === 'medium') navigator.vibrate(18);
      else if (kind === 'success') navigator.vibrate([12, 35, 18]);
      else if (kind === 'error') navigator.vibrate([25, 30, 25]);
    } catch (_) {}
  }

  // 3. Pure Canvas Liquid Petal & Confetti Celebration (60fps, 0KB external)
  function celebrate(kind = 'confetti') {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const canvas = document.createElement('canvas');
      canvas.className = 'ux-confetti-canvas';
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      document.body.appendChild(canvas);
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);

      const palette = kind === 'heart'
        ? ['#FB7185', '#F472B6', '#FBBF24', '#C084FC', '#FFFFFF']
        : ['#38BDF8', '#F472B6', '#A78BFA', '#34D399', '#FBBF24', '#FFFFFF'];

      const count = 46;
      const cx = window.innerWidth * 0.5;
      const cy = window.innerHeight * 0.34;
      const particles = Array.from({ length: count }, (_, i) => {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 3.2 + Math.random() * 5.8;
        return {
          x: cx + (Math.random() - 0.5) * 60,
          y: cy + (Math.random() - 0.5) * 30,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 3.6,
          size: 5 + Math.random() * 6,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.22,
          color: palette[i % palette.length],
          alpha: 1
        };
      });

      const start = performance.now();
      const duration = 1450;
      function frame(now) {
        const elapsed = now - start;
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        for (const p of particles) {
          p.vy += 0.16;
          p.vx *= 0.985;
          p.x += p.vx;
          p.y += p.vy;
          p.rot += p.vrot;
          p.alpha = Math.max(0, 1 - elapsed / duration);
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.roundRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65, 3);
          ctx.fill();
          ctx.restore();
        }
        if (elapsed < duration) requestAnimationFrame(frame);
        else canvas.remove();
      }
      requestAnimationFrame(frame);
    } catch (_) {}
  }

  // 4. 6-Theme Liquid Glass Engine (Morning 1·2, Sunset 1·2, Night 1·2 + Shooting-Star Galaxy!)
  const VALID_THEMES = ['auto', 'morning', 'morning_blue', 'sunset', 'sunset_deep', 'midnight', 'midnight_galaxy'];

  function resolveThemeMode(pref) {
    if (pref && pref !== 'auto') return pref;
    const h = new Date().getHours();
    if (h >= 21 || h < 6) return 'midnight';
    if (h >= 17 && h < 21) return 'sunset';
    return 'morning';
  }

  function ensureGalaxyStarsLayer(active) {
    let layer = document.getElementById('galaxyStarsLayer');
    if (!active) {
      if (layer) layer.remove();
      return;
    }
    if (layer) return;
    const stage = document.querySelector('.liquid-bg-stage') || document.body;
    layer = document.createElement('div');
    layer.id = 'galaxyStarsLayer';
    layer.className = 'galaxy-stars-layer';
    layer.setAttribute('aria-hidden', 'true');
    // 26 twinkling stars + 3 gentle shooting stars (0KB pure GPU CSS!)
    let html = '';
    for (let i = 0; i < 26; i++) {
      const x = ((i * 37 + 11) % 96) + 2;
      const y = ((i * 29 + 7) % 88) + 3;
      const sz = (i % 3 === 0) ? 2.6 : ((i % 2 === 0) ? 1.8 : 1.3);
      const dur = (2.4 + (i % 5) * 0.7).toFixed(1);
      const del = ((i % 7) * 0.45).toFixed(2);
      html += `<span class="g-star" style="left:${x}%;top:${y}%;width:${sz}px;height:${sz}px;animation-duration:${dur}s;animation-delay:${del}s;"></span>`;
    }
    html += '<span class="g-shoot s1"></span><span class="g-shoot s2"></span><span class="g-shoot s3"></span>';
    layer.innerHTML = html;
    stage.appendChild(layer);
  }

  function applyTheme(pref) {
    const valid = VALID_THEMES.includes(pref) ? pref : 'auto';
    try { localStorage.setItem(THEME_KEY, valid); } catch (_) {}
    const resolved = resolveThemeMode(valid);
    const isDark = resolved === 'midnight' || resolved === 'midnight_galaxy';
    document.documentElement.setAttribute('data-theme', isDark ? 'midnight' : resolved);
    document.documentElement.setAttribute('data-theme-variant', resolved);
    document.documentElement.setAttribute('data-theme-pref', valid);
    ensureGalaxyStarsLayer(resolved === 'midnight_galaxy');

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const metaColors = {
        morning: '#FDF7FA',
        morning_blue: '#F2F8FF',
        sunset: '#FFF7F0',
        sunset_deep: '#FFE4D6',
        midnight: '#0D111A',
        midnight_galaxy: '#07081A'
      };
      metaTheme.setAttribute('content', metaColors[resolved] || '#FDF7FA');
    }
    document.querySelectorAll('#themeChips .silence-chip').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themePref === valid);
    });
  }

  // 5. View Transitions API safe wrapper
  function transition(fn) {
    if (typeof document.startViewTransition === 'function') {
      try {
        document.startViewTransition(() => { fn(); });
        return;
      } catch (_) {}
    }
    fn();
  }

  // 6. 3D Holographic Tilt for Profile & Dating Cards
  function bindHolographicTilt() {
    const selectors = '.profile-card, .dating-ending';
    document.addEventListener('pointermove', (e) => {
      const card = e.target && e.target.closest ? e.target.closest(selectors) : null;
      if (!card || e.pointerType === 'touch') return;
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const rx = (0.5 - py) * 7;
      const ry = (px - 0.5) * 7;
      card.style.setProperty('--tilt-x', `${rx.toFixed(2)}deg`);
      card.style.setProperty('--tilt-y', `${ry.toFixed(2)}deg`);
      card.style.setProperty('--glare-x', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--glare-y', `${(py * 100).toFixed(1)}%`);
      card.classList.add('holo-tilting');
    });
    document.addEventListener('pointerout', (e) => {
      const card = e.target && e.target.closest ? e.target.closest(selectors) : null;
      if (!card) return;
      if (!card.contains(e.relatedTarget)) {
        card.classList.remove('holo-tilting');
        card.style.setProperty('--tilt-x', '0deg');
        card.style.setProperty('--tilt-y', '0deg');
      }
    });
  }

  // 7. Native Touch Swipe Gestures (Edge Drawer + Modal Drag-to-Close + Bubble Swipe Replay/Save)
  function bindSwipeGestures() {
    let startX = 0;
    let startY = 0;
    let activeBubble = null;
    let activeModalCard = null;

    document.addEventListener('touchstart', (e) => {
      if (!e.touches || e.touches.length !== 1) return;
      const t = e.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      activeBubble = e.target.closest ? e.target.closest('.msg-ai .bubble') : null;
      const modalHead = e.target.closest ? e.target.closest('.modal-head') : null;
      activeModalCard = modalHead ? modalHead.closest('.modal-card') : null;
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
      if (!e.touches || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      if (activeModalCard && dy > 16 && Math.abs(dy) > Math.abs(dx)) {
        activeModalCard.style.transform = `translateY(${Math.min(dy * 0.6, 160)}px)`;
      } else if (activeBubble && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        const clamped = Math.max(-52, Math.min(52, dx * 0.45));
        activeBubble.style.transform = `translateX(${clamped}px)`;
      }
    }, { passive: true });

    document.addEventListener('touchend', (e) => {
      if (!e.changedTouches || !e.changedTouches.length) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;

      // Modal drag-down to close
      if (activeModalCard) {
        activeModalCard.style.transform = '';
        if (dy > 85 && Math.abs(dy) > Math.abs(dx)) {
          const closeBtn = activeModalCard.querySelector('.close-btn');
          if (closeBtn) {
            haptic('light');
            closeBtn.click();
          }
        }
        activeModalCard = null;
        return;
      }

      // AI bubble swipe right = replay audio, swipe left = save phrase
      if (activeBubble) {
        activeBubble.style.transform = '';
        if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          const row = activeBubble.closest('.msg-ai');
          if (dx > 0) {
            const speakBtn = row && row.querySelector('[data-speak]');
            if (speakBtn) { haptic('light'); playSound('tap'); speakBtn.click(); }
          } else {
            const saveBtn = row && row.querySelector('[data-save-phrase]');
            if (saveBtn) { haptic('success'); playSound('ok'); saveBtn.click(); }
          }
        }
        activeBubble = null;
        return;
      }

      // Left-edge swipe right to open Mode Drawer
      if (startX < 28 && dx > 72 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        const drawer = document.getElementById('modeDrawer');
        const btnMenu = document.getElementById('btnMenu');
        if (drawer && drawer.classList.contains('hidden') && btnMenu) {
          haptic('light');
          btnMenu.click();
        }
      }
    }, { passive: true });
  }

  // 8. PWA Registration & Install Prompt
  function initPwa() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      });
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      const btn = document.getElementById('btnInstallPwa');
      if (btn) btn.classList.remove('hidden');
    });
  }

  async function triggerPwaInstall() {
    if (!deferredInstallPrompt) return false;
    deferredInstallPrompt.prompt();
    const res = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    const btn = document.getElementById('btnInstallPwa');
    if (btn && res && res.outcome === 'accepted') btn.classList.add('hidden');
    return res && res.outcome === 'accepted';
  }

  function init() {
    let savedTheme = 'auto';
    try { savedTheme = localStorage.getItem(THEME_KEY) || 'auto'; } catch (_) {}
    applyTheme(savedTheme);
    bindHolographicTilt();
    bindSwipeGestures();
    initPwa();

    document.addEventListener('click', (e) => {
      const thBtn = e.target.closest ? e.target.closest('#themeChips .silence-chip') : null;
      if (thBtn) {
        haptic('light');
        playSound('tap');
        applyTheme(thBtn.dataset.themePref);
      }
      if (e.target.closest && e.target.closest('#btnInstallPwa')) {
        triggerPwaInstall();
      }
    });

    const sfxToggle = document.getElementById('toggleSfx');
    if (sfxToggle) {
      sfxToggle.checked = isSfxEnabled();
      sfxToggle.addEventListener('change', () => {
        setSfxEnabled(sfxToggle.checked);
        if (sfxToggle.checked) playSound('ok');
      });
    }
  }

  window.HarukaUX = {
    playSound,
    haptic,
    celebrate,
    applyTheme,
    transition,
    isSfxEnabled,
    setSfxEnabled,
    triggerPwaInstall
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
