import { query } from "../db/pool.js";
import { isUuid } from "../utils/errors.js";

export async function listNotifications(req, res, next) {
  try {
    const { rows } = await query(
      `select n.id, n.post_id, n.comment_id, n.type, n.message, n.is_read, n.created_at,
              u.display_name as actor_name, u.initials as actor_initials, u.color as actor_color
         from notifications n
         left join users u on u.id = n.actor_id
        where n.user_id = $1
        order by n.created_at desc
        limit 25`,
      [req.user.id]
    );

    const unreadCount = rows.filter(r => !r.is_read).length;
    return res.json({
      notifications: rows.map(r => ({
        id: String(r.id),
        post_id: r.post_id ? String(r.post_id) : null,
        comment_id: r.comment_id ? String(r.comment_id) : null,
        type: r.type,
        message: r.message,
        is_read: Boolean(r.is_read),
        actor_name: r.actor_name || "Thành viên",
        actor_initials: r.actor_initials || "TV",
        actor_color: r.actor_color || "blue",
        created_at: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at,
      })),
      unreadCount,
    });
  } catch (err) {
    return next(err);
  }
}

export async function markNotificationsRead(req, res, next) {
  try {
    const notificationId = String(req.body?.notificationId || "").trim();
    if (notificationId && isUuid(notificationId)) {
      await query(
        "update notifications set is_read = true where id = $1 and user_id = $2",
        [notificationId, req.user.id]
      );
    } else {
      await query(
        "update notifications set is_read = true where user_id = $1 and is_read = false",
        [req.user.id]
      );
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
}
