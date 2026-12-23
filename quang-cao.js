(function () {
  // ================= DÁN MÃ IN-PAGE PUSH CỦA MONETAG VÀO GIỮA 2 DẤU ` ` =================
  const MA_MONETAG = `<script>(function(s){s.dataset.zone='12550469',s.src='https://nap5k.com/tag.min.js'})([document.documentElement, document.body].filter(Boolean).pop().appendChild(document.createElement('script')))</script>
    
  `;
  // ======================================================================================

  function khoiTaoChanTrangVaQuangCao() {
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

    const maSach = (MA_MONETAG || "").trim();
    if (maSach && !document.getElementById("monetag-inpage-holder")) {
      const holder = document.createElement("div");
      holder.id = "monetag-inpage-holder";
      document.body.appendChild(holder);
      try {
        const range = document.createRange();
        range.selectNode(holder);
        holder.appendChild(range.createContextualFragment(maSach));
      } catch (e) {
        console.warn("Lỗi tải mã quảng cáo:", e);
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", khoiTaoChanTrangVaQuangCao);
  } else {
    khoiTaoChanTrangVaQuangCao();
  }
})();
