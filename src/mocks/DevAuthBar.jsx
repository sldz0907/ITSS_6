import React, { useState } from "react";
import { useAuthStub } from "./authStub.js";

// Nút chuyển tài khoản tạm thu gọn ở góc dưới, chỉ bật trong môi trường dev để kiểm thử phân quyền
export function DevAuthBar() {
  const { currentUser, users, switchUser } = useAuthStub();
  const [open, setOpen] = useState(false);

  if (!import.meta.env?.DEV) return null;

  return (
    <div className="dev-auth-fab" role="region" aria-label="Chuyển tài khoản thử nghiệm">
      {open ? (
        <div className="dev-auth-popover">
          <div className="dev-auth-popover-title">Tài khoản thử nghiệm</div>
          {users.map(user => {
            const active = currentUser?.id === user.id;
            return (
              <button
                key={user.id}
                type="button"
                className={`dev-auth-option${active ? " active" : ""}`}
                aria-pressed={active}
                onClick={() => {
                  switchUser(user.id);
                  setOpen(false);
                }}
              >
                {user.label}
              </button>
            );
          })}
          <button
            type="button"
            className={`dev-auth-option${!currentUser ? " active" : ""}`}
            aria-pressed={!currentUser}
            onClick={() => {
              switchUser(null);
              setOpen(false);
            }}
          >
            Chưa đăng nhập
          </button>
        </div>
      ) : null}

      <button
        type="button"
        className="dev-auth-trigger"
        aria-expanded={open}
        onClick={() => setOpen(prev => !prev)}
      >
        <span className={`dev-auth-dot${currentUser ? " online" : ""}`} aria-hidden="true" />
        <span>Dev · {currentUser ? currentUser.name : "Khách"}</span>
      </button>
    </div>
  );
}
