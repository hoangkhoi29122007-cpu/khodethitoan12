(function () {
  const SUPABASE_URL = "https://xtoqujsodrdxfkimlxac.supabase.co";
  const SUPABASE_KEY = "sb_publishable_Gk4oopNprqoj4ISajekeTw_YIlzLGFR";

  let dsDeOnline = [];
  let deDangThi = null;
  let baiLamHienTai = {};
  let daNopBai = false;
  let timerInterval = null;
  let giayConLai = 90 * 60;

  // 1. Chèn giao diện Phòng Thi Online vào cuối trang
  function chenGiaoDienPhongThi() {
    if (document.getElementById("phong-thi-modal")) return;

    const modalHTML = [
      '<div id="phong-thi-modal" class="hidden fixed inset-0 bg-[#1B2A36]/80 backdrop-blur-xs z-50 flex flex-col">',
      '  <div class="bg-gradient-to-r from-[#FDF8EE] via-[#F7FBFD] to-[#EBF4F9] px-4 py-3 border-b border-[#C4D7E3] shadow-xs flex flex-wrap items-center justify-between gap-3 shrink-0">',
      '    <div class="flex items-center gap-2.5 min-w-0 flex-1">',
      '      <span class="bg-[#5EC6D6] text-white font-bold px-2.5 py-1 rounded-lg text-xs shrink-0">PHÒNG THI ONLINE</span>',
      '      <h3 id="thi-tieu-de" class="font-bold text-slate-800 text-sm md:text-base truncate">Đề thi thử</h3>',
      '    </div>',
      '    <div class="flex items-center gap-2 sm:gap-3">',
      '      <div id="thi-dong-ho-box" class="bg-white border border-[#CFE0EA] px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-xs md:text-sm font-bold text-[#247B8C] shadow-2xs">',
      '        <span>⏱️</span><span id="thi-dong-ho">90:00</span>',
      '      </div>',
      '      <button id="btn-nop-bai" type="button" class="bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold px-4 py-1.5 rounded-xl text-xs md:text-sm shadow-xs transition cursor-pointer">📤 Nộp bài</button>',
      '      <button id="btn-thi-bao-loi" type="button" class="hidden sm:inline-flex bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 px-3 py-1.5 rounded-xl text-xs md:text-sm font-semibold transition cursor-pointer" title="Báo lỗi câu hỏi">🚩</button>',
      '      <button id="btn-thoat-thi" type="button" class="bg-rose-50 hover:bg-rose-500 text-rose-600 hover:text-white border border-rose-200 hover:border-rose-500 px-3 py-1.5 rounded-xl text-xs md:text-sm font-bold transition cursor-pointer">✕ Thoát</button>',
      '    </div>',
      '  </div>',
      '  <div class="flex-1 overflow-hidden flex flex-col lg:flex-row max-w-7xl w-full mx-auto">',
      '    <div id="thi-noi-dung-scroll" class="flex-1 overflow-y-auto p-3 sm:p-6 space-y-6 scroll-smooth">',
      '      <div id="thi-ket-qua-banner" class="hidden"></div>',
      '      <div id="thi-danh-sach-cau" class="space-y-6 pb-16"></div>',
      '    </div>',
      '    <aside class="w-full lg:w-80 bg-white border-t lg:border-t-0 lg:border-l border-[#CFE0EA] p-4 flex flex-col justify-between shrink-0 max-h-[34vh] lg:max-h-none overflow-y-auto">',
      '      <div>',
      '        <div class="flex items-center justify-between mb-3">',
      '          <span class="text-xs font-bold uppercase tracking-wide text-[#5B7382]">Bảng câu hỏi</span>',
      '          <span id="thi-tien-do" class="text-xs font-bold text-[#247B8C] bg-[#E6F6F9] px-2.5 py-0.5 rounded-full">0 / 25 câu</span>',
      '        </div>',
      '        <div id="thi-bang-so-cau" class="grid grid-cols-7 sm:grid-cols-10 lg:grid-cols-5 gap-1.5 mb-4"></div>',
      '        <div id="thi-chu-thich" class="flex flex-wrap gap-3 text-[11px] text-slate-500 border-t border-[#EBF2F6] pt-3"></div>',
      '      </div>',
      '      <div class="hidden lg:block mt-4 pt-3 border-t border-[#EBF2F6] text-[11px] text-[#5B7382] leading-relaxed">',
      '        💡 Bài làm tự động lưu nháp trên trình duyệt. Nhấn <strong>Nộp bài</strong> để chấm điểm thang 150 V-SAT ngay lập tức.',
      '      </div>',
      '    </aside>',
      '  </div>',
      '</div>'
    ].join("\n");

    document.body.insertAdjacentHTML("beforeend", modalHTML);

    document.getElementById("btn-nop-bai").addEventListener("click", xacNhanNopBai);
    document.getElementById("btn-thoat-thi").addEventListener("click", thoatPhongThi);
    document.getElementById("btn-thi-bao-loi").addEventListener("click", function () {
      if (typeof window.moModalBaoLoi === "function" && deDangThi) {
        window.moModalBaoLoi(deDangThi);
      }
    });
  }

  // 2. Tải danh sách các đề đã số hóa từ Supabase
  async function taiDanhSachDeOnline() {
    if (!window.supabase) return;
    const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    const { data, error } = await client
      .from("de_thi")
      .select("id, ten_de, danh_muc, muc_do, thoi_gian_lam_bai, noi_dung_json")
      .not("noi_dung_json", "is", null);

    if (error || !data) return;
    dsDeOnline = data.filter(function (d) {
      return d.noi_dung_json && Array.isArray(d.noi_dung_json.cac_phan) && d.noi_dung_json.cac_phan.length > 0;
    });

    ganNutThiVaoCacThe();
  }

  // 3. Tự động gắn nút "Làm bài Online" vào các thẻ đề khớp tên trên giao diện cũ
  function ganNutThiVaoCacThe() {
    if (dsDeOnline.length === 0) return;
    const grid = document.getElementById("danh-sach-de");
    if (!grid) return;

    const cards = grid.children;
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      if (card.dataset.daGanOnline === "1") continue;

      const h2 = card.querySelector("h2");
      if (!h2) continue;
      const tenTrenThe = h2.innerText.trim();

      const deKhop = dsDeOnline.find(function (d) {
        return d.ten_de && d.ten_de.trim() === tenTrenThe;
      });
      if (!deKhop) continue;

      card.dataset.daGanOnline = "1";

      // Thêm nhãn xanh "Online" cạnh nhãn Mức độ
      const badgeMuc = card.querySelector("span.text-xs.font-bold");
      if (badgeMuc && badgeMuc.parentElement) {
        const tagOnline = document.createElement("span");
        tagOnline.className = "text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg mr-1.5";
        tagOnline.innerText = "Online";
        badgeMuc.parentElement.insertBefore(tagOnline, badgeMuc);
      }

      // Chèn nút "Làm bài Online" ngay phía trên thanh nút Xem PDF cũ
      const thanhNutCu = card.querySelector(".border-t");
      if (thanhNutCu) {
        const btnOnline = document.createElement("button");
        btnOnline.type = "button";
        btnOnline.className = "w-full mb-2 bg-gradient-to-r from-[#2EA5B8] to-[#5EC6D6] hover:from-[#2590A1] hover:to-[#48B2C3] active:scale-[0.99] text-white text-sm font-bold py-2.5 px-3 rounded-xl shadow-xs transition cursor-pointer";
        btnOnline.innerText = "✍️ Làm bài Online (Chấm điểm)";
        btnOnline.addEventListener("click", function () {
          moPhongThi(deKhop);
        });
        thanhNutCu.parentElement.insertBefore(btnOnline, thanhNutCu);
      }
    }
  }

  function theoDoiDanhSachDe() {
    const grid = document.getElementById("danh-sach-de");
    if (!grid) return;
    const observer = new MutationObserver(function () {
      ganNutThiVaoCacThe();
    });
    observer.observe(grid, { childList: true });
  }

  // 4. Các hàm tiện ích KaTeX, điểm số và dữ liệu câu hỏi
  function renderToanKaTeX(el) {
    if (!el || typeof window.renderMathInElement !== "function") return;
    window.renderMathInElement(el, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "$", right: "$", display: false },
        { left: "\\(", right: "\\)", display: false },
        { left: "\\[", right: "\\]", display: true }
      ],
      throwOnError: false
    });
  }

  function formatDiemVN(so) {
    return Number.isInteger(so) ? String(so) : so.toFixed(1).replace(".", ",");
  }

  function layDanhSachLuaChonTN(cau) {
    const raw = cau.lua_chon || cau.cac_lua_chon || cau.options || cau.dap_an_chon;
    if (Array.isArray(raw)) {
      return raw.map(function (item, idx) {
        if (typeof item === "string") {
          return { ma: ["A", "B", "C", "D"][idx] || String(idx + 1), noi_dung: item };
        }
        return { ma: String(item.ma || ["A", "B", "C", "D"][idx]).toUpperCase(), noi_dung: item.noi_dung || item.text || "" };
      });
    }
    if (raw && typeof raw === "object") {
      return ["A", "B", "C", "D"].filter(function (k) { return raw[k] !== undefined; }).map(function (k) { return { ma: k, noi_dung: raw[k] }; });
    }
    return ["A", "B", "C", "D"].map(function (k) { return { ma: k, noi_dung: cau[k] || cau[k.toLowerCase()] || ("Phương án " + k) }; });
  }

  function layDanhSachCauFlat(de) {
    const ds = [];
    const cacPhan = (de && de.noi_dung_json && de.noi_dung_json.cac_phan) || [];
    cacPhan.forEach(function (p) {
      (p.cau_hoi || []).forEach(function (c) {
        ds.push(Object.assign({}, c, { loai: c.loai || p.loai, ten_phan: p.phan }));
      });
    });
    return ds;
  }

  function khoaLuuNhap(deId) {
    return "vsat_nhap_de_" + deId;
  }

  function luuNhapBaiLam() {
    if (!deDangThi || daNopBai) return;
    try {
      localStorage.setItem(khoaLuuNhap(deDangThi.id), JSON.stringify(baiLamHienTai));
    } catch (e) {}
  }

  // 5. Mở phòng thi & Render câu hỏi
  function moPhongThi(de) {
    chenGiaoDienPhongThi();
    deDangThi = de;
    daNopBai = false;
    baiLamHienTai = {};

    try {
      const saved = localStorage.getItem(khoaLuuNhap(de.id));
      if (saved) baiLamHienTai = JSON.parse(saved) || {};
    } catch (e) {}

    document.getElementById("thi-tieu-de").innerText = de.ten_de;
    const banner = document.getElementById("thi-ket-qua-banner");
    banner.classList.add("hidden");
    banner.innerHTML = "";

    const btnNop = document.getElementById("btn-nop-bai");
    btnNop.classList.remove("hidden");
    btnNop.disabled = false;

    document.getElementById("thi-chu-thich").innerHTML =
      '<span class="flex items-center gap-1"><i class="w-3 h-3 rounded bg-slate-100 border border-slate-300 inline-block"></i> Chưa làm</span>' +
      '<span class="flex items-center gap-1"><i class="w-3 h-3 rounded bg-[#5EC6D6] inline-block"></i> Đã làm</span>';

    renderToanBoCauHoi();
    capNhatBangSoCau();
    batDauDongHo((de.thoi_gian_lam_bai || 90) * 60);

    document.getElementById("phong-thi-modal").classList.remove("hidden");
    document.getElementById("thi-noi-dung-scroll").scrollTop = 0;
  }

  function batDauDongHo(tongGiay) {
    if (timerInterval) clearInterval(timerInterval);
    giayConLai = tongGiay;
    capNhatHienThiDongHo();

    timerInterval = setInterval(function () {
      if (daNopBai) {
        clearInterval(timerInterval);
        return;
      }
      giayConLai--;
      capNhatHienThiDongHo();
      if (giayConLai <= 0) {
        clearInterval(timerInterval);
        chamDiemVaHienKetQua(true);
      }
    }, 1000);
  }

  function capNhatHienThiDongHo() {
    const phut = Math.max(0, Math.floor(giayConLai / 60));
    const giay = Math.max(0, giayConLai % 60);
    const el = document.getElementById("thi-dong-ho");
    const box = document.getElementById("thi-dong-ho-box");
    el.innerText = String(phut).padStart(2, "0") + ":" + String(giay).padStart(2, "0");

    if (giayConLai <= 300) {
      box.className = "bg-rose-50 border border-rose-300 px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-xs md:text-sm font-bold text-rose-600 animate-pulse";
    } else {
      box.className = "bg-white border border-[#CFE0EA] px-3 py-1.5 rounded-xl flex items-center gap-1.5 text-xs md:text-sm font-bold text-[#247B8C] shadow-2xs";
    }
  }

  function renderToanBoCauHoi() {
    const container = document.getElementById("thi-danh-sach-cau");
    const cacPhan = (deDangThi.noi_dung_json && deDangThi.noi_dung_json.cac_phan) || [];
    container.innerHTML = "";

    cacPhan.forEach(function (phan) {
      const section = document.createElement("section");
      section.className = "space-y-4";

      const header = document.createElement("div");
      header.className = "bg-[#FDF8EE] border border-[#E6D4B7] rounded-xl px-4 py-2.5";
      header.innerHTML = '<h4 class="font-bold text-[#7A6343] text-sm sm:text-base">' + phan.phan + ": " + (phan.tieu_de || "") + "</h4>";
      section.appendChild(header);

      (phan.cau_hoi || []).forEach(function (cau) {
        const soCau = cau.so_cau;
        const loai = cau.loai || phan.loai;
        const ans = baiLamHienTai[soCau];

        const card = document.createElement("div");
        card.id = "cau-hoi-" + soCau;
        card.className = "bg-white rounded-2xl border border-[#D4E3EC] p-4 sm:p-5 shadow-2xs";

        let topHTML = "";
        if (cau.ngu_canh) {
          topHTML += '<div class="bg-[#F4F9FC] border-l-4 border-[#5EC6D6] p-3.5 rounded-r-xl text-sm text-slate-700 mb-3 leading-relaxed">' + cau.ngu_canh + "</div>";
        }
        topHTML += '<div class="flex items-center justify-between gap-2 mb-2">' +
          '<span class="bg-[#E6F6F9] text-[#247B8C] border border-[#BCE6EE] font-bold text-xs px-3 py-1 rounded-lg">Câu ' + soCau + "</span>" +
          '<span id="diem-cau-' + soCau + '" class="hidden text-xs font-bold px-2.5 py-1 rounded-lg"></span>' +
          "</div>";
        topHTML += '<div class="text-sm sm:text-base text-slate-800 leading-relaxed">' + cau.noi_dung + "</div>";
        if (cau.bang_html) {
          topHTML += '<div class="overflow-x-auto my-3">' + cau.bang_html + "</div>";
        }
        if (cau.svg) {
          topHTML += '<div class="my-3 flex justify-center">' + cau.svg + "</div>";
        }
        card.innerHTML = topHTML;

        const inputWrap = document.createElement("div");
        inputWrap.className = "mt-3";

        // 1. Đúng / Sai
        if (loai === "dung_sai") {
          const tableWrap = document.createElement("div");
          tableWrap.className = "overflow-x-auto rounded-xl border border-[#DCE7EE]";
          const rowsHTML = (cau.y || []).map(function (item) {
            const val = ans ? ans[item.ma] : undefined;
            return '<tr id="row-ds-' + soCau + "-" + item.ma + '" class="hover:bg-[#F9FCFD] transition">' +
              '<td class="py-3 px-3.5 text-slate-800"><span class="font-bold text-[#247B8C] mr-1">' + item.ma + ")</span> " + item.noi_dung +
              '<div id="feedback-ds-' + soCau + "-" + item.ma + '" class="hidden text-xs font-semibold mt-1"></div></td>' +
              '<td class="text-center py-3 px-2"><input type="radio" data-ds="' + soCau + '" data-y="' + item.ma + '" data-val="true" name="ds_' + soCau + "_" + item.ma + '" ' + (val === true ? "checked" : "") + ' class="w-4 h-4 accent-[#5EC6D6] cursor-pointer" /></td>' +
              '<td class="text-center py-3 px-2"><input type="radio" data-ds="' + soCau + '" data-y="' + item.ma + '" data-val="false" name="ds_' + soCau + "_" + item.ma + '" ' + (val === false ? "checked" : "") + ' class="w-4 h-4 accent-[#5EC6D6] cursor-pointer" /></td>' +
              "</tr>";
          }).join("");

          tableWrap.innerHTML = '<table class="w-full text-sm"><thead class="bg-[#F4F9FC] text-[#476070] text-xs uppercase">' +
            '<tr><th class="text-left py-2.5 px-3.5 font-bold">Mệnh đề</th><th class="w-20 text-center py-2.5 px-2 font-bold">Đúng</th><th class="w-20 text-center py-2.5 px-2 font-bold">Sai</th></tr>' +
            '</thead><tbody class="divide-y divide-[#EBF2F6]">' + rowsHTML + "</tbody></table>";
          inputWrap.appendChild(tableWrap);
        }

        // 2. Trắc nghiệm 4 lựa chọn
        else if (loai === "trac_nghiem") {
          const grid = document.createElement("div");
          grid.className = "grid grid-cols-1 sm:grid-cols-2 gap-2.5";
          grid.innerHTML = layDanhSachLuaChonTN(cau).map(function (opt) {
            const selected = ans === opt.ma;
            const cls = selected ? "border-[#5EC6D6] bg-[#EBF8FA]" : "border-[#DCE7EE] bg-white hover:bg-[#F8FBFD]";
            return '<label id="opt-tn-' + soCau + "-" + opt.ma + '" class="flex items-start gap-2.5 p-3 rounded-xl border ' + cls + ' cursor-pointer transition">' +
              '<input type="radio" data-tn="' + soCau + '" name="tn_' + soCau + '" value="' + opt.ma + '" ' + (selected ? "checked" : "") + ' class="mt-1 w-4 h-4 accent-[#5EC6D6] cursor-pointer shrink-0" />' +
              '<span class="text-sm text-slate-800"><strong class="text-[#247B8C]">' + opt.ma + ".</strong> " + opt.noi_dung + "</span></label>";
          }).join("");
          inputWrap.appendChild(grid);
        }

        // 3. Ghép nối
        else if (loai === "ghep_noi") {
          const cot1 = cau.cot_1 || cau.cot_trai || [];
          const cot2 = cau.cot_2 || cau.cot_phai || [];
          const dsMa2 = cot2.map(function (c) { return String(c.ma).toUpperCase(); });

          const colsHTML = '<div class="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#F8FBFD] p-3.5 rounded-xl border border-[#DCE7EE]">' +
            '<div><div class="text-xs font-bold uppercase text-[#5B7382] mb-2">Cột I</div><div class="space-y-2">' +
            cot1.map(function (c1) { return '<div class="bg-white p-2.5 rounded-lg border border-[#E2ECF2] text-sm"><strong class="text-[#247B8C]">' + c1.ma + ".</strong> " + c1.noi_dung + "</div>"; }).join("") +
            "</div></div>" +
            '<div><div class="text-xs font-bold uppercase text-[#5B7382] mb-2">Cột II</div><div class="space-y-2">' +
            cot2.map(function (c2) { return '<div class="bg-white p-2.5 rounded-lg border border-[#E2ECF2] text-sm"><strong class="text-[#9A6B21]">' + c2.ma + ".</strong> " + c2.noi_dung + "</div>"; }).join("") +
            "</div></div></div>";

          const selectsHTML = '<div class="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5">' +
            cot1.map(function (c1) {
              const val = ans ? (ans[c1.ma] || "") : "";
              const opts = ['<option value="">-- Chọn --</option>'].concat(dsMa2.map(function (m2) {
                return '<option value="' + m2 + '" ' + (val === m2 ? "selected" : "") + ">Phương án " + m2 + "</option>";
              })).join("");
              return '<div id="box-gn-' + soCau + "-" + c1.ma + '" class="bg-white border border-[#D4E3EC] rounded-xl p-2.5 flex flex-col gap-1">' +
                '<label class="text-xs font-bold text-[#247B8C]">Mục ' + c1.ma + " ghép với:</label>" +
                '<select data-gn="' + soCau + '" data-c1="' + c1.ma + '" class="w-full bg-[#F4F8FB] border border-[#CFE0EA] rounded-lg px-2 py-1.5 text-sm font-bold text-slate-800 cursor-pointer">' + opts + "</select>" +
                '<div id="feedback-gn-' + soCau + "-" + c1.ma + '" class="hidden text-[11px] font-semibold"></div></div>';
            }).join("") + "</div>";

          inputWrap.innerHTML = colsHTML + selectsHTML;
        }

        // 4. Trả lời ngắn
        else if (loai === "tra_loi_ngan") {
          const val = ans || "";
          inputWrap.innerHTML = '<div class="flex flex-wrap items-center gap-2.5">' +
            '<label class="text-xs font-bold text-[#476070]">Đáp số của bạn:</label>' +
            '<input type="text" data-tln="' + soCau + '" placeholder="Nhập số kết quả..." class="w-56 px-3.5 py-2 rounded-xl border-2 border-[#CFE0EA] bg-[#F8FBFD] focus:bg-white focus:outline-none focus:border-[#5EC6D6] text-sm font-bold text-slate-800" />' +
            "</div>";
          const inp = inputWrap.querySelector("input");
          if (inp) inp.value = val;
        }

        card.appendChild(inputWrap);

        const kqBox = document.createElement("div");
        kqBox.id = "ket-qua-chi-tiet-" + soCau;
        kqBox.className = "hidden mt-3";
        card.appendChild(kqBox);

        section.appendChild(card);
      });

      container.appendChild(section);
    });

    // Gắn sự kiện lắng nghe thao tác làm bài
    container.onchange = function (e) {
      if (daNopBai) return;
      const t = e.target;
      if (t.dataset.ds) {
        const sc = t.dataset.ds;
        if (!baiLamHienTai[sc] || typeof baiLamHienTai[sc] !== "object") baiLamHienTai[sc] = {};
        baiLamHienTai[sc][t.dataset.y] = t.dataset.val === "true";
        luuNhapBaiLam();
        capNhatBangSoCau();
      } else if (t.dataset.tn) {
        const sc = t.dataset.tn;
        baiLamHienTai[sc] = t.value;
        ["A", "B", "C", "D"].forEach(function (m) {
          const lbl = document.getElementById("opt-tn-" + sc + "-" + m);
          if (lbl) {
            lbl.className = m === t.value
              ? "flex items-start gap-2.5 p-3 rounded-xl border border-[#5EC6D6] bg-[#EBF8FA] cursor-pointer transition"
              : "flex items-start gap-2.5 p-3 rounded-xl border border-[#DCE7EE] bg-white hover:bg-[#F8FBFD] cursor-pointer transition";
          }
        });
        luuNhapBaiLam();
        capNhatBangSoCau();
      } else if (t.dataset.gn) {
        const sc = t.dataset.gn;
        if (!baiLamHienTai[sc] || typeof baiLamHienTai[sc] !== "object") baiLamHienTai[sc] = {};
        if (t.value) baiLamHienTai[sc][t.dataset.c1] = t.value;
        else delete baiLamHienTai[sc][t.dataset.c1];
        luuNhapBaiLam();
        capNhatBangSoCau();
      }
    };

    container.oninput = function (e) {
      if (daNopBai) return;
      const t = e.target;
      if (t.dataset.tln) {
        baiLamHienTai[t.dataset.tln] = t.value;
        luuNhapBaiLam();
        capNhatBangSoCau();
      }
    };

    renderToanKaTeX(container);
  }

  function kiemTraDaLamCau(cau) {
    const ans = baiLamHienTai[cau.so_cau];
    if (cau.loai === "dung_sai" || cau.loai === "ghep_noi") {
      return ans && Object.keys(ans).length > 0;
    }
    return ans !== undefined && String(ans).trim() !== "";
  }

  function capNhatBangSoCau() {
    const dsCau = layDanhSachCauFlat(deDangThi);
    const grid = document.getElementById("thi-bang-so-cau");
    grid.innerHTML = "";
    let soCauDaLam = 0;

    dsCau.forEach(function (cau) {
      const daLam = kiemTraDaLamCau(cau);
      if (daLam) soCauDaLam++;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = "nav-cau-" + cau.so_cau;
      btn.innerText = cau.so_cau;
      btn.className = "h-9 rounded-lg border font-bold text-xs transition cursor-pointer " +
        (daLam ? "bg-[#5EC6D6] text-white border-[#49B3C4]" : "bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200");
      btn.addEventListener("click", function () {
        const mucTieu = document.getElementById("cau-hoi-" + cau.so_cau);
        if (mucTieu) mucTieu.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      grid.appendChild(btn);
    });

    document.getElementById("thi-tien-do").innerText = soCauDaLam + " / " + dsCau.length + " câu";
  }

  // 6. Bộ máy chấm điểm chuẩn quy tắc V-SAT
  function tinhDiemCauVSAT(cau, traLoiUser) {
    const loai = cau.loai;

    if (loai === "dung_sai") {
      const danhSachY = cau.y || [];
      let soDung = 0;
      danhSachY.forEach(function (item) {
        const userVal = traLoiUser ? traLoiUser[item.ma] : undefined;
        if (userVal !== undefined && userVal === Boolean(item.dap_an)) soDung++;
      });
      const bangDiem = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 6 };
      return { diem: bangDiem[soDung] || 0, toiDa: 6, soDung: soDung, tongY: danhSachY.length };
    }

    if (loai === "ghep_noi") {
      const dapAnChuan = cau.dap_an || {};
      const keys = Object.keys(dapAnChuan);
      let soDung = 0;
      keys.forEach(function (k) {
        const userVal = traLoiUser ? String(traLoiUser[k] || "").trim().toUpperCase() : "";
        if (userVal && userVal === String(dapAnChuan[k]).trim().toUpperCase()) soDung++;
      });
      const diem = soDung === 4 ? 6 : soDung * 1.5;
      return { diem: diem, toiDa: 6, soDung: soDung, tongY: keys.length || 4 };
    }

    if (loai === "trac_nghiem") {
      const userVal = String(traLoiUser || "").trim().toUpperCase();
      const chuan = String(cau.dap_an || "").trim().toUpperCase();
      const dung = userVal !== "" && userVal === chuan;
      return { diem: dung ? 6 : 0, toiDa: 6, dung: dung };
    }

    if (loai === "tra_loi_ngan") {
      const chuanRaw = String(cau.dap_an !== undefined ? cau.dap_an : "").trim();
      const userRaw = String(traLoiUser !== undefined ? traLoiUser : "").trim();
      if (!userRaw) return { diem: 0, toiDa: 6, dung: false };
      const normUser = userRaw.replace(",", ".").replace(/\s+/g, "").toLowerCase();
      const normChuan = chuanRaw.replace(",", ".").replace(/\s+/g, "").toLowerCase();
      let dung = normUser === normChuan;
      if (!dung && !isNaN(Number(normUser)) && !isNaN(Number(normChuan))) {
        dung = Math.abs(Number(normUser) - Number(normChuan)) < 1e-6;
      }
      return { diem: dung ? 6 : 0, toiDa: 6, dung: dung };
    }

    return { diem: 0, toiDa: 6 };
  }

  function xacNhanNopBai() {
    if (daNopBai) return;
    const dsCau = layDanhSachCauFlat(deDangThi);
    const chuaLam = dsCau.filter(function (c) { return !kiemTraDaLamCau(c); }).length;
    const msg = chuaLam > 0
      ? "Bạn vẫn còn " + chuaLam + " câu chưa làm. Bạn có chắc chắn muốn nộp bài ngay bây giờ không?"
      : "Bạn đã hoàn thành tất cả các câu hỏi. Xác nhận nộp bài và xem điểm ngay?";
    if (confirm(msg)) chamDiemVaHienKetQua(false);
  }

  function chamDiemVaHienKetQua(hetGio) {
    daNopBai = true;
    if (timerInterval) clearInterval(timerInterval);
    try { localStorage.removeItem(khoaLuuNhap(deDangThi.id)); } catch (e) {}

    document.getElementById("btn-nop-bai").classList.add("hidden");
    const inputs = document.querySelectorAll("#thi-danh-sach-cau input, #thi-danh-sach-cau select");
    for (let i = 0; i < inputs.length; i++) inputs[i].disabled = true;

    const dsCau = layDanhSachCauFlat(deDangThi);
    let tongDiem = 0;
    let tongDiemToiDa = 0;
    const diemTheoPhan = {};

    dsCau.forEach(function (cau) {
      const kq = tinhDiemCauVSAT(cau, baiLamHienTai[cau.so_cau]);
      tongDiem += kq.diem;
      tongDiemToiDa += kq.toiDa;

      const tenPhan = cau.ten_phan || "Chung";
      if (!diemTheoPhan[tenPhan]) diemTheoPhan[tenPhan] = { dat: 0, toiDa: 0 };
      diemTheoPhan[tenPhan].dat += kq.diem;
      diemTheoPhan[tenPhan].toiDa += kq.toiDa;

      const badgeDiem = document.getElementById("diem-cau-" + cau.so_cau);
      if (badgeDiem) {
        badgeDiem.classList.remove("hidden");
        if (kq.diem === kq.toiDa) {
          badgeDiem.className = "text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200";
          badgeDiem.innerText = "✓ +" + formatDiemVN(kq.diem) + " / " + kq.toiDa + " điểm";
        } else if (kq.diem > 0) {
          badgeDiem.className = "text-xs font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 border border-amber-200";
          badgeDiem.innerText = "~ +" + formatDiemVN(kq.diem) + " / " + kq.toiDa + " điểm";
        } else {
          badgeDiem.className = "text-xs font-bold px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200";
          badgeDiem.innerText = "✗ 0 / " + kq.toiDa + " điểm";
        }
      }

      const navBtn = document.getElementById("nav-cau-" + cau.so_cau);
      if (navBtn) {
        if (kq.diem === kq.toiDa) navBtn.className = "h-9 rounded-lg border font-bold text-xs transition cursor-pointer bg-emerald-500 text-white border-emerald-600";
        else if (kq.diem > 0) navBtn.className = "h-9 rounded-lg border font-bold text-xs transition cursor-pointer bg-amber-400 text-slate-900 border-amber-500";
        else navBtn.className = "h-9 rounded-lg border font-bold text-xs transition cursor-pointer bg-rose-500 text-white border-rose-600";
      }

      const boxChiTiet = document.getElementById("ket-qua-chi-tiet-" + cau.so_cau);
      let htmlDapAn = "";

      if (cau.loai === "dung_sai") {
        (cau.y || []).forEach(function (item) {
          const userVal = baiLamHienTai[cau.so_cau] ? baiLamHienTai[cau.so_cau][item.ma] : undefined;
          const dung = userVal === Boolean(item.dap_an);
          const fb = document.getElementById("feedback-ds-" + cau.so_cau + "-" + item.ma);
          const row = document.getElementById("row-ds-" + cau.so_cau + "-" + item.ma);
          if (fb) {
            fb.classList.remove("hidden");
            fb.className = "text-xs font-bold mt-1 " + (dung ? "text-emerald-600" : "text-rose-600");
            fb.innerText = dung
              ? "✓ Chính xác (Đáp án: " + (item.dap_an ? "Đúng" : "Sai") + ")"
              : "✗ Chưa đúng — Đáp án chuẩn: " + (item.dap_an ? "Đúng" : "Sai");
          }
          if (row) row.className = dung ? "bg-emerald-50/40" : "bg-rose-50/40";
        });
        htmlDapAn = '<div class="text-xs text-[#476070] font-semibold">Đúng ' + kq.soDung + "/" + kq.tongY + " tiểu mục → Đạt <strong>" + formatDiemVN(kq.diem) + " điểm</strong>.</div>";
      } else if (cau.loai === "trac_nghiem") {
        const chuan = String(cau.dap_an || "").toUpperCase();
        const optChuan = document.getElementById("opt-tn-" + cau.so_cau + "-" + chuan);
        if (optChuan) optChuan.className = "flex items-start gap-2.5 p-3 rounded-xl border-2 border-emerald-500 bg-emerald-50/70";
        htmlDapAn = '<div class="text-xs font-bold ' + (kq.dung ? "text-emerald-700" : "text-rose-700") + '">Đáp án chuẩn: <span class="text-sm underline">' + chuan + "</span></div>";
      } else if (cau.loai === "ghep_noi") {
        const dapAnChuan = cau.dap_an || {};
        Object.keys(dapAnChuan).forEach(function (k) {
          const v = dapAnChuan[k];
          const userVal = baiLamHienTai[cau.so_cau] ? String(baiLamHienTai[cau.so_cau][k] || "").toUpperCase() : "";
          const dung = userVal === String(v).toUpperCase();
          const fb = document.getElementById("feedback-gn-" + cau.so_cau + "-" + k);
          const box = document.getElementById("box-gn-" + cau.so_cau + "-" + k);
          if (fb) {
            fb.classList.remove("hidden");
            fb.className = "text-[11px] font-bold " + (dung ? "text-emerald-600" : "text-rose-600");
            fb.innerText = dung ? "✓ Đúng (+1,5đ)" : "✗ Đúng là " + v;
          }
          if (box) box.className = "border rounded-xl p-2.5 flex flex-col gap-1 " + (dung ? "bg-emerald-50/60 border-emerald-300" : "bg-rose-50/60 border-rose-300");
        });
        htmlDapAn = '<div class="text-xs text-[#476070] font-semibold">Ghép đúng ' + kq.soDung + "/" + kq.tongY + " tiểu mục → Đạt <strong>" + formatDiemVN(kq.diem) + " điểm</strong>.</div>";
      } else if (cau.loai === "tra_loi_ngan") {
        htmlDapAn = '<div class="text-xs font-bold ' + (kq.dung ? "text-emerald-700" : "text-rose-700") + '">Đáp án chuẩn: <span class="text-sm bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded">' + cau.dap_an + "</span></div>";
      }

      const coLoiGiai = cau.loi_giai && String(cau.loi_giai).trim() !== "";
      const htmlLoiGiai = coLoiGiai
        ? '<details class="mt-2.5 bg-[#FDF8EE] border border-[#E6D4B7] rounded-xl p-3"><summary class="text-xs font-bold text-[#7A6343] cursor-pointer select-none">💡 Xem hướng dẫn giải chi tiết</summary><div class="mt-2 pt-2 border-t border-[#EAD9BE] text-sm text-slate-700 leading-relaxed">' + cau.loi_giai + "</div></details>"
        : "";

      if (boxChiTiet) {
        boxChiTiet.classList.remove("hidden");
        boxChiTiet.innerHTML = '<div class="pt-2.5 border-t border-[#EBF2F6]">' + htmlDapAn + htmlLoiGiai + "</div>";
      }
    });

    document.getElementById("thi-chu-thich").innerHTML =
      '<span class="flex items-center gap-1"><i class="w-3 h-3 rounded bg-emerald-500 inline-block"></i> Đúng tối đa</span>' +
      '<span class="flex items-center gap-1"><i class="w-3 h-3 rounded bg-amber-400 inline-block"></i> Đạt 1 phần</span>' +
      '<span class="flex items-center gap-1"><i class="w-3 h-3 rounded bg-rose-500 inline-block"></i> 0 điểm</span>';

    const diemQuyDoi10 = tongDiemToiDa > 0 ? ((tongDiem / tongDiemToiDa) * 10).toFixed(2).replace(".", ",") : "0";
    const chiTietPhanHTML = Object.keys(diemTheoPhan).map(function (tenPhan) {
      const val = diemTheoPhan[tenPhan];
      return '<div class="bg-white/90 border border-[#D4E3EC] rounded-xl p-2.5 text-center"><div class="text-[11px] font-bold text-[#5B7382]">' + tenPhan + '</div><div class="text-sm font-extrabold text-slate-800 mt-0.5">' + formatDiemVN(val.dat) + " / " + formatDiemVN(val.toiDa) + " đ</div></div>";
    }).join("");

    const banner = document.getElementById("thi-ket-qua-banner");
    banner.classList.remove("hidden");
    banner.innerHTML =
      '<div class="bg-gradient-to-br from-[#FDF8EE] via-white to-[#E8F6F9] border-2 border-[#5EC6D6] rounded-2xl p-5 shadow-md">' +
      '  <div class="flex flex-wrap items-center justify-between gap-4 mb-4">' +
      '    <div><span class="text-xs font-bold uppercase tracking-wider text-[#247B8C]">' + (hetGio ? "⏰ Hết giờ — Hệ thống tự động nộp bài" : "🎉 Hoàn thành bài thi") + '</span><h4 class="text-lg sm:text-xl font-extrabold text-slate-800 mt-0.5">Kết quả bài làm của bạn</h4></div>' +
      '    <div class="text-right bg-white border border-[#BCE6EE] px-4 py-2.5 rounded-2xl shadow-2xs"><div class="text-2xl sm:text-3xl font-black text-[#247B8C]">' + formatDiemVN(tongDiem) + ' <span class="text-base font-bold text-slate-500">/ ' + formatDiemVN(tongDiemToiDa) + ' điểm</span></div><div class="text-xs text-[#5B7382] font-medium">Quy đổi tham khảo thang 10: <strong>' + diemQuyDoi10 + " điểm</strong></div></div>" +
      "  </div>" +
      '  <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">' + chiTietPhanHTML + "</div>" +
      '  <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#DFECF2]"><span class="text-xs text-[#5B7382]">Kéo xuống dưới để xem đáp án chuẩn từng câu.</span><button id="btn-lam-lai-de" type="button" class="bg-[#5EC6D6] hover:bg-[#48B2C3] text-white font-bold px-4 py-2 rounded-xl text-xs sm:text-sm transition cursor-pointer">🔄 Làm lại đề này</button></div>' +
      "</div>";

    document.getElementById("btn-lam-lai-de").addEventListener("click", function () {
      if (!deDangThi) return;
      try { localStorage.removeItem(khoaLuuNhap(deDangThi.id)); } catch (e) {}
      moPhongThi(deDangThi);
    });

    renderToanKaTeX(document.getElementById("thi-danh-sach-cau"));
    document.getElementById("thi-noi-dung-scroll").scrollTo({ top: 0, behavior: "smooth" });
  }

  function thoatPhongThi() {
    if (!daNopBai && Object.keys(baiLamHienTai).length > 0) {
      if (!confirm("Bài làm của bạn đã được lưu nháp. Bạn muốn thoát khỏi phòng thi?")) return;
    }
    if (timerInterval) clearInterval(timerInterval);
    deDangThi = null;
    document.getElementById("phong-thi-modal").classList.add("hidden");
  }

  // Khởi chạy sau khi trang đã tải xong
  window.addEventListener("DOMContentLoaded", function () {
    theoDoiDanhSachDe();
    taiDanhSachDeOnline();
  });
})();
