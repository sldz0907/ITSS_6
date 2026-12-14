import { query } from "../db/pool.js";
import { ApiError, ERROR_CODES, isUuid } from "../utils/errors.js";

export async function reportPost(req, res, next) {
  try {
    const postId = String(req.params.postId || "");
    if (!isUuid(postId)) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bài viết.");
    }

    const reason = String(req.body?.reason || "").trim();
    const details = String(req.body?.details || "").trim();
    if (!reason) {
      throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, "Vui lòng chọn lý do báo cáo.");
    }

    const { rows: postRows } = await query(
      "select id, deleted_at, is_hidden from posts where id = $1",
      [postId]
    );
    const target = postRows[0];
    if (!target || target.deleted_at !== null) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Bài viết không còn khả dụng để báo cáo.");
    }

    const { rows: dup } = await query(
      "select id from post_reports where post_id = $1 and reporter_id = $2",
      [postId, req.user.id]
    );
    if (dup.length > 0) {
      throw new ApiError(409, ERROR_CODES.CONFLICT, "Bạn đã báo cáo bài viết này trước đó.");
    }

    const { rows } = await query(
      `insert into post_reports (post_id, reporter_id, reason, details)
       values ($1, $2, $3, $4)
       returning *`,
      [postId, req.user.id, reason, details]
    );

    return res.status(201).json({ report: rows[0] });
  } catch (err) {
    return next(err);
  }
}

export async function listReportedPosts(_req, res, next) {
  try {
    const { rows } = await query(
      `select r.id as report_id, r.post_id, r.reporter_id, r.reason, r.details, r.status, r.created_at as report_created_at,
              rep.display_name as reporter_name,
              p.title, p.content, p.topic_id, p.is_hidden, p.deleted_at, p.created_at as post_created_at,
              au.display_name as author_name
         from post_reports r
         join users rep on rep.id = r.reporter_id
         join posts p on p.id = r.post_id
         join users au on au.id = p.author_id
        where p.deleted_at is null
        order by p.is_hidden asc, r.created_at desc`
    );

    const grouped = new Map();
    for (const row of rows) {
      const key = String(row.post_id);
      if (!grouped.has(key)) {
        grouped.set(key, {
          post: {
            id: key,
            title: row.title || "",
            content: row.content || "",
            topic_id: row.topic_id,
            author_name: row.author_name || "Thành viên",
            is_hidden: Boolean(row.is_hidden),
            created_at: row.post_created_at,
          },
          reports: [],
          reportCount: 0,
        });
      }
      const entry = grouped.get(key);
      entry.reports.push({
        id: String(row.report_id),
        reporter_id: String(row.reporter_id),
        reporter_name: row.reporter_name || "Thành viên",
        reason: row.reason,
        details: row.details || "",
        status: row.status,
        created_at: row.report_created_at,
      });
      entry.reportCount = entry.reports.length;
    }

    return res.json({ items: [...grouped.values()] });
  } catch (err) {
    return next(err);
  }
}

export async function setPostVisibility(req, res, next) {
  try {
    const postId = String(req.params.postId || "");
    if (!isUuid(postId)) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bài viết.");
    }

    const isHidden = Boolean(req.body?.isHidden);
    const { rows } = await query(
      `update posts
          set is_hidden = $1,
              updated_at = now()
        where id = $2 and deleted_at is null
        returning id, title, content, topic_id, is_hidden, created_at, updated_at`,
      [isHidden, postId]
    );

    if (rows.length === 0) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bài viết cần kiểm duyệt.");
    }

    await query(
      "update post_reports set status = $1 where post_id = $2",
      [isHidden ? "resolved" : "open", postId]
    );

    return res.json({ post: rows[0] });
  } catch (err) {
    return next(err);
  }
}
