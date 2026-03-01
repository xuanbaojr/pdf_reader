# PDF Reader

Ứng dụng đọc PDF trên nền web với giao diện ghi chú dạng sticky note, highlight văn bản và điều khiển chuyển trang ngay trên từng trang.

![Giao diện tổng quan - Upload và danh sách PDF](docs/pdf-reader-overview.png)

![Xem PDF với ghi chú và thanh công cụ](docs/pdf-reader-viewer.png)

## Tính năng

- **Upload & quản lý PDF**: Kéo thả hoặc chọn file (tối đa 10MB), xem danh sách file đã tải lên.
- **Xem PDF**: Zoom, chuyển trang (toolbar trên + nút Trang trước/Trang sau ở góc dưới phải mỗi trang).
- **Ghi chú dạng sticky note**:
  - Tạo note: double-click trên trang để tạo note mới.
  - Mỗi note có nhiều section (subnote); mỗi section có thể có nhiều comment.
  - Kéo note bằng **ghim đỏ** (góc trên phải) để di chuyển; sau khi kéo, note không tự mở.
  - Giao diện giấy ghi chú vàng, góc cong, có ghim đỏ.
- **Comment cho subnote**: Click vào một subnote → nút "Add comment" ở góc dưới phải trong ô subnote → thêm/xóa comment.
- **Highlight**: Bút highlight (đỏ, vàng, xanh), vẽ lên vùng chọn hoặc vẽ tay; đổi màu, xóa highlight.
- **Phông chữ**: Chọn font (Georgia, v.v.) cho nội dung PDF.
- **Reading clock**: Hiển thị thời gian đọc (ví dụ 00:45) và tạm dừng/tiếp tục.

## Công nghệ

- **Next.js 14** (App Router), **React 18**, **TypeScript**
- **react-pdf** + **pdfjs-dist** để render PDF
- **Tailwind CSS**, **Radix UI**, **lucide-react**
- Lưu highlight, note, font, thời gian đọc trong **localStorage**

## Chạy dự án

```bash
# Cài đặt
npm install

# Chạy development
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000). Build production: `npm run build` rồi `npm start`.

## Cấu trúc chính

- `app/` – Trang chủ, API upload/list/files
- `components/` – PdfViewer, PdfUploader, NotesOverlay, HighlightOverlay, ReadingClock, …
- `lib/` – Lưu/đọc highlight, note, font, reading time
- `types/` – Định nghĩa PdfNote, NoteSubsection, SubnoteComment, TextHighlight, …
