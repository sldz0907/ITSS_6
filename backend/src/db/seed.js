import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { databaseSchema, pool } from "./pool.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SEED_USERS = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    email: "minhanh@cunghoc.edu.vn",
    display_name: "Minh Anh",
    role: "student",
    initials: "MA",
    color: "purple",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    email: "duchuy@cunghoc.edu.vn",
    display_name: "Đức Huy",
    role: "student",
    initials: "DH",
    color: "blue",
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    email: "admin@cunghoc.edu.vn",
    display_name: "Minh Lộc",
    role: "admin",
    initials: "ML",
    color: "green",
  },
];

const SEED_TOPICS = [
  { id: "web", name: "Công nghệ Web", short: "WEB", course_code: "IT4409", color: "blue", description: "Frontend, backend và những điều bạn học được khi xây dựng một website." },
  { id: "network", name: "Lập trình mạng", short: "NET", course_code: "IT4060", color: "green", description: "Socket, giao thức mạng và cách các ứng dụng kết nối với nhau." },
  { id: "database", name: "Cơ sở dữ liệu", short: "DB", course_code: "IT3090", color: "orange", description: "Thiết kế dữ liệu, SQL và tối ưu truy vấn qua các bài tập thực tế." },
  { id: "oop", name: "Lập trình hướng đối tượng", short: "OOP", course_code: "IT3100", color: "purple", description: "Cùng tìm hiểu mô hình đối tượng, Java và các nguyên lý thiết kế." },
  { id: "algorithm", name: "Cấu trúc dữ liệu & Giải thuật", short: "DSA", course_code: "IT3011", color: "pink", description: "Chia sẻ cách tư duy, lựa chọn cấu trúc dữ liệu và giải bài tập." },
];

