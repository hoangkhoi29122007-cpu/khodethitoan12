import os
import re
import json
import time
import tempfile
import unicodedata
from urllib.parse import urljoin, urlparse
import requests
from bs4 import BeautifulSoup
from google import genai
from google.genai import types
from supabase import create_client

# ================= CẤU HÌNH CỦA BẠN =================
BUCKET_NAME = "pdf-de-thi"
SO_BAI_MOI_TOI_DA = 12  # Số bài mới nhất kiểm tra mỗi lần chạy

# Dùng luồng RSS chính thức để luôn lấy đúng bài mới đăng, không lo bị chặn giao diện
DANH_SACH_NGUON = [
    "https://toanmath.com/feed",
    "https://toanmath.com/",
]
# ====================================================

SUPABASE_URL = os.environ["SUPABASE_URL"]
SUPABASE_KEY = os.environ["SUPABASE_KEY"]
GEMINI_API_KEY = os.environ["GEMINI_API_KEY"]

supabase = create_client(SUPABASE_URL, SUPABASE_KEY)
ai_client = genai.Client(api_key=GEMINI_API_KEY)

session = requests.Session()
session.headers.update({
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7"
})

DANH_MUC_HOP_LE = {
    "giua_ky_1", "cuoi_ky_1", "giua_ky_2", "cuoi_ky_2",
    "khao_sat_truong_so", "hoc_sinh_gioi", "danh_gia_nang_luc", "vsat"
}

TU_KHOA_TOAN_12 = ("toan-12", "toan-thpt", "thpt-mon-toan", "danh-gia-nang-luc", "vsat", "v-sat", "tot-nghiep-thpt")

def chuan_hoa_ten_file(ten_file):
    ten_khong_duoi, duoi = os.path.splitext(ten_file)
    ten_khong_duoi = ten_khong_duoi.replace("đ", "d").replace("Đ", "D")
    ten_khong_dau = unicodedata.normalize("NFKD", ten_khong_duoi).encode("ascii", "ignore").decode("utf-8")
    ten_sach = re.sub(r"[^a-zA-Z0-9_-]+", "-", ten_khong_dau).strip("-").lower()
    return f"{ten_sach[:90]}{duoi.lower() or '.pdf'}"

def lay_danh_sach_da_up():
    res = supabase.table("de_thi").select("file_url").execute()
    return [row.get("file_url", "") for row in (res.data or [])]

def trich_xuat_file_tu_html(html_text, base_url):
    """Tìm cả link .pdf trực tiếp lẫn ID Google Drive ẩn trong thẻ a, iframe hoặc mã nguồn."""
    ket_qua = []
    soup = BeautifulSoup(html_text, "html.parser")
    ung_vien = []

    for tag in soup.find_all(["a", "iframe", "embed"]):
        link = tag.get("href") or tag.get("src")
        if link:
            ung_vien.append(urljoin(base_url, link))

    # Quét thêm toàn bộ link Google Drive nằm trong mã nguồn trang
    for drive_url in re.findall(r"https?://drive\.google\.com/[^\s\"'<>]+", html_text):
        ung_vien.append(drive_url)

    for url in ung_vien:
        if url.lower().split("?")[0].endswith(".pdf"):
            ten_goc = os.path.basename(urlparse(url).path) or "de-toan-12.pdf"
            ket_qua.append((url, chuan_hoa_ten_file(ten_goc)))
            continue

        m_drive = re.search(r"drive\.google\.com/(?:file/d/|open\?id=|uc\?.*id=)([a-zA-Z0-9_-]{15,})", url)
        if m_drive:
            file_id = m_drive.group(1)
            dl_url = f"https://drive.usercontent.google.com/download?id={file_id}&export=download&confirm=t"
            ket_qua.append((dl_url, f"gdrive-{file_id}.pdf"))

    da_co = set()
    ket_qua_sach = []
    for item in ket_qua:
        if item[1] not in da_co:
            da_co.add(item[1])
            ket_qua_sach.append(item)
    return ket_qua_sach

