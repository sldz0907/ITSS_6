import { query } from "../db/pool.js";
import { ApiError, ERROR_CODES, isUuid } from "../utils/errors.js";

async function hydratePlan(planRow) {
  const { rows: tasks } = await query(
    `select id, text, due, done, created_at
       from plan_tasks
      where plan_id = $1
      order by created_at asc`,
    [planRow.id]
  );

  // Kiểm tra trạng thái hiện tại của bài viết gốc để giao diện kế hoạch hiển thị an toàn nếu bài đã bị xóa hoặc ẩn
  const { rows: savedRows } = await query(
    `select psp.id, psp.post_id, psp.title, psp.topic_id, psp.source_name, psp.source_url, psp.personal_note, psp.saved_at,
            p.title as live_title, p.source_name as live_source_name, p.source_url as live_source_url,
            p.deleted_at as post_deleted_at, p.is_hidden as post_is_hidden
       from plan_saved_posts psp
       left join posts p on p.id = psp.post_id
      where psp.plan_id = $1
      order by psp.saved_at desc`,
    [planRow.id]
  );

  const saved_posts = savedRows.map(row => {
    let post_status = "OK";
    if (!row.live_title && row.post_deleted_at === undefined) {
      post_status = "NOT_FOUND";
    } else if (row.post_deleted_at !== null) {
      post_status = "DELETED";
    } else if (row.post_is_hidden) {
      post_status = "HIDDEN";
    }

    return {
      post_id: String(row.post_id),
      title: row.live_title || row.title || "Bài viết cộng đồng",
      topic_id: row.topic_id || "",
      source_name: row.live_source_name || row.source_name || null,
      source_url: row.live_source_url || row.source_url || null,
      personal_note: row.personal_note || "",
      post_status,
      saved_at: row.saved_at,
    };
  });

  return {
    id: String(planRow.id),
    owner_id: String(planRow.owner_id),
    topic_id: String(planRow.topic_id || ""),
    topicId: String(planRow.topic_id || ""),
    title: String(planRow.title || ""),
    name: String(planRow.title || ""),
    goal: String(planRow.goal || ""),
    tasks: tasks.map(t => ({
      id: String(t.id),
      text: t.text,
      due: t.due || "",
      done: Boolean(t.done),
    })),
    saved_posts,
    created_at: planRow.created_at,
    updated_at: planRow.updated_at,
  };
}

// Khóa quyền riêng tư: chỉ chủ sở hữu mới được đọc hoặc thao tác trên kế hoạch
async function requireOwnedPlan(planId, userId) {
  if (!isUuid(planId)) {
    throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy kế hoạch học tập.");
  }
  const { rows } = await query("select * from plans where id = $1", [planId]);
  const plan = rows[0];
  if (!plan) {
    throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy kế hoạch học tập.");
  }
  if (String(plan.owner_id) !== userId) {
    throw new ApiError(
      403,
      ERROR_CODES.FORBIDDEN,
      "Bạn không có quyền truy cập kế hoạch học tập của người khác."
    );
  }
  return plan;
}

export async function listMyPlans(req, res, next) {
  try {
    const { rows } = await query(
      "select * from plans where owner_id = $1 order by updated_at desc",
      [req.user.id]
    );
    const plans = await Promise.all(rows.map(hydratePlan));
    return res.json({ plans });
  } catch (err) {
    return next(err);
  }
}

export async function getPlanById(req, res, next) {
  try {
    const plan = await requireOwnedPlan(req.params.id, req.user.id);
    return res.json({ plan: await hydratePlan(plan) });
  } catch (err) {
    return next(err);
  }
}

