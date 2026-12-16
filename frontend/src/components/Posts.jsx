import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookmarkPlus,
  Calendar,
  CheckCircle2,
  Eye,
  FileText,
  Flag,
  Lightbulb,
  MessageCircle,
  Pencil,
  RotateCw,
  Send,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { ACADEMIC_YEARS, dateLabel } from "../model.js";
import { commentApi } from "../api/commentApi.js";
import { isApiError, safeHttpsUrl } from "../api/httpClient.js";
import { planApi } from "../api/planApi.js";
import { POST_KINDS, POST_STATUS, postApi } from "../api/postApi.js";
import { topicApi } from "../api/topicApi.js";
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

function splitTriedAndContent(rawContent = "") {
  const match = String(rawContent || "").match(
    /^Điều đã thử:\s*([\s\S]*?)\n\nVướng mắc hiện tại:\s*([\s\S]*)$/
  );
  if (match) {
    return { tried: match[1].trim(), content: match[2].trim() };
  }
  return { tried: "", content: String(rawContent || "") };
}

function combineTriedAndContent(tried, content) {
  const cleanTried = String(tried || "").trim();
  const cleanContent = String(content || "").trim();
  if (!cleanTried) return cleanContent;
  return `Điều đã thử: ${cleanTried}\n\nVướng mắc hiện tại: ${cleanContent}`;
}

