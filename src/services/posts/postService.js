import { createMemoryPostAdapter } from "./memoryPostAdapter.js";
import { createSupabasePostAdapter } from "./supabasePostAdapter.js";

export const DATA_MODES = Object.freeze({
  MEMORY: "memory",
  SUPABASE: "supabase",
});

// Cho phép chuyển đổi giữa dữ liệu tạm trên bộ nhớ và Supabase qua biến môi trường
export function getDataMode() {
  const configured = String(import.meta.env?.VITE_DATA_MODE || DATA_MODES.MEMORY)
    .trim()
    .toLowerCase();
  return configured === DATA_MODES.SUPABASE
    ? DATA_MODES.SUPABASE
    : DATA_MODES.MEMORY;
}

export function createPostService(options = {}) {
  const mode = options.mode || getDataMode();
  if (mode === DATA_MODES.SUPABASE) {
    return createSupabasePostAdapter(options.supabase);
  }
  return createMemoryPostAdapter(options.memory);
}

// Điểm gọi duy nhất cho toàn bộ giao diện thao tác với dữ liệu bài viết
export const postService = createPostService();

export {
  DEFAULT_PAGE_SIZE,
  isPostServiceError,
  normalizePost,
  POST_ERROR_CODES,
  POST_KINDS,
  POST_STATUS,
  PostServiceError,
} from "./postTypes.js";
