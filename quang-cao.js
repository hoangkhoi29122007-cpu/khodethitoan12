(function () {
  // ================= 1. DÁN MÃ MONETAG CỦA BẠN VÀO GIỮA 2 DẤU ` ` =================
  const MA_MONETAG = `<script>(function(s){s.dataset.zone='12550469',s.src='https://nap5k.com/tag.min.js'})([document.documentElement, document.body].filter(Boolean).pop().appendChild(document.createElement('script')))</script>
    
  `;

  // ================= 2. TÙY CHỈNH TẦN SUẤT CHO WEB SẠCH SẼ =================
  const KHOANG_CACH_HIEN_PHUT = 20; // Tối thiểu 20 phút mới hiện lại 1 lần
  const TRE_LUC_MO_TRANG_GIAY = 12; // Đợi 12 giây sau khi vào web mới hiện
  // =========================================================================

  const STORAGE_KEY = "vsat_ad_last_shown";

  // Chèn CSS tự động ẩn mọi thẻ quảng cáo nổi khi đang mở khung PDF hoặc Phòng thi
  function chenCssBaoVeKhungHocTap() {
    if (document.getElementById("css-bao-ve-hoc-tap")) return;
    const style = document.createElement("style");
    style.id = "css-bao-ve-hoc-tap";
    style.textContent =
      "body.che-do-tap-trung > div:not(#pdf-modal):not(#phong-thi-modal):not(#bao-loi-modal):not(#monetag-inpage-holder) {" +
      "  display: none !important;" +
      "  visibility: hidden !important;" +
      "  pointer-events: none !important;" +
      "}";
    document.head.appendChild(style);
  }

  // Kiểm tra xem học sinh có đang mở PDF hoặc Phòng thi Online hay không
  function dangMoKhungHocTap() {
    const pdfModal = document.getElementById("pdf-modal");
    const thiModal = document.getElementById("phong-thi-modal");
    const dangXemPdf = pdfModal && !pdfModal.classList.contains("hidden");
    const dangThiOnline = thiModal && !thiModal.classList.contains("hidden");
    return Boolean(dangXemPdf || dangThiOnline);
  }

  function capNhatTrangThaiTapTrung() {
    if (dangMoKhungHocTap()) {
      document.body.classList.add("che-do-tap-trung");
    } else {
      document.body.classList.remove("che-do-tap-trung");
    }
  }

  function daQuaThoiGianCho() {
    try {
      const lanCuoi = parseInt(localStorage.getItem(STORAGE_KEY) || "0", 10);
      const khoangCachMs = KHOANG_CACH_HIEN_PHUT * 60 * 1000;
      return Date.now() - lanCuoi >= khoangCachMs;
    } catch (e) {
      return true;
    }
  }

  function danhDauDaHien() {
    try {
      localStorage.setItem(STORAGE_KEY, String(Date.now()));
    } catch (e) {}
  }

  function kichHoatQuangCaoNhe() {
    const maSach = (MA_MONETAG || "").trim();
    if (!maSach) return;
    if (!daQuaThoiGianCho()) return;

    // Nếu đúng lúc hẹn giờ mà học sinh đang mở đề/làm bài thì hoãn lại
    if (dangMoKhungHocTap()) {
      setTimeout(kichHoatQuangCaoNhe, 5000);
      return;
    }

    if (document.getElementById("monetag-inpage-holder")) return;
    const holder = document.createElement("div");
    holder.id = "monetag-inpage-holder";
    document.body.appendChild(holder);

    try {
      const range = document.createRange();
      range.selectNode(holder);
      holder.appendChild(range.createContextualFragment(maSach));
      danhDauDaHien();
    } catch (e) {
      console.warn("Lỗi tải mã quảng cáo:", e);
    }
  }

  function khoiTao() {
    chenCssBaoVeKhungHocTap();

    // Dựng chân trang gọn nhẹ
    if (!document.getElementById("khung-chan-trang-sach")) {
      const footer = document.createElement("footer");
      footer.id = "khung-chan-trang-sach";
      footer.className = "mt-10 bg-white/80 border-t border-[#CFE0EA] py-5 px-4 text-center relative z-10";
      footer.innerHTML =
        '<div class="max-w-4xl mx-auto text-xs text-[#5B7382] space-y-1">' +
        '  <p class="font-semibold text-slate-700">Kho Đề Thi Toán 12 & Luyện Thi V-SAT Trực Tuyến</p>' +
        '  <p>Tài liệu được tổng hợp và số hóa phục vụ mục đích học tập, ôn luyện miễn phí cho học sinh.</p>' +
        "</div>";
      document.body.appendChild(footer);
    }

    // Theo dõi liên tục để ẩn/hiện quảng cáo đúng lúc đóng mở đề
    setInterval(capNhatTrangThaiTapTrung, 400);

    // Đợi vài giây sau khi tải trang mới kích hoạt quảng cáo
    setTimeout(kichHoatQuangCaoNhe, TRE_LUC_MO_TRANG_GIAY * 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", khoiTao);
  } else {
    khoiTao();
  }
})();
