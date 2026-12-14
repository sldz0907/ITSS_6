import React, { useEffect, useRef } from "react";
import { BookOpen, ExternalLink, X } from "lucide-react";
import { safeUrl, TOPICS, topicById } from "../model";

export function Avatar({ user, small = false }) {
  return <span className={`avatar ${user.color || "blue"}${small ? " small-avatar" : ""}`} aria-hidden="true">{user.initials || user.name.slice(0, 1)}</span>;
}
export function TopicMark({ topic, small = false }) {
  return <span className={`topic-mark ${topic?.color || "blue"}${small ? " small-mark" : ""}`} aria-hidden="true">{topic?.short || <BookOpen size={20} />}</span>;
}
export function TopicSelect({ value, onChange, required = true, emptyLabel = "Chọn môn học / chủ đề", name = "topicId" }) {
  return <select aria-label="Môn học / chủ đề" name={name} value={value} onChange={event => onChange(event.target.value)} required={required}>
    <option value="">{emptyLabel}</option>{TOPICS.map(topic => <option key={topic.id} value={topic.id}>{topic.name}</option>)}
  </select>;
}
export function TopicLink({ id }) {
  const topic = topicById(id);
  return topic ? <a className="topic-label" href={`#topic/${id}`}>{topic.name}</a> : <span className="muted">Chưa phân loại</span>;
}
export function Attachment({ value }) {
  const url = safeUrl(value?.url);
  if (!url) return null;
  const host = new URL(url).hostname;
  return <a className="attachment" href={url} target="_blank" rel="noopener noreferrer">
    <span className="attachment-icon"><BookOpen size={19} /></span>
    <span className="attachment-meta">
      <strong>{value.name || "Tài liệu tham khảo"}</strong>
      <small>
        {value.source ? <span>{value.source}</span> : null}
        <span className="attachment-host">{host}</span>
      </small>
    </span>
    <ExternalLink size={16} />
  </a>;
}
export function AttachmentFields({ value, onChange, required = false }) {
  function change(key, text) { onChange({ ...value, [key]: text }); }
  return <fieldset className="attachment-fields">
    <legend>Tài liệu tham khảo {required ? "" : "(tùy chọn)"}</legend>
    <label>Liên kết tài liệu<input name="resourceUrl" type="url" placeholder="https://..." value={value.url} onChange={event => change("url", event.target.value)} required={required} /></label>
    {value.url ? <>
      <label>Tên tài liệu<input name="resourceName" maxLength={160} value={value.name} onChange={event => change("name", event.target.value)} required /></label>
      <label>Nguồn tài liệu<input name="resourceSource" maxLength={120} placeholder="Tên tác giả hoặc website" value={value.source} onChange={event => change("source", event.target.value)} required /></label>
    </> : null}
  </fieldset>;
}
export function Modal({ title, onClose, children }) {
  const dialog = useRef(null);
  const firstFocus = useRef(document.activeElement);
  useEffect(() => {
    const bodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current.querySelector("input, select, textarea, button")?.focus();
    return () => { document.body.style.overflow = bodyOverflow; firstFocus.current?.focus(); };
  }, []);
  function trap(event) {
    if (event.key === "Escape") { event.stopPropagation(); onClose(); }
    if (event.key !== "Tab") return;
    const items = [...dialog.current.querySelectorAll('button, a[href], input, select, textarea')].filter(item => !item.disabled);
    const first = items[0], last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={dialog} className="modal card" role="dialog" aria-modal="true" aria-labelledby="modal-title" onKeyDown={trap}>
      <header className="modal-header"><h2 id="modal-title">{title}</h2><button className="icon-button" aria-label="Đóng" onClick={onClose}><X size={21} /></button></header>
      {children}
    </section>
  </div>;
}
export function Empty({ icon: Icon = BookOpen, title, children }) {
  return <section className="card empty"><span className="empty-icon"><Icon size={27} /></span><h2>{title}</h2>{children}</section>;
}
