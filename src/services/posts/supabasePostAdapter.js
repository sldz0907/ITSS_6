import { safeUrl } from "../../model.js";
import {
  DEFAULT_PAGE_SIZE,
  normalizePost,
  POST_ERROR_CODES,
  POST_KINDS,
  POST_STATUS,
  PostServiceError,
} from "./postTypes.js";

// Khung adapter cho Supabase sẵn sàng nối khi dự án cấu hình client và cơ sở dữ liệu thật
export function createSupabasePostAdapter(options = {}) {
  const { client = null, tableName = "posts" } = options;

  function requireClient() {
    if (!client) {
      throw new PostServiceError(
        POST_ERROR_CODES.NOT_CONFIGURED,
        "Chưa cấu hình Supabase client. Hãy truyền client vào adapter hoặc đặt VITE_DATA_MODE=memory."
      );
    }
    return client;
  }

  async function requireSessionUser(supabase) {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user) {
      throw new PostServiceError(
        POST_ERROR_CODES.UNAUTHORIZED,
        "Bạn cần đăng nhập để thực hiện thao tác này.",
        { cause: error }
      );
    }
    return data.user;
  }

  function validatePayload(payload = {}) {
    const fieldErrors = {};
    const title = typeof payload.title === "string" ? payload.title.trim() : "";
    const content = typeof payload.content === "string" ? payload.content.trim() : "";
    const topicId = String(payload.topicId || payload.topic_id || "").trim();
    const kind = POST_KINDS.includes(payload.kind) ? payload.kind : "Câu hỏi";

    if (!content) {
      fieldErrors.content = "Vui lòng nhập nội dung bài viết.";
    }
    if (!topicId) {
      fieldErrors.topicId = "Vui lòng chọn một chủ đề cho bài viết.";
    }

    if (payload.attachment?.url && !safeUrl(payload.attachment.url)) {
      fieldErrors.attachment = "Liên kết tài liệu cần bắt đầu bằng https:// hoặc http://.";
    }

    if (Object.keys(fieldErrors).length > 0) {
      throw new PostServiceError(
        POST_ERROR_CODES.VALIDATION_ERROR,
        Object.values(fieldErrors)[0],
        { fieldErrors }
      );
    }

    const attachment = payload.attachment?.url
      ? {
          name: String(payload.attachment.name || "").trim(),
          url: safeUrl(payload.attachment.url),
          source: String(payload.attachment.source || "").trim(),
        }
      : null;

    return { title, content, topicId, kind, attachment };
  }

  return {
    async listPosts(params = {}) {
      const supabase = requireClient();
      const {
        page = 1,
        pageSize = DEFAULT_PAGE_SIZE,
        cursor = null,
        topicId = "",
        topicIds = null,
        keyword = "",
        authorId = "",
        hasAttachment = false,
        postIds = null,
      } = params;

      const safePage = Math.max(1, Number(page) || 1);
      const safePageSize = Math.max(1, Math.min(50, Number(pageSize) || DEFAULT_PAGE_SIZE));
      const from = (safePage - 1) * safePageSize;
      const to = from + safePageSize - 1;

      // Lọc bỏ bài đã xóa mềm và bài bị ẩn ngay tại tầng truy vấn
      let query = supabase
        .from(tableName)
        .select("*", { count: "exact" })
        .is("deleted_at", null)
        .eq("is_hidden", false)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false });

      if (cursor && String(cursor).includes("|")) {
        const [cursorTime, cursorId] = String(cursor).split("|");
        query = query
          .or(`created_at.lt.${cursorTime},and(created_at.eq.${cursorTime},id.lt.${cursorId})`)
          .limit(safePageSize + 1);
      } else {
        query = query.range(from, to);
      }

      if (topicId) query = query.eq("topic_id", topicId);
      if (Array.isArray(topicIds) && topicIds.length > 0) query = query.in("topic_id", topicIds);
      if (authorId) query = query.eq("author_id", authorId);
      if (hasAttachment) query = query.not("attachment", "is", null);
      if (Array.isArray(postIds)) {
        if (postIds.length === 0) {
          return { items: [], total: 0, page: safePage, pageSize: safePageSize, hasMore: false, nextCursor: null };
        }
        query = query.in("id", postIds);
      }

      const cleanKeyword = String(keyword || "").trim().replaceAll(",", " ");
      if (cleanKeyword) {
        query = query.or(`title.ilike.%${cleanKeyword}%,content.ilike.%${cleanKeyword}%`);
      }

      const { data, count, error } = await query;
      if (error) {
        throw new PostServiceError(
          POST_ERROR_CODES.NOT_CONFIGURED,
          "Không thể tải danh sách bài viết từ máy chủ.",
          { cause: error }
        );
      }

      const normalized = (data || []).map(normalizePost);
      const usingCursor = Boolean(cursor && String(cursor).includes("|"));
      const items = usingCursor ? normalized.slice(0, safePageSize) : normalized;
      const total = typeof count === "number" ? count : items.length;
      const hasMore = usingCursor ? normalized.length > safePageSize : from + items.length < total;
      const lastItem = items.length ? items[items.length - 1] : null;
      const nextCursor = hasMore && lastItem ? `${lastItem.created_at}|${lastItem.id}` : null;

      return { items, total, page: safePage, pageSize: safePageSize, hasMore, nextCursor };
    },

    async getPostById(postId) {
      const supabase = requireClient();

      // Thử đọc bản ghi công khai trước; nếu không thấy sẽ gọi RPC kiểm tra trạng thái xóa mềm
      const { data, error } = await supabase
        .from(tableName)
        .select("*")
        .eq("id", postId)
        .maybeSingle();

      if (error) {
        throw new PostServiceError(
          POST_ERROR_CODES.NOT_CONFIGURED,
          "Không thể tải chi tiết bài viết.",
          { cause: error }
        );
      }

      if (data) {
        if (data.is_hidden) return { status: POST_STATUS.NOT_FOUND, post: null };
        if (data.deleted_at !== null) return { status: POST_STATUS.DELETED, post: null };
        return { status: POST_STATUS.OK, post: normalizePost(data) };
      }

      // Khi RLS ẩn bài đã xóa với người đọc khác, RPC chỉ trả trạng thái để tránh lộ nội dung cũ
      if (typeof supabase.rpc === "function") {
        const { data: status } = await supabase.rpc("get_post_visibility_status", {
          target_post_id: postId,
        });
        if (status === POST_STATUS.DELETED) {
          return { status: POST_STATUS.DELETED, post: null };
        }
      }

      return { status: POST_STATUS.NOT_FOUND, post: null };
    },

    async createPost(payload) {
      const supabase = requireClient();
      const user = await requireSessionUser(supabase);
      const { title, content, topicId, kind, attachment } = validatePayload(payload);

      // Gán author_id từ phiên xác thực và khóa deleted_at = null khi tạo mới
      const { data, error } = await supabase
        .from(tableName)
        .insert({
          author_id: user.id,
          topic_id: topicId,
          kind,
          title,
          content,
          attachment,
          is_hidden: false,
          deleted_at: null,
        })
        .select("*")
        .single();

      if (error) {
        throw new PostServiceError(
          POST_ERROR_CODES.FORBIDDEN,
          "Không thể lưu bài viết mới.",
          { cause: error }
        );
      }

      return normalizePost(data);
    },

    async updatePost(postId, payload) {
      const supabase = requireClient();
      const user = await requireSessionUser(supabase);
      const { title, content, topicId, kind, attachment } = validatePayload(payload);

      // Chỉ cho phép chính tác giả cập nhật bài chưa xóa mềm (kết hợp cùng RLS ở DB)
      const { data, error } = await supabase
        .from(tableName)
        .update({
          title,
          content,
          topic_id: topicId,
          kind,
          attachment,
          updated_at: new Date().toISOString(),
        })
        .eq("id", postId)
        .eq("author_id", user.id)
        .is("deleted_at", null)
        .select("*")
        .maybeSingle();

      if (error) {
        throw new PostServiceError(
          POST_ERROR_CODES.FORBIDDEN,
          "Không thể cập nhật bài viết.",
          { cause: error }
        );
      }

      if (!data) {
        throw new PostServiceError(
          POST_ERROR_CODES.FORBIDDEN,
          "Bài viết không tồn tại hoặc bạn không có quyền chỉnh sửa."
        );
      }

      return normalizePost(data);
    },

    async softDeletePost(postId) {
      const supabase = requireClient();
      const user = await requireSessionUser(supabase);
      const now = new Date().toISOString();

      // Xóa mềm qua cột deleted_at và chỉ chấp nhận khi người gọi là chính tác giả
      const { data, error } = await supabase
        .from(tableName)
        .update({
          deleted_at: now,
          updated_at: now,
        })
        .eq("id", postId)
        .eq("author_id", user.id)
        .is("deleted_at", null)
        .select("id, deleted_at")
        .maybeSingle();

      if (error) {
        throw new PostServiceError(
          POST_ERROR_CODES.FORBIDDEN,
          "Không thể xóa bài viết.",
          { cause: error }
        );
      }

      if (!data) {
        throw new PostServiceError(
          POST_ERROR_CODES.FORBIDDEN,
          "Bài viết không tồn tại hoặc bạn không có quyền xóa."
        );
      }

      return { id: String(data.id), deleted_at: data.deleted_at };
    },
  };
}
