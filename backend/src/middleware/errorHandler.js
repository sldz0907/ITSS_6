import { ApiError, ERROR_CODES } from "../utils/errors.js";

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ApiError) {
    return res.status(err.status).json({
      code: err.code,
      message: err.message,
      ...(err.fieldErrors ? { fieldErrors: err.fieldErrors } : {}),
    });
  }

  // Chuẩn hóa lỗi ràng buộc duy nhất hoặc định dạng UUID từ PostgreSQL
  if (err?.code === "23505") {
    return res.status(409).json({
      code: ERROR_CODES.CONFLICT,
      message: "Dữ liệu đã tồn tại trong hệ thống.",
    });
  }
  if (err?.code === "22P02") {
    return res.status(404).json({
      code: ERROR_CODES.NOT_FOUND,
      message: "Không tìm thấy dữ liệu yêu cầu.",
    });
  }

  console.error("Lỗi máy chủ không mong muốn:", err);
  return res.status(500).json({
    code: ERROR_CODES.INTERNAL_ERROR,
    message: "Máy chủ gặp sự cố. Vui lòng thử lại sau.",
  });
}