def tim_link_pdf_tu_nguon(url_nguon):
    ket_qua_pdf = []
    try:
        resp = session.get(url_nguon, timeout=25)
        print(f"   📡 Trạng thái truy cập: HTTP {resp.status_code}")
        resp.raise_for_status()

        bai_viet_links = []
        # Nếu là luồng RSS (/feed) -> bóc tách trực tiếp các thẻ <item><link>
        if url_nguon.endswith("/feed"):
            for link in re.findall(r"<item>.*?<link>(https?://[^<\s]+)</link>", resp.text, re.DOTALL):
                if any(kw in link.lower() for kw in TU_KHOA_TOAN_12) and link not in bai_viet_links:
                    bai_viet_links.append(link)
        else:
            soup = BeautifulSoup(resp.text, "html.parser")
            domain = urlparse(url_nguon).netloc
            for a in soup.find_all("a", href=True):
                link = urljoin(url_nguon, a["href"])
                if urlparse(link).netloc == domain and link != url_nguon and link not in bai_viet_links:
                    if any(kw in link.lower() for kw in TU_KHOA_TOAN_12):
                        bai_viet_links.append(link)

        print(f"   📰 Lọc được {len(bai_viet_links[:SO_BAI_MOI_TOI_DA])} bài viết Toán 12 mới nhất.")

        for link_bai in bai_viet_links[:SO_BAI_MOI_TOI_DA]:
            try:
                r_bai = session.get(link_bai, timeout=20)
                if r_bai.status_code == 200:
                    for item in trich_xuat_file_tu_html(r_bai.text, link_bai):
                        if all(item[1] != x[1] for x in ket_qua_pdf):
                            ket_qua_pdf.append(item)
                time.sleep(1)
            except Exception:
                continue

    except Exception as e:
        print(f"⚠️ Lỗi khi quét nguồn {url_nguon}: {e}")

    return ket_qua_pdf

def tai_file_pdf_tam(pdf_url):
    resp = session.get(pdf_url, timeout=35, stream=True)
    resp.raise_for_status()
    content = resp.content
    if not content.startswith(b"%PDF") or len(content) < 15_000:
        return None

    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".pdf")
    tmp.write(content)
    tmp.close()
    return tmp.name

def kiem_dinh_va_phan_tich_ai(duong_dan_pdf, ten_file_goc):
    file_ai = ai_client.files.upload(file=duong_dan_pdf)
    prompt = f"""
Bạn là chuyên gia thẩm định đề thi Toán THPT theo Chương trình GDPT 2018.
Hãy kiểm tra kỹ file PDF này (mã file: {ten_file_goc}) và trả về JSON theo đúng cấu trúc:
{{
  "dat_chuan": true,
  "ly_do_tu_choi": "",
  "danh_muc": "Chọn đúng 1 trong 8 mã: giua_ky_1, cuoi_ky_1, giua_ky_2, cuoi_ky_2, khao_sat_truong_so, hoc_sinh_gioi, danh_gia_nang_luc, vsat",
  "ten_de": "Tên đầy đủ, chuẩn xác của đề thi (VD: Đề khảo sát chất lượng Toán 12 lần 1 - Sở GD&ĐT Hà Nội)",
  "nguon_ra_de": "Tên trường THPT hoặc Sở GD&ĐT ra đề",
  "nam_hoc": "Năm học (VD: 2026-2027)",
  "chuyen_de": ["Danh sách 2-4 chuyên đề Toán 12 nổi bật có trong đề, viết ngắn gọn có dấu"],
  "muc_do": "Chọn 1 trong 4 mức: Cơ bản, 7+, 8+, 9+",
  "trang_dap_an": 1,
  "tom_tat": "Tóm tắt cấu trúc đề và điểm đáng chú ý trong 1-2 câu ngắn gọn, không dùng ký tự gạch chéo ngược LaTeX"
}}

QUY TẮC KIỂM ĐỊNH NGHIÊM NGẶT (nếu vi phạm, đặt "dat_chuan": false và ghi rõ lý do):
1. Phải là đề thi/kiểm tra môn Toán lớp 12 (hoặc ĐGNL / V-SAT có phần Toán 12). Nếu là đề lớp 10, 11 hoặc chỉ là chuyên đề lý thuyết rời rạc -> false.
2. Phải theo chương trình GDPT 2018 mới (nếu xuất hiện kiến thức chương trình cũ đã bỏ như Số phức -> false).
3. Phải có Bảng đáp án hoặc Lời giải chi tiết đi kèm trong file ("trang_dap_an" là số trang bắt đầu đáp án). Nếu đề trống hoàn toàn không có đáp án -> false.
4. Nội dung chữ và công thức toán phải đọc được rõ ràng, không bị lỗi font hay mờ nhòe -> false.
"""
    response = ai_client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=[file_ai, prompt],
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            temperature=0.1
        )
    )
    ai_client.files.delete(name=file_ai.name)

    raw_text = response.text.replace("```json", "").replace("```", "").strip()
    raw_text = re.sub(r'\\(?!["\\/bfnrtu])', r'\\\\', raw_text)
    return json.loads(raw_text)

