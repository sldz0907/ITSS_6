import { query } from "../db/pool.js";
import { ApiError, ERROR_CODES, isUuid, safeHttpsUrl } from "../utils/errors.js";

function formatCommentRow(row) {
  return {
    id: String(row.id),
    post_id: String(row.post_id),
    author_id: String(row.author_id),
    author_name: String(row.author_name || "Thành viên"),
    author: {
      id: String(row.author_id),
      name: String(row.author_name || "Thành viên"),
      initials: String(row.author_initials || "TV"),
      color: String(row.author_color || "blue"),
      role: row.author_role || "student",
    },
    content: String(row.content || ""),
    source_name: row.source_name || null,
    source_url: row.source_url || null,
    is_accepted: Boolean(row.is_accepted),
    helpful_count: Number(row.helpful_count || 0),
    helpful_by_me: Boolean(row.helpful_by_me),
    helpful_users: Array.isArray(row.helpful_users) ? row.helpful_users : [],
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    deleted_at: row.deleted_at ?? null,
  };
}

export async function listComments(req, res, next) {
  try {
    const postId = String(req.params.postId || "");
    if (!isUuid(postId)) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bài viết.");
    }

    const { rows: postRows } = await query(
      "select id, author_id, title, deleted_at, is_hidden from posts where id = $1",
      [postId]
    );
    const parent = postRows[0];
    if (!parent) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bài viết.");
    }
    if (parent.deleted_at !== null) {
      throw new ApiError(410, ERROR_CODES.DELETED, "Bài viết này đã bị xóa.");
    }
    if (parent.is_hidden) {
      throw new ApiError(403, ERROR_CODES.HIDDEN, "Bài viết hiện đã bị ẩn.");
    }

    const viewerId = req.user?.id || null;
    const { rows } = await query(
      `select c.*, u.display_name as author_name, u.initials as author_initials,
              u.color as author_color, u.role as author_role,
              (select count(*)::int from comment_helpful_votes chv where chv.comment_id = c.id) as helpful_count,
              case when $2::uuid is not null
                   then exists(select 1 from comment_helpful_votes chv where chv.comment_id = c.id and chv.user_id = $2::uuid)
                   else false end as helpful_by_me,
              coalesce(
                (select json_agg(json_build_object('id', u2.id, 'name', u2.display_name, 'initials', u2.initials, 'color', u2.color) order by chv.created_at desc)
                   from comment_helpful_votes chv join users u2 on u2.id = chv.user_id where chv.comment_id = c.id),
                '[]'::json
              ) as helpful_users
         from comments c
         join users u on u.id = c.author_id
        where c.post_id = $1 and c.deleted_at is null
        order by c.is_accepted desc, helpful_count desc, c.created_at asc`,
      [postId, viewerId]
    );

    return res.json({ comments: rows.map(formatCommentRow) });
  } catch (err) {
    return next(err);
  }
}

export async function createComment(req, res, next) {
  try {
    const postId = String(req.params.postId || "");
    if (!isUuid(postId)) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bài viết.");
    }

    const { rows: postRows } = await query(
      "select id, author_id, title, deleted_at, is_hidden from posts where id = $1",
      [postId]
    );
    const parent = postRows[0];
    if (!parent) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bài viết.");
    }
    if (parent.deleted_at !== null) {
      throw new ApiError(410, ERROR_CODES.DELETED, "Bài viết đã bị xóa nên không thể bình luận.");
    }
    if (parent.is_hidden) {
      throw new ApiError(403, ERROR_CODES.HIDDEN, "Bài viết hiện đã bị ẩn nên không thể bình luận.");
    }

    const content = String(req.body?.content || "").trim();
    const rawUrl = String(req.body?.sourceUrl || "").trim();
    const rawSourceName = String(req.body?.sourceName || "").trim();
    const fieldErrors = {};

    if (!content) {
      fieldErrors.content = "Vui lòng nhập nội dung câu trả lời hoặc bình luận.";
    }
    let cleanUrl = null;
    if (rawUrl) {
      cleanUrl = safeHttpsUrl(rawUrl);
      if (!cleanUrl) {
        fieldErrors.sourceUrl = "Liên kết tài liệu chỉ chấp nhận định dạng https://.";
      } else if (!rawSourceName) {
        fieldErrors.sourceName = "Vui lòng ghi tên nguồn tài liệu.";
      }
    } else if (rawSourceName) {
      fieldErrors.sourceUrl = "Vui lòng nhập liên kết https:// đi kèm tên nguồn.";
    }

    if (Object.keys(fieldErrors).length > 0) {
      throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, Object.values(fieldErrors)[0], fieldErrors);
    }

    const { rows } = await query(
      `insert into comments (post_id, author_id, content, source_name, source_url)
       values ($1, $2, $3, $4, $5)
       returning *`,
      [postId, req.user.id, content, cleanUrl ? rawSourceName : null, cleanUrl]
    );

    const created = formatCommentRow({
      ...rows[0],
      author_name: req.user.name,
      author_initials: req.user.initials,
      author_color: req.user.color,
      author_role: req.user.role,
      helpful_count: 0,
      helpful_by_me: false,
    });

    if (String(parent.author_id) !== req.user.id) {
      const snippet = (parent.title || "bài viết của bạn").slice(0, 60);
      await query(
        `insert into notifications (user_id, actor_id, post_id, comment_id, type, message)
         values ($1, $2, $3, $4, 'reply', $5)`,
        [
          parent.author_id,
          req.user.id,
          postId,
          rows[0].id,
          `${req.user.name} đã trả lời trong "${snippet}"`,
        ]
      );
    }

    return res.status(201).json({ comment: created });
  } catch (err) {
    return next(err);
  }
}

