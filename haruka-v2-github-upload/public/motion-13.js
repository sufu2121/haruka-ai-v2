/* Haruka V2 — 13 Micro-Interaction Motion System
 * "Same design · Same layout · Only motion changes" (0KB external deps, interruptible WAAPI & CSS spring)
 * 01 Button press | 02 Tab indicator | 03 Number counter | 04 Expanding cards
 * 05 Magnetic buttons | 06 Mouse spotlight | 07 Icon morphing | 08 Expanding buttons
 * 09 Slide direction | 10 Animated sorting | 11 Drag and drop | 12 Interruptible animations | 13 Animated undo
 */
(function () {
  'use strict';

  const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 02. Sliding Tab Indicator (Interruptible CSS transform glide on any tablist/group)
  const TAB_GROUPS = ['#vocabModeTabs', '#diaryViewTabs', '#vocabLangTabs', '#diaryLangTabs', '#ankiStatusBar'];

  function syncTabIndicator(group) {
    if (!group) return;
    const active = group.querySelector('.active');
    let pill = group.querySelector(':scope > .m13-tab-pill');
    if (!active) {
      if (pill) pill.style.opacity = '0';
      return;
    }
    if (!pill) {
      pill = document.createElement('span');
      pill.className = 'm13-tab-pill';
      pill.setAttribute('aria-hidden', 'true');
      group.insertBefore(pill, group.firstChild);
    }
    const left = active.offsetLeft;
    const top = active.offsetTop;
    const w = active.offsetWidth;
    const h = active.offsetHeight;
    if (w <= 0 || h <= 0) return;
    pill.style.opacity = '1';
    pill.style.width = `${w}px`;
    pill.style.height = `${h}px`;
    pill.style.transform = `translate3d(${left}px, ${top}px, 0)`;
  }

  function syncAllTabIndicators() {
    for (const sel of TAB_GROUPS) {
      syncTabIndicator(document.querySelector(sel));
    }
  }

  function bindTabIndicators() {
    for (const sel of TAB_GROUPS) {
      const grp = document.querySelector(sel);
      if (!grp) continue;
      grp.classList.add('m13-tab-host');
      const mo = new MutationObserver(() => requestAnimationFrame(() => syncTabIndicator(grp)));
      mo.observe(grp, { attributes: true, subtree: true, attributeFilter: ['class'], childList: true });
      grp.addEventListener('click', () => requestAnimationFrame(() => syncTabIndicator(grp)));
    }
    window.addEventListener('resize', () => requestAnimationFrame(syncAllTabIndicators), { passive: true });
  }

  // 03. Rolling Number Counter (Interruptible RAF per element)
  const counterRafs = new WeakMap();
  function animateNumber(el, targetVal, opts = {}) {
    if (!el) return;
    const decimals = Number(opts.decimals) || 0;
    const suffix = opts.suffix || '';
    const prefix = opts.prefix || '';
    const target = Number(targetVal);
    if (!Number.isFinite(target) || reducedMotion()) {
      el.textContent = `${prefix}${Number.isFinite(target) ? target.toFixed(decimals) : targetVal}${suffix}`;
      return;
    }
    const prevRaf = counterRafs.get(el);
    if (prevRaf) cancelAnimationFrame(prevRaf);
    const curParsed = parseFloat(String(el.textContent || '').replace(/[^0-9.-]/g, ''));
    const startVal = Number.isFinite(curParsed) ? curParsed : 0;
    if (Math.abs(target - startVal) < 0.001) {
      el.textContent = `${prefix}${target.toFixed(decimals)}${suffix}`;
      return;
    }
    const dur = Math.min(520, Math.max(220, Number(opts.duration) || 380));
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      const val = startVal + (target - startVal) * ease;
      el.textContent = `${prefix}${val.toFixed(decimals)}${suffix}`;
      if (p < 1) {
        counterRafs.set(el, requestAnimationFrame(step));
      } else {
        el.textContent = `${prefix}${target.toFixed(decimals)}${suffix}`;
        counterRafs.delete(el);
      }
    };
    counterRafs.set(el, requestAnimationFrame(step));
  }

  // 05. Magnetic Buttons + 06. Mouse Spotlight (Desktop fine pointer only; zero mobile touch conflict)
  function bindMagneticAndSpotlight() {
    if (reducedMotion()) return;
    const magneticSel = '#btnSend, .primary-btn, .header-pill-btn, .icon-btn';
    const spotSel = '.ai-content, .check-card, .vocab-flashcard, .report-kpi, .diary-archive-item, .toss-item, .trend-card';
    let activeMag = null;

    document.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;

      // 05 Magnetic pull (<= 4.5px subtle spring)
      const mag = e.target && e.target.closest ? e.target.closest(magneticSel) : null;
      if (activeMag && activeMag !== mag) {
        activeMag.style.setProperty('--mag-x', '0px');
        activeMag.style.setProperty('--mag-y', '0px');
        activeMag = null;
      }
      if (mag && !mag.disabled) {
        activeMag = mag;
        const r = mag.getBoundingClientRect();
        const dx = ((e.clientX - (r.left + r.width / 2)) / Math.max(1, r.width / 2)) * 4.5;
        const dy = ((e.clientY - (r.top + r.height / 2)) / Math.max(1, r.height / 2)) * 4.5;
        mag.style.setProperty('--mag-x', `${dx.toFixed(1)}px`);
        mag.style.setProperty('--mag-y', `${dy.toFixed(1)}px`);
      }

      // 06 Mouse radial specular spotlight
      const card = e.target && e.target.closest ? e.target.closest(spotSel) : null;
      if (card) {
        const r = card.getBoundingClientRect();
        const sx = ((e.clientX - r.left) / Math.max(1, r.width)) * 100;
        const sy = ((e.clientY - r.top) / Math.max(1, r.height)) * 100;
        card.style.setProperty('--spot-x', `${sx.toFixed(1)}%`);
        card.style.setProperty('--spot-y', `${sy.toFixed(1)}%`);
        card.classList.add('m13-spot-on');
      }
    }, { passive: true });

    document.addEventListener('pointerout', (e) => {
      if (activeMag && !activeMag.contains(e.relatedTarget)) {
        activeMag.style.setProperty('--mag-x', '0px');
        activeMag.style.setProperty('--mag-y', '0px');
        activeMag = null;
      }
      const card = e.target && e.target.closest ? e.target.closest(spotSel) : null;
      if (card && !card.contains(e.relatedTarget)) {
        card.classList.remove('m13-spot-on');
      }
    }, { passive: true });
  }

  // 09. Directional Slide + 12. Interruptible WAAPI panel transition
  function slidePanel(el, dir = 1) {
    if (!el || reducedMotion()) return;
    try {
      // Cancel any in-flight animation for seamless interruptibility (#12)
      el.getAnimations().forEach((a) => a.cancel());
      el.animate(
        [
          { opacity: 0, transform: `translate3d(${dir * 22}px, 0, 0)` },
          { opacity: 1, transform: 'translate3d(0, 0, 0)' }
        ],
        { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    } catch (_) {}
  }

  // 11. Drag and Drop Reordering with FLIP drop animation
  function bindDragReorder(container, itemSelector, onReorder) {
    if (!container) return;
    let dragEl = null;
    let dragStartIdx = -1;

    container.addEventListener('dragstart', (e) => {
      const item = e.target.closest ? e.target.closest(itemSelector) : null;
      if (!item || !container.contains(item)) return;
      dragEl = item;
      dragStartIdx = Array.from(container.querySelectorAll(itemSelector)).indexOf(item);
      item.classList.add('m13-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', String(dragStartIdx)); } catch (_) {}
      }
    });

    container.addEventListener('dragover', (e) => {
      if (!dragEl) return;
      e.preventDefault();
      const target = e.target.closest ? e.target.closest(itemSelector) : null;
      if (!target || target === dragEl || !container.contains(target)) return;
      const r = target.getBoundingClientRect();
      const after = e.clientY > r.top + r.height / 2;
      if (after) target.after(dragEl);
      else target.before(dragEl);
    });

    container.addEventListener('dragend', () => {
      if (!dragEl) return;
      dragEl.classList.remove('m13-dragging');
      const endIdx = Array.from(container.querySelectorAll(itemSelector)).indexOf(dragEl);
      const from = dragStartIdx;
      dragEl = null;
      dragStartIdx = -1;
      if (from >= 0 && endIdx >= 0 && from !== endIdx && typeof onReorder === 'function') {
        onReorder(from, endIdx);
      }
    });
  }

  // 13. Animated Undo Toast (Interruptible with shrinking 4s liquid progress bar)
  let undoTimer = null;
  function showUndoToast(message, onUndo, durationMs = 4200) {
    let el = document.getElementById('m13UndoToast');
    if (el) el.remove();
    clearTimeout(undoTimer);

    el = document.createElement('div');
    el.id = 'm13UndoToast';
    el.className = 'm13-undo-toast';
    el.setAttribute('role', 'status');
    el.innerHTML = `<span class="m13-undo-msg"></span><button class="m13-undo-btn" type="button">되돌리기</button><span class="m13-undo-bar"></span>`;
    el.querySelector('.m13-undo-msg').textContent = String(message || '삭제되었어요.');
    const bar = el.querySelector('.m13-undo-bar');
    if (bar) bar.style.animationDuration = `${durationMs}ms`;

    const dismiss = () => {
      clearTimeout(undoTimer);
      if (!el.isConnected) return;
      el.classList.add('out');
      setTimeout(() => el.remove(), 260);
    };

    el.querySelector('.m13-undo-btn').addEventListener('click', () => {
      dismiss();
      window.HarukaUX?.playSound('ok');
      window.HarukaUX?.haptic('light');
      if (typeof onUndo === 'function') onUndo();
    });

    document.body.appendChild(el);
    undoTimer = setTimeout(dismiss, durationMs);
  }

  // Part 2 #02: Top Hairline Progress Bar
  let progEl = null;
  let progHideTimer = null;
  function setProgress(active) {
    if (!progEl) {
      progEl = document.createElement('div');
      progEl.id = 'm13ProgressBar';
      progEl.className = 'm13-progress-bar';
      progEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(progEl);
    }
    clearTimeout(progHideTimer);
    if (active) {
      progEl.classList.remove('done');
      progEl.classList.add('loading');
    } else {
      progEl.classList.remove('loading');
      progEl.classList.add('done');
      progHideTimer = setTimeout(() => progEl.classList.remove('done'), 360);
    }
  }

  // Part 2 #09: Micro Particle Burst at exact tap coordinates (Bookmark / Anki Easy)
  function spawnMicroParticles(x, y, color = '#EC4899') {
    if (reducedMotion()) return;
    const count = 7;
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('span');
      dot.className = 'm13-spark';
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 18 + Math.random() * 14;
      dot.style.left = `${x}px`;
      dot.style.top = `${y}px`;
      dot.style.background = i % 2 === 0 ? color : '#F59E0B';
      dot.style.setProperty('--dx', `${(Math.cos(angle) * dist).toFixed(1)}px`);
      dot.style.setProperty('--dy', `${(Math.sin(angle) * dist).toFixed(1)}px`);
      document.body.appendChild(dot);
      setTimeout(() => dot.remove(), 460);
    }
  }

  // Part 2 #04: Gentle Input Shake Feedback on empty submit
  function shakeElement(el) {
    if (!el || reducedMotion()) return;
    try {
      el.getAnimations().forEach((a) => a.cancel());
      el.animate(
        [
          { transform: 'translateX(0)' },
          { transform: 'translateX(-6px)' },
          { transform: 'translateX(5px)' },
          { transform: 'translateX(-3px)' },
          { transform: 'translateX(0)' }
        ],
        { duration: 280, easing: 'ease-out' }
      );
    } catch (_) {}
  }

  // Image 2 #4: iOS Sheet Depth — step back .app when any modal sheet is open!
  function bindSheetDepthObserver() {
    const syncDepth = () => {
      const anyOpen = Boolean(document.querySelector('.modal-backdrop:not(.hidden)'));
      document.body.classList.toggle('m13-sheet-open', anyOpen);
    };
    const mo = new MutationObserver(syncDepth);
    document.querySelectorAll('.modal-backdrop').forEach((m) => {
      mo.observe(m, { attributes: true, attributeFilter: ['class'] });
    });
    syncDepth();
  }

  // Image 4: Blur-up image decode transition
  function bindBlurUpImages() {
    const markLoaded = (img) => img.classList.add('img-loaded');
    document.querySelectorAll('img').forEach((img) => {
      if (img.complete && img.naturalWidth > 0) markLoaded(img);
    });
    document.addEventListener('load', (e) => {
      if (e.target && e.target.tagName === 'IMG') markLoaded(e.target);
    }, true);
  }

  // 07. Icon Morphing pop + Micro Particles on bookmark / Anki easy click
  function bindIconMorph() {
    document.addEventListener('click', (e) => {
      const bm = e.target.closest ? e.target.closest('.btn-bookmark') : null;
      if (bm) {
        bm.classList.remove('m13-morph-pop');
        void bm.offsetWidth;
        bm.classList.add('m13-morph-pop');
        const r = bm.getBoundingClientRect();
        spawnMicroParticles(r.left + r.width / 2, r.top + r.height / 2, '#F59E0B');
      }
      const easyBtn = e.target.closest ? e.target.closest('.anki-easy') : null;
      if (easyBtn) {
        const r = easyBtn.getBoundingClientRect();
        spawnMicroParticles(r.left + r.width / 2, r.top + r.height / 2, '#10B981');
      }
    });
  }

  function init() {
    bindTabIndicators();
    bindMagneticAndSpotlight();
    bindIconMorph();
    bindSheetDepthObserver();
    bindBlurUpImages();
    requestAnimationFrame(syncAllTabIndicators);
  }

  window.HarukaMotion13 = {
    syncTabIndicator,
    syncAllTabIndicators,
    animateNumber,
    slidePanel,
    bindDragReorder,
    showUndoToast,
    setProgress,
    spawnMicroParticles,
    shakeElement
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
