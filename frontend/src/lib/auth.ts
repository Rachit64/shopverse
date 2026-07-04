import {
  confirmSignUp,
  fetchAuthSession,
  getCurrentUser,
  resendSignUpCode,
  signIn,
  signOut,
  signUp,
} from "aws-amplify/auth";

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
