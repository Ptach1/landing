const TELEGRAM_USERNAME = 'newbusinessuds';

const formatRub = (value) => new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  maximumFractionDigits: 0,
}).format(Number.isFinite(value) ? value : 0);

const formatPercent = (value) => `${Number.isFinite(value) ? value.toFixed(1) : '0.0'}%`;

const getNumber = (id) => Number(document.getElementById(id)?.value || 0);

const setText = (id, value) => {
  const element = document.getElementById(id);

  if (element) {
    element.textContent = value;
  }
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const setCurrentYear = () => {
  const yearElement = document.getElementById('year');

  if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
  }
};

const initNumberSteppers = () => {
  document.querySelectorAll('.number-step').forEach((button) => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.stepFor);

      if (!input) {
        return;
      }

      const step = Number(button.dataset.step || input.step || 1);
      const currentValue = Number(input.value || 0);
      const min = input.min !== '' ? Number(input.min) : -Infinity;
      const max = input.max !== '' ? Number(input.max) : Infinity;
      const nextValue = clamp(currentValue + step, min, max);

      input.value = nextValue;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  });
};

const initCalculator = () => {
  const fieldIds = [
    'calcOrders',
    'calcUnits',
    'calcCheck',
    'calcCost',
    'calcCommission',
    'calcLogistics',
    'calcStorage',
    'calcAdRate',
    'calcTaxRate',
    'calcOther',
    'calcUdsShare',
    'calcUdsDiscount',
    'calcSubscription',
  ];

  const fields = fieldIds.map((id) => document.getElementById(id));

  if (!fields.every(Boolean)) {
    return;
  }

  const calculate = () => {
    const units = getNumber('calcUnits');
    const averageCheck = getNumber('calcCheck');
    const itemCost = getNumber('calcCost');
    const commissionRate = getNumber('calcCommission') / 100;
    const logistics = getNumber('calcLogistics');
    const storage = getNumber('calcStorage');
    const adRate = getNumber('calcAdRate') / 100;
    const taxRate = getNumber('calcTaxRate') / 100;
    const other = getNumber('calcOther');
    const udsShare = getNumber('calcUdsShare') / 100;
    const udsDiscount = getNumber('calcUdsDiscount') / 100;
    const subscription = getNumber('calcSubscription');

    const revenueWithout = units * averageCheck;
    const costOfGoods = units * itemCost;
    const commissionWithout = revenueWithout * commissionRate;
    const adsWithout = revenueWithout * adRate;
    const taxWithout = revenueWithout * taxRate;
    const profitWithout = revenueWithout
      - costOfGoods
      - commissionWithout
      - logistics
      - storage
      - adsWithout
      - taxWithout
      - other;

    const ozonRevenue = revenueWithout * (1 - udsShare);
    const udsRevenue = revenueWithout * udsShare * (1 - udsDiscount);
    const revenueWith = ozonRevenue + udsRevenue;
    const commissionWith = ozonRevenue * commissionRate;
    const adsWith = ozonRevenue * adRate;
    const taxWith = revenueWith * taxRate;
    const profitWith = revenueWith
      - costOfGoods
      - commissionWith
      - logistics
      - storage
      - adsWith
      - taxWith
      - other
      - subscription;

    const growth = profitWith - profitWithout;
    const marginWithout = revenueWithout > 0 ? (profitWithout / revenueWithout) * 100 : 0;
    const marginWith = revenueWith > 0 ? (profitWith / revenueWith) * 100 : 0;
    const roiWith = costOfGoods > 0 ? (profitWith / costOfGoods) * 100 : 0;

    setText('profitGrowth', formatRub(growth));
    setText('profitWithoutUds', formatRub(profitWithout));
    setText('profitWithUds', formatRub(profitWith));
    setText('marginWithoutUds', `маржа ${formatPercent(marginWithout)}`);
    setText('marginWithUds', `маржа ${formatPercent(marginWith)}`);
    setText('revenueWithoutUds', formatRub(revenueWithout));
    setText('revenueWithUds', formatRub(revenueWith));
    setText('commissionWithoutUds', formatRub(commissionWithout));
    setText('commissionWithUds', formatRub(commissionWith));
    setText('adsWithUds', formatRub(adsWith));
    setText('roiWithUds', formatPercent(roiWith));
  };

  fields.forEach((field) => field.addEventListener('input', calculate));
  calculate();
};

