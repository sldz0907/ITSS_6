import { query } from "../db/pool.js";
import { ApiError, ERROR_CODES, isUuid, safeHttpsUrl } from "../utils/errors.js";

const POST_KINDS = ["Câu hỏi", "Chia sẻ", "Tài liệu"];

function formatPostRow(row) {
  if (!row) return null;
  const attachment = row.attachment?.url
    ? row.attachment
    : row.source_url
      ? {
          name: row.source_name || "Tài liệu tham khảo",
          url: row.source_url,
          source: row.source_name || "",
        }
      : null;

  return {
    id: String(row.id),
    author_id: String(row.author_id),
    author_name: String(row.author_name || "Thành viên"),
    author: {
      id: String(row.author_id),
      name: String(row.author_name || "Thành viên"),
      initials: String(row.author_initials || "TV"),
      color: String(row.author_color || "blue"),
      role: row.author_role || "student",
    },
    topic_id: String(row.topic_id),
    topic_name: String(row.topic_name || ""),
    topic_short: String(row.topic_short || ""),
    course_code: String(row.course_code || ""),
    kind: row.kind || "Câu hỏi",
    academic_year: String(row.academic_year || "2025-2026"),
    title: row.title || "",
    content: row.content || "",
    source_name: row.source_name || attachment?.source || null,
    source_url: row.source_url || attachment?.url || null,
    attachment,
    like_count: Number(row.like_count || 0),
    liked_by_me: Boolean(row.liked_by_me),
    liked_by_users: Array.isArray(row.liked_by_users) ? row.liked_by_users : [],
    comment_count: Number(row.comment_count || 0),
    has_accepted_answer: Boolean(row.has_accepted_answer),
    is_hidden: Boolean(row.is_hidden),
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    updated_at: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
    deleted_at: row.deleted_at instanceof Date ? row.deleted_at.toISOString() : row.deleted_at,
  };
}

function validatePostPayload(body = {}) {
  const fieldErrors = {};
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const content = typeof body.content === "string" ? body.content.trim() : "";
  const topicId = String(body.topicId || body.topic_id || "").trim();
  const kind = POST_KINDS.includes(body.kind) ? body.kind : "Câu hỏi";
  const rawYear = String(body.academicYear || body.academic_year || "2025-2026").trim();
  const academicYear = /^\d{4}-\d{4}$/.test(rawYear) ? rawYear : "2025-2026";

  if (!content) {
    fieldErrors.content = "Vui lòng nhập nội dung bài viết.";
  }
  if (!topicId) {
    fieldErrors.topicId = "Vui lòng chọn một môn học cho bài viết.";
  }

  const rawUrl = String(body.attachment?.url || body.sourceUrl || "").trim();
  const rawSource = String(
    body.attachment?.source || body.sourceName || body.attachment?.name || ""
  ).trim();
  let cleanUrl = null;

  if (rawUrl) {
    cleanUrl = safeHttpsUrl(rawUrl);
    if (!cleanUrl) {
      fieldErrors.attachment = "Liên kết tài liệu chỉ chấp nhận định dạng https://.";
    } else if (!rawSource) {
      fieldErrors.attachment = "Vui lòng ghi rõ tên nguồn tài liệu.";
    }
  } else if (kind === "Tài liệu") {
    fieldErrors.attachment = "Bài chia sẻ tài liệu cần kèm liên kết https:// và tên nguồn.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, Object.values(fieldErrors)[0], fieldErrors);
  }

  const attachment = cleanUrl
    ? {
        name: String(body.attachment?.name || rawSource).trim(),
        url: cleanUrl,
        source: rawSource,
      }
    : null;

  return { title, content, topicId, kind, academicYear, attachment };
}

export async function getSimilarPosts(req, res, next) {
  try {
    const rawQ = String(req.query.q || "").trim();
    const topicId = String(req.query.topicId || "").trim();
    if (rawQ.length < 3) {
      return res.json({ items: [] });
    }

    const words = rawQ
      .split(/\s+/)
      .map(w => w.trim())
      .filter(w => w.length >= 2)
      .slice(0, 5);

    if (words.length === 0) {
      return res.json({ items: [] });
    }

    const params = [];
    const wordClauses = words.map(w => {
      params.push(`%${w}%`);
      return `(p.title ilike $${params.length} or p.content ilike $${params.length})`;
    });

    let topicBoost = "0";
    if (topicId) {
      params.push(topicId);
      topicBoost = `case when p.topic_id = $${params.length} then 1 else 0 end`;
    }

    const { rows } = await query(
      `select p.id, p.title, p.kind, p.topic_id, p.academic_year, p.created_at,
              t.name as topic_name, t.short as topic_short, t.course_code,
              (select count(*)::int from comments c where c.post_id = p.id and c.deleted_at is null) as comment_count,
              exists(select 1 from comments c where c.post_id = p.id and c.deleted_at is null and c.is_accepted = true) as has_accepted_answer
         from posts p
         join topics t on t.id = p.topic_id
        where p.deleted_at is null
          and p.is_hidden = false
          and (${wordClauses.join(" or ")})
        order by ${topicBoost} desc, p.created_at desc
        limit 5`,
      params
    );

    return res.json({ items: rows });
  } catch (err) {
    return next(err);
  }
}

