/**
 * Tuỳ chọn riêng cho mọi truy vấn của cây cộng đồng. Cây này là dữ liệu CHUNG, nhiều người sửa liên tục, nên khác với mặc định của app
 * (làm tươi 4 giờ, không tải lại khi mở lại): ở đây dữ liệu coi là cũ sau 15 giây và được tải lại mỗi khi màn hình mở lại.
 * Đặt ở từng truy vấn (không đổi queryClient dùng chung) để không ảnh hưởng chức năng dòng họ.
 */
export const COMMUNITY_QUERY = {
  staleTime: 15_000,
  refetchOnMount: true,
} as const;
