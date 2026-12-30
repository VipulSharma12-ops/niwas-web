const HTML_ENTITIES: Record<string, string> = {
  "&": "&" + "amp;",
  "<": "&" + "lt;",
  ">": "&" + "gt;",
  '"': "&" + "quot;",
  "'": "&" + "#39;",
};

function escapeHtml(input: string): string {
  return input.replace(/[&<>"']/g, (ch) => HTML_ENTITIES[ch] ?? ch);
}
export function getAppBaseUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) {
    return `https://${vercelProd.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  }
  return "https://niwas-web.vercel.app";
}

interface EmailSendResult {
  sent: boolean;
  reason?: "EMAIL_PROVIDER_NOT_CONFIGURED" | "PROVIDER_REJECTED" | "NETWORK_ERROR";
}

async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, reason: "EMAIL_PROVIDER_NOT_CONFIGURED" };
  }

  const from = process.env.EMAIL_FROM?.trim() || "Nivas <onboarding@resend.dev>";

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
      }),
    });

    if (!response.ok) {
      return { sent: false, reason: "PROVIDER_REJECTED" };
    }

    return { sent: true };
  } catch {
    return { sent: false, reason: "NETWORK_ERROR" };
  }
}

export async function sendVerificationEmail(params: {
  to: string;
  fullName: string;
  rawToken: string;
}): Promise<EmailSendResult> {
  const verifyUrl = `${getAppBaseUrl()}/auth/verify?token=${encodeURIComponent(params.rawToken)}`;
  const safeName = escapeHtml(params.fullName);

  return sendTransactionalEmail({
    to: params.to,
    subject: "Verify your Nivas account email",
    html: `
      <div style="font-family: Georgia, serif; max-width: 560px; margin: 0 auto; color: #1f1b16; line-height: 1.6;">
        <h2 style="font-weight: 400; margin-bottom: 12px;">Welcome to Nivas, ${safeName}</h2>
        <p>Confirm your email address to activate your verified 0% brokerage account.</p>
        <p style="margin: 24px 0;">
          <a href="${verifyUrl}" style="background: #8b3a2b; color: #ffffff; padding: 12px 22px; text-decoration: none; display: inline-block;">
            Verify Email Address
          </a>
        </p>
        <p style="font-size: 13px; color: #5c5349;">
          This one-time link expires in 24 hours. If you did not create a Nivas account, you can safely ignore this email.
        </p>
      </div>
    `,
    text: `Welcome to Nivas, ${params.fullName}.\n\nVerify your email address (valid for 24 hours):\n${verifyUrl}\n\nIf you did not create a Nivas account, ignore this email.`,
  });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  fullName: string;
  rawToken: string;
}): Promise<EmailSendResult> {
  const resetUrl = `${getAppBaseUrl()}/auth/reset-password?token=${encodeURIComponent(params.rawToken)}`;
  const safeName = escapeHtml(params.fullName);

  return sendTransactionalEmail({
    to: params.to,
    subject: "Reset your Nivas password",
    html: `
      <div style="font-family: Georgia, serif; max-width: 560px; margin: 0 auto; color: #1f1b16; line-height: 1.6;">
        <h2 style="font-weight: 400; margin-bottom: 12px;">Password Reset Request</h2>
        <p>Hi ${safeName}, we received a request to reset your Nivas password.</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="background: #8b3a2b; color: #ffffff; padding: 12px 22px; text-decoration: none; display: inline-block;">
            Reset Password
          </a>
        </p>
        <p style="font-size: 13px; color: #5c5349;">
          This one-time link expires in 15 minutes and will sign out all existing sessions once used. If you did not request this, ignore this email.
        </p>
      </div>
    `,
    text: `Hi ${params.fullName},\n\nReset your Nivas password (valid for 15 minutes):\n${resetUrl}\n\nIf you did not request this, ignore this email.`,
  });
}