export async function listPosts(req, res, next) {
  try {
    const tab = String(req.query.tab || "all").trim();
    const topicId = String(req.query.topicId || "").trim();
    const academicYear = String(req.query.academicYear || "").trim();
    const courseCode = String(req.query.courseCode || "").trim();
    const keyword = String(req.query.q || "").trim();
    const hasSource = req.query.hasSource === "true" || tab === "resources";
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.max(1, Math.min(50, Number(req.query.pageSize) || 5));
    const cursor = String(req.query.cursor || "").trim();

    const where = ["p.deleted_at is null", "p.is_hidden = false"];
    const params = [];

    if (topicId) {
      params.push(topicId);
      where.push(`p.topic_id = $${params.length}`);
    }

    if (academicYear) {
      params.push(academicYear);
      where.push(`p.academic_year = $${params.length}`);
    }

    if (courseCode) {
      params.push(courseCode);
      where.push(`(t.course_code ilike $${params.length} or t.short ilike $${params.length})`);
    }

    if (tab === "for-you" && !topicId && !keyword) {
      if (req.user?.id) {
        const { rows: followRows } = await query(
          "select topic_id from topic_follows where user_id = $1",
          [req.user.id]
        );
        const followedIds = followRows.map(r => r.topic_id);
        if (followedIds.length > 0) {
          params.push(followedIds);
          where.push(`p.topic_id = any($${params.length}::text[])`);
        }
      }
    }

    if (tab === "mine") {
      if (!req.user?.id) {
        return res.json({ items: [], total: 0, page, pageSize, hasMore: false, nextCursor: null });
      }
      params.push(req.user.id);
      where.push(`p.author_id = $${params.length}`);
    }

    if (tab === "saved") {
      if (!req.user?.id) {
        return res.json({ items: [], total: 0, page, pageSize, hasMore: false, nextCursor: null });
      }
      params.push(req.user.id);
      where.push(
        `exists (
          select 1 from plan_saved_posts psp
          join plans pl on pl.id = psp.plan_id
          where psp.post_id = p.id and pl.owner_id = $${params.length}
        )`
      );
    }

    if (hasSource) {
      where.push("p.source_url is not null");
    }

    if (keyword) {
      params.push(`%${keyword}%`);
      where.push(`(p.title ilike $${params.length} or p.content ilike $${params.length} or t.name ilike $${params.length} or t.short ilike $${params.length} or t.course_code ilike $${params.length} or p.academic_year ilike $${params.length})`);
    }

    const baseWhere = where.join(" and ");
    const countResult = await query(
      `select count(*)::int as total from posts p join topics t on t.id = p.topic_id where ${baseWhere}`,
      params
    );
    const total = countResult.rows[0]?.total || 0;

    const listParams = [...params];
    let paginationSql = "";
    const listWhere = [...where];

    if (cursor && cursor.includes("|")) {
      const [cursorTime, cursorId] = cursor.split("|");
      if (isUuid(cursorId)) {
        listParams.push(cursorTime, cursorId);
        const tIdx = listParams.length - 1;
        const idIdx = listParams.length;
        listWhere.push(`(p.created_at < $${tIdx}::timestamptz or (p.created_at = $${tIdx}::timestamptz and p.id < $${idIdx}::uuid))`);
      }
      listParams.push(pageSize + 1);
      paginationSql = `limit $${listParams.length}`;
    } else {
      const offset = (page - 1) * pageSize;
      listParams.push(pageSize + 1, offset);
      paginationSql = `limit $${listParams.length - 1} offset $${listParams.length}`;
    }

    const viewerId = req.user?.id || null;
    listParams.push(viewerId);
    const viewerParamIdx = listParams.length;

    const { rows } = await query(
      `select p.*, u.display_name as author_name, u.initials as author_initials,
              u.color as author_color, u.role as author_role,
              t.name as topic_name, t.short as topic_short, t.course_code,
              (select count(*)::int from post_likes pl where pl.post_id = p.id) as like_count,
              case when $${viewerParamIdx}::uuid is not null
                   then exists(select 1 from post_likes pl where pl.post_id = p.id and pl.user_id = $${viewerParamIdx}::uuid)
                   else false end as liked_by_me,
              coalesce(
                (select json_agg(json_build_object('id', u2.id, 'name', u2.display_name, 'initials', u2.initials, 'color', u2.color) order by pl.created_at desc)
                   from post_likes pl join users u2 on u2.id = pl.user_id where pl.post_id = p.id),
                '[]'::json
              ) as liked_by_users,
              (select count(*)::int from comments c where c.post_id = p.id and c.deleted_at is null) as comment_count,
              exists(select 1 from comments c where c.post_id = p.id and c.deleted_at is null and c.is_accepted = true) as has_accepted_answer
         from posts p
         join users u on u.id = p.author_id
         join topics t on t.id = p.topic_id
        where ${listWhere.join(" and ")}
        order by p.created_at desc, p.id desc
        ${paginationSql}`,
      listParams
    );

    const hasMore = rows.length > pageSize;
    const sliced = hasMore ? rows.slice(0, pageSize) : rows;
    const items = sliced.map(formatPostRow);
    const last = items.length ? items[items.length - 1] : null;
    const nextCursor = hasMore && last ? `${last.created_at}|${last.id}` : null;

    return res.json({ items, total, page, pageSize, hasMore, nextCursor });
  } catch (err) {
    return next(err);
  }
}

