module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Chỉ hỗ trợ phương thức POST" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Chưa cấu hình GEMINI_API_KEY trên Vercel" });
  }

  try {
    const { query, danhSachDe, kienThucSGK } = req.body || {};
    if (!query) {
      return res.status(400).json({ error: "Thiếu nội dung câu hỏi" });
    }

    // Giới hạn độ dài tài liệu SGK để AI phản hồi nhanh, không bị quá tải
    const sgkRutGon = kienThucSGK ? String(kienThucSGK).slice(0, 35000) : "";

    const taiLieuSGK = sgkRutGon
      ? `\nKIẾN THỨC & PHÂN PHỐI CHƯƠNG TRÌNH SGK TOÁN 12 CHUẨN (BẮT BUỘC ĐỐI CHIẾU):\n${sgkRutGon}\n`
      : "\nLưu ý: Bám sát đúng chương trình GDPT 2018 môn Toán 12 hiện hành (tuyệt đối không nhắc kiến thức chương trình cũ đã bỏ như Số phức).\n";

    const prompt = `
Bạn là trợ lý gia sư Toán 12 tận tâm, nắm chắc chương trình SGK Toán 12 hiện hành.
Học sinh đang tìm đề với nhu cầu: "${query}".
${taiLieuSGK}
Dưới đây là danh sách các đề thi hiện có trong kho (định dạng JSON):
${JSON.stringify(danhSachDe || [])}

Nhiệm vụ của bạn:
1. Chọn ra tối đa 3 đề thi phù hợp nhất từ danh sách trên.
2. Viết phần "loi_khuyen" (2-3 câu ngắn gọn, súc tích, chuẩn xác):
   - Giải thích rõ vì sao các đề này khớp với mục tiêu/học kỳ/chuyên đề học sinh hỏi dựa trên đúng phân phối chương trình SGK ở trên.
   - Nhắc 1-2 công thức hoặc dạng toán trọng tâm trong bài học SGK liên quan đến đề để học sinh lưu ý ôn tập.
   - QUAN TRỌNG: Viết công thức bằng ký hiệu toán học phổ thông (như ∫, √, ², →, ≤, ≥), tuyệt đối KHÔNG dùng dấu gạch chéo ngược LaTeX (như \\frac, \\int) để tránh lỗi JSON.

Trả về đúng định dạng JSON sau (không giải thích thêm ngoài JSON):
{
  "loi_khuyen": "...",
  "ids": ["id_de_1", "id_de_2"]
}
`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2
          }
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return res.status(500).json({ error: data?.error?.message || `Lỗi Gemini HTTP ${response.status}` });
    }

    let textResult = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!textResult) {
      return res.status(500).json({ error: "Gemini không trả về dữ liệu" });
    }

    // Làm sạch chuỗi JSON trước khi đọc
    textResult = textResult.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
    textResult = textResult.replace(/\\(?!["\\/bfnrtu])/g, "\\\\");

    return res.status(200).json(JSON.parse(textResult));
  } catch (error) {
    return res.status(500).json({ error: error.message || "Lỗi xử lý máy chủ" });
  }
};
