import bcrypt from "bcryptjs";
import { query } from "../db/pool.js";
import { signUserToken } from "../middleware/auth.js";
import { ApiError, ERROR_CODES, makeInitials, toPublicUser } from "../utils/errors.js";

const AVATAR_COLORS = ["blue", "green", "orange", "purple", "pink"];

export async function register(req, res, next) {
  try {
    const displayName = String(req.body?.displayName || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const fieldErrors = {};

    if (displayName.length < 2) {
      fieldErrors.displayName = "Tên hiển thị cần ít nhất 2 ký tự.";
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      fieldErrors.email = "Vui lòng nhập địa chỉ email hợp lệ.";
    }
    if (password.length < 6) {
      fieldErrors.password = "Mật khẩu cần tối thiểu 6 ký tự.";
    }

    if (Object.keys(fieldErrors).length > 0) {
      throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, Object.values(fieldErrors)[0], fieldErrors);
    }

    const existing = await query("select id from users where email = $1", [email]);
    if (existing.rows.length > 0) {
      throw new ApiError(409, ERROR_CODES.CONFLICT, "Email này đã được đăng ký.", {
        email: "Email đã tồn tại.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const initials = makeInitials(displayName);
    const color = AVATAR_COLORS[displayName.length % AVATAR_COLORS.length];

    // Tài khoản tự đăng ký luôn mang vai trò sinh viên để đảm bảo an toàn phân quyền
    const { rows } = await query(
      `insert into users (email, password_hash, display_name, role, initials, color)
       values ($1, $2, $3, 'student', $4, $5)
       returning id, email, display_name, role, initials, color`,
      [email, passwordHash, displayName, initials, color]
    );

    const user = toPublicUser(rows[0]);
    const token = signUserToken(user);
    return res.status(201).json({ user, token });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const fieldErrors = {};

    if (!email) fieldErrors.email = "Vui lòng nhập email.";
    if (!password) fieldErrors.password = "Vui lòng nhập mật khẩu.";
    if (Object.keys(fieldErrors).length > 0) {
      throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, Object.values(fieldErrors)[0], fieldErrors);
    }

    const { rows } = await query(
      `select id, email, password_hash, display_name, role, initials, color
         from users
        where email = $1`,
      [email]
    );
    const found = rows[0];
    if (!found || !(await bcrypt.compare(password, found.password_hash))) {
      throw new ApiError(401, ERROR_CODES.UNAUTHORIZED, "Email hoặc mật khẩu chưa đúng.");
    }

    const user = toPublicUser(found);
    const token = signUserToken(user);
    return res.json({ user, token });
  } catch (err) {
    return next(err);
  }
}

export async function me(req, res) {
  return res.json({ user: req.user });
}

export async function logout(_req, res) {
  return res.json({ ok: true });
}
