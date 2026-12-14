const TOKEN_STORAGE_KEY = "cung-hoc-a-token";

export const ERROR_CODES = Object.freeze({
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  DELETED: "DELETED",
  HIDDEN: "HIDDEN",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  CONFLICT: "CONFLICT",
  NETWORK_ERROR: "NETWORK_ERROR",
});

export class ApiClientError extends Error {
  constructor(code, message, options = {}) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.status = options.status || 0;
    this.fieldErrors = options.fieldErrors || null;
  }
}

export function isApiError(error) {
  return error instanceof ApiClientError;
}

export function safeHttpsUrl(value) {
  try {
    const url = new URL(String(value || "").trim());
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

export function getAuthToken() {
  try {
    return globalThis.localStorage?.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      globalThis.localStorage?.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      globalThis.localStorage?.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Bỏ qua lỗi lưu token nếu trình duyệt đang chặn localStorage
  }
}

function buildUrl(path) {
  const base = String(import.meta.env?.VITE_API_URL || "").trim().replace(/\/+$/, "");
  const normalizedPath = String(path || "").startsWith("/") ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

export async function apiRequest(path, options = {}) {
  const { method = "GET", body, headers = {} } = options;
  const token = getAuthToken();

  const requestHeaders = {
    ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  };

  let response;
  try {
    response = await fetch(buildUrl(path), {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiClientError(
      ERROR_CODES.NETWORK_ERROR,
      "Không kết nối được tới máy chủ. Vui lòng kiểm tra lại mạng hoặc backend."
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const code =
      data?.code ||
      (response.status === 401
        ? ERROR_CODES.UNAUTHORIZED
        : response.status === 403
          ? ERROR_CODES.FORBIDDEN
          : response.status === 409
            ? ERROR_CODES.CONFLICT
            : response.status === 410
              ? ERROR_CODES.DELETED
              : ERROR_CODES.NOT_FOUND);

    throw new ApiClientError(
      code,
      data?.message || "Yêu cầu không thành công. Vui lòng thử lại.",
      {
        status: response.status,
        fieldErrors: data?.fieldErrors || null,
      }
    );
  }

  return data;
}
