import { Amplify } from "aws-amplify";

let configured = false;

/**
 * Configure Amplify Auth against the Cognito user pool. Safe to call multiple
 * times; only the first call takes effect.
 */
export function configureAmplify(): void {
  if (configured) return;

  const userPoolId = process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID;
  const userPoolClientId = process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID;

  if (!userPoolId || !userPoolClientId) {
    // Auth is optional for browsing; log once so misconfiguration is visible.
    if (typeof window !== "undefined") {
      console.warn("Cognito env vars missing — auth features are disabled.");
    }
    return;
  }

  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId,
        userPoolClientId,
        loginWith: { email: true },
      },
    },
  });
  configured = true;
}
