import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Bell, BookOpen, Bookmark, Check, ChevronRight, FileText, GraduationCap, HelpCircle, Home, ListChecks, LogIn, LogOut, Menu, MessageCircle, Moon, Plus, Search, ShieldAlert, Sun, Users, X } from "lucide-react";
import { ACADEMIC_YEARS, searchable, TOPICS, topicById } from "./model";
import { useAuth } from "./api/authApi.js";
import { ERROR_CODES, isApiError } from "./api/httpClient.js";
import { notificationApi } from "./api/notificationApi.js";
import { topicApi } from "./api/topicApi.js";
import { Avatar, Empty, Modal, TopicMark } from "./components/UI";
import { AuthModal } from "./components/AuthModal.jsx";
import { ModerationView, ReportPostDialog } from "./components/Moderation.jsx";
import { DeletePostDialog, PostDetailView, PostEditor, PostFeed, SavePostDialog } from "./components/Posts";
import { DeletePlanDialog, PlanDetail, PlanEditor, PlansHome } from "./components/Plans";

const GUEST_USER = { id: "", name: "Khách", initials: "?", color: "blue", role: "guest" };

function readRoute() {
  const [path, query] = location.hash.slice(1).split("?");
  const parts = (path || "home").split("/").map(value => { try { return decodeURIComponent(value); } catch { return value; } });
  const params = new URLSearchParams(query);
  return {
    page: parts[0],
    id: parts[1] || "",
    extra: parts[2] || "",
    query: params.get("q") || "",
    topic: params.get("topic") || "",
    year: params.get("year") || "",
    docs: params.get("docs") === "1",
  };
}
function feedUrl(page, id, query, extraParams = {}) {
  const path = `#${page}${id ? `/${encodeURIComponent(id)}` : ""}`;
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (extraParams.topic) params.set("topic", extraParams.topic);
  if (extraParams.year) params.set("year", extraParams.year);
  if (extraParams.docs) params.set("docs", "1");
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}
function Composer({ user, onCreate }) {
  return <section className="card composer-card">
    <div className="composer-top">
      <Avatar user={user} />
      <button type="button" onClick={() => onCreate("Câu hỏi")}>
        {user.id ? `Bạn đang vướng mắc gì ở môn học, ${user.name}?` : "Đặt câu hỏi, chia sẻ tài liệu hoặc kinh nghiệm học tập…"}
      </button>
      <button type="button" className="button composer-ask-btn" onClick={() => onCreate("Câu hỏi")}>
        <Plus size={16} /> Đăng bài
      </button>
    </div>
    <div className="composer-actions">
      <button type="button" onClick={() => onCreate("Câu hỏi")}><MessageCircle size={16} /> Đặt câu hỏi</button>
      <button type="button" onClick={() => onCreate("Tài liệu")}><FileText size={16} /> Chia sẻ tài liệu</button>
      <button type="button" onClick={() => onCreate("Chia sẻ")}><GraduationCap size={17} /> Kinh nghiệm</button>
    </div>
  </section>;
}
export default function App() {
  const { currentUser, isAdmin, signOut } = useAuth();
  const displayUser = currentUser || GUEST_USER;
  const [topicsList, setTopicsList] = useState(TOPICS.map(t => ({ ...t, post_count: 0 })));
  const [followedIds, setFollowedIds] = useState([]);
  const [route, setRoute] = useState(readRoute);
  const [dialog, setDialog] = useState(null);
  const [toast, setToast] = useState("");
  const [search, setSearch] = useState(route.query);
  const [postsVersion, setPostsVersion] = useState(0);
  const [plansVersion, setPlansVersion] = useState(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [showQuickGuide, setShowQuickGuide] = useState(() => {
    try {
      return localStorage.getItem("cunghoc-hide-guide") !== "1";
    } catch {
      return true;
    }
  });
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("cunghoc-theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });
  const main = useRef(null);

  function notify(text) { setToast(text); }
  function toggleTheme() { setTheme(prev => (prev === "dark" ? "light" : "dark")); }

  function dismissGuide() {
    setShowQuickGuide(false);
    try { localStorage.setItem("cunghoc-hide-guide", "1"); } catch {}
  }

  useEffect(() => {
    if (!currentUser?.id) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    let cancelled = false;
    notificationApi.list().then(data => {
      if (cancelled) return;
      setNotifications(data.notifications || []);
      setUnreadCount(Number(data.unreadCount || 0));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [currentUser?.id, postsVersion, route.page, route.id]);

  async function handleOpenNotification(notif) {
    setNotifOpen(false);
    if (!notif.is_read) {
      try {
        await notificationApi.markRead(notif.id);
        setNotifications(prev => prev.map(n => (n.id === notif.id ? { ...n, is_read: true } : n)));
        setUnreadCount(prev => Math.max(0, prev - 1));
      } catch {}
    }
    if (notif.post_id) {
      location.hash = `#post/${notif.post_id}`;
    }
  }

  async function handleMarkAllRead() {
    try {
      await notificationApi.markRead("");
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {}
  }

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem("cunghoc-theme", theme); } catch {}
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0B0C0E" : "#FAF9F6");
  }, [theme]);

  useEffect(() => {
    function navigate() {
      setRoute(readRoute());
      setDialog(null);
      setMobileNavOpen(false);
      window.scrollTo({ top: 0 });
      main.current?.focus({ preventScroll: true });
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);

  useEffect(() => { setSearch(route.query); }, [route.query]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(""), 3500); return () => clearTimeout(timer); }, [toast]);

  useEffect(() => {
    let cancelled = false;
    topicApi.listTopicsWithFollows().then(data => {
      if (cancelled) return;
      if (Array.isArray(data.topics) && data.topics.length > 0) setTopicsList(data.topics);
      setFollowedIds(Array.isArray(data.followedTopicIds) ? data.followedTopicIds : []);
    }).catch(() => {
      if (!cancelled) setFollowedIds([]);
    });
    return () => { cancelled = true; };
  }, [currentUser?.id, postsVersion]);

  const activeTopic = route.page === "topic" ? (topicsList.find(t => t.id === route.id) || topicById(route.id)) : null;
  const isPlans = ["plan", "plans"].includes(route.page);
  const isFeed = ["home", "topic", "saved"].includes(route.page);
  const following = followedIds.map(id => topicsList.find(t => t.id === id) || topicById(id)).filter(Boolean);
  const exactTopic = TOPICS.find(topic => searchable(topic.name) === searchable(route.query.trim()));
  const hasFilterActive = Boolean(route.query || route.topic || route.year || route.docs);

  const feedTab =
    route.page === "saved"
      ? "saved"
      : route.page === "home" && route.id === "mine"
        ? "mine"
        : route.page === "home" && route.id === "resources"
          ? "resources"
          : route.page === "home" && !route.id && !route.topic && !route.year && !route.query
            ? "for-you"
            : "all";

  const feedFilters = { tab: feedTab };
  if (activeTopic) {
    feedFilters.topicId = activeTopic.id;
  } else if (route.topic) {
    feedFilters.topicId = route.topic;
  } else if (exactTopic) {
    feedFilters.topicId = exactTopic.id;
  }
  if (route.year) {
    feedFilters.academicYear = route.year;
  }
  if (route.docs || feedTab === "resources") {
    feedFilters.hasSource = true;
  }
  if (route.query.trim() && !exactTopic) {
    feedFilters.q = route.query.trim();
  }

  useEffect(() => { document.title = `${activeTopic?.name || (isPlans ? "Kế hoạch học tập" : route.page === "moderation" ? "Kiểm duyệt nội dung" : "Cộng đồng học tập")} · Cùng Học A`; }, [route.page, route.id]);
  useEffect(() => {
    if (route.page === "plans" && route.id === "new") {
      if (!currentUser) {
        setDialog({ type: "auth", mode: "signin" });
      } else {
        setDialog({ type: "plan", topicId: topicById(route.extra)?.id || "" });
      }
    }
  }, [route.page, route.id, route.extra, currentUser?.id]);

  async function follow(topicId) {
    try {
      const isCurrentlyFollowed = followedIds.includes(topicId);
      const result = isCurrentlyFollowed
        ? await topicApi.unfollowTopic(topicId)
        : await topicApi.followTopic(topicId);
      setFollowedIds(result.followedTopicIds || []);
      notify(result.followed ? "Đã theo dõi chủ đề." : "Đã bỏ theo dõi chủ đề.");
    } catch (err) {
      if (isApiError(err) && err.code === ERROR_CODES.UNAUTHORIZED) {
        notify("Vui lòng đăng nhập để theo dõi môn học.");
        setDialog({ type: "auth", mode: "signin" });
      } else {
        notify("Không thể cập nhật trạng thái theo dõi.");
      }
    }
  }
  function createPost(kind = "Câu hỏi") {
    if (!currentUser) {
      notify("Vui lòng đăng nhập để đăng bài viết.");
      setDialog({ type: "auth", mode: "signin" });
      return;
    }
    setDialog({ type: "post", topicId: activeTopic?.id || "", kind });
  }
  function openCreatePlan() {
    if (!currentUser) {
      notify("Vui lòng đăng nhập để tạo kế hoạch học tập.");
      setDialog({ type: "auth", mode: "signin" });
      return;
    }
    setDialog({ type: "plan" });
  }
  const postActions = {
    onEdit: item => setDialog({ type: "post", post: item }),
    onDelete: item => setDialog({ type: "delete-post", post: item }),
    onSaveToPlan: item => setDialog({ type: "save-post", post: item }),
    onReport: item => setDialog({ type: "report-post", post: item }),
    onRequireAuth: () => setDialog({ type: "auth", mode: "signin" }),
  };

  function searchSubmit(event) {
    event.preventDefault();
    location.hash = feedUrl(
      activeTopic ? "topic" : "home",
      activeTopic?.id || "all",
      search.trim(),
      { topic: activeTopic ? "" : route.topic, year: route.year, docs: route.docs }
    );
  }
  function updateFilterParam(patch) {
    const targetPage = activeTopic ? "topic" : "home";
    const targetId = activeTopic ? activeTopic.id : (route.page === "home" ? (route.id || "all") : "all");
    location.hash = feedUrl(targetPage, targetId, route.query, {
      topic: patch.topic !== undefined ? patch.topic : (activeTopic ? "" : route.topic),
      year: patch.year !== undefined ? patch.year : route.year,
      docs: patch.docs !== undefined ? patch.docs : route.docs,
    });
  }
  function clearAllFilters() {
    setSearch("");
    location.hash = activeTopic ? `#topic/${activeTopic.id}` : "#home/all";
  }
  async function handleSignOut() {
    await signOut();
    notify("Đã đăng xuất khỏi tài khoản.");
  }

  const showEmptyFollowPrompt = !following.length && route.page === "home" && !route.id && !hasFilterActive;
  const knownRoutes = ["home", "topic", "saved", "topics", "post", "plans", "plan", "moderation"];
  const isMainFeedHome = isFeed && !activeTopic && route.page !== "saved" && route.id !== "mine";

  return <>
    <a className="skip-link" href="#main-content" onClick={event => {
      event.preventDefault();
      main.current?.focus();
    }}>Bỏ qua đến nội dung chính</a>
    <div className="app-shell">
      <header className="mobile-topbar">
        <button
          type="button"
          className="icon-button mobile-menu-btn"
          aria-label="Mở menu điều hướng"
          aria-expanded={mobileNavOpen}
          onClick={() => setMobileNavOpen(true)}
        >
          <Menu size={20} />
        </button>
        <a className="brand" href="#home">
          <span className="brand-icon" aria-hidden="true"><BookOpen size={18} /></span>
          <span translate="no">Cùng<span>Học</span></span>
        </a>
        <div className="mobile-topbar-actions">
          <button
            type="button"
            className="icon-button"
            aria-label={theme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
            title={theme === "dark" ? "Giao diện sáng" : "Giao diện tối"}
            onClick={toggleTheme}
          >
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          {currentUser ? (
            <a href="#home/mine" className="mobile-account-link" aria-label={`Bài viết của ${displayUser.name}`}>
              <Avatar user={displayUser} small />
            </a>
          ) : (
            <button type="button" className="button secondary mobile-auth-btn" onClick={() => setDialog({ type: "auth", mode: "signin" })}>
              <LogIn size={15} /> Đăng nhập
            </button>
          )}
        </div>
      </header>
      {mobileNavOpen ? <div className="sidebar-backdrop" onClick={() => setMobileNavOpen(false)} /> : null}
      <aside className={`sidebar${mobileNavOpen ? " open" : ""}`} aria-label="Không gian học tập">
        <div className="sidebar-brand-row">
          <a className="brand" href="#home" onClick={() => setMobileNavOpen(false)}>
            <span className="brand-icon" aria-hidden="true"><BookOpen size={18} /></span>
            <span translate="no">Cùng<span>Học</span></span>
          </a>
          <button
            type="button"
            className="icon-button sidebar-close-btn"
            aria-label="Đóng menu"
            onClick={() => setMobileNavOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <div className="sidebar-account">
          <div className="profile-row">
            {currentUser ? (
              <a className="profile-link" href="#home/mine" onClick={() => setMobileNavOpen(false)}>
                <Avatar user={displayUser} small />
                <span>
                  <strong>{displayUser.name}</strong>
                  <small>{isAdmin ? "Quản lý cộng đồng" : "Thành viên"}</small>
                </span>
              </a>
            ) : (
              <div className="profile-link">
                <Avatar user={displayUser} small />
                <span>
                  <strong>Khách</strong>
                  <small>Chế độ xem cộng đồng</small>
                </span>
              </div>
            )}
            <div className="profile-actions">
              {currentUser ? (
                <button
                  type="button"
                  className="icon-button notif-btn"
                  aria-label="Thông báo trả lời"
                  aria-expanded={notifOpen}
                  onClick={() => setNotifOpen(v => !v)}
                >
                  <Bell size={16} />
                  {unreadCount > 0 ? <span className="notif-badge">{unreadCount > 9 ? "9+" : unreadCount}</span> : null}
                </button>
              ) : null}
              <button
                type="button"
                className="icon-button"
                aria-label={theme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
                title={theme === "dark" ? "Giao diện sáng" : "Giao diện tối"}
                onClick={toggleTheme}
              >
                {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
              </button>
            </div>
          </div>
          {currentUser && notifOpen ? (
            <div className="notif-popover" role="region" aria-label="Thông báo">
              <div className="notif-head">
                <strong>Thông báo ({unreadCount} mới)</strong>
                {unreadCount > 0 ? (
                  <button type="button" className="link-btn" onClick={handleMarkAllRead}>
                    Đánh dấu đã đọc
                  </button>
                ) : null}
              </div>
              {notifications.length ? (
                <ul className="notif-list">
                  {notifications.map(n => (
                    <li key={n.id}>
                      <button
                        type="button"
                        className={`notif-item${n.is_read ? "" : " unread"}`}
                        onClick={() => handleOpenNotification(n)}
                      >
                        <span className="notif-msg">{n.message}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted small" style={{ padding: "8px 0" }}>Chưa có thông báo mới.</p>
              )}
            </div>
          ) : null}
        </div>
        <nav className="side-nav" aria-label="Điều hướng chính">
          <a className={route.page === "home" && route.id !== "mine" ? "active" : ""} href="#home" onClick={() => setMobileNavOpen(false)}><Home size={18} /> Bảng tin</a>
          <a className={route.page === "topics" ? "active" : ""} href="#topics" onClick={() => setMobileNavOpen(false)}><Users size={18} /> Môn học</a>
          <a className={isPlans ? "active" : ""} href="#plans" onClick={() => setMobileNavOpen(false)}><ListChecks size={18} /> Kế hoạch học tập</a>
          <a className={route.page === "saved" ? "active" : ""} href="#saved" onClick={() => setMobileNavOpen(false)}><Bookmark size={18} /> Bài viết đã lưu</a>
          <a className={route.id === "mine" ? "active" : ""} href="#home/mine" onClick={() => setMobileNavOpen(false)}><MessageCircle size={18} /> Bài viết của tôi</a>
          {isAdmin ? <a className={route.page === "moderation" ? "active" : ""} href="#moderation" onClick={() => setMobileNavOpen(false)}><ShieldAlert size={18} /> Kiểm duyệt</a> : null}
        </nav>
        <div className="side-section-heading"><h2>Môn học đang theo dõi</h2><a href="#topics" aria-label="Quản lý môn theo dõi" onClick={() => setMobileNavOpen(false)}><Plus size={16} /></a></div>
        <nav className="topic-nav">{following.map(topic => <a key={topic.id} href={`#topic/${topic.id}`} className={activeTopic?.id === topic.id ? "active" : ""} onClick={() => setMobileNavOpen(false)}><TopicMark topic={topic} small /><span>{topic.name}</span><ChevronRight size={14} /></a>)}</nav>
        {!following.length ? <p className="muted small side-empty-note">Theo dõi môn học để cá nhân hóa bảng tin.</p> : null}
        <div className="sidebar-bottom-action">
          {currentUser ? (
            <button
              type="button"
              className="button secondary full sidebar-logout-btn"
              onClick={() => setDialog({ type: "signout" })}
            >
              <LogOut size={15} /> Đăng xuất
            </button>
          ) : (
            <button
              type="button"
              className="button secondary full sidebar-auth-btn"
              onClick={() => {
                setMobileNavOpen(false);
                setDialog({ type: "auth", mode: "signin" });
              }}
            >
              <LogIn size={15} /> Đăng nhập / Đăng ký
            </button>
          )}
        </div>
        <p className="sidebar-footer">Cùng Học A · Cộng đồng học tập</p>
      </aside>
      <div className="workspace-main">
        <main id="main-content" ref={main} className="main" tabIndex={-1}>
          {isFeed && (route.page !== "topic" || activeTopic) ? <>
            {activeTopic ? (
              <section className="card topic-banner"><div className="topic-banner-accent" /><div className="topic-banner-body"><TopicMark topic={activeTopic} /><div><p className="eyebrow">Cộng đồng môn học</p><h1>{activeTopic.name}</h1><p>{activeTopic.description}</p></div>
                <button className={`button ${followedIds.includes(activeTopic.id) ? "secondary" : ""}`} onClick={() => follow(activeTopic.id)}>{followedIds.includes(activeTopic.id) ? <Check size={17} /> : <Plus size={17} />}{followedIds.includes(activeTopic.id) ? "Đang theo dõi" : "Theo dõi"}</button></div></section>
            ) : !isMainFeedHome ? (
              <header className="page-heading"><div><p className="eyebrow">Không gian cá nhân</p><h1>{route.page === "saved" ? "Bài viết đã lưu" : "Bài viết của tôi"}</h1><p>{route.page === "saved" ? "Những bài viết bạn đã lưu vào kế hoạch học tập." : "Quản lý các câu hỏi và tài liệu bạn đã chia sẻ."}</p></div></header>
            ) : null}
            <Composer user={displayUser} onCreate={createPost} />
            {isMainFeedHome && showQuickGuide ? (
              <div className="guide-strip" role="region" aria-label="Hướng dẫn nhanh cho người mới">
                <span className="guide-strip-text">
                  <HelpCircle size={15} aria-hidden="true" />
                  <span>
                    <strong>Mới dùng Cùng Học?</strong> Bạn có thể{" "}
                    <a className="guide-inline-link" href="#home/resources">tìm tài liệu theo mã môn &amp; năm học</a>,{" "}
                    <button type="button" className="guide-inline-link" onClick={() => createPost("Câu hỏi")}>đặt câu hỏi</button>{" "}
                    (tự gợi ý tránh trùng) hoặc{" "}
                    <a className="guide-inline-link" href="#plans">lưu bài vào kế hoạch học tập</a> kèm ghi chú riêng.
                  </span>
                </span>
                <button type="button" className="icon-button" aria-label="Ẩn hướng dẫn" onClick={dismissGuide}>
                  <X size={15} />
                </button>
              </div>
            ) : !isMainFeedHome ? null : (
              <div className="guide-reopen-row">
                <button type="button" className="link-btn small" onClick={() => setShowQuickGuide(true)}>
                  <HelpCircle size={14} /> Hướng dẫn nhanh
                </button>
              </div>
            )}
          <div className="search-filter-group">
            <form className="main-search-bar" role="search" onSubmit={searchSubmit}>
              <Search size={17} aria-hidden="true" />
              <input
                name="search"
                type="search"
                autoComplete="off"
                aria-label="Tìm bài viết, mã môn và năm học"
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Tìm bài viết, mã môn (IT4409, WEB…), năm học…"
                maxLength={120}
              />
              <button type="submit" aria-label="Tìm kiếm">
                <ArrowRight size={16} />
              </button>
            </form>
          <div className="filter-bar">
            {!activeTopic && route.page !== "saved" ? (
              <select
                aria-label="Lọc theo môn học"
                value={route.topic}
                onChange={event => updateFilterParam({ topic: event.target.value })}
              >
                <option value="">Tất cả môn học</option>
                {topicsList.map(topic => (
                  <option key={topic.id} value={topic.id}>
                    {topic.course_code ? `${topic.course_code} · ` : ""}{topic.name}
                  </option>
                ))}
              </select>
            ) : null}
            <select
              aria-label="Lọc theo năm học"
              value={route.year}
              onChange={event => updateFilterParam({ year: event.target.value })}
            >
              <option value="">Tất cả năm học</option>
              {ACADEMIC_YEARS.map(year => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
            <label className="filter-check">
              <input
                type="checkbox"
                checked={route.docs}
                onChange={event => updateFilterParam({ docs: event.target.checked })}
              />
              <span>Chỉ xem bài có tài liệu / link nguồn</span>
            </label>
            {hasFilterActive ? (
              <button type="button" className="button secondary filter-reset-btn" onClick={clearAllFilters}>
                Xóa bộ lọc
              </button>
            ) : null}
          </div>
          </div>
          {route.query ? <div className="search-result"><span>Kết quả tìm kiếm cho “{route.query}”</span><a href={feedUrl(route.page, route.id, "", { topic: route.topic, docs: route.docs })}>Xóa từ khóa</a></div> : null}
          <nav className="feed-tabs" aria-label="Lọc bảng tin">{(activeTopic ? [{ href: feedUrl("topic", activeTopic.id, route.query, { docs: route.docs }), label: "Bài viết trong môn", active: true }]
            : [{ href: feedUrl("home", "", route.query, { topic: route.topic, docs: route.docs }), label: "Dành cho bạn", active: route.page === "home" && !route.id },
              { href: feedUrl("home", "all", route.query, { topic: route.topic, docs: route.docs }), label: "Tất cả", active: route.id === "all" },
              { href: feedUrl("home", "resources", route.query, { topic: route.topic }), label: "Tài liệu", active: route.id === "resources" }]).map(item => <a key={item.href} href={item.href} className={item.active ? "active" : ""}>{item.label}</a>)}
            <small><span className="sort-dot" /> Mới nhất</small></nav>
          {showEmptyFollowPrompt ? (
            <div className="notice feed-follow-notice">
              <strong>Bạn chưa theo dõi môn học nào.</strong>
              <p>Chọn các môn bạn quan tâm để cá nhân hóa bảng tin hoặc xem toàn bộ bài viết cộng đồng.</p>
              <div className="button-row" style={{ marginTop: "8px" }}>
                <a className="button secondary" href="#topics">Chọn môn quan tâm</a>
                <a className="button" href="#home/all">Xem tất cả bài viết</a>
              </div>
            </div>
          ) : null}
          <PostFeed
            filters={feedFilters}
            currentUser={currentUser}
            refreshVersion={postsVersion}
            onEdit={postActions.onEdit}
            onDelete={postActions.onDelete}
            onSaveToPlan={postActions.onSaveToPlan}
            onReport={postActions.onReport}
            onRequireAuth={postActions.onRequireAuth}
            emptyTitle={hasFilterActive ? "Không tìm thấy bài viết phù hợp" : route.page === "saved" ? "Chưa có bài viết đã lưu" : route.id === "mine" ? "Bạn chưa có bài viết nào" : "Cùng bắt đầu một cuộc trao đổi"}
            emptyMessage={hasFilterActive ? "Hãy thử đổi từ khóa ngắn hơn hoặc xóa bộ lọc đang áp dụng." : "Bạn có thể đăng câu hỏi hoặc khám phá thêm các môn học."}
            emptyAction={hasFilterActive ? <button type="button" className="button secondary" onClick={clearAllFilters}>Xóa bộ lọc</button> : <a className="button secondary" href="#topics">Khám phá môn học</a>}
          />
        </> : null}
        {route.page === "topics" ? <><header className="page-heading"><div><p className="eyebrow">Tìm cộng đồng của bạn</p><h1>Khám phá môn học</h1><p>Theo dõi những chủ đề bạn muốn tìm hiểu.</p></div></header>
          <form className="main-search-bar" role="search" onSubmit={searchSubmit}>
            <Search size={17} aria-hidden="true" />
            <input
              name="search"
              type="search"
              autoComplete="off"
              aria-label="Tìm bài viết, mã môn và năm học"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Tìm bài viết, mã môn (IT4409, WEB…), năm học…"
              maxLength={120}
            />
            <button type="submit" aria-label="Tìm kiếm">
              <ArrowRight size={16} />
            </button>
          </form>
          <div className="topics-grid">{topicsList.map(topic => <section className="card topic-card" key={topic.id}><div className="topic-card-head"><TopicMark topic={topic} />{topic.course_code ? <span className="meta-pill mono">{topic.course_code}</span> : null}</div><h2><a href={`#topic/${topic.id}`}>{topic.name}</a></h2><p>{topic.description}</p>
            <small>{topic.post_count ?? 0} bài viết</small><button className={`button ${followedIds.includes(topic.id) ? "secondary" : ""}`} onClick={() => follow(topic.id)}>{followedIds.includes(topic.id) ? <Check size={17} /> : <Plus size={17} />}{followedIds.includes(topic.id) ? "Đang theo dõi" : "Theo dõi"}</button></section>)}</div></> : null}
        {route.page === "post" && route.id ? (
          <PostDetailView
            key={route.id}
            postId={route.id}
            currentUser={currentUser}
            refreshVersion={postsVersion}
            onRequireAuth={() => setDialog({ type: "auth", mode: "signin" })}
            {...postActions}
          />
        ) : null}
        {route.page === "plans" || (route.page === "plan" && !route.id) ? (
          <PlansHome
            currentUser={currentUser}
            refreshVersion={plansVersion}
            onCreate={openCreatePlan}
            onRequireAuth={() => setDialog({ type: "auth", mode: "signin" })}
          />
        ) : null}
        {route.page === "plan" && route.id ? (
          <PlanDetail
            key={route.id}
            planId={route.id}
            currentUser={currentUser}
            refreshVersion={plansVersion}
            onEdit={planObj => setDialog({ type: "plan", plan: planObj })}
            onDelete={planObj => setDialog({ type: "delete-plan", plan: planObj })}
            onPlanMutated={() => setPlansVersion(v => v + 1)}
            onRequireAuth={() => setDialog({ type: "auth", mode: "signin" })}
          />
        ) : null}
        {route.page === "moderation" ? (
          <ModerationView
            currentUser={currentUser}
            onModerated={updated => {
              setPostsVersion(v => v + 1);
              notify(updated.is_hidden ? "Đã ẩn bài viết khỏi cộng đồng." : "Đã khôi phục hiển thị bài viết.");
            }}
            onRequireAuth={() => setDialog({ type: "auth", mode: "signin" })}
          />
        ) : null}
        {(!knownRoutes.includes(route.page) || (route.page === "post" && !route.id) || (route.page === "topic" && !activeTopic)) ?
          <Empty title="Nội dung không còn ở đây"><p>Bài viết hoặc đường dẫn bạn mở không tồn tại.</p><a className="button" href="#home">Về bảng tin</a></Empty> : null}
        </main>
      </div>
    </div>
    {dialog?.type === "signout" ? (
      <Modal title="Đăng xuất khỏi tài khoản?" onClose={() => setDialog(null)}>
        <div className="form-stack">
          <p>
            Bạn sẽ đăng xuất khỏi tài khoản <strong>{displayUser.name}</strong> và cần đăng nhập lại để đăng bài, bình luận hoặc quản lý kế hoạch học tập.
          </p>
          <div className="button-row">
            <button type="button" className="button secondary" onClick={() => setDialog(null)}>
              Hủy
            </button>
            <button
              type="button"
              className="button danger"
              onClick={async () => {
                setDialog(null);
                await handleSignOut();
              }}
            >
              <LogOut size={15} /> Đăng xuất
            </button>
          </div>
        </div>
      </Modal>
    ) : null}
    {dialog?.type === "auth" ? (
      <AuthModal
        initialMode={dialog.mode}
        onSuccess={(user, mode) => {
          setDialog(null);
          notify(mode === "signup" ? `Chào mừng ${user.name} gia nhập Cùng Học!` : `Đã đăng nhập với tên ${user.name}.`);
        }}
        onClose={() => setDialog(null)}
      />
    ) : null}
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
    {dialog?.type === "plan" ? (
      <PlanEditor
        key={dialog.plan?.id || "new-plan"}
        plan={dialog.plan}
        topicId={dialog.topicId}
        onSaved={(saved, isEdit) => {
          setPlansVersion(v => v + 1);
          setDialog(null);
          location.hash = `#plan/${saved.id}`;
          notify(isEdit ? "Đã cập nhật kế hoạch." : "Đã tạo kế hoạch học tập.");
        }}
        onClose={() => setDialog(null)}
      />
    ) : null}
    {dialog?.type === "save-post" ? (
      <SavePostDialog
        post={dialog.post}
        currentUser={currentUser}
        onSaved={() => {
          setPlansVersion(v => v + 1);
          setDialog(null);
          notify("Đã lưu bài viết vào kế hoạch.");
        }}
        onRequireAuth={() => setDialog({ type: "auth", mode: "signin" })}
        onClose={() => setDialog(null)}
      />
    ) : null}
    {dialog?.type === "report-post" ? (
      <ReportPostDialog
        post={dialog.post}
        currentUser={currentUser}
        onReported={() => {
          setDialog(null);
          notify("Đã gửi báo cáo tới quản lý cộng đồng.");
        }}
        onRequireAuth={() => setDialog({ type: "auth", mode: "signin" })}
        onClose={() => setDialog(null)}
      />
    ) : null}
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
    {dialog?.type === "delete-plan" ? (
      <DeletePlanDialog
        plan={dialog.plan}
        onDeleted={() => {
          setPlansVersion(v => v + 1);
          setDialog(null);
          location.hash = "#plans";
          notify("Đã xóa kế hoạch.");
        }}
        onClose={() => setDialog(null)}
      />
    ) : null}
    {toast ? <div className="toast" role="status" aria-live="polite"><Check size={17} aria-hidden="true" />{toast}</div> : null}
  </>;
}
