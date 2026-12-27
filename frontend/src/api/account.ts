import { request } from "./client";

export interface Profile {
  name: string;
  email: string;
}

export interface Usage {
  configured: boolean;
  used_today: number;
  daily_limit: number;
}

export const getProfile = async () => (await request<Profile>("/api/v1/account/profile/")).body;
export const updateProfile = async (body: { name: string }) =>
  (await request<Profile>("/api/v1/account/profile/", { method: "PATCH", body })).body;
export const confirmAdult = () =>
  request<null>("/api/v1/account/adult-confirmation/", { method: "POST" });
export const getUsage = async () => (await request<Usage>("/api/v1/account/usage/")).body;