export async function getPostById(req, res, next) {
  try {
    const postId = String(req.params.id || "");
    if (!isUuid(postId)) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bài viết.");
    }

    const viewerId = req.user?.id || null;
    const { rows } = await query(
      `select p.*, u.display_name as author_name, u.initials as author_initials,
              u.color as author_color, u.role as author_role,
              t.name as topic_name, t.short as topic_short, t.course_code,
              (select count(*)::int from post_likes pl where pl.post_id = p.id) as like_count,
              case when $2::uuid is not null
                   then exists(select 1 from post_likes pl where pl.post_id = p.id and pl.user_id = $2::uuid)
                   else false end as liked_by_me,
              coalesce(
                (select json_agg(json_build_object('id', u2.id, 'name', u2.display_name, 'initials', u2.initials, 'color', u2.color) order by pl.created_at desc)
                   from post_likes pl join users u2 on u2.id = pl.user_id where pl.post_id = p.id),
                '[]'::json
              ) as liked_by_users,
              (select count(*)::int from comments c where c.post_id = p.id and c.deleted_at is null) as comment_count,
              exists(select 1 from comments c where c.post_id = p.id and c.deleted_at is null and c.is_accepted = true) as has_accepted_answer
         from posts p
         join users u on u.id = p.author_id
         join topics t on t.id = p.topic_id
        where p.id = $1`,
      [postId, viewerId]
    );

    const found = rows[0];
    if (!found) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bài viết.");
    }
    // Không trả nội dung bài viết đã xóa mềm để bảo vệ dữ liệu cũ
    if (found.deleted_at !== null) {
      throw new ApiError(410, ERROR_CODES.DELETED, "Bài viết này đã bị xóa.");
    }
    if (found.is_hidden) {
      throw new ApiError(403, ERROR_CODES.HIDDEN, "Bài viết hiện đã bị quản lý ẩn khỏi cộng đồng.");
    }

    return res.json({ post: formatPostRow(found) });
  } catch (err) {
    return next(err);
  }
}

export async function createPost(req, res, next) {
  try {
    const { title, content, topicId, kind, academicYear, attachment } = validatePostPayload(req.body);
    const { rows: topicRows } = await query("select id, name, short, course_code from topics where id = $1", [topicId]);
    if (topicRows.length === 0) {
      throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, "Môn học đã chọn không tồn tại.", {
        topicId: "Môn học đã chọn không tồn tại.",
      });
    }

    // Luôn lấy author_id từ phiên đăng nhập đã xác thực, bỏ qua giá trị gửi từ client
    const { rows } = await query(
      `insert into posts (author_id, topic_id, kind, academic_year, title, content, source_name, source_url, attachment)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
       returning *`,
      [
        req.user.id,
        topicId,
        kind,
        academicYear,
        title,
        content,
        attachment?.source || null,
        attachment?.url || null,
        attachment ? JSON.stringify(attachment) : null,
      ]
    );

    const created = formatPostRow({
      ...rows[0],
      author_name: req.user.name,
      author_initials: req.user.initials,
      author_color: req.user.color,
      author_role: req.user.role,
      topic_name: topicRows[0].name,
      topic_short: topicRows[0].short,
      course_code: topicRows[0].course_code,
      like_count: 0,
      liked_by_me: false,
      comment_count: 0,
      has_accepted_answer: false,
    });

    return res.status(201).json({ post: created });
  } catch (err) {
    return next(err);
  }
}

