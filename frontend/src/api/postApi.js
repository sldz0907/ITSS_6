import { apiRequest, ERROR_CODES, isApiError } from "./httpClient.js";

export const POST_STATUS = Object.freeze({
  OK: "OK",
  NOT_FOUND: "NOT_FOUND",
  DELETED: "DELETED",
  HIDDEN: "HIDDEN",
});

export const POST_KINDS = Object.freeze(["Câu hỏi", "Chia sẻ", "Tài liệu"]);

export const postApi = {
  async listPosts(params = {}) {
    const query = new URLSearchParams();
    if (params.tab) query.set("tab", params.tab);
    if (params.topicId) query.set("topicId", params.topicId);
    if (params.academicYear) query.set("academicYear", params.academicYear);
    if (params.courseCode) query.set("courseCode", params.courseCode);
    if (params.q) query.set("q", params.q);
    if (params.hasSource) query.set("hasSource", "true");
    if (params.page) query.set("page", String(params.page));
    if (params.pageSize) query.set("pageSize", String(params.pageSize));
    if (params.cursor) query.set("cursor", params.cursor);

    const qs = query.toString();
    return apiRequest(`/api/posts${qs ? `?${qs}` : ""}`);
  },

  async findSimilar(q, topicId = "") {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (topicId) query.set("topicId", topicId);
    const qs = query.toString();
    const data = await apiRequest(`/api/posts/similar${qs ? `?${qs}` : ""}`);
    return data.items || [];
  },

  async toggleLike(postId) {
    return apiRequest(`/api/posts/${encodeURIComponent(postId)}/like`, {
      method: "POST",
    });
  },

  async getPostById(postId) {
    try {
      const data = await apiRequest(`/api/posts/${encodeURIComponent(postId)}`);
      return { status: POST_STATUS.OK, post: data.post };
    } catch (err) {
      if (isApiError(err)) {
        if (err.code === ERROR_CODES.DELETED) return { status: POST_STATUS.DELETED, post: null };
        if (err.code === ERROR_CODES.HIDDEN) return { status: POST_STATUS.HIDDEN, post: null };
        if (err.code === ERROR_CODES.NOT_FOUND) return { status: POST_STATUS.NOT_FOUND, post: null };
      }
      throw err;
    }
  },

  async createPost(payload) {
    const data = await apiRequest("/api/posts", {
      method: "POST",
      body: payload,
    });
    return data.post;
  },

  async updatePost(postId, payload) {
    const data = await apiRequest(`/api/posts/${encodeURIComponent(postId)}`, {
      method: "PATCH",
      body: payload,
    });
    return data.post;
  },

  async softDeletePost(postId) {
    return apiRequest(`/api/posts/${encodeURIComponent(postId)}`, {
      method: "DELETE",
    });
  },
};
