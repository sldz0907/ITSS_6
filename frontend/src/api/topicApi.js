import { apiRequest } from "./httpClient.js";

export const topicApi = {
  async listTopicsWithFollows() {
    return apiRequest("/api/topics");
  },

  async listTopics() {
    const data = await apiRequest("/api/topics");
    return data.topics || [];
  },

  async followTopic(topicId) {
    return apiRequest(`/api/topics/${encodeURIComponent(topicId)}/follow`, {
      method: "POST",
    });
  },

  async unfollowTopic(topicId) {
    return apiRequest(`/api/topics/${encodeURIComponent(topicId)}/follow`, {
      method: "DELETE",
    });
  },
};
