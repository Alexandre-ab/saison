import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Message d'erreur `{ error }` renvoyé par nos routes API, sinon message par défaut. */
export async function readApiError(res: Response, fallback: string): Promise<string> {
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  return data.error ?? fallback;
}

/** `ref` stable : place le focus sur un message qui remplace un formulaire (avec `tabIndex={-1}`). */
export function focusOnMount(element: HTMLElement | null) {
  element?.focus();
}
