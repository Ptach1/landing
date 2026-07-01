import {
  assertMethod,
  db,
  errorJson,
  HttpError,
  json,
  readJson,
  requireCrmUser,
  sanitizeString,
} from './_utils.mjs';

export default async (request) => {
  try {
    assertMethod(request, ['POST', 'DELETE']);
    await requireCrmUser();

    const input = request.method === 'DELETE'
      ? { id: new URL(request.url).searchParams.get('id') }
      : await readJson(request);

    const id = sanitizeString(input.id, 80);

    if (!id) {
      throw new HttpError(400, 'Не передан ID лида');
    }

    const rows = await db.sql`delete from public.leads where id = ${id} returning id`;

    if (!rows.length) {
      throw new HttpError(404, 'Лид не найден');
    }

    return json({ ok: true, id });
  } catch (error) {
    return errorJson(error, 'Не удалось удалить лида');
  }
};
