export const POST_ERROR_CODES = Object.freeze({
  UNAUTHORIZED: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  DELETED: "DELETED",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  NOT_CONFIGURED: "NOT_CONFIGURED",
});

export const POST_STATUS = Object.freeze({
  OK: "OK",
  NOT_FOUND: "NOT_FOUND",
  DELETED: "DELETED",
});

export const POST_KINDS = Object.freeze(["Câu hỏi", "Chia sẻ", "Tài liệu"]);

export const DEFAULT_PAGE_SIZE = 10;

export class PostServiceError extends Error {
  constructor(code, message, options = {}) {
    super(message);
    this.name = "PostServiceError";
    this.code = code;
    this.fieldErrors = options.fieldErrors || null;
    this.cause = options.cause;
  }
}

export function isPostServiceError(error) {
  return error instanceof PostServiceError;
}

// Chuẩn hóa bản ghi bài viết về một cấu trúc thống nhất giữa adapter bộ nhớ và database
export function normalizePost(raw) {
  if (!raw) return null;
  const createdAt = raw.created_at || raw.createdAt || new Date().toISOString();
  const updatedAt = raw.updated_at || raw.updatedAt || createdAt;
  const authorId = raw.author_id || raw.author?.id || "";
  const authorName = raw.author_name || raw.author?.name || "Thành viên";

  return {
    id: String(raw.id),
    author_id: String(authorId),
    author_name: String(authorName),
    author: raw.author || {
      id: String(authorId),
      name: String(authorName),
      initials: authorName.trim().slice(0, 2).toUpperCase(),
      color: "blue",
      role: "Sinh viên",
    },
    topic_id: String(raw.topic_id || raw.topicId || ""),
    topic_name: raw.topic_name || raw.topicName || "",
    kind: raw.kind || "Câu hỏi",
    title: typeof raw.title === "string" ? raw.title : "",
    content: typeof raw.content === "string" ? raw.content : (raw.text || ""),
    attachment: raw.attachment || null,
    // Dự phòng cho cơ chế ẩn bài viết từ phía quản trị
    is_hidden: Boolean(raw.is_hidden),
    created_at: createdAt,
    updated_at: updatedAt,
    // Xóa mềm: null là bài đang hiển thị, có timestamp là bài đã bị tác giả xóa
    deleted_at: raw.deleted_at ?? null,
  };
}
