import { apiRequest } from "./httpClient.js";

export const commentApi = {
  async listCommentsByPost(postId) {
    const data = await apiRequest(`/api/posts/${encodeURIComponent(postId)}/comments`);
    return data.comments || [];
  },

  async createComment(postId, payload) {
    const data = await apiRequest(`/api/posts/${encodeURIComponent(postId)}/comments`, {
      method: "POST",
      body: payload,
    });
    return data.comment;
  },

  async deleteComment(commentId) {
    return apiRequest(`/api/comments/${encodeURIComponent(commentId)}`, {
      method: "DELETE",
    });
  },

  async toggleAccept(commentId) {
    return apiRequest(`/api/comments/${encodeURIComponent(commentId)}/accept`, {
      method: "PATCH",
    });
  },

  async toggleHelpful(commentId) {
    return apiRequest(`/api/comments/${encodeURIComponent(commentId)}/helpful`, {
      method: "POST",
    });
  },
};
