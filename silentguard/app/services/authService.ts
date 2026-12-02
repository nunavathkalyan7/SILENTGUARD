import { request, type Profile } from "../lib/api";
export { getProfile } from "../lib/auth";

export function login(email: string, password: string) {
  return request<{ access_token: string; token_type: string }>("/auth/login", {
    method: "POST",
    body: new URLSearchParams({ username: email, password }),
  }, false);
}

export function register(name: string, email: string, password: string) {
  return request<Profile>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ name, email, password }),
  }, false);
}
