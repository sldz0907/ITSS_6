import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ExternalLink,
  Pencil,
  Plus,
  RotateCw,
  Trash2,
  X,
} from "lucide-react";
import { topicById } from "../model.js";
import { ERROR_CODES, isApiError, safeHttpsUrl } from "../api/httpClient.js";
import { computePlanProgress, planApi } from "../api/planApi.js";
import { POST_STATUS } from "../api/postApi.js";
import { Empty, Modal, TopicLink, TopicMark, TopicSelect } from "./UI.jsx";

export function Progress({ plan }) {
  const { done, total, percent } = computePlanProgress(plan);
  return (
    <div className="progress-block">
      <div className="progress-caption">
        <small>{done}/{total} việc hoàn thành</small>
        <strong>{percent}%</strong>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-label={`Tiến độ ${plan.title || plan.name}`}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export function PlanEditor({ plan = null, topicId = "", onSaved, onClose }) {
  const isEditing = Boolean(plan);
  const [title, setTitle] = useState(plan?.title || plan?.name || "");
  const [topic, setTopic] = useState(plan?.topic_id || plan?.topicId || topicId || "");
  const [goal, setGoal] = useState(plan?.goal || "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submittingRef.current) return;

    if (!title.trim()) {
      setError("Vui lòng nhập tên kế hoạch.");
      return;
    }
    if (!topic) {
      setError("Vui lòng chọn môn học cho kế hoạch.");
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setError("");

    try {
      const saved = isEditing
        ? await planApi.updatePlan(plan.id, { title: title.trim(), topicId: topic, goal: goal.trim() })
        : await planApi.createPlan({ title: title.trim(), topicId: topic, goal: goal.trim() });
      onSaved?.(saved, isEditing);
    } catch (err) {
      setError(
        isApiError(err) ? err.message : "Không thể lưu kế hoạch. Vui lòng thử lại."
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title={isEditing ? "Chỉnh sửa kế hoạch" : "Tạo kế hoạch học tập"}
      onClose={submitting ? () => {} : onClose}
    >
      <form noValidate className="form-stack" onSubmit={handleSubmit}>
        <label>
          Tên kế hoạch
          <input
            name="planName"
            value={title}
            disabled={submitting}
            onChange={event => {
              setTitle(event.target.value);
              setError("");
            }}
            maxLength={120}
            placeholder="Ví dụ: Làm chủ lập trình Socket"
          />
        </label>
        <label>
          Môn học / chủ đề
          <TopicSelect
            value={topic}
            onChange={value => {
              setTopic(value);
              setError("");
            }}
          />
        </label>
        <label>
          Mục tiêu
          <textarea
            name="goal"
            value={goal}
            disabled={submitting}
            onChange={event => setGoal(event.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="Bạn muốn làm được điều gì sau kế hoạch này?"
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
          <button className="button" type="submit" disabled={submitting}>
            <Check size={17} />
            {submitting ? "Đang lưu..." : isEditing ? "Lưu thay đổi" : "Tạo kế hoạch"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function DeletePlanDialog({ plan, onDeleted, onClose }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const deletingRef = useRef(false);

  async function handleConfirm() {
    if (deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    setError("");

    try {
      await planApi.deletePlan(plan.id);
      onDeleted?.();
    } catch (err) {
      setError(
        isApiError(err) ? err.message : "Không thể xóa kế hoạch."
      );
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  }

  return (
    <Modal title="Xóa kế hoạch?" onClose={deleting ? () => {} : onClose}>
      <div className="form-stack">
        <p>
          Kế hoạch “{plan.title || plan.name}”, các đầu việc và mục đã lưu trong kế hoạch sẽ bị xóa.
        </p>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <div className="button-row">
          <button
            type="button"
            className="button secondary"
            disabled={deleting}
            onClick={onClose}
          >
            Hủy
          </button>
          <button
            type="button"
            className="button danger"
            disabled={deleting}
            onClick={handleConfirm}
          >
            {deleting ? "Đang xóa..." : "Xác nhận xóa"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function PlansHome({ currentUser, refreshVersion = 0, onCreate, onRequireAuth }) {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    if (!currentUser) {
      setPlans([]);
      setLoading(false);
      setError("");
      return;
    }

    setLoading(true);
    setError("");

    planApi.listMyPlans().then(list => {
      if (!cancelled) setPlans(list);
    }).catch(err => {
      if (!cancelled) {
        setError(
          isApiError(err) ? err.message : "Không tải được danh sách kế hoạch."
        );
      }
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, refreshVersion, retryTick]);

  return (
    <>
      <header className="page-heading">
        <div>
          <p className="eyebrow">Không gian cá nhân</p>
          <h1>Kế hoạch học tập</h1>
          <p>Học từng bước, theo cách riêng tư của bạn.</p>
        </div>
        {currentUser ? (
          <button type="button" className="button" onClick={onCreate}>
            <Plus size={17} /> Tạo kế hoạch
          </button>
        ) : null}
      </header>

      {!currentUser ? (
        <Empty title="Đăng nhập để quản lý kế hoạch riêng tư">
          <p>Mỗi tài khoản có không gian kế hoạch, checklist và bài viết đã lưu riêng biệt.</p>
          <button type="button" className="button" onClick={() => onRequireAuth?.()}>
            Đăng nhập / Đăng ký
          </button>
        </Empty>
      ) : loading ? (
        <section className="card section" role="status">
          <p className="muted">Đang tải kế hoạch của bạn...</p>
        </section>
      ) : error ? (
        <section className="card section stack" role="alert">
          <p className="form-error">{error}</p>
          <div>
            <button type="button" className="button secondary" onClick={() => setRetryTick(v => v + 1)}>
              <RotateCw size={16} /> Thử lại
            </button>
          </div>
        </section>
      ) : plans.length ? (
        plans.map(plan => {
          const topic = topicById(plan.topic_id || plan.topicId);
          return (
            <a key={plan.id} href={`#plan/${plan.id}`} className="card plan-card">
              <div className="plan-card-top">
                <TopicMark topic={topic} />
                <span>
                  <small>{topic?.name || "Chưa phân môn"}</small>
                  <h2>{plan.title || plan.name}</h2>
                </span>
                <ArrowRight size={19} />
              </div>
              {plan.goal ? <p className="muted">{plan.goal}</p> : null}
              <Progress plan={plan} />
            </a>
          );
        })
      ) : (
        <Empty title="Bắt đầu một kế hoạch mới">
          <p>Chọn một môn học và chia mục tiêu thành những việc nhỏ dễ theo dõi.</p>
          <button type="button" className="button" onClick={onCreate}>
            Tạo kế hoạch đầu tiên
          </button>
        </Empty>
      )}
    </>
  );
}

function TaskRow({ task, busy, onChange, onRemove }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(task.text);
  const [due, setDue] = useState(task.due || "");
  const overdue = !task.done && task.due && task.due < new Date().toLocaleDateString("en-CA");

  useEffect(() => {
    setText(task.text);
    setDue(task.due || "");
  }, [task.text, task.due]);

  if (editing) {
    return (
      <li>
        <form
          className="task-edit-form"
          onSubmit={async event => {
            event.preventDefault();
            if (!text.trim() || busy) return;
            const ok = await onChange({ text: text.trim(), due });
            if (ok) setEditing(false);
          }}
        >
          <label>
            Nội dung công việc
            <input
              aria-label="Sửa nội dung công việc"
              value={text}
              disabled={busy}
              onChange={event => setText(event.target.value)}
              maxLength={200}
              required
            />
          </label>
          <label>
            Hạn hoàn thành
            <input
              type="date"
              value={due}
              disabled={busy}
              onChange={event => setDue(event.target.value)}
            />
          </label>
          <div className="button-row">
            <button className="button" type="submit" disabled={busy}>Lưu</button>
            <button
              className="button secondary"
              type="button"
              disabled={busy}
              onClick={() => {
                setText(task.text);
                setDue(task.due || "");
                setEditing(false);
              }}
            >
              Hủy
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className={`task-row${task.done ? " task-done" : ""}`}>
      <label className="task-check">
        <input
          type="checkbox"
          checked={task.done}
          disabled={busy}
          onChange={event => onChange({ done: event.target.checked })}
        />
        <span>
          {task.text}
          {task.due ? (
            <small className={overdue ? "overdue" : ""}>
              <CalendarDays size={13} />
              {overdue ? "Quá hạn · " : ""}
              {task.due.split("-").reverse().join("/")}
            </small>
          ) : null}
        </span>
      </label>
      <button
        type="button"
        className="icon-button"
        aria-label={`Sửa việc ${task.text}`}
        disabled={busy}
        onClick={() => setEditing(true)}
      >
        <Pencil size={15} />
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label={`Xóa việc ${task.text}`}
        disabled={busy}
        onClick={onRemove}
      >
        <X size={17} />
      </button>
    </li>
  );
}

export function PlanDetail({
  planId,
  currentUser,
  refreshVersion = 0,
  onEdit,
  onDelete,
  onPlanMutated,
  onRequireAuth,
}) {
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorCode, setErrorCode] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [retryTick, setRetryTick] = useState(0);

  const [text, setText] = useState("");
  const [due, setDue] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    let cancelled = false;

    if (!currentUser) {
      setPlan(null);
      setLoading(false);
      setErrorCode(ERROR_CODES.UNAUTHORIZED);
      setErrorMsg("Bạn cần đăng nhập để xem kế hoạch học tập cá nhân.");
      return;
    }

    setLoading(true);
    setErrorCode("");
    setErrorMsg("");

    planApi.getPlanById(planId).then(loaded => {
      if (!cancelled) setPlan(loaded);
    }).catch(err => {
      if (cancelled) return;
      setPlan(null);
      setErrorCode(isApiError(err) ? err.code : "ERROR");
      setErrorMsg(
        isApiError(err) ? err.message : "Không thể tải chi tiết kế hoạch."
      );
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [planId, currentUser?.id, refreshVersion, retryTick]);

  async function runPlanMutation(fn) {
    if (busy) return false;
    setBusy(true);
    setActionError("");
    try {
      const updated = await fn();
      setPlan(updated);
      onPlanMutated?.();
      return true;
    } catch (err) {
      setActionError(
        isApiError(err) ? err.message : "Không thể cập nhật kế hoạch."
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <>
        <a className="back-link" href="#plans"><ArrowLeft size={17} /> Tất cả kế hoạch</a>
        <section className="card section" role="status">
          <p className="muted">Đang tải kế hoạch...</p>
        </section>
      </>
    );
  }

  if (errorCode === ERROR_CODES.UNAUTHORIZED) {
    return (
      <>
        <a className="back-link" href="#plans"><ArrowLeft size={17} /> Tất cả kế hoạch</a>
        <Empty title="Cần đăng nhập để xem kế hoạch">
          <p>{errorMsg}</p>
          <button type="button" className="button" onClick={() => onRequireAuth?.()}>
            Đăng nhập / Đăng ký
          </button>
        </Empty>
      </>
    );
  }

  if (errorCode === ERROR_CODES.FORBIDDEN) {
    return (
      <>
        <a className="back-link" href="#plans"><ArrowLeft size={17} /> Tất cả kế hoạch</a>
        <Empty title="Không có quyền truy cập">
          <p>{errorMsg}</p>
          <a className="button" href="#plans">Về kế hoạch của tôi</a>
        </Empty>
      </>
    );
  }

  if (errorCode || !plan) {
    return (
      <>
        <a className="back-link" href="#plans"><ArrowLeft size={17} /> Tất cả kế hoạch</a>
        <Empty title="Không tìm thấy kế hoạch">
          <p>{errorMsg || "Kế hoạch có thể đã bị xóa."}</p>
          <div className="button-row">
            <button type="button" className="button secondary" onClick={() => setRetryTick(v => v + 1)}>
              <RotateCw size={16} /> Thử lại
            </button>
            <a className="button" href="#plans">Về danh sách kế hoạch</a>
          </div>
        </Empty>
      </>
    );
  }

  const savedPosts = plan.saved_posts || [];

  return (
    <>
      <a className="back-link" href="#plans"><ArrowLeft size={17} /> Tất cả kế hoạch</a>
      <section className="card section stack">
        <div className="plan-detail-heading">
          <div>
            <TopicLink id={plan.topic_id || plan.topicId} />
            <h1>{plan.title || plan.name}</h1>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Sửa kế hoạch"
            onClick={() => onEdit?.(plan)}
          >
            <Pencil size={18} />
          </button>
        </div>
        {plan.goal ? <p className="muted">{plan.goal}</p> : null}
        <Progress plan={plan} />

        {actionError ? <p className="form-error" role="alert">{actionError}</p> : null}

        <h2>Việc cần làm</h2>
        {plan.tasks.length ? (
          <ul className="task-list">
            {plan.tasks.map(task => (
              <TaskRow
                key={task.id}
                task={task}
                busy={busy}
                onChange={patch => runPlanMutation(() => planApi.updateTask(plan.id, task.id, patch))}
                onRemove={() => runPlanMutation(() => planApi.removeTask(plan.id, task.id))}
              />
            ))}
          </ul>
        ) : (
          <p className="muted">Thêm việc đầu tiên để bắt đầu kế hoạch.</p>
        )}

        <form
          className="task-add"
          onSubmit={async event => {
            event.preventDefault();
            if (!text.trim() || busy) return;
            const ok = await runPlanMutation(() =>
              planApi.addTask(plan.id, { text: text.trim(), due })
            );
            if (ok) {
              setText("");
              setDue("");
            }
          }}
        >
          <label>
            Việc mới
            <input
              name="newTask"
              value={text}
              disabled={busy}
              onChange={event => setText(event.target.value)}
              maxLength={200}
              required
              placeholder="Một bước nhỏ bạn có thể làm hôm nay..."
            />
          </label>
          <div className="task-add-bottom">
            <label>
              Hạn hoàn thành <small>(tùy chọn)</small>
              <input
                aria-label="Hạn việc mới"
                type="date"
                value={due}
                disabled={busy}
                onChange={event => setDue(event.target.value)}
              />
            </label>
            <button className="button" type="submit" disabled={busy}>
              <Plus size={17} /> {busy ? "Đang thêm..." : "Thêm việc"}
            </button>
          </div>
        </form>
      </section>

      <section className="card section stack">
        <h2>Bài viết & tài liệu đã lưu</h2>
        {savedPosts.length ? (
          savedPosts.map(saved => {
            const status = saved.post_status || POST_STATUS.OK;
            const sourceUrl = safeHttpsUrl(saved.source_url);

            return (
              <div className="saved-post" key={saved.post_id}>
                <BookOpen size={19} />
                <div>
                  {status === POST_STATUS.OK ? (
                    <a href={`#post/${saved.post_id}`}>
                      {saved.title || "Bài viết cộng đồng"}
                    </a>
                  ) : status === POST_STATUS.DELETED ? (
                    <p className="muted">
                      Bài viết đã bị tác giả xóa ({saved.title || "Không có tiêu đề"})
                    </p>
                  ) : status === POST_STATUS.HIDDEN ? (
                    <p className="muted">
                      Bài viết hiện đã bị quản lý ẩn ({saved.title || "Không có tiêu đề"})
                    </p>
                  ) : (
                    <p className="muted">Bài viết không còn khả dụng</p>
                  )}

                  {status === POST_STATUS.OK && sourceUrl ? (
                    <small>
                      <a
                        className="saved-source-link"
                        href={sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {saved.source_name || "Tài liệu tham khảo"} <ExternalLink size={12} />
                      </a>
                    </small>
                  ) : (
                    <small>{saved.source_name || "Bài viết tham khảo"}</small>
                  )}

                  {saved.personal_note ? (
                    <p className="saved-personal-note">
                      <strong>Ghi chú:</strong> {saved.personal_note}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Bỏ lưu ${saved.title || "bài viết"}`}
                  disabled={busy}
                  onClick={() =>
                    runPlanMutation(() => planApi.removeSavedPost(plan.id, saved.post_id))
                  }
                >
                  <X size={17} />
                </button>
              </div>
            );
          })
        ) : (
          <p className="muted">
            Chọn “Lưu vào kế hoạch” dưới bài viết để lưu câu hỏi hoặc link tài liệu tham khảo.
          </p>
        )}
        <a
          className="button secondary"
          href={plan.topic_id ? `#topic/${plan.topic_id}` : "#home"}
        >
          Khám phá bài viết liên quan <ArrowRight size={16} />
        </a>
      </section>

      <button
        type="button"
        className="button danger subtle-delete"
        onClick={() => onDelete?.(plan)}
      >
        <Trash2 size={16} /> Xóa kế hoạch
      </button>
    </>
  );
}
