import React, { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Flag, RotateCw, ShieldAlert } from "lucide-react";
import { dateLabel } from "../model.js";
import { ERROR_CODES, isApiError } from "../api/httpClient.js";
import { REPORT_REASONS, reportApi } from "../api/reportApi.js";
import { Empty, Modal, TopicLink } from "./UI.jsx";

export function ReportPostDialog({ post, currentUser, onReported, onRequireAuth, onClose }) {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submittingRef.current) return;

    if (!currentUser) {
      setError("Bạn cần đăng nhập để gửi báo cáo bài viết.");
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError("");

    try {
      await reportApi.reportPost(post.id, { reason, details: details.trim() });
      onReported?.();
    } catch (err) {
      setError(
        isApiError(err) ? err.message : "Không thể gửi báo cáo. Vui lòng thử lại."
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Modal title="Báo cáo bài viết" onClose={submitting ? () => {} : onClose}>
      {!currentUser ? (
        <div className="form-stack">
          <div className="notice">
            <strong>Bạn chưa đăng nhập.</strong>
            <p>Vui lòng đăng nhập để gửi báo cáo nội dung vi phạm.</p>
          </div>
          <div className="button-row">
            <button type="button" className="button secondary" onClick={onClose}>
              Đóng
            </button>
            <button
              type="button"
              className="button"
              onClick={() => {
                onClose();
                onRequireAuth?.();
              }}
            >
              Đăng nhập / Đăng ký
            </button>
          </div>
        </div>
      ) : (
        <form className="form-stack" onSubmit={handleSubmit}>
          <p className="muted">
            Bài viết: <strong>{post.title || "Bài viết cộng đồng"}</strong>
          </p>
          <label>
            Lý do báo cáo
            <select
              name="reason"
              value={reason}
              disabled={submitting}
              onChange={event => {
                setReason(event.target.value);
                setError("");
              }}
            >
              {REPORT_REASONS.map(item => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>
          <label>
            Mô tả thêm <small className="muted">(tùy chọn)</small>
            <textarea
              name="details"
              rows={3}
              maxLength={600}
              value={details}
              disabled={submitting}
              onChange={event => setDetails(event.target.value)}
              placeholder="Ghi chú thêm thông tin giúp quản lý kiểm tra nhanh hơn..."
            />
          </label>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <div className="button-row">
            <button
              type="button"
              className="button secondary"
              disabled={submitting}
              onClick={onClose}
            >
              Hủy
            </button>
            <button type="submit" className="button danger" disabled={submitting}>
              <Flag size={16} /> {submitting ? "Đang gửi..." : "Gửi báo cáo"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function ModerationView({ currentUser, onModerated, onRequireAuth }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorCode, setErrorCode] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [busyPostId, setBusyPostId] = useState("");
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorCode("");
    setErrorMsg("");

    reportApi.listReportedPosts().then(list => {
      if (!cancelled) setItems(list);
    }).catch(err => {
      if (cancelled) return;
      setErrorCode(isApiError(err) ? err.code : "ERROR");
      setErrorMsg(
        isApiError(err) ? err.message : "Không tải được danh sách báo cáo."
      );
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, currentUser?.role, retryTick]);

  async function toggleHide(post) {
    if (busyPostId) return;
    setBusyPostId(post.id);
    setErrorMsg("");
    try {
      const updated = await reportApi.setPostVisibility(post.id, !post.is_hidden);
      setItems(prev =>
        prev.map(entry =>
          entry.post.id === post.id ? { ...entry, post: { ...entry.post, ...updated } } : entry
        )
      );
      onModerated?.(updated);
    } catch (err) {
      setErrorMsg(
        isApiError(err) ? err.message : "Không thể cập nhật trạng thái bài viết."
      );
    } finally {
      setBusyPostId("");
    }
  }

  return (
    <>
      <header className="page-heading">
        <div>
          <p className="eyebrow">Quản lý cộng đồng</p>
          <h1>Kiểm duyệt nội dung</h1>
          <p>Xem các bài viết bị báo cáo và ẩn nội dung vi phạm khi cần thiết.</p>
        </div>
      </header>

      {loading ? (
        <section className="card section" role="status">
          <p className="muted">Đang tải danh sách báo cáo...</p>
        </section>
      ) : errorCode === ERROR_CODES.UNAUTHORIZED ? (
        <Empty icon={ShieldAlert} title="Yêu cầu đăng nhập quản lý">
          <p>{errorMsg}</p>
          <button type="button" className="button" onClick={() => onRequireAuth?.()}>
            Đăng nhập tài khoản quản lý
          </button>
        </Empty>
      ) : errorCode === ERROR_CODES.FORBIDDEN ? (
        <Empty icon={ShieldAlert} title="Không có quyền truy cập">
          <p>{errorMsg}</p>
          <a className="button" href="#home">Về bảng tin</a>
        </Empty>
      ) : errorMsg && items.length === 0 ? (
        <section className="card section stack" role="alert">
          <p className="form-error">{errorMsg}</p>
          <div>
            <button type="button" className="button secondary" onClick={() => setRetryTick(v => v + 1)}>
              <RotateCw size={16} /> Thử lại
            </button>
          </div>
        </section>
      ) : items.length === 0 ? (
        <Empty icon={ShieldAlert} title="Chưa có báo cáo nào">
          <p>Hiện tại chưa có bài viết nào bị cộng đồng báo cáo.</p>
          <a className="button secondary" href="#home">Về bảng tin</a>
        </Empty>
      ) : (
        <div className="stack">
          {errorMsg ? <p className="form-error" role="alert">{errorMsg}</p> : null}
          {items.map(({ post, reports, reportCount }) => (
            <article key={post.id} className="card section stack">
              <div className="moderation-head">
                <div>
                  <div className="button-row">
                    <span className={`post-type ${post.is_hidden ? "hidden-badge" : "question"}`}>
                      {post.is_hidden ? "Đã ẩn khỏi cộng đồng" : "Đang hiển thị"}
                    </span>
                    <span className="muted small">{reportCount} lượt báo cáo</span>
                  </div>
                  <h2 style={{ marginTop: "8px" }}>{post.title || "Bài viết cộng đồng"}</h2>
                  <small className="muted">
                    Tác giả: {post.author_name} · <TopicLink id={post.topic_id} /> · {dateLabel(post.created_at)}
                  </small>
                </div>
                <button
                  type="button"
                  className={`button ${post.is_hidden ? "secondary" : "danger"}`}
                  disabled={busyPostId === post.id}
                  onClick={() => toggleHide(post)}
                >
                  {post.is_hidden ? <Eye size={16} /> : <EyeOff size={16} />}
                  {busyPostId === post.id
                    ? "Đang xử lý..."
                    : post.is_hidden
                      ? "Khôi phục hiển thị"
                      : "Ẩn bài viết"}
                </button>
              </div>
              <p className="muted">{post.content}</p>
              <div className="report-reasons-box">
                <strong>Chi tiết báo cáo:</strong>
                <ul>
                  {reports.map(rep => (
                    <li key={rep.id}>
                      <strong>{rep.reason}</strong> — bởi {rep.reporter_name || "Thành viên"} ({dateLabel(rep.created_at)})
                      {rep.details ? <div className="muted small">{rep.details}</div> : null}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