const SEED_POSTS = [
  {
    id: "aaaa1111-1111-4111-8111-111111111101",
    author_id: SEED_USERS[0].id,
    topic_id: "web",
    kind: "Câu hỏi",
    title: "Khi nào nên dùng useEffect và khi nào tính trực tiếp lúc render?",
    content: "Điều đã thử: Mình đã tách hàm lọc bài viết theo chủ đề và thử đặt trong useEffect để đồng bộ lại danh sách.\n\nVướng mắc hiện tại: Mỗi lần đổi tab đều bị render dư 1 nhịp và nhấp nháy khung loading. Mọi người thường xử lý lọc dữ liệu đồng bộ như thế nào?",
    source_name: "React Docs",
    source_url: "https://react.dev/learn/synchronizing-with-effects",
    attachment_name: "Synchronizing with Effects",
    minutes_ago: 20,
  },
  {
    id: "aaaa1111-1111-4111-8111-111111111102",
    author_id: SEED_USERS[1].id,
    topic_id: "web",
    kind: "Tài liệu",
    title: "Tổng quan luồng HTTP Request – Response cho người mới làm Web",
    content: "Tài liệu giải thích rõ cấu trúc header, method GET/POST và các mã trạng thái HTTP thường gặp khi làm backend.",
    source_name: "MDN Web Docs",
    source_url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview",
    attachment_name: "An overview of HTTP",
    minutes_ago: 55,
  },
  {
    id: "aaaa1111-1111-4111-8111-111111111103",
    author_id: SEED_USERS[1].id,
    topic_id: "network",
    kind: "Câu hỏi",
    title: "Vì sao một lần recv() trên TCP socket chưa chắc nhận đủ gói tin?",
    content: "Điều đã thử: Mình đã tăng kích thước buffer từ 1024 lên 4096 byte.\n\nVướng mắc hiện tại: Khi gửi chuỗi JSON dài qua TCP vẫn bị tách thành 2 lần nhận. Mọi người thường dùng dấu phân cách hay gửi kèm độ dài thông điệp?",
    source_name: "Python Docs",
    source_url: "https://docs.python.org/3/howto/sockets.html",
    attachment_name: "Socket Programming HOWTO",
    minutes_ago: 90,
  },
  {
    id: "aaaa1111-1111-4111-8111-111111111104",
    author_id: SEED_USERS[0].id,
    topic_id: "network",
    kind: "Tài liệu",
    title: "Tài liệu tra cứu các bước bắt tay 3 bước TCP và kiểm soát luồng",
    content: "Bài viết tổng hợp trực quan các cờ SYN, ACK, FIN giúp dễ đối chiếu khi đọc log trên Wireshark.",
    source_name: "IETF RFC Editor",
    source_url: "https://www.rfc-editor.org/rfc/rfc9293",
    attachment_name: "Transmission Control Protocol (RFC 9293)",
    minutes_ago: 135,
  },
  {
    id: "aaaa1111-1111-4111-8111-111111111105",
    author_id: SEED_USERS[0].id,
    topic_id: "database",
    kind: "Chia sẻ",
    title: "Cách phân biệt INNER JOIN và LEFT JOIN khi viết truy vấn báo cáo",
    content: "Trước đây mình hay bị sót bản ghi chưa có dữ liệu liên kết vì dùng INNER JOIN mặc định. Vẽ sơ đồ hai tập hợp giúp nhớ nhanh khi nào cần giữ toàn bộ bảng trái.",
    source_name: "PostgreSQL Docs",
    source_url: "https://www.postgresql.org/docs/current/tutorial-join.html",
    attachment_name: "PostgreSQL Joins Tutorial",
    minutes_ago: 180,
  },
  {
    id: "aaaa1111-1111-4111-8111-111111111106",
    author_id: SEED_USERS[1].id,
    topic_id: "database",
    kind: "Tài liệu",
    title: "Bộ bài tập SQLBolt luyện nhanh JOIN, GROUP BY và Subquery",
    content: "Trang này cho chạy trực tiếp câu lệnh SQL trên trình duyệt, rất tiện để ôn lại trước bài kiểm tra giữa kỳ.",
    source_name: "SQLBolt",
    source_url: "https://sqlbolt.com/",
    attachment_name: "SQLBolt — Interactive SQL Lessons",
    minutes_ago: 230,
  },
  {
    id: "aaaa1111-1111-4111-8111-111111111107",
    author_id: SEED_USERS[0].id,
    topic_id: "oop",
    kind: "Câu hỏi",
    title: "Khi nào nên dùng Interface thay vì Abstract Class trong Java?",
    content: "Điều đã thử: Mình đã thử gom các thuộc tính chung vào lớp trừu tượng nhưng lớp con lại cần mở rộng thêm hành vi từ nhiều nguồn.\n\nVướng mắc hiện tại: Làm sao phân định rạch ròi giữa quan hệ is-a và capability trong bài tập quản lý thư viện?",
    source_name: "Oracle Java Tutorials",
    source_url: "https://docs.oracle.com/javase/tutorial/java/IandI/abstract.html",
    attachment_name: "Interfaces and Inheritance",
    minutes_ago: 280,
  },
  {
    id: "aaaa1111-1111-4111-8111-111111111108",
    author_id: SEED_USERS[1].id,
    topic_id: "oop",
    kind: "Chia sẻ",
    title: "Tách Adapter cho tầng dữ liệu giúp đổi backend mà không sửa UI",
    content: "Áp dụng mẫu Adapter và Dependency Inversion giúp phần giao diện hoàn toàn độc lập với nơi lưu trữ dữ liệu phía dưới.",
    source_name: "Refactoring Guru",
    source_url: "https://refactoring.guru/design-patterns/adapter",
    attachment_name: "Adapter Pattern Guide",
    minutes_ago: 340,
  },
  {
    id: "aaaa1111-1111-4111-8111-111111111109",
    author_id: SEED_USERS[1].id,
    topic_id: "algorithm",
    kind: "Câu hỏi",
    title: "Phân tích độ phức tạp BFS và DFS khi biểu diễn bằng danh sách kề",
    content: "Điều đã thử: Mình đã tự đếm số lần lặp qua đỉnh và cạnh trên giấy.\n\nVướng mắc hiện tại: Khi nào đồ thị đủ dày để dùng ma trận kề lợi hơn danh sách kề?",
    source_name: "VisuAlgo",
    source_url: "https://visualgo.net/en/dfsbfs",
    attachment_name: "Graph Traversal Visualizations",
    minutes_ago: 400,
  },
  {
    id: "aaaa1111-1111-4111-8111-111111111110",
    author_id: SEED_USERS[0].id,
    topic_id: "algorithm",
    kind: "Tài liệu",
    title: "Tổng hợp cấu trúc dữ liệu cây tìm kiếm và quy hoạch động cơ bản",
    content: "Nguồn tài liệu có ví dụ từng bước kèm độ phức tạp thời gian và bộ nhớ cho các bài toán thi lập trình.",
    source_name: "CP-Algorithms",
    source_url: "https://cp-algorithms.com/",
    attachment_name: "CP-Algorithms",
    minutes_ago: 470,
  },
];

