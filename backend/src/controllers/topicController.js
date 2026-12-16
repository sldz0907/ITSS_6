import { query } from "../db/pool.js";
import { ApiError, ERROR_CODES } from "../utils/errors.js";

export async function listTopics(req, res, next) {
  try {
    const { rows: topics } = await query(
      `select t.id, t.name, t.short, t.course_code, t.color, t.description,
              count(p.id)::int as post_count
         from topics t
         left join posts p
           on p.topic_id = t.id
          and p.deleted_at is null
          and p.is_hidden = false
        group by t.id
        order by t.name asc`
    );

    let followedTopicIds = [];
    if (req.user?.id) {
      const { rows: follows } = await query(
        "select topic_id from topic_follows where user_id = $1",
        [req.user.id]
      );
      followedTopicIds = follows.map(row => row.topic_id);
    }

    return res.json({ topics, followedTopicIds });
  } catch (err) {
    return next(err);
  }
}

export async function followTopic(req, res, next) {
  try {
    const topicId = String(req.params.topicId || "").trim();
    const { rows: topicRows } = await query("select id from topics where id = $1", [topicId]);
    if (topicRows.length === 0) {
      throw new ApiError(404, ERROR_CODES.NOT_FOUND, "Môn học không tồn tại.");
    }

    await query(
      `insert into topic_follows (user_id, topic_id)
       values ($1, $2)
       on conflict (user_id, topic_id) do nothing`,
      [req.user.id, topicId]
    );

    const { rows: follows } = await query(
      "select topic_id from topic_follows where user_id = $1",
      [req.user.id]
    );
    return res.json({ followed: true, followedTopicIds: follows.map(r => r.topic_id) });
  } catch (err) {
    return next(err);
  }
}

export async function unfollowTopic(req, res, next) {
  try {
    const topicId = String(req.params.topicId || "").trim();
    await query(
      "delete from topic_follows where user_id = $1 and topic_id = $2",
      [req.user.id, topicId]
    );

    const { rows: follows } = await query(
      "select topic_id from topic_follows where user_id = $1",
      [req.user.id]
    );
    return res.json({ followed: false, followedTopicIds: follows.map(r => r.topic_id) });
  } catch (err) {
    return next(err);
  }
}
