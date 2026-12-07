import { safeUrl, searchable, uid } from "../../model.js";
import { DEV_USERS, getCurrentUser as defaultGetCurrentUser } from "../../mocks/authStub.js";
import { getTopicSync, topicStubService } from "../../mocks/topicStub.js";
import {
  DEFAULT_PAGE_SIZE,
  normalizePost,
  POST_ERROR_CODES,
  POST_KINDS,
  POST_STATUS,
  PostServiceError,
} from "./postTypes.js";

const POSTS_STORAGE_KEY = "cung-hoc-posts-memory-v1";

function createSeedPosts() {
  const now = Date.now();
  const userA = DEV_USERS[0];
  const userB = DEV_USERS[1];
  const minutesAgo = minutes => new Date(now - minutes * 60000).toISOString();

  // Khởi tạo sẵn dữ liệu thuộc cả User A và User B để kiểm thử quyền sửa, xóa và phân trang
  const rawSeeds = [
    {
      id: "seed-post-1",
      author_id: userA.id,
      author_name: userA.name,
      author: userA,
      topic_id: "web",
      topic_name: getTopicSync("web")?.name || "Công nghệ Web",
      kind: "Câu hỏi",
      title: "Khi nào nên dùng useEffect và khi nào chỉ cần tính trực tiếp lúc render?",
      content: "Mình đang tách logic lọc bài viết theo chủ đề trong React. Dùng thêm useEffect thấy bị render thừa 1 lần.\n\nMọi người thường gom điều kiện lọc trực tiếp trong render hay lưu vào state riêng?",
      created_at: minutesAgo(25),
      updated_at: minutesAgo(25),
      deleted_at: null,
      is_hidden: false,
    },
    {
      id: "seed-post-2",
      author_id: userB.id,
      author_name: userB.name,
      author: userB,
      topic_id: "network",
      topic_name: getTopicSync("network")?.name || "Lập trình mạng",
      kind: "Câu hỏi",
      title: "Vì sao một lần recv() trên TCP socket chưa chắc nhận đủ gói tin?",
      content: "Mình viết ứng dụng chat bằng TCP socket, khi gửi chuỗi dài thì bên nhận thỉnh thoảng bị tách làm 2 phần.\n\nMọi người thường đánh dấu kết thúc thông điệp bằng ký tự xuống dòng hay gửi kèm độ dài ở header?",
      created_at: minutesAgo(70),
      updated_at: minutesAgo(70),
      deleted_at: null,
      is_hidden: false,
    },
    {
      id: "seed-post-3",
      author_id: userA.id,
      author_name: userA.name,
      author: userA,
      topic_id: "database",
      topic_name: getTopicSync("database")?.name || "Cơ sở dữ liệu",
      kind: "Chia sẻ",
      title: "Cách mình phân biệt INNER JOIN và LEFT JOIN khi viết truy vấn báo cáo",
      content: "Trước đây mình hay bị mất bản ghi không có dữ liệu liên kết vì mặc định dùng INNER JOIN.\n\nSau khi vẽ lại hai tập hợp và chạy thử trên bảng mẫu thì nhớ rõ khi nào cần giữ toàn bộ bảng trái bằng LEFT JOIN.",
      created_at: minutesAgo(140),
      updated_at: minutesAgo(110),
      deleted_at: null,
      is_hidden: false,
    },
    {
      id: "seed-post-4",
      author_id: userB.id,
      author_name: userB.name,
      author: userB,
      topic_id: "oop",
      topic_name: getTopicSync("oop")?.name || "Lập trình hướng đối tượng",
      kind: "Chia sẻ",
      title: "Tách interface cho tầng truy cập dữ liệu giúp đổi backend dễ hơn",
      content: "Khi giao diện chỉ gọi qua một lớp dịch vụ chung, việc đổi từ lưu tạm trên bộ nhớ sang cơ sở dữ liệu thật không cần sửa lại component.\n\nMọi người có áp dụng mẫu Adapter tương tự trong bài tập lớn không?",
      created_at: minutesAgo(220),
      updated_at: minutesAgo(220),
      deleted_at: null,
      is_hidden: false,
    },
    {
      id: "seed-post-5",
      author_id: userB.id,
      author_name: userB.name,
      author: userB,
      topic_id: "algorithm",
      topic_name: getTopicSync("algorithm")?.name || "Cấu trúc dữ liệu & Giải thuật",
      kind: "Câu hỏi",
      title: "Phân tích độ phức tạp BFS và DFS khi biểu diễn đồ thị bằng danh sách kề",
      content: "Mình đang ôn phần duyệt đồ thị và hay nhầm giữa O(V + E) với O(V^2).\n\nCó ví dụ nhỏ nào giúp nhìn nhanh khi nào nên chọn ma trận kề thay vì danh sách kề không?",
      created_at: minutesAgo(310),
      updated_at: minutesAgo(310),
      deleted_at: null,
      is_hidden: false,
    },
    {
      id: "seed-post-6",
      author_id: userA.id,
      author_name: userA.name,
      author: userA,
      topic_id: "web",
      topic_name: getTopicSync("web")?.name || "Công nghệ Web",
      kind: "Tài liệu",
      title: "Tài liệu tóm tắt luồng HTTP Request – Response dễ hiểu cho người mới",
      content: "Mình vừa đọc xong bài tổng quan HTTP của MDN, phần giải thích status code và header khá rõ.\n\nGửi lại đây cho các bạn đang học Công nghệ Web tham khảo thêm.",
      attachment: {
        name: "Tổng quan về HTTP",
        url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview",
        source: "MDN Web Docs",
      },
      created_at: minutesAgo(420),
      updated_at: minutesAgo(420),
      deleted_at: null,
      is_hidden: false,
    },
    {
      id: "seed-post-7",
      author_id: userB.id,
      author_name: userB.name,
      author: userB,
      topic_id: "database",
      topic_name: getTopicSync("database")?.name || "Cơ sở dữ liệu",
      kind: "Tài liệu",
      title: "Bộ bài tập SQL trực tuyến giúp luyện nhanh GROUP BY và Subquery",
      content: "Trang này cho chạy câu truy vấn ngay trên trình duyệt, mỗi bài chỉ mất khoảng 5 phút.\n\nKhá hợp để ôn trước bài kiểm tra giữa kỳ môn Cơ sở dữ liệu.",
      attachment: {
        name: "SQLBolt — Bài thực hành SQL",
        url: "https://sqlbolt.com/",
        source: "SQLBolt",
      },
      created_at: minutesAgo(530),
      updated_at: minutesAgo(530),
      deleted_at: null,
      is_hidden: false,
    },
    {
      id: "seed-post-8",
      author_id: userA.id,
      author_name: userA.name,
      author: userA,
      topic_id: "oop",
      topic_name: getTopicSync("oop")?.name || "Lập trình hướng đối tượng",
      kind: "Câu hỏi",
      title: "Khi nào nên dùng Interface thay vì Abstract Class trong Java?",
      content: "Mình hay phân vân giữa abstract class và interface khi thiết kế lớp cha cho bài tập quản lý thư viện.\n\nCó dấu hiệu thực tế nào giúp quyết định nhanh hơn không?",
      created_at: minutesAgo(640),
      updated_at: minutesAgo(640),
      deleted_at: null,
      is_hidden: false,
    },
  ];

  return rawSeeds.map(normalizePost);
}

