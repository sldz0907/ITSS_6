import { apiRequest } from "./httpClient.js";

export function computePlanProgress(plan) {
  const tasks = Array.isArray(plan?.tasks) ? plan.tasks : [];
  if (tasks.length === 0) return { done: 0, total: 0, percent: 0 };
  const done = tasks.filter(task => Boolean(task.done)).length;
  return {
    done,
    total: tasks.length,
    percent: Math.round((done / tasks.length) * 100),
  };
}

export const planApi = {
  async listMyPlans() {
    const data = await apiRequest("/api/plans");
    return data.plans || [];
  },

  async getPlanById(planId) {
    const data = await apiRequest(`/api/plans/${encodeURIComponent(planId)}`);
    return data.plan;
  },

  async createPlan(payload) {
    const data = await apiRequest("/api/plans", {
      method: "POST",
      body: payload,
    });
    return data.plan;
  },

  async updatePlan(planId, payload) {
    const data = await apiRequest(`/api/plans/${encodeURIComponent(planId)}`, {
      method: "PATCH",
      body: payload,
    });
    return data.plan;
  },

  async deletePlan(planId) {
    return apiRequest(`/api/plans/${encodeURIComponent(planId)}`, {
      method: "DELETE",
    });
  },

  async addTask(planId, payload) {
    const data = await apiRequest(`/api/plans/${encodeURIComponent(planId)}/tasks`, {
      method: "POST",
      body: payload,
    });
    return data.plan;
  },

  async updateTask(planId, taskId, patch) {
    const data = await apiRequest(
      `/api/plans/${encodeURIComponent(planId)}/tasks/${encodeURIComponent(taskId)}`,
      {
        method: "PATCH",
        body: patch,
      }
    );
    return data.plan;
  },

  async removeTask(planId, taskId) {
    const data = await apiRequest(
      `/api/plans/${encodeURIComponent(planId)}/tasks/${encodeURIComponent(taskId)}`,
      { method: "DELETE" }
    );
    return data.plan;
  },

  async savePostToPlan(planId, postId, personalNote = "") {
    const data = await apiRequest(`/api/plans/${encodeURIComponent(planId)}/saved-posts`, {
      method: "POST",
      body: { postId, personalNote },
    });
    return data.plan;
  },

  async updateSavedPostNote(planId, postId, personalNote) {
    const data = await apiRequest(
      `/api/plans/${encodeURIComponent(planId)}/saved-posts/${encodeURIComponent(postId)}`,
      {
        method: "PATCH",
        body: { personalNote },
      }
    );
    return data.plan;
  },

  async removeSavedPost(planId, postId) {
    const data = await apiRequest(
      `/api/plans/${encodeURIComponent(planId)}/saved-posts/${encodeURIComponent(postId)}`,
      { method: "DELETE" }
    );
    return data.plan;
  },
};
