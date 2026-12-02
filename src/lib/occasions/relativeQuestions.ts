/**
 * Bộ "Câu hỏi họ hàng": câu hỏi hay gặp dịp Tết × 3 giọng đáp. Nội dung tĩnh, không AI (nguồn: docs/cau-hoi-ho-hang.md).
 * `{goi}` = người hỏi (cô, chú…), `{xung}` = cách mình tự xưng (cháu, con…). Plan: docs/plan-tet-2027.md › P1-E.
 */
export type Tone = "polite" | "funny" | "deflect";

export interface RelativeQuestion {
  id: number;
  q: string;
  a: Record<Tone, string>;
}

export interface RelativeSection {
  title: string;
  items: RelativeQuestion[];
}

export const RELATIVE_SECTIONS: RelativeSection[] = [
  {
    "title": "Chuyện gia đình, hôn nhân",
    "items": [
      {
        "id": 1,
        "q": "Bao giờ lấy chồng, lấy vợ?",
        "a": {
          "polite": "Dạ {xung} cảm ơn {goi} đã quan tâm. Khi nào có tin vui, {xung} sẽ báo {goi} đầu tiên ạ.",
          "funny": "{xung} đang chờ duyên, mà duyên chắc đang kẹt xe đâu đó ạ. Có tin là {xung} báo {goi} liền.",
          "deflect": "Chuyện đó để {xung} tự lo ạ. {goi} ăn miếng bánh chưng đi, năm nay bánh ngon lắm."
        }
      },
      {
        "id": 2,
        "q": "Có người yêu chưa? Dẫn về cho {goi} xem.",
        "a": {
          "polite": "Dạ khi nào có người thích hợp, {xung} sẽ dẫn về cho {goi} xem ạ.",
          "funny": "Dạ có rồi ạ, tên là Công Việc. Hai đứa đang yêu nhau say đắm.",
          "deflect": "Dạ để khi nào có {xung} báo. Dạo này {goi} có khoẻ không ạ?"
        }
      },
      {
        "id": 3,
        "q": "Sao chưa cưới, lớn tuổi rồi.",
        "a": {
          "polite": "Dạ {xung} biết {goi} lo cho {xung}. {xung} đang tìm hiểu, không vội ạ.",
          "funny": "{xung} đang chọn kỹ, chọn đồ cũng phải mất thời gian, huống chi chọn người ạ.",
          "deflect": "Chuyện này cứ để duyên đến ạ. Năm nay {goi} có định đi đâu chơi không?"
        }
      },
      {
        "id": 4,
        "q": "Hai đứa cưới nhau bao lâu rồi, sao chưa...",
        "a": {
          "polite": "Dạ vợ chồng {xung} vẫn đang sống vui vẻ, có gì sẽ báo {goi} ạ.",
          "funny": "Vợ chồng {xung} đang ở giai đoạn \"hưởng thụ\", chưa sẵn sàng trả lời phỏng vấn ạ.",
          "deflect": "Dạ hai vợ chồng vẫn khoẻ. Mời {goi} dùng trà bánh ạ."
        }
      }
    ]
  },
  {
    "title": "Con cái",
    "items": [
      {
        "id": 5,
        "q": "Bao giờ có em bé?",
        "a": {
          "polite": "Dạ vợ chồng {xung} đang tính, khi nào có tin vui sẽ báo cả nhà ạ.",
          "funny": "{xung} đang xin ý kiến sếp tổng, tức là vợ (chồng) {xung} ạ.",
          "deflect": "Cái này vợ chồng {xung} tự quyết ạ. Chúc {goi} năm mới nhiều sức khoẻ."
        }
      },
      {
        "id": 6,
        "q": "Sao chỉ có một đứa, đẻ thêm đi.",
        "a": {
          "polite": "Dạ vợ chồng {xung} thấy vậy là vừa sức rồi ạ. Cảm ơn {goi} đã nghĩ cho {xung}.",
          "funny": "Một đứa mà {xung} đã không có thời gian ngủ rồi, thêm đứa nữa chắc {xung} biến mất luôn ạ.",
          "deflect": "Dạ cái này vợ chồng {xung} tính ạ. Con {xung} hôm nay ngoan lắm, {goi} xem này."
        }
      },
      {
        "id": 7,
        "q": "Sao không có con trai (con gái)?",
        "a": {
          "polite": "Dạ con nào cũng là phúc của vợ chồng {xung} ạ. {xung} thấy vui lắm.",
          "funny": "Trời cho gì {xung} nhận đó ạ. {xung} không đặt hàng được đâu ạ.",
          "deflect": "Dạ con nào {xung} cũng thương ạ. {goi} xem thằng bé (cái bé) đang chơi gì kìa."
        }
      },
      {
        "id": 8,
        "q": "Con sao chưa nói (đi, biết đọc)?",
        "a": {
          "polite": "Dạ mỗi bé một tốc độ ạ. {xung} đang theo dõi và hỏi bác sĩ rồi ạ.",
          "funny": "Bé đang giữ sức, chờ lúc quan trọng mới nói ạ.",
          "deflect": "Dạ {xung} đang để ý ạ. Cảm ơn {goi}, mời {goi} ăn kẹo."
        }
      },
      {
        "id": 9,
        "q": "Dạy con kiểu gì mà... ",
        "a": {
          "polite": "Dạ cảm ơn {goi}. {xung} sẽ cân nhắc, mỗi nhà mỗi cách nuôi ạ.",
          "funny": "Dạ con {xung} đang tự học là chính, {xung} chỉ là trợ giảng thôi ạ.",
          "deflect": "Dạ {xung} nghe rồi ạ. Mình ăn cơm thôi {goi}."
        }
      }
    ]
  },
  {
    "title": "Công việc, tiền bạc",
    "items": [
      {
        "id": 10,
        "q": "Lương bao nhiêu một tháng?",
        "a": {
          "polite": "Dạ cũng đủ cho {xung} sống và để dành chút ạ. {goi} dạo này sức khoẻ thế nào?",
          "funny": "Đủ để Tết này lì xì các cháu, còn cuối tháng thì hơi nhẹ ví ạ.",
          "deflect": "Chuyện tiền bạc {xung} xin giữ riêng ạ. Mình nói chuyện vui Tết đi {goi}."
        }
      },
      {
        "id": 11,
        "q": "Làm công việc gì? Có ổn định không?",
        "a": {
          "polite": "Dạ công việc của {xung} ổn ạ, {xung} đang cố gắng học hỏi thêm.",
          "funny": "Ổn định đến mức mỗi sáng đều phải dậy đi làm ạ.",
          "deflect": "Dạ ổn ạ. Năm nay {goi} có trồng cây gì mới không?"
        }
      },
      {
        "id": 12,
        "q": "Sao không về quê làm cho gần nhà?",
        "a": {
          "polite": "Dạ {xung} cũng nhớ nhà lắm. Hiện công việc của {xung} ở đó nên chưa về được ạ.",
          "funny": "{xung} về quê thì sóng wifi sẽ yếu, nên chưa về được ạ.",
          "deflect": "Dạ {xung} cũng đang cân nhắc ạ. Hôm nay {goi} nấu món gì ngon ạ?"
        }
      },
      {
        "id": 13,
        "q": "Sao không làm nhà nước cho chắc?",
        "a": {
          "polite": "Dạ {xung} cũng thấy hay ạ, nhưng hiện {xung} thấy công việc này hợp với mình hơn.",
          "funny": "Nhà nước chắc chưa sẵn sàng đón {xung} đâu ạ.",
          "deflect": "Dạ để {xung} suy nghĩ thêm ạ. Mời {goi} dùng trà."
        }
      },
      {
        "id": 14,
        "q": "Sao chưa mua nhà, mua xe?",
        "a": {
          "polite": "Dạ {xung} đang để dành dần ạ. Có kế hoạch rồi {xung} sẽ báo {goi} nghe ạ.",
          "funny": "{xung} đang mua từng viên gạch bằng cách... nhịn trà sữa ạ.",
          "deflect": "Dạ từ từ ạ. Năm nay {goi} có định sửa lại nhà không ạ?"
        }
      }
    ]
  },
  {
    "title": "Ngoại hình, sức khoẻ",
    "items": [
      {
        "id": 15,
        "q": "Dạo này sao béo thế?",
        "a": {
          "polite": "Dạ Tết mà {goi}, ăn nhiều chút cho vui. Cảm ơn {goi} nhắc, sau Tết {xung} sẽ để ý ạ.",
          "funny": "{xung} đang tích trữ năng lượng cho cả năm ạ.",
          "deflect": "Dạ {xung} biết rồi ạ. Món này ngon lắm, {goi} thử đi ạ."
        }
      },
      {
        "id": 16,
        "q": "Sao gầy thế, ăn uống đàng hoàng không?",
        "a": {
          "polite": "Dạ {xung} vẫn ăn uống bình thường ạ. Cảm ơn {goi} đã lo cho {xung}.",
          "funny": "{xung} đang theo chế độ \"ăn Tết để bù\" ạ.",
          "deflect": "Dạ {xung} khoẻ mà. {goi} cho {xung} xin thêm bát canh ạ."
        }
      },
      {
        "id": 17,
        "q": "Da sao xấu (mụn) thế?",
        "a": {
          "polite": "Dạ dạo này {xung} thức khuya nhiều ạ. {xung} sẽ chăm sóc lại, cảm ơn {goi}.",
          "funny": "Da {xung} đang \"nổi loạn\", chắc tuổi dậy thì đến muộn ạ.",
          "deflect": "Dạ {xung} biết rồi ạ. Hôm nay trời đẹp, {goi} đi chợ hoa chưa ạ?"
        }
      },
      {
        "id": 18,
        "q": "Sao nhuộm tóc (xăm, đeo khuyên) thế?",
        "a": {
          "polite": "Dạ {xung} thấy hợp nên làm ạ. Cảm ơn {goi} đã góp ý.",
          "funny": "Đây là \"bản cập nhật\" của {xung} để đón năm mới ạ.",
          "deflect": "Dạ vâng ạ. Cho {xung} xin ly nước {goi} nhé."
        }
      }
    ]
  },
  {
    "title": "Học hành",
    "items": [
      {
        "id": 19,
        "q": "Học hành sao rồi? Bao giờ ra trường?",
        "a": {
          "polite": "Dạ {xung} đang cố gắng ạ. Dự kiến năm sau là {xung} ra trường.",
          "funny": "{xung} đang tiến rất chậm nhưng rất chắc ạ.",
          "deflect": "Dạ vẫn ổn ạ. {goi} thử bánh này đi, nhà làm đó ạ."
        }
      },
      {
        "id": 20,
        "q": "Điểm năm nay thế nào?",
        "a": {
          "polite": "Dạ điểm của con cũng khá ạ, con đang cố gắng hơn nữa ạ.",
          "funny": "Dạ con đang tập trung vào điểm \"không phải điểm số\" ạ.",
          "deflect": "Dạ con ổn ạ. Cho con xin thêm tí xôi ạ."
        }
      },
      {
        "id": 21,
        "q": "Sao không học tiếp lên cao học (du học)?",
        "a": {
          "polite": "Dạ {xung} cũng có nghĩ đến ạ, hiện {xung} muốn đi làm một thời gian trước.",
          "funny": "{xung} đã học xong ở trường đời rồi ạ. Bằng cấp để sau.",
          "deflect": "Dạ để {xung} cân nhắc ạ. Mời {goi} ăn thêm giò ạ."
        }
      },
      {
        "id": 22,
        "q": "Sao chọn ngành này, ra làm gì?",
        "a": {
          "polite": "Dạ {xung} thấy hợp với mình ạ. Cảm ơn {goi} đã quan tâm.",
          "funny": "Ngành này chọn {xung} chứ {xung} không chọn đâu ạ.",
          "deflect": "Dạ {xung} thấy ổn ạ. {goi} dạo này có đọc sách gì hay không?"
        }
      }
    ]
  },
  {
    "title": "Chuyện về nhà, về quê",
    "items": [
      {
        "id": 23,
        "q": "Sao năm nay về muộn thế?",
        "a": {
          "polite": "Dạ công việc của {xung} nhiều ạ. {xung} xin lỗi đã để cả nhà chờ.",
          "funny": "Dạ vé tàu xe năm nay như xổ số ạ, {xung} mua được là mừng rồi.",
          "deflect": "Dạ {xung} đã về rồi ạ. Có gì {xung} giúp được {goi} không ạ?"
        }
      },
      {
        "id": 24,
        "q": "Sao không về ăn Tết nhà nội (ngoại) mà ở nhà bên kia?",
        "a": {
          "polite": "Dạ năm nay vợ chồng {xung} chia ra, năm sau sẽ ở bên này ạ. {xung} vẫn nhớ {goi}.",
          "funny": "Dạ {xung} ở đâu cũng có cơm, chỉ cần Tết là được ạ.",
          "deflect": "Dạ năm nay nhà {xung} sắp xếp thế ạ. Mời {goi} ăn bánh."
        }
      },
      {
        "id": 25,
        "q": "Sao không đưa vợ (chồng, con) về chơi?",
        "a": {
          "polite": "Dạ khi nào thu xếp được, {xung} sẽ đưa cả nhà về ạ.",
          "funny": "Dạ họ đang chờ vé máy bay giảm giá ạ.",
          "deflect": "Dạ lần sau ạ. Hôm nay {goi} có khoẻ không ạ?"
        }
      }
    ]
  },
  {
    "title": "Chuyện chung, chuyện hôm nay",
    "items": [
      {
        "id": 26,
        "q": "Năm nay có gì mới không?",
        "a": {
          "polite": "Dạ có nhiều việc nhỏ ạ, {xung} đang cố gắng từng chút. {goi} thì sao ạ?",
          "funny": "Có ạ, {xung} có thêm vài sợi tóc bạc ạ.",
          "deflect": "Dạ cũng như mọi năm ạ. {goi} kể {xung} nghe chuyện nhà mình đi ạ."
        }
      },
      {
        "id": 27,
        "q": "Sao không đi làm quen người này người kia?",
        "a": {
          "polite": "Dạ cảm ơn {goi} đã có lòng. Khi nào cần {xung} sẽ nhờ {goi} ạ.",
          "funny": "Dạ để {xung} học hết bài \"kỹ năng giao tiếp\" trước ạ.",
          "deflect": "Dạ cảm ơn {goi}. Mình chụp tấm ảnh gia đình trước nhé."
        }
      },
      {
        "id": 28,
        "q": "Tết này đi chơi với ai? Sao không ở nhà?",
        "a": {
          "polite": "Dạ {xung} có đi một chút rồi về với cả nhà ạ.",
          "funny": "{xung} đi để \"nạp năng lượng\" rồi về lì xì cả nhà ạ.",
          "deflect": "Dạ {xung} có kế hoạch rồi ạ. Có gì {goi} cần giúp thì nói {xung} nhé."
        }
      }
    ]
  }
];

/** Thay {goi}/{xung} bằng cách gọi người dùng chọn. */
export function fillAnswer(text: string, goi: string, xung: string): string {
  return text.split("{goi}").join(goi).split("{xung}").join(xung);
}
