export const API_BASE = "/api/v1";

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("biglook_token");
}

export function setAuthToken(token: string) {
  if (typeof window !== "undefined") {
    localStorage.setItem("biglook_token", token);
  }
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("biglook_refresh_token");
}

export function setRefreshToken(token: string) {
  if (typeof window !== "undefined") {
    localStorage.setItem("biglook_refresh_token", token);
  }
}

export function getCurrentUser(): any | null {
  if (typeof window === "undefined") return null;
  const user = localStorage.getItem("biglook_user");
  return user ? JSON.parse(user) : null;
}

export function setCurrentUser(user: any) {
  if (typeof window !== "undefined") {
    localStorage.setItem("biglook_user", JSON.stringify(user));
  }
}

export function clearSessionStorage() {
  if (typeof window !== "undefined") {
    localStorage.removeItem("biglook_token");
    localStorage.removeItem("biglook_refresh_token");
    localStorage.removeItem("biglook_user");
  }
}

export function logout() {
  if (typeof window !== "undefined") {
    clearSessionStorage();
    window.location.href = "/login";
  }
}

let activeRefreshPromise: Promise<string | null> | null = null;

export async function tryRefreshAccessToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!res.ok) {
        return null;
      }
      const data = await res.json();
      if (data.access_token) {
        setAuthToken(data.access_token);
        if (data.refresh_token) setRefreshToken(data.refresh_token);
        if (data.user) setCurrentUser(data.user);
        return data.access_token as string;
      }
      return null;
    } catch {
      return null;
    } finally {
      activeRefreshPromise = null;
    }
  })();

  return activeRefreshPromise;
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const isAuthEndpoint = endpoint.startsWith("/auth/login") || endpoint.startsWith("/auth/refresh") || endpoint.startsWith("/auth/otp") || endpoint.startsWith("/auth/setup-password");

  const makeFetch = (tokenOverride?: string | null) => {
    const token = tokenOverride !== undefined ? tokenOverride : getAuthToken();
    const headers: HeadersInit = {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(options.headers || {}),
    };
    if (token) {
      (headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
    }
    const url = endpoint.startsWith("http")
      ? endpoint
      : `${API_BASE}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

    return fetch(url, { ...options, headers });
  };

  let response = await makeFetch();

  // Attempt silent refresh on 401 before giving up
  if (response.status === 401 && !isAuthEndpoint) {
    const newToken = await tryRefreshAccessToken();
    if (newToken) {
      response = await makeFetch(newToken);
    } else {
      clearSessionStorage();
      if (typeof window !== "undefined" && window.location.pathname.startsWith("/admin")) {
        const nextPath = encodeURIComponent(window.location.pathname);
        window.location.href = `/login?next=${nextPath}&expired=1`;
      }
      throw new Error("Your session has expired. Redirecting to sign in...");
    }
  }

  if (!response.ok) {
    let errorMsg = `Request failed (${response.status})`;
    let errorJson: any = null;
    try {
      errorJson = await response.json();
      errorMsg = errorJson.detail || errorJson.message || errorMsg;
    } catch {
      // ignore
    }
    if (response.status === 402 && typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("biglook:license-suspended", {
          detail: errorJson?.license || {
            status: "SUSPENDED",
            is_active: false,
            reason: errorMsg,
          },
        })
      );
    }
    throw new Error(errorMsg);
  }

  return response.json();
}

export async function downloadAuthenticatedFile(endpoint: string, fallbackFilename: string) {
  const url = endpoint.startsWith("http")
    ? endpoint
    : `${API_BASE}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

  const doDownload = (tok: string | null) =>
    fetch(url, {
      headers: tok ? { Authorization: `Bearer ${tok}` } : {},
    });

  let response = await doDownload(getAuthToken());
  if (response.status === 401) {
    const refreshed = await tryRefreshAccessToken();
    if (refreshed) {
      response = await doDownload(refreshed);
    }
  }

  if (!response.ok) {
    let errorMsg = `Download failed (${response.status})`;
    let errJson: any = null;
    try {
      errJson = await response.json();
      errorMsg = errJson.detail || errorMsg;
    } catch {
      // ignore
    }
    if (response.status === 402 && typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("biglook:license-suspended", {
          detail: errJson?.license || {
            status: "SUSPENDED",
            is_active: false,
            reason: errorMsg,
          },
        })
      );
    }
    throw new Error(errorMsg);
  }

  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match ? match[1] : fallbackFilename;

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}
