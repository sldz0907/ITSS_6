import React from "react";
import { useAuthStub } from "./authStub.js";

const barStyle = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "8px",
  padding: "8px 12px",
  background: "#f8fafc",
  borderBottom: "1px solid #e2e8f0",
  fontSize: "13px",
  color: "#334155",
};

const groupStyle = {
  display: "flex",
  flexWrap: "wrap",
  gap: "6px",
};

function buttonStyle(active) {
  return {
    padding: "4px 10px",
    borderRadius: "999px",
    border: active ? "1px solid #2563eb" : "1px solid #cbd5e1",
    background: active ? "#2563eb" : "#ffffff",
    color: active ? "#ffffff" : "#1e293b",
    cursor: "pointer",
    fontSize: "12px",
    fontWeight: active ? 600 : 500,
  };
}

// Thanh chuyển tài khoản tạm chỉ bật ở môi trường dev để kiểm thử quyền đăng, sửa, xóa bài viết
export function DevAuthBar() {
  const { currentUser, users, switchUser } = useAuthStub();

  if (!import.meta.env?.DEV) return null;

  return (
    <div style={barStyle} role="region" aria-label="Chuyển tài khoản thử nghiệm">
      <strong>Chế độ Dev:</strong>
      <div style={groupStyle}>
        {users.map(user => {
          const active = currentUser?.id === user.id;
          return (
            <button
              key={user.id}
              type="button"
              style={buttonStyle(active)}
              aria-pressed={active}
              onClick={() => switchUser(user.id)}
            >
              {user.label}
            </button>
          );
        })}
        <button
          type="button"
          style={buttonStyle(!currentUser)}
          aria-pressed={!currentUser}
          onClick={() => switchUser(null)}
        >
          Chưa đăng nhập
        </button>
      </div>
    </div>
  );
}
