# Web Đọc Truyện Đa Nhóm Dịch — SSR

Bản viết lại của `light_novel_html` theo kiến trúc **Server-Side Rendering (SSR)**.

## Kiến trúc

```
src/
  shared/     Types, constants, dữ liệu mẫu và các hàm render HTML dùng chung.
              Không chứa DOM API -> chạy được cả trên server lẫn client.
  server/     HTTP server thuần Node: đọc/ghi CSDL JSON, xử lý lịch hẹn,
              render toàn bộ trang HTML cho mỗi request và cung cấp API.
  client/     Hydration: đọc dữ liệu SSR nhúng sẵn trong HTML, gắn event,
              gọi API khi có thay đổi rồi render lại bằng chung một bộ view.
  styles/     CSS gốc của dự án.
server.mjs    Entry development: SSR handler + Vite middleware (HMR cho client).
data/db.json  CSDL được tạo tự động khi chạy lần đầu (bỏ qua trong git).
```

Server render sẵn danh sách truyện, nhóm dịch, bảng admin và trình đọc ngay trong
HTML trả về (có thể xem bằng `view-source:` hoặc `curl`). Dữ liệu ban đầu cũng được
nhúng trong `<script id="__SSR_DATA__" type="application/json">` để client hydrate
mà không cần fetch lại. Mọi thao tác ghi dữ liệu đều đi qua API (`/api/state`,
`/api/auth/*`, ...) để lần request sau server render đúng trạng thái mới.

Session của mỗi trình duyệt (đăng nhập, truyện đã lưu, tiến độ đọc, ghi chú,
giao diện đọc) được lưu trong `data/db.json` và liên kết bằng cookie `ln_sid`.

## Chạy dự án

```bash
pnpm install
pnpm dev        # http://localhost:3000  (Vite middleware + SSR)
```

Build và chạy production:

```bash
pnpm build      # typecheck + đóng gói client vào dist/client (có manifest)
pnpm start      # server SSR production, đọc asset từ dist/client
```

Tài khoản mẫu: `admin/admin123`, `mod/mod123`, `translator/trans123`, hoặc bất kỳ
tên nào khác (quyền độc giả).

## Điểm khác biệt so với bản SPA gốc

| | SPA gốc | Bản SSR |
|---|---|---|
| HTML ban đầu | Shell trống, JS tự render | Server render đầy đủ nội dung |
| Nguồn dữ liệu | `localStorage` trên từng máy | CSDL JSON trên server + session cookie |
| Điều hướng / lọc | Chỉ client state | URL thật: `/`, `/teams`, `/local`, `/drafts`, `/admin`, `/doc/1?ch=0`; mọi bộ lọc nằm trên query: `?q=...&genre=...&status=...&length=...&team=...&age=...&tag=...` |
| Render | DOM `innerHTML` riêng lẻ | Dùng chung `src/shared/views.ts` cho server & client |
| Bảo mật | Không có | API từ chối ghi dữ liệu dùng chung với tài khoản độc giả |
