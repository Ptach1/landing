import { errorJson, json, requireCrmUser } from './_utils.mjs';

export default async () => {
  try {
    const user = await requireCrmUser();

    return json({
      ok: true,
      user: {
        id: user.id,
        email: user.email,
        roles: user.roles || [],
      },
    });
  } catch (error) {
    return errorJson(error, 'Нет доступа к CRM');
  }
};
