import axios from "axios";

const REQUEST_TIMEOUT_MS = 15_000;
// A 401 from these means "wrong details" or "no session", so renewing cannot help.
const NO_RENEWAL = ["/auth/login", "/auth/refresh", "/auth/logout", "/auth/csrf"];

/** Lets one browser tab renew at a time, because each refresh token works once. */
const withTabLock = (task) =>
  globalThis.navigator?.locks ? navigator.locks.request("folio-refresh", task) : task();

/**
 * Builds the HTTP client. The access token is held in memory only, so a saved
 * copy can never be read from browser storage.
 *
 * @param {object} [config] - Extra axios settings (tests pass an adapter).
 */
export const createApiClient = (config = {}) => {
  const http = axios.create({ timeout: REQUEST_TIMEOUT_MS, withCredentials: true, ...config });
  let accessToken = null;
  let renewal = null;
  let onSessionEnd = () => {};

  const setToken = (token) => {
    accessToken = token;
  };

  /** Calls a route that relies on the session cookie, which needs the CSRF token. */
  const postWithCsrf = async (url) => {
    const { data } = await http.get("/auth/csrf");
    return http.post(url, undefined, { headers: { "X-CSRF-Token": data.csrfToken } });
  };

  /** Gets a new access token. Simultaneous callers share one request. */
  const renew = () => {
    renewal ??= withTabLock(() => postWithCsrf("/auth/refresh"))
      .then(({ data }) => setToken(data.token))
      .catch((error) => {
        setToken(null);
        throw error;
      })
      .finally(() => {
        renewal = null;
      });
    return renewal;
  };

  http.interceptors.request.use((request) => {
    if (accessToken) request.headers.Authorization = `Bearer ${accessToken}`;
    return request;
  });

  http.interceptors.response.use(undefined, async (error) => {
    const request = error.config;
    const canRenew =
      error.response?.status === 401 && !request.retried && !NO_RENEWAL.includes(request.url);
    if (!canRenew) throw error;

    try {
      await renew();
    } catch {
      onSessionEnd();
      throw error;
    }
    return http({ ...request, retried: true });
  });

  return {
    http,
    renew,
    postWithCsrf,
    setToken,
    setSessionEndHandler: (handler) => {
      onSessionEnd = handler;
    },
  };
};

export const apiClient = createApiClient({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
});

/** The message to show a person when a request fails. */
export const errorMessage = (error) =>
  error.response?.data?.message ?? "Cannot reach the library server. Please try again.";
