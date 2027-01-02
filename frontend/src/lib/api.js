const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

export async function apiRequestDetailed(path, { token, method = "GET", body, headers = {} } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });
  } catch (cause) {
    const error = new Error("Unable to reach the ReSource server. Please check your connection or backend status.");
    error.code = "NETWORK_ERROR";
    error.cause = cause;
    throw error;
  }

  if (response.status === 204) {
    return { data: null, headers: response.headers, status: response.status };
  }

  const text = await response.text();
  let payload = {};
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = {};
    }
  }

  if (!response.ok) {
    const error = new Error(payload?.error?.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.code = payload?.error?.code || null;
    throw error;
  }

  return {
    data: payload.data ?? payload,
    headers: response.headers,
    status: response.status
  };
}

export async function apiRequest(path, options = {}) {
  const { data } = await apiRequestDetailed(path, options);
  return data;
}

export { API_BASE };
