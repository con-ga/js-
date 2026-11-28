import { MyCache } from "./my-cache.js";

export class Muc {
  static #nextId = 1;
  static #allMuc = [];
  static cache = new MyCache("budget-app-v1");
  static cacheUrl = "/data/muc.json";

  constructor({ mucId, tenMuc }) {
    if (!tenMuc || typeof tenMuc !== "string" || !tenMuc.trim()) {
      throw new TypeError("tenMuc phải là chuỗi không rỗng.");
    }

    let resolvedId = mucId;
    if (resolvedId === undefined || resolvedId === null || resolvedId === "") {
      resolvedId = Muc.#nextId++;
    } else if (
      typeof resolvedId === "number" &&
      Number.isInteger(resolvedId) &&
      resolvedId >= Muc.#nextId
    ) {
      Muc.#nextId = resolvedId + 1;
    }

    this.mucId = resolvedId;
    this.tenMuc = tenMuc.trim();
  }

  static fromId(mucId) {
    return Muc.#allMuc.find((muc) => muc.mucId === mucId) || null;
  }

  doiTen(tenMoi) {
    if (!tenMoi || typeof tenMoi !== "string" || !tenMoi.trim()) {
      throw new TypeError("tenMoi phải là chuỗi không rỗng.");
    }
    this.tenMuc = tenMoi.trim();
    return this;
  }

  static them(tenMuc, id) {
    const existing = id !== undefined && id !== null ? Muc.fromId(id) : null;
    if (existing) {
      existing.doiTen(tenMuc);
      return existing;
    }

    const muc = new Muc({ mucId: id, tenMuc });
    Muc.#allMuc.push(muc);
    return muc;
  }

  static async loadAllMuc() {
    const data = await Muc.cache.get(Muc.cacheUrl);
    if (!Array.isArray(data)) {
      Muc.#allMuc = [];
      return Muc.lietKe();
    }

    Muc.#nextId = 1;
    Muc.#allMuc = data.map(
      (item) => new Muc({ mucId: item.mucId, tenMuc: item.tenMuc })
    );
    return Muc.lietKe();
  }

  static async saveAllMuc() {
    const payload = Muc.#allMuc.map((muc) => ({
      mucId: muc.mucId,
      tenMuc: muc.tenMuc
    }));
    await Muc.cache.set(Muc.cacheUrl, payload);
    return payload;
  }

  static lietKe() {
    return [...Muc.#allMuc];
  }
}

export class NganSach {
  static #allNganSach = [];
  static cache = new MyCache("budget-app-v1");
  static cacheUrl = "/data/ngan-sach.json";

  constructor({ thang, mucId, soTien }) {
    if (!thang || typeof thang !== "string" || !thang.trim()) {
      throw new TypeError("thang phải là chuỗi không rỗng.");
    }
    if (mucId === undefined || mucId === null || mucId === "") {
      throw new TypeError("mucId không được để trống.");
    }
    if (typeof soTien !== "number" || Number.isNaN(soTien) || soTien < 0) {
      throw new TypeError("soTien phải là số hợp lệ lớn hơn hoặc bằng 0.");
    }

    this.thang = thang.trim();
    this.mucId = mucId;
    this.soTien = soTien;
  }

  static async loadAllNganSach() {
    const data = await NganSach.cache.get(NganSach.cacheUrl);
    if (!Array.isArray(data)) {
      NganSach.#allNganSach = [];
      return NganSach.lietKe();
    }

    NganSach.#allNganSach = data.map(
      (item) =>
        new NganSach({
          thang: item.thang,
          mucId: item.mucId,
          soTien: item.soTien
        })
    );
    return NganSach.lietKe();
  }

  static async saveAllNganSach() {
    const payload = NganSach.#allNganSach.map((item) => ({
      thang: item.thang,
      mucId: item.mucId,
      soTien: item.soTien
    }));
    await NganSach.cache.set(NganSach.cacheUrl, payload);
    return payload;
  }

  static from(thang, mucId) {
    const targetThang = thang == null ? "" : String(thang).trim();
    return (
      NganSach.#allNganSach.find(
        (item) => item.thang === targetThang && item.mucId === mucId
      ) || null
    );
  }

  capNhat({ thang, mucId, soTien } = {}) {
    if (thang !== undefined) {
      if (!thang || typeof thang !== "string" || !thang.trim()) {
        throw new TypeError("thang phải là chuỗi không rỗng.");
      }
      this.thang = thang.trim();
    }

    if (mucId !== undefined) {
      if (mucId === null || mucId === "") {
        throw new TypeError("mucId không được để trống.");
      }
      this.mucId = mucId;
    }

    if (soTien !== undefined) {
      if (typeof soTien !== "number" || Number.isNaN(soTien) || soTien < 0) {
        throw new TypeError("soTien phải là số hợp lệ lớn hơn hoặc bằng 0.");
      }
      this.soTien = soTien;
    }

    return this;
  }

  xoa() {
    const index = NganSach.#allNganSach.indexOf(this);
    if (index === -1) {
      return false;
    }
    NganSach.#allNganSach.splice(index, 1);
    return true;
  }

  static them({ thang, mucId, soTien }) {
    const existing = NganSach.from(thang, mucId);
    if (existing) {
      existing.capNhat({ thang, mucId, soTien });
      return existing;
    }

    const ns = new NganSach({ thang, mucId, soTien });
    NganSach.#allNganSach.push(ns);
    return ns;
  }

  static lietKe(filterCallback) {
    const list = [...NganSach.#allNganSach];
    if (typeof filterCallback === "function") {
      return list.filter(filterCallback);
    }
    return list;
  }
}
