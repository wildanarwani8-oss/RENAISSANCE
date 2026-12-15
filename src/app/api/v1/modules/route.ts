import { spaces } from "@/shared/modules/catalog";
import { apiSuccess } from "@/shared/api/response";

export function GET(): Response {
  return apiSuccess({
    items: spaces.map(({ id, number, title, description, href, availability }) => ({
      id, number, title, description, href, availability,
    })),
  });
}
