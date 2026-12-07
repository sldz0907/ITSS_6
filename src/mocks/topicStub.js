import { TOPICS } from "../model.js";

// Dùng danh sách môn học sẵn có trong model làm dữ liệu tạm khi chưa có API chủ đề
const FALLBACK_TOPICS = Object.freeze([
  {
    id: "oop",
    name: "Lập trình hướng đối tượng",
    short: "OOP",
    color: "purple",
    description: "Mô hình hướng đối tượng, kế thừa, đa hình và nguyên lý thiết kế.",
  },
  {
    id: "algorithm",
    name: "Cấu trúc dữ liệu & Giải thuật",
    short: "DSA",
    color: "pink",
    description: "Cây, đồ thị, quy hoạch động và đánh giá độ phức tạp thuật toán.",
  },
  {
    id: "database",
    name: "Cơ sở dữ liệu",
    short: "DB",
    color: "orange",
    description: "Thiết kế lược đồ, chuẩn hóa, SQL và tối ưu câu truy vấn.",
  },
  {
    id: "web",
    name: "Công nghệ Web",
    short: "WEB",
    color: "blue",
    description: "Xây dựng giao diện, HTTP, API và kiến trúc ứng dụng web.",
  },
  {
    id: "network",
    name: "Lập trình mạng",
    short: "NET",
    color: "green",
    description: "Socket TCP/UDP, giao thức tầng ứng dụng và xử lý kết nối.",
  },
]);

export const MOCK_TOPICS = Array.isArray(TOPICS) && TOPICS.length
  ? TOPICS
  : FALLBACK_TOPICS;

export function getTopicSync(topicId) {
  return MOCK_TOPICS.find(topic => topic.id === topicId) || null;
}

// Bọc truy vấn chủ đề qua hàm bất đồng bộ để dễ chuyển sang API backend mà không sửa UI
export const topicStubService = {
  async listTopics() {
    return MOCK_TOPICS.map(topic => ({ ...topic }));
  },

  async getTopicById(topicId) {
    const found = getTopicSync(topicId);
    return found ? { ...found } : null;
  },

  async isValidTopicId(topicId) {
    return Boolean(getTopicSync(topicId));
  },
};
