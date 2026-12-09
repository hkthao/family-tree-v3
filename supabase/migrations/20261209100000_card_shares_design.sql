-- Thiệp chúc gửi một người: lưu THIẾT KẾ (mẫu, khổ, giọng văn, chữ ký…) để mở lại và sửa thiệp đã tạo
-- (trang /thiep/:id/edit). Sửa xong ghi đè ảnh theo cùng token nên link đã gửi vẫn dùng được.
alter table public.card_shares
  add column if not exists design jsonb;

-- Xoá thiệp thì xoá luôn ảnh trong thư mục `<clan_id>/` của họ (cùng luật với tải lên / ghi đè).
drop policy if exists "card-shares delete member" on storage.objects;
create policy "card-shares delete member"
  on storage.objects for delete to authenticated
  using (bucket_id = 'card-shares' and public.card_shares_object_clan_member(name));
