# Hextide — Quần Đảo Thương Hội

Game board giao thương trên đảo lục giác (thể loại xây làng, gieo xúc xắc, trao đổi tài nguyên), chơi trên trình duyệt với 3 đối thủ AI. Bàn cờ 3D dựng bằng Three.js; các ô địa hình được tạo trong Blender.

## Chạy

```bash
npm install
npm run dev      # http://127.0.0.1:5188
npm run build    # bản production trong dist/
npm run package  # build rồi đóng gói hextide-itch.zip để up lên itch.io
```

Điều khiển: kéo chuột để xoay bàn cờ, lăn chuột để phóng to; bấm vào điểm sáng vàng để đặt làng/đường/Toán cướp.

## Bản đồ

Ba kích thước: Nhỏ (14 ô), Vừa (19 ô), Lớn (30 ô); mặc định theo số người chơi. Cấu hình nằm ở `MAPS` trong `index.html`.

## Ngôn ngữ

Game có tiếng Anh và tiếng Việt, tự chọn theo trình duyệt; đổi bằng nút 🌐 hoặc thêm `?lang=en` / `?lang=vi` vào địa chỉ. Muốn thêm tiếng khác, chép khối `en` trong `public/i18n.js`, dịch lại và thêm vào `L10N`.

## Cấu trúc

- `index.html` — giao diện, luật chơi, AI
- `public/i18n.js` — toàn bộ chữ trong game (Anh, Việt)
- `src/board3d.js` — cảnh 3D (biển, bầu trời, quân cờ, chọn ô)
- `src/sfx.js` — hiệu ứng âm thanh, tổng hợp bằng Web Audio (không dùng file âm thanh)
- `public/models/tile_*.glb` — 6 ô địa hình xuất từ Blender
- `tools/blender/hextiles.py` — script tạo ô trong Blender:
  `exec(open("tools/blender/hextiles.py").read()); build_all(); export_all()`
- `legacy/index-2d.html` — bản 2D đầu tiên
