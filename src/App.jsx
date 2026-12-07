import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Check,
  Home,
  ListChecks,
  Plus,
  Search,
  User,
  Users,
  X,
} from "lucide-react";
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
  return (
    <section className="composer-inline">
      <Avatar user={user} small />
      <button type="button" className="composer-prompt" onClick={() => onCreate("Câu hỏi")}>
        Bạn đang học được gì?
      </button>
      <button type="button" className="composer-post-btn" onClick={() => onCreate("Câu hỏi")}>
        Đăng
      </button>
    </section>
  );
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
  const [searchOpen, setSearchOpen] = useState(Boolean(route.query));
  const [postsVersion, setPostsVersion] = useState(0);
  const [postsSummary, setPostsSummary] = useState([]);
  const main = useRef(null);
  const searchInputRef = useRef(null);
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
  useEffect(() => {
    setSearch(route.query);
    if (route.query) setSearchOpen(true);
  }, [route.query]);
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
  const isMainFeedTabs = route.page === "home" && route.id !== "mine";
  const isProfileTabs = route.id === "mine" || route.page === "saved";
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
  function openSearch() {
    if (!isFeed) location.hash = "#home/all";
    setSearchOpen(true);
    setTimeout(() => searchInputRef.current?.focus(), 40);
  }
  function clearSearch() {
    setSearch("");
    setSearchOpen(false);
    if (route.query) location.hash = feedUrl(route.page, route.id, "");
  }
  function sharePost(item) {
    const url = `${location.origin}${location.pathname}#post/${item.id}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url)
        .then(() => notify("Đã sao chép liên kết bài viết."))
        .catch(() => notify("Mở bài viết để sao chép liên kết từ thanh địa chỉ."));
    } else {
      notify("Mở bài viết để sao chép liên kết từ thanh địa chỉ.");
    }
  }
  const postActions = {
    onEdit: item => setDialog({ type: "post", post: item }),
    onDelete: item => setDialog({ type: "delete-post", post: item }),
    onSaveToPlan: item => setDialog({ type: "save-post", post: item }),
    // Chừa sẵn điểm nối cho chức năng báo cáo bài viết
    onReport: () => notify("Tính năng báo cáo bài viết sẽ được kết nối ở giai đoạn tiếp theo."),
    onShare: sharePost,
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

  const homeActive = route.page === "home" && route.id !== "mine";
  const topicsActive = route.page === "topics" || route.page === "topic";
  const profileActive = route.id === "mine" || route.page === "saved";

  return (
    <div className="threads-shell">
      <aside className="threads-rail" aria-label="Điều hướng chính">
        <a className="rail-brand" href="#home" aria-label="Cùng Học — Về bảng tin" title="Cùng Học">
          <BookOpen size={25} strokeWidth={2.2} />
        </a>

        <nav className="rail-nav">
          <a
            href="#home"
            className={`rail-item${homeActive && !searchOpen ? " active" : ""}`}
            aria-label="Bảng tin"
            title="Bảng tin"
            aria-current={homeActive ? "page" : undefined}
          >
            <Home size={23} strokeWidth={homeActive ? 2.4 : 1.85} />
          </a>
          <button
            type="button"
            className={`rail-item${searchOpen ? " active" : ""}`}
            aria-label="Tìm kiếm"
            title="Tìm kiếm"
            onClick={openSearch}
          >
            <Search size={23} strokeWidth={searchOpen ? 2.4 : 1.85} />
          </button>
          <button
            type="button"
            className="rail-item rail-create"
            aria-label="Đăng bài mới"
            title="Đăng bài mới"
            onClick={() => createPost()}
          >
            <Plus size={23} strokeWidth={2.4} />
          </button>
          <a
            href="#topics"
            className={`rail-item${topicsActive ? " active" : ""}`}
            aria-label="Môn học"
            title="Môn học"
            aria-current={topicsActive ? "page" : undefined}
          >
            <Users size={23} strokeWidth={topicsActive ? 2.4 : 1.85} />
          </a>
          <a
            href="#plans"
            className={`rail-item${isPlans ? " active" : ""}`}
            aria-label="Kế hoạch học tập"
            title="Kế hoạch học tập"
            aria-current={isPlans ? "page" : undefined}
          >
            <ListChecks size={23} strokeWidth={isPlans ? 2.4 : 1.85} />
          </a>
          <a
            href="#saved"
            className={`rail-item${route.page === "saved" ? " active" : ""}`}
            aria-label="Bài viết đã lưu"
            title="Bài viết đã lưu"
            aria-current={route.page === "saved" ? "page" : undefined}
          >
            <Bookmark size={23} strokeWidth={route.page === "saved" ? 2.4 : 1.85} />
          </a>
          <a
            href="#home/mine"
            className={`rail-item${route.id === "mine" ? " active" : ""}`}
            aria-label={`Bài viết của ${displayUser.name}`}
            title={`Hồ sơ · ${displayUser.name}`}
            aria-current={route.id === "mine" ? "page" : undefined}
          >
            <User size={23} strokeWidth={route.id === "mine" ? 2.4 : 1.85} />
          </a>
        </nav>

        <a
          href="#home/mine"
          className="rail-avatar"
          aria-label={`Tài khoản ${displayUser.name}`}
          title={currentUser ? `${displayUser.name} · Đang đăng nhập` : "Chưa đăng nhập"}
        >
          <Avatar user={displayUser} small />
        </a>
      </aside>

      <div className="threads-column">
        <header className="threads-top-header">
          {isMainFeedTabs ? (
            <nav className="threads-tabs" aria-label="Lọc bảng tin">
              <a href={feedUrl("home", "", route.query)} className={!route.id ? "active" : ""}>
                Dành cho bạn
              </a>
              <a href={feedUrl("home", "all", route.query)} className={route.id === "all" ? "active" : ""}>
                Tất cả
              </a>
              <a href={feedUrl("home", "resources", route.query)} className={route.id === "resources" ? "active" : ""}>
                Tài liệu
              </a>
            </nav>
          ) : isProfileTabs ? (
            <nav className="threads-tabs" aria-label="Không gian cá nhân">
              <a href="#home/mine" className={route.id === "mine" ? "active" : ""}>
                Bài viết của tôi
              </a>
              <a href="#saved" className={route.page === "saved" ? "active" : ""}>
                Đã lưu
              </a>
            </nav>
          ) : activeTopic ? (
            <div className="threads-title-bar">
              <a href="#topics" className="icon-button" aria-label="Tất cả môn học">
                <ArrowLeft size={18} />
              </a>
              <h1>{activeTopic.name}</h1>
              <span className="header-spacer" aria-hidden="true" />
            </div>
          ) : route.page === "topics" ? (
            <div className="threads-title-bar">
              <h1>Môn học</h1>
            </div>
          ) : route.page === "post" ? (
            <div className="threads-title-bar">
              <a href="#home" className="icon-button" aria-label="Về bảng tin">
                <ArrowLeft size={18} />
              </a>
              <h1>Bài viết</h1>
              <span className="header-spacer" aria-hidden="true" />
            </div>
          ) : isPlans ? (
            <div className="threads-title-bar">
              {route.page === "plan" && route.id ? (
                <a href="#plans" className="icon-button" aria-label="Tất cả kế hoạch">
                  <ArrowLeft size={18} />
                </a>
              ) : (
                <span className="header-spacer" aria-hidden="true" />
              )}
              <h1>{plan ? plan.name : "Kế hoạch học tập"}</h1>
              <span className="header-spacer" aria-hidden="true" />
            </div>
          ) : (
            <div className="threads-title-bar">
              <h1>Cùng Học</h1>
            </div>
          )}
        </header>

        <main ref={main} className="threads-surface" tabIndex={-1}>
          {storageError ? <p role="alert" className="notice error">{storageError}</p> : null}

          {isFeed && (route.page !== "topic" || activeTopic) ? (
            <>
              {searchOpen || route.query ? (
                <form className="threads-search-bar" role="search" onSubmit={searchSubmit}>
                  <Search size={17} />
                  <input
                    ref={searchInputRef}
                    name="search"
                    aria-label="Tìm bài viết và môn học"
                    value={search}
                    onChange={event => setSearch(event.target.value)}
                    placeholder="Tìm bài viết, môn học..."
                    maxLength={120}
                  />
                  {search ? (
                    <button type="submit" className="search-submit-pill">
                      Tìm
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Đóng tìm kiếm"
                    onClick={clearSearch}
                  >
                    <X size={17} />
                  </button>
                </form>
              ) : null}

              {activeTopic ? (
                <section className="topic-banner">
                  <div className="topic-banner-body">
                    <TopicMark topic={activeTopic} />
                    <div>
                      <p className="eyebrow">Môn học</p>
                      <h2>{activeTopic.name}</h2>
                      <p className="muted">{activeTopic.description}</p>
                    </div>
                    <button
                      type="button"
                      className={`button ${state.following.includes(activeTopic.id) ? "secondary" : ""}`}
                      onClick={() => follow(activeTopic.id)}
                    >
                      {state.following.includes(activeTopic.id) ? <Check size={16} /> : <Plus size={16} />}
                      {state.following.includes(activeTopic.id) ? "Đang theo dõi" : "Theo dõi"}
                    </button>
                  </div>
                </section>
              ) : null}

              <Composer user={displayUser} onCreate={createPost} />

              {route.query ? (
                <div className="search-result">
                  <span>Kết quả tìm kiếm cho “{route.query}”</span>
                  <a href={feedUrl(route.page, route.id, "")}>Xóa lọc</a>
                </div>
              ) : null}

              {!following.length && route.page === "home" && !route.id ? (
                <p className="notice feed-notice">
                  Đang hiển thị tất cả môn. <a href="#topics">Chọn môn bạn quan tâm</a> để lọc bảng tin.
                </p>
              ) : null}

              <PostFeed
                filters={feedFilters}
                currentUser={currentUser}
                refreshVersion={postsVersion}
                onEdit={postActions.onEdit}
                onDelete={postActions.onDelete}
                onSaveToPlan={postActions.onSaveToPlan}
                onReport={postActions.onReport}
                onShare={postActions.onShare}
                emptyTitle={
                  route.query
                    ? "Chưa tìm thấy bài viết"
                    : route.page === "saved"
                      ? "Chưa có bài viết đã lưu"
                      : route.id === "mine"
                        ? "Bạn chưa có bài viết nào"
                        : "Cùng bắt đầu một cuộc trao đổi"
                }
                emptyMessage={
                  route.query
                    ? "Thử từ khóa ngắn hơn hoặc tìm trong tất cả môn."
                    : "Bạn có thể đăng bài mới hoặc khám phá thêm các môn học."
                }
                emptyAction={<a className="button secondary" href="#topics">Khám phá môn học</a>}
              />
            </>
          ) : null}

          {route.page === "topics" ? (
            <>
              <header className="surface-heading">
                <p className="eyebrow">Cộng đồng theo môn</p>
                <h2>Khám phá môn học</h2>
                <p className="muted">Theo dõi những chủ đề bạn đang học để lọc bảng tin.</p>
              </header>
              <div className="topics-list">
                {TOPICS.map(topic => (
                  <section className="topic-row" key={topic.id}>
                    <TopicMark topic={topic} small />
                    <div className="topic-row-info">
                      <h3><a href={`#topic/${topic.id}`}>{topic.name}</a></h3>
                      <p className="muted">{topic.description}</p>
                      <small className="muted">
                        {postsSummary.filter(item => item.topicId === topic.id).length} bài viết
                      </small>
                    </div>
                    <button
                      type="button"
                      className={`button ${state.following.includes(topic.id) ? "secondary" : ""}`}
                      onClick={() => follow(topic.id)}
                    >
                      {state.following.includes(topic.id) ? <Check size={15} /> : <Plus size={15} />}
                      {state.following.includes(topic.id) ? "Đang theo dõi" : "Theo dõi"}
                    </button>
                  </section>
                ))}
              </div>
            </>
          ) : null}

          {route.page === "post" && route.id ? (
            <PostDetailView
              key={route.id}
              postId={route.id}
              currentUser={currentUser}
              refreshVersion={postsVersion}
              {...postActions}
            />
          ) : null}

          {route.page === "plans" || (route.page === "plan" && !route.id) ? (
            <div className="plans-surface">
              <PlansHome plans={state.plans} onCreate={() => setDialog({ type: "plan" })} />
            </div>
          ) : null}

          {route.page === "plan" && plan ? (
            <div className="plans-surface">
              <PlanDetail
                key={plan.id}
                plan={plan}
                posts={postsSummary}
                onEdit={() => setDialog({ type: "plan", plan })}
                onDelete={() => setDialog({ type: "delete-plan", plan })}
                onAddTask={(text, due) => updatePlan(plan.id, item => ({ ...item, tasks: [...item.tasks, { id: uid(), text, due, done: false }] }))}
                onChangeTask={(taskId, patch) => updatePlan(plan.id, item => ({ ...item, tasks: item.tasks.map(task => task.id === taskId ? { ...task, ...patch } : task) }))}
                onRemoveTask={taskId => updatePlan(plan.id, item => ({ ...item, tasks: item.tasks.filter(task => task.id !== taskId) }))}
                onUnsave={postId => updatePlan(plan.id, item => ({ ...item, savedPostIds: item.savedPostIds.filter(id => id !== postId) }))}
              />
            </div>
          ) : null}

          {(!["home", "topic", "saved", "topics", "post", "plans", "plan"].includes(route.page) || (route.page === "post" && !route.id) || (route.page === "topic" && !activeTopic) || (route.page === "plan" && route.id && !plan)) ? (
            <Empty title="Nội dung không còn ở đây">
              <p>Bài viết hoặc kế hoạch có thể đã được xóa.</p>
              <a className="button" href="#home">Về bảng tin</a>
            </Empty>
          ) : null}
        </main>
      </div>

      <nav className="threads-bottom-nav" aria-label="Điều hướng nhanh">
        <a href="#home" className={homeActive && !searchOpen ? "active" : ""} aria-label="Bảng tin">
          <Home size={22} />
        </a>
        <button type="button" className={searchOpen ? "active" : ""} aria-label="Tìm kiếm" onClick={openSearch}>
          <Search size={22} />
        </button>
        <button type="button" className="bottom-create" aria-label="Đăng bài mới" onClick={() => createPost()}>
          <Plus size={22} />
        </button>
        <a href="#topics" className={topicsActive ? "active" : ""} aria-label="Môn học">
          <Users size={22} />
        </a>
        <a href="#plans" className={isPlans ? "active" : ""} aria-label="Kế hoạch">
          <ListChecks size={22} />
        </a>
        <a href="#home/mine" className={profileActive ? "active" : ""} aria-label="Cá nhân">
          <User size={22} />
        </a>
      </nav>

      <DevAuthBar />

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
    </div>
  );
}
