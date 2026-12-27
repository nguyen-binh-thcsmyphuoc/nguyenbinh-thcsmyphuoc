/* ==========================================================================
   Nguyễn Bình — Fluid UI Motion, Counters, Sliding Tabs, Slideshow & Lightbox
   Lightweight, zero-dependency, respects prefers-reduced-motion
   ========================================================================== */
(function () {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduced) {
    document.documentElement.classList.add('js-anim');
  }

  const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

  /* 1. Scroll work, batched to once per frame: progress line, header depth, entrances */
  const progressBar = document.querySelector('.scroll-progress');
  const header = document.querySelector('.site-header');
  let waiting = Array.from(document.querySelectorAll('[data-reveal]'));
  const oneColumn = window.matchMedia('(max-width: 820px)').matches;

  const reveal = (el) => {
    if (el.classList.contains('is-visible')) return;
    // Side-by-side cards arrive one after another; stacked ones shouldn't make you wait
    const delay = oneColumn ? 0 : parseInt(el.dataset.delay, 10) || 0;
    el.style.setProperty('--delay', delay + 'ms');
    el.classList.add('is-visible');
    setTimeout(() => el.classList.add('is-settled'), reduced ? 0 : delay + 1200);
  };

  const update = () => {
    const y = window.scrollY;
    const vh = window.innerHeight;
    const max = document.documentElement.scrollHeight - vh;
    // Read every position first, then write, so scrolling never forces extra layout
    const atEnd = y >= max - 4;
    const ready = waiting.filter((el) => atEnd || el.getBoundingClientRect().top < vh * 0.94);

    if (header) header.classList.toggle('is-scrolled', y > 10);
    if (progressBar) progressBar.style.transform = `scaleX(${max > 0 ? Math.min(1, Math.max(0, y / max)) : 0})`;
    if (ready.length) {
      ready.forEach(reveal);
      waiting = waiting.filter((el) => !ready.includes(el));
    }
  };

  let queued = false;
  const requestUpdate = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      update();
    });
  };

  if (reduced) {
    waiting.forEach(reveal);
    waiting = [];
  }
  ['scroll', 'resize', 'hashchange', 'load', 'pageshow'].forEach((type) =>
    window.addEventListener(type, requestUpdate, { passive: true })
  );
  // Two frames, so the starting state is painted and the first entrance always plays
  requestAnimationFrame(requestUpdate);

  /* 2. Lazy photos fade in when they finish loading instead of popping */
  if (!reduced) {
    document.querySelectorAll('img[loading="lazy"]').forEach((img) => {
      if (img.complete || img.closest('[data-slideshow]')) return;
      img.classList.add('is-loading');
      img.addEventListener('load', () => {
        img.classList.remove('is-loading');
        img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: 'ease-out' });
      }, { once: true });
      img.addEventListener('error', () => img.classList.remove('is-loading'), { once: true });
    });
  }

  /* 3. Count-up numbers (width is held, so the text beside them stays still) */
  const counterEls = document.querySelectorAll('[data-count]');
  const animateCount = (el) => {
    const target = parseFloat(el.dataset.count);
    const decimals = (el.dataset.count.split('.')[1] || '').length;
    const suffix = el.dataset.suffix || '';
    const final = el.dataset.count + suffix;
    if (reduced || Number.isNaN(target)) {
      el.textContent = final;
      return;
    }
    el.style.display = 'inline-block';
    el.style.minWidth = el.getBoundingClientRect().width + 'px';
    const duration = 1300;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const eased = 1 - Math.pow(1 - t, 4);
      const val = target * eased;
      if (t < 1) {
        el.textContent = (decimals ? val.toFixed(decimals) : Math.round(val)) + suffix;
        requestAnimationFrame(step);
      } else {
        el.textContent = final;
        el.style.display = el.style.minWidth = '';
      }
    };
    step(start);
  };

  if ('IntersectionObserver' in window && counterEls.length) {
    const cio = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            cio.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.3, rootMargin: '0px 0px -6% 0px' }
    );
    counterEls.forEach((el) => cio.observe(el));
  } else {
    counterEls.forEach((el) => {
      el.textContent = el.dataset.count + (el.dataset.suffix || '');
    });
  }

  /* 4. Sliding tab bar; cards that stay glide to their new place, new ones rise in */
  document.querySelectorAll('.tab-nav[data-filter-group]').forEach((nav) => {
    const group = nav.dataset.filterGroup;
    const tabs = Array.from(nav.querySelectorAll('.tab-btn'));
    const items = Array.from(document.querySelectorAll(`[data-filter-item="${group}"]`));
    if (!tabs.length) return;

    const indicator = document.createElement('span');
    indicator.className = 'tab-indicator';
    nav.appendChild(indicator);
    nav.classList.add('has-indicator');

    const moveIndicator = () => {
      const btn = tabs.find((t) => t.classList.contains('active')) || tabs[0];
      const row = btn.offsetTop + btn.offsetHeight - nav.clientHeight; // tabs can wrap on phones
      indicator.style.width = `${btn.offsetWidth}px`;
      indicator.style.transform = `translate(${btn.offsetLeft}px, ${row}px)`;
    };

    // The active tab is bolder. Reserve that width up front so its neighbours don't shift.
    const layoutTabs = () => {
      tabs.forEach((t) => {
        const wasActive = t.classList.contains('active');
        t.style.minWidth = '';
        t.classList.add('active');
        const width = Math.ceil(t.getBoundingClientRect().width);
        t.classList.toggle('active', wasActive);
        t.style.minWidth = width + 'px';
      });
      moveIndicator();
    };

    requestAnimationFrame(layoutTabs);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layoutTabs);
    window.addEventListener('resize', moveIndicator);

    tabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.classList.contains('active')) return;
        const f = btn.dataset.filter;
        const before = new Map();
        items.forEach((el) => {
          if (!el.classList.contains('is-hidden')) before.set(el, el.getBoundingClientRect());
        });

        tabs.forEach((t) => {
          const isActive = t === btn;
          t.classList.toggle('active', isActive);
          t.setAttribute('aria-selected', String(isActive));
        });
        moveIndicator();

        const shown = items.filter((el) => {
          const show =
            f === 'all' ||
            (f === 'featured' && el.dataset.featured === 'true') ||
            el.dataset.category === f;
          el.classList.toggle('is-hidden', !show);
          if (show) el.classList.add('is-visible', 'is-settled');
          return show;
        });
        waiting = waiting.filter((el) => !el.classList.contains('is-visible'));
        requestUpdate();
        if (reduced) return;

        const after = shown.map((el) => el.getBoundingClientRect());
        let order = 0;
        shown.forEach((el, i) => {
          const from = before.get(el);
          const dx = from ? from.left - after[i].left : 0;
          const dy = from ? from.top - after[i].top : 0;
          if (from && Math.abs(dy) < window.innerHeight) {
            if (dx || dy) {
              el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
                duration: 520,
                easing: EASE
              });
            }
          } else {
            el.animate(
              [{ opacity: 0, transform: 'translateY(18px) scale(0.98)' }, { opacity: 1, transform: 'none' }],
              { duration: 480, delay: Math.min(order++ * 40, 280), easing: EASE, fill: 'backwards' }
            );
          }
        });
      });
    });
  });

  /* 5. Universal Native Lightbox Dialog (Credentials Vault + any [data-zoom] photo) */
  let dialog = document.getElementById('cert-lightbox');
  const zoomTriggers = document.querySelectorAll('.cert-card, [data-zoom]');
  if (!dialog && zoomTriggers.length) {
    dialog = document.createElement('dialog');
    dialog.id = 'cert-lightbox';
    dialog.className = 'lightbox';
    dialog.setAttribute('aria-labelledby', 'lb-title');
    dialog.innerHTML =
      '<div class="lb-bar">' +
        '<strong id="lb-title">Preview</strong>' +
        '<div class="lb-actions">' +
          '<a id="lb-verify" class="lb-verify" href="#" target="_blank" rel="noopener noreferrer" hidden>Verify &#8599;</a>' +
          '<button type="button" class="lb-close" id="lb-close">Close</button>' +
        '</div>' +
      '</div>' +
      '<div class="lb-body"><img id="lb-img" src="" alt="" /></div>';
    document.body.appendChild(dialog);
  }

  if (dialog) {
    const img = document.getElementById('lb-img');
    const title = document.getElementById('lb-title');
    const verify = document.getElementById('lb-verify');
    const closeBtn = document.getElementById('lb-close');

    let source = null; // the thumbnail the picture grew out of

    // Where the pop-up starts from and returns to: the thumbnail if it's on screen, else just slightly smaller
    const awayFrame = () => {
      const from = source && source.isConnected ? source.getBoundingClientRect() : null;
      const box = dialog.getBoundingClientRect();
      if (!from || !from.width || from.bottom < 0 || from.top > window.innerHeight) {
        return { opacity: 0, transform: 'scale(0.95)' };
      }
      const dx = from.left + from.width / 2 - (box.left + box.width / 2);
      const dy = from.top + from.height / 2 - (box.top + box.height / 2);
      const scale = Math.min(0.92, Math.max(0.2, from.width / box.width));
      return { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(${scale})` };
    };

    const closeLightbox = () => {
      if (!dialog.open || dialog.classList.contains('is-closing')) return;
      if (reduced) {
        dialog.close();
        return;
      }
      dialog.classList.add('is-closing');
      const out = dialog.animate([{ opacity: 1, transform: 'none' }, awayFrame()], {
        duration: 260,
        easing: 'cubic-bezier(0.4, 0, 0.6, 1)',
        fill: 'forwards'
      });
      out.onfinish = () => {
        dialog.close();
        dialog.classList.remove('is-closing');
        out.cancel();
      };
    };

    const openLightbox = async (from, src, caption, verifyUrl, verifyLabel) => {
      if (dialog.open) return;
      source = from;
      img.src = src;
      img.alt = caption || 'Full-size preview';
      title.textContent = caption || 'Preview';
      if (verifyUrl) {
        verify.href = verifyUrl;
        verify.textContent = (verifyLabel || 'Verify Credential') + ' \u2197';
        verify.hidden = false;
      } else {
        verify.hidden = true;
      }
      if (typeof dialog.showModal !== 'function') return;
      // Give the picture a moment to be ready, so the pop-up opens at its final size
      await Promise.race([img.decode().catch(() => {}), new Promise((done) => setTimeout(done, 220))]);
      if (dialog.open) return;
      dialog.showModal();
      if (!reduced) {
        dialog.animate([awayFrame(), { opacity: 1, transform: 'none' }], { duration: 420, easing: EASE });
      }
    };

    document.querySelectorAll('.cert-card').forEach((card) => {
      card.addEventListener('click', () => {
        openLightbox(card.querySelector('.cert-thumb') || card, card.dataset.full, card.dataset.title, card.dataset.verify, card.dataset.verifyLabel);
      });
    });

    document.querySelectorAll('[data-zoom]').forEach((el) => {
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      const trigger = () => {
        const innerImg = el.tagName === 'IMG' ? el : el.querySelector('img');
        const src = el.dataset.zoom || (innerImg ? innerImg.getAttribute('src') : '');
        const caption = el.dataset.title || (innerImg ? innerImg.getAttribute('alt') : '');
        if (src) openLightbox(el, src, caption, el.dataset.verify, el.dataset.verifyLabel);
      };
      el.addEventListener('click', trigger);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          trigger();
        }
      });
    });

    if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) closeLightbox();
    });
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault(); // Esc closes with the same animation
      closeLightbox();
    });
  }

  /* 6. Portrait slideshow: cross-fades every <img> inside [data-slideshow] */
  document.querySelectorAll('[data-slideshow]').forEach((root) => {
    const stage = root.querySelector('.portrait-stage');
    const slides = Array.from(root.querySelectorAll('.portrait-frame img'));
    if (!stage || slides.length < 2) return;

    root.style.setProperty('--slide-ms', (parseInt(root.dataset.interval, 10) || 4500) + 'ms');

    const controls = document.createElement('div');
    controls.className = 'slide-controls';
    const dots = slides.map((_, i) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'slide-dot';
      dot.setAttribute('aria-label', `Show photo ${i + 1} of ${slides.length}`);
      dot.innerHTML = '<span class="slide-track"><span class="slide-fill"></span></span>';
      dot.addEventListener('click', () => show(i));
      controls.appendChild(dot);
      return dot;
    });

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'slide-toggle';
    toggle.setAttribute('aria-label', 'Pause slideshow');
    toggle.innerHTML =
      '<svg class="icon-pause" viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 0h2.5v10H1.5zM6 0h2.5v10H6z"/></svg>' +
      '<svg class="icon-play" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 0l8 5-8 5z"/></svg>';
    toggle.addEventListener('click', () => {
      const paused = root.classList.toggle('is-paused');
      toggle.setAttribute('aria-label', paused ? 'Play slideshow' : 'Pause slideshow');
    });
    controls.appendChild(toggle);
    stage.insertAdjacentElement('afterend', controls);

    let current = 0;
    const show = (i) => {
      const previous = current;
      current = (i + slides.length) % slides.length;
      const changed = previous !== current;
      slides.forEach((img, n) => {
        img.classList.toggle('is-active', n === current);
        if (changed) img.classList.toggle('is-prev', n === previous);
        img.setAttribute('aria-hidden', String(n !== current));
      });
      if (changed && !reduced) {
        slides[current].animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease' });
      }
      dots.forEach((dot) => {
        dot.classList.remove('is-active');
        dot.removeAttribute('aria-current');
      });
      void controls.offsetWidth; // restart the bar even when the same photo is picked again
      dots[current].classList.add('is-active');
      dots[current].setAttribute('aria-current', 'true');
      stage.dataset.zoom = slides[current].getAttribute('src'); // click-to-zoom opens the photo on screen
    };

    controls.addEventListener('animationend', () => {
      const from = current;
      const next = slides[(current + 1) % slides.length];
      if (document.querySelector('dialog[open]')) show(current);
      else if (next.complete) show(current + 1);
      else next.decode().catch(() => {}).then(() => { if (current === from) show(current + 1); });
    });

    // Hold while the visitor is looking closely (mouse over the photo, or keyboard focus)
    const hold = (on) => root.classList.toggle('is-held', on);
    stage.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hold(true); });
    stage.addEventListener('pointerleave', () => hold(false));
    root.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) hold(true); });
    root.addEventListener('focusout', () => hold(false));

    root.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') show(current + 1);
      else if (e.key === 'ArrowLeft') show(current - 1);
    });

    // The photo leans gently toward the mouse
    if (!reduced) {
      const lean = (x, y) => {
        stage.style.setProperty('--tilt-x', `${-y * 5}deg`);
        stage.style.setProperty('--tilt-y', `${x * 6}deg`);
        stage.style.setProperty('--shift-x', `${-x * 10}px`);
        stage.style.setProperty('--shift-y', `${-y * 10}px`);
      };
      stage.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        const box = root.getBoundingClientRect();
        lean((e.clientX - box.left) / box.width - 0.5, (e.clientY - box.top) / stage.offsetHeight - 0.5);
      });
      stage.addEventListener('pointerleave', () => lean(0, 0));
    }

    let startX = null;
    stage.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      if (startX === null) return;
      const dx = e.changedTouches[0].clientX - startX;
      startX = null;
      if (Math.abs(dx) > 40) show(current + (dx < 0 ? 1 : -1));
    });

    show(0);
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-ready')));
  });

  /* 7. Fetch the next page as soon as someone points at its link, so it opens right away */
  const pageLinks = 'a[href^="./"]';
  if (HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) {
    const rules = document.createElement('script');
    rules.type = 'speculationrules';
    rules.textContent = JSON.stringify({
      prefetch: [{ where: { selector_matches: pageLinks }, eagerness: 'moderate' }]
    });
    document.head.appendChild(rules);
  } else {
    const fetched = new Set([location.pathname]);
    document.addEventListener('pointerover', (e) => {
      const link = e.target.closest && e.target.closest(pageLinks);
      if (!link || fetched.has(link.pathname)) return;
      fetched.add(link.pathname);
      const hint = document.createElement('link');
      hint.rel = 'prefetch';
      hint.href = link.pathname;
      document.head.appendChild(hint);
    }, { passive: true });
  }
})();
