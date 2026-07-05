import {
  confirmSignIn,
  confirmSignUp,
  fetchAuthSession,
  getCurrentUser,
  resendSignUpCode,
  signIn,
  signOut,
  signUp,
} from "aws-amplify/auth";

/**
 * The single email address allowed to sign in as an administrator. This account
 * must also belong to the Cognito `admin` group for the backend to authorize
 * product mutations.
 */
export const ADMIN_EMAIL = "gigachad1018@gmail.com";

export interface AuthUser {
  username: string;
  email: string | null;
  sub: string;
  groups: string[];
  isAdmin: boolean;
}

export async function signUpUser(
  email: string,
  password: string,
): Promise<{ isConfirmed: boolean }> {
  const res = await signUp({
    username: email,
    password,
    options: { userAttributes: { email } },
  });
  return { isConfirmed: res.isSignUpComplete };
}

export async function confirmSignUpUser(
  email: string,
  code: string,
): Promise<void> {
  await confirmSignUp({ username: email, confirmationCode: code });
}

export async function resendCode(email: string): Promise<void> {
  await resendSignUpCode({ username: email });
}

export async function signInUser(
  email: string,
  password: string,
): Promise<void> {
  // Ensure no stale session lingers before a fresh sign-in.
  try {
    await signOut();
  } catch {
    /* no active session */
  }
  await signIn({ username: email, password });
}

export async function signOutUser(): Promise<void> {
  await signOut();
}

/**
 * Begin passwordless admin sign-in. Cognito emails a one-time code to the
 * address using the choice-based `USER_AUTH` flow with the EMAIL_OTP challenge.
 * Resolves once the code has been dispatched; the caller then collects the code
 * and calls {@link confirmAdminEmailCode}.
 */
export async function startAdminEmailSignIn(email: string): Promise<void> {
  // Clear any lingering session so a fresh challenge is issued.
  try {
    await signOut();
  } catch {
    /* no active session */
  }
  const { nextStep } = await signIn({
    username: email,
    options: {
      authFlowType: "USER_AUTH",
      preferredChallenge: "EMAIL_OTP",
    },
  });
  if (nextStep.signInStep !== "CONFIRM_SIGN_IN_WITH_EMAIL_CODE") {
    throw new Error(`Unexpected admin sign-in step: ${nextStep.signInStep}`);
  }
}

/** Complete admin sign-in by submitting the emailed one-time code. */
export async function confirmAdminEmailCode(code: string): Promise<void> {
  const { isSignedIn } = await confirmSignIn({ challengeResponse: code });
  if (!isSignedIn) {
    throw new Error("Admin sign-in did not complete");
  }
}

export async function getCurrentAuthUser(): Promise<AuthUser | null> {
  try {
    const user = await getCurrentUser();
    const session = await fetchAuthSession();
    const payload = session.tokens?.idToken?.payload;
    const rawGroups = payload?.["cognito:groups"];
    const groups = Array.isArray(rawGroups) ? (rawGroups as string[]) : [];
    const email =
      typeof payload?.email === "string" ? (payload.email as string) : null;
    const sub = typeof payload?.sub === "string" ? (payload.sub as string) : "";
    return {
      username: user.username,
      email,
      sub,
      groups,
      isAdmin: groups.includes("admin"),
    };
  } catch {
    return null;
  }
}
