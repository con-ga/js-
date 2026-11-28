export class MyCache {
  /**
   * Origin mặc định để phân giải đường dẫn tương đối.
   * Tự động lấy từ globalThis.location.origin nếu chạy trong môi trường có location.
   * @type {string}
   */
  static origin =
    typeof globalThis !== "undefined" &&
    globalThis.location &&
    globalThis.location.origin
      ? globalThis.location.origin
      : "";

  #cacheName;
  #cachePromise = null;

  /**
   * @param {string} [cacheName="my-cache-v1"] - Tên cache storage bucket
   */
  constructor(cacheName = "my-cache-v1") {
    if (!cacheName || typeof cacheName !== "string") {
      throw new TypeError("cacheName phải là chuỗi không rỗng.");
    }
    this.#cacheName = cacheName;
  }

  /**
   * Phân giải đường dẫn:
   * - Nếu `url` là URL tuyệt đối (ví dụ: https://example.com/a.json), giữ nguyên.
   * - Nếu `url` là đường dẫn tương đối (ví dụ: /api/data.json hoặc data.json), ghép với `MyCache.origin`.
   * @param {string} url
   * @returns {string}
   */
  static resolveUrl(url) {
    if (typeof url !== "string" || !url.trim()) {
      throw new TypeError("url phải là chuỗi không rỗng.");
    }

    const trimmed = url.trim();
    const base = MyCache.origin || undefined;

    try {
      return new URL(trimmed, base).href;
    } catch {
      throw new TypeError(
        `Không thể phân giải URL "${trimmed}" với origin "${MyCache.origin || "(trống)"}".`
      );
    }
  }

  /**
   * Lấy instance Cache của trình duyệt (lazy & cached promise).
   * @returns {Promise<Cache>}
   */
  async #getCache() {
    if (typeof globalThis === "undefined" || !("caches" in globalThis)) {
      throw new Error("Cache API không khả dụng trong môi trường hiện tại.");
    }

    if (!this.#cachePromise) {
      this.#cachePromise = globalThis.caches.open(this.#cacheName);
    }

    return this.#cachePromise;
  }

  /**
   * Đọc dữ liệu JSON từ cache theo url.
   * Trả về `null` nếu không tìm thấy hoặc nội dung không phải JSON hợp lệ.
   * @template T
   * @param {string} url
   * @returns {Promise<T|null>}
   */
  async get(url) {
    const resolvedUrl = MyCache.resolveUrl(url);
    const cache = await this.#getCache();
    const response = await cache.match(resolvedUrl);

    if (!response) {
      return null;
    }

    try {
      return await response.json();
    } catch {
      throw new SyntaxError(`Dữ liệu tại "${resolvedUrl}" không phải JSON hợp lệ.`);
    }
  }

  /**
   * Lưu nội dung dạng JSON vào cache theo url.
   * @param {string} url
   * @param {*} content - Dữ liệu có thể serialize sang JSON
   * @returns {Promise<void>}
   */
  async set(url, content) {
    const resolvedUrl = MyCache.resolveUrl(url);
    const cache = await this.#getCache();

    let serialized;
    try {
      serialized = JSON.stringify(content);
    } catch (err) {
      throw new TypeError(`Không thể chuyển đổi content sang JSON: ${err.message}`);
    }

    if (serialized === undefined) {
      throw new TypeError("content không thể là undefined hoặc hàm/symbol đơn lẻ khi lưu JSON.");
    }

    const response = new Response(serialized, {
      headers: {
        "Content-Type": "application/json; charset=utf-8"
      }
    });

    await cache.put(resolvedUrl, response);
  }

  /**
   * Xóa một mục trong cache theo url.
   * @param {string} url
   * @returns {Promise<boolean>}
   */
  async delete(url) {
    const resolvedUrl = MyCache.resolveUrl(url);
    const cache = await this.#getCache();
    return cache.delete(resolvedUrl);
  }
}