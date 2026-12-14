# Cùng Học A

Ứng dụng Full-stack gồm `backend/` (Node.js + Express + PostgreSQL) và `frontend/` (React + Vite).

## Chạy Backend
```powershell
cd backend
npm install
copy .env.example .env
# Điền DATABASE_URL và JWT_SECRET trong backend/.env
npm run seed
npm run dev
```

## Chạy Frontend
```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

## Tài khoản mẫu khi chạy với PostgreSQL cục bộ

Mật khẩu mẫu cục bộ là `123456`.

- Sinh viên A: `minhanh@cunghoc.edu.vn`
- Sinh viên B: `duchuy@cunghoc.edu.vn`
- Quản lý: `admin@cunghoc.edu.vn`

## Render và Supabase

- Dùng cấu hình [render.yaml](render.yaml) với nhánh `main` và gói Free. Điền `DATABASE_URL` từ **Session pooler** của project Supabase trong Render. Render tạo `JWT_SECRET` cho backend.
- Để nạp dữ liệu mẫu, dùng cùng `DATABASE_URL` trong `backend/.env`, đặt `DB_SCHEMA=cunghoc_a` và điền hai mật khẩu riêng vào `DEMO_STUDENT_A_PASSWORD` và `DEMO_STUDENT_B_PASSWORD`. Chạy `npm run seed` từ `backend/`. Hai tài khoản thử là `demo-a@cunghoc.example` và `demo-b@cunghoc.example`.
- Kiểm tra `/api/health`, `/api/topics` và `/api/posts?tab=all` trên backend. Đặt `VITE_API_URL` trong môi trường Production của Vercel bằng URL gốc của Render rồi triển khai lại frontend.
