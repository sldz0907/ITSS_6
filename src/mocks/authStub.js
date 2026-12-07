import { useEffect, useState } from "react";
import { CURRENT_USER } from "../model.js";

const AUTH_STORAGE_KEY = "cung-hoc-dev-auth-user";
const GUEST_VALUE = "__guest__";

// Danh sách tài khoản giả lập phục vụ kiểm thử phân quyền khi chưa nối hệ thống xác thực thật
export const DEV_USERS = Object.freeze([
  {
    ...CURRENT_USER,
    label: "User A · Minh Anh",
  },
  {
    id: "duc-huy",
    name: "Đức Huy",
    initials: "DH",
    color: "blue",
    role: "Sinh viên",
    label: "User B · Đức Huy",
  },
]);

const listeners = new Set();

function readStoredUserId() {
  try {
    const saved = globalThis.localStorage?.getItem(AUTH_STORAGE_KEY);
    if (saved === GUEST_VALUE) return null;
    if (saved && DEV_USERS.some(user => user.id === saved)) return saved;
  } catch {
    // Bỏ qua lỗi truy cập localStorage nếu trình duyệt đang chặn lưu trữ
  }
  return DEV_USERS[0].id;
}

let activeUserId = readStoredUserId();

function emitChange() {
  const user = getCurrentUser();
  listeners.forEach(listener => listener(user));
}

// Tạm lấy user giả lập ở chế độ dev khi chưa nối xác thực
export function getCurrentUser() {
  if (!activeUserId) return null;
  return DEV_USERS.find(user => user.id === activeUserId) || null;
}

export function isAuthenticated() {
  return getCurrentUser() !== null;
}

export function setCurrentUserId(userIdOrNull) {
  const validUser = userIdOrNull
    ? DEV_USERS.find(user => user.id === userIdOrNull)
    : null;
  activeUserId = validUser ? validUser.id : null;

  try {
    globalThis.localStorage?.setItem(
      AUTH_STORAGE_KEY,
      activeUserId || GUEST_VALUE
    );
  } catch {
    // Không làm gián đoạn quá trình đổi tài khoản thử nghiệm nếu không ghi được bộ nhớ cục bộ
  }
  emitChange();
  return getCurrentUser();
}

export function subscribeAuth(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function resetAuthStub() {
  return setCurrentUserId(DEV_USERS[0].id);
}

export function useAuthStub() {
  const [currentUser, setCurrentUser] = useState(getCurrentUser);

  useEffect(() => {
    setCurrentUser(getCurrentUser());
    return subscribeAuth(setCurrentUser);
  }, []);

  return {
    currentUser,
    isAuthenticated: Boolean(currentUser),
    users: DEV_USERS,
    switchUser: setCurrentUserId,
  };
}
