(() => {
  'use strict';

  const INTEGRATIONS = {
    vkUrl: 'https://vk.ru/hameleon.kuhni',
    telegramBotToken: '',
    telegramChatId: '',
    adminPin: '5656',
  };

  const STORAGE_KEY = 'hameleon_kuhni_bento_v2';

  const DEFAULT_CONFIG = {
    phone: '+7 (922) 829-41-43',
    perMeter: {
      ldsp: 26000,
      film: 32000,
      agt: 37000,
      hpl: 43000,
      enamel: 46000,
    },
  };

  const SHAPE_META = {
    straight: { label: 'Прямая', mult: 1.0, term: 'до 25 дней' },
    corner: { label: 'Угловая', mult: 1.06, term: 'до 30 дней' },
    u: { label: 'П-образная', mult: 1.12, term: 'до 30 дней' },
    island: { label: 'С островом', mult: 1.18, term: 'до 30 дней' },
  };

  const MAT_META = {
    ldsp: { label: 'EGGER (Австрия)' },
    film: { label: 'МДФ в плёнке' },
    agt: { label: 'AGT софт-тач' },
    hpl: { label: 'Пластик HPL' },
    enamel: { label: 'МДФ эмаль' },
  };

  const HW_META = {
    firmax: { label: 'FIRMAX', add: 0 },
    hettich: { label: 'Hettich (Германия)', add: 14000 },
    blum: { label: 'BLUM (премиум)', add: 34000 },
  };

  let config = loadConfig();
  let state = {
    shape: 'corner',
    length: 3.4,
    mat: 'agt',
    hw: 'hettich',
    timing: 'В ближайший месяц',
    photos: [],
  };

  function loadConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_CONFIG);
      const parsed = JSON.parse(raw);
      return {
        phone: parsed.phone || DEFAULT_CONFIG.phone,
        perMeter: { ...DEFAULT_CONFIG.perMeter, ...(parsed.perMeter || {}) },
      };
    } catch {
      return structuredClone(DEFAULT_CONFIG);
    }
  }

  function saveConfig(next) {
    config = next;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore storage error
    }
    syncContacts();
    updateCalculator();
  }

  function cleanTel(phone) {
    const d = String(phone).replace(/\D/g, '');
    if (!d) return 'tel:+79228294143';
    return `tel:+${d.startsWith('8') ? '7' + d.slice(1) : d}`;
  }

  function syncContacts() {
    const href = cleanTel(config.phone);
    ['headerPhoneLink', 'displayPhoneLink'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = config.phone;
        el.href = href;
      }
    });
    const callBtn = document.getElementById('callBtnLink');
    if (callBtn) callBtn.href = href;
  }

  function initScroll() {
    const bar = document.getElementById('scrollProgress');
    let ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        if (bar) bar.style.transform = `scaleX(${Math.min(1, window.scrollY / max)})`;
        ticking = false;
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add('is-visible');
          obs.unobserve(e.target);
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -28px 0px' }
    );
    els.forEach((el) => obs.observe(el));
  }

  function initChameleonDock() {
    const dock = document.getElementById('chameleonDock');
    if (!dock) return;
    dock.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-accent]');
      if (!btn) return;
      const accent = btn.getAttribute('data-pick-accent');
      document.body.setAttribute('data-accent', accent);
      dock.querySelectorAll('[data-pick-accent]').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      document.querySelectorAll('[data-stage]').forEach((img) => {
        img.classList.toggle('is-active', img.getAttribute('data-stage') === accent);
      });
    });
  }

  function calculateKitchen() {
    const shape = SHAPE_META[state.shape];
    const mat = MAT_META[state.mat];
    const hw = HW_META[state.hw];
    const perM = Number(config.perMeter[state.mat]) || 35000;
    const raw = Math.round((state.length * perM * shape.mult + hw.add) / 1000) * 1000;
    return {
      minP: Math.max(45000, raw - 8000),
      maxP: raw + 12000,
      shape,
      mat,
      hw,
    };
  }

  function updateCalculator() {
    const { minP, maxP, shape, mat, hw } = calculateKitchen();
    const lenStr = state.length.toFixed(1).replace('.', ',');

    const lenDisp = document.getElementById('lengthDisplay');
    const priceDisp = document.getElementById('calcPriceDisplay');
    const termDisp = document.getElementById('calcTermDisplay');
    const list = document.getElementById('calcBreakdown');

    if (lenDisp) lenDisp.textContent = `${lenStr} п.м.`;
    if (priceDisp) priceDisp.textContent = `${minP.toLocaleString('ru-RU')} – ${maxP.toLocaleString('ru-RU')} ₽`;
    if (termDisp) termDisp.textContent = shape.term;

    if (list) {
      const rows = [
        ['Форма', shape.label],
        ['Длина', `${lenStr} п.м.`],
        ['Фасады', mat.label],
        ['Фурнитура', hw.label],
        ['Сроки', state.timing],
      ];
      if (state.photos.length) rows.push(['Прикреплено фото', `${state.photos.length} шт.`]);
      list.innerHTML = rows.map(([k, v]) => `<li><span>${k}</span><strong>${v}</strong></li>`).join('');
    }
  }

  function setActive(id, attr, val) {
    const el = document.getElementById(id);
    if (!el) return;
    el.querySelectorAll(`[${attr}]`).forEach((b) => {
      b.classList.toggle('is-active', b.getAttribute(attr) === val);
    });
  }

  function initCalculator() {
    document.getElementById('shapeOptions')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-shape]');
      if (!btn) return;
      state.shape = btn.getAttribute('data-shape');
      setActive('shapeOptions', 'data-shape', state.shape);
      updateCalculator();
    });

    const range = document.getElementById('lengthRange');
    range?.addEventListener('input', () => {
      state.length = parseFloat(range.value) || 3.4;
      updateCalculator();
    });

    document.getElementById('materialOptions')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mat]');
      if (!btn) return;
      state.mat = btn.getAttribute('data-mat');
      setActive('materialOptions', 'data-mat', state.mat);
      updateCalculator();
    });

    document.getElementById('hardwareOptions')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-hw]');
      if (!btn) return;
      state.hw = btn.getAttribute('data-hw');
      setActive('hardwareOptions', 'data-hw', state.hw);
      updateCalculator();
    });

    document.getElementById('timingOptions')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-time]');
      if (!btn) return;
      state.timing = btn.getAttribute('data-time');
      setActive('timingOptions', 'data-time', state.timing);
      updateCalculator();
    });

    document.querySelectorAll('[data-preset-shape]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = btn.getAttribute('data-preset-shape');
        const l = parseFloat(btn.getAttribute('data-preset-len'));
        const m = btn.getAttribute('data-preset-mat');
        if (SHAPE_META[s]) {
          state.shape = s;
          setActive('shapeOptions', 'data-shape', s);
        }
        if (!Number.isNaN(l) && range) {
          state.length = l;
          range.value = String(l);
        }
        if (MAT_META[m]) {
          state.mat = m;
          setActive('materialOptions', 'data-mat', m);
        }
        updateCalculator();
        document.getElementById('calculator')?.scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  function initPhotoUpload() {
    const zone = document.getElementById('uploadZone');
    const input = document.getElementById('photoInput');
    const previews = document.getElementById('uploadPreviews');
    if (!zone || !input || !previews) return;

    function addFiles(list) {
      for (const file of Array.from(list).filter((f) => f.type.startsWith('image/'))) {
        if (state.photos.length >= 5) break;
        state.photos.push({ file, url: URL.createObjectURL(file) });
      }
      render();
      updateCalculator();
    }

    function render() {
      previews.innerHTML = '';
      state.photos.forEach((item, idx) => {
        const wrap = document.createElement('div');
        wrap.className = 'preview-thumb';
        const img = document.createElement('img');
        img.src = item.url;
        img.alt = item.file.name;
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'preview-thumb__del';
        del.textContent = '×';
        del.addEventListener('click', (e) => {
          e.stopPropagation();
          URL.revokeObjectURL(item.url);
          state.photos.splice(idx, 1);
          render();
          updateCalculator();
        });
        wrap.appendChild(img);
        wrap.appendChild(del);
        previews.appendChild(wrap);
      });
    }

    zone.addEventListener('click', (e) => {
      if (e.target.closest('.preview-thumb__del')) return;
      input.click();
    });
    input.addEventListener('change', () => {
      if (input.files?.length) {
        addFiles(input.files);
        input.value = '';
      }
    });
    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.classList.add('is-dragover');
    });
    zone.addEventListener('dragleave', () => zone.classList.remove('is-dragover'));
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('is-dragover');
      if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
    });
  }

  function openModal(m) {
    if (!m) return;
    m.classList.add('is-open');
    m.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-locked');
  }

  function closeModal(m) {
    if (!m) return;
    m.classList.remove('is-open');
    m.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-locked');
  }

  function initPhoneMask() {
    const input = document.getElementById('clientPhone');
    if (!input) return;
    input.addEventListener('input', () => {
      let d = input.value.replace(/\D/g, '');
      if (!d) {
        input.value = '';
        return;
      }
      if (d[0] === '8') d = '7' + d.slice(1);
      if (d[0] !== '7') d = '7' + d;
      d = d.slice(0, 11);
      let out = '+7';
      if (d.length > 1) out += ' (' + d.slice(1, 4);
      if (d.length >= 4) out += ') ' + d.slice(4, 7);
      if (d.length >= 7) out += '-' + d.slice(7, 9);
      if (d.length >= 9) out += '-' + d.slice(9, 11);
      input.value = out;
    });
  }

  function initLeadForm() {
    const form = document.getElementById('leadForm');
    const err = document.getElementById('formError');
    const modal = document.getElementById('leadModal');
    const pre = document.getElementById('leadPreviewText');
    const copyBtn = document.getElementById('copyLeadBtn');
    if (!form || !modal) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (err) err.hidden = true;

      const name = document.getElementById('clientName')?.value.trim() || '';
      const phone = document.getElementById('clientPhone')?.value.trim() || '';
      const channel = form.querySelector('input[name="channel"]:checked')?.value || 'ВКонтакте';

      if (name.length < 2) {
        if (err) {
          err.textContent = 'Пожалуйста, укажите ваше имя.';
          err.hidden = false;
        }
        return;
      }
      if (phone.replace(/\D/g, '').length < 11) {
        if (err) {
          err.textContent = 'Укажите корректный номер телефона.';
          err.hidden = false;
        }
        return;
      }

      const { minP, maxP, shape, mat, hw } = calculateKitchen();
      const lenStr = state.length.toFixed(1).replace('.', ',');
      const text = [
        '🟢 Заявка на расчёт кухни — «Хамелеон» (Оренбург)',
        '────────────────────',
        `👤 Имя: ${name}`,
        `📞 Телефон: ${phone}`,
        `💬 Куда ответить: ${channel}`,
        '',
        `📐 Форма: ${shape.label} (${lenStr} п.м.)`,
        `🎨 Фасады: ${mat.label}`,
        `⚙️ Фурнитура: ${hw.label}`,
        `📅 Сроки: ${state.timing}`,
        `💰 Ориентир: ${minP.toLocaleString('ru-RU')} – ${maxP.toLocaleString('ru-RU')} ₽`,
        `📎 Фото/эскиз: ${state.photos.length ? `${state.photos.length} шт. (${state.photos.map((p) => p.file.name).join(', ')})` : 'не прикреплены'}`,
      ].join('\n');

      if (INTEGRATIONS.telegramBotToken && INTEGRATIONS.telegramChatId) {
        try {
          await fetch(`https://api.telegram.org/bot${INTEGRATIONS.telegramBotToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: INTEGRATIONS.telegramChatId, text }),
          });
        } catch {
          // fallback to modal
        }
      }

      if (pre) pre.textContent = text;
      openModal(modal);
    });

    copyBtn?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pre?.textContent || '');
        const orig = copyBtn.textContent;
        copyBtn.textContent = '✓ Скопировано!';
        setTimeout(() => {
          copyBtn.textContent = orig;
        }, 1800);
      } catch {
        copyBtn.textContent = 'Выделите и скопируйте текст выше';
      }
    });

    modal.querySelectorAll('[data-close-modal]').forEach((el) => {
      el.addEventListener('click', () => closeModal(modal));
    });
  }

  function initMobileMenu() {
    const burger = document.getElementById('burgerBtn');
    const menu = document.getElementById('mobileMenu');
    if (!burger || !menu) return;
    function toggle(close = false) {
      const open = close ? false : !menu.classList.contains('is-open');
      menu.classList.toggle('is-open', open);
      menu.setAttribute('aria-hidden', String(!open));
      burger.setAttribute('aria-expanded', String(open));
    }
    burger.addEventListener('click', () => toggle());
    menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => toggle(true)));
  }

  function initAdminPanel() {
    const openBtn = document.getElementById('openAdminBtn');
    const modal = document.getElementById('adminModal');
    const pinView = document.getElementById('adminPinView');
    const editView = document.getElementById('adminEditorView');
    const pinInput = document.getElementById('adminPinInput');
    const pinSubmit = document.getElementById('adminPinSubmit');
    const pinErr = document.getElementById('adminPinError');
    if (!openBtn || !modal) return;

    function fill() {
      document.getElementById('editPhone').value = config.phone;
      document.getElementById('editLdsp').value = config.perMeter.ldsp;
      document.getElementById('editFilm').value = config.perMeter.film;
      document.getElementById('editAgt').value = config.perMeter.agt;
      document.getElementById('editHpl').value = config.perMeter.hpl;
      document.getElementById('editEnamel').value = config.perMeter.enamel;
    }

    function checkPin() {
      if (pinInput.value.trim() === INTEGRATIONS.adminPin) {
        pinErr.hidden = true;
        pinView.hidden = true;
        editView.hidden = false;
        fill();
      } else {
        pinErr.hidden = false;
      }
    }

    openBtn.addEventListener('click', () => {
      pinView.hidden = false;
      editView.hidden = true;
      pinInput.value = '';
      pinErr.hidden = true;
      openModal(modal);
      setTimeout(() => pinInput.focus(), 120);
    });

    pinSubmit.addEventListener('click', checkPin);
    pinInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') checkPin();
    });

    document.getElementById('saveAdminBtn')?.addEventListener('click', () => {
      saveConfig({
        phone: document.getElementById('editPhone').value.trim() || DEFAULT_CONFIG.phone,
        perMeter: {
          ldsp: Math.max(10000, Number(document.getElementById('editLdsp').value) || DEFAULT_CONFIG.perMeter.ldsp),
          film: Math.max(10000, Number(document.getElementById('editFilm').value) || DEFAULT_CONFIG.perMeter.film),
          agt: Math.max(10000, Number(document.getElementById('editAgt').value) || DEFAULT_CONFIG.perMeter.agt),
          hpl: Math.max(10000, Number(document.getElementById('editHpl').value) || DEFAULT_CONFIG.perMeter.hpl),
          enamel: Math.max(10000, Number(document.getElementById('editEnamel').value) || DEFAULT_CONFIG.perMeter.enamel),
        },
      });
      closeModal(modal);
    });

    document.getElementById('resetAdminBtn')?.addEventListener('click', () => {
      saveConfig(structuredClone(DEFAULT_CONFIG));
      fill();
    });

    modal.querySelectorAll('[data-close-admin]').forEach((el) => {
      el.addEventListener('click', () => closeModal(modal));
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    ['leadModal', 'adminModal'].forEach((id) => {
      const m = document.getElementById(id);
      if (m?.classList.contains('is-open')) closeModal(m);
    });
  });

  syncContacts();
  initScroll();
  initChameleonDock();
  initCalculator();
  initPhotoUpload();
  initPhoneMask();
  initLeadForm();
  initMobileMenu();
  initAdminPanel();
  updateCalculator();
})();
