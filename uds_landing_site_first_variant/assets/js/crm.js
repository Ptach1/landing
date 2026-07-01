const STATUS_OPTIONS = [
  { id: 'new', label: 'Новая заявка' },
  { id: 'contact', label: 'Нужно связаться' },
  { id: 'demo_scheduled', label: 'Демо назначено' },
  { id: 'demo_done', label: 'Демо проведено' },
  { id: 'trial', label: 'Триал' },
  { id: 'payment', label: 'Оплата' },
  { id: 'implementation', label: 'Внедрение' },
  { id: 'paused', label: 'Отложили' },
  { id: 'lost', label: 'Отказ' },
];

const SOURCE_LABELS = {
  site: 'Сайт',
  telegram: 'Telegram',
  ozon_chat: 'Чаты Ozon',
  partner: 'Партнёр',
  manual: 'Вручную',
};

const PRIORITY_LABELS = {
  hot: 'Горячий',
  warm: 'Тёплый',
  cold: 'Холодный',
};

let leads = [];
let isCrmReady = false;
let filters = {
  search: '',
  status: 'all',
  priority: 'all',
  source: 'all',
};

const elements = {
  body: document.body,
  loginScreen: document.querySelector('[data-crm-login-screen]'),
  loginButton: document.querySelector('[data-crm-login]'),
  logoutButton: document.querySelector('[data-crm-logout]'),
  table: document.querySelector('[data-leads-table]'),
  cards: document.querySelector('[data-leads-cards]'),
  kanban: document.querySelector('[data-kanban]'),
  empty: document.querySelector('[data-empty-state]'),
  resultCount: document.querySelector('[data-result-count]'),
  modal: document.querySelector('[data-lead-modal]'),
  form: document.querySelector('[data-lead-form]'),
  modalTitle: document.querySelector('[data-modal-title]'),
  deleteButton: document.querySelector('[data-delete-lead]'),
  toast: document.querySelector('[data-toast]'),
  filterPanel: document.querySelector('[data-filter-panel]'),
};

const formatNumber = (value) => new Intl.NumberFormat('ru-RU').format(Number(value || 0));

const formatDate = (dateString) => {
  if (!dateString) {
    return 'Не назначено';
  }

  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(`${String(dateString).slice(0, 10)}T00:00:00`));
};

const getTodayISO = () => new Date().toISOString().slice(0, 10);

const getStatusLabel = (statusId) => STATUS_OPTIONS.find((status) => status.id === statusId)?.label || 'Без статуса';

const getNextStatus = (currentStatus) => {
  const currentIndex = STATUS_OPTIONS.findIndex((status) => status.id === currentStatus);

  if (currentIndex < 0 || currentIndex === STATUS_OPTIONS.length - 1) {
    return STATUS_OPTIONS[0].id;
  }

  return STATUS_OPTIONS[currentIndex + 1].id;
};

const escapeHTML = (value = '') => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#039;');

const showToast = (message) => {
  if (!elements.toast) {
    return;
  }

  elements.toast.textContent = message;
  elements.toast.hidden = false;
  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => {
    elements.toast.hidden = true;
  }, 2600);
};

const setLoading = (isLoading) => {
  elements.body.classList.toggle('is-crm-loading', isLoading);
};

const getIdentity = () => window.netlifyIdentity;

const getCurrentUser = () => getIdentity()?.currentUser() || null;

const getAuthToken = async () => {
  const user = getCurrentUser();

  if (!user) {
    return '';
  }

  return user.jwt ? user.jwt() : user.token?.access_token;
};

