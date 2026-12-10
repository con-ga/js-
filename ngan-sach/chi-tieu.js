import { MyCache } from "./my-cache.js";

export   class ChiTieu {
      static #chiTieuNextId = 1;
      static #cauHinhLoaded = false;
      static #thangMap = new Map();
      static cache = new MyCache("budget-app-v1");
      static configUrl = "/cau-hinh.json";

      constructor({ id, dienGiai, soTien, mucId, ngay }) {
        if (!dienGiai || typeof dienGiai !== "string" || !dienGiai.trim()) {
          throw new TypeError("dienGiai phải là chuỗi không rỗng.");
        }
        if (typeof soTien !== "number" || Number.isNaN(soTien) || soTien <= 0) {
          throw new TypeError("soTien phải là số dương hợp lệ.");
        }
        if (mucId === undefined || mucId === null || mucId === "") {
          throw new TypeError("mucId không được để trống.");
        }
        if (!ngay || typeof ngay !== "string" || !ngay.trim()) {
          throw new TypeError("ngay không được để trống.");
        }

        this.id = id;
        this.dienGiai = dienGiai.trim();
        this.soTien = soTien;
        this.mucId = mucId;
        this.ngay = ngay.trim();
      }

      static #chuanHoaThang(thang) {
        const cleaned = String(thang).trim().replace(/\//g, "-");
        const match = cleaned.match(/^(\d{4})-(\d{1,2})(?:-\d{1,2})?$/);
        if (!match) {
          throw new TypeError("Định dạng tháng không hợp lệ: " + thang);
        }
        return match[1] + "-" + String(Number(match[2])).padStart(2, "0");
      }

