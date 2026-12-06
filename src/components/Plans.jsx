import React, { useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, Check, Pencil, Plus, Trash2, X } from "lucide-react";
import { progress, topicById } from "../model";
import { Empty, Modal, TopicLink, TopicMark, TopicSelect } from "./UI";

export function Progress({ plan }) {
  const { done, total, percent } = progress(plan);
  return <div className="progress-block"><div className="progress-caption"><small>{done}/{total} việc hoàn thành</small><strong>{percent}%</strong></div>
    <div className="progress-track" role="progressbar" aria-label={`Tiến độ ${plan.name}`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><div style={{ width: `${percent}%` }} /></div></div>;
}
export function PlanEditor({ plan, topicId = "", onClose, onSave }) {
  const [name, setName] = useState(plan?.name || "");
  const [topic, setTopic] = useState(plan?.topicId || topicId);
  const [goal, setGoal] = useState(plan?.goal || "");
  return <Modal title={plan ? "Chỉnh sửa kế hoạch" : "Tạo kế hoạch học tập"} onClose={onClose}>
    <form className="form-stack" onSubmit={event => { event.preventDefault(); if (name.trim()) onSave({ name: name.trim(), topicId: topic, goal: goal.trim() }); }}>
      <label>Tên kế hoạch<input name="planName" value={name} onChange={event => setName(event.target.value)} maxLength={120} required placeholder="Ví dụ: Làm chủ lập trình Socket" /></label>
      <label>Môn học / chủ đề<TopicSelect value={topic} onChange={setTopic} /></label>
      <label>Mục tiêu<textarea name="goal" value={goal} onChange={event => setGoal(event.target.value)} maxLength={1000} rows={3} placeholder="Bạn muốn làm được điều gì sau kế hoạch này?" /></label>
      <button className="button" type="submit"><Check size={17} />{plan ? "Lưu thay đổi" : "Tạo kế hoạch"}</button>
    </form>
  </Modal>;
}
export function PlansHome({ plans, onCreate }) {
  return <>
    <header className="page-heading"><div><p className="eyebrow">Không gian cá nhân</p><h1>Kế hoạch học tập</h1><p>Học từng bước, theo cách của bạn.</p></div><button className="button" onClick={onCreate}><Plus size={17} /> Tạo kế hoạch</button></header>
    {plans.length ? plans.map(plan => <a key={plan.id} href={`#plan/${plan.id}`} className="card plan-card">
      <div className="plan-card-top"><TopicMark topic={topicById(plan.topicId)} /><span><small>{topicById(plan.topicId)?.name || "Kế hoạch cũ"}</small><h2>{plan.name}</h2></span><ArrowRight size={19} /></div>
      {plan.goal ? <p className="muted">{plan.goal}</p> : null}<Progress plan={plan} />
    </a>) : <Empty title="Bắt đầu một kế hoạch mới"><p>Chọn một chủ đề và chia mục tiêu thành những việc nhỏ.</p><button className="button" onClick={onCreate}>Tạo kế hoạch đầu tiên</button></Empty>}
  </>;
}
function TaskRow({ task, onChange, onRemove }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(task.text);
  const [due, setDue] = useState(task.due || "");
  const overdue = !task.done && task.due && task.due < new Date().toLocaleDateString("en-CA");
  if (editing) return <li><form className="task-edit-form" onSubmit={event => { event.preventDefault(); if (text.trim() && onChange({ text: text.trim(), due })) setEditing(false); }}>
    <label>Nội dung công việc<input aria-label="Sửa nội dung công việc" value={text} onChange={event => setText(event.target.value)} maxLength={200} required /></label>
    <label>Hạn hoàn thành<input type="date" value={due} onChange={event => setDue(event.target.value)} /></label>
    <div className="button-row"><button className="button" type="submit">Lưu</button><button className="button secondary" type="button" onClick={() => { setText(task.text); setDue(task.due || ""); setEditing(false); }}>Hủy</button></div>
  </form></li>;
  return <li className={`task-row${task.done ? " task-done" : ""}`}>
    <label className="task-check"><input type="checkbox" checked={task.done} onChange={event => onChange({ done: event.target.checked })} /><span>{task.text}
      {task.due ? <small className={overdue ? "overdue" : ""}><CalendarDays size={13} />{overdue ? "Quá hạn · " : ""}{task.due.split("-").reverse().join("/")}</small> : null}</span></label>
    <button className="icon-button" aria-label={`Sửa việc ${task.text}`} onClick={() => setEditing(true)}><Pencil size={15} /></button>
    <button className="icon-button" aria-label={`Xóa việc ${task.text}`} onClick={onRemove}><X size={17} /></button>
  </li>;
}
export function PlanDetail({ plan, posts, onEdit, onDelete, onAddTask, onChangeTask, onRemoveTask, onUnsave }) {
  const [text, setText] = useState("");
  const [due, setDue] = useState("");
  return <>
    <a className="back-link" href="#plans"><ArrowLeft size={17} /> Tất cả kế hoạch</a>
    <section className="card section stack">
      <div className="plan-detail-heading"><div><TopicLink id={plan.topicId} /><h1>{plan.name}</h1></div><button className="icon-button" aria-label="Sửa kế hoạch" onClick={onEdit}><Pencil size={18} /></button></div>
      {plan.goal ? <p className="muted">{plan.goal}</p> : null}<Progress plan={plan} />
      <h2>Việc cần làm</h2>
      {plan.tasks.length ? <ul className="task-list">{plan.tasks.map(task => <TaskRow key={task.id} task={task}
        onChange={patch => onChangeTask(task.id, patch)} onRemove={() => onRemoveTask(task.id)} />)}</ul> : <p className="muted">Thêm việc đầu tiên để bắt đầu kế hoạch.</p>}
      <form className="task-add" onSubmit={event => { event.preventDefault(); if (text.trim() && onAddTask(text.trim(), due)) { setText(""); setDue(""); } }}>
        <label>Việc mới<input name="newTask" value={text} onChange={event => setText(event.target.value)} maxLength={200} required placeholder="Một bước nhỏ bạn có thể làm hôm nay..." /></label>
        <div className="task-add-bottom"><label>Hạn hoàn thành <small>(tùy chọn)</small><input aria-label="Hạn việc mới" type="date" value={due} onChange={event => setDue(event.target.value)} /></label><button className="button" type="submit"><Plus size={17} /> Thêm việc</button></div>
      </form>
    </section>
    <section className="card section stack">
      <h2>Bài viết & tài liệu đã lưu</h2>
      {plan.savedPostIds.length ? plan.savedPostIds.map(id => {
        const post = posts.find(item => item.id === id);
        return <div className="saved-post" key={id}><BookOpen size={19} /><div>{post ? <a href={`#post/${id}`}>{post.title}</a> : <p className="muted">Bài viết đã được xóa</p>}<small>{post?.attachment?.name || "Bài viết tham khảo"}</small></div>
          <button className="icon-button" aria-label={`Bỏ lưu ${post?.title || "bài viết"}`} onClick={() => onUnsave(id)}><X size={17} /></button></div>;
      }) : <p className="muted">Chọn “Lưu vào kế hoạch” dưới bài viết để thêm tài liệu tham khảo.</p>}
      <a className="button secondary" href={plan.topicId ? `#topic/${plan.topicId}` : "#home"}>Khám phá bài viết liên quan <ArrowRight size={16} /></a>
    </section>
    <button className="button danger subtle-delete" onClick={onDelete}><Trash2 size={16} /> Xóa kế hoạch</button>
  </>;
}
