import { MyCache } from "./my-cache.js";

export class ChiTieu {
  static #chiTieuNextId = 1;
  static #cauHinhLoaded = false;
  static #thangMap = new Map(); // Map<string, ChiTieu[]> theo khóa chuẩn "YYYY-MM"

  static cache = new MyCache("budget-app-v1");
  static configUrl = "/cau-hinh.json";

  constructor({ id, dienGiai, soTien, nganSachId, ngay }) {
    if (!dienGiai || typeof dienGiai !== "string" || !dienGiai.trim()) {
      throw new TypeError("dienGiai phải là chuỗi không rỗng.");
    }
    if (typeof soTien !== "number" || Number.isNaN(soTien) || soTien <= 0) {
      throw new TypeError("soTien phải là số dương hợp lệ.");
    }
    if (nganSachId === undefined || nganSachId === null || nganSachId === "") {
      throw new TypeError("nganSachId không được để trống.");
    }
    if (!ngay) {
      throw new TypeError("ngay không được để trống.");
    }

    this.id = id;
    this.dienGiai = dienGiai.trim();
    this.soTien = soTien;
    this.nganSachId = nganSachId;
    this.ngay = ChiTieu.#chuanHoaNgay(ngay);
  }

  /**
   * Chuẩn hóa ngày sang chuỗi "YYYY-MM-DD" nếu hợp lệ, hoặc giữ chuỗi đã trim.
   */
  static #chuanHoaNgay(ngay) {
    if (ngay instanceof Date) {
      if (Number.isNaN(ngay.getTime())) {
        throw new TypeError("ngay không phải đối tượng Date hợp lệ.");
      }
      const y = ngay.getFullYear();
      const m = String(ngay.getMonth() + 1).padStart(2, "0");
      const d = String(ngay.getDate()).padStart(2, "0");
      return y + "-" + m + "-" + d;
    }

    if (typeof ngay === "string") {
      const trimmed = ngay.trim();
      if (!trimmed) {
        throw new TypeError("ngay không được để trống.");
      }
      return trimmed;
    }

