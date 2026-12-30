import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: "https://b8cf22c22fbc7d851e8dec34d5280f29@o4512678785581056.ingest.de.sentry.io/4512678797705296",
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1,
  dataCollection: {
    userInfo: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    httpBodies: [],
    httpHeaders: { deny: ["forwarded", "-ip", "remote-", "via", "-user", "authorization", "cookie"] },
    cookies: { deny: ["forwarded", "-ip", "remote-", "via", "-user", "session", "token"] },
    urlQueryParams: { deny: ["forwarded", "-ip", "remote-", "via", "-user", "token", "code"] },
  },
  beforeSend(event) {
    if (event.request) {
      delete event.request.cookies;
      if (event.request.headers) {
        delete event.request.headers.authorization;
        delete event.request.headers.Authorization;
        delete event.request.headers.cookie;
        delete event.request.headers.Cookie;
      }
    }
    const redact = (s: string) =>
      s.replace(
        /(sk-[a-zA-Z0-9_-]{8,}|postgres(?:ql)?:\/\/\S+|Bearer\s+[A-Za-z0-9\-._~+/]+=*)/gi,
        "[REDACTED]"
      );
    if (event.message) event.message = redact(event.message);
    if (event.exception?.values) {
      for (const ex of event.exception.values) {
        if (ex.value) ex.value = redact(ex.value);
      }
    }
    return event;
  },
});