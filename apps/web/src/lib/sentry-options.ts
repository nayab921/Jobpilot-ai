import type { ErrorEvent } from "@sentry/nextjs";

// Free Sentry plan: errors only, no tracing or replays, so the monthly quota lasts.
// Without NEXT_PUBLIC_SENTRY_DSN, Sentry stays off and nothing is sent.
export const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN || undefined;

// Never send who the user is or what they typed: drop cookies, headers, query strings and user data.
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  delete event.user;
  if (event.request) {
    delete event.request.cookies;
    delete event.request.headers;
    delete event.request.data;
    delete event.request.query_string;
    if (event.request.url) event.request.url = event.request.url.split("?")[0];
  }
  return event;
}

export const sharedOptions = {
  dsn: sentryDsn,
  enabled: Boolean(sentryDsn),
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
  sendDefaultPii: false,
  tracesSampleRate: 0,
  beforeSend: scrubEvent,
};
