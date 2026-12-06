import React, { useState } from "react";
import { ArrowLeft, BookmarkPlus, FileText, MessageCircle, Pencil, Send, Trash2 } from "lucide-react";
import { CURRENT_USER, dateLabel, safeUrl } from "../model";
import { Attachment, AttachmentFields, Avatar, Modal, TopicLink, TopicSelect } from "./UI";

const blankAttachment = { name: "", url: "", source: "" };
export function PostEditor({ post, topicId = "", kind = "Câu hỏi", onSave, onClose }) {
  const [topic, setTopic] = useState(post?.topicId || topicId);
  const [type, setType] = useState(post?.kind || kind);
  const [title, setTitle] = useState(post?.title || "");
  const [text, setText] = useState(post?.text || "");
  const [file, setFile] = useState(post?.attachment || blankAttachment);
  const [error, setError] = useState("");
  function submit(event) {
    event.preventDefault();
    if (!title.trim()) { setError("Bạn hãy nhập tiêu đề bài viết."); return; }
    if (!text.trim()) { setError("Bạn hãy nhập nội dung bài viết."); return; }
    if ((file.url || type === "Tài liệu") && !safeUrl(file.url)) { setError("Liên kết cần bắt đầu bằng https:// hoặc http://."); return; }
    if (file.url && (!file.name.trim() || !file.source.trim())) { setError("Bạn hãy ghi tên và nguồn tài liệu."); return; }
    onSave({ topicId: topic, kind: type, title: title.trim(), text: text.trim(),
      attachment: file.url ? { name: file.name.trim(), url: safeUrl(file.url), source: file.source.trim() } : undefined });
  }
  return <Modal title={post ? "Chỉnh sửa bài viết" : "Tạo bài viết"} onClose={onClose}>
    <form onSubmit={submit} className="form-stack" onInput={() => setError("")}>
      <div className="person"><Avatar user={CURRENT_USER} /><span><strong>{CURRENT_USER.name}</strong><small>Bài viết hiển thị trong chủ đề đã chọn</small></span></div>
      <label>Môn học / chủ đề<TopicSelect value={topic} onChange={setTopic} /></label>
      <label>Loại bài viết<select value={type} onChange={event => setType(event.target.value)}>
        {["Câu hỏi", "Chia sẻ", "Tài liệu"].map(value => <option key={value}>{value}</option>)}
      </select></label>
      <label>Tiêu đề<input name="title" maxLength={160} value={title} onChange={event => setTitle(event.target.value)} placeholder="Bạn muốn trao đổi điều gì?" required /></label>
      <label>Nội dung<textarea name="content" rows={5} maxLength={6000} value={text} onChange={event => setText(event.target.value)}
        placeholder="Chia sẻ kiến thức, cách đã thử hoặc bước bạn đang mắc..." required /></label>
      <AttachmentFields value={file} onChange={setFile} required={type === "Tài liệu"} />
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <button className="button full" type="submit"><Send size={17} />{post ? "Lưu thay đổi" : "Đăng bài"}</button>
    </form>
  </Modal>;
}

export function PostCard({ post, onEdit, onDelete, onSaveToPlan, detail = false }) {
  const own = post.author.id === CURRENT_USER.id;
  return <article className="card post">
    <header className="post-header">
      <Avatar user={post.author} />
      <div className="post-author"><strong>{post.author.name}</strong><small><TopicLink id={post.topicId} /><span aria-hidden="true"> · </span>
        <time dateTime={post.createdAt}>{dateLabel(post.createdAt)}</time></small></div>
      {own ? <details className="post-menu"><summary aria-label="Tùy chọn bài viết">•••</summary><div>
        <button onClick={() => onEdit(post)}><Pencil size={16} /> Sửa bài viết</button>
        <button className="danger-text" onClick={() => onDelete(post)}><Trash2 size={16} /> Xóa bài viết</button>
      </div></details> : null}
    </header>
    <div className="post-body">
      <span className={`post-type ${post.kind === "Câu hỏi" ? "question" : ""}`}>{post.kind}</span>
      <h2>{detail ? post.title : <a href={`#post/${post.id}`}>{post.title}</a>}</h2>
      <p>{post.text}</p>
      <Attachment value={post.attachment} />
      {post.legacyResult ? <div className="notice"><strong>Kết quả đã lưu</strong><p>{post.legacyResult.summary}</p></div> : null}
    </div>
    <div className="post-stats"><span>{post.comments.length} bình luận</span>{post.attachment ? <span><FileText size={13} /> Có tài liệu</span> : null}</div>
    <footer className="post-actions">
      <a href={`#post/${post.id}`}><MessageCircle size={18} /> Bình luận</a>
      <button onClick={() => onSaveToPlan(post)}><BookmarkPlus size={18} /> Lưu vào kế hoạch</button>
    </footer>
  </article>;
}

