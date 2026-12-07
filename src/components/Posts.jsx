import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  BookmarkPlus,
  Flag,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  RotateCw,
  Send,
  Trash2,
} from "lucide-react";
import { dateLabel, safeUrl, topicById } from "../model.js";
import { topicStubService } from "../mocks/topicStub.js";
import {
  isPostServiceError,
  POST_KINDS,
  POST_STATUS,
  postService,
} from "../services/posts/postService.js";
import {
  Attachment,
  AttachmentFields,
  Avatar,
  Empty,
  Modal,
  TopicLink,
} from "./UI.jsx";

const blankAttachment = { name: "", url: "", source: "" };
const FEED_PAGE_SIZE = 5;

function PostSkeletonList({ count = 3 }) {
  return (
    <div className="post-loading" role="status" aria-live="polite" aria-label="Đang tải bài viết">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="post-item post-skeleton-row">
          <div className="post-row">
            <div className="post-avatar-col">
              <span className="skeleton-avatar" />
            </div>
            <div className="post-main-col">
              <div className="skeleton-line short" />
              <div className="skeleton-line title" />
              <div className="skeleton-line" />
              <div className="skeleton-line medium" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function PostCard({
  post,
  currentUser,
  onEdit,
  onDelete,
  onSaveToPlan,
  onReport,
  onShare,
  detail = false,
}) {
  // Chỉ hiển thị nút sửa/xóa khi người đang đăng nhập là chính tác giả và bài chưa xóa mềm
  const isOwner = Boolean(
    currentUser &&
      currentUser.id === post.author_id &&
      post.deleted_at === null
  );
  const isEdited = Boolean(
    post.updated_at &&
      post.created_at &&
      post.updated_at > post.created_at
  );
  const authorDisplay = post.author || {
    id: post.author_id,
    name: post.author_name || "Thành viên",
    initials: (post.author_name || "TV").slice(0, 2).toUpperCase(),
    color: "blue",
  };
  const topicColor = topicById(post.topic_id)?.color || "blue";
  const displayTitle = post.title?.trim() || (detail ? "" : "Xem chi tiết bài viết");

  return (
    <article className="post-item">
      <div className="post-row">
        <div className="post-avatar-col">
          <Avatar user={authorDisplay} small />
        </div>

        <div className="post-main-col">
          <header className="post-head">
            <div className="post-meta">
              <strong>{post.author_name || authorDisplay.name}</strong>
              <span className={`topic-pill ${topicColor}`}>
                <TopicLink id={post.topic_id} />
              </span>
              <time dateTime={post.created_at}>{dateLabel(post.created_at)}</time>
              {isEdited ? (
                <span className="post-edited-tag">(Đã chỉnh sửa)</span>
              ) : null}
            </div>

            <details className="post-menu">
              <summary aria-label="Tùy chọn bài viết">
                <MoreHorizontal size={18} />
              </summary>
              <div>
                {isOwner ? (
                  <>
                    <button
                      type="button"
                      onClick={event => {
                        event.currentTarget.closest("details")?.removeAttribute("open");
                        onEdit?.(post);
                      }}
                    >
                      <Pencil size={15} /> Sửa bài viết
                    </button>
                    <button
                      type="button"
                      className="danger-text"
                      onClick={event => {
                        event.currentTarget.closest("details")?.removeAttribute("open");
                        onDelete?.(post);
                      }}
                    >
                      <Trash2 size={15} /> Xóa bài viết
                    </button>
                  </>
                ) : null}
                {/* Chừa sẵn vị trí nút báo cáo bài viết cho chức năng kiểm duyệt sau này */}
                <button
                  type="button"
                  onClick={event => {
                    event.currentTarget.closest("details")?.removeAttribute("open");
                    onReport?.(post);
                  }}
                >
                  <Flag size={15} /> Báo cáo bài viết
                </button>
              </div>
            </details>
          </header>

          <div className="post-content-block">
            {post.kind ? (
              <span className="post-kind-chip">{post.kind}</span>
            ) : null}
            {displayTitle ? (
              <h2>
                {detail ? (
                  displayTitle
                ) : (
                  <a href={`#post/${post.id}`}>{displayTitle}</a>
                )}
              </h2>
            ) : null}
            <p className="post-text">{post.content}</p>
            <Attachment value={post.attachment} />
          </div>

          {isOwner && detail ? (
            <div className="post-owner-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => onEdit?.(post)}
              >
                <Pencil size={15} /> Sửa
              </button>
              <button
                type="button"
                className="button danger"
                onClick={() => onDelete?.(post)}
              >
                <Trash2 size={15} /> Xóa
              </button>
            </div>
          ) : null}

          <footer className="post-action-bar">
            <a href={`#post/${post.id}`} aria-label="Xem chi tiết và bình luận">
              <MessageCircle size={18} strokeWidth={1.75} />
              <span>Bình luận</span>
            </a>
            {/* Chừa sẵn nút lưu bài viết để kết nối sang kế hoạch học tập */}
            <button
              type="button"
              onClick={() => onSaveToPlan?.(post)}
              aria-label="Lưu vào kế hoạch"
            >
              <BookmarkPlus size={18} strokeWidth={1.75} />
              <span>Lưu</span>
            </button>
            <button
              type="button"
              onClick={() => onShare?.(post)}
              aria-label="Chia sẻ bài viết"
            >
              <Send size={17} strokeWidth={1.75} />
              <span>Chia sẻ</span>
            </button>
          </footer>
        </div>
      </div>
    </article>
  );
}

export function PostFeed({
  filters = {},
  currentUser,
  refreshVersion = 0,
  onEdit,
  onDelete,
  onSaveToPlan,
  onReport,
  onShare,
  emptyTitle = "Chưa có bài viết nào",
  emptyMessage = "Bạn có thể đăng bài mới hoặc khám phá thêm các môn học khác.",
  emptyAction = null,
}) {
  const [items, setItems] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [retryTick, setRetryTick] = useState(0);
  const loadingMoreRef = useRef(false);
  const requestEpochRef = useRef(0);

  const filterKey = JSON.stringify(filters);

  useEffect(() => {
    let cancelled = false;
    // Tăng mốc phiên tải để hủy kết quả tải thêm cũ nếu người dùng vừa đổi tab hoặc bộ lọc
    requestEpochRef.current += 1;
    loadingMoreRef.current = false;
    setLoading(true);
    setLoadingMore(false);
    setError("");

    async function loadInitial() {
      try {
        const result = await postService.listPosts({
          pageSize: FEED_PAGE_SIZE,
          ...filters,
        });
        if (cancelled) return;
        setItems(result.items);
        setHasMore(result.hasMore);
        setNextCursor(result.nextCursor);
      } catch (err) {
        if (cancelled) return;
        setError(
          isPostServiceError(err)
            ? err.message
            : "Không tải được danh sách bài viết. Vui lòng thử lại."
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadInitial();
    return () => {
      cancelled = true;
      requestEpochRef.current += 1;
    };
  }, [filterKey, refreshVersion, retryTick]);

  async function handleLoadMore() {
    if (loadingMoreRef.current || !hasMore || !nextCursor) return;
    const epoch = requestEpochRef.current;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setError("");

    try {
      const result = await postService.listPosts({
        pageSize: FEED_PAGE_SIZE,
        cursor: nextCursor,
        ...filters,
      });
      if (requestEpochRef.current !== epoch) return;
      setItems(prev => {
        const seen = new Set(prev.map(item => item.id));
        const appended = result.items.filter(item => !seen.has(item.id));
        return [...prev, ...appended];
      });
      setHasMore(result.hasMore);
      setNextCursor(result.nextCursor);
    } catch (err) {
      if (requestEpochRef.current !== epoch) return;
      setError(
        isPostServiceError(err)
          ? err.message
          : "Không tải thêm được bài viết. Vui lòng thử lại."
      );
    } finally {
      if (requestEpochRef.current === epoch) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }

  if (loading) {
    return <PostSkeletonList count={3} />;
  }

  if (error && items.length === 0) {
    return (
      <section className="surface-section stack" role="alert">
        <div className="form-error">{error}</div>
        <div>
          <button
            type="button"
            className="button secondary"
            onClick={() => setRetryTick(v => v + 1)}
          >
            <RotateCw size={16} /> Thử lại
          </button>
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <Empty title={emptyTitle}>
        <p>{emptyMessage}</p>
        {emptyAction}
      </Empty>
    );
  }

  return (
    <>
      {items.map(item => (
        <PostCard
          key={item.id}
          post={item}
          currentUser={currentUser}
          onEdit={onEdit}
          onDelete={onDelete}
          onSaveToPlan={onSaveToPlan}
          onReport={onReport}
          onShare={onShare}
        />
      ))}

      {error ? (
        <div className="surface-section stack" role="alert">
          <div className="form-error">{error}</div>
          <div>
            <button
              type="button"
              className="button secondary"
              onClick={handleLoadMore}
            >
              <RotateCw size={16} /> Thử lại
            </button>
          </div>
        </div>
      ) : null}

      {hasMore ? (
        <div className="feed-footer-action">
          <button
            type="button"
            className="button secondary full"
            disabled={loadingMore}
            onClick={handleLoadMore}
          >
            {loadingMore ? "Đang tải thêm..." : "Tải thêm bài viết"}
          </button>
        </div>
      ) : null}
    </>
  );
}

export function PostEditor({
  post = null,
  topicId = "",
  kind = "Câu hỏi",
  currentUser,
  onSaved,
  onClose,
}) {
  const isEditing = Boolean(post);
  const [topics, setTopics] = useState([]);
  const [topicsLoading, setTopicsLoading] = useState(true);
  const [topicsError, setTopicsError] = useState("");
  const [topicRetryTick, setTopicRetryTick] = useState(0);

  const [selectedTopicId, setSelectedTopicId] = useState(post?.topic_id || topicId || "");
  const [selectedKind, setSelectedKind] = useState(post?.kind || kind || "Câu hỏi");
  const [title, setTitle] = useState(post?.title || "");
  const [content, setContent] = useState(post?.content || "");
  const [attachment, setAttachment] = useState(
    post?.attachment
      ? {
          name: post.attachment.name || "",
          url: post.attachment.url || "",
          source: post.attachment.source || "",
        }
      : blankAttachment
  );
  const notAuthorWhileEditing = Boolean(
    isEditing && currentUser && post.author_id !== currentUser.id
  );

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    setTopicsLoading(true);
    setTopicsError("");

    async function loadTopics() {
      try {
        const list = await topicStubService.listTopics();
        if (cancelled) return;
        setTopics(list);
      } catch {
        if (cancelled) return;
        setTopicsError("Không tải được danh sách môn học.");
      } finally {
        if (!cancelled) setTopicsLoading(false);
      }
    }

    loadTopics();
    return () => {
      cancelled = true;
    };
  }, [topicRetryTick]);

  function clearFieldError(name) {
    if (fieldErrors[name]) {
      setFieldErrors(prev => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
    if (submitError) setSubmitError("");
  }

  function validateClient() {
    const errors = {};
    if (!selectedTopicId) {
      errors.topicId = "Vui lòng chọn 1 chủ đề hoặc môn học.";
    }
    if (!content.trim()) {
      errors.content = "Vui lòng nhập nội dung bài viết.";
    }
    const hasUrl = Boolean(attachment.url?.trim());
    if ((hasUrl || selectedKind === "Tài liệu") && !safeUrl(attachment.url)) {
      errors.attachment = "Liên kết tài liệu cần bắt đầu bằng https:// hoặc http://.";
    } else if (hasUrl && (!attachment.name.trim() || !attachment.source.trim())) {
      errors.attachment = "Vui lòng ghi đầy đủ tên và nguồn tài liệu.";
    }
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    // Khóa ngay bằng ref để chặn tạo trùng bài viết khi người dùng bấm liên tục
    if (submittingRef.current) return;

    if (!currentUser) {
      setSubmitError("Bạn cần đăng nhập trước khi đăng hoặc chỉnh sửa bài viết.");
      return;
    }

    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setSubmitError(Object.values(clientErrors)[0]);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setFieldErrors({});
    setSubmitError("");

    const cleanAttachment = attachment.url?.trim()
      ? {
          name: attachment.name.trim(),
          url: safeUrl(attachment.url),
          source: attachment.source.trim(),
        }
      : null;

    const payload = {
      topicId: selectedTopicId,
      kind: selectedKind,
      title: title.trim(),
      content: content.trim(),
      attachment: cleanAttachment,
    };

    try {
      const saved = isEditing
        ? await postService.updatePost(post.id, payload)
        : await postService.createPost(payload);
      onSaved?.(saved, isEditing);
    } catch (err) {
      if (isPostServiceError(err)) {
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
        setSubmitError(err.message);
      } else {
        setSubmitError("Có lỗi xảy ra khi lưu bài viết. Vui lòng thử lại.");
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const safeClose = submitting ? () => {} : onClose;

  return (
    <Modal
      title={isEditing ? "Chỉnh sửa bài viết" : "Thread mới"}
      onClose={safeClose}
    >
      <form noValidate onSubmit={handleSubmit} className="form-stack">
        {!currentUser ? (
          <div className="notice" role="alert">
            <strong>Bạn chưa đăng nhập.</strong>
            <p>
              Vui lòng đăng nhập (hoặc chọn tài khoản thử nghiệm ở góc dưới phải) để{" "}
              {isEditing ? "chỉnh sửa" : "đăng"} bài viết.
            </p>
          </div>
        ) : notAuthorWhileEditing ? (
          <div className="form-error" role="alert">
            Tài khoản hiện tại không phải tác giả bài viết nên hệ thống sẽ từ chối lưu thay đổi.
          </div>
        ) : (
          <div className="person">
            <Avatar user={currentUser} small />
            <span>
              <strong>{currentUser.name}</strong>
              <small>Bài viết sẽ hiển thị công khai trong chủ đề đã chọn</small>
            </span>
          </div>
        )}

        <label>
          Môn học / chủ đề
          {topicsLoading ? (
            <input value="Đang tải danh sách chủ đề..." disabled readOnly />
          ) : topicsError ? (
            <div className="stack">
              <span className="field-error">{topicsError}</span>
              <button
                type="button"
                className="button secondary"
                onClick={() => setTopicRetryTick(v => v + 1)}
              >
                <RotateCw size={15} /> Tải lại chủ đề
              </button>
            </div>
          ) : (
            <select
              name="topicId"
              className={fieldErrors.topicId ? "field-invalid" : ""}
              value={selectedTopicId}
              disabled={submitting || !currentUser}
              onChange={event => {
                setSelectedTopicId(event.target.value);
                clearFieldError("topicId");
              }}
              aria-invalid={Boolean(fieldErrors.topicId)}
            >
              <option value="">Chọn môn học / chủ đề</option>
              {topics.map(topic => (
                <option key={topic.id} value={topic.id}>
                  {topic.name}
                </option>
              ))}
            </select>
          )}
          {fieldErrors.topicId ? (
            <span className="field-error" role="alert">
              {fieldErrors.topicId}
            </span>
          ) : null}
        </label>

        <label>
          Loại bài viết
          <select
            name="kind"
            value={selectedKind}
            disabled={submitting || !currentUser}
            onChange={event => {
              setSelectedKind(event.target.value);
              clearFieldError("attachment");
            }}
          >
            {POST_KINDS.map(value => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>

        <label>
          Tiêu đề <small className="muted">(tùy chọn)</small>
          <input
            name="title"
            maxLength={160}
            value={title}
            disabled={submitting || !currentUser}
            onChange={event => {
              setTitle(event.target.value);
              clearFieldError("title");
            }}
            placeholder="Tóm tắt ngắn gọn điều bạn muốn trao đổi..."
          />
        </label>

        <label>
          Nội dung
          <textarea
            name="content"
            rows={5}
            maxLength={6000}
            className={fieldErrors.content ? "field-invalid" : ""}
            value={content}
            disabled={submitting || !currentUser}
            onChange={event => {
              setContent(event.target.value);
              clearFieldError("content");
            }}
            placeholder="Bạn đang học được gì? Hãy mô tả rõ vướng mắc hoặc chia sẻ..."
            aria-invalid={Boolean(fieldErrors.content)}
          />
          {fieldErrors.content ? (
            <span className="field-error" role="alert">
              {fieldErrors.content}
            </span>
          ) : null}
        </label>

        <fieldset
          className="fieldset-reset"
          disabled={submitting || !currentUser}
        >
          <AttachmentFields
            value={attachment}
            required={selectedKind === "Tài liệu"}
            onChange={next => {
              setAttachment(next);
              clearFieldError("attachment");
            }}
          />
        </fieldset>
        {fieldErrors.attachment ? (
          <span className="field-error" role="alert">
            {fieldErrors.attachment}
          </span>
        ) : null}

        {submitError ? (
          <p className="form-error" role="alert">
            {submitError}
          </p>
        ) : null}

        <div className="button-row">
          <button
            type="button"
            className="button secondary"
            disabled={submitting}
            onClick={safeClose}
          >
            Hủy
          </button>
          <button
            type="submit"
            className="button"
            disabled={submitting || !currentUser || topicsLoading || Boolean(topicsError)}
          >
            <Send size={16} />
            {submitting
              ? isEditing
                ? "Đang lưu..."
                : "Đang đăng..."
              : isEditing
                ? "Lưu thay đổi"
                : "Đăng"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function PostDetailView({
  postId,
  currentUser,
  refreshVersion = 0,
  onEdit,
  onDelete,
  onSaveToPlan,
  onReport,
  onShare,
}) {
  const [state, setState] = useState({
    loading: true,
    error: "",
    status: null,
    post: null,
  });
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true, error: "", status: null, post: null });

    async function loadDetail() {
      try {
        const result = await postService.getPostById(postId);
        if (cancelled) return;
        setState({
          loading: false,
          error: "",
          status: result.status,
          post: result.post,
        });
      } catch (err) {
        if (cancelled) return;
        setState({
          loading: false,
          error: isPostServiceError(err)
            ? err.message
            : "Không thể tải chi tiết bài viết. Vui lòng thử lại.",
          status: null,
          post: null,
        });
      }
    }

    loadDetail();
    return () => {
      cancelled = true;
    };
  }, [postId, refreshVersion, retryTick]);

  if (state.loading) {
    return (
      <>
        <div className="detail-bar">
          <a className="back-link" href="#home">
            <ArrowLeft size={16} /> Về bảng tin
          </a>
        </div>
        <PostSkeletonList count={1} />
      </>
    );
  }

  if (state.error) {
    return (
      <>
        <div className="detail-bar">
          <a className="back-link" href="#home">
            <ArrowLeft size={16} /> Về bảng tin
          </a>
        </div>
        <section className="surface-section stack" role="alert">
          <div className="form-error">{state.error}</div>
          <div className="button-row">
            <button
              type="button"
              className="button secondary"
              onClick={() => setRetryTick(v => v + 1)}
            >
              <RotateCw size={16} /> Thử lại
            </button>
            <a className="button" href="#home">
              Về bảng tin
            </a>
          </div>
        </section>
      </>
    );
  }

  if (state.status === POST_STATUS.DELETED) {
    return (
      <>
        <div className="detail-bar">
          <a className="back-link" href="#home">
            <ArrowLeft size={16} /> Về bảng tin
          </a>
        </div>
        <Empty icon={AlertCircle} title="Bài viết này đã bị xóa">
          <p>
            Bài viết đã được tác giả gỡ bỏ nên nội dung không còn hiển thị công khai.
          </p>
          <a className="button" href="#home">
            Về bảng tin
          </a>
        </Empty>
      </>
    );
  }

  if (state.status !== POST_STATUS.OK || !state.post) {
    return (
      <>
        <div className="detail-bar">
          <a className="back-link" href="#home">
            <ArrowLeft size={16} /> Về bảng tin
          </a>
        </div>
        <Empty title="Không tìm thấy bài viết">
          <p>Đường dẫn không tồn tại hoặc bài viết không còn khả dụng.</p>
          <a className="button" href="#home">
            Về bảng tin
          </a>
        </Empty>
      </>
    );
  }

  const { post } = state;

  return (
    <>
      <div className="detail-bar">
        <a
          className="back-link"
          href={post.topic_id ? `#topic/${post.topic_id}` : "#home"}
        >
          <ArrowLeft size={16} /> Về bảng tin chủ đề
        </a>
      </div>

      <PostCard
        post={post}
        currentUser={currentUser}
        detail
        onEdit={onEdit}
        onDelete={onDelete}
        onSaveToPlan={onSaveToPlan}
        onReport={onReport}
        onShare={onShare}
      />

      {/* Chừa sẵn vị trí hiển thị bình luận và danh sách link tài liệu tham khảo cho giai đoạn sau */}
      <section className="surface-section stack placeholder-section">
        <h2>Bình luận & Tài liệu tham khảo</h2>
        <p className="muted">
          Khu vực trao đổi bình luận và tổng hợp link tài liệu sẽ được gắn tại đây.
        </p>
      </section>
    </>
  );
}

export function DeletePostDialog({ post, onDeleted, onClose }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const deletingRef = useRef(false);

  async function handleConfirm() {
    // Khóa thao tác xác nhận khi đang xử lý để tránh gửi yêu cầu xóa nhiều lần
    if (deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    setError("");

    try {
      const result = await postService.softDeletePost(post.id);
      onDeleted?.(result);
    } catch (err) {
      setError(
        isPostServiceError(err)
          ? err.message
          : "Không thể xóa bài viết. Vui lòng thử lại."
      );
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  }

  const safeClose = deleting ? () => {} : onClose;

  return (
    <Modal title="Xóa bài viết?" onClose={safeClose}>
      <div className="form-stack">
        <p>
          {post.title
            ? `Bạn có chắc muốn xóa bài viết “${post.title}”?`
            : "Bạn có chắc muốn xóa bài viết này?"}
        </p>
        <p className="muted small">
          Bài viết sẽ bị ẩn khỏi danh sách công khai và không thể khôi phục trên giao diện.
        </p>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="button-row">
          <button
            type="button"
            className="button secondary"
            disabled={deleting}
            onClick={safeClose}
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

export function SavePostDialog({ post, plans, onSave, onClose }) {
  const postTopicId = post.topic_id || post.topicId || "";
  const [id, setId] = useState(
    plans.find(plan => plan.topicId === postTopicId)?.id || plans[0]?.id || ""
  );

  return (
    <Modal title="Lưu vào kế hoạch học tập" onClose={onClose}>
      <div className="form-stack">
        <p className="muted">{post.title || "Bài viết cộng đồng"}</p>
        {plans.length ? (
          <form
            className="form-stack"
            onSubmit={event => {
              event.preventDefault();
              onSave(id, post.id);
            }}
          >
            <label>
              Chọn kế hoạch
              <select
                value={id}
                onChange={event => setId(event.target.value)}
                required
              >
                {plans.map(plan => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="button" type="submit">
              <BookmarkPlus size={17} /> Lưu bài viết
            </button>
          </form>
        ) : (
          <p>Bạn cần tạo kế hoạch trước khi lưu bài viết.</p>
        )}
        <a
          className="button secondary"
          href={`#plans/new/${postTopicId}`}
          onClick={onClose}
        >
          Tạo kế hoạch mới
        </a>
      </div>
    </Modal>
  );
}
