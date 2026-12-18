/* ===================================================================
   ClimbFit — main.js v3
   Theme toggle · Analytics (Clarity + GA4) · Visitor Attribution
   Functional Contact & Newsletter Forms · Interactive UI Controls
   =================================================================== */

window.CLIMBFIT_CONFIG = Object.assign({
  // Deployed Google Apps Script Web App URL (from scripts/contact-apps-script.gs)
  formEndpoint: 'https://script.google.com/macros/s/AKfycbwzqQ5hj04VmRedyJKDirngzdf1zesG5DvIyIgEKPxdFqGhdyr9GJcIcOEymXZ-WNT5/exec',
  // Google Tag container ID (loaded in HTML <head>)
  gtmContainerId: 'GTM-5S4N9QNB',
  // Optional direct GA4 Measurement ID (e.g. 'G-XXXXXXXXXX') if not configured inside GTM
  ga4MeasurementId: ''
}, window.CLIMBFIT_CONFIG || {});

/* Inject sr-only utility if not already present via CSS */
(function injectSrOnly() {
  if (!document.getElementById('cf-sr-only-style')) {
    const s = document.createElement('style');
    s.id = 'cf-sr-only-style';
    s.textContent = '.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}';
    document.head.appendChild(s);
  }
})();

(function () {
  'use strict';

  /* ── Theme Toggle ─────────────────────────────────────────────── */
  const THEME_KEY = 'cf-theme';

  function getPreferredTheme() {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored) return stored;
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    const toggles = document.querySelectorAll('.theme-toggle');
    toggles.forEach(btn => {
      const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
      btn.setAttribute('aria-label', label);
      const icon = btn.querySelector('.icon-sun, .icon-moon');
      if (icon) {
        icon.className = theme === 'dark' ? 'icon-moon' : 'icon-sun';
        icon.innerHTML = theme === 'dark' ? moonSVG() : sunSVG();
        icon.setAttribute('aria-hidden', 'true');
      }
    });
  }

  function sunSVG() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="5"/>
      <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
      <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
    </svg>`;
  }

  function moonSVG() {
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
    </svg>`;
  }

  // Apply on load
  applyTheme(getPreferredTheme());

  /* ── Visitor Attribution, Microsoft Clarity & GA4 Analytics ────── */
  const VISITOR_ID_KEY = 'cf_visitor_id';
  const VISIT_COUNT_KEY = 'cf_visit_count';
  const ATTR_KEY = 'cf_first_attribution';
  const CLARITY_TAG_KEYS = new Set([
    'inquiry_type', 'board_size_interest', 'submission_ref',
    'cta_name', 'article_id', 'faq_topic', 'consent_choice'
  ]);

  function getOrCreateVisitorId() {
    try {
      let id = localStorage.getItem(VISITOR_ID_KEY);
      if (!id) {
        id = 'v_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        localStorage.setItem(VISITOR_ID_KEY, id);
      }
      return id;
    } catch (_) {
      return 'v_anon_' + Date.now().toString(36);
    }
  }

  function incrementSessionVisitCount() {
    try {
      const current = parseInt(localStorage.getItem(VISIT_COUNT_KEY) || '0', 10) || 0;
      if (!sessionStorage.getItem('cf_session_counted')) {
        const next = current + 1;
        localStorage.setItem(VISIT_COUNT_KEY, String(next));
        sessionStorage.setItem('cf_session_counted', '1');
        return next;
      }
      return Math.max(1, current);
    } catch (_) {
      return 1;
    }
  }

  function captureAttribution() {
    const params = new URLSearchParams(window.location.search);
    const currentUtm = {
      utmSource: params.get('utm_source') || '',
      utmMedium: params.get('utm_medium') || '',
      utmCampaign: params.get('utm_campaign') || '',
      utmTerm: params.get('utm_term') || '',
      utmContent: params.get('utm_content') || '',
      gclid: params.get('gclid') || '',
      fbclid: params.get('fbclid') || ''
    };
    let referrerDomain = '';
    if (document.referrer) {
      try {
        referrerDomain = new URL(document.referrer).hostname.replace(/^www\./, '');
      } catch (_) {}
    }
    const fresh = {
      ...currentUtm,
      landingPage: window.location.pathname || '/',
      referrer: document.referrer || '',
      referrerDomain: referrerDomain === window.location.hostname.replace(/^www\./, '') ? '' : referrerDomain
    };
    try {
      const existingRaw = localStorage.getItem(ATTR_KEY);
      if (existingRaw) {
        const existing = JSON.parse(existingRaw);
        const merged = {
          landingPage: existing.landingPage || fresh.landingPage,
          referrer: existing.referrer || fresh.referrer,
          referrerDomain: existing.referrerDomain || fresh.referrerDomain,
          utmSource: fresh.utmSource || existing.utmSource || '',
          utmMedium: fresh.utmMedium || existing.utmMedium || '',
          utmCampaign: fresh.utmCampaign || existing.utmCampaign || '',
          utmTerm: fresh.utmTerm || existing.utmTerm || '',
          utmContent: fresh.utmContent || existing.utmContent || '',
          gclid: fresh.gclid || existing.gclid || '',
          fbclid: fresh.fbclid || existing.fbclid || ''
        };
        localStorage.setItem(ATTR_KEY, JSON.stringify(merged));
        return merged;
      }
      localStorage.setItem(ATTR_KEY, JSON.stringify(fresh));
      return fresh;
    } catch (_) {
      return fresh;
    }
  }

  function getVisitorContext() {
    const attr = captureAttribution();
    const visitorId = getOrCreateVisitorId();
    const visitCount = incrementSessionVisitCount();
    let timezone = '';
    try {
      timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch (_) {}
    const w = window.innerWidth || 0;
    const screenBucket = w < 640 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop';
    return {
      visitorId,
      visitCount,
      pageUrl: window.location.href,
      pageName: window.location.pathname.split('/').pop() || 'index.html',
      landingPage: attr.landingPage,
      referrer: attr.referrer,
      referrerDomain: attr.referrerDomain,
      utmSource: attr.utmSource,
      utmMedium: attr.utmMedium,
      utmCampaign: attr.utmCampaign,
      utmTerm: attr.utmTerm,
      utmContent: attr.utmContent,
      timezone,
      language: navigator.language || '',
      screenSize: `${window.innerWidth}x${window.innerHeight}`,
      screenBucket,
      theme: document.documentElement.getAttribute('data-theme') || 'dark'
    };
  }

  function initGA4() {
    const id = (window.CLIMBFIT_CONFIG && window.CLIMBFIT_CONFIG.ga4MeasurementId || '').trim();
    if (!id || !/^G-[A-Z0-9]+$/i.test(id)) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id, { anonymize_ip: true, send_page_view: true });
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    document.head.appendChild(s);
  }

  window.cfTrack = function cfTrack(eventName, params = {}, options = {}) {
    if (!eventName) return;
    try {
      if (typeof window.clarity === 'function') {
        Object.entries(params || {}).forEach(([k, v]) => {
          if (v !== undefined && v !== null && v !== '' && CLARITY_TAG_KEYS.has(k)) {
            window.clarity('set', k, String(v).slice(0, 80));
          }
        });
        window.clarity('event', String(eventName));
        if (options.upgradeReason) {
          window.clarity('upgrade', String(options.upgradeReason));
        }
      }
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push(Object.assign({ event: String(eventName) }, params || {}));
      if (typeof window.gtag === 'function') {
        window.gtag('event', String(eventName), params || {});
      }
    } catch (_) {}
  };

  function initClaritySessionTags(ctx) {
    try {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({
        event: 'cf_visitor_context',
        page_name: ctx.pageName,
        theme: ctx.theme,
        visit_type: ctx.visitCount > 1 ? 'returning' : 'new',
        screen_bucket: ctx.screenBucket,
        utm_source: ctx.utmSource || '',
        utm_medium: ctx.utmMedium || '',
        utm_campaign: ctx.utmCampaign || '',
        referrer_domain: ctx.referrerDomain || '',
        timezone: ctx.timezone || '',
        language: ctx.language || ''
      });
      if (typeof window.clarity === 'function') {
        window.clarity('set', 'page_name', ctx.pageName);
        window.clarity('set', 'theme', ctx.theme);
        window.clarity('set', 'visit_type', ctx.visitCount > 1 ? 'returning' : 'new');
        window.clarity('set', 'screen_bucket', ctx.screenBucket);
        if (ctx.utmSource) window.clarity('set', 'utm_source', ctx.utmSource);
        if (ctx.utmMedium) window.clarity('set', 'utm_medium', ctx.utmMedium);
        if (ctx.utmCampaign) window.clarity('set', 'utm_campaign', ctx.utmCampaign);
        if (ctx.referrerDomain) window.clarity('set', 'referrer_domain', ctx.referrerDomain);
        if (ctx.timezone) window.clarity('set', 'timezone', ctx.timezone);
        if (ctx.language) window.clarity('set', 'language', ctx.language);
      }
    } catch (_) {}
  }

  const initialVisitorCtx = getVisitorContext();
  window.cfGetVisitorContext = getVisitorContext;
  initGA4();
  initClaritySessionTags(initialVisitorCtx);

  document.addEventListener('DOMContentLoaded', () => {

    /* ── Bind theme toggle buttons ──────────────────────────────── */
    document.querySelectorAll('.theme-toggle').forEach(btn => {
      btn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') || 'dark';
        applyTheme(current === 'dark' ? 'light' : 'dark');
      });
    });

    /* ── Navbar scroll effect ───────────────────────────────────── */
    const nav = document.querySelector('.site-nav');
    if (nav) {
      const onScroll = () => {
        nav.classList.toggle('scrolled', window.scrollY > 20);
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }

    /* ── Active nav link & dropdown highlights ─────────────────── */
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.nav-links a').forEach(link => {
      const href = link.getAttribute('href');
      const isMatch = href === currentPage ||
        (currentPage === '' && href === 'index.html') ||
        (href === 'training-board.html' && currentPage === 'wall.html') ||
        (href === 'wall.html' && currentPage === 'training-board.html') ||
        (href === 'services.html' && currentPage === 'offerings.html') ||
        (href === 'offerings.html' && currentPage === 'services.html');
      if (isMatch) {
        link.classList.add('active');
        link.setAttribute('aria-current', 'page');
      }
    });

    // Highlight parent dropdown trigger when child page is active
    const servicesPages = ['services.html', 'training-board.html', 'wall.html', 'offerings.html'];
    const companyPages = ['about.html', 'blog.html', 'support.html'];
    if (servicesPages.includes(currentPage)) {
      const sBtn = document.getElementById('services-menu-btn');
      if (sBtn) sBtn.classList.add('is-active');
    }
    if (companyPages.includes(currentPage)) {
      const cBtn = document.getElementById('company-menu-btn');
      if (cBtn) cBtn.classList.add('is-active');
    }

    /* ── Dropdown interactions (click/tap toggle & outside click) ─ */
    const dropdowns = document.querySelectorAll('.nav-dropdown');
    dropdowns.forEach(dropdown => {
      const trigger = dropdown.querySelector('.nav-dropdown-trigger');
      if (!trigger) return;
      trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = dropdown.classList.contains('is-open');
        dropdowns.forEach(d => {
          if (d !== dropdown) {
            d.classList.remove('is-open');
            const otherBtn = d.querySelector('.nav-dropdown-trigger');
            if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
          }
        });
        dropdown.classList.toggle('is-open', !isOpen);
        trigger.setAttribute('aria-expanded', String(!isOpen));
      });
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.nav-dropdown')) {
        dropdowns.forEach(d => {
          d.classList.remove('is-open');
          const btn = d.querySelector('.nav-dropdown-trigger');
          if (btn) btn.setAttribute('aria-expanded', 'false');
        });
      }
    });

    // Close dropdown on item click and smooth-scroll to page anchors
    document.querySelectorAll('.nav-dropdown-item').forEach(item => {
      item.addEventListener('click', (e) => {
        dropdowns.forEach(d => {
          d.classList.remove('is-open');
          const btn = d.querySelector('.nav-dropdown-trigger');
          if (btn) btn.setAttribute('aria-expanded', 'false');
        });
        const href = item.getAttribute('href');
        if (href && href.includes('#')) {
          const [path, hash] = href.split('#');
          const isCurrentPage = !path || path === currentPage || (currentPage === 'training-board.html' && path === 'training-board.html');
          if (isCurrentPage && hash) {
            const target = document.getElementById(hash);
            if (target) {
              e.preventDefault();
              target.scrollIntoView({ behavior: 'smooth', block: 'start' });
              history.pushState(null, '', '#' + hash);
            }
          }
        }
      });
    });

    /* ── Mobile menu toggle ─────────────────────────────────────── */
    const menuBtn = document.querySelector('.nav-menu-btn');
    const navLinks = document.querySelector('.nav-links');
    function closeMobileMenu() {
      if (!menuBtn || !navLinks) return;
      navLinks.classList.remove('open');
      menuBtn.classList.remove('is-open');
      menuBtn.setAttribute('aria-expanded', 'false');
    }
    if (menuBtn && navLinks) {
      menuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = navLinks.classList.toggle('open');
        menuBtn.classList.toggle('is-open', open);
        menuBtn.setAttribute('aria-expanded', String(open));
      });
      navLinks.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', closeMobileMenu);
      });
      document.addEventListener('click', (e) => {
        if (navLinks.classList.contains('open') && !e.target.closest('.site-nav')) {
          closeMobileMenu();
        }
      });
      window.addEventListener('resize', () => {
        if (window.innerWidth > 768) closeMobileMenu();
      });
    }

    /* ── Scroll-reveal ──────────────────────────────────────────── */
    const reveals = document.querySelectorAll('.reveal');
    if (reveals.length) {
      const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

      reveals.forEach(el => revealObserver.observe(el));
    }

    /* ── Counter animation ──────────────────────────────────────── */
    const counters = document.querySelectorAll('[data-count]');
    if (counters.length) {
      const countObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            animateCounter(entry.target);
            countObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.5 });

      counters.forEach(el => countObserver.observe(el));
    }

    function animateCounter(el) {
      const target   = parseFloat(el.getAttribute('data-count'));
      const suffix   = el.getAttribute('data-suffix') || '';
      const prefix   = el.getAttribute('data-prefix') || '';
      const decimals = el.getAttribute('data-decimals') ? parseInt(el.getAttribute('data-decimals')) : 0;
      const duration = 1800;
      const start    = performance.now();

      function step(now) {
        const elapsed  = now - start;
        const progress = Math.min(elapsed / duration, 1);
        // Ease out expo
        const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
        const value  = target * eased;
        el.textContent = prefix + value.toFixed(decimals) + suffix;
        if (progress < 1) requestAnimationFrame(step);
      }

      requestAnimationFrame(step);
    }

    /* ── Parallax hero ──────────────────────────────────────────── */
    const heroImg = document.querySelector('.hero-parallax');
    if (heroImg) {
      window.addEventListener('scroll', () => {
        const y = window.scrollY;
        heroImg.style.transform = `translateY(${y * 0.25}px) scale(1.04)`;
      }, { passive: true });
    }

    /* ── Glowing hold dots interactive ─────────────────────────── */
    // small decorative glowing dots that respond to mouse
    const glowDots = document.querySelectorAll('.hold-dot');
    if (glowDots.length) {
      document.addEventListener('mousemove', (e) => {
        glowDots.forEach(dot => {
          const rect = dot.getBoundingClientRect();
          const cx   = rect.left + rect.width / 2;
          const cy   = rect.top  + rect.height / 2;
          const dist = Math.sqrt((e.clientX - cx) ** 2 + (e.clientY - cy) ** 2);
          const proximity = Math.max(0, 1 - dist / 300);
          dot.style.setProperty('--prox', proximity);
        });
      });
    }

    /* ── Smooth anchor links ────────────────────────────────────── */
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', e => {
        const target = document.querySelector(anchor.getAttribute('href'));
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });

    /* ── Accessible form validation + live submission + Clarity ── */
    const contactForm = document.querySelector('#contact-form');
    if (contactForm) {
      let formStarted = false;
      const statusBanner = document.getElementById('form-submit-status');

      // Capture optional interest / board size metadata from URL query (?interest=board&size=Size%20M)
      const urlParams = new URLSearchParams(window.location.search);
      let inferredInterest = urlParams.get('interest') || '';
      const qSize = urlParams.get('size');
      if (qSize) {
        const msgBox = document.getElementById('contact-message');
        if (msgBox && !msgBox.value.trim()) {
          msgBox.value = `Interested in: ${qSize}. `;
        }
        window.cfTrack('board_config_to_contact', { board_size_interest: qSize });
      }

      // Click triggers on about.html (e.g. "Request App Early Access")
      document.querySelectorAll('[data-prefill-interest]').forEach(trigger => {
        trigger.addEventListener('click', (e) => {
          const val = trigger.getAttribute('data-prefill-interest');
          if (val) inferredInterest = val;
          if (val === 'app') {
            const msgBox = document.getElementById('contact-message');
            if (msgBox && !msgBox.value.trim()) {
              msgBox.value = 'Interested in ClimbFit Mobile App early access. ';
            }
          }
          window.cfTrack('app_early_access_click', { inquiry_type: val || 'app', cta_name: trigger.textContent.trim().slice(0, 40) });
          const target = document.getElementById('contact');
          if (target) {
            e.preventDefault();
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            const nameInput = document.getElementById('contact-name');
            if (nameInput) setTimeout(() => nameInput.focus(), 350);
          }
        });
      });

      function setError(inputId, errorId, message) {
        const input = document.getElementById(inputId);
        const error = document.getElementById(errorId);
        if (!input || !error) return;
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', errorId);
        error.textContent = message;
        error.style.display = 'block';
      }

      function clearError(inputId, errorId) {
        const input = document.getElementById(inputId);
        const error = document.getElementById(errorId);
        if (!input || !error) return;
        input.removeAttribute('aria-invalid');
        error.textContent = '';
        error.style.display = 'none';
      }

      function buildMailtoFallback(payload) {
        const subj = encodeURIComponent(`[ClimbFit Inquiry] ${payload.name}${payload.organization ? ' - ' + payload.organization : ''}`);
        const body = encodeURIComponent(
          `Name: ${payload.name}\nEmail: ${payload.email}\nOrganization: ${payload.organization || '-'}\nInterest: ${payload.interestLabel || payload.type || '-'}\n\n${payload.message}`
        );
        return `mailto:anind@climbfit.in?subject=${subj}&body=${body}`;
      }

      // Track first interaction with contact form
      contactForm.addEventListener('focusin', () => {
        if (formStarted) return;
        formStarted = true;
        window.cfTrack('contact_form_start');
      });

      // Live validation on blur
      contactForm.querySelectorAll('[required]').forEach(field => {
        field.addEventListener('blur', () => {
          const errorId = field.id === 'contact-message' ? 'message-hint' : field.id.replace('contact-', '') + '-error';
          if (!field.value.trim()) {
            setError(field.id, errorId, `${field.labels[0]?.textContent?.replace(' *', '') || 'This field'} is required.`);
          } else if (field.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(field.value.trim())) {
            setError(field.id, errorId, 'Please enter a valid email address.');
          } else {
            clearError(field.id, errorId);
          }
        });
      });

      contactForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (statusBanner) {
          statusBanner.hidden = true;
          statusBanner.innerHTML = '';
        }

        // 1. Anti-spam Honeypot Check
        const honeypot = contactForm.querySelector('input[name="_gotcha"]');
        if (honeypot && honeypot.value.trim() !== '') {
          contactForm.style.display = 'none';
          const successPanel = document.getElementById('form-success');
          if (successPanel) successPanel.style.display = 'block';
          return;
        }

        // 2. Client-side Rate Limiting (prevent duplicate spam submits within 45s)
        const lastSubmit = parseInt(sessionStorage.getItem('cf_last_submit') || '0', 10);
        const now = Date.now();
        if (now - lastSubmit < 45000) {
          if (statusBanner) {
            statusBanner.textContent = 'You recently sent an inquiry. Please wait a moment before submitting again, or call +91 8982 789 640.';
            statusBanner.hidden = false;
          }
          return;
        }

        let hasError = false;
        [['contact-name', 'name-error'], ['contact-email', 'email-error'], ['contact-message', 'message-hint']].forEach(([id, errId]) => {
          const input = document.getElementById(id);
          if (!input) return;
          clearError(id, errId);
          if (!input.value.trim()) {
            setError(id, errId, `${input.labels[0]?.textContent?.replace(' *', '') || 'This field'} is required.`);
            hasError = true;
          } else if (input.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.value.trim())) {
            setError(id, errId, 'Please enter a valid email address.');
            hasError = true;
          }
        });

        if (hasError) {
          window.cfTrack('contact_form_validation_error');
          const firstInvalid = contactForm.querySelector('[aria-invalid="true"]');
          if (firstInvalid) firstInvalid.focus();
          return;
        }

        const submissionRef = 'CF-' + now.toString(36).toUpperCase().slice(-6);
        const ctx = getVisitorContext();
        const typeVal = inferredInterest || 'general';
        const interestMap = {
          board: 'Standard Wall / Training Board',
          app: 'Mobile App Early Access',
          school: 'School / University PE Program',
          gym: 'Commercial Gym',
          demo: 'Demo Request',
          other: 'Spares / General'
        };
        const interestLabel = interestMap[typeVal] || 'General Inquiry';

        const payload = {
          formType: 'contact',
          submissionRef,
          name: document.getElementById('contact-name').value.trim(),
          email: document.getElementById('contact-email').value.trim(),
          organization: (document.getElementById('contact-org')?.value || '').trim(),
          type: typeVal,
          interestLabel,
          message: document.getElementById('contact-message').value.trim(),
          _gotcha: '',
          ...ctx
        };

        // Fire Clarity submit click + tag session with non-PII submission_ref & upgrade recording
        window.cfTrack(
          'contact_form_submit_click',
          { inquiry_type: payload.type, submission_ref: submissionRef },
          { upgradeReason: 'contact_submit' }
        );

        const endpoint = (window.CLIMBFIT_CONFIG && window.CLIMBFIT_CONFIG.formEndpoint || '').trim();
        if (!endpoint) {
          window.cfTrack('contact_form_unconfigured', { inquiry_type: payload.type, submission_ref: submissionRef });
          if (statusBanner) {
            statusBanner.innerHTML =
              `Form webhook isn't connected yet. <a href="${buildMailtoFallback(payload)}">Click here to send via your email app to anind@climbfit.in →</a>`;
            statusBanner.hidden = false;
          }
          return;
        }

        const btn = document.getElementById('contact-submit');
        const successPanel = document.getElementById('form-success');
        const originalBtnHtml = btn.innerHTML;
        btn.disabled = true;
        btn.textContent = 'Sending…';

        try {
          const resp = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
          });
          let result = { ok: resp.ok };
          try {
            result = await resp.json();
          } catch (_) {}

          if (!resp.ok || result.ok === false) {
            throw new Error(result.error || `HTTP ${resp.status}`);
          }

          sessionStorage.setItem('cf_last_submit', String(now));
          window.cfTrack('contact_form_submitted', { inquiry_type: payload.type, submission_ref: submissionRef });
          window.cfTrack('generate_lead', { currency: 'INR', value: 1, inquiry_type: payload.type });

          contactForm.style.display = 'none';
          const firstName = payload.name.split(/\s+/)[0];
          const titleEl = document.getElementById('form-success-title');
          if (titleEl) {
            titleEl.textContent = firstName ? `Thank you for reaching out, ${firstName}!` : 'Thank you for reaching out!';
          }
          const noteEl = document.getElementById('form-success-note');
          if (noteEl) {
            noteEl.textContent = "We're excited to hear from you — someone on our team will write back soon.";
          }
          if (successPanel) {
            successPanel.style.display = 'block';
            successPanel.focus();
          }
        } catch (err) {
          window.cfTrack('contact_form_error', { inquiry_type: payload.type, submission_ref: submissionRef });
          btn.disabled = false;
          btn.innerHTML = originalBtnHtml;
          if (statusBanner) {
            statusBanner.innerHTML =
              `We couldn't submit automatically right now. Please try again or <a href="${buildMailtoFallback(payload)}">send directly via email to anind@climbfit.in →</a>`;
            statusBanner.hidden = false;
          }
        }
      });
    }

    /* ── Products & Services Interactive Accordion ──────────────── */
    const accordionItems = document.querySelectorAll('.service-accordion-item');
    const mediaImages = document.querySelectorAll('.services-media-img');
    const mediaBadge = document.getElementById('services-active-badge');

    if (accordionItems.length && mediaImages.length) {
      function activateAccordion(index) {
        accordionItems.forEach((item, i) => {
          const isActive = (i === index);
          item.classList.toggle('is-active', isActive);
          item.setAttribute('aria-expanded', String(isActive));
        });
        mediaImages.forEach((img, i) => {
          img.classList.toggle('is-active', i === index);
        });
        if (mediaBadge && accordionItems[index]) {
          const tagText = accordionItems[index].getAttribute('data-tag') || '';
          mediaBadge.textContent = tagText;
        }
      }

      accordionItems.forEach((item, index) => {
        item.addEventListener('mouseenter', () => activateAccordion(index));
        item.addEventListener('focusin', () => activateAccordion(index));
        item.addEventListener('click', (e) => {
          // Allow internal link clicks to navigate naturally
          if (e.target.closest('a')) return;
          activateAccordion(index);
        });
        item.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            if (e.target.closest('a')) return;
            e.preventDefault();
            activateAccordion(index);
          }
        });
      });
    }

    /* ── Editorial Services Carousel Controls & Drag-to-Scroll (Fallback) ── */
    const servPrev = document.getElementById('services-prev');
    const servNext = document.getElementById('services-next');
    const servTrack = document.getElementById('services-track');
    if (servTrack) {
      if (servPrev && servNext) {
        servPrev.addEventListener('click', () => {
          const cardWidth = servTrack.querySelector('.sec-card')?.offsetWidth || 400;
          servTrack.scrollBy({ left: -(cardWidth + 24), behavior: 'smooth' });
        });
        servNext.addEventListener('click', () => {
          const cardWidth = servTrack.querySelector('.sec-card')?.offsetWidth || 400;
          servTrack.scrollBy({ left: (cardWidth + 24), behavior: 'smooth' });
        });
      }

      // Drag to scroll functionality
      let isDown = false;
      let startX = 0;
      let scrollLeftPos = 0;
      let dragDistance = 0;

      servTrack.addEventListener('mousedown', (e) => {
        isDown = true;
        servTrack.classList.add('is-dragging');
        startX = e.pageX - servTrack.offsetLeft;
        scrollLeftPos = servTrack.scrollLeft;
        dragDistance = 0;
      });

      window.addEventListener('mouseup', () => {
        if (!isDown) return;
        isDown = false;
        servTrack.classList.remove('is-dragging');
      });

      servTrack.addEventListener('mouseleave', () => {
        if (!isDown) return;
        isDown = false;
        servTrack.classList.remove('is-dragging');
      });

      servTrack.addEventListener('mousemove', (e) => {
        if (!isDown) return;
        e.preventDefault();
        const x = e.pageX - servTrack.offsetLeft;
        const walk = (x - startX) * 1.5;
        dragDistance = Math.abs(x - startX);
        servTrack.scrollLeft = scrollLeftPos - walk;
      });

      // Prevent accidental link clicks during drag
      servTrack.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', (e) => {
          if (dragDistance > 6) {
            e.preventDefault();
            e.stopPropagation();
          }
        });
      });
    }

    /* ── Blog & Stories Interactive Logic ──────────────────────── */
    const blogPills = document.querySelectorAll('.blog-pill-btn');
    const blogCards = document.querySelectorAll('.story-card');
    const blogSearch = document.getElementById('blog-search');
    const articleModal = document.getElementById('article-modal');
    const articleModalClose = document.getElementById('article-modal-close');
    const articleModalBody = document.getElementById('article-modal-body');

    if (blogCards.length) {
      let activeCategory = 'all';
      let searchQuery = '';

      const filterStories = () => {
        blogCards.forEach(card => {
          const category = card.dataset.category || '';
          const text = (card.innerText || '').toLowerCase();
          const matchesCategory = activeCategory === 'all' || category.includes(activeCategory);
          const matchesSearch = !searchQuery || text.includes(searchQuery);

          if (matchesCategory && matchesSearch) {
            card.style.display = '';
          } else {
            card.style.display = 'none';
          }
        });
      };

      blogPills.forEach(pill => {
        pill.addEventListener('click', () => {
          blogPills.forEach(p => p.classList.remove('active'));
          pill.classList.add('active');
          activeCategory = pill.dataset.filter || 'all';
          filterStories();
        });
      });

      if (blogSearch) {
        blogSearch.addEventListener('input', (e) => {
          searchQuery = e.target.value.toLowerCase().trim();
          filterStories();
        });
      }
    }

    // Article Reader Modal
    document.querySelectorAll('[data-read-article]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const articleId = btn.getAttribute('data-read-article');
        const template = document.getElementById(articleId);
        if (template && articleModal && articleModalBody) {
          articleModalBody.innerHTML = template.innerHTML;
          articleModal.classList.add('is-open');
          document.body.style.overflow = 'hidden';
          window.cfTrack('article_opened', { article_id: articleId });
        }
      });
    });

    const closeModal = () => {
      if (articleModal) {
        articleModal.classList.remove('is-open');
        document.body.style.overflow = '';
      }
    };

    if (articleModalClose) {
      articleModalClose.addEventListener('click', closeModal);
    }
    if (articleModal) {
      articleModal.addEventListener('click', (e) => {
        if (e.target === articleModal) closeModal();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && articleModal && articleModal.classList.contains('is-open')) {
        closeModal();
      }
    });

    // Newsletter submit (Blog page)
    const blogNewsletterForm = document.getElementById('blog-newsletter-form');
    if (blogNewsletterForm) {
      blogNewsletterForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = blogNewsletterForm.querySelector('input[type="email"]');
        const btn = blogNewsletterForm.querySelector('button[type="submit"]');
        const statusEl = document.getElementById('blog-newsletter-status');
        const email = input ? input.value.trim() : '';
        if (!email) return;

        const submissionRef = 'CFN-' + Date.now().toString(36).toUpperCase().slice(-5);
        window.cfTrack('newsletter_submit_click', { submission_ref: submissionRef }, { upgradeReason: 'newsletter_submit' });

        const endpoint = (window.CLIMBFIT_CONFIG && window.CLIMBFIT_CONFIG.formEndpoint || '').trim();
        if (!endpoint) {
          if (statusEl) {
            statusEl.innerHTML = `Newsletter webhook not configured yet — <a href="mailto:anind@climbfit.in?subject=Subscribe%20to%20ClimbFit%20Field%20Notes&body=Please%20add%20${encodeURIComponent(email)}%20to%20the%20newsletter." style="color:var(--accent-cyan);text-decoration:underline;">subscribe via email →</a>`;
          }
          return;
        }

        const originalText = btn.innerHTML;
        btn.disabled = true;
        btn.textContent = 'Subscribing…';
        try {
          const resp = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ formType: 'newsletter', submissionRef, email, ...getVisitorContext() })
          });
          let result = { ok: resp.ok };
          try { result = await resp.json(); } catch (_) {}
          if (!resp.ok || result.ok === false) throw new Error(result.error || `HTTP ${resp.status}`);

          btn.innerHTML = 'Subscribed ✓';
          btn.style.background = '#00e5ff';
          btn.style.color = '#0b0f19';
          input.value = '';
          if (statusEl) {
            statusEl.textContent = `Thanks — ${email} has been subscribed to ClimbFit Field Notes.`;
          }
          window.cfTrack('newsletter_subscribed', { submission_ref: submissionRef });
          setTimeout(() => {
            btn.disabled = false;
            btn.innerHTML = originalText;
            btn.style.background = '';
            btn.style.color = '';
          }, 3500);
        } catch (_) {
          btn.disabled = false;
          btn.innerHTML = originalText;
          if (statusEl) {
            statusEl.innerHTML = `Could not subscribe right now — <a href="mailto:anind@climbfit.in?subject=Subscribe%20to%20ClimbFit%20Field%20Notes" style="color:var(--accent-cyan);text-decoration:underline;">email us instead →</a>`;
          }
          window.cfTrack('newsletter_error', { submission_ref: submissionRef });
        }
      });
    }

    // Training Board Size Switcher (Homepage)
    const boardSwitchBtns = document.querySelectorAll('.board-switch-btn');
    const boardPanels = document.querySelectorAll('.board-panel');
    if (boardSwitchBtns.length && boardPanels.length) {
      boardSwitchBtns.forEach((btn, idx) => {
        btn.addEventListener('click', () => {
          const targetSize = btn.getAttribute('data-size');
          boardSwitchBtns.forEach(b => {
            b.classList.remove('active');
            b.setAttribute('aria-selected', 'false');
          });
          btn.classList.add('active');
          btn.setAttribute('aria-selected', 'true');

          boardPanels.forEach(panel => {
            if (panel.getAttribute('data-size') === targetSize) {
              panel.classList.add('active');
              panel.removeAttribute('hidden');
            } else {
              panel.classList.remove('active');
              panel.setAttribute('hidden', '');
            }
          });
        });

        // Accessible keyboard arrow navigation
        btn.addEventListener('keydown', (e) => {
          let newIdx = null;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            newIdx = (idx + 1) % boardSwitchBtns.length;
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            newIdx = (idx - 1 + boardSwitchBtns.length) % boardSwitchBtns.length;
          } else if (e.key === 'Home') {
            newIdx = 0;
          } else if (e.key === 'End') {
            newIdx = boardSwitchBtns.length - 1;
          }
          if (newIdx !== null) {
            e.preventDefault();
            boardSwitchBtns[newIdx].focus();
            boardSwitchBtns[newIdx].click();
          }
        });
      });
    }

    // E-Commerce Product Detail Size Switcher (services.html)
    const ecomSizeChips = document.querySelectorAll('.ecom-size-chip');
    const ecomThumbBtns = document.querySelectorAll('.ecom-thumb-btn');
    const ecomVisuals = document.querySelectorAll('.ecom-visual-item');
    const ecomSpecBlocks = document.querySelectorAll('.ecom-spec-block');
    const ecomSizeLabel = document.getElementById('ecom-size-label');

    const ecomLabels = {
      s: 'Size S (8 × 12 ft)',
      m: 'Size M (12 × 12 ft)',
      l: 'Size L (15 × 12 ft)'
    };

    function selectEcomSize(size) {
      if (!size) return;
      ecomSizeChips.forEach(chip => {
        const isMatch = chip.getAttribute('data-size') === size;
        chip.classList.toggle('active', isMatch);
        chip.setAttribute('aria-checked', String(isMatch));
      });
      ecomThumbBtns.forEach(thumb => {
        const isMatch = thumb.getAttribute('data-size') === size;
        thumb.classList.toggle('active', isMatch);
        thumb.setAttribute('aria-selected', String(isMatch));
      });
      ecomVisuals.forEach(vis => {
        vis.classList.toggle('active', vis.getAttribute('data-size') === size);
      });
      ecomSpecBlocks.forEach(spec => {
        spec.classList.toggle('active', spec.getAttribute('data-size') === size);
      });
      if (ecomSizeLabel && ecomLabels[size]) {
        ecomSizeLabel.textContent = ecomLabels[size];
      }
    }

    if (ecomSizeChips.length || ecomThumbBtns.length) {
      ecomSizeChips.forEach((chip, idx) => {
        chip.addEventListener('click', () => {
          selectEcomSize(chip.getAttribute('data-size'));
        });
        chip.addEventListener('keydown', (e) => {
          let targetIdx = null;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            targetIdx = (idx + 1) % ecomSizeChips.length;
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            targetIdx = (idx - 1 + ecomSizeChips.length) % ecomSizeChips.length;
          }
          if (targetIdx !== null) {
            e.preventDefault();
            ecomSizeChips[targetIdx].focus();
            ecomSizeChips[targetIdx].click();
          }
        });
      });

      ecomThumbBtns.forEach((thumb, idx) => {
        thumb.addEventListener('click', () => {
          selectEcomSize(thumb.getAttribute('data-size'));
        });
        thumb.addEventListener('keydown', (e) => {
          let targetIdx = null;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            targetIdx = (idx + 1) % ecomThumbBtns.length;
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            targetIdx = (idx - 1 + ecomThumbBtns.length) % ecomThumbBtns.length;
          }
          if (targetIdx !== null) {
            e.preventDefault();
            ecomThumbBtns[targetIdx].focus();
            ecomThumbBtns[targetIdx].click();
          }
        });
      });
    }

    // Shared Board Configurator (Reference Redesign on services.html, index.html, and training-board.html)
    const sizeLabelsMap = { s: 'Size S (8x12)', m: 'Size M (12x12)', l: 'Size L (15x12)' };
    document.querySelectorAll('.board-config-layout').forEach(layout => {
      const pillBtns = layout.querySelectorAll('.board-config-pill-btn');
      const visualItems = layout.querySelectorAll('.board-config-visual-item');
      const contentPanels = layout.querySelectorAll('.board-config-content-panel');
      const specSummaries = layout.querySelectorAll('.board-config-spec-summary');
      const wallCtaBtn = layout.querySelector('.board-config-btn-cyan');

      pillBtns.forEach((btn, idx) => {
        btn.addEventListener('click', () => {
          const targetSize = btn.getAttribute('data-size');
          pillBtns.forEach(b => {
            b.classList.remove('active');
            b.setAttribute('aria-selected', 'false');
            b.setAttribute('aria-checked', 'false');
          });
          btn.classList.add('active');
          btn.setAttribute('aria-selected', 'true');
          btn.setAttribute('aria-checked', 'true');

          visualItems.forEach(item => {
            item.classList.toggle('active', item.getAttribute('data-size') === targetSize);
          });
          contentPanels.forEach(panel => {
            panel.classList.toggle('active', panel.getAttribute('data-size') === targetSize);
          });
          specSummaries.forEach(spec => {
            spec.classList.toggle('active', spec.getAttribute('data-size') === targetSize);
          });
          if (wallCtaBtn && sizeLabelsMap[targetSize]) {
            wallCtaBtn.setAttribute('href', `about.html?interest=board&size=${encodeURIComponent(sizeLabelsMap[targetSize])}#contact`);
          }
          window.cfTrack('board_size_selected', { board_size_interest: sizeLabelsMap[targetSize] || targetSize });
        });

        btn.addEventListener('keydown', (e) => {
          let targetIdx = null;
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            targetIdx = (idx + 1) % pillBtns.length;
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            targetIdx = (idx - 1 + pillBtns.length) % pillBtns.length;
          }
          if (targetIdx !== null) {
            e.preventDefault();
            pillBtns[targetIdx].focus();
            pillBtns[targetIdx].click();
          }
        });
      });
    });

    // Interactive 3-Step Demo in How ClimbFit Works (index.html)
    const howDemoPanel = document.querySelector('.how-demo-visual');
    if (howDemoPanel) {
      const demoTabs = document.querySelectorAll('[data-demo-step]');
      const demoFrames = howDemoPanel.querySelectorAll('.how-demo-frame');
      const demoBadgeText = document.getElementById('how-demo-badge-text');
      const demoCaption = document.getElementById('how-demo-caption');
      const demoLabels = [
        { badge: 'Concept Render · App UI', caption: '01 · Choose a route or drill in the app' },
        { badge: 'Concept Render', caption: '02 · LED holds light up the start, path & finish' },
        { badge: 'App UI Preview', caption: '03 · Log sends and track progression' }
      ];

      function activateDemoStep(idx) {
        const target = String(idx);
        demoTabs.forEach(tab => {
          const isMatch = tab.getAttribute('data-demo-step') === target;
          tab.classList.toggle('is-active', isMatch);
          if (tab.hasAttribute('aria-selected')) {
            tab.setAttribute('aria-selected', String(isMatch));
          }
        });
        demoFrames.forEach(frame => {
          frame.classList.toggle('is-active', frame.getAttribute('data-frame-step') === target);
        });
        const meta = demoLabels[Number(idx)] || demoLabels[0];
        if (demoBadgeText) demoBadgeText.textContent = meta.badge;
        if (demoCaption) demoCaption.textContent = meta.caption;
      }

      demoTabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
          if (e.target.closest('a')) return;
          const step = tab.getAttribute('data-demo-step') || '0';
          activateDemoStep(step);
          window.cfTrack('how_demo_step_selected', { cta_name: `step_${Number(step) + 1}` });
        });
      });
    }

    /* ── Mobile Touch Tooltips (.render-info-pill) & Global Event Tracking ── */
    document.addEventListener('click', (e) => {
      const infoPill = e.target.closest('.render-info-pill');
      if (infoPill) {
        e.preventDefault();
        e.stopPropagation();
        const wasOpen = infoPill.classList.contains('is-open');
        document.querySelectorAll('.render-info-pill.is-open').forEach(p => p.classList.remove('is-open'));
        if (!wasOpen) infoPill.classList.add('is-open');
        return;
      }
      document.querySelectorAll('.render-info-pill.is-open').forEach(p => p.classList.remove('is-open'));

      const link = e.target.closest('a');
      if (link) {
        const href = link.getAttribute('href') || '';
        if (href.includes('ClimbFit-Brochure')) {
          window.cfTrack('brochure_download', { cta_name: link.textContent.trim().slice(0, 40) });
        } else if (href.startsWith('mailto:')) {
          window.cfTrack('contact_mailto_click', { cta_name: href.replace('mailto:', '') });
        } else if (href.startsWith('tel:')) {
          window.cfTrack('contact_tel_click', { cta_name: href.replace('tel:', '') });
        } else if (/reddit\.com|instagram\.com|linkedin\.com/i.test(href)) {
          window.cfTrack('outbound_social_click', { cta_name: href });
        } else if (link.matches('.btn-primary, .nav-cta, .board-config-btn-cyan, .service-accordion-cta')) {
          window.cfTrack('cta_click', { cta_name: link.textContent.trim().slice(0, 40) });
        }
      }
    });

    // Track FAQ accordion opens (support.html)
    document.querySelectorAll('.support-faq-item').forEach(det => {
      det.addEventListener('toggle', () => {
        if (det.open) {
          const summary = det.querySelector('summary');
          window.cfTrack('faq_opened', { faq_topic: summary ? summary.textContent.trim().slice(0, 60) : 'faq' });
        }
      });
    });

    // Scroll depth milestones (50% and 90%)
    let sent50 = false;
    let sent90 = false;
    window.addEventListener('scroll', () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 200) return;
      const pct = (window.scrollY / docHeight) * 100;
      if (!sent50 && pct >= 50) {
        sent50 = true;
        window.cfTrack('scroll_50');
      }
      if (!sent90 && pct >= 90) {
        sent90 = true;
        window.cfTrack('scroll_90');
      }
    }, { passive: true });

  }); // end DOMContentLoaded
})();