const DEMO_STUDENTS = [
  { ...SEED_USERS[0], email: "demo-a@cunghoc.example", passwordEnv: "DEMO_STUDENT_A_PASSWORD" },
  { ...SEED_USERS[1], email: "demo-b@cunghoc.example", passwordEnv: "DEMO_STUDENT_B_PASSWORD" },
];

function readSeedAccounts() {
  const connectionString = String(process.env.DATABASE_URL || "").trim();
  let hostname;
  try {
    hostname = new URL(connectionString).hostname;
  } catch {
    throw new Error("Cần cấu hình DATABASE_URL là một URI PostgreSQL hợp lệ.");
  }

  const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
  const explicitDemo = DEMO_STUDENTS.some(user => Boolean(process.env[user.passwordEnv]));
  const useLocalFixtures = isLoopback && process.env.NODE_ENV !== "production" && !explicitDemo;
  if (useLocalFixtures) {
    return { useLocalFixtures, accounts: SEED_USERS.map(user => ({ ...user, password: "123456" })) };
  }

  if (!databaseSchema || databaseSchema === "public") {
    throw new Error("Dữ liệu demo trực tuyến cần DB_SCHEMA riêng, ví dụ cunghoc_a.");
  }
  const accounts = DEMO_STUDENTS.map(user => {
    const password = process.env[user.passwordEnv] || "";
    if (password.trim().length < 16 || Buffer.byteLength(password, "utf8") > 72) {
      throw new Error(`${user.passwordEnv} cần ít nhất 16 ký tự và tối đa 72 byte.`);
    }
    return { ...user, password };
  });
  if (accounts[0].password === accounts[1].password) {
    throw new Error("Hai tài khoản demo phải dùng mật khẩu khác nhau.");
  }
  return { useLocalFixtures, accounts };
}

