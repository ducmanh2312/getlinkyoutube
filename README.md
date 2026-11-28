# getlinkyoutube

Webapp tiếng Việt để lấy URL video công khai từ kênh YouTube.

## Chức năng

- Nhập URL kênh dạng `/@handle`, `/channel/ID`, `/c/name` hoặc `/user/name`.
- Chỉ đọc tab Video; tự phân trang và loại trùng. Không quét tab Shorts hoặc livestream.
- Lưu lịch sử kênh và kết quả bằng `localStorage` trên trình duyệt.
- Lọc tiêu đề, sao chép URL, tải TXT (mỗi URL một dòng).
- Nếu đọc dữ liệu lỗi, giữ kết quả đã lưu; không ghi danh sách chưa hoàn thành.

## Chạy và build

Yêu cầu Node.js >=22.13.

```sh
npm ci
npm run dev
npm run build
npm start
```

Ứng dụng dùng Vinext và Cloudflare Workers. Phần lấy dữ liệu chạy phía server tại `/api/channel`; GitHub Pages thuần tĩnh không thể chạy API này.

- `lib/youtube.mjs`: kiểm tra URL và đọc dữ liệu YouTube có phân trang.
- `lib/ui.ts`: giao diện HTML/CSS/JS và lịch sử trình duyệt.
- `app/api/channel/route.ts`: API cùng nguồn với giao diện.
- `.openai/hosting.json`: định danh triển khai Sites; không chứa thông tin đăng nhập.

Không cần API key. Bộ đọc dùng dữ liệu công khai của YouTube; thay đổi giao diện hoặc giới hạn truy cập từ YouTube có thể khiến truy vấn tạm thời thất bại. Không lấy video riêng tư hoặc video không được hiển thị công khai. Lịch sử chỉ thuộc trình duyệt hiện tại và sẽ mất nếu xóa dữ liệu trang web.

## Triển khai Vercel

Import repository `ducmanh2312/getlinkyoutube` vào Vercel, chọn nhánh `main` và Root Directory là gốc repository. `vercel.json` đã đặt framework Next.js, Build Command `npm run build:vercel`, Install Command `npm ci`, Output Directory `.next`.

Nếu project đã được import trước đây, triển khai commit mới nhất trên `main`. Không dùng output `dist` của Cloudflare. Không cần API key hoặc biến môi trường cho chức năng hiện tại.

Kiểm tra bản Vercel trên máy:

```sh
npm run build:vercel
npm run start:vercel
```

Bản Vercel không yêu cầu đăng nhập ChatGPT từ ứng dụng. Vercel Deployment Protection, nếu bật trong project, được quản lý riêng trong Vercel. YouTube vẫn có thể giới hạn IP máy chủ; build thành công không bảo đảm mọi yêu cầu YouTube sẽ được chấp nhận.
