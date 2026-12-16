export const CURRENT_USER = { id: "minh-anh", name: "Minh Anh", initials: "MA", color: "purple", role: "Sinh viên" };
export const ACADEMIC_YEARS = ["2025-2026", "2024-2025", "2023-2024"];
export const TOPICS = [
  { id: "web", name: "Công nghệ Web", short: "WEB", course_code: "IT4409", color: "blue", description: "Frontend, backend và những điều bạn học được khi xây dựng một website." },
  { id: "network", name: "Lập trình mạng", short: "NET", course_code: "IT4060", color: "green", description: "Socket, giao thức mạng và cách các ứng dụng kết nối với nhau." },
  { id: "database", name: "Cơ sở dữ liệu", short: "DB", course_code: "IT3090", color: "orange", description: "Thiết kế dữ liệu, SQL và tối ưu truy vấn qua các bài tập thực tế." },
  { id: "oop", name: "Lập trình hướng đối tượng", short: "OOP", course_code: "IT3100", color: "purple", description: "Cùng tìm hiểu mô hình đối tượng, Java và các nguyên lý thiết kế." },
  { id: "algorithm", name: "Cấu trúc dữ liệu & Giải thuật", short: "DSA", course_code: "IT3011", color: "pink", description: "Chia sẻ cách tư duy, lựa chọn cấu trúc dữ liệu và giải bài tập." },
];
export const STORAGE_KEY = "cung-hoc-community-v2";
export const topicById = id => TOPICS.find(topic => topic.id === id);
export function safeUrl(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch { return ""; }
}
export function searchable(text) {
  return text.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
}
export function uid() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
export function dateLabel(value) {
  return new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}
export function progress(plan) {
  const done = plan.tasks.filter(task => task.done).length;
  return { done, total: plan.tasks.length, percent: plan.tasks.length ? Math.round(done / plan.tasks.length * 100) : 0 };
}
const authors = {
  linh: { id: "ngoc-linh", name: "Ngọc Linh", initials: "NL", color: "green", role: "Sinh viên" },
  huy: { id: "duc-huy", name: "Đức Huy", initials: "DH", color: "blue", role: "Sinh viên" },
  vy: { id: "khanh-vy", name: "Khánh Vy", initials: "KV", color: "orange", role: "Sinh viên" },
};
const attachment = (name, url, source) => ({ name, url, source });
export function initialState() {
  const now = Date.now();
  return {
    following: ["web", "network"],
    posts: [
      { id: "web-rest", topicId: "web", author: authors.linh, kind: "Chia sẻ", title: "Một sơ đồ nhỏ giúp mình hiểu luồng request – response",
        text: "Lúc mới làm backend mình hay nhầm giữa route, controller và database. Mình thử lần theo một request từ trình duyệt đến server rồi quay lại.\n\nTài liệu bên dưới giải thích khá dễ hiểu về HTTP. Các bạn đang học Công nghệ Web có cách nào ghi nhớ luồng này không?",
        createdAt: new Date(now - 40 * 60000).toISOString(),
        attachment: attachment("Tổng quan về HTTP", "https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview", "MDN Web Docs"),
        comments: [{ id: "c1", author: authors.huy, text: "Mình mở tab Network của trình duyệt, gửi form rồi xem request thực tế. Nhìn được cả status code nên dễ nhớ hơn nhiều.", createdAt: new Date(now - 25 * 60000).toISOString() }] },
      { id: "network-socket", topicId: "network", author: authors.huy, kind: "Câu hỏi", title: "Vì sao một lần recv() chưa chắc nhận đủ dữ liệu?",
        text: "Mình đang viết ứng dụng chat bằng TCP socket. Khi gửi một đoạn dài thì phía client đôi lúc chỉ nhận được một phần.\n\nMình đã thử tăng buffer nhưng vẫn gặp. Mọi người thường xác định điểm kết thúc của một tin nhắn như thế nào?",
        createdAt: new Date(now - 95 * 60000).toISOString(), comments: [] },
      { id: "database-sql", topicId: "database", author: authors.vy, kind: "Tài liệu", title: "Thực hành JOIN bằng các ví dụ SQL ngắn",
        text: "Mình tìm được bộ bài thực hành có thể chạy trực tiếp trên trình duyệt. Phần JOIN giúp mình phân biệt rõ hơn INNER JOIN và LEFT JOIN. Chia sẻ cho các bạn đang ôn Cơ sở dữ liệu nhé.",
        createdAt: new Date(now - 160 * 60000).toISOString(),
        attachment: attachment("SQLBolt — Bài thực hành SQL", "https://sqlbolt.com/", "SQLBolt"), comments: [] },
      { id: "web-css", topicId: "web", author: authors.vy, kind: "Câu hỏi", title: "Các bạn chọn Grid hay Flexbox cho bố cục bảng tin?",
        text: "Mình muốn làm bảng tin 3 cột, khi thu nhỏ thì chỉ còn nội dung chính. Mình đang dùng Flexbox nhưng cột giữa bị tràn khi bài viết có link dài. Có bạn nào gặp trường hợp tương tự chưa?",
        createdAt: new Date(now - 230 * 60000).toISOString(), comments: [] },
    ],
    plans: [{ id: "web-first", topicId: "web", name: "Xây website đầu tiên", goal: "Tự dựng giao diện và hiểu cách gửi một request đến server.",
      tasks: [
        { id: "html", text: "Ôn lại HTML ngữ nghĩa", done: true, due: "" },
        { id: "css", text: "Dựng bố cục responsive bằng CSS Grid", done: false, due: "" },
        { id: "fetch", text: "Thử gửi request và đọc response", done: false, due: "" },
      ], savedPostIds: [] }],
  };
}
function migrateLegacy(legacy) {
  const next = initialState();
  if (!legacy || !Array.isArray(legacy.tasks) || !Array.isArray(legacy.threads)) return next;
  const legacyTasks = legacy.tasks.filter(task => task && typeof task.text === "string").map(task => ({
    id: String(task.id || uid()), text: task.text, done: Boolean(task.done), due: "",
  }));
  if (legacyTasks.length) next.plans.push({ id: "legacy-plan", topicId: "", name: "Kế hoạch đã lưu trước đây", goal: "", tasks: legacyTasks, savedPostIds: [] });
  next.posts.push(...legacy.threads.filter(thread => thread && thread.author === CURRENT_USER.name && typeof thread.problem === "string").map(thread => ({
    id: String(thread.id || uid()), topicId: "", author: CURRENT_USER, kind: "Câu hỏi", title: thread.title || "Vướng mắc đã lưu",
    text: thread.problem, createdAt: new Date(0).toISOString(),
    comments: (thread.messages || []).filter(message => message.mine).map(message => ({ id: uid(), author: CURRENT_USER, text: message.text, createdAt: new Date(0).toISOString() })),
    legacyResult: thread.result,
  })));
  return next;
}
export function loadState(storage) {
  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) return migrateLegacy(JSON.parse(storage.getItem("cung-hoc-mvp-v1") || "null"));
  const state = JSON.parse(raw);
  if (!Array.isArray(state.posts) || !Array.isArray(state.plans) || !Array.isArray(state.following)) throw Error("Invalid saved data");
  return state;
}