function PostSkeletonList({ count = 2 }) {
  return (
    <div className="post-loading" role="status" aria-live="polite" aria-label="Đang tải bài viết">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="card post-skeleton">
          <div className="skeleton-line short" />
          <div className="skeleton-line title" />
          <div className="skeleton-line" />
          <div className="skeleton-line medium" />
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
  onPreview,
  onRequireAuth,
  detail = false,
}) {
  const [liked, setLiked] = useState(Boolean(post.liked_by_me));
  const [likeCount, setLikeCount] = useState(Number(post.like_count || 0));
  const [likedUsers, setLikedUsers] = useState(Array.isArray(post.liked_by_users) ? post.liked_by_users : []);
  const [showLikers, setShowLikers] = useState(false);
  const [liking, setLiking] = useState(false);

  useEffect(() => {
    setLiked(Boolean(post.liked_by_me));
    setLikeCount(Number(post.like_count || 0));
    setLikedUsers(Array.isArray(post.liked_by_users) ? post.liked_by_users : []);
  }, [post.id, post.liked_by_me, post.like_count, post.liked_by_users]);

  async function handleToggleLike() {
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    if (liking) return;
    setLiking(true);
    try {
      const res = await postApi.toggleLike(post.id);
      setLiked(Boolean(res.liked));
      setLikeCount(Number(res.like_count || 0));
      if (Array.isArray(res.liked_by_users)) setLikedUsers(res.liked_by_users);
    } catch {
      // ignore transient error
    } finally {
      setLiking(false);
    }
  }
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
  const displayTitle = post.title?.trim() || (detail ? "" : "Xem chi tiết bài viết");
  const qaParts = splitTriedAndContent(post.content);

  return (
    <article className="card post">
      <header className="post-header">
        <Avatar user={authorDisplay} />
        <div className="post-author">
          <strong>{post.author_name || authorDisplay.name}</strong>
          <small>
            <TopicLink id={post.topic_id} />
            <span aria-hidden="true"> · </span>
            <time dateTime={post.created_at}>{dateLabel(post.created_at)}</time>
            {isEdited ? (
              <span className="post-edited-tag"> (Đã chỉnh sửa)</span>
            ) : null}
          </small>
        </div>
        {isOwner && !detail ? (
          <details className="post-menu">
            <summary aria-label="Tùy chọn bài viết">•••</summary>
            <div>
              <button
                type="button"
                onClick={event => {
                  event.currentTarget.closest("details")?.removeAttribute("open");
                  onEdit?.(post);
                }}
              >
                <Pencil size={16} /> Sửa bài viết
              </button>
              <button
                type="button"
                className="danger-text"
                onClick={event => {
                  event.currentTarget.closest("details")?.removeAttribute("open");
                  onDelete?.(post);
                }}
              >
                <Trash2 size={16} /> Xóa bài viết
              </button>
            </div>
          </details>
        ) : null}
      </header>

      <div className="post-body">
        <div className="post-badges-row">
          <span className={`post-type ${post.kind === "Câu hỏi" ? "question" : ""}`}>
            {post.kind || "Câu hỏi"}
          </span>
          {post.course_code ? (
            <span className="meta-pill mono" translate="no">{post.course_code}</span>
          ) : null}
          {post.academic_year ? (
            <span className="meta-pill">
              <Calendar size={12} /> {post.academic_year}
            </span>
          ) : null}
          {post.has_accepted_answer ? (
            <span className="meta-pill accepted">
              <CheckCircle2 size={12} /> Có lời giải hữu ích
            </span>
          ) : null}
        </div>
        {displayTitle ? (
          <h2>
            {detail ? (
              displayTitle
            ) : (
              <a href={`#post/${post.id}`}>{displayTitle}</a>
            )}
          </h2>
        ) : null}
        {qaParts.tried ? (
          <div className="post-qa-blocks">
            <div className="post-qa-box post-qa-box--tried">
              <span className="post-qa-label">Điều đã thử</span>
              <p>{qaParts.tried}</p>
            </div>
            <div className="post-qa-box post-qa-box--stuck">
              <span className="post-qa-label">Chỗ đang gặp vướng mắc</span>
              <p>{qaParts.content}</p>
            </div>
          </div>
        ) : (
          <p>{post.content}</p>
        )}
        <Attachment value={post.attachment} />
      </div>

      {isOwner && detail ? (
        <div className="post-owner-actions">
          <button
            type="button"
            className="button secondary"
            onClick={() => onEdit?.(post)}
          >
            <Pencil size={16} /> Sửa
          </button>
          <button
            type="button"
            className="button danger"
            onClick={() => onDelete?.(post)}
          >
            <Trash2 size={16} /> Xóa
          </button>
        </div>
      ) : null}

      <div className="post-stats">
        <span>
          {post.attachment ? (
            <>
              <FileText size={13} /> Nguồn: {post.attachment.source || post.source_name || "Tài liệu đính kèm"}
            </>
          ) : (
            "Bài viết cộng đồng"
          )}
        </span>
        <span className="post-stats-right">
          {!detail ? (
            <a className="stats-link" href={`#post/${post.id}?focus=comments`}>
              {Number(post.comment_count || 0)} trả lời
            </a>
          ) : (
            <button
              type="button"
              className="likers-trigger"
              onClick={() => document.getElementById("post-comments")?.scrollIntoView({ behavior: "smooth" })}
            >
              {Number(post.comment_count || 0)} trả lời
            </button>
          )}
          {" · "}
          {likeCount > 0 ? (
            <button
              type="button"
              className="likers-trigger"
              title={likedUsers.map(u => u.name).join(", ")}
              aria-expanded={showLikers}
              onClick={() => setShowLikers(v => !v)}
            >
              {likeCount} đánh giá hữu ích
            </button>
          ) : (
            "0 đánh giá hữu ích"
          )}
        </span>
      </div>

      {showLikers && likedUsers.length > 0 ? (
        <div className="likers-bar" role="region" aria-label="Danh sách người đánh giá hữu ích">
          <span className="muted small">Đánh giá hữu ích bởi:</span>
          <div className="likers-chips">
            {likedUsers.map(u => (
              <span key={u.id} className="liker-chip">
                <Avatar user={u} small />
                <span>{u.name}</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <footer className={`post-actions${detail ? " detail-actions" : ""}`}>
        <button
          type="button"
          className={liked ? "active-action" : ""}
          disabled={liking}
          onClick={handleToggleLike}
          aria-pressed={liked}
        >
          <ThumbsUp size={17} /> {liked ? "Đã thích" : "Hữu ích"} ({likeCount})
        </button>
        {!detail ? (
          <button type="button" onClick={() => onPreview?.(post)}>
            <Eye size={17} /> Xem trước
          </button>
        ) : null}
        {!detail ? (
          <a href={`#post/${post.id}`}>
            <MessageCircle size={17} /> Chi tiết
          </a>
        ) : null}
        <button type="button" onClick={() => onSaveToPlan?.(post)}>
          <BookmarkPlus size={17} /> Lưu kế hoạch
        </button>
        <button type="button" onClick={() => onReport?.(post)}>
          <Flag size={16} /> Báo cáo
        </button>
      </footer>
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
  onPreview,
  onRequireAuth,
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

  const filterKey = JSON.stringify({ ...filters, userId: currentUser?.id || "" });

  useEffect(() => {
    let cancelled = false;
    requestEpochRef.current += 1;
    loadingMoreRef.current = false;
    setLoading(true);
    setLoadingMore(false);
    setError("");

    async function loadInitial() {
      try {
        const result = await postApi.listPosts({
          pageSize: FEED_PAGE_SIZE,
          ...filters,
        });
        if (cancelled) return;
        setItems(result.items || []);
        setHasMore(Boolean(result.hasMore));
        setNextCursor(result.nextCursor || null);
      } catch (err) {
        if (cancelled) return;
        setError(
          isApiError(err)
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
      const result = await postApi.listPosts({
        pageSize: FEED_PAGE_SIZE,
        cursor: nextCursor,
        ...filters,
      });
      if (requestEpochRef.current !== epoch) return;
      setItems(prev => {
        const seen = new Set(prev.map(item => item.id));
        const appended = (result.items || []).filter(item => !seen.has(item.id));
        return [...prev, ...appended];
      });
      setHasMore(Boolean(result.hasMore));
      setNextCursor(result.nextCursor || null);
    } catch (err) {
      if (requestEpochRef.current !== epoch) return;
      setError(
        isApiError(err)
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
      <section className="card section stack" role="alert">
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
          onPreview={onPreview}
          onRequireAuth={onRequireAuth}
        />
      ))}

      {error ? (
        <div className="card section stack" role="alert">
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
        <button
          type="button"
          className="button secondary full"
          disabled={loadingMore}
          onClick={handleLoadMore}
        >
          {loadingMore ? "Đang tải thêm..." : "Tải thêm bài viết"}
        </button>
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
  const parsedBody = splitTriedAndContent(post?.content || "");
  const [topics, setTopics] = useState([]);
  const [topicsLoading, setTopicsLoading] = useState(true);
  const [topicsError, setTopicsError] = useState("");
  const [topicRetryTick, setTopicRetryTick] = useState(0);

  const [selectedTopicId, setSelectedTopicId] = useState(post?.topic_id || topicId || "");
  const [selectedKind, setSelectedKind] = useState(post?.kind || kind || "Câu hỏi");
  const [academicYear, setAcademicYear] = useState(post?.academic_year || ACADEMIC_YEARS[0]);
  const [title, setTitle] = useState(post?.title || "");
  const [similarPosts, setSimilarPosts] = useState([]);
  const [tried, setTried] = useState(parsedBody.tried);
  const [content, setContent] = useState(parsedBody.content);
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

    topicApi.listTopics().then(list => {
      if (!cancelled) setTopics(list);
    }).catch(() => {
      if (!cancelled) setTopicsError("Không tải được danh sách môn học.");
    }).finally(() => {
      if (!cancelled) setTopicsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [topicRetryTick]);

  useEffect(() => {
    if (isEditing) return;
    const q = title.trim();
    if (q.length < 3) {
      setSimilarPosts([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      postApi.findSimilar(q, selectedTopicId).then(items => {
        if (!cancelled) setSimilarPosts(items);
      }).catch(() => {
        if (!cancelled) setSimilarPosts([]);
      });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [title, selectedTopicId, isEditing]);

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
      errors.content = "Vui lòng nhập nội dung hoặc chỗ đang gặp vướng mắc.";
    }
    const hasUrl = Boolean(attachment.url?.trim());
    if ((hasUrl || selectedKind === "Tài liệu") && !safeHttpsUrl(attachment.url)) {
      errors.attachment = "Liên kết tài liệu cần bắt đầu bằng https://.";
    } else if (hasUrl && !attachment.source.trim()) {
      errors.attachment = "Vui lòng ghi rõ tên nguồn tài liệu.";
    }
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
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
          name: (attachment.name || attachment.source).trim(),
          url: safeHttpsUrl(attachment.url),
          source: attachment.source.trim(),
        }
      : null;

    const payload = {
      topicId: selectedTopicId,
      kind: selectedKind,
      academicYear,
      title: title.trim(),
      content: combineTriedAndContent(tried, content),
      attachment: cleanAttachment,
    };

    try {
      const saved = isEditing
        ? await postApi.updatePost(post.id, payload)
        : await postApi.createPost(payload);
      onSaved?.(saved, isEditing);
    } catch (err) {
      if (isApiError(err)) {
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
      title={isEditing ? "Chỉnh sửa bài viết" : "Tạo bài viết mới"}
      onClose={safeClose}
    >
      <form noValidate onSubmit={handleSubmit} className="form-stack">
        {!currentUser ? (
          <div className="notice" role="alert">
            <strong>Bạn chưa đăng nhập.</strong>
            <p>
              Vui lòng đăng nhập để {isEditing ? "chỉnh sửa" : "đăng"} bài viết.
            </p>
          </div>
        ) : notAuthorWhileEditing ? (
          <div className="form-error" role="alert">
            Tài khoản hiện tại không phải tác giả bài viết nên hệ thống sẽ từ chối lưu thay đổi.
          </div>
        ) : (
          <div className="person">
            <Avatar user={currentUser} />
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

        <div className="form-grid-2">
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
            Năm học
            <select
              name="academicYear"
              value={academicYear}
              disabled={submitting || !currentUser}
              onChange={event => setAcademicYear(event.target.value)}
            >
              {ACADEMIC_YEARS.map(year => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </label>
        </div>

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

        {!isEditing && similarPosts.length > 0 ? (
          <div className="similar-box" role="region" aria-label="Câu hỏi tương tự đã có">
            <div className="similar-box-head">
              <Lightbulb size={15} />
              <strong>Câu hỏi / bài viết tương tự đã có ({similarPosts.length})</strong>
            </div>
            <p className="muted small">Kiểm tra nhanh xem vấn đề của bạn đã được giải đáp chưa để tránh trùng lặp:</p>
            <ul className="similar-list">
              {similarPosts.map(item => (
                <li key={item.id}>
                  <a
                    href={`#post/${item.id}`}
                    onClick={() => onClose?.()}
                  >
                    <span className="similar-title">{item.title || "Bài viết cộng đồng"}</span>
                    <span className="similar-meta">
                      {item.course_code || item.topic_short} · {item.comment_count} trả lời
                      {item.has_accepted_answer ? " · Đã có lời giải" : ""}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <label>
          Điều bạn đã thử <small className="muted">(tùy chọn)</small>
          <textarea
            name="tried"
            rows={2}
            maxLength={2000}
            value={tried}
            disabled={submitting || !currentUser}
            onChange={event => setTried(event.target.value)}
            placeholder="Bạn đã đọc tài liệu nào, chạy thử cách nào hoặc kiểm tra lỗi ở bước nào..."
          />
        </label>

        <label>
          Chỗ đang gặp vướng mắc / Nội dung bài viết
          <textarea
            name="content"
            rows={4}
            maxLength={6000}
            className={fieldErrors.content ? "field-invalid" : ""}
            value={content}
            disabled={submitting || !currentUser}
            onChange={event => {
              setContent(event.target.value);
              clearFieldError("content");
            }}
            placeholder="Mô tả rõ đoạn đang kẹt, kết quả mong muốn hoặc kiến thức muốn chia sẻ..."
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
            <Send size={17} />
            {submitting
              ? isEditing
                ? "Đang lưu..."
                : "Đang đăng bài..."
              : isEditing
                ? "Lưu thay đổi"
                : "Đăng bài"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function CommentSection({ postId, postAuthorId = "", currentUser, onRequireAuth }) {
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retryTick, setRetryTick] = useState(0);

  const [content, setContent] = useState("");
  const [showSource, setShowSource] = useState(false);
  const [sourceName, setSourceName] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const submittingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError("");

    commentApi.listCommentsByPost(postId).then(list => {
      if (!cancelled) setComments(list);
    }).catch(err => {
      if (!cancelled) {
        setLoadError(
          isApiError(err) ? err.message : "Không tải được danh sách bình luận."
        );
      }
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [postId, retryTick]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submittingRef.current) return;

    if (!currentUser) {
      setSubmitError("Bạn cần đăng nhập để gửi câu trả lời.");
      return;
    }

    const errors = {};
    if (!content.trim()) {
      errors.content = "Vui lòng nhập nội dung câu trả lời hoặc bình luận.";
    }
    if (showSource && sourceUrl.trim()) {
      if (!safeHttpsUrl(sourceUrl)) {
        errors.sourceUrl = "Liên kết tài liệu chỉ chấp nhận định dạng https://.";
      } else if (!sourceName.trim()) {
        errors.sourceName = "Vui lòng ghi tên nguồn tài liệu.";
      }
    } else if (showSource && sourceName.trim()) {
      errors.sourceUrl = "Vui lòng nhập liên kết https:// đi kèm tên nguồn.";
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
      const created = await commentApi.createComment(postId, {
        content: content.trim(),
        sourceName: showSource ? sourceName.trim() : "",
        sourceUrl: showSource ? sourceUrl.trim() : "",
      });
      setComments(prev => [...prev, created]);
      setContent("");
      setSourceName("");
      setSourceUrl("");
      setShowSource(false);
    } catch (err) {
      if (isApiError(err)) {
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
        setSubmitError(err.message);
      } else {
        setSubmitError("Không thể gửi bình luận. Vui lòng thử lại.");
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleDelete(commentId) {
    if (deletingId) return;
    setDeletingId(commentId);
    try {
      await commentApi.deleteComment(commentId);
      setComments(prev => prev.filter(item => item.id !== commentId));
    } catch (err) {
      setSubmitError(
        isApiError(err) ? err.message : "Không thể xóa bình luận này."
      );
    } finally {
      setDeletingId("");
    }
  }

  async function handleToggleAccept(commentId) {
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    try {
      const res = await commentApi.toggleAccept(commentId);
      setComments(prev =>
        prev.map(item => (item.id === commentId ? { ...item, is_accepted: Boolean(res.is_accepted) } : item))
      );
    } catch (err) {
      setSubmitError(
        isApiError(err) ? err.message : "Không thể cập nhật trạng thái câu trả lời."
      );
    }
  }

  async function handleToggleHelpful(commentId) {
    if (!currentUser) {
      onRequireAuth?.();
      return;
    }
    try {
      const res = await commentApi.toggleHelpful(commentId);
      setComments(prev =>
        prev.map(item =>
          item.id === commentId
            ? {
                ...item,
                helpful_by_me: Boolean(res.helpful),
                helpful_count: Number(res.helpful_count || 0),
                helpful_users: Array.isArray(res.helpful_users) ? res.helpful_users : item.helpful_users || [],
              }
            : item
        )
      );
    } catch {
      // ignore transient error
    }
  }

  const canMarkAccepted = Boolean(
    currentUser && (currentUser.id === postAuthorId || currentUser.role === "admin")
  );

  useEffect(() => {
    if (!loading && location.hash.includes("focus=comments")) {
      const el = document.getElementById("post-comments");
      if (el) {
        requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth" }));
      }
    }
  }, [loading, postId]);

  return (
    <section id="post-comments" className="card comments">
      <h2>
        Trao đổi cùng nhau <span className="muted">({comments.length})</span>
      </h2>

      {loading ? (
        <p className="muted empty-comments" role="status">Đang tải bình luận...</p>
      ) : loadError ? (
        <div className="stack" style={{ marginTop: "12px" }} role="alert">
          <p className="form-error">{loadError}</p>
          <div>
            <button type="button" className="button secondary" onClick={() => setRetryTick(v => v + 1)}>
              <RotateCw size={15} /> Thử lại
            </button>
          </div>
        </div>
      ) : comments.length ? (
        <ul className="comment-list">
          {comments.map(comment => (
            <li key={comment.id} className={`comment${comment.is_accepted ? " comment--accepted" : ""}`}>
              <Avatar user={comment.author} small />
              <div className="comment-content">
                <div className="comment-bubble">
                  <div className="comment-head-row">
                    <strong>{comment.author_name}</strong>
                    {comment.is_accepted ? (
                      <span className="accepted-badge">
                        <CheckCircle2 size={13} /> Hữu ích / Đã kiểm chứng
                      </span>
                    ) : null}
                  </div>
                  <p>{comment.content}</p>
                  {comment.source_url ? (
                    <Attachment
                      value={{
                        name: comment.source_name || "Tài liệu tham khảo",
                        url: comment.source_url,
                        source: comment.source_name || "",
                      }}
                    />
                  ) : null}
                </div>
                <small className="comment-meta">
                  <time dateTime={comment.created_at}>{dateLabel(comment.created_at)}</time>
                  <button
                    type="button"
                    className={comment.helpful_by_me ? "active-meta-btn" : ""}
                    onClick={() => handleToggleHelpful(comment.id)}
                  >
                    <ThumbsUp size={13} /> Hữu ích ({Number(comment.helpful_count || 0)})
                  </button>
                  {canMarkAccepted ? (
                    <button
                      type="button"
                      className={comment.is_accepted ? "active-meta-btn" : ""}
                      onClick={() => handleToggleAccept(comment.id)}
                    >
                      <Award size={13} /> {comment.is_accepted ? "Bỏ đánh dấu đúng" : "Đánh dấu đúng"}
                    </button>
                  ) : null}
                  {currentUser && currentUser.id === comment.author_id ? (
                    <button
                      type="button"
                      disabled={deletingId === comment.id}
                      onClick={() => handleDelete(comment.id)}
                    >
                      {deletingId === comment.id ? "Đang xóa..." : "Xóa"}
                    </button>
                  ) : null}
                </small>
                {Array.isArray(comment.helpful_users) && comment.helpful_users.length > 0 ? (
                  <small className="comment-helpful-by">
                    Hữu ích bởi: {comment.helpful_users.map(u => u.name).join(", ")}
                  </small>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted empty-comments">
          Chưa có bình luận. Hãy cùng bắt đầu cuộc trao đổi.
        </p>
      )}

      {!currentUser ? (
        <div className="notice comment-form">
          <strong>Đăng nhập để gửi câu trả lời hoặc đính kèm tài liệu.</strong>
          <div className="button-row" style={{ marginTop: "8px" }}>
            <button type="button" className="button" onClick={() => onRequireAuth?.()}>
              Đăng nhập / Đăng ký
            </button>
          </div>
        </div>
      ) : (
        <form noValidate className="form-stack comment-form" onSubmit={handleSubmit}>
          <label>
            Câu trả lời / bình luận của bạn
            <textarea
              name="comment"
              rows={3}
              maxLength={3000}
              className={fieldErrors.content ? "field-invalid" : ""}
              value={content}
              disabled={submitting}
              onChange={event => {
                setContent(event.target.value);
                if (fieldErrors.content) setFieldErrors(prev => ({ ...prev, content: "" }));
                if (submitError) setSubmitError("");
              }}
              placeholder="Chia sẻ cách giải quyết, gợi ý từng bước hoặc nguồn tài liệu tham khảo..."
            />
            {fieldErrors.content ? (
              <span className="field-error" role="alert">{fieldErrors.content}</span>
            ) : null}
          </label>

          {showSource ? (
            <fieldset className="attachment-fields" disabled={submitting}>
              <legend>Đính kèm link tài liệu (HTTPS)</legend>
              <label>
                Tên nguồn
                <input
                  name="commentSourceName"
                  maxLength={120}
                  className={fieldErrors.sourceName ? "field-invalid" : ""}
                  value={sourceName}
                  onChange={event => {
                    setSourceName(event.target.value);
                    if (fieldErrors.sourceName) setFieldErrors(prev => ({ ...prev, sourceName: "" }));
                    if (submitError) setSubmitError("");
                  }}
                  placeholder="Ví dụ: MDN Web Docs, React Docs"
                />
                {fieldErrors.sourceName ? (
                  <span className="field-error" role="alert">{fieldErrors.sourceName}</span>
                ) : null}
              </label>
              <label>
                Liên kết HTTPS
                <input
                  name="commentSourceUrl"
                  type="url"
                  className={fieldErrors.sourceUrl ? "field-invalid" : ""}
                  value={sourceUrl}
                  onChange={event => {
                    setSourceUrl(event.target.value);
                    if (fieldErrors.sourceUrl) setFieldErrors(prev => ({ ...prev, sourceUrl: "" }));
                    if (submitError) setSubmitError("");
                  }}
                  placeholder="https://..."
                />
                {fieldErrors.sourceUrl ? (
                  <span className="field-error" role="alert">{fieldErrors.sourceUrl}</span>
                ) : null}
              </label>
            </fieldset>
          ) : null}

          {submitError ? (
            <p className="form-error" role="alert">{submitError}</p>
          ) : null}

          <div className="button-row">
            <button
              type="button"
              className="button secondary"
              disabled={submitting}
              onClick={() => {
                setShowSource(prev => !prev);
                setFieldErrors(prev => ({ ...prev, sourceName: "", sourceUrl: "" }));
              }}
            >
              <FileText size={16} />
              {showSource ? "Bỏ link tài liệu" : "Đính kèm link tài liệu"}
            </button>
            <button type="submit" className="button" disabled={submitting}>
              <Send size={16} />
              {submitting ? "Đang gửi..." : "Gửi bình luận"}
            </button>
          </div>
        </form>
      )}
    </section>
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
  onRequireAuth,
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

    postApi.getPostById(postId).then(result => {
      if (cancelled) return;
      setState({
        loading: false,
        error: "",
        status: result.status,
        post: result.post,
      });
    }).catch(err => {
      if (cancelled) return;
      setState({
        loading: false,
        error: isApiError(err)
          ? err.message
          : "Không thể tải chi tiết bài viết. Vui lòng thử lại.",
        status: null,
        post: null,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [postId, refreshVersion, retryTick]);

  if (state.loading) {
    return (
      <>
        <a className="back-link" href="#home">
          <ArrowLeft size={17} /> Về bảng tin
        </a>
        <PostSkeletonList count={1} />
      </>
    );
  }

  if (state.error) {
    return (
      <>
        <a className="back-link" href="#home">
          <ArrowLeft size={17} /> Về bảng tin
        </a>
        <section className="card section stack" role="alert">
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
        <a className="back-link" href="#home">
          <ArrowLeft size={17} /> Về bảng tin
        </a>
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

  if (state.status === POST_STATUS.HIDDEN) {
    return (
      <>
        <a className="back-link" href="#home">
          <ArrowLeft size={17} /> Về bảng tin
        </a>
        <Empty icon={AlertCircle} title="Bài viết hiện không khả dụng">
          <p>
            Bài viết này đã bị quản lý ẩn khỏi cộng đồng do có báo cáo vi phạm.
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
        <a className="back-link" href="#home">
          <ArrowLeft size={17} /> Về bảng tin
        </a>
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
      <a
        className="back-link"
        href={post.topic_id ? `#topic/${post.topic_id}` : "#home"}
      >
        <ArrowLeft size={17} /> Về bảng tin chủ đề
      </a>

      <PostCard
        post={post}
        currentUser={currentUser}
        detail
        onEdit={onEdit}
        onDelete={onDelete}
        onSaveToPlan={onSaveToPlan}
        onReport={onReport}
      />

      <CommentSection
        postId={post.id}
        postAuthorId={post.author_id}
        currentUser={currentUser}
        onRequireAuth={onRequireAuth}
      />
    </>
  );
}

export function DeletePostDialog({ post, onDeleted, onClose }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const deletingRef = useRef(false);

  async function handleConfirm() {
    if (deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    setError("");

    try {
      const result = await postApi.softDeletePost(post.id);
      onDeleted?.(result);
    } catch (err) {
      setError(
        isApiError(err)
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

export function SavePostDialog({ post, currentUser, onSaved, onRequireAuth, onClose }) {
  const postTopicId = post.topic_id || post.topicId || "";
  const [plans, setPlans] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [personalNote, setPersonalNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    if (!currentUser) {
      setPlans([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    planApi.listMyPlans().then(list => {
      if (cancelled) return;
      setPlans(list);
      const preferred =
        list.find(plan => (plan.topic_id || plan.topicId) === postTopicId)?.id ||
        list[0]?.id ||
        "";
      setSelectedPlanId(preferred);
    }).catch(err => {
      if (!cancelled) {
        setError(isApiError(err) ? err.message : "Không tải được danh sách kế hoạch.");
      }
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, postTopicId]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (savingRef.current || !selectedPlanId) return;
    savingRef.current = true;
    setSaving(true);
    setError("");

    try {
      await planApi.savePostToPlan(selectedPlanId, post.id, personalNote.trim());
      onSaved?.(selectedPlanId);
    } catch (err) {
      setError(
        isApiError(err) ? err.message : "Không thể lưu bài viết vào kế hoạch."
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <Modal title="Lưu vào kế hoạch học tập" onClose={saving ? () => {} : onClose}>
      <div className="form-stack">
        <p className="muted">{post.title || "Bài viết cộng đồng"}</p>
        {!currentUser ? (
          <>
            <div className="notice">
              <strong>Bạn chưa đăng nhập.</strong>
              <p>Vui lòng đăng nhập để lưu bài viết vào kế hoạch học tập cá nhân.</p>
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
          </>
        ) : loading ? (
          <p className="muted" role="status">Đang tải kế hoạch của bạn...</p>
        ) : plans.length ? (
          <form className="form-stack" onSubmit={handleSubmit}>
            <label>
              Chọn kế hoạch
              <select
                value={selectedPlanId}
                disabled={saving}
                onChange={event => {
                  setSelectedPlanId(event.target.value);
                  setError("");
                }}
                required
              >
                {plans.map(plan => (
                  <option key={plan.id} value={plan.id}>
                    {plan.title || plan.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Ghi chú cá nhân <small className="muted">(tùy chọn)</small>
              <textarea
                rows={2}
                maxLength={300}
                value={personalNote}
                disabled={saving}
                onChange={event => setPersonalNote(event.target.value)}
                placeholder="Ví dụ: Đọc lại phần JOIN trước buổi kiểm tra tuần 8..."
              />
            </label>
            {error ? <p className="form-error" role="alert">{error}</p> : null}
            <button className="button" type="submit" disabled={saving || !selectedPlanId}>
              <BookmarkPlus size={17} /> {saving ? "Đang lưu..." : "Lưu bài viết"}
            </button>
          </form>
        ) : (
          <p>Bạn cần tạo kế hoạch trước khi lưu bài viết.</p>
        )}
        {currentUser ? (
          <a
            className="button secondary"
            href={`#plans/new/${postTopicId}`}
            onClick={onClose}
          >
            Tạo kế hoạch mới
          </a>
        ) : null}
      </div>
    </Modal>
  );
}

export function PostPreviewModal({ post, onSaveToPlan, onReport, onClose }) {
  if (!post) return null;
  const qaParts = splitTriedAndContent(post.content);

  return (
    <Modal title="Xem trước tài liệu & nội dung" onClose={onClose}>
      <div className="form-stack preview-modal-body">
        <div className="post-badges-row">
          <span className={`post-type ${post.kind === "Câu hỏi" ? "question" : ""}`}>
            {post.kind || "Câu hỏi"}
          </span>
          {post.course_code ? <span className="meta-pill mono">{post.course_code}</span> : null}
          {post.academic_year ? <span className="meta-pill">{post.academic_year}</span> : null}
        </div>
        {post.title ? <h3 className="preview-title">{post.title}</h3> : null}
        <p className="muted small">
          Người đăng: <strong>{post.author_name || post.author?.name || "Thành viên"}</strong> ·{" "}
          {post.topic_name || post.topic_id} · {dateLabel(post.created_at)}
        </p>
        {qaParts.tried ? (
          <div className="post-qa-blocks">
            <div className="post-qa-box post-qa-box--tried">
              <span className="post-qa-label">Điều đã thử</span>
              <p>{qaParts.tried}</p>
            </div>
            <div className="post-qa-box post-qa-box--stuck">
              <span className="post-qa-label">Chỗ đang gặp vướng mắc</span>
              <p>{qaParts.content}</p>
            </div>
          </div>
        ) : (
          <p className="preview-content">{post.content}</p>
        )}
        <Attachment value={post.attachment} />
        <div className="button-row">
          <button
            type="button"
            className="button"
            onClick={() => {
              onClose?.();
              onSaveToPlan?.(post);
            }}
          >
            <BookmarkPlus size={16} /> Lưu vào kế hoạch
          </button>
          <a
            className="button secondary"
            href={`#post/${post.id}`}
            onClick={onClose}
          >
            Mở trang chi tiết
          </a>
          <button
            type="button"
            className="button secondary"
            onClick={() => {
              onClose?.();
              onReport?.(post);
            }}
          >
            <Flag size={15} /> Báo cáo
          </button>
        </div>
      </div>
    </Modal>
  );
}
