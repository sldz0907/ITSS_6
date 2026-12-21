import "dotenv/config";
import cors from "cors";
import express from "express";
import { ensureSchema } from "./db/ensureSchema.js";
import { query } from "./db/pool.js";
import { getJwtSecret } from "./middleware/auth.js";
import { errorHandler } from "./middleware/errorHandler.js";
import authRoutes from "./routes/authRoutes.js";
import commentRoutes from "./routes/commentRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import planRoutes from "./routes/planRoutes.js";
import postRoutes from "./routes/postRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import topicRoutes from "./routes/topicRoutes.js";
import { ApiError, ERROR_CODES } from "./utils/errors.js";

function parseAllowedOrigins() {
  const raw = process.env.FRONTEND_URL || "http://localhost:5173";
  return raw
    .split(",")
    .map(item => item.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

export function createApp() {
  const app = express();
  const allowedOrigins = parseAllowedOrigins();

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = String(origin).trim().replace(/\/+$/, "");
        if (allowedOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(
          new ApiError(403, ERROR_CODES.FORBIDDEN, "Nguồn truy cập không được phép bởi CORS.")
        );
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));

  // Kiểm tra kết nối thực tế tới PostgreSQL để xác nhận backend đã thông Supabase
  app.get("/api/health", async (_req, res) => {
    try {
      await query("SELECT 1");
      return res.json({ status: "ok", db: "connected" });
    } catch (err) {
      return res.status(500).json({
        status: "error",
        db: "disconnected",
        message: "Chưa kết nối được tới cơ sở dữ liệu PostgreSQL.",
        detail: err?.code || err?.message || "UNKNOWN",
      });
    }
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/topics", topicRoutes);
  app.use("/api/posts", postRoutes);
  app.use("/api", commentRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/plans", planRoutes);
  app.use("/api", reportRoutes);

  app.use((_req, _res, next) => {
    next(new ApiError(404, ERROR_CODES.NOT_FOUND, "Đường dẫn API không tồn tại."));
  });

  app.use(errorHandler);
  return app;
}

const isMainModule =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replaceAll("\\", "/").split("/").pop());

if (isMainModule) {
  getJwtSecret();
  const port = Number(process.env.PORT) || 4000;
  const app = createApp();
  ensureSchema()
    .then(() => {
      console.log("Đã đồng bộ schema PostgreSQL thành công.");
    })
    .catch(err => {
      console.error("Cảnh báo: không thể tự đồng bộ schema lúc khởi động:", err?.message || err);
    })
    .finally(() => {
      app.listen(port, () => {
        console.log(`Backend Cùng Học A đang chạy tại http://localhost:${port}`);
      });
    });
}
