import { msg } from "@lingui/core/macro";
import type { MessageDescriptor } from "@lingui/core";

import { SITE_ORIGIN } from "@/lib/pageTitle";

/**
 * Ảnh đại diện mẫu (cắt từ hình bậc thang bằng scripts/avatar-mau.mjs, nằm ở public/avatar-mau).
 * Hồ sơ chỉ lưu LINK vào persons.photo_path, không chép file vào kho ảnh. Link https đầy đủ nên mọi nơi đọc ảnh
 * (app, trang chia sẻ, sách PDF) coi như ảnh ngoài sẵn có: không ký, không xoá.
 */
const BASE = `${SITE_ORIGIN}/avatar-mau/`;

export const presetUrl = (name: string): string => `${BASE}${name}.webp`;
export const isPresetAvatar = (path: string | null | undefined): boolean =>
  !!path && path.startsWith(BASE);

type Group = { label: MessageDescriptor; male: string[]; female: string[] };

export const AVATAR_PRESET_GROUPS: Group[] = [
  {
    label: msg`Ông bà, cụ`,
    male: [
      "to-nam-1",
      "to-nam-2",
      "to-nam-3",
      "to-nam-4",
      "to-nam-5",
      "to-nam-6",
      "cu-ong-hien-dai",
    ],
    female: [
      "to-nu-1",
      "to-nu-2",
      "to-nu-3",
      "to-nu-4",
      "to-nu-5",
      "cu-ba-hien-dai",
    ],
  },
  {
    label: msg`Người lớn`,
    male: [
      "hien-dai-nam",
      "ban-than-nam",
      "thanh-nien-nam",
      "con-nam",
      "trung-nien-nam-co",
    ],
    female: [
      "hien-dai-nu",
      "ban-than-nu",
      "thanh-nien-nu",
      "thanh-nien-nu-hai",
      "con-nu",
      "trung-nien-nu-co",
    ],
  },
  {
    label: msg`Trẻ em`,
    male: ["chau-nam", "chat", "chut", "lai-ton", "nhi-ton-nam"],
    female: ["chau-nu", "chat-nu", "lai-ton-nu", "be-gai-co"],
  },
  {
    label: msg`Nghề nghiệp`,
    male: [
      "bac-si-nam",
      "giao-vien-nam",
      "bo-doi-nam",
      "nong-dan-nam",
      "nho-si-nam",
      "thuong-nhan-nam",
      "thay-cung",
      "nha-su",
    ],
    female: [
      "bac-si-nu",
      "giao-vien-nu",
      "bo-doi-nu",
      "nong-dan-nu",
      "nho-si-nu",
      "thuong-nhan-nu",
    ],
  },
  {
    label: msg`Cổ trang hoàng tộc, quan võ`,
    male: [
      "hoang-toc-nam",
      "hoang-tu",
      "hoang-tu-be",
      "quan-lai-nam",
      "vo-tuong-nam",
    ],
    female: [
      "hoang-toc-nu",
      "cong-chua",
      "cong-chua-be",
      "quan-lai-nu",
      "nu-quan",
      "vo-tuong-nu",
    ],
  },
];
