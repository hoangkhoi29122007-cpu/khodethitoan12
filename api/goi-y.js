module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Chỉ hỗ trợ phương thức POST" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "Chưa cấu hình GEMINI_API_KEY trên Vercel" });
  }

  try {
    const { query, danhSachDe } = req.body;

    const prompt = `
Bạn là trợ lý gia sư Toán 12 tận tâm. Học sinh đang tìm đề với nhu cầu: "${query}".
Dưới đây là danh sách các đề thi hiện có trong kho (định dạng JSON):
${JSON.stringify(danhSachDe)}

Hãy chọn ra tối đa 3 đề thi phù hợp nhất với nhu cầu của học sinh và trả về đúng định dạng JSON sau (không giải thích thêm ngoài JSON):
{
  "loi_khuyen": "Lời tư vấn ngắn gọn 2-3 câu giải thích vì sao nên làm các đề này và lưu ý ôn tập",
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
    const textResult = data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!textResult) {
      return res.status(500).json({ error: "Gemini không trả về dữ liệu" });
    }

    return res.status(200).json(JSON.parse(textResult));
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};
