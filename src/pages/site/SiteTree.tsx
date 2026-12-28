import { useNavigate, useSearchParams } from "react-router-dom";

import { ShareTree } from "@/components/share/ShareTree";
import { sitePagePath } from "@/lib/siteSections";

import { useSite } from "./siteContext";

/**
 * Cây gia phả của trang dòng họ: dùng nguyên khối cây của màn Share (chọn người trung tâm, Tuỳ chọn cây, 2D/3D,
 * hướng dẫn, xuất ảnh, toàn màn hình); xem hồ sơ bằng cách bấm vào thẻ. Khung có chiều cao cố định vì cây tự
 * kéo/phóng trong khung.
 */
export default function SiteTree() {
  const { data, base } = useSite();
  const [sp] = useSearchParams();
  const navigate = useNavigate();
  return (
    <div className="flex h-[calc(100dvh-9rem)] min-h-[28rem] flex-col lg:h-[calc(100dvh-4rem)] lg:min-h-[34rem]">
      <ShareTree
        data={data}
        initialFocal={sp.get("p")}
        onOpenProfile={(id) => navigate(sitePagePath(base, "person", id))}
      />
    </div>
  );
}
