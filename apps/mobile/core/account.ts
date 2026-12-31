import { GoogleOneTapSignIn } from "@react-native-google-signin/google-signin";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as SecureStore from "expo-secure-store";
import { api } from "../api";
import { authClient } from "./auth-client";
import { discardAll } from "./outbox";

// The API's own client ID: Google issues the token for it.
const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
if (!webClientId) throw new Error("EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is not defined");
GoogleOneTapSignIn.configure({ webClientId });

type Account = { accountantEmail: string | null };
const saveEmail = (accountantEmail: string | null) =>
  api<Account>("/me", "PATCH", { accountantEmail });

export const useUser = () => authClient.useSession().data?.user;

/** 2.0.0 kept the accountant's email on the phone: it is uploaded only once. */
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
/** Android's own Google sheet gives the token, and the API verifies it. Closing it is not an error. */
export async function signIn() {
  const google = await GoogleOneTapSignIn.authenticate();
  if (google.isCancelled) return;
  if (google.error) throw google.error;
  const { error } = await authClient.signIn.social({
    provider: "google",
    idToken: { token: google.user.idToken },
  });
  if (error) throw Error(error.message);
}
/** Also leaves Google, so the next sign-in asks instead of entering on its own. */
export async function signOut() {
  await authClient.signOut();
  await GoogleOneTapSignIn.signOut();
}
export async function deleteAccount(userId: string) {
  await api("/me", "DELETE");
  discardAll(userId);
  await signOut();
}
