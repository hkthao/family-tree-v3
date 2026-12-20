/**
 * Lời chúc Tết dựng sẵn theo người nhận × giọng văn (nguồn: docs/mau-dip-le.md › C).
 * NHÁP — nội dung cần chủ dự án duyệt trước khi hiện cho người dùng.
 * Placeholder: {xung_ho} (con, cháu, em…), {ten} (tên người nhận), {nam}, {chu_ky}.
 */
export type GreetingAudience =
  | "ong_ba"
  | "cha_me"
  | "anh_chi_em"
  | "co_di_chu_bac"
  | "nho_tuoi"
  | "thay_co"
  | "dong_nghiep"
  | "sep"
  | "ban_be"
  | "nguoi_yeu";

export type GreetingTone = "formal" | "warm" | "funny";

export interface Greeting {
  audience: GreetingAudience;
  tone: GreetingTone;
  text: string;
}

export const GREETINGS: Greeting[] = [
  {
    audience: "ong_ba",
    tone: "formal",
    text: "Nhân dịp xuân {nam}, {xung_ho} kính chúc ông bà năm mới sức khoẻ dồi dào, tâm an, phúc thọ vẹn toàn. {xung_ho} luôn nhớ ơn và mong được về sum họp bên ông bà.",
  },
  {
    audience: "ong_ba",
    tone: "formal",
    text: "{xung_ho} kính chúc ông bà một năm mới an khang, thịnh vượng, trường thọ. Mong ông bà luôn mạnh khoẻ để con cháu còn được ở bên lâu thật lâu.",
  },
  {
    audience: "ong_ba",
    tone: "formal",
    text: "Xuân sang, {xung_ho} kính chúc ông bà dồi dào sức khoẻ, tinh thần luôn vui tươi, con cháu quây quần hiếu thảo.",
  },
  {
    audience: "ong_ba",
    tone: "warm",
    text: "Năm mới {xung_ho} chúc ông bà thật nhiều sức khoẻ, ăn ngon ngủ yên, vui với con cháu thật nhiều ạ.",
  },
  {
    audience: "ong_ba",
    tone: "warm",
    text: "{xung_ho} thương ông bà lắm. Năm mới ông bà khoẻ nhé, {xung_ho} sẽ về thăm ông bà sớm.",
  },
  {
    audience: "ong_ba",
    tone: "warm",
    text: "Chúc ông bà năm mới khoẻ mạnh, nhớ uống thuốc đúng giờ và đừng ngại gọi cho {xung_ho} khi cần gì nhé ạ.",
  },
  {
    audience: "ong_ba",
    tone: "funny",
    text: "Năm mới chúc ông bà khoẻ như voi, trẻ như măng, và nhớ lì xì {xung_ho} thật dày ạ.",
  },
  {
    audience: "ong_ba",
    tone: "funny",
    text: "{xung_ho} chúc ông bà năm Mùi này hiền như dê mà khoẻ như trâu, còn lì xì thì phải hào phóng nhất họ ạ.",
  },
  {
    audience: "cha_me",
    tone: "formal",
    text: "{xung_ho} kính chúc cha mẹ một năm mới an khang, mạnh khoẻ. Cảm ơn cha mẹ đã luôn che chở cho {xung_ho}. {xung_ho} sẽ cố gắng hơn nữa để cha mẹ yên lòng.",
  },
  {
    audience: "cha_me",
    tone: "formal",
    text: "Nhân dịp xuân {nam}, {xung_ho} kính chúc cha mẹ năm mới sức khoẻ, bình an, vạn sự như ý. Công ơn cha mẹ {xung_ho} xin ghi nhớ trọn đời.",
  },
  {
    audience: "cha_me",
    tone: "formal",
    text: "{xung_ho} kính chúc cha mẹ năm mới tràn đầy niềm vui, gia đạo êm ấm, con cái hiếu thuận.",
  },
  {
    audience: "cha_me",
    tone: "warm",
    text: "Năm mới bố mẹ khoẻ nhé, {xung_ho} thương bố mẹ nhiều. {xung_ho} hứa sẽ về ăn Tết đủ.",
  },
  {
    audience: "cha_me",
    tone: "warm",
    text: "Chúc bố mẹ năm mới vui khoẻ, đừng làm việc quá sức nữa nhé. Có {xung_ho} lo rồi ạ.",
  },
  {
    audience: "cha_me",
    tone: "warm",
    text: "Cảm ơn bố mẹ đã vất vả cả năm. Năm mới {xung_ho} chúc bố mẹ thảnh thơi, ăn ngon, ngủ ngon.",
  },
  {
    audience: "cha_me",
    tone: "funny",
    text: "Năm mới chúc bố mẹ trẻ ra mười tuổi, và nhớ là {xung_ho} vẫn còn nợ bố mẹ một phong bao lì xì ngược ạ.",
  },
  {
    audience: "cha_me",
    tone: "funny",
    text: "Chúc bố mẹ năm Mùi ăn Tết no nê, không phải hỏi {xung_ho} bao giờ có người yêu nhé.",
  },
  {
    audience: "anh_chi_em",
    tone: "formal",
    text: "{xung_ho} chúc {ten} năm mới an khang, công việc hanh thông, gia đình hạnh phúc, vạn sự như ý.",
  },
  {
    audience: "anh_chi_em",
    tone: "formal",
    text: "Nhân dịp xuân {nam}, {xung_ho} chúc {ten} và gia đình một năm mới nhiều sức khoẻ, thành công và may mắn.",
  },
  {
    audience: "anh_chi_em",
    tone: "warm",
    text: "Năm mới chúc {ten} khoẻ mạnh, vui vẻ, được như ý trong mọi việc. Mình luôn ở đây nếu cần nhé.",
  },
  {
    audience: "anh_chi_em",
    tone: "warm",
    text: "Tết này về quê nhớ đi sớm nhé {ten}, cả nhà đợi đủ mặt mới ăn.",
  },
  {
    audience: "anh_chi_em",
    tone: "funny",
    text: "Năm mới chúc {ten} tiền vào như nước, tình yêu rực rỡ, mong ít deadline và nhiều chuyến đi.",
  },
  {
    audience: "anh_chi_em",
    tone: "funny",
    text: "Chúc {ten} năm Mùi ăn không béo, ngủ không muộn, đi làm có lương và Tết nào cũng được lì xì.",
  },
  {
    audience: "co_di_chu_bac",
    tone: "formal",
    text: "{xung_ho} chúc {ten} một năm mới vạn sự như ý, gia đạo bình an, con cháu thảo hiền.",
  },
  {
    audience: "co_di_chu_bac",
    tone: "formal",
    text: "Nhân dịp xuân {nam}, {xung_ho} kính chúc {ten} và gia đình sức khoẻ dồi dào, làm ăn thuận lợi, an khang thịnh vượng.",
  },
  {
    audience: "co_di_chu_bac",
    tone: "formal",
    text: "{xung_ho} kính chúc {ten} năm mới nhiều niềm vui, tài lộc đầy nhà, con cái học hành tấn tới.",
  },
  {
    audience: "co_di_chu_bac",
    tone: "warm",
    text: "Năm mới {xung_ho} chúc {ten} thật khoẻ, vui và luôn tươi như hoa nhé ạ.",
  },
  {
    audience: "co_di_chu_bac",
    tone: "warm",
    text: "Mấy năm nay {xung_ho} ít về thăm, năm nay {xung_ho} hứa sẽ ghé nhà {ten} sớm. Chúc {ten} năm mới bình an.",
  },
  {
    audience: "co_di_chu_bac",
    tone: "funny",
    text: "{xung_ho} chúc {ten} năm Mùi lì xì rộng tay, còn {xung_ho} nhận lì xì thì không bao giờ từ chối ạ.",
  },
  {
    audience: "co_di_chu_bac",
    tone: "funny",
    text: "Chúc {ten} năm mới khoẻ như dê núi, giàu như dê vàng, và đừng hỏi {xung_ho} bao giờ cưới nhé.",
  },
  {
    audience: "nho_tuoi",
    tone: "warm",
    text: "Chúc {ten} ăn chóng, chóng lớn, ngoan ngoãn, học giỏi. Chúc cháu năm mới nhiều niềm vui, lì xì đây.",
  },
  {
    audience: "nho_tuoi",
    tone: "warm",
    text: "Năm mới chúc con ngoan, khoẻ, học giỏi và luôn nhớ hỏi thăm ông bà nhé.",
  },
  {
    audience: "nho_tuoi",
    tone: "warm",
    text: "Chúc {ten} năm mới thật nhiều niềm vui, chăm ngoan, ăn nhiều rau xanh để cao hơn cả bố mẹ nhé.",
  },
  {
    audience: "nho_tuoi",
    tone: "formal",
    text: "Chúc {ten} năm mới bình an, học tập tấn tới, luôn là niềm tự hào của gia đình.",
  },
  {
    audience: "nho_tuoi",
    tone: "funny",
    text: "Chúc {ten} năm Mùi ăn ngon, ngủ ngoan, được nghỉ học nhiều và bố mẹ không biết điểm thi ạ.",
  },
  {
    audience: "nho_tuoi",
    tone: "funny",
    text: "Lì xì đây, nhưng điều kiện là năm nay con phải nhớ gọi {xung_ho} ba tiếng một ngày nhé.",
  },
  {
    audience: "thay_co",
    tone: "formal",
    text: "Nhân dịp xuân mới {xung_ho} kính chúc thầy cô năm mới sức khoẻ, hạnh phúc và thành công. {xung_ho} luôn biết ơn những điều thầy cô đã dạy.",
  },
  {
    audience: "thay_co",
    tone: "formal",
    text: "{xung_ho} kính chúc thầy cô một năm Đinh Mùi an khang, vạn sự như ý, tiếp tục gieo những hạt giống tốt cho nhiều thế hệ học trò.",
  },
  {
    audience: "thay_co",
    tone: "warm",
    text: "Năm mới {xung_ho} chúc thầy cô thật nhiều sức khoẻ và niềm vui. Cảm ơn thầy cô đã luôn dìu dắt {xung_ho}.",
  },
  {
    audience: "thay_co",
    tone: "warm",
    text: "Mỗi dịp Tết {xung_ho} lại nhớ lớp cũ và thầy cô. Chúc thầy cô năm mới bình an, hạnh phúc.",
  },
  {
    audience: "thay_co",
    tone: "funny",
    text: "{xung_ho} chúc thầy cô năm mới ít bài kiểm tra để chấm, nhiều học trò ngoan, và nhớ đừng quên tên {xung_ho} nhé ạ.",
  },
  {
    audience: "dong_nghiep",
    tone: "formal",
    text: "Chúc {ten} năm {nam} nhiều sức khoẻ, công việc thuận lợi, gia đình hạnh phúc.",
  },
  {
    audience: "dong_nghiep",
    tone: "formal",
    text: "Nhân dịp xuân mới, {xung_ho} chúc {ten} và gia đình một năm an khang, thịnh vượng, thành công trong công việc.",
  },
  {
    audience: "dong_nghiep",
    tone: "warm",
    text: "Cảm ơn {ten} đã đồng hành cả năm qua. Chúc {ten} năm mới khoẻ, vui và nhiều niềm vui bên gia đình.",
  },
  {
    audience: "dong_nghiep",
    tone: "funny",
    text: "Năm mới chúc {ten} KPI vượt chỉ tiêu, deadline lùi xa, và lương thưởng tăng đều như dê nhảy.",
  },
  {
    audience: "dong_nghiep",
    tone: "funny",
    text: "Chúc {ten} năm Mùi họp ít đi, tan ca đúng giờ và có nhiều ngày nghỉ phép nhé.",
  },
  {
    audience: "sep",
    tone: "formal",
    text: "{xung_ho} kính chúc {ten} và gia đình năm mới an khang, thịnh vượng. Cảm ơn {ten} đã luôn hỗ trợ {xung_ho} trong năm qua.",
  },
  {
    audience: "sep",
    tone: "formal",
    text: "Nhân dịp xuân {nam}, {xung_ho} kính chúc {ten} sức khoẻ dồi dào, công việc hanh thông và gia đình hạnh phúc.",
  },
  {
    audience: "sep",
    tone: "warm",
    text: "{xung_ho} cảm ơn {ten} đã tin tưởng và dìu dắt. Chúc {ten} và gia đình một cái Tết thật ấm áp.",
  },
  {
    audience: "sep",
    tone: "funny",
    text: "{xung_ho} kính chúc {ten} năm mới ít họp, nhiều lộc, và nhớ duyệt giúp {xung_ho} ngày nghỉ phép ạ.",
  },
  {
    audience: "ban_be",
    tone: "funny",
    text: "Năm mới chúc {ten} giàu, đẹp, khoẻ và không phải đi làm vào cuối tuần. Hẹn gặp ở đâu đó sớm nhé.",
  },
  {
    audience: "ban_be",
    tone: "funny",
    text: "Chúc {ten} năm Mùi ăn mãi không béo, tiêu mãi không hết tiền, yêu ai cũng được yêu lại.",
  },
  {
    audience: "ban_be",
    tone: "warm",
    text: "Cảm ơn {ten} đã luôn ở bên mình. Năm mới chúc {ten} thật khoẻ, vui và mọi dự định đều thành.",
  },
  {
    audience: "ban_be",
    tone: "warm",
    text: "Tết này nhất định phải hẹn cà phê nhé {ten}. Chúc bạn năm mới bình an và nhiều niềm vui.",
  },
  {
    audience: "ban_be",
    tone: "formal",
    text: "Chúc {ten} một năm mới an khang, thịnh vượng, vạn sự như ý và hạnh phúc bên gia đình.",
  },
  {
    audience: "nguoi_yeu",
    tone: "warm",
    text: "Chúc {ten} một năm mới thật nhiều niềm vui. Năm nay mình đi nhiều nơi cùng nhau nhé.",
  },
  {
    audience: "nguoi_yeu",
    tone: "warm",
    text: "Cảm ơn {ten} đã ở bên mình cả năm qua. Năm mới mình thương {ten} nhiều hơn nữa.",
  },
  {
    audience: "nguoi_yeu",
    tone: "funny",
    text: "Năm mới chúc {ten} xinh hơn, khoẻ hơn và nhớ là mình vẫn là người nấu cơm ngon nhất nhé.",
  },
  {
    audience: "nguoi_yeu",
    tone: "formal",
    text: "Chúc {ten} một năm mới bình an, hạnh phúc, thành công và mọi điều tốt đẹp nhất.",
  },
];