const apiRequest = async (functionName, options = {}) => {
  const token = await getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`/.netlify/functions/${functionName}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.ok === false) {
    throw new Error(data.error || `Ошибка запроса: ${response.status}`);
  }

  return data;
};

const loadLeads = async () => {
  const data = await apiRequest('get-leads', { method: 'GET' });
  return data.leads || [];
};

const createLead = async (lead) => {
  const data = await apiRequest('create-lead', {
    method: 'POST',
    body: JSON.stringify({ ...lead, notify: false }),
  });

  return data.lead;
};

const updateLead = async (id, updates) => {
  const data = await apiRequest('update-lead', {
    method: 'POST',
    body: JSON.stringify({ id, updates }),
  });

  return data.lead;
};

const removeLead = async (id) => {
  await apiRequest('delete-lead', {
    method: 'POST',
    body: JSON.stringify({ id }),
  });
};

const refreshLeads = async () => {
  setLoading(true);

  try {
    leads = await loadLeads();
    render();
  } catch (error) {
    showToast(error.message || 'Не удалось загрузить лидов');
  } finally {
    setLoading(false);
  }
};

const getFilteredLeads = () => {
  const query = filters.search.toLowerCase().trim();

  return leads.filter((lead) => {
    const matchesSearch = !query || [
      lead.name,
      lead.contact,
      lead.company,
      lead.category,
      lead.marketplace,
      lead.notes,
      lead.comment,
    ].some((field) => String(field || '').toLowerCase().includes(query));

    const matchesStatus = filters.status === 'all' || lead.status === filters.status;
    const matchesPriority = filters.priority === 'all' || lead.priority === filters.priority;
    const matchesSource = filters.source === 'all' || lead.source === filters.source;

    return matchesSearch && matchesStatus && matchesPriority && matchesSource;
  });
};

const countTodayTasks = () => leads.filter((lead) => lead.nextActionAt && lead.nextActionAt <= getTodayISO()).length;

const renderStats = () => {
  const statElements = document.querySelectorAll('[data-stat]');
  const values = {
    total: leads.length,
    hot: leads.filter((lead) => lead.priority === 'hot').length,
    demo: leads.filter((lead) => ['demo_scheduled', 'demo_done'].includes(lead.status)).length,
    money: leads.filter((lead) => ['payment', 'implementation'].includes(lead.status)).length,
  };

  statElements.forEach((element) => {
    element.textContent = values[element.dataset.stat] || 0;
  });

  const todayCount = document.querySelector('[data-today-count]');

  if (todayCount) {
    todayCount.textContent = countTodayTasks();
  }
};

const leadRowTemplate = (lead) => `
  <tr>
    <td>
      <div class="crm-client">
        <strong>${escapeHTML(lead.name)}</strong>
        <span>${escapeHTML(lead.contact)}</span>
        <div class="crm-badges">
          <span class="crm-badge crm-badge--${escapeHTML(lead.priority)}">${PRIORITY_LABELS[lead.priority] || 'Приоритет'}</span>
          <span class="crm-badge">${SOURCE_LABELS[lead.source] || 'Источник'}</span>
        </div>
      </div>
    </td>
    <td>
      <div class="crm-client">
        <strong>${escapeHTML(lead.company || 'Без названия')}</strong>
        <span>${escapeHTML(lead.category || 'Категория не указана')}</span>
        <span>${escapeHTML(lead.marketplace || 'Площадка не указана')}</span>
      </div>
    </td>
    <td>
      <div class="crm-meta">
        ${formatNumber(lead.monthlyOrders)} заказов/мес<br />
        ${formatNumber(lead.avgCheck)} ₽ средний чек
      </div>
    </td>
    <td>
      <button class="crm-status-button" type="button" data-next-status="${escapeHTML(lead.id)}" title="Перевести на следующий статус">
        ${getStatusLabel(lead.status)}
      </button>
    </td>
    <td>
      <div class="crm-client">
        <strong>${escapeHTML(lead.nextAction || 'Действие не указано')}</strong>
        <span>${formatDate(lead.nextActionAt)}</span>
      </div>
    </td>
    <td>
      <div class="crm-row-actions">
        <button class="crm-icon-button" type="button" data-edit-lead="${escapeHTML(lead.id)}" aria-label="Открыть карточку">↗</button>
      </div>
    </td>
  </tr>
`;

const leadCardTemplate = (lead) => `
  <article class="crm-lead-card">
    <div class="crm-lead-card__head">
      <div class="crm-client">
        <strong>${escapeHTML(lead.name)}</strong>
        <span>${escapeHTML(lead.contact)}</span>
      </div>
      <span class="crm-badge crm-badge--${escapeHTML(lead.priority)}">${PRIORITY_LABELS[lead.priority] || 'Приоритет'}</span>
    </div>

    <div class="crm-lead-card__grid">
      <div class="crm-lead-card__item"><span>Магазин</span><b>${escapeHTML(lead.company || '—')}</b></div>
      <div class="crm-lead-card__item"><span>Категория</span><b>${escapeHTML(lead.category || '—')}</b></div>
      <div class="crm-lead-card__item"><span>Заказы</span><b>${formatNumber(lead.monthlyOrders)} / мес</b></div>
      <div class="crm-lead-card__item"><span>Средний чек</span><b>${formatNumber(lead.avgCheck)} ₽</b></div>
      <div class="crm-lead-card__item"><span>Действие</span><b>${escapeHTML(lead.nextAction || '—')}</b></div>
      <div class="crm-lead-card__item"><span>Дата</span><b>${formatDate(lead.nextActionAt)}</b></div>
    </div>

    <div class="crm-lead-card__footer">
      <button class="crm-status-button" type="button" data-next-status="${escapeHTML(lead.id)}">${getStatusLabel(lead.status)}</button>
      <button class="btn btn-dark" type="button" data-edit-lead="${escapeHTML(lead.id)}">Открыть</button>
    </div>
  </article>
`;

const renderLeads = () => {
  const filteredLeads = getFilteredLeads();

  if (elements.table) {
    elements.table.innerHTML = filteredLeads.map(leadRowTemplate).join('');
  }

  if (elements.cards) {
    elements.cards.innerHTML = filteredLeads.map(leadCardTemplate).join('');
  }

  if (elements.resultCount) {
    const label = filteredLeads.length === 1 ? 'лид' : 'лидов';
    elements.resultCount.textContent = `${filteredLeads.length} ${label}`;
  }

  if (elements.empty) {
    elements.empty.hidden = filteredLeads.length !== 0;
  }
};

const renderKanban = () => {
  if (!elements.kanban) {
    return;
  }

  const statusesForKanban = STATUS_OPTIONS.slice(0, 5);
  elements.kanban.innerHTML = statusesForKanban.map((status) => {
    const statusLeads = leads.filter((lead) => lead.status === status.id).slice(0, 3);

    return `
      <div class="crm-kanban__column">
        <div class="crm-kanban__head">
          <strong>${status.label}</strong>
          <span>${leads.filter((lead) => lead.status === status.id).length}</span>
        </div>
        ${statusLeads.map((lead) => `
          <button class="crm-kanban__lead" type="button" data-edit-lead="${escapeHTML(lead.id)}">
            <strong>${escapeHTML(lead.name)}</strong>
            <span>${escapeHTML(lead.company || lead.category || 'Без описания')}</span>
          </button>
        `).join('')}
      </div>
    `;
  }).join('');
};

const render = () => {
  renderStats();
  renderLeads();
  renderKanban();
};

const resetForm = () => {
  elements.form.reset();
  elements.form.elements.id.value = '';
  elements.form.elements.status.value = 'new';
  elements.form.elements.priority.value = 'warm';
  elements.form.elements.source.value = 'manual';
  elements.modalTitle.textContent = 'Новый лид';
  elements.deleteButton.hidden = true;
};

const fillForm = (lead) => {
  const normalizedLead = {
    ...lead,
    monthlyOrders: lead.monthlyOrders || 0,
    avgCheck: lead.avgCheck || 0,
    nextActionAt: lead.nextActionAt ? String(lead.nextActionAt).slice(0, 10) : '',
  };

  Object.entries(normalizedLead).forEach(([key, value]) => {
    if (elements.form.elements[key]) {
      elements.form.elements[key].value = value ?? '';
    }
  });

  elements.modalTitle.textContent = `Лид: ${lead.name}`;
  elements.deleteButton.hidden = false;
};

const openModal = (leadId = null) => {
  resetForm();

  if (leadId) {
    const lead = leads.find((item) => item.id === leadId);

    if (lead) {
      fillForm(lead);
    }
  }

  if (typeof elements.modal.showModal === 'function') {
    elements.modal.showModal();
  } else {
    elements.modal.setAttribute('open', '');
  }
};

const closeModal = () => {
  elements.modal.close();
};

const formToLead = () => {
  const formData = new FormData(elements.form);
  const existingId = formData.get('id');

  return {
    id: existingId || '',
    name: formData.get('name').trim(),
    contact: formData.get('contact').trim(),
    company: formData.get('company').trim(),
    category: formData.get('category').trim(),
    marketplace: formData.get('marketplace'),
    source: formData.get('source'),
    monthlyOrders: Number(formData.get('monthlyOrders') || 0),
    avgCheck: Number(formData.get('avgCheck') || 0),
    status: formData.get('status'),
    priority: formData.get('priority'),
    nextAction: formData.get('nextAction').trim(),
    nextActionAt: formData.get('nextActionAt'),
    notes: formData.get('notes').trim(),
  };
};

const saveLeadFromForm = async () => {
  const lead = formToLead();
  const existingId = lead.id;

  setLoading(true);

  try {
    if (existingId) {
      const updatedLead = await updateLead(existingId, lead);
      leads = leads.map((item) => (item.id === existingId ? updatedLead : item));
      showToast('Карточка лида обновлена');
    } else {
      const createdLead = await createLead({ ...lead, source: lead.source || 'manual' });
      leads.unshift(createdLead);
      showToast('Новый лид добавлен');
    }

    render();
    closeModal();
  } catch (error) {
    showToast(error.message || 'Не удалось сохранить лида');
  } finally {
    setLoading(false);
  }
};

const deleteLead = async () => {
  const leadId = elements.form.elements.id.value;

  if (!leadId) {
    return;
  }

  const shouldDelete = window.confirm('Удалить этого лида из CRM?');

  if (!shouldDelete) {
    return;
  }

  setLoading(true);

  try {
    await removeLead(leadId);
    leads = leads.filter((lead) => lead.id !== leadId);
    render();
    closeModal();
    showToast('Лид удалён');
  } catch (error) {
    showToast(error.message || 'Не удалось удалить лида');
  } finally {
    setLoading(false);
  }
};

const moveLeadToNextStatus = async (leadId) => {
  const lead = leads.find((item) => item.id === leadId);

  if (!lead) {
    return;
  }

  const nextStatus = getNextStatus(lead.status);
  const previousStatus = lead.status;
  leads = leads.map((item) => (item.id === leadId ? { ...item, status: nextStatus } : item));
  render();

  try {
    const updatedLead = await updateLead(leadId, { status: nextStatus });
    leads = leads.map((item) => (item.id === leadId ? updatedLead : item));
    render();
    showToast('Статус лида изменён');
  } catch (error) {
    leads = leads.map((item) => (item.id === leadId ? { ...item, status: previousStatus } : item));
    render();
    showToast(error.message || 'Не удалось изменить статус');
  }
};

const exportCSV = () => {
  const header = [
    'Имя',
    'Контакт',
    'Магазин',
    'Категория',
    'Площадка',
    'Источник',
    'Заказы в месяц',
    'Средний чек',
    'Статус',
    'Приоритет',
    'Следующее действие',
    'Дата действия',
    'Комментарий',
  ];

  const rows = leads.map((lead) => [
    lead.name,
    lead.contact,
    lead.company,
    lead.category,
    lead.marketplace,
    SOURCE_LABELS[lead.source] || lead.source,
    lead.monthlyOrders,
    lead.avgCheck,
    getStatusLabel(lead.status),
    PRIORITY_LABELS[lead.priority] || lead.priority,
    lead.nextAction,
    lead.nextActionAt,
    lead.notes,
  ]);

  const csv = [header, ...rows]
    .map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(';'))
    .join('\n');

  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `uds-crm-leads-${getTodayISO()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showToast('CSV-файл сформирован');
};

const bindEvents = () => {
  document.querySelectorAll('[data-open-lead-modal]').forEach((button) => {
    button.addEventListener('click', () => openModal());
  });

  document.querySelectorAll('[data-close-lead-modal]').forEach((button) => {
    button.addEventListener('click', closeModal);
  });

  document.querySelector('[data-export-csv]')?.addEventListener('click', exportCSV);
  elements.deleteButton?.addEventListener('click', deleteLead);

  elements.form?.addEventListener('submit', (event) => {
    event.preventDefault();
    saveLeadFromForm();
  });

  document.addEventListener('click', (event) => {
    const editButton = event.target.closest('[data-edit-lead]');
    const nextStatusButton = event.target.closest('[data-next-status]');

    if (editButton) {
      openModal(editButton.dataset.editLead);
    }

    if (nextStatusButton) {
      moveLeadToNextStatus(nextStatusButton.dataset.nextStatus);
    }
  });

  document.querySelector('[data-search]')?.addEventListener('input', (event) => {
    filters.search = event.target.value;
    renderLeads();
  });

  document.querySelector('[data-filter-status]')?.addEventListener('change', (event) => {
    filters.status = event.target.value;
    renderLeads();
  });

  document.querySelector('[data-filter-priority]')?.addEventListener('change', (event) => {
    filters.priority = event.target.value;
    renderLeads();
  });

  document.querySelector('[data-filter-source]')?.addEventListener('change', (event) => {
    filters.source = event.target.value;
    renderLeads();
  });

  document.querySelectorAll('[data-quick-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      filters = { search: '', status: 'all', priority: 'all', source: 'all' };

      if (button.dataset.quickFilter === 'hot') {
        filters.priority = 'hot';
      }

      if (button.dataset.quickFilter === 'today') {
        const todayLead = leads.find((lead) => lead.nextActionAt && lead.nextActionAt <= getTodayISO());
        filters.search = todayLead?.name || '';
      }

      if (button.dataset.quickFilter === 'noContact') {
        filters.status = 'contact';
      }

      document.querySelector('[data-search]').value = filters.search;
      document.querySelector('[data-filter-status]').value = filters.status;
      document.querySelector('[data-filter-priority]').value = filters.priority;
      document.querySelector('[data-filter-source]').value = filters.source;
      renderLeads();
    });
  });

  document.querySelector('[data-open-filters]')?.addEventListener('click', () => {
    elements.filterPanel.classList.add('is-open');
  });

  document.querySelector('[data-close-filters]')?.addEventListener('click', () => {
    elements.filterPanel.classList.remove('is-open');
  });

  elements.modal?.addEventListener('click', (event) => {
    if (event.target === elements.modal) {
      closeModal();
    }
  });
};

const setAuthenticatedState = async (user) => {
  if (!user) {
    elements.body.classList.remove('is-authenticated');
    leads = [];
    render();
    return;
  }

  elements.body.classList.add('is-authenticated');

  if (!isCrmReady) {
    bindEvents();
    isCrmReady = true;
  }

  await refreshLeads();
};

const initAuth = () => {
  const identity = getIdentity();

  if (!identity) {
    showToast('Netlify Identity не загрузился');
    return;
  }

  elements.loginButton?.addEventListener('click', () => identity.open('login'));
  elements.logoutButton?.addEventListener('click', async () => {
    await identity.logout();
  });

  identity.on('init', (user) => {
    setAuthenticatedState(user);
  });

  identity.on('login', (user) => {
    identity.close();
    setAuthenticatedState(user);
  });

  identity.on('logout', () => {
    setAuthenticatedState(null);
    showToast('Вы вышли из CRM');
  });

  identity.init();
};

render();
initAuth();
