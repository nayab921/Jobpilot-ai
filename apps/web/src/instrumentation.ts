import * as Sentry from "@sentry/nextjs";

import { sharedOptions } from "@/lib/sentry-options";

export function register() {
  Sentry.init(sharedOptions);
}

// Reports errors thrown while rendering pages, in route handlers and in server actions.
export const onRequestError = Sentry.captureRequestError;
