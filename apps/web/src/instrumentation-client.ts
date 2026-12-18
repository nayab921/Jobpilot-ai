import * as Sentry from "@sentry/nextjs";

import { sharedOptions } from "@/lib/sentry-options";

Sentry.init({
  ...sharedOptions,
  // Errors from browser extensions and dropped connections are noise, not app bugs.
  ignoreErrors: ["ResizeObserver loop", "Failed to fetch", "Load failed", "NetworkError"],
  denyUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//],
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
