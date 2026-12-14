import React, { useRef, useState } from "react";
import { LogIn, UserPlus } from "lucide-react";
import { useAuth } from "../api/authApi.js";
import { isApiError } from "../api/httpClient.js";
import { Modal } from "./UI.jsx";

export function AuthModal({ initialMode = "signin", onSuccess, onClose }) {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState(initialMode === "signup" ? "signup" : "signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  function switchTab(nextMode) {
    if (submitting) return;
    setMode(nextMode);
    setFieldErrors({});
    setSubmitError("");
  }

  function clearError(field) {
    if (fieldErrors[field]) {
      setFieldErrors(prev => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (submitError) setSubmitError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submittingRef.current) return;

    const errors = {};
    if (mode === "signup" && displayName.trim().length < 2) {
      errors.displayName = "Tên hiển thị cần ít nhất 2 ký tự.";
    }
    if (!email.trim()) {
      errors.email = "Vui lòng nhập email.";
    }
    if (password.length < 6) {
      errors.password = "Mật khẩu cần tối thiểu 6 ký tự.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSubmitError(Object.values(errors)[0]);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setFieldErrors({});
    setSubmitError("");

    try {
      const user =
        mode === "signup"
          ? await signUp({ displayName, email, password })
          : await signIn({ email, password });
      onSuccess?.(user, mode);
    } catch (err) {
      if (isApiError(err)) {
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
        setSubmitError(err.message);
      } else {
        setSubmitError("Không thể xác thực tài khoản. Vui lòng thử lại.");
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title={mode === "signup" ? "Đăng ký tài khoản" : "Đăng nhập Cùng Học"}
      onClose={submitting ? () => {} : onClose}
    >
      <div className="form-stack">
        <div className="auth-tabs" role="tablist" aria-label="Chọn chế độ xác thực">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signin"}
            className={`auth-tab${mode === "signin" ? " active" : ""}`}
            onClick={() => switchTab("signin")}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            className={`auth-tab${mode === "signup" ? " active" : ""}`}
            onClick={() => switchTab("signup")}
          >
            Đăng ký
          </button>
        </div>

        <form noValidate className="form-stack" onSubmit={handleSubmit}>
          {mode === "signup" ? (
            <label>
              Tên hiển thị
              <input
                name="displayName"
                maxLength={60}
                className={fieldErrors.displayName ? "field-invalid" : ""}
                value={displayName}
                disabled={submitting}
                onChange={event => {
                  setDisplayName(event.target.value);
                  clearError("displayName");
                }}
                placeholder="Ví dụ: Hoàng Nam"
              />
              {fieldErrors.displayName ? (
                <span className="field-error" role="alert">{fieldErrors.displayName}</span>
              ) : null}
            </label>
          ) : null}

          <label>
            Email
            <input
              name="email"
              type="email"
              maxLength={120}
              className={fieldErrors.email ? "field-invalid" : ""}
              value={email}
              disabled={submitting}
              onChange={event => {
                setEmail(event.target.value);
                clearError("email");
              }}
              placeholder="ten@cunghoc.edu.vn"
            />
            {fieldErrors.email ? (
              <span className="field-error" role="alert">{fieldErrors.email}</span>
            ) : null}
          </label>

          <label>
            Mật khẩu
            <input
              name="password"
              type="password"
              maxLength={80}
              className={fieldErrors.password ? "field-invalid" : ""}
              value={password}
              disabled={submitting}
              onChange={event => {
                setPassword(event.target.value);
                clearError("password");
              }}
              placeholder="Tối thiểu 6 ký tự"
            />
            {fieldErrors.password ? (
              <span className="field-error" role="alert">{fieldErrors.password}</span>
            ) : null}
          </label>

          {submitError ? (
            <p className="form-error" role="alert">{submitError}</p>
          ) : null}

          <div className="button-row">
            <button
              type="button"
              className="button secondary"
              disabled={submitting}
              onClick={onClose}
            >
              Hủy
            </button>
            <button type="submit" className="button" disabled={submitting}>
              {mode === "signup" ? <UserPlus size={16} /> : <LogIn size={16} />}
              {submitting
                ? "Đang xử lý..."
                : mode === "signup"
                  ? "Tạo tài khoản"
                  : "Đăng nhập"}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
