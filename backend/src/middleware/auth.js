import jwt from "jsonwebtoken";
import { query } from "../db/pool.js";
import { ApiError, ERROR_CODES, toPublicUser } from "../utils/errors.js";

const DEFAULT_JWT_SECRET = "cung-hoc-dev-jwt-secret-change-in-production";

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production" && (!secret || secret.length < 32 || secret === DEFAULT_JWT_SECRET)) {
    throw new Error("Production cần JWT_SECRET riêng có ít nhất 32 ký tự.");
  }
  return secret || DEFAULT_JWT_SECRET;
}

export function signUserToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role },
    getJwtSecret(),
    { expiresIn: "7d" }
  );
}

// Đọc token nếu có để phục vụ các route công khai nhưng có cá nhân hóa (như bảng tin theo môn)
export async function optionalAuth(req, _res, next) {
  try {
    const header = String(req.headers.authorization || "");
    if (!header.startsWith("Bearer ")) {
      req.user = null;
      return next();
    }
    const token = header.slice(7).trim();
    if (!token) {
      req.user = null;
      return next();
    }
    const payload = jwt.verify(token, getJwtSecret());
    const { rows } = await query(
      `select id, email, display_name, role, initials, color
         from users
        where id = $1`,
      [payload.sub]
    );
    req.user = rows[0] ? toPublicUser(rows[0]) : null;
  } catch {
    req.user = null;
  }
  return next();
}

export async function requireAuth(req, res, next) {
  await optionalAuth(req, res, () => {});
  if (!req.user) {
    return next(
      new ApiError(
        401,
        ERROR_CODES.UNAUTHORIZED,
        "Bạn cần đăng nhập để thực hiện thao tác này."
      )
    );
  }
  return next();
}

export function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(
      new ApiError(
        401,
        ERROR_CODES.UNAUTHORIZED,
        "Bạn cần đăng nhập để thực hiện thao tác này."
      )
    );
  }
  if (req.user.role !== "admin") {
    return next(
      new ApiError(
        403,
        ERROR_CODES.FORBIDDEN,
        "Chỉ tài khoản quản lý mới có quyền truy cập chức năng này."
      )
    );
  }
  return next();
}
