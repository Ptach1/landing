import {
  assertMethod,
  db,
  dbRowToLead,
  errorJson,
  insertLeadEvent,
  json,
  normalizeLeadInput,
  readJson,
  requireCrmUser,
  sendTelegramNotification,
} from './_utils.mjs';

export default async (request) => {
  try {
    assertMethod(request, ['POST']);
    const input = await readJson(request);

    let user = null;
    const hasAuthorization = request.headers.get('authorization');

    if (hasAuthorization) {
      user = await requireCrmUser();
    }

    const lead = normalizeLeadInput(input);
    const createdBy = user?.email || 'site_quiz';

    const rows = await db.sql`
      insert into public.leads (
        name,
        contact,
        phone,
        telegram,
        email,
        company,
        category,
        marketplace,
        source,
        monthly_orders,
        avg_check,
        monthly_revenue,
        goals,
        repeat_purchase,
        store_url,
        comment,
        notes,
        status,
        priority,
        next_action,
        next_action_at,
        assigned_to,
        created_by,
        updated_by
      ) values (
        ${lead.name},
        ${lead.contact},
        ${lead.phone},
        ${lead.telegram},
        ${lead.email},
        ${lead.company},
        ${lead.category},
        ${lead.marketplace},
        ${lead.source},
        ${lead.monthlyOrders},
        ${lead.avgCheck},
        ${lead.monthlyRevenue},
        ${lead.goals},
        ${lead.repeatPurchase},
        ${lead.storeUrl},
        ${lead.comment},
        ${lead.notes},
        ${lead.status},
        ${lead.priority},
        ${lead.nextAction},
        ${lead.nextActionAt},
        ${lead.assignedTo},
        ${createdBy},
        ${createdBy}
      ) returning *
    `;

    const savedLead = dbRowToLead(rows[0]);

    await insertLeadEvent({
      leadId: savedLead.id,
      eventType: 'created',
      eventText: user ? 'Лид создан в CRM вручную' : 'Лид создан через анкету на сайте',
      newStatus: savedLead.status,
      createdBy,
    });

    if (!user && input.notify !== false) {
      await sendTelegramNotification(savedLead);
    }

    return json({ ok: true, lead: savedLead }, 201);
  } catch (error) {
    return errorJson(error, 'Не удалось создать лида');
  }
};
