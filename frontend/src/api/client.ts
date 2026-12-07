const rawBase =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? "http://localhost:4000" : "");
const API_BASE =
  !rawBase || rawBase.startsWith("http") ? rawBase : `https://${rawBase}`;

function getToken(): string | null {
  return localStorage.getItem("lifesolve_admin_token");
}

export function setToken(token: string | null) {
  if (token) {
    localStorage.setItem("lifesolve_admin_token", token);
  } else {
    localStorage.removeItem("lifesolve_admin_token");
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    setToken(null);
    window.dispatchEvent(new Event("lifesolve:unauthorized"));
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || "Request failed");
  }

  return res.json() as Promise<T>;
}

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string; username: string }>("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  getOverview: () => request<any>("/api/admin/overview"),
  getConversations: (q = "", status = "") => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    return request<{ conversations: any[] }>(`/api/admin/conversations?${params.toString()}`);
  },
  getConversationDetail: (id: string) => request<any>(`/api/admin/conversations/${id}`),
  updateConversationStatus: (id: string, status: string) =>
    request<any>(`/api/admin/conversations/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  getUsers: () => request<{ users: any[] }>("/api/admin/users"),
  deleteUserData: (id: string) =>
    request<{ success: boolean }>(`/api/admin/users/${id}/data`, {
      method: "DELETE",
    }),
  getConfig: () => request<any>("/api/admin/config"),
  saveConfig: (payload: any) =>
    request<{ success: boolean }>("/api/admin/config", {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  getLogs: () => request<{ errors: any[]; webhooks: any[] }>("/api/admin/logs"),
  sendSimulatorMessage: (whatsappId: string, text: string, displayName?: string) =>
    request<any>("/api/admin/simulator", {
      method: "POST",
      body: JSON.stringify({ whatsappId, text, displayName }),
    }),
};
