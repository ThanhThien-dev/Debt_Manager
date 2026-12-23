# Đưa app lên Vercel và cài trên điện thoại

## 1. Lấy dữ liệu hiện tại
Mở `index.html` cũ trên máy tính như mọi khi, bấm **Sao lưu**. Giữ file `sao-luu-no-....json` cho bước 4. Không đưa file này lên GitHub.

## 2. Tạo dự án trên Vercel
1. Đẩy code lên GitHub (nên để repo **Private**). `.gitignore` đã chặn dữ liệu nợ, ảnh hợp đồng và khóa ký.
2. Trên Vercel: **Add New → Project**, chọn repo.
3. **Root Directory: chọn `web`**. Framework Preset: **Other**. Bấm Deploy.

## 3. Nối database
1. Trong dự án, vào **Storage**, tạo database **Upstash for Redis** rồi **Connect** với dự án. Vercel tự thêm các biến kết nối.
2. Vào **Deployments**, chọn bản mới nhất → **Redeploy** để nhận các biến vừa thêm.

## 4. Nạp dữ liệu
Mở địa chỉ `https://ten-app.vercel.app` trên máy tính, bấm **Khôi phục** và chọn file ở bước 1. Góc trên hiện "Đã đồng bộ" là xong.

## 5. Cài trên điện thoại
1. Chép `QuanLyNo.apk` sang điện thoại Android (từ Android 8), mở file và cho phép cài từ nguồn này.
2. Lần đầu mở, nhập địa chỉ Vercel (địa chỉ chính của dự án, không phải địa chỉ của từng lần deploy).
3. Dữ liệu tự tải về.

## Cần nhớ
- Từ nay dùng bản Vercel ở mọi máy. File `index.html` cũ không đồng bộ.
- Khi sửa giao diện trong `web/`, chỉ cần deploy lại, không phải cài lại APK.
- App không có mật khẩu: ai biết địa chỉ Vercel đều xem và sửa được dữ liệu. Đặt tên dự án khó đoán (ví dụ thêm một chuỗi ngẫu nhiên) và không chia sẻ địa chỉ.
- Lộ địa chỉ: vào **Settings → Domains** trên Vercel, đổi sang địa chỉ khác và xóa địa chỉ cũ, rồi nhập địa chỉ mới trong app.
- Cất `android/khoa.jks` và `android/khoa.pass` ở nơi an toàn. Mất hai file này thì không cập nhật đè APK được, phải gỡ ra cài lại.
