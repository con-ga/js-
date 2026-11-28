export class NganSach {
  static #all = [];
  static #nextId = 1;

  /**
   * Danh sách toàn bộ ngân sách (cập nhật theo thời gian thực).
   * Trả về bản sao mảng để tránh ghi đè trực tiếp làm hỏng trạng thái nội bộ.
   */
  static get danhSach() {
    return [...NganSach.#all];
  }

  /**
   * @param {Object} params
   * @param {number|string} [params.id]
   * @param {string} params.tieuDe
   * @param {number} params.soTien
   * @param {string} params.thang - Ví dụ: "2026-11" hoặc "11/2026"
   */
  constructor({ id = NganSach.#nextId++, tieuDe, soTien, thang }) {
    if (!tieuDe || typeof tieuDe !== "string") {
      throw new TypeError("tieuDe phải là chuỗi không rỗng.");
    }
    if (typeof soTien !== "number" || Number.isNaN(soTien) || soTien < 0) {
      throw new TypeError("soTien phải là số hợp lệ lớn hơn hoặc bằng 0.");
    }
    if (!thang) {
      throw new TypeError("thang không được để trống.");
    }

    // Nếu truyền id số lớn hơn hoặc bằng #nextId, cập nhật bộ đếm để tránh trùng
    if (typeof id === "number" && Number.isInteger(id) && id >= NganSach.#nextId) {
      NganSach.#nextId = id + 1;
    }

    this.id = id;
    this.tieuDe = tieuDe.trim();
    this.soTien = soTien;
    this.thang = String(thang).trim();

    NganSach.#all.push(this);
  }

  /**
   * Xóa ngân sách khỏi danh sách thời gian thực nếu cần.
   * @returns {boolean}
   */
  xoa() {
    const index = NganSach.#all.indexOf(this);
    if (index === -1) return false;
    NganSach.#all.splice(index, 1);
    return true;
  }
}

export class ChiTieu {
  static #instanceId = 1;
  static #all = [];

  /**
   * Trả về danh sách chi tiêu theo tháng.
   * Nếu `thang` để rỗng (null, undefined hoặc chuỗi rỗng), trả về toàn bộ chi tiêu.
   * @param {string} [thang]
   * @returns {ChiTieu[]}
   */
  static danhSach(thang) {
    const targetMonth = thang == null ? "" : String(thang).trim();
    if (!targetMonth) {
      return [...ChiTieu.#all];
    }

    return ChiTieu.#all.filter((item) => {
      if (item.nganSach && item.nganSach.thang === targetMonth) {
        return true;
      }
      return item.layThang() === targetMonth;
    });
  }

  /**
   * Lưu một thực thể ChiTieu vào kho lưu trữ tĩnh.
   * @param {ChiTieu} chitieu
   */
  static luuChiTieu(chitieu) {
    if (!(chitieu instanceof ChiTieu)) {
      throw new TypeError("chitieu phải là một thực thể của lớp ChiTieu.");
    }
    const exists = ChiTieu.#all.some((item) => item.id === chitieu.id);
    if (!exists) {
      ChiTieu.#all.push(chitieu);
    }
  }

  /**
   * Tạo mới ChiTieu và tự động gọi ChiTieu.luuChiTieu(chitieu).
   * @param {string} dienGiai
   * @param {number} soTien
   * @param {NganSach|null} nganSach
   * @param {string|Date} ngay
   * @returns {ChiTieu}
   */
  static tao(dienGiai, soTien, nganSach, ngay) {
    const chitieu = new ChiTieu({
      id: ChiTieu.#instanceId++,
      dienGiai,
      soTien,
      nganSach,
      ngay
    });
    ChiTieu.luuChiTieu(chitieu);
    return chitieu;
  }

  /**
   * @param {Object} params
   * @param {number|string} [params.id]
   * @param {string} params.dienGiai
   * @param {number} params.soTien
   * @param {NganSach|null} [params.nganSach]
   * @param {string|Date} params.ngay
   */
  constructor({ id = ChiTieu.#instanceId++, dienGiai, soTien, nganSach = null, ngay }) {
    if (!dienGiai || typeof dienGiai !== "string") {
      throw new TypeError("dienGiai phải là chuỗi không rỗng.");
    }
    if (typeof soTien !== "number" || Number.isNaN(soTien) || soTien <= 0) {
      throw new TypeError("soTien phải là số dương hợp lệ.");
    }
    if (nganSach !== null && nganSach !== undefined && !(nganSach instanceof NganSach)) {
      throw new TypeError("nganSach phải là một thực thể của lớp NganSach.");
    }
    if (!ngay) {
      throw new TypeError("ngay không được để trống.");
    }

    if (typeof id === "number" && Number.isInteger(id) && id >= ChiTieu.#instanceId) {
      ChiTieu.#instanceId = id + 1;
    }

    this.id = id;
    this.dienGiai = dienGiai.trim();
    this.soTien = soTien;
    this.nganSach = nganSach ?? null;
    this.ngay = ngay;
  }

  /**
   * Trích xuất chuỗi tháng từ thuộc tính `ngay` nếu `nganSach.thang` không được dùng.
   * Hỗ trợ định dạng "YYYY-MM-DD", "YYYY-MM" hoặc đối tượng Date.
   * @returns {string}
   */
  layThang() {
    if (this.ngay instanceof Date && !Number.isNaN(this.ngay.getTime())) {
      const year = this.ngay.getFullYear();
      const month = String(this.ngay.getMonth() + 1).padStart(2, "0");
      return `${year}-${month}`;
    }

    const str = String(this.ngay).trim();
    const isoMatch = str.match(/^(\d{4}-\d{2})/);
    if (isoMatch) {
      return isoMatch[1];
    }

    return str;
  }
}
/*
const nsAnUong = new NganSach({
  tieuDe: "Ăn uống",
  soTien: 5000000,
  thang: "2026-11"
});

const nsDiLai = new NganSach({
  tieuDe: "Di chuyển",
  soTien: 1500000,
  thang: "2026-12"
});

// NganSach.danhSach phản ánh ngay các thực thể vừa tạo
console.log(NganSach.danhSach); // [nsAnUong, nsDiLai]

ChiTieu.tao("Cà phê sáng", 45000, nsAnUong, "2026-11-05");
ChiTieu.tao("Ăn trưa", 65000, nsAnUong, "2026-11-06");
ChiTieu.tao("Đổ xăng", 100000, nsDiLai, "2026-12-02");

// Lọc theo tháng "2026-11"
console.log(ChiTieu.danhSach("2026-11")); // 2 khoản chi tiêu tháng 11

// Để rỗng -> trả về toàn bộ chi tiêu
console.log(ChiTieu.danhSach()); // 3 khoản chi tiêu
console.log(ChiTieu.danhSach("")); // 3 khoản chi tiêu

*/