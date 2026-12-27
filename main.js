/* ==========================================================================
   Nguyễn Bình — Fluid UI Motion, Counters, Sliding Tabs & Lightbox
   Lightweight, zero-dependency, respects prefers-reduced-motion
   ========================================================================== */
(function () {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduced) {
    document.documentElement.classList.add('js-anim');
  }

  /* 1. Top reading progress hairline & sticky header depth */
  const progressBar = document.querySelector('.scroll-progress');
  const header = document.querySelector('.site-header');
  const onScroll = () => {
    const y = window.scrollY || window.pageYOffset;
    if (header) header.classList.toggle('is-scrolled', y > 10);
    if (progressBar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      progressBar.style.transform = `scaleX(${pct})`;
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* 2. Staggered scroll-reveal choreography (bulletproof on hash jumps & fast scroll) */
  const revealEls = Array.from(document.querySelectorAll('[data-reveal]'));
  const checkVisible = () => {
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const hashId = window.location.hash ? window.location.hash.slice(1) : '';
    revealEls.forEach((el) => {
      if (el.classList.contains('is-visible')) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < vh + 80 || (hashId && el.id === hashId)) {
        el.classList.add('is-visible');
      }
    });
  };

  if (!reduced && 'IntersectionObserver' in window && revealEls.length) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: '0px 0px 80px 0px' }
    );
    revealEls.forEach((el) => {
      const delay = el.getAttribute('data-delay');
      if (delay) el.style.setProperty('--delay', delay + 'ms');
      io.observe(el);
    });
    window.addEventListener('scroll', checkVisible, { passive: true });
    window.addEventListener('hashchange', checkVisible);
    requestAnimationFrame(checkVisible);
    setTimeout(checkVisible, 250);
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  /* 3. Smooth count-up numbers on key impact stats */
  const counterEls = document.querySelectorAll('[data-count]');
  const animateCount = (el) => {
    const target = parseFloat(el.dataset.count);
    const decimals = (el.dataset.count.split('.')[1] || '').length;
    const suffix = el.dataset.suffix || '';
    if (reduced || Number.isNaN(target)) {
      el.textContent = el.dataset.count + suffix;
      return;
    }
    const duration = 950;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = target * eased;
      el.textContent = (decimals ? val.toFixed(decimals) : Math.round(val)) + suffix;
      if (t < 1) requestAnimationFrame(step);
      else el.textContent = el.dataset.count + suffix;
    };
    requestAnimationFrame(step);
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
      { threshold: 0.3 }
    );
    counterEls.forEach((el) => cio.observe(el));
  } else {
    counterEls.forEach((el) => {
      el.textContent = el.dataset.count + (el.dataset.suffix || '');
    });
  }

  /* 4. Fluid sliding tab bar & category filtering */
  document.querySelectorAll('.tab-nav[data-filter-group]').forEach((nav) => {
    const group = nav.dataset.filterGroup;
    const tabs = Array.from(nav.querySelectorAll('.tab-btn'));
    const items = Array.from(document.querySelectorAll(`[data-filter-item="${group}"]`));
    if (!tabs.length) return;

    const indicator = document.createElement('span');
    indicator.className = 'tab-indicator';
    nav.appendChild(indicator);
    nav.classList.add('has-indicator');

    const moveIndicator = (btn) => {
      if (!btn) return;
      indicator.style.width = `${btn.offsetWidth}px`;
      indicator.style.transform = `translateX(${btn.offsetLeft}px)`;
    };

    const activeInitial = tabs.find((t) => t.classList.contains('active')) || tabs[0];
    requestAnimationFrame(() => moveIndicator(activeInitial));
    window.addEventListener('resize', () => {
      const cur = tabs.find((t) => t.classList.contains('active')) || tabs[0];
      moveIndicator(cur);
    });

    tabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        const f = btn.dataset.filter;
        tabs.forEach((t) => {
          const isActive = t === btn;
          t.classList.toggle('active', isActive);
          t.setAttribute('aria-selected', String(isActive));
        });
        moveIndicator(btn);

        items.forEach((el) => {
          const show =
            f === 'all' ||
            (f === 'featured' && el.dataset.featured === 'true') ||
            el.dataset.category === f;
          el.classList.toggle('is-hidden', !show);
          if (show) el.classList.add('is-visible');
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

    const openLightbox = (src, caption, verifyUrl, verifyLabel) => {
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
      if (typeof dialog.showModal === 'function') dialog.showModal();
    };

    document.querySelectorAll('.cert-card').forEach((card) => {
      card.addEventListener('click', () => {
        openLightbox(card.dataset.full, card.dataset.title, card.dataset.verify, card.dataset.verifyLabel);
      });
    });

    document.querySelectorAll('[data-zoom]').forEach((el) => {
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      const trigger = () => {
        const innerImg = el.tagName === 'IMG' ? el : el.querySelector('img');
        const src = el.dataset.zoom || (innerImg ? innerImg.getAttribute('src') : '');
        const caption = el.dataset.title || (innerImg ? innerImg.getAttribute('alt') : '');
        if (src) openLightbox(src, caption, el.dataset.verify, el.dataset.verifyLabel);
      };
      el.addEventListener('click', trigger);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          trigger();
        }
      });
    });

    if (closeBtn) closeBtn.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
  }
})();
