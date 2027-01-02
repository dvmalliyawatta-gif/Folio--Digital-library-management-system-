import { apiClient } from "@/services/apiClient";

/** Returns the signed-in user. */
const fetchCurrentUser = async () => {
  const { data } = await apiClient.http.get("/auth/me");
  return data.user;
};

export const login = async (credentials) => {
  const { data } = await apiClient.http.post("/auth/login", credentials);
  apiClient.setToken(data.token);
  return data.user;
};

/** After a page reload the token is gone, but the session cookie remains. */
export const restoreSession = async () => {
  await apiClient.renew();
  return fetchCurrentUser();
};

export const logout = async () => {
  await apiClient.postWithCsrf("/auth/logout");
  apiClient.setToken(null);
};

/** FR-R01. Resolves to the server's message. */
export const register = async (details) => {
  const { data } = await apiClient.http.post("/auth/register", details);
  return data.message;
};