export async function createPlan(req, res, next) {
  try {
    const title = String(req.body?.title || req.body?.name || "").trim();
    const topicId = String(req.body?.topicId || req.body?.topic_id || "").trim();
    const goal = String(req.body?.goal || "").trim();
    const fieldErrors = {};

    if (!title) fieldErrors.title = "Vui lòng nhập tên kế hoạch.";
    if (!topicId) fieldErrors.topicId = "Vui lòng chọn một môn học cho kế hoạch.";
    if (Object.keys(fieldErrors).length > 0) {
      throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, Object.values(fieldErrors)[0], fieldErrors);
    }

    const { rows: topicRows } = await query("select id from topics where id = $1", [topicId]);
    if (topicRows.length === 0) {
      throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, "Môn học đã chọn không tồn tại.");
    }

    const { rows } = await query(
      `insert into plans (owner_id, topic_id, title, goal)
       values ($1, $2, $3, $4)
       returning *`,
      [req.user.id, topicId, title, goal]
    );

    return res.status(201).json({ plan: await hydratePlan(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

export async function updatePlan(req, res, next) {
  try {
    await requireOwnedPlan(req.params.id, req.user.id);
    const title = String(req.body?.title || req.body?.name || "").trim();
    const topicId = String(req.body?.topicId || req.body?.topic_id || "").trim();
    const goal = String(req.body?.goal || "").trim();

    if (!title || !topicId) {
      throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, "Vui lòng nhập tên kế hoạch và chọn môn học.");
    }

    const { rows: topicRows } = await query("select id from topics where id = $1", [topicId]);
    if (topicRows.length === 0) {
      throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, "Môn học đã chọn không tồn tại.");
    }

    const { rows } = await query(
      `update plans
          set title = $1,
              topic_id = $2,
              goal = $3,
              updated_at = now()
        where id = $4
        returning *`,
      [title, topicId, goal, req.params.id]
    );

    return res.json({ plan: await hydratePlan(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

export async function deletePlan(req, res, next) {
  try {
    const plan = await requireOwnedPlan(req.params.id, req.user.id);
    await query("delete from plans where id = $1", [plan.id]);
    return res.json({ id: plan.id });
  } catch (err) {
    return next(err);
  }
}

export async function addTask(req, res, next) {
  try {
    const plan = await requireOwnedPlan(req.params.id, req.user.id);
    const text = String(req.body?.text || "").trim();
    const due = String(req.body?.due || "").trim();
    if (!text) {
      throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, "Vui lòng nhập nội dung đầu việc.");
    }

    await query(
      "insert into plan_tasks (plan_id, text, due, done) values ($1, $2, $3, false)",
      [plan.id, text, due]
    );
    const { rows } = await query(
      "update plans set updated_at = now() where id = $1 returning *",
      [plan.id]
    );
    return res.status(201).json({ plan: await hydratePlan(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

export async function updateTask(req, res, next) {
  try {
    const plan = await requireOwnedPlan(req.params.id, req.user.id);
    const taskId = String(req.params.taskId || "");
    if (!isUuid(taskId)) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy đầu việc.");
    }

    const { rows: existing } = await query(
      "select * from plan_tasks where id = $1 and plan_id = $2",
      [taskId, plan.id]
    );
    if (existing.length === 0) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy đầu việc cần cập nhật.");
    }

    const current = existing[0];
    const nextText = req.body?.text !== undefined ? String(req.body.text).trim() : current.text;
    if (!nextText) {
      throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, "Nội dung đầu việc không được để trống.");
    }
    const nextDue = req.body?.due !== undefined ? String(req.body.due || "") : current.due;
    const nextDone = req.body?.done !== undefined ? Boolean(req.body.done) : current.done;

    await query(
      "update plan_tasks set text = $1, due = $2, done = $3 where id = $4",
      [nextText, nextDue, nextDone, taskId]
    );
    const { rows } = await query(
      "update plans set updated_at = now() where id = $1 returning *",
      [plan.id]
    );
    return res.json({ plan: await hydratePlan(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

export async function removeTask(req, res, next) {
  try {
    const plan = await requireOwnedPlan(req.params.id, req.user.id);
    const taskId = String(req.params.taskId || "");
    if (!isUuid(taskId)) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy đầu việc.");
    }

    await query("delete from plan_tasks where id = $1 and plan_id = $2", [taskId, plan.id]);
    const { rows } = await query(
      "update plans set updated_at = now() where id = $1 returning *",
      [plan.id]
    );
    return res.json({ plan: await hydratePlan(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

export async function savePostToPlan(req, res, next) {
  try {
    const plan = await requireOwnedPlan(req.params.id, req.user.id);
    const postId = String(req.body?.postId || req.body?.post_id || "");
    if (!isUuid(postId)) {
      throw new ApiError(400, ERROR_CODES.VALIDATION_ERROR, "Bài viết không hợp lệ.");
    }

    const { rows: postRows } = await query(
      "select id, title, topic_id, source_name, source_url, deleted_at, is_hidden from posts where id = $1",
      [postId]
    );
    const targetPost = postRows[0];
    if (!targetPost || targetPost.deleted_at !== null || targetPost.is_hidden) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Bài viết không còn khả dụng để lưu.");
    }

    const { rows: dup } = await query(
      "select id from plan_saved_posts where plan_id = $1 and post_id = $2",
      [plan.id, postId]
    );
    if (dup.length > 0) {
      throw new ApiError(409, ERROR_CODES.CONFLICT, "Bài viết này đã có trong kế hoạch học tập.");
    }

    const personalNote = String(req.body?.personalNote || req.body?.personal_note || "").trim();

    await query(
      `insert into plan_saved_posts (plan_id, post_id, title, topic_id, source_name, source_url, personal_note)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [
        plan.id,
        targetPost.id,
        targetPost.title || "Bài viết cộng đồng",
        targetPost.topic_id || "",
        targetPost.source_name || null,
        targetPost.source_url || null,
        personalNote,
      ]
    );

    const { rows } = await query(
      "update plans set updated_at = now() where id = $1 returning *",
      [plan.id]
    );
    return res.status(201).json({ plan: await hydratePlan(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

export async function updateSavedPostNote(req, res, next) {
  try {
    const plan = await requireOwnedPlan(req.params.id, req.user.id);
    const postId = String(req.params.postId || "");
    if (!isUuid(postId)) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bài viết đã lưu.");
    }

    const personalNote = String(req.body?.personalNote ?? req.body?.personal_note ?? "").trim();
    await query(
      "update plan_saved_posts set personal_note = $1 where plan_id = $2 and post_id = $3",
      [personalNote, plan.id, postId]
    );

    const { rows } = await query(
      "update plans set updated_at = now() where id = $1 returning *",
      [plan.id]
    );
    return res.json({ plan: await hydratePlan(rows[0]) });
  } catch (err) {
    return next(err);
  }
}

export async function removeSavedPost(req, res, next) {
  try {
    const plan = await requireOwnedPlan(req.params.id, req.user.id);
    const postId = String(req.params.postId || "");
    if (!isUuid(postId)) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Không tìm thấy bài viết đã lưu.");
    }

    await query(
      "delete from plan_saved_posts where plan_id = $1 and post_id = $2",
      [plan.id, postId]
    );
    const { rows } = await query(
      "update plans set updated_at = now() where id = $1 returning *",
      [plan.id]
    );
    return res.json({ plan: await hydratePlan(rows[0]) });
  } catch (err) {
    return next(err);
  }
}