function clonePost(post) {
  if (!post) return null;
  return {
    ...post,
    author: post.author ? { ...post.author } : undefined,
    attachment: post.attachment ? { ...post.attachment } : null,
  };
}

function sortNewestFirst(a, b) {
  const byTime = b.created_at.localeCompare(a.created_at);
  return byTime !== 0 ? byTime : b.id.localeCompare(a.id);
}

function normalizeAttachment(rawAttachment) {
  if (!rawAttachment || !rawAttachment.url) return null;
  const cleanUrl = safeUrl(rawAttachment.url);
  if (!cleanUrl) {
    throw new PostServiceError(
      POST_ERROR_CODES.VALIDATION_ERROR,
      "Liên kết tài liệu cần bắt đầu bằng https:// hoặc http://.",
      { fieldErrors: { attachment: "Liên kết tài liệu không hợp lệ." } }
    );
  }
  return {
    name: String(rawAttachment.name || "").trim(),
    url: cleanUrl,
    source: String(rawAttachment.source || "").trim(),
  };
}

// Adapter lưu trữ tạm trên RAM (có đồng bộ nhẹ localStorage để giữ dữ liệu khi tải lại trang)
export function createMemoryPostAdapter(options = {}) {
  const {
    persistToStorage = true,
    storageKey = POSTS_STORAGE_KEY,
    getCurrentUser = defaultGetCurrentUser,
    topicService = topicStubService,
    initialPosts = null,
    delayMs = typeof window !== "undefined" ? 120 : 0,
  } = options;

  function waitIfNeeded() {
    if (!delayMs || delayMs <= 0) return Promise.resolve();
    return new Promise(resolve => setTimeout(resolve, delayMs));
  }

  function loadInitialPosts() {
    if (Array.isArray(initialPosts)) {
      return initialPosts.map(normalizePost).filter(Boolean);
    }
    if (persistToStorage) {
      try {
        const raw = globalThis.localStorage?.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            return parsed.map(normalizePost).filter(Boolean);
          }
        }
      } catch {
        // Fallback về dữ liệu khởi tạo nếu dữ liệu trong bộ nhớ cục bộ bị lỗi định dạng
      }
    }
    return createSeedPosts();
  }

  let posts = loadInitialPosts();

  function persist() {
    if (!persistToStorage) return;
    try {
      globalThis.localStorage?.setItem(storageKey, JSON.stringify(posts));
    } catch {
      // Giữ hoạt động trên RAM ngay cả khi trình duyệt không cho ghi localStorage
    }
  }

  function requireCurrentUser() {
    const currentUser = getCurrentUser();
    if (!currentUser || !currentUser.id) {
      throw new PostServiceError(
        POST_ERROR_CODES.UNAUTHORIZED,
        "Bạn cần đăng nhập để thực hiện thao tác này."
      );
    }
    return currentUser;
  }

  async function validatePayload(payload = {}) {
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

    let topic = null;
    if (topicId) {
      topic = await topicService.getTopicById(topicId);
      if (!topic) {
        fieldErrors.topicId = "Chủ đề đã chọn không tồn tại trong hệ thống.";
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      const firstMessage = Object.values(fieldErrors)[0];
      throw new PostServiceError(
        POST_ERROR_CODES.VALIDATION_ERROR,
        firstMessage,
        { fieldErrors }
      );
    }

    const attachment = normalizeAttachment(payload.attachment);
    return { title, content, topic, kind, attachment };
  }

  function findRawById(postId) {
    return posts.find(item => item.id === String(postId)) || null;
  }

  return {
    async listPosts(params = {}) {
      await waitIfNeeded();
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

      // Lọc bỏ bài đã xóa mềm và bài bị ẩn khỏi danh sách công khai
      let filtered = posts.filter(
        item => item.deleted_at === null && item.is_hidden !== true
      );

      if (topicId) {
        filtered = filtered.filter(item => item.topic_id === topicId);
      }
      if (Array.isArray(topicIds) && topicIds.length > 0) {
        const topicSet = new Set(topicIds);
        filtered = filtered.filter(item => topicSet.has(item.topic_id));
      }
      if (authorId) {
        filtered = filtered.filter(item => item.author_id === authorId);
      }
      if (hasAttachment) {
        filtered = filtered.filter(item => Boolean(item.attachment?.url));
      }
      if (Array.isArray(postIds)) {
        const idSet = new Set(postIds.map(String));
        filtered = filtered.filter(item => idSet.has(item.id));
      }

      const terms = searchable(String(keyword || "").trim())
        .split(/\s+/)
        .filter(Boolean);
      if (terms.length > 0) {
        filtered = filtered.filter(item => {
          const haystack = searchable(`${item.title} ${item.content}`);
          return terms.every(term => haystack.includes(term));
        });
      }

      filtered.sort(sortNewestFirst);

      let slice = [];
      let hasMore = false;
      if (cursor) {
        const cursorText = String(cursor);
        // Dùng khóa (created_at|id) để phân trang ổn định ngay cả khi bài ở ranh giới bị xóa
        if (cursorText.includes("|")) {
          const [cursorTime, cursorId] = cursorText.split("|");
          const afterCursor = filtered.filter(item => {
            const byTime = item.created_at.localeCompare(cursorTime);
            return byTime < 0 || (byTime === 0 && item.id.localeCompare(cursorId) < 0);
          });
          slice = afterCursor.slice(0, safePageSize);
          hasMore = afterCursor.length > safePageSize;
        } else {
          const cursorIndex = filtered.findIndex(item => item.id === cursorText);
          const startIndex = cursorIndex >= 0 ? cursorIndex + 1 : filtered.length;
          slice = filtered.slice(startIndex, startIndex + safePageSize);
          hasMore = startIndex + slice.length < filtered.length;
        }
      } else {
        const startIndex = (safePage - 1) * safePageSize;
        slice = filtered.slice(startIndex, startIndex + safePageSize);
        hasMore = startIndex + slice.length < filtered.length;
      }

      const lastItem = slice.length ? slice[slice.length - 1] : null;
      const nextCursor = hasMore && lastItem ? `${lastItem.created_at}|${lastItem.id}` : null;

      return {
        items: slice.map(clonePost),
        total: filtered.length,
        page: safePage,
        pageSize: safePageSize,
        hasMore,
        nextCursor,
      };
    },

    async getPostById(postId) {
      await waitIfNeeded();
      const found = findRawById(postId);
      if (!found || found.is_hidden === true) {
        return { status: POST_STATUS.NOT_FOUND, post: null };
      }
      // Không trả lại nội dung bài đã xóa mềm để giao diện hiển thị trạng thái an toàn
      if (found.deleted_at !== null) {
        return { status: POST_STATUS.DELETED, post: null };
      }
      return { status: POST_STATUS.OK, post: clonePost(found) };
    },

    async createPost(payload) {
      await waitIfNeeded();
      const currentUser = requireCurrentUser();
      const { title, content, topic, kind, attachment } = await validatePayload(payload);
      const now = new Date().toISOString();

      // Luôn gán tác giả từ phiên đăng nhập thay vì tin dữ liệu gửi lên từ giao diện
      const created = normalizePost({
        id: uid(),
        author_id: currentUser.id,
        author_name: currentUser.name,
        author: { ...currentUser },
        topic_id: topic.id,
        topic_name: topic.name,
        kind,
        title,
        content,
        attachment,
        is_hidden: false,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      });

      posts = [created, ...posts];
      persist();
      return clonePost(created);
    },

    async updatePost(postId, payload) {
      await waitIfNeeded();
      const currentUser = requireCurrentUser();
      const target = findRawById(postId);

      if (!target || target.is_hidden === true) {
        throw new PostServiceError(
          POST_ERROR_CODES.NOT_FOUND,
          "Không tìm thấy bài viết cần chỉnh sửa."
        );
      }
      if (target.deleted_at !== null) {
        throw new PostServiceError(
          POST_ERROR_CODES.DELETED,
          "Bài viết này đã bị xóa nên không thể chỉnh sửa."
        );
      }
      // Chỉ cho phép chính tác giả sửa bài viết của mình
      if (target.author_id !== currentUser.id) {
        throw new PostServiceError(
          POST_ERROR_CODES.FORBIDDEN,
          "Bạn không có quyền chỉnh sửa bài viết của người khác."
        );
      }

      const { title, content, topic, kind, attachment } = await validatePayload({
        ...payload,
        kind: payload?.kind ?? target.kind,
        attachment: payload?.attachment !== undefined ? payload.attachment : target.attachment,
      });

      // Đảm bảo mốc updated_at luôn lớn hơn created_at để hiển thị đúng trạng thái đã chỉnh sửa
      const createdMs = Date.parse(target.created_at) || 0;
      const updatedAt = new Date(Math.max(Date.now(), createdMs + 1000)).toISOString();

      const updated = normalizePost({
        ...target,
        title,
        content,
        topic_id: topic.id,
        topic_name: topic.name,
        kind,
        attachment,
        updated_at: updatedAt,
      });

      posts = posts.map(item => (item.id === target.id ? updated : item));
      persist();
      return clonePost(updated);
    },

    async softDeletePost(postId) {
      await waitIfNeeded();
      const currentUser = requireCurrentUser();
      const target = findRawById(postId);

      if (!target || target.is_hidden === true) {
        throw new PostServiceError(
          POST_ERROR_CODES.NOT_FOUND,
          "Không tìm thấy bài viết cần xóa."
        );
      }
      if (target.deleted_at !== null) {
        throw new PostServiceError(
          POST_ERROR_CODES.DELETED,
          "Bài viết này đã được xóa trước đó."
        );
      }
      // Chỉ cho phép chính tác giả xóa bài viết của mình
      if (target.author_id !== currentUser.id) {
        throw new PostServiceError(
          POST_ERROR_CODES.FORBIDDEN,
          "Bạn không có quyền xóa bài viết của người khác."
        );
      }

      // Xóa mềm bằng cách gắn thời điểm deleted_at thay vì xóa cứng khỏi kho dữ liệu
      const now = new Date().toISOString();
      const deleted = normalizePost({
        ...target,
        deleted_at: now,
        updated_at: now,
      });

      posts = posts.map(item => (item.id === target.id ? deleted : item));
      persist();
      return { id: deleted.id, deleted_at: deleted.deleted_at };
    },

    reset() {
      posts = createSeedPosts();
      persist();
    },
  };
}
