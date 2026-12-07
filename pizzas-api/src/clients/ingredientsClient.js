import { fail } from '../validation.js';

export async function ensureExist(ids) {
  const baseUrl = process.env.INGREDIENTS_API_URL || 'http://localhost:3002';
  const timeoutMs = Number(process.env.HTTP_TIMEOUT_MS || 2000);

  for (const id of ids) {
    let response;
    let ingredient;
    try {
      const url = new URL(`/api/ingredients/${id}`, baseUrl);
      response = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
        redirect: 'error'
      });
      if (response.ok) {
        ingredient = await response.json();
      } else {
        await response.body?.cancel();
      }
    } catch {
      fail(503, 'Service Ingrédients indisponible ou réponse invalide.');
    }

    if (response.status === 404) {
      fail(400, `L’ingrédient ${id} n’existe pas.`);
    }
    if (!response.ok || !ingredient || Array.isArray(ingredient) || ingredient.id !== id) {
      fail(503, 'Réponse invalide du service Ingrédients.');
    }
  }
}
