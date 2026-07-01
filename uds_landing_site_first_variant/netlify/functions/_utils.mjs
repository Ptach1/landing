import { getDatabase } from '@netlify/database';
import { getUser } from '@netlify/identity';

export const STATUS_OPTIONS = new Set([
  'new',
  'contact',
  'demo_scheduled',
  'demo_done',
  'trial',
  'payment',
  'implementation',
  'paused',
  'lost',
]);

export const PRIORITY_OPTIONS = new Set(['hot', 'warm', 'cold']);

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const db = getDatabase();

export const json = (data, status = 200) => Response.json(data, {
  status,
  headers: {
    'Cache-Control': 'no-store',
  },
});

export const errorJson = (error, fallback = 'Ошибка сервера') => {
  const status = error?.status || 500;
  const message = error?.message || fallback;

  console.error(error);

  return json({ ok: false, error: message }, status);
};

export const assertMethod = (request, methods) => {
  if (!methods.includes(request.method)) {
    throw new HttpError(405, `Метод ${request.method} не поддерживается`);
  }
};

export const readJson = async (request) => {
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, 'Некорректный JSON в запросе');
  }
};

export const sanitizeString = (value, maxLength = 1000) => String(value ?? '')
  .trim()
  .slice(0, maxLength);

export const sanitizeInt = (value) => {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isFinite(parsed) || parsed < 0) {
    return 0;
  }

  return parsed;
};

export const normalizeDate = (value) => {
  const date = sanitizeString(value, 20);

  if (!date) {
    return null;
  }

  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
};