export function PostDetail({ post, onComment, onRemoveComment, ...actions }) {
  const [text, setText] = useState("");
  const [file, setFile] = useState(blankAttachment);
  const [showFile, setShowFile] = useState(false);
  const [error, setError] = useState("");
  function submit(event) {
    event.preventDefault();
    if (!text.trim()) { setError("Bạn hãy nhập nội dung bình luận."); return; }
    if (showFile && file.url && !safeUrl(file.url)) { setError("Liên kết tài liệu chưa hợp lệ."); return; }
    if (showFile && file.url && (!file.name.trim() || !file.source.trim())) { setError("Bạn hãy ghi tên và nguồn tài liệu."); return; }
    if (onComment(post.id, text.trim(), showFile && file.url ? { ...file, url: safeUrl(file.url) } : undefined)) {
      setText(""); setFile(blankAttachment); setShowFile(false); setError("");
    }
  }
  return <>
    <a className="back-link" href={post.topicId ? `#topic/${post.topicId}` : "#home"}><ArrowLeft size={17} /> Về bảng tin chủ đề</a>
    <PostCard post={post} {...actions} detail />
    <section className="card comments">
      <h2>Trao đổi cùng nhau <span className="muted">({post.comments.length})</span></h2>
      {post.comments.length ? <ul className="comment-list">{post.comments.map(comment => <li key={comment.id} className="comment">
        <Avatar user={comment.author} small />
        <div className="comment-content"><div className="comment-bubble"><strong>{comment.author.name}</strong><p>{comment.text}</p><Attachment value={comment.attachment} /></div>
          <small className="comment-meta"><time dateTime={comment.createdAt}>{dateLabel(comment.createdAt)}</time>
            {comment.author.id === CURRENT_USER.id ? <button onClick={() => onRemoveComment(post.id, comment.id)}>Xóa bình luận</button> : null}</small>
        </div>
      </li>)}</ul> : <p className="muted empty-comments">Chưa có bình luận. Hãy cùng bắt đầu cuộc trao đổi.</p>}
      <form className="form-stack comment-form" onSubmit={submit} onInput={() => setError("")}>
        <label>Bình luận của bạn<textarea name="comment" value={text} onChange={event => setText(event.target.value)} maxLength={3000} required rows={3} placeholder="Chia sẻ cách làm hoặc gợi ý bước tiếp theo..." /></label>
        {showFile ? <AttachmentFields value={file} onChange={setFile} /> : null}
        {error ? <p role="alert" className="form-error">{error}</p> : null}
        <div className="button-row"><button className="button secondary" type="button" onClick={() => setShowFile(!showFile)}><FileText size={16} />{showFile ? "Bỏ tài liệu" : "Thêm tài liệu"}</button>
          <button className="button" type="submit"><Send size={16} /> Gửi bình luận</button></div>
      </form>
    </section>
  </>;
}

export function SavePostDialog({ post, plans, onSave, onClose }) {
  const [id, setId] = useState(plans.find(plan => plan.topicId === post.topicId)?.id || plans[0]?.id || "");
  return <Modal title="Lưu vào kế hoạch học tập" onClose={onClose}>
    <div className="form-stack"><p className="muted">{post.title}</p>
      {plans.length ? <form className="form-stack" onSubmit={event => { event.preventDefault(); onSave(id, post.id); }}>
        <label>Chọn kế hoạch<select value={id} onChange={event => setId(event.target.value)} required>{plans.map(plan => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select></label>
        <button className="button" type="submit"><BookmarkPlus size={17} /> Lưu bài viết</button>
      </form> : <p>Bạn cần tạo kế hoạch trước khi lưu bài viết.</p>}
      <a className="button secondary" href={`#plans/new/${post.topicId}`} onClick={onClose}>Tạo kế hoạch mới</a>
    </div>
  </Modal>;
}