const initMobileCalculatorToggle = () => {
  const button = document.querySelector('[data-mobile-calc-toggle]');
  const panel = document.querySelector('[data-mobile-calc-panel]');

  if (!button || !panel) {
    return;
  }

  const setOpen = (isOpen) => {
    panel.classList.toggle('is-open', isOpen);
    button.classList.toggle('is-open', isOpen);
    button.setAttribute('aria-expanded', String(isOpen));
    button.querySelector('span').textContent = isOpen ? 'Скрыть калькулятор' : 'Открыть калькулятор';
    button.querySelector('small').textContent = isOpen
      ? 'Можно свернуть, чтобы не загромождать экран'
      : 'Поля расчёта появятся ниже';
  };

  button.addEventListener('click', () => {
    const isOpen = button.getAttribute('aria-expanded') === 'true';

    setOpen(!isOpen);

    if (!isOpen && window.matchMedia('(max-width: 620px)').matches) {
      setTimeout(() => {
        panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 180);
    }
  });

  document.querySelectorAll('a[href="#calculator"]').forEach((link) => {
    link.addEventListener('click', () => {
      if (!window.matchMedia('(max-width: 620px)').matches) {
        return;
      }

      setTimeout(() => setOpen(true), 260);
    });
  });

  const syncState = () => {
    if (window.matchMedia('(min-width: 621px)').matches) {
      setOpen(true);
      return;
    }

    setOpen(false);
  };

  syncState();
  window.addEventListener('resize', syncState);
};

const getCheckedValues = (form, name) => Array
  .from(form.querySelectorAll(`[name="${name}"]:checked`))
  .map((field) => field.value);

const getFieldValue = (form, name) => form.elements[name]?.value?.trim() || '';

const parseOrdersRange = (value) => {
  const normalized = String(value || '').toLowerCase();

  if (normalized.includes('1000')) return 1000;
  if (normalized.includes('300')) return 650;
  if (normalized.includes('100')) return 200;
  if (normalized.includes('до')) return 80;

  return 0;
};

const parseAverageCheckRange = (value) => {
  const normalized = String(value || '').toLowerCase();

  if (normalized.includes('7 000') || normalized.includes('7000')) return 7000;
  if (normalized.includes('3 000') || normalized.includes('3000')) return 5000;
  if (normalized.includes('1 000') || normalized.includes('1000')) return 2000;
  if (normalized.includes('до')) return 800;

  return 0;
};

const buildLeadPayload = (form) => {
  const ordersMonthly = getFieldValue(form, 'ordersMonthly');
  const averageCheck = getFieldValue(form, 'averageCheck');
  const goals = getCheckedValues(form, 'goals');
  const repeatPurchase = getCheckedValues(form, 'repeatPurchase')[0] || '';

  return {
    name: getFieldValue(form, 'name'),
    contact: getFieldValue(form, 'contact'),
    marketplace: getFieldValue(form, 'marketplace'),
    category: getFieldValue(form, 'category'),
    storeUrl: getFieldValue(form, 'store'),
    monthlyOrders: parseOrdersRange(ordersMonthly),
    avgCheck: parseAverageCheckRange(averageCheck),
    goals,
    repeatPurchase,
    comment: getFieldValue(form, 'comment'),
    source: 'site',
    status: 'new',
    nextAction: 'Связаться и назначить демо',
    notify: true,
    rawQuiz: {
      ordersMonthly,
      averageCheck,
    },
  };
};

const buildLeadMessage = (payload) => [
  'Заявка на демо UDS',
  '',
  `Имя: ${payload.name || 'Не указано'}`,
  `Контакт: ${payload.contact || 'Не указано'}`,
  `Где продаёт: ${payload.marketplace || 'Не указано'}`,
  `Категория товара: ${payload.category || 'Не указано'}`,
  `Ссылка на магазин/карточку: ${payload.storeUrl || 'Не указано'}`,
  `Заказов в месяц: ${payload.rawQuiz?.ordersMonthly || payload.monthlyOrders || 'Не указано'}`,
  `Средний чек: ${payload.rawQuiz?.averageCheck || payload.avgCheck || 'Не указано'}`,
  `Главные задачи: ${payload.goals?.length ? payload.goals.join(', ') : 'Не указано'}`,
  `Повторные покупки: ${payload.repeatPurchase || 'Не указано'}`,
  `Комментарий: ${payload.comment || 'Не указано'}`,
].join('\n');

const copyText = async (text) => {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }

  return false;
};