/** Lời chúc theo con giáp của năm (Đinh Mùi — dê). */
export const ZODIAC_GREETINGS: { tone: GreetingTone; text: string }[] = [
  {
    tone: "warm",
    text: "Năm Mùi dê hiền, mong gia đình ta êm ấm, sum vầy, được mùa niềm vui.",
  },
  {
    tone: "funny",
    text: "Năm dê, chúc cả nhà ăn ngon, ngủ kỹ, không “dê” ai.",
  },
  {
    tone: "formal",
    text: "Xuân Đinh Mùi, kính chúc quý gia đình một năm hiền hoà như dê, cần mẫn, tích phúc và an khang thịnh vượng.",
  },
  {
    tone: "warm",
    text: "Năm Mùi mong mình cùng nhau hiền lành, chăm chỉ, và nhiều bữa cơm sum họp hơn.",
  },
  {
    tone: "funny",
    text: "Chúc cả nhà năm Mùi nhảy tưng tưng, ăn khoẻ như dê, và lì xì thì dày như bộ lông cừu.",
  },
];

export function fillGreeting(
  text: string,
  v: { xungHo?: string; ten?: string; nam?: string; chuKy?: string },
): string {
  const map: Record<string, string> = {
    xung_ho: v.xungHo ?? "con",
    ten: v.ten ?? "",
    nam: v.nam ?? "Đinh Mùi 2027",
    chu_ky: v.chuKy ?? "",
  };
  const filled = text.replace(
    /\{(xung_ho|ten|nam|chu_ky)\}/g,
    (_, k: string) => map[k],
  );
  // Viết hoa chữ đầu câu ({xung_ho} điền chữ thường: "cháu thương ông bà…" → "Cháu thương ông bà…").
  return filled.replace(
    /(^|[.!?]\s+)(\p{Ll})/gu,
    (_, pre: string, c: string) => pre + c.toUpperCase(),
  );
}

