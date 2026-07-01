import {
  assertMethod,
  db,
  dbRowToLead,
  errorJson,
  HttpError,
  insertLeadEvent,
  json,
  normalizeDate,
  PRIORITY_OPTIONS,
  readJson,
  requireCrmUser,
  sanitizeInt,
  sanitizeString,
  STATUS_OPTIONS,
} from './_utils.mjs';

const fieldMap = {
  name: 'name',
  contact: 'contact',
  phone: 'phone',
  telegram: 'telegram',
  email: 'email',
  company: 'company',
  category: 'category',
  marketplace: 'marketplace',
  source: 'source',
  monthlyOrders: 'monthly_orders',
  avgCheck: 'avg_check',
  monthlyRevenue: 'monthly_revenue',
  goals: 'goals',
  repeatPurchase: 'repeat_purchase',
  storeUrl: 'store_url',
  comment: 'comment',
  notes: 'notes',
  status: 'status',
  priority: 'priority',
  nextAction: 'next_action',
  nextActionAt: 'next_action_at',
  assignedTo: 'assigned_to',
};

const normalizeUpdates = (input) => {
  const updates = {};

  Object.entries(fieldMap).forEach(([inputKey, dbKey]) => {
    if (!(inputKey in input)) {
      return;
    }

    let value = input[inputKey];

    if (['monthlyOrders', 'avgCheck', 'monthlyRevenue'].includes(inputKey)) {
      value = sanitizeInt(value);
    } else if (inputKey === 'goals') {
      value = Array.isArray(value) ? value.map((item) => sanitizeString(item, 120)).filter(Boolean) : [];
    } else if (inputKey === 'nextActionAt') {
      value = normalizeDate(value);
    } else if (inputKey === 'status') {
      value = sanitizeString(value, 40);
      if (!STATUS_OPTIONS.has(value)) throw new HttpError(400, 'Некорректный статус');
    } else if (inputKey === 'priority') {
      value = sanitizeString(value, 40);
      if (!PRIORITY_OPTIONS.has(value)) throw new HttpError(400, 'Некорректный приоритет');
    } else {
      value = sanitizeString(value, 2500) || null;
    }

    updates[dbKey] = value;
  });

  return updates;
};

export default async (request) => {
  try {
    assertMethod(request, ['POST', 'PATCH', 'PUT']);
    const user = await requireCrmUser();
    const input = await readJson(request);
    const id = sanitizeString(input.id, 80);

    if (!id) {
      throw new HttpError(400, 'Не передан ID лида');
    }

    const oldRows = await db.sql`select * from public.leads where id = ${id} limit 1`;

    if (!oldRows.length) {
      throw new HttpError(404, 'Лид не найден');
    }

    const updates = normalizeUpdates(input.updates || input);
    delete updates.id;

    if (!Object.keys(updates).length) {
      return json({ ok: true, lead: dbRowToLead(oldRows[0]) });
    }

    updates.updated_by = user.email;

    const setParts = [];
    const values = [];
    let index = 1;

    Object.entries(updates).forEach(([column, value]) => {
      setParts.push(`${column} = $${index}`);
      values.push(value);
      index += 1;
    });

    values.push(id);

    const query = `
      update public.leads
      set ${setParts.join(', ')}
      where id = $${index}
      returning *
    `;

    const rows = await db.sql.unsafe(query, values);
    const savedLead = dbRowToLead(rows[0]);
    const oldStatus = oldRows[0].status;
    const newStatus = rows[0].status;

    await insertLeadEvent({
      leadId: savedLead.id,
      eventType: oldStatus !== newStatus ? 'status_changed' : 'updated',
      eventText: oldStatus !== newStatus ? 'Изменён статус лида' : 'Обновлена карточка лида',
      oldStatus,
      newStatus,
      createdBy: user.email,
    });

    return json({ ok: true, lead: savedLead });
  } catch (error) {
    return errorJson(error, 'Не удалось обновить лида');
  }
};
