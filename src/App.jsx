import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, BookOpen, Bookmark, Check, ChevronRight, FileText, GraduationCap, Home, ListChecks, MessageCircle, Plus, Search, Users } from "lucide-react";
import { initialState, loadState, searchable, STORAGE_KEY, TOPICS, topicById, uid } from "./model";
import { DevAuthBar } from "./mocks/DevAuthBar.jsx";
import { useAuthStub } from "./mocks/authStub.js";
import { postService } from "./services/posts/postService.js";
import { Avatar, Empty, Modal, TopicMark } from "./components/UI";
import { DeletePostDialog, PostDetailView, PostEditor, PostFeed, SavePostDialog } from "./components/Posts";
import { PlanDetail, PlanEditor, PlansHome, Progress } from "./components/Plans";

const GUEST_USER = { id: "", name: "Khách", initials: "?", color: "blue" };

function readRoute() {
  const [path, query] = location.hash.slice(1).split("?");
  const parts = (path || "home").split("/").map(value => { try { return decodeURIComponent(value); } catch { return value; } });
  return { page: parts[0], id: parts[1] || "", extra: parts[2] || "", query: new URLSearchParams(query).get("q") || "" };
}
function feedUrl(page, id, query) {
  const path = `#${page}${id ? `/${encodeURIComponent(id)}` : ""}`;
  return query ? `${path}?${new URLSearchParams({ q: query })}` : path;
}
function Composer({ user, onCreate }) {
  return <section className="card composer-card">
    <div className="composer-top"><Avatar user={user} /><button onClick={() => onCreate("Câu hỏi")}>Bạn đang học được điều gì{user.id ? `, ${user.name}` : ""}?</button></div>
    <div className="composer-actions"><button onClick={() => onCreate("Câu hỏi")}><MessageCircle size={19} /> Đặt câu hỏi</button>
      <button onClick={() => onCreate("Tài liệu")}><FileText size={19} /> Chia sẻ tài liệu</button>
      <button onClick={() => onCreate("Chia sẻ")}><GraduationCap size={20} /> Kinh nghiệm</button></div>
  </section>;
}
export default function App() {
  const { currentUser } = useAuthStub();
  const displayUser = currentUser || GUEST_USER;
  const [storageError, setStorageError] = useState("");
  const [state, setState] = useState(() => { try { return loadState(localStorage); } catch { return initialState(); } });
  const [route, setRoute] = useState(readRoute);
  const [dialog, setDialog] = useState(null);
  const [toast, setToast] = useState("");
  const [search, setSearch] = useState(route.query);
  const [postsVersion, setPostsVersion] = useState(0);
  const [postsSummary, setPostsSummary] = useState([]);
  const main = useRef(null);
  const stateRef = useRef(state);
  function notify(text) { setToast(text); }
  function commit(next) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); }
    catch { setStorageError("Trình duyệt chưa lưu được thay đổi. Hãy kiểm tra dung lượng hoặc quyền lưu dữ liệu rồi thử lại."); return false; }
    stateRef.current = next; setState(next); setStorageError(""); return true;
  }
  useEffect(() => {
    try { if (!localStorage.getItem(STORAGE_KEY)) localStorage.setItem(STORAGE_KEY, JSON.stringify(stateRef.current)); }
    catch { setStorageError("Dữ liệu chưa được lưu. Trình duyệt có thể đang chặn lưu trữ."); }
    function navigate() {
      setRoute(readRoute()); setDialog(null);
      window.scrollTo({ top: 0 }); main.current?.focus({ preventScroll: true });
    }
    function sync(event) {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try { const next = loadState(localStorage); stateRef.current = next; setState(next); }
      catch { setStorageError("Không đọc được dữ liệu cập nhật từ tab khác."); }
    }
    window.addEventListener("hashchange", navigate); window.addEventListener("storage", sync);
    return () => { window.removeEventListener("hashchange", navigate); window.removeEventListener("storage", sync); };
  }, []);
  useEffect(() => { setSearch(route.query); }, [route.query]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(""), 3500); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => {
    let cancelled = false;
    postService.listPosts({ pageSize: 50 }).then(result => {
      if (cancelled) return;
      setPostsSummary(result.items.map(item => ({ ...item, topicId: item.topic_id })));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [postsVersion]);

  const activeTopic = route.page === "topic" ? topicById(route.id) : null;
  const plan = state.plans.find(item => item.id === route.id);
  const isPlans = ["plan", "plans"].includes(route.page);
  const isFeed = ["home", "topic", "saved"].includes(route.page);
  const following = state.following.map(topicById).filter(Boolean);
  const allSavedIds = new Set(state.plans.flatMap(item => item.savedPostIds));
  const exactTopic = TOPICS.find(topic => searchable(topic.name) === searchable(route.query.trim()));

  const feedFilters = {};
  if (activeTopic) feedFilters.topicId = activeTopic.id;
  if (route.page === "home" && !["all", "mine", "resources"].includes(route.id) && following.length) {
    feedFilters.topicIds = state.following;
  }
  if (route.page === "home" && route.id === "resources") feedFilters.hasAttachment = true;
  if (route.page === "home" && route.id === "mine") feedFilters.authorId = currentUser?.id || "__guest__";
  if (route.page === "saved") feedFilters.postIds = [...allSavedIds];
  if (exactTopic) {
    feedFilters.topicId = exactTopic.id;
  } else if (route.query.trim()) {
    feedFilters.keyword = route.query.trim();
  }

  useEffect(() => { document.title = `${activeTopic?.name || (isPlans ? "Kế hoạch học tập" : "Cộng đồng học tập")} · Cùng Học`; }, [route.page, route.id]);
  useEffect(() => {
    if (route.page === "plans" && route.id === "new") setDialog({ type: "plan", topicId: topicById(route.extra)?.id || "" });
  }, [route.page, route.id, route.extra]);
  function follow(topicId) {
    const next = state.following.includes(topicId) ? state.following.filter(id => id !== topicId) : [...state.following, topicId];
    if (commit({ ...state, following: next })) notify(next.includes(topicId) ? "Đã theo dõi chủ đề." : "Đã bỏ theo dõi chủ đề.");
  }
  function createPost(kind = "Câu hỏi") { setDialog({ type: "post", topicId: activeTopic?.id || "", kind }); }
  const postActions = {
    onEdit: item => setDialog({ type: "post", post: item }),
    onDelete: item => setDialog({ type: "delete-post", post: item }),
    onSaveToPlan: item => setDialog({ type: "save-post", post: item }),
    // Chừa sẵn điểm nối cho chức năng báo cáo bài viết
    onReport: () => notify("Tính năng báo cáo bài viết sẽ được kết nối ở giai đoạn tiếp theo."),
  };
  function savePlan(value) {
    const editing = dialog.plan;
    const updated = editing ? { ...editing, ...value } : { ...value, id: uid(), tasks: [], savedPostIds: [] };
    const plans = editing ? state.plans.map(item => item.id === updated.id ? updated : item) : [...state.plans, updated];
    if (commit({ ...state, plans })) { setDialog(null); location.hash = `#plan/${updated.id}`; notify(editing ? "Đã cập nhật kế hoạch." : "Đã tạo kế hoạch học tập."); }
  }
  function updatePlan(id, transform) { return commit({ ...state, plans: state.plans.map(item => item.id === id ? transform(item) : item) }); }
  function saveToPlan(planId, postId) {
    const target = state.plans.find(item => item.id === planId);
    if (!target) return;
    if (target.savedPostIds.includes(postId)) { notify("Bài viết đã có trong kế hoạch này."); setDialog(null); return; }
    if (updatePlan(planId, item => ({ ...item, savedPostIds: [...item.savedPostIds, postId] }))) { setDialog(null); notify("Đã lưu bài viết vào kế hoạch."); }
  }
  function removeConfirmed() {
    if (dialog.type === "delete-plan") {
      const next = { ...state, plans: state.plans.filter(item => item.id !== dialog.plan.id) };
      if (commit(next)) { location.hash = "#plans"; setDialog(null); notify("Đã xóa."); }
    }
  }
  function searchSubmit(event) { event.preventDefault(); location.hash = feedUrl(activeTopic ? "topic" : "home", activeTopic?.id || "all", search.trim()); }
  const nav = [{ href: "#home", label: "Bảng tin", icon: Home, active: !isPlans && route.page !== "topics" },
    { href: "#topics", label: "Môn học", icon: Users, active: route.page === "topics" },
    { href: "#plans", label: "Kế hoạch", icon: ListChecks, active: isPlans }];
  return <>
    <DevAuthBar />
    <header className="topbar"><div className="topbar-inner">
      <a className="brand" href="#home"><span className="brand-icon"><BookOpen size={23} /></span><span>Cùng<span>Học</span></span></a>
      <form className="header-search" role="search" onSubmit={searchSubmit}><Search size={18} /><input name="search" aria-label="Tìm bài viết và môn học" value={search} onChange={event => setSearch(event.target.value)} placeholder="Tìm bài viết, môn học..." maxLength={120} /><button type="submit" aria-label="Tìm kiếm"><ArrowRight size={17} /></button></form>
      <nav className="top-nav" aria-label="Điều hướng chính">{nav.map(({ href, label, icon: Icon, active }) => <a key={href} href={href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}><Icon size={22} /><span>{label}</span></a>)}</nav>
      <a href="#home/mine" className="account" aria-label={`Bài viết của ${displayUser.name}`}><Avatar user={displayUser} small /><strong>{displayUser.name}</strong></a>
    </div></header>
    <div className="layout">
      <aside className="sidebar" aria-label="Không gian học tập">
        <a className="profile-link" href="#home/mine"><Avatar user={displayUser} /><span><strong>{displayUser.name}</strong><small>{currentUser ? "Không gian học tập của bạn" : "Chưa đăng nhập"}</small></span></a>
        <nav className="side-nav">
          <a className={route.page === "home" && !route.id ? "active" : ""} href="#home"><Home size={20} /> Bảng tin của bạn</a>
          <a className={route.page === "topics" ? "active" : ""} href="#topics"><Users size={20} /> Khám phá môn học</a>
          <a className={isPlans ? "active" : ""} href="#plans"><ListChecks size={20} /> Kế hoạch học tập</a>
          <a className={route.page === "saved" ? "active" : ""} href="#saved"><Bookmark size={20} /> Bài viết đã lưu</a>
          <a className={route.id === "mine" ? "active" : ""} href="#home/mine"><MessageCircle size={20} /> Bài viết của tôi</a>
        </nav>
        <div className="side-section-heading"><h2>Môn học đang theo dõi</h2><a href="#topics" aria-label="Quản lý môn theo dõi"><Plus size={18} /></a></div>
        <nav className="topic-nav">{following.map(topic => <a key={topic.id} href={`#topic/${topic.id}`} className={activeTopic?.id === topic.id ? "active" : ""}><TopicMark topic={topic} small /><span>{topic.name}</span><ChevronRight size={15} /></a>)}</nav>
        {!following.length ? <p className="muted small">Theo dõi môn học để cá nhân hóa bảng tin.</p> : null}
        <p className="sidebar-footer">Cùng Học · MVP<br />Bản dùng thử · Dữ liệu trên thiết bị này</p>
      </aside>
      <main ref={main} className="main" tabIndex={-1}>
        {storageError ? <p role="alert" className="notice error">{storageError}</p> : null}
        {isFeed && (route.page !== "topic" || activeTopic) ? <>
          {activeTopic ? <section className="card topic-banner"><div className="topic-banner-accent" /><div className="topic-banner-body"><TopicMark topic={activeTopic} /><div><p className="eyebrow">Cộng đồng môn học</p><h1>{activeTopic.name}</h1><p>{activeTopic.description}</p></div>
            <button className={`button ${state.following.includes(activeTopic.id) ? "secondary" : ""}`} onClick={() => follow(activeTopic.id)}>{state.following.includes(activeTopic.id) ? <Check size={17} /> : <Plus size={17} />}{state.following.includes(activeTopic.id) ? "Đang theo dõi" : "Theo dõi"}</button></div></section>
            : <header className="page-heading"><div><p className="eyebrow">Một chút tiến bộ mỗi ngày</p><h1>{route.page === "saved" ? "Bài viết đã lưu" : route.id === "mine" ? "Bài viết của tôi" : "Cùng nhau học tốt hơn"}</h1><p>Hỏi điều bạn chưa biết. Chia sẻ điều bạn vừa học.</p></div></header>}
          <Composer user={displayUser} onCreate={createPost} />
          {route.query ? <div className="search-result"><span>Kết quả tìm kiếm cho “{route.query}”</span><a href={feedUrl(route.page, route.id, "")}>Xóa tìm kiếm</a></div> : null}
          <nav className="feed-tabs" aria-label="Lọc bảng tin">{(activeTopic ? [{ href: feedUrl("topic", activeTopic.id, route.query), label: "Bài viết trong môn", active: true }]
            : [{ href: feedUrl("home", "", route.query), label: "Dành cho bạn", active: route.page === "home" && !route.id },
              { href: feedUrl("home", "all", route.query), label: "Tất cả", active: route.id === "all" },
              { href: feedUrl("home", "resources", route.query), label: "Tài liệu", active: route.id === "resources" }]).map(item => <a key={item.href} href={item.href} className={item.active ? "active" : ""}>{item.label}</a>)}
            <small><span className="sort-dot" /> Mới nhất</small></nav>
          {!following.length && route.page === "home" && !route.id ? <p className="notice">Bảng tin đang hiển thị tất cả môn. <a href="#topics">Chọn môn bạn quan tâm</a> để cá nhân hóa.</p> : null}
          <PostFeed
            filters={feedFilters}
            currentUser={currentUser}
            refreshVersion={postsVersion}
            onEdit={postActions.onEdit}
            onDelete={postActions.onDelete}
            onSaveToPlan={postActions.onSaveToPlan}
            emptyTitle={route.query ? "Chưa tìm thấy bài viết" : route.page === "saved" ? "Chưa có bài viết đã lưu" : route.id === "mine" ? "Bạn chưa có bài viết nào" : "Cùng bắt đầu một cuộc trao đổi"}
            emptyMessage={route.query ? "Thử từ khóa ngắn hơn hoặc tìm trong tất cả môn." : "Bạn có thể đăng bài mới hoặc khám phá thêm các môn học."}
            emptyAction={<a className="button secondary" href="#topics">Khám phá môn học</a>}
          />
        </> : null}
        {route.page === "topics" ? <><header className="page-heading"><div><p className="eyebrow">Tìm cộng đồng của bạn</p><h1>Khám phá môn học</h1><p>Theo dõi những chủ đề bạn muốn tìm hiểu.</p></div></header>
          <div className="topics-grid">{TOPICS.map(topic => <section className="card topic-card" key={topic.id}><TopicMark topic={topic} /><h2><a href={`#topic/${topic.id}`}>{topic.name}</a></h2><p>{topic.description}</p>
            <small>{postsSummary.filter(item => item.topicId === topic.id).length} bài viết</small><button className={`button ${state.following.includes(topic.id) ? "secondary" : ""}`} onClick={() => follow(topic.id)}>{state.following.includes(topic.id) ? <Check size={17} /> : <Plus size={17} />}{state.following.includes(topic.id) ? "Đang theo dõi" : "Theo dõi"}</button></section>)}</div></> : null}
        {route.page === "post" && route.id ? (
          <PostDetailView
            key={route.id}
            postId={route.id}
            currentUser={currentUser}
            refreshVersion={postsVersion}
            {...postActions}
          />
        ) : null}
        {route.page === "plans" || (route.page === "plan" && !route.id) ? <PlansHome plans={state.plans} onCreate={() => setDialog({ type: "plan" })} /> : null}
        {route.page === "plan" && plan ? <PlanDetail key={plan.id} plan={plan} posts={postsSummary}
          onEdit={() => setDialog({ type: "plan", plan })} onDelete={() => setDialog({ type: "delete-plan", plan })}
          onAddTask={(text, due) => updatePlan(plan.id, item => ({ ...item, tasks: [...item.tasks, { id: uid(), text, due, done: false }] }))}
          onChangeTask={(taskId, patch) => updatePlan(plan.id, item => ({ ...item, tasks: item.tasks.map(task => task.id === taskId ? { ...task, ...patch } : task) }))}
          onRemoveTask={taskId => updatePlan(plan.id, item => ({ ...item, tasks: item.tasks.filter(task => task.id !== taskId) }))}
          onUnsave={postId => updatePlan(plan.id, item => ({ ...item, savedPostIds: item.savedPostIds.filter(id => id !== postId) }))} /> : null}
        {(!["home", "topic", "saved", "topics", "post", "plans", "plan"].includes(route.page) || (route.page === "post" && !route.id) || (route.page === "topic" && !activeTopic) || (route.page === "plan" && route.id && !plan)) ?
          <Empty title="Nội dung không còn ở đây"><p>Bài viết hoặc kế hoạch có thể đã được xóa.</p><a className="button" href="#home">Về bảng tin</a></Empty> : null}
      </main>
      <aside className="context" aria-label="Gợi ý học tập">
        <section className="card welcome-card"><span className="welcome-symbol"><GraduationCap size={29} /></span><h2>Chào {displayUser.name} <span aria-hidden="true">👋</span></h2><p>Một câu hỏi hay có thể mở ra một cách hiểu mới.</p><button className="button full" onClick={() => createPost()}><Plus size={17} /> Chia sẻ với cộng đồng</button></section>
        <section className="card widget"><header className="widget-heading"><h2>Kế hoạch của bạn</h2><a href="#plans" aria-label="Xem các kế hoạch"><ArrowRight size={17} /></a></header>
          {state.plans.length ? state.plans.slice(0, 2).map(item => <a className="mini-plan" href={`#plan/${item.id}`} key={item.id}><strong>{item.name}</strong><Progress plan={item} /></a>) : <p className="muted small">Tạo một kế hoạch để bắt đầu theo dõi việc học.</p>}
          <button className="button secondary full" onClick={() => setDialog({ type: "plan" })}><Plus size={16} /> Tạo kế hoạch</button></section>
        <section className="card widget"><header className="widget-heading"><h2>Khám phá thêm</h2><a href="#topics" aria-label="Xem tất cả môn học"><ArrowRight size={17} /></a></header>
          {TOPICS.filter(topic => !state.following.includes(topic.id)).slice(0, 3).map(topic => <div key={topic.id} className="suggested-topic"><a href={`#topic/${topic.id}`}><TopicMark topic={topic} small /><strong>{topic.name}</strong></a><button className="icon-button follow-button" aria-label={`Theo dõi ${topic.name}`} onClick={() => follow(topic.id)}><Plus size={18} /></button></div>)}
          {state.following.length === TOPICS.length ? <p className="muted small">Bạn đã theo dõi tất cả chủ đề.</p> : null}</section>
        <p className="context-footer">Cùng Học · Cộng đồng học tập</p>
      </aside>
    </div>
    {dialog?.type === "post" ? (
      <PostEditor
        key={dialog.post?.id || "new-post"}
        post={dialog.post}
        topicId={dialog.topicId}
        kind={dialog.kind}
        currentUser={currentUser}
        onSaved={(saved, isEdit) => {
          setPostsVersion(v => v + 1);
          setDialog(null);
          if (!isEdit) location.hash = `#post/${saved.id}`;
          notify(isEdit ? "Đã lưu thay đổi bài viết." : "Đã đăng bài viết mới.");
        }}
        onClose={() => setDialog(null)}
      />
    ) : null}
    {dialog?.type === "plan" ? <PlanEditor key={dialog.plan?.id || "new-plan"} plan={dialog.plan} topicId={dialog.topicId} onSave={savePlan} onClose={() => setDialog(null)} /> : null}
    {dialog?.type === "save-post" ? <SavePostDialog post={dialog.post} plans={state.plans} onSave={saveToPlan} onClose={() => setDialog(null)} /> : null}
    {dialog?.type === "delete-post" ? (
      <DeletePostDialog
        post={dialog.post}
        onDeleted={() => {
          setPostsVersion(v => v + 1);
          setDialog(null);
          notify("Đã xóa bài viết.");
        }}
        onClose={() => setDialog(null)}
      />
    ) : null}
    {dialog?.type === "delete-plan" ? <Modal title="Xóa kế hoạch?" onClose={() => setDialog(null)}>
      <div className="form-stack"><p>Kế hoạch, công việc và các mục đã lưu trong kế hoạch sẽ được xóa.</p><div className="button-row"><button className="button secondary" onClick={() => setDialog(null)}>Hủy</button><button className="button danger" onClick={removeConfirmed}>Xác nhận xóa</button></div></div>
    </Modal> : null}
    {toast ? <div className="toast" role="status"><Check size={17} />{toast}</div> : null}
  </>;
}
