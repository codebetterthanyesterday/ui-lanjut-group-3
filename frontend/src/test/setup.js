// apiUpload memakai XMLHttpRequest. Di unit test, kirimannya diteruskan ke fetch global
// supaya spec cukup meniru satu jalur jaringan (fetch).
class FetchBackedXhr {
  upload = {}
  headers = {}
  #controller = new AbortController()

  open(method, url) {
    this.method = method
    this.url = url
  }

  setRequestHeader(name, value) {
    this.headers[name] = value
  }

  abort() {
    this.#controller.abort()
    this.onabort?.()
    this.onloadend?.()
  }

  async send(body) {
    const { method, url, headers } = this
    try {
      const response = await fetch(url, { method, headers, body })
      if (this.#controller.signal.aborted) return
      this.status = response.status
      this.responseText = await response.text()
      this.onload?.()
    } catch {
      if (this.#controller.signal.aborted) return
      this.onerror?.()
    }
    this.onloadend?.()
  }
}

globalThis.XMLHttpRequest = FetchBackedXhr

// jsdom tidak menghitung tata letak, jadi Range tidak punya fungsi ukur yang dipanggil editor
// teks (ProseMirror) saat menggulir ke kursor. Beri ukuran nol, sama seperti Element di jsdom.
// Test di lingkungan Node tidak punya Range sama sekali.
if (globalThis.Range) {
  Range.prototype.getClientRects ??= () => []
  Range.prototype.getBoundingClientRect ??= () => new DOMRect()
}
