"use client";

import { createContext, useContext } from "react";
import { request, type Profile } from "./api";

export const AccountContext = createContext<Profile | null>(null);

export function useCanOperate() {
  return useContext(AccountContext)?.role === "operator";
}

export function getToken() {
  return localStorage.getItem("token");
}

export function logout() {
  localStorage.removeItem("token");
}

export function getProfile() {
  return request<Profile>("/auth/profile");
}
