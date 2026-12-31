import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as SecureStore from "expo-secure-store";
import { api } from "../api";
import { authClient } from "./auth-client";
import { discardAll } from "./outbox";

type Account = { accountantEmail: string | null };
const saveEmail = (accountantEmail: string | null) =>
  api<Account>("/me", "PATCH", { accountantEmail });

export const useUser = () => authClient.useSession().data?.user;

/** La 2.0.0 guardaba el correo del contador en el teléfono: se sube una sola vez. */
async function loadAccount(userId: string) {
  const account = await api<Account>("/me");
  const key = "konti.profile." + userId;
  const old = SecureStore.getItem(key);
  if (!old) return account;
  const { email } = JSON.parse(old) as { email?: string };
  const current = email && !account.accountantEmail ? await saveEmail(email) : account;
  await SecureStore.deleteItemAsync(key);
  return current;
}
export function useAccount() {
  const user = useUser();
  return useQuery({
    queryKey: ["account"],
    enabled: !!user,
    queryFn: () => loadAccount(user!.id),
  });
}
export function useSaveEmail() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: saveEmail,
    onSuccess: (account) => cache.setQueryData(["account"], account),
  });
}
export async function signIn() {
  const { error } = await authClient.signIn.social({ provider: "google", callbackURL: "/" });
  if (error) throw Error(error.message);
}
export async function deleteAccount(userId: string) {
  await api("/me", "DELETE");
  discardAll(userId);
  await authClient.signOut();
}
