import { apiRequest } from "./httpClient.js";

export const notificationApi = {
  async list() {
    return apiRequest("/api/notifications");
  },

  async markRead(notificationId = "") {
    return apiRequest("/api/notifications/read", {
      method: "PATCH",
      body: notificationId ? { notificationId } : { all: true },
    });
  },
};