const submitLeadToApi = async (payload) => {
  const response = await fetch('/.netlify/functions/create-lead', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || !data.ok) {
    throw new Error(data.error || 'Не удалось отправить заявку');
  }

  return data.lead;
};

const initLeadForm = () => {
  const form = document.querySelector('[data-lead-form]');
  const result = document.querySelector('[data-form-result]');
  const resultMessage = document.querySelector('[data-result-message]');
  const copyButton = document.querySelector('[data-copy-lead]');
  const submitButton = form?.querySelector('[type="submit"]');
  const resultTitle = document.querySelector('[data-result-title]');
  const resultText = document.querySelector('[data-result-text]');

  if (!form || !result || !resultMessage || !copyButton) {
    return;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const payload = buildLeadPayload(form);
    const message = buildLeadMessage(payload);
    const originalButtonText = submitButton?.textContent || 'Отправить заявку';

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Отправляем заявку...';
    }

    try {
      await submitLeadToApi(payload);
      result.hidden = false;
      resultMessage.value = message;
      copyButton.textContent = 'Скопировать заявку';

      if (resultTitle) {
        resultTitle.textContent = 'Заявка отправлена';
      }

      if (resultText) {
        resultText.textContent = 'Мы получили заявку, она уже появилась в CRM. Если хотите ускорить связь, можете дополнительно написать нам в Telegram.';
      }

      form.reset();
      result.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      result.hidden = false;
      resultMessage.value = message;
      copyButton.textContent = 'Скопировать заявку';

      if (resultTitle) {
        resultTitle.textContent = 'Заявка сформирована';
      }

      if (resultText) {
        resultText.textContent = `${error.message}. Скопируйте текст заявки и отправьте его нам в Telegram.`;
      }

      result.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = originalButtonText;
      }
    }
  });

  copyButton.addEventListener('click', async () => {
    try {
      await copyText(resultMessage.value);
      copyButton.textContent = 'Заявка скопирована';
    } catch {
      resultMessage.select();
      document.execCommand('copy');
      copyButton.textContent = 'Заявка скопирована';
    }

    window.open(`https://t.me/${TELEGRAM_USERNAME}`, '_blank', 'noopener,noreferrer');
  });
};


const initMobileScrollReveal = () => {
  const phoneQuery = window.matchMedia('(max-width: 620px)');
  const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const selectors = [
    '.hero .eyebrow',
    '.hero h1',
    '.hero .lead',
    '.hero-actions',
    '.microcopy',
    '.stat',
    '.showcase',
    '.section-head',
    '.card',
    '.seller-block',
    '.step',
    '.panel',
    '.mobile-calc-toggle',
    '.calc-card',
    '.price-card',
    '.support-card',
    '.faq details',
    '.final-cta',
    'footer',
  ].join(', ');

  let observer = null;

  const getTargets = () => Array.from(document.querySelectorAll(selectors));

  const clearReveal = () => {
    if (observer) {
      observer.disconnect();
      observer = null;
    }

    getTargets().forEach((element) => {
      element.classList.remove('mobile-reveal', 'is-visible');
      element.style.removeProperty('--reveal-delay');
    });
  };

  const applyReveal = () => {
    clearReveal();

    if (!phoneQuery.matches || reduceMotionQuery.matches || !('IntersectionObserver' in window)) {
      return;
    }

    const targets = getTargets();

    observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) {
          return;
        }

        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    }, {
      threshold: 0.12,
      rootMargin: '0px 0px -8% 0px',
    });

    targets.forEach((element, index) => {
      element.classList.add('mobile-reveal');
      element.style.setProperty('--reveal-delay', `${Math.min(index % 4, 3) * 60}ms`);
      observer.observe(element);
    });
  };

  applyReveal();
  phoneQuery.addEventListener?.('change', applyReveal);
  reduceMotionQuery.addEventListener?.('change', applyReveal);
};

setCurrentYear();
initNumberSteppers();
initCalculator();
initMobileCalculatorToggle();
initLeadForm();
initMobileScrollReveal();
