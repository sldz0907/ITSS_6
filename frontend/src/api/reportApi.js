import { apiRequest } from "./httpClient.js";

export const REPORT_REASONS = Object.freeze([
  "Nội dung spam hoặc quảng cáo",
  "Ngôn từ thiếu chuẩn mực",
  "Thông tin sai lệch hoặc gây hiểu nhầm",
  "Không liên quan đến môn học",
]);

export const reportApi = {
  async reportPost(postId, payload) {
    const data = await apiRequest(`/api/posts/${encodeURIComponent(postId)}/reports`, {
      method: "POST",
      body: payload,
    });
    return data.report;
  },

  async listReportedPosts() {
    const data = await apiRequest("/api/moderation/reports");
    return data.items || [];
  },

  async setPostVisibility(postId, isHidden) {
    const data = await apiRequest(
      `/api/moderation/posts/${encodeURIComponent(postId)}/visibility`,
      {
        method: "PATCH",
        body: { isHidden },
      }
    );
    return data.post;
  },
};
