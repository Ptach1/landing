import {
  assertMethod,
  db,
  dbRowToLead,
  errorJson,
  json,
  requireCrmUser,
} from './_utils.mjs';

export default async (request) => {
  try {
    assertMethod(request, ['GET']);
    await requireCrmUser();

    const rows = await db.sql`
      select *
      from public.leads
      order by created_at desc
    `;

    return json({ ok: true, leads: rows.map(dbRowToLead) });
  } catch (error) {
    return errorJson(error, 'Не удалось загрузить лидов');
  }
};