export function greetingsFor(
  audience: GreetingAudience,
  tone?: GreetingTone,
): Greeting[] {
  return GREETINGS.filter(
    (g) => g.audience === audience && (!tone || g.tone === tone),
  );
}

/**
 * Từ cách gọi (kết quả `computeKinship().aCallsB`: người gửi gọi người nhận là gì) suy ra nhóm người nhận.
 * Không suy luận thêm ngoài hàm xưng hô đã có; không nhận ra thì trả null để người dùng tự chọn nhóm.
 */
export function audienceFromTerm(term: string): GreetingAudience | null {
  const w = term.trim().toLowerCase();
  if (!w || w === "—") return null;
  if (/^(ông|bà|cụ|kỵ|tổ)/.test(w)) return "ong_ba";
  if (/^(cha|mẹ|bố|ba|má)(\s|$)/.test(w)) return "cha_me";
  if (/^(chú|bác|cô|cậu|dì|thím|mợ|dượng)/.test(w)) return "co_di_chu_bac";
  if (/^(anh|chị|em)/.test(w)) return "anh_chi_em";
  if (/^(con|cháu|chắt|chút|chít)/.test(w)) return "nho_tuoi";
  return null;
}

/** Cách người gửi tự xưng khi chúc người nhận, theo nhóm (để điền {xung_ho}). */
export function selfTermFor(
  audience: GreetingAudience,
  bCallsA: string,
): string {
  const w = bCallsA.trim().toLowerCase();
  if (audience === "nho_tuoi") return w.split(" ")[0];
  if (audience === "anh_chi_em") return /^(anh|chị)/.test(w) ? "anh/chị" : "em";
  if (/^(con|cháu|chắt|chút|chít)/.test(w)) return w.split(" ")[0];
  if (audience === "cha_me") return "con";
  if (audience === "ong_ba" || audience === "co_di_chu_bac") return "cháu";
  return "mình";
}