def chay_bot_24h():
    print(f"🤖 Bắt đầu phiên quét đề tự động (Bucket đích: '{BUCKET_NAME}')...")
    danh_sach_url_cu = lay_danh_sach_da_up()
    print(f"📦 Kho hiện tại đang có {len(danh_sach_url_cu)} đề.\n")

    tong_them_moi = 0
    tong_tu_choi = 0

    for nguon in DANH_SACH_NGUON:
        print(f"🌐 Đang quét nguồn: {nguon}")
        ds_pdf = tim_link_pdf_tu_nguon(nguon)
        print(f"   🔎 Tìm thấy {len(ds_pdf)} file PDF tiềm năng.")

        for pdf_url, ma_file in ds_pdf:
            if any(ma_file in url for url in danh_sach_url_cu):
                continue

            print(f"   📥 Đang tải & kiểm định: {ma_file}...")
            duong_dan_tam = None
            try:
                duong_dan_tam = tai_file_pdf_tam(pdf_url)
                if not duong_dan_tam:
                    print("      ⛔ Bỏ qua: Link không tải được file PDF hợp lệ.")
                    continue

                ket_qua_ai = kiem_dinh_va_phan_tich_ai(duong_dan_tam, ma_file)

                if not ket_qua_ai.get("dat_chuan"):
                    tong_tu_choi += 1
                    print(f"      🚫 AI TỪ CHỐI: {ket_qua_ai.get('ly_do_tu_choi', 'Không đạt chuẩn chất lượng')}")
                    time.sleep(3)
                    continue

                danh_muc = ket_qua_ai.get("danh_muc", "khao_sat_truong_so")
                if danh_muc not in DANH_MUC_HOP_LE:
                    danh_muc = "khao_sat_truong_so"

                duong_dan_cloud = f"{danh_muc}/{ma_file}"
                with open(duong_dan_tam, "rb") as f:
                    supabase.storage.from_(BUCKET_NAME).upload(
                        path=duong_dan_cloud,
                        file=f,
                        file_options={"content-type": "application/pdf", "upsert": "true"}
                    )

                public_url = supabase.storage.from_(BUCKET_NAME).get_public_url(duong_dan_cloud)

                du_lieu_luu = {
                    "ten_de": ket_qua_ai.get("ten_de", ma_file),
                    "danh_muc": danh_muc,
                    "nguon_ra_de": ket_qua_ai.get("nguon_ra_de", "Sưu tầm"),
                    "nam_hoc": ket_qua_ai.get("nam_hoc", "2026-2027"),
                    "chuyen_de": ket_qua_ai.get("chuyen_de", []),
                    "muc_do": ket_qua_ai.get("muc_do", "8+"),
                    "trang_dap_an": int(ket_qua_ai.get("trang_dap_an", 1)),
                    "tom_tat": ket_qua_ai.get("tom_tat", ""),
                    "file_url": public_url
                }
                supabase.table("de_thi").insert(du_lieu_luu).execute()
                danh_sach_url_cu.append(public_url)
                tong_them_moi += 1
                print(f"      ✅ ĐẠT CHUẨN & ĐÃ ĐĂNG: [{danh_muc}] {du_lieu_luu['ten_de']}")
                time.sleep(3)

            except Exception as e:
                print(f"      ❌ Lỗi xử lý {ma_file}: {e}")
            finally:
                if duong_dan_tam and os.path.exists(duong_dan_tam):
                    os.remove(duong_dan_tam)

    print(f"\n🎉 HOÀN TẤT PHIÊN QUÉT 24H! Đã duyệt đăng {tong_them_moi} đề mới | Loại bỏ {tong_tu_choi} đề không đạt chuẩn.")

if __name__ == "__main__":
    chay_bot_24h()