function demoFixtureId(id) {
  // Demo fixtures must not attach to records installed by the legacy local seed.
  const hex = createHash("sha256").update(`cung-hoc-a-demo:${id}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

async function seedData(client, accounts, useLocalFixtures) {
  const schemaSql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  if (databaseSchema) {
    await client.query(`create schema if not exists "${databaseSchema}"`);
  }
  await client.query(schemaSql);
  const userIds = new Map();
  const fixtureId = useLocalFixtures ? id => id : demoFixtureId;

  for (const user of accounts) {
    const passwordHash = await bcrypt.hash(user.password, 10);
    await client.query(
      `insert into users (email, password_hash, display_name, role, initials, color)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (email) do nothing`,
      [user.email, passwordHash, user.display_name, user.role, user.initials, user.color]
    );
    const { rows: [storedUser] } = await client.query(
      "select id, role, password_hash from users where email = $1",
      [user.email]
    );
    if (!storedUser) {
      throw new Error(`Không xác định được tài khoản mẫu ${user.email}.`);
    }
    if (!useLocalFixtures && (storedUser.role !== "student" || !(await bcrypt.compare(user.password, storedUser.password_hash)))) {
      throw new Error(`Tài khoản ${user.email} đã tồn tại với quyền hoặc thông tin đăng nhập khác.`);
    }
    userIds.set(user.id, storedUser.id);
  }

  for (const topic of SEED_TOPICS) {
    await client.query(
      `insert into topics (id, name, short, course_code, color, description)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (id) do update set course_code = excluded.course_code`,
      [topic.id, topic.name, topic.short, topic.course_code, topic.color, topic.description]
    );
  }

  const initialFollows = [
    [SEED_USERS[0].id, "web"],
    [SEED_USERS[0].id, "network"],
    [SEED_USERS[1].id, "network"],
    [SEED_USERS[1].id, "database"],
    [SEED_USERS[2].id, "web"],
  ];
  for (const [userId, topicId] of initialFollows) {
    if (!userIds.has(userId)) continue;
    await client.query(
      `insert into topic_follows (user_id, topic_id)
       values ($1, $2)
       on conflict (user_id, topic_id) do nothing`,
      [userIds.get(userId), topicId]
    );
  }

  const now = Date.now();
  const sampleYears = ["2025-2026", "2025-2026", "2024-2025", "2024-2025", "2023-2024"];
  for (let idx = 0; idx < SEED_POSTS.length; idx++) {
    const post = SEED_POSTS[idx];
    const academicYear = post.academic_year || sampleYears[idx % sampleYears.length];
    const createdAt = new Date(now - post.minutes_ago * 60000).toISOString();
    const attachment = {
      name: post.attachment_name,
      url: post.source_url,
      source: post.source_name,
    };
    await client.query(
      `insert into posts (id, author_id, topic_id, kind, academic_year, title, content, source_name, source_url, attachment, created_at, updated_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11, $11)
       on conflict (id) do update set academic_year = excluded.academic_year`,
      [
        fixtureId(post.id),
        userIds.get(post.author_id),
        post.topic_id,
        post.kind,
        academicYear,
        post.title,
        post.content,
        post.source_name,
        post.source_url,
        JSON.stringify(attachment),
        createdAt,
      ]
    );
  }

  await client.query(
    `insert into comments (id, post_id, author_id, content, source_name, source_url, created_at)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (id) do nothing`,
    [
      fixtureId("bbbb1111-1111-4111-8111-111111111101"),
      fixtureId(SEED_POSTS[0].id),
      userIds.get(SEED_USERS[1].id),
      "Nếu danh sách đã có sẵn trong state thì bạn tính trực tiếp biến đã lọc ngay trong thân component, không cần useEffect đâu. Cách này vừa bỏ được 1 nhịp render thừa vừa tránh nhấp nháy loading.",
      "React Docs — You Might Not Need an Effect",
      "https://react.dev/learn/you-might-not-need-an-effect",
      new Date(now - 12 * 60000).toISOString(),
    ]
  );

  await client.query(
    `insert into comments (id, post_id, author_id, content, created_at)
     values ($1, $2, $3, $4, $5)
     on conflict (id) do nothing`,
    [
      fixtureId("bbbb1111-1111-4111-8111-111111111102"),
      fixtureId(SEED_POSTS[2].id),
      userIds.get(SEED_USERS[0].id),
      "Mình hay gửi 4 byte độ dài gói tin ở đầu thông điệp rồi đọc vòng lặp cho đủ số byte đó. Làm vậy tránh được lỗi cắt giữa chừng khi chuỗi có ký tự xuống dòng.",
      new Date(now - 60 * 60000).toISOString(),
    ]
  );

  const planMinhAnhId = fixtureId("cccc1111-1111-4111-8111-111111111101");
  const planDucHuyId = fixtureId("cccc2222-2222-4222-8222-222222222202");

  await client.query(
    `insert into plans (id, owner_id, topic_id, title, goal)
     values ($1, $2, 'web', 'Xây website đầu tiên', 'Nắm chắc luồng HTTP Request – Response và quản lý state React gọn gàng.')
     on conflict (id) do nothing`,
    [planMinhAnhId, userIds.get(SEED_USERS[0].id)]
  );
  await client.query(
    `insert into plans (id, owner_id, topic_id, title, goal)
     values ($1, $2, 'network', 'Làm chủ lập trình TCP Socket', 'Hiểu cơ chế đóng gói thông điệp và xử lý nhiều kết nối đồng thời.')
     on conflict (id) do nothing`,
    [planDucHuyId, userIds.get(SEED_USERS[1].id)]
  );

  await client.query(
    `insert into plan_tasks (id, plan_id, text, due, done)
     values
       ($3, $1, 'Ôn lại HTML ngữ nghĩa và bố cục Grid', '', true),
       ($4, $1, 'Thực hành gửi request và đọc response', '', false),
       ($5, $2, 'Đọc lại cơ chế bắt tay 3 bước TCP', '', true)
     on conflict (id) do nothing`,
    [
      planMinhAnhId,
      planDucHuyId,
      fixtureId("dddd1111-1111-4111-8111-111111111101"),
      fixtureId("dddd1111-1111-4111-8111-111111111102"),
      fixtureId("dddd2222-2222-4222-8222-222222222201"),
    ]
  );

  await client.query(
    `insert into plan_saved_posts (id, plan_id, post_id, title, topic_id, source_name, source_url)
     values ($1, $2, $3, $4, 'web', 'MDN Web Docs', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview')
     on conflict (plan_id, post_id) do nothing`,
    [
      fixtureId("eeee1111-1111-4111-8111-111111111101"),
      planMinhAnhId,
      fixtureId(SEED_POSTS[1].id),
      SEED_POSTS[1].title,
    ]
  );
}

async function runSeed() {
  const { accounts, useLocalFixtures } = readSeedAccounts();
  const client = await pool.connect();
  try {
    await client.query("begin");
    await seedData(client, accounts, useLocalFixtures);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
  console.log(`Đã khởi tạo schema và nạp dữ liệu mẫu Cùng Học A cho ${accounts.length} tài khoản.`);
}

try {
  await runSeed();
} catch (error) {
  console.error("Lỗi khi chạy seed dữ liệu:", error.code || error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