export const allowedEmails = () => String(process.env.CRM_ALLOWED_EMAILS || '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

export const requireCrmUser = async () => {
  const user = await getUser();

  if (!user) {
    throw new HttpError(401, 'Нужно войти в CRM');
  }

  const email = String(user.email || '').toLowerCase();
  const allowed = allowedEmails();
  const roles = Array.isArray(user.roles) ? user.roles : [];
  const hasAllowedEmail = !allowed.length || allowed.includes(email);
  const hasAllowedRole = roles.includes('admin') || roles.includes('crm');

  if (!hasAllowedEmail && !hasAllowedRole) {
    throw new HttpError(403, 'У пользователя нет доступа к CRM');
  }

  return user;
};

export const classifyPriority = ({ marketplace, monthlyOrders, avgCheck, goals = [] }) => {
  const marketplaceText = sanitizeString(marketplace).toLowerCase();
  const goalText = Array.isArray(goals) ? goals.join(' ').toLowerCase() : sanitizeString(goals).toLowerCase();
  const sellsOnOzon = marketplaceText.includes('ozon') || marketplaceText.includes('озон');
  const hasStrongGoal = ['повтор', 'база', 'комисс', 'crm', 'удерж'].some((marker) => goalText.includes(marker));

  if (sellsOnOzon && monthlyOrders >= 300 && avgCheck >= 1500) {
    return 'hot';
  }

  if (sellsOnOzon || monthlyOrders >= 100 || hasStrongGoal) {
    return 'warm';
  }

  return 'cold';
};

export const normalizeLeadInput = (input, options = {}) => {
  const goals = Array.isArray(input.goals)
    ? input.goals.map((goal) => sanitizeString(goal, 120)).filter(Boolean)
    : [];

  const monthlyOrders = sanitizeInt(input.monthlyOrders ?? input.monthly_orders);
  const avgCheck = sanitizeInt(input.avgCheck ?? input.avg_check);
  const monthlyRevenue = sanitizeInt(input.monthlyRevenue ?? input.monthly_revenue) || monthlyOrders * avgCheck;
  const status = sanitizeString(input.status || 'new', 40);
  const priority = sanitizeString(input.priority || '', 40) || classifyPriority({
    marketplace: input.marketplace,
    monthlyOrders,
    avgCheck,
    goals,
  });

  const lead = {
    name: sanitizeString(input.name, 160),
    contact: sanitizeString(input.contact, 180),
    phone: sanitizeString(input.phone, 80) || null,
    telegram: sanitizeString(input.telegram, 80) || null,
    email: sanitizeString(input.email, 160) || null,
    company: sanitizeString(input.company ?? input.businessName, 180) || null,
    category: sanitizeString(input.category, 180) || null,
    marketplace: sanitizeString(input.marketplace, 180) || null,
    source: sanitizeString(input.source || 'site', 80) || 'site',
    monthlyOrders,
    avgCheck,
    monthlyRevenue,
    goals,
    repeatPurchase: sanitizeString(input.repeatPurchase, 180) || null,
    storeUrl: sanitizeString(input.storeUrl ?? input.store, 500) || null,
    comment: sanitizeString(input.comment, 2500) || null,
    notes: sanitizeString(input.notes, 2500) || sanitizeString(input.comment, 2500) || null,
    status: STATUS_OPTIONS.has(status) ? status : 'new',
    priority: PRIORITY_OPTIONS.has(priority) ? priority : 'warm',
    nextAction: sanitizeString(input.nextAction, 250) || 'Связаться и назначить демо',
    nextActionAt: normalizeDate(input.nextActionAt),
    assignedTo: sanitizeString(input.assignedTo, 160) || null,
  };

  if (!lead.name) {
    throw new HttpError(400, 'Укажите имя клиента');
  }

  if (!lead.contact) {
    throw new HttpError(400, 'Укажите контакт для связи');
  }

  if (options.partial) {
    return Object.fromEntries(Object.entries(lead).filter(([, value]) => value !== undefined));
  }

  return lead;
};

export const dbRowToLead = (row) => ({
  id: row.id,
  name: row.name,
  contact: row.contact,
  phone: row.phone,
  telegram: row.telegram,
  email: row.email,
  company: row.company,
  category: row.category,
  marketplace: row.marketplace,
  source: row.source,
  monthlyOrders: row.monthly_orders || 0,
  avgCheck: row.avg_check || 0,
  monthlyRevenue: row.monthly_revenue || 0,
  goals: row.goals || [],
  repeatPurchase: row.repeat_purchase,
  storeUrl: row.store_url,
  comment: row.comment,
  notes: row.notes,
  status: row.status,
  priority: row.priority,
  nextAction: row.next_action,
  nextActionAt: row.next_action_at ? new Date(row.next_action_at).toISOString().slice(0, 10) : '',
  assignedTo: row.assigned_to,
  createdBy: row.created_by,
  updatedBy: row.updated_by,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const insertLeadEvent = async ({ leadId, eventType, eventText, oldStatus = null, newStatus = null, createdBy = null }) => {
  await db.sql`
    insert into public.lead_events (
      lead_id,
      event_type,
      event_text,
      old_status,
      new_status,
      created_by
    ) values (
      ${leadId},
      ${eventType},
      ${eventText},
      ${oldStatus},
      ${newStatus},
      ${createdBy}
    )
  `;
};

export const sendTelegramNotification = async (lead) => {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    return;
  }

  const siteUrl = String(process.env.SITE_URL || process.env.URL || '').replace(/\/$/, '');
  const crmUrl = siteUrl ? `${siteUrl}/crm.html` : '';
  const goals = Array.isArray(lead.goals) && lead.goals.length ? lead.goals.join(', ') : 'Не указано';
  const text = [
    '🟢 Новая заявка с сайта UDS',
    '',
    `Имя: ${lead.name}`,
    `Контакт: ${lead.contact}`,
    `Где продаёт: ${lead.marketplace || 'Не указано'}`,
    `Категория: ${lead.category || 'Не указано'}`,
    `Заказов/мес: ${lead.monthlyOrders || 'Не указано'}`,
    `Средний чек: ${lead.avgCheck ? `${lead.avgCheck} ₽` : 'Не указано'}`,
    `Цели: ${goals}`,
    `Повторные покупки: ${lead.repeatPurchase || 'Не указано'}`,
    `Приоритет: ${lead.priority}`,
    '',
    `Комментарий: ${lead.comment || lead.notes || '—'}`,
  ].join('\n');

  const payload = {
    chat_id: chatId,
    text,
    disable_web_page_preview: true,
  };

  if (crmUrl) {
    payload.reply_markup = {
      inline_keyboard: [[{ text: 'Открыть CRM', url: crmUrl }]],
    };
  }

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const body = await response.text();
    console.error('Telegram notification failed:', body);
  }
};