export async function updatePost(req, res, next) {
  try {
    const postId = String(req.params.id || "");
    if (!isUuid(postId)) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bài viết.");
    }

    const { rows: existingRows } = await query("select * from posts where id = $1", [postId]);
    const target = existingRows[0];
    if (!target) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bài viết cần chỉnh sửa.");
    }
    if (target.deleted_at !== null) {
      throw new ApiError(410, ERROR_CODES.DELETED, "Bài viết này đã bị xóa nên không thể chỉnh sửa.");
    }
    if (target.is_hidden) {
      throw new ApiError(403, ERROR_CODES.HIDDEN, "Bài viết hiện đang bị ẩn nên không thể chỉnh sửa.");
    }
    if (String(target.author_id) !== req.user.id) {
      throw new ApiError(403, ERROR_CODES.FORBIDDEN, "Bạn không có quyền chỉnh sửa bài viết của người khác.");
    }

    const { title, content, topicId, kind, academicYear, attachment } = validatePostPayload({
      ...req.body,
      kind: req.body?.kind ?? target.kind,
      academicYear: req.body?.academicYear ?? target.academic_year,
      attachment: req.body?.attachment !== undefined ? req.body.attachment : target.attachment,
    });

    const { rows: topicRows } = await query("select id, name, short, course_code from topics where id = $1", [topicId]);
    if (topicRows.length === 0) {
      throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, "Môn học đã chọn không tồn tại.", {
        topicId: "Môn học đã chọn không tồn tại.",
      });
    }

    const { rows } = await query(
      `update posts
          set title = $1,
              content = $2,
              topic_id = $3,
              kind = $4,
              academic_year = $5,
              source_name = $6,
              source_url = $7,
              attachment = $8::jsonb,
              updated_at = now()
        where id = $9
        returning *`,
      [
        title,
        content,
        topicId,
        kind,
        academicYear,
        attachment?.source || null,
        attachment?.url || null,
        attachment ? JSON.stringify(attachment) : null,
        postId,
      ]
    );

    const updated = formatPostRow({
      ...rows[0],
      author_name: req.user.name,
      author_initials: req.user.initials,
      author_color: req.user.color,
      author_role: req.user.role,
      topic_name: topicRows[0].name,
      topic_short: topicRows[0].short,
      course_code: topicRows[0].course_code,
    });

    return res.json({ post: updated });
  } catch (err) {
    return next(err);
  }
}

export async function deletePost(req, res, next) {
  try {
    const postId = String(req.params.id || "");
    if (!isUuid(postId)) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bài viết.");
    }

    const { rows: existingRows } = await query("select * from posts where id = $1", [postId]);
    const target = existingRows[0];
    if (!target) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bài viết cần xóa.");
    }
    if (target.deleted_at !== null) {
      throw new ApiError(410, ERROR_CODES.DELETED, "Bài viết này đã được xóa trước đó.");
    }
    if (String(target.author_id) !== req.user.id) {
      throw new ApiError(403, ERROR_CODES.FORBIDDEN, "Bạn không có quyền xóa bài viết của người khác.");
    }

    // Xóa mềm bằng deleted_at thay vì xóa cứng để các kế hoạch đã lưu nhận biết được trạng thái
    const { rows } = await query(
      `update posts
          set deleted_at = now(),
              updated_at = now()
        where id = $1
        returning id, deleted_at`,
      [postId]
    );

    return res.json({ id: rows[0].id, deleted_at: rows[0].deleted_at });
  } catch (err) {
    return next(err);
  }
}

export async function togglePostLike(req, res, next) {
  try {
    const postId = String(req.params.id || "");
    if (!isUuid(postId)) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bài viết.");
    }

    const { rows: existingPost } = await query(
      "select id, deleted_at, is_hidden from posts where id = $1",
      [postId]
    );
    const target = existingPost[0];
    if (!target || target.deleted_at !== null || target.is_hidden) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Bài viết không khả dụng.");
    }

    const { rows: existingLike } = await query(
      "select 1 from post_likes where post_id = $1 and user_id = $2",
      [postId, req.user.id]
    );

    let liked = false;
    if (existingLike.length > 0) {
      await query("delete from post_likes where post_id = $1 and user_id = $2", [
        postId,
        req.user.id,
      ]);
      liked = false;
    } else {
      await query(
        "insert into post_likes (post_id, user_id) values ($1, $2) on conflict do nothing",
        [postId, req.user.id]
      );
      liked = true;
    }

    const { rows: likerRows } = await query(
      `select u.id, u.display_name as name, u.initials, u.color
         from post_likes pl
         join users u on u.id = pl.user_id
        where pl.post_id = $1
        order by pl.created_at desc`,
      [postId]
    );

    return res.json({
      liked,
      like_count: likerRows.length,
      liked_by_users: likerRows,
    });
  } catch (err) {
    return next(err);
  }
}
