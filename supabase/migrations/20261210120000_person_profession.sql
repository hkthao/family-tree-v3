-- Hồ sơ người: học vị / đỗ đạt, nghề nghiệp / chức vụ, hoàn cảnh mất (hy sinh, chết trận, mất tích).
-- Theo giáo trình gia phả học: mục "học hành, thi cử, đỗ đạt, chức vụ, địa vị" của phả hệ và 11 chỉ số thống kê cuối bộ phả.
-- Chỉ thành viên đọc được (view persons_public_safe không đổi nên người ngoài dòng họ không thấy các cột này).
alter table public.persons
  add column if not exists education text,
  add column if not exists occupation text,
  add column if not exists death_circumstance text;

alter table public.persons
  drop constraint if exists persons_death_circumstance_check;
alter table public.persons
  add constraint persons_death_circumstance_check
  check (death_circumstance is null or death_circumstance in ('hy_sinh', 'chet_tran', 'mat_tich')),
  add constraint persons_profession_len check (
    char_length(coalesce(education, '')) <= 300 and char_length(coalesce(occupation, '')) <= 300
  );