      static #getThangUrl(thang) {
        const key = ChiTieu.#chuanHoaThang(thang);
        const parts = key.split("-");
        return "/data/chi-tieu/" + parts[0] + "/" + parts[1];
      }

      static async #ensureConfigLoaded() {
        if (ChiTieu.#cauHinhLoaded) {
          return;
        }
        const cfg = await ChiTieu.cache.get(ChiTieu.configUrl);
        if (
          cfg &&
          typeof cfg === "object" &&
          typeof cfg.chiTieuNextId === "number" &&
          Number.isInteger(cfg.chiTieuNextId) &&
          cfg.chiTieuNextId >= 1
        ) {
          ChiTieu.#chiTieuNextId = cfg.chiTieuNextId;
        } else {
          ChiTieu.#chiTieuNextId = 1;
        }
        ChiTieu.#cauHinhLoaded = true;
      }

      static async #saveConfig() {
        const existing = await ChiTieu.cache.get(ChiTieu.configUrl);
        const nextCfg =
          existing && typeof existing === "object" && !Array.isArray(existing)
            ? Object.assign({}, existing)
            : {};
        nextCfg.chiTieuNextId = ChiTieu.#chiTieuNextId;
        await ChiTieu.cache.set(ChiTieu.configUrl, nextCfg);
      }

      static async #capIdMoi() {
        await ChiTieu.#ensureConfigLoaded();
        const id = ChiTieu.#chiTieuNextId;
        ChiTieu.#chiTieuNextId = id + 1;
        await ChiTieu.#saveConfig();
        return id;
      }

      static async loadThang(thang) {
        const key = ChiTieu.#chuanHoaThang(thang);
        const url = ChiTieu.#getThangUrl(key);
        const raw = await ChiTieu.cache.get(url);
        if (!Array.isArray(raw)) {
          ChiTieu.#thangMap.set(key, []);
          return [];
        }
        const items = raw.map(
          (row) =>
            new ChiTieu({
              id: row.id,
              dienGiai: row.dienGiai,
              soTien: row.soTien,
              mucId: row.mucId !== undefined ? row.mucId : row.nganSachId,
              ngay: row.ngay
            })
        );
        ChiTieu.#thangMap.set(key, items);
        return [...items];
      }

      static async saveThang(thang) {
        const key = ChiTieu.#chuanHoaThang(thang);
        const url = ChiTieu.#getThangUrl(key);
        const list = ChiTieu.#thangMap.get(key) || [];
        const payload = list.map((item) => ({
          id: item.id,
          dienGiai: item.dienGiai,
          soTien: item.soTien,
          mucId: item.mucId,
          ngay: item.ngay
        }));
        await ChiTieu.cache.set(url, payload);
        return payload;
      }

      static async them(chiTieu) {
        const thangKey = ChiTieu.#chuanHoaThang(chiTieu.ngay);
        await ChiTieu.loadThang(thangKey);
        const id =
          chiTieu.id !== undefined && chiTieu.id !== null && chiTieu.id !== ""
            ? chiTieu.id
            : await ChiTieu.#capIdMoi();

        const instance = new ChiTieu({
          id: id,
          dienGiai: chiTieu.dienGiai,
          soTien: chiTieu.soTien,
          mucId: chiTieu.mucId,
          ngay: chiTieu.ngay
        });

        const list = ChiTieu.#thangMap.get(thangKey) || [];
        list.push(instance);
        ChiTieu.#thangMap.set(thangKey, list);
        await ChiTieu.saveThang(thangKey);
        return instance;
      }

      static async capNhat(chiTieu) {
        if (chiTieu.id === undefined || chiTieu.id === null || chiTieu.id === "") {
          throw new TypeError("Thiếu id khi cập nhật chi tiêu.");
        }

        let thangCu = null;
        let idxCu = -1;

        const loadedMonths = Array.from(ChiTieu.#thangMap.keys());
        for (let i = 0; i < loadedMonths.length; i++) {
          const key = loadedMonths[i];
          const arr = ChiTieu.#thangMap.get(key) || [];
          const found = arr.findIndex((item) => String(item.id) === String(chiTieu.id));
          if (found !== -1) {
            thangCu = key;
            idxCu = found;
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
              const key = match[1] + "-" + match[2];
              const arr = await ChiTieu.loadThang(key);
              const found = arr.findIndex((item) => String(item.id) === String(chiTieu.id));
              if (found !== -1) {
                thangCu = key;
                idxCu = found;
                break;
              }
            }
          }
        }

        if (thangCu === null || idxCu === -1) {
          throw new Error("Không tìm thấy chi tiêu với id: " + chiTieu.id);
        }

        const oldItem = ChiTieu.#thangMap.get(thangCu)[idxCu];
        const updated = new ChiTieu({
          id: oldItem.id,
          dienGiai: chiTieu.dienGiai,
          soTien: chiTieu.soTien,
          mucId: chiTieu.mucId,
          ngay: chiTieu.ngay
        });

        const thangMoi = ChiTieu.#chuanHoaThang(updated.ngay);

        if (thangCu === thangMoi) {
          const arr = ChiTieu.#thangMap.get(thangMoi);
          arr[idxCu] = updated;
          ChiTieu.#thangMap.set(thangMoi, arr);
          await ChiTieu.saveThang(thangMoi);
        } else {
          await ChiTieu.loadThang(thangCu);
          const arrCu = ChiTieu.#thangMap.get(thangCu) || [];
          const remIdx = arrCu.findIndex((item) => String(item.id) === String(chiTieu.id));
          if (remIdx !== -1) {
            arrCu.splice(remIdx, 1);
          }
          ChiTieu.#thangMap.set(thangCu, arrCu);
          await ChiTieu.saveThang(thangCu);

          await ChiTieu.loadThang(thangMoi);
          const arrMoi = ChiTieu.#thangMap.get(thangMoi) || [];
          arrMoi.push(updated);
          ChiTieu.#thangMap.set(thangMoi, arrMoi);
          await ChiTieu.saveThang(thangMoi);
        }

        return updated;
      }

      static async xoa(chiTieuId) {
        const loadedMonths = Array.from(ChiTieu.#thangMap.keys());
        for (let i = 0; i < loadedMonths.length; i++) {
          const key = loadedMonths[i];
          const arr = ChiTieu.#thangMap.get(key) || [];
          const idx = arr.findIndex((item) => String(item.id) === String(chiTieuId));
          if (idx !== -1) {
            arr.splice(idx, 1);
            ChiTieu.#thangMap.set(key, arr);
            await ChiTieu.saveThang(key);
            return true;
          }
        }

        if (typeof globalThis !== "undefined" && "caches" in globalThis) {
          const cache = await globalThis.caches.open(ChiTieu.cache.cacheName);
          const requests = await cache.keys();
          for (let i = 0; i < requests.length; i++) {
            const reqUrl = new URL(requests[i].url);
            const match = reqUrl.pathname.match(/\/data\/chi-tieu\/(\d{4})\/(\d{2})$/);
            if (match) {
              const key = match[1] + "-" + match[2];
              const arr = await ChiTieu.loadThang(key);
              const idx = arr.findIndex((item) => String(item.id) === String(chiTieuId));
              if (idx !== -1) {
                arr.splice(idx, 1);
                ChiTieu.#thangMap.set(key, arr);
                await ChiTieu.saveThang(key);
                return true;
              }
            }
          }
        }

        return false;
      }

      static async lietKeThang(thang) {
        return ChiTieu.loadThang(thang);
      }
    }