    throw new TypeError("ngay phải là chuỗi hoặc đối tượng Date.");
  }

  /**
   * Chuẩn hóa chuỗi tháng về dạng "YYYY-MM" (hỗ trợ "2026-11", "2026/11", "2026-11-20", Date).
   */
  static #chuanHoaThang(thang) {
    if (thang instanceof Date) {
      if (Number.isNaN(thang.getTime())) {
        throw new TypeError("thang không phải đối tượng Date hợp lệ.");
      }
      const y = thang.getFullYear();
      const m = String(thang.getMonth() + 1).padStart(2, "0");
      return y + "-" + m;
    }

    if (typeof thang !== "string" || !thang.trim()) {
      throw new TypeError("thang phải là chuỗi không rỗng (ví dụ: \"2026-11\").");
    }

    const cleaned = thang.trim().replace(/\//g, "-");
    const match = cleaned.match(/^(\d{4})-(\d{1,2})(?:-\d{1,2})?$/);
    if (!match) {
      throw new TypeError("Định dạng tháng không hợp lệ: \"" + thang + "\". Dùng dạng YYYY-MM.");
    }

    const year = match[1];
    const month = String(Number(match[2])).padStart(2, "0");
    const monthNum = Number(month);
    if (monthNum < 1 || monthNum > 12) {
      throw new TypeError("Tháng phải nằm trong khoảng 01 đến 12.");
    }

    return year + "-" + month;
  }

  /**
   * Trích xuất tháng ("YYYY-MM") từ bản ghi chi tiêu hoặc đối tượng đầu vào.
   */
  static #layThangTuBanGhi(item) {
    if (item && item.thang) {
      return ChiTieu.#chuanHoaThang(item.thang);
    }
    if (item && item.ngay) {
      return ChiTieu.#chuanHoaThang(item.ngay);
    }
    throw new TypeError("Không thể xác định tháng từ chi tiêu.");
  }

  /**
   * Tạo đường dẫn cache theo tháng: ví dụ "2026-11" -> "/data/chi-tieu/2026/11"
   */
  static #getThangUrl(thang) {
    const key = ChiTieu.#chuanHoaThang(thang);
    const parts = key.split("-");
    return "/data/chi-tieu/" + parts[0] + "/" + parts[1];
  }

  /**
   * Nạp #chiTieuNextId từ /cau-hinh.json nếu chưa nạp.
   */
  static async #ensureConfigLoaded() {
    if (ChiTieu.#cauHinhLoaded) {
      return;
    }
    const config = await ChiTieu.cache.get(ChiTieu.configUrl);
    if (
      config &&
      typeof config === "object" &&
      typeof config.chiTieuNextId === "number" &&
      Number.isInteger(config.chiTieuNextId) &&
      config.chiTieuNextId >= 1
    ) {
      ChiTieu.#chiTieuNextId = config.chiTieuNextId;
    } else {
      ChiTieu.#chiTieuNextId = 1;
    }
    ChiTieu.#cauHinhLoaded = true;
  }

  /**
   * Lưu cấu hình hiện tại (bao gồm chiTieuNextId) vào /cau-hinh.json.
   */
  static async #saveConfig() {
    const existing = await ChiTieu.cache.get(ChiTieu.configUrl);
    const nextConfig =
      existing && typeof existing === "object" && !Array.isArray(existing)
        ? Object.assign({}, existing)
        : {};
    nextConfig.chiTieuNextId = ChiTieu.#chiTieuNextId;
    await ChiTieu.cache.set(ChiTieu.configUrl, nextConfig);
  }

  /**
   * Cấp ID mới và cập nhật #chiTieuNextId + lưu /cau-hinh.json.
   */
  static async #capIdMoi() {
    await ChiTieu.#ensureConfigLoaded();
    const assignedId = ChiTieu.#chiTieuNextId;
    ChiTieu.#chiTieuNextId = assignedId + 1;
    await ChiTieu.#saveConfig();
    return assignedId;
  }

  /**
   * Đồng bộ #chiTieuNextId nếu truyền vào ID số lớn hơn hoặc bằng bộ đếm hiện tại.
   */
  static async #dongBoNextId(id) {
    await ChiTieu.#ensureConfigLoaded();
    if (typeof id === "number" && Number.isInteger(id) && id >= ChiTieu.#chiTieuNextId) {
      ChiTieu.#chiTieuNextId = id + 1;
      await ChiTieu.#saveConfig();
    }
  }

  /**
   * Nạp dữ liệu chi tiêu của một tháng từ cache.
   */
  static async loadThang(thang) {
    const key = ChiTieu.#chuanHoaThang(thang);
    const url = ChiTieu.#getThangUrl(key);
    const rawList = await ChiTieu.cache.get(url);

    if (!Array.isArray(rawList)) {
      ChiTieu.#thangMap.set(key, []);
      return [];
    }

    const instances = rawList.map(
      (item) =>
        new ChiTieu({
          id: item.id,
          dienGiai: item.dienGiai,
          soTien: item.soTien,
          nganSachId: item.nganSachId,
          ngay: item.ngay
        })
    );

    ChiTieu.#thangMap.set(key, instances);
    return [...instances];
  }

  /**
   * Lưu dữ liệu chi tiêu của một tháng vào cache.
   */
  static async saveThang(thang) {
    const key = ChiTieu.#chuanHoaThang(thang);
    const url = ChiTieu.#getThangUrl(key);
    const list = ChiTieu.#thangMap.get(key) || [];

    const payload = list.map((item) => ({
      id: item.id,
      dienGiai: item.dienGiai,
      soTien: item.soTien,
      nganSachId: item.nganSachId,
      ngay: item.ngay
    }));

    await ChiTieu.cache.set(url, payload);
    return payload;
  }

  /**
   * Thêm chi tiêu mới: load tháng -> thêm -> save tháng.
   */
  static async them(chiTieu) {
    if (!chiTieu || typeof chiTieu !== "object") {
      throw new TypeError("chiTieu phải là đối tượng hợp lệ.");
    }

    const thangKey = ChiTieu.#layThangTuBanGhi(chiTieu);
    await ChiTieu.loadThang(thangKey);

    let finalId = chiTieu.id;
    if (finalId === undefined || finalId === null || finalId === "") {
      finalId = await ChiTieu.#capIdMoi();
    } else {
      await ChiTieu.#dongBoNextId(finalId);
    }

    const instance =
      chiTieu instanceof ChiTieu
        ? chiTieu
        : new ChiTieu({
            id: finalId,
            dienGiai: chiTieu.dienGiai,
            soTien: chiTieu.soTien,
            nganSachId: chiTieu.nganSachId,
            ngay: chiTieu.ngay
          });

    instance.id = finalId;

    const list = ChiTieu.#thangMap.get(thangKey) || [];
    const existingIndex = list.findIndex((item) => item.id === instance.id);
    if (existingIndex !== -1) {
      list[existingIndex] = instance;
    } else {
      list.push(instance);
    }

    ChiTieu.#thangMap.set(thangKey, list);
    await ChiTieu.saveThang(thangKey);
    return instance;
  }

  /**
   * Xóa chi tiêu theo id: tìm/load tháng chứa bản ghi -> xóa -> save tháng.
   */
  static async xoa(chiTieuId) {
    if (chiTieuId === undefined || chiTieuId === null || chiTieuId === "") {
      throw new TypeError("chiTieuId không được để trống.");
    }

    // Ưu tiên tìm trong các tháng đã nạp vào bộ nhớ
    const loadedMonths = Array.from(ChiTieu.#thangMap.keys());
    for (let i = 0; i < loadedMonths.length; i++) {
      const mKey = loadedMonths[i];
      const list = ChiTieu.#thangMap.get(mKey) || [];
      const idx = list.findIndex((item) => item.id === chiTieuId);
      if (idx !== -1) {
        list.splice(idx, 1);
        ChiTieu.#thangMap.set(mKey, list);
        await ChiTieu.saveThang(mKey);
        return true;
      }
    }

    // Nếu chưa có trong bộ nhớ, dò các bucket tháng có sẵn trong Cache Storage
    if (typeof globalThis !== "undefined" && "caches" in globalThis) {
      const cache = await globalThis.caches.open(ChiTieu.cache.cacheName);
      const requests = await cache.keys();
      for (let i = 0; i < requests.length; i++) {
        const reqUrl = new URL(requests[i].url);
        const match = reqUrl.pathname.match(/\/data\/chi-tieu\/(\d{4})\/(\d{2})$/);
        if (match) {
          const mKey = match[1] + "-" + match[2];
          const list = await ChiTieu.loadThang(mKey);
          const idx = list.findIndex((item) => item.id === chiTieuId);
          if (idx !== -1) {
            list.splice(idx, 1);
            ChiTieu.#thangMap.set(mKey, list);
            await ChiTieu.saveThang(mKey);
            return true;
          }
        }
      }
    }

    return false;
  }

  /**
   * Cập nhật chi tiêu:
   * - Nếu không đổi tháng: load tháng -> cập nhật -> save tháng.
   * - Nếu đổi tháng: xử lý ở cả tháng cũ và tháng mới (xóa/lưu tháng cũ, thêm/lưu tháng mới).
   */
  static async capNhat(chiTieu) {
    if (!chiTieu || typeof chiTieu !== "object") {
      throw new TypeError("chiTieu phải là đối tượng hợp lệ.");
    }
    if (chiTieu.id === undefined || chiTieu.id === null || chiTieu.id === "") {
      throw new TypeError("chiTieu.id không được để trống khi cập nhật.");
    }

    const thangMoi = ChiTieu.#layThangTuBanGhi(chiTieu);
    await ChiTieu.loadThang(thangMoi);

    // Tìm bản ghi hiện tại theo id (ở tháng mới hoặc các tháng khác)
    let thangCu = null;
    let indexCu = -1;

    const listThangMoi = ChiTieu.#thangMap.get(thangMoi) || [];
    const idxTrongThangMoi = listThangMoi.findIndex((item) => item.id === chiTieu.id);
    if (idxTrongThangMoi !== -1) {
      thangCu = thangMoi;
      indexCu = idxTrongThangMoi;
    } else {
      const loadedMonths = Array.from(ChiTieu.#thangMap.keys());
      for (let i = 0; i < loadedMonths.length; i++) {
        const mKey = loadedMonths[i];
        const arr = ChiTieu.#thangMap.get(mKey) || [];
        const foundIdx = arr.findIndex((item) => item.id === chiTieu.id);
        if (foundIdx !== -1) {
          thangCu = mKey;
          indexCu = foundIdx;
          break;
        }
      }

      if (thangCu === null && typeof globalThis !== "undefined" && "caches" in globalThis) {
        const cache = await globalThis.caches.open(ChiTieu.cache.cacheName);
        const requests = await cache.keys();
        for (let i = 0; i < requests.length; i++) {
          const reqUrl = new URL(requests[i].url);
          const match = reqUrl.pathname.match(/\/data\/chi-tieu\/(\d{4})\/(\d{2})$/);
          if (match) {
            const mKey = match[1] + "-" + match[2];
            if (mKey === thangMoi) continue;
            const arr = await ChiTieu.loadThang(mKey);
            const foundIdx = arr.findIndex((item) => item.id === chiTieu.id);
            if (foundIdx !== -1) {
              thangCu = mKey;
              indexCu = foundIdx;
              break;
            }
          }
        }
      }
    }

    if (thangCu === null || indexCu === -1) {
      throw new Error("Không tìm thấy chi tiêu với id: " + chiTieu.id);
    }

    const banGhiCu = ChiTieu.#thangMap.get(thangCu)[indexCu];
    const updatedInstance = new ChiTieu({
      id: chiTieu.id,
      dienGiai: chiTieu.dienGiai !== undefined ? chiTieu.dienGiai : banGhiCu.dienGiai,
      soTien: chiTieu.soTien !== undefined ? chiTieu.soTien : banGhiCu.soTien,
      nganSachId:
        chiTieu.nganSachId !== undefined ? chiTieu.nganSachId : banGhiCu.nganSachId,
      ngay: chiTieu.ngay !== undefined ? chiTieu.ngay : banGhiCu.ngay
    });

    if (thangCu === thangMoi) {
      // Cùng tháng: cập nhật và lưu đúng 1 tháng
      const arr = ChiTieu.#thangMap.get(thangMoi);
      arr[indexCu] = updatedInstance;
      ChiTieu.#thangMap.set(thangMoi, arr);
      await ChiTieu.saveThang(thangMoi);
    } else {
      // Đổi tháng: thực hiện ở 2 vị trí (tháng cũ và tháng mới)
      await ChiTieu.loadThang(thangCu);
      const arrCu = ChiTieu.#thangMap.get(thangCu) || [];
      const idxXoa = arrCu.findIndex((item) => item.id === chiTieu.id);
      if (idxXoa !== -1) {
        arrCu.splice(idxXoa, 1);
      }
      ChiTieu.#thangMap.set(thangCu, arrCu);
      await ChiTieu.saveThang(thangCu);

      await ChiTieu.loadThang(thangMoi);
      const arrMoi = ChiTieu.#thangMap.get(thangMoi) || [];
      arrMoi.push(updatedInstance);
      ChiTieu.#thangMap.set(thangMoi, arrMoi);
      await ChiTieu.saveThang(thangMoi);
    }

    return updatedInstance;
  }

  /**
   * Liệt kê chi tiêu của một tháng (có thể truyền filterCallback).
   */
  static async lietKeThang(thang, filterCallback) {
    const list = await ChiTieu.loadThang(thang);
    if (typeof filterCallback === "function") {
      return list.filter(filterCallback);
    }
    return list;
  }
}