export async function deleteComment(req, res, next) {
  try {
    const commentId = String(req.params.id || "");
    if (!isUuid(commentId)) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bình luận.");
    }

    const { rows: existing } = await query("select * from comments where id = $1", [commentId]);
    const target = existing[0];
    if (!target || target.deleted_at !== null) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bình luận cần xóa.");
    }
    if (String(target.author_id) !== req.user.id) {
      throw new ApiError(403, ERROR_CODES.FORBIDDEN, "Bạn không có quyền xóa bình luận của người khác.");
    }

    const { rows } = await query(
      "update comments set deleted_at = now() where id = $1 returning id, deleted_at",
      [commentId]
    );

    return res.json({ id: rows[0].id, deleted_at: rows[0].deleted_at });
  } catch (err) {
    return next(err);
  }
}

export async function toggleAcceptComment(req, res, next) {
  try {
    const commentId = String(req.params.id || "");
    if (!isUuid(commentId)) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy câu trả lời.");
    }

    const { rows: existing } = await query(
      `select c.*, p.author_id as post_author_id, p.title as post_title
         from comments c
         join posts p on p.id = c.post_id
        where c.id = $1 and c.deleted_at is null`,
      [commentId]
    );
    const target = existing[0];
    if (!target) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy câu trả lời.");
    }

    if (String(target.post_author_id) !== req.user.id && req.user.role !== "admin") {
      throw new ApiError(403, ERROR_CODES.FORBIDDEN, "Chỉ tác giả bài viết mới có thể đánh dấu câu trả lời đúng/hữu ích.");
    }

    const nextAccepted = !Boolean(target.is_accepted);
    await query("update comments set is_accepted = $1 where id = $2", [nextAccepted, commentId]);

    if (nextAccepted && String(target.author_id) !== req.user.id) {
      const snippet = (target.post_title || "bài viết").slice(0, 60);
      await query(
        `insert into notifications (user_id, actor_id, post_id, comment_id, type, message)
         values ($1, $2, $3, $4, 'accepted', $5)`,
        [
          target.author_id,
          req.user.id,
          target.post_id,
          commentId,
          `${req.user.name} đã đánh dấu câu trả lời của bạn là hữu ích nhất trong "${snippet}"`,
        ]
      );
    }

    return res.json({ id: commentId, is_accepted: nextAccepted });
  } catch (err) {
    return next(err);
  }
}

export async function toggleHelpfulComment(req, res, next) {
  try {
    const commentId = String(req.params.id || "");
    if (!isUuid(commentId)) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy câu trả lời.");
    }

    const { rows: existing } = await query(
      "select id from comments where id = $1 and deleted_at is null",
      [commentId]
    );
    if (existing.length === 0) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy câu trả lời.");
    }

    const { rows: voted } = await query(
      "select 1 from comment_helpful_votes where comment_id = $1 and user_id = $2",
      [commentId, req.user.id]
    );

    let helpful = false;
    if (voted.length > 0) {
      await query(
        "delete from comment_helpful_votes where comment_id = $1 and user_id = $2",
        [commentId, req.user.id]
      );
      helpful = false;
    } else {
      await query(
        "insert into comment_helpful_votes (comment_id, user_id) values ($1, $2) on conflict do nothing",
        [commentId, req.user.id]
      );
      helpful = true;
    }

    const { rows: voterRows } = await query(
      `select u.id, u.display_name as name, u.initials, u.color
         from comment_helpful_votes chv
         join users u on u.id = chv.user_id
        where chv.comment_id = $1
        order by chv.created_at desc`,
      [commentId]
    );

    return res.json({
      id: commentId,
      helpful,
      helpful_count: voterRows.length,
      helpful_users: voterRows,
    });
  } catch (err) {
    return next(err);
  }
}
