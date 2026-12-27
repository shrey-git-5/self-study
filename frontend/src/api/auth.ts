import { csrfToken, request } from "./client";

const BASE = "/_allauth/browser/v1";

export interface User {
  id: number;
  email: string;
  /** The name, or the email address when no name is known. */
  display: string;
  has_usable_password: boolean;
  /** Whether the person has said they are 18 or older. The server refuses study data until then. */
  is_adult: boolean;
}

export type PendingStep = "verify_email" | "login_by_code" | "provider_signup";

export interface AuthState {
  user: User | null;
  pending: PendingStep | null;
}

interface AuthBody {
  data: { user?: User; flows?: { id: string; is_pending?: boolean }[] };
  meta: { is_authenticated: boolean };
}

const STEPS: readonly string[] = ["verify_email", "login_by_code", "provider_signup"];

// allauth answers 401 whenever a sign-in is not finished, including after a successful step.
async function authRequest(
  path: string,
  method: "GET" | "POST" | "DELETE",
  body?: unknown,
): Promise<AuthState> {
  const response = await request<AuthBody>(`${BASE}${path}`, { method, body, accept: [401] });
  const { data, meta } = response.body;
  const pending = data.flows?.find((flow) => flow.is_pending && STEPS.includes(flow.id));
  return {
    user: meta.is_authenticated && data.user ? data.user : null,
    pending: (pending?.id as PendingStep | undefined) ?? null,
  };
}

export const getSession = () => authRequest("/auth/session", "GET");
export const signOut = () => authRequest("/auth/session", "DELETE");
export const signIn = (email: string, password: string) =>
  authRequest("/auth/login", "POST", { email, password });
export const signUp = (name: string, email: string, password: string, isAdult: boolean) =>
  authRequest("/auth/signup", "POST", { name, email, password, is_adult: isAdult });
export const confirmSignInCode = (code: string) =>
  authRequest("/auth/code/confirm", "POST", { code });
export const verifyEmail = (code: string) =>
  authRequest("/auth/email/verify", "POST", { key: code });
export const resendSignInCode = () => request(`${BASE}/auth/code/resend`, { method: "POST" });
export const resendVerification = () =>
  request(`${BASE}/auth/email/verify/resend`, { method: "POST" });
export const requestPasswordReset = (email: string) =>
  request(`${BASE}/auth/password/request`, { method: "POST", body: { email } });
export const resetPassword = (key: string, password: string) =>
  authRequest("/auth/password/reset", "POST", { key, password });

export async function isGoogleAvailable(): Promise<boolean> {
  const { body } = await request<{ data: { socialaccount: { providers: { id: string }[] } } }>(
    `${BASE}/config`,
  );
  return body.data.socialaccount.providers.some((provider) => provider.id === "google");
}

/** Leaves the page: OAuth needs a real form post, not a fetch. */
export function continueWithGoogle(process: "login" | "connect"): void {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = `${BASE}/auth/provider/redirect`;
  const fields = {
    provider: "google",
    process,
    callback_url: process === "login" ? "/auth/callback" : "/account",
    csrfmiddlewaretoken: csrfToken(),
  };
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.append(input);
  }
  document.body.append(form);
  form.submit();
}

export interface ActiveSession {
  id: number;
  ip: string;
  user_agent: string;
  created_at: number;
  is_current: boolean;
}

export interface ConnectedAccount {
  uid: string;
  display: string;
  provider: { id: string; name: string };
}

export const listSessions = async () =>
  (await request<{ data: ActiveSession[] }>(`${BASE}/auth/sessions`)).body.data;
export const endSession = async (id: number) =>
  (
    await request<{ data: ActiveSession[] }>(`${BASE}/auth/sessions`, {
      method: "DELETE",
      body: { sessions: [id] },
    })
  ).body.data;
export const listConnectedAccounts = async () =>
  (await request<{ data: ConnectedAccount[] }>(`${BASE}/account/providers`)).body.data;
export const disconnectAccount = async (account: ConnectedAccount) =>
  (
    await request<{ data: ConnectedAccount[] }>(`${BASE}/account/providers`, {
      method: "DELETE",
      body: { provider: account.provider.id, account: account.uid },
    })
  ).body.data;

export interface SecurityEvent {
  id: number;
  description: string;
  ip_address: string | null;
  user_agent: string;
  created_at: string;
}

export interface Page<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export const listSecurityEvents = async (page: number) =>
  (await request<Page<SecurityEvent>>(`/api/v1/account/security-events/?page=${page}`)).body;
