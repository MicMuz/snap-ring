// Lightweight zero-dependency canvas replay clip recorder (.webm)
// Gracefully disables itself on browsers/WebViews without captureStream/MediaRecorder.

export class ReplayRecorder {
  constructor(canvas) {
    this.canvas = canvas;
    this.recorder = null;
    this.chunks = [];
    this.lastBlob = null;
    this.lastUrl = null;
    this.enabled = false;
    this.supported =
      typeof MediaRecorder !== "undefined" &&
      canvas &&
      typeof canvas.captureStream === "function";
  }

  start() {
    if (!this.supported || !this.enabled || this.recorder?.state === "recording") return;
    try {
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : MediaRecorder.isTypeSupported("video/webm")
          ? "video/webm"
          : "";
      const stream = this.canvas.captureStream(30);
      this.chunks = [];
      this.recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1800000 })
        : new MediaRecorder(stream);

      this.recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          this.chunks.push(e.data);
          // Keep buffer trimmed to recent chunks (~last 8-12 seconds)
          if (this.chunks.length > 10) {
            this.chunks.shift();
          }
        }
      };

      this.recorder.onstop = () => {
        if (this.chunks.length > 0) {
          if (this.lastUrl) URL.revokeObjectURL(this.lastUrl);
          this.lastBlob = new Blob(this.chunks, { type: "video/webm" });
          this.lastUrl = URL.createObjectURL(this.lastBlob);
          if (typeof this.onClipReady === "function") this.onClipReady(this.lastBlob);
        }
      };

      this.recorder.start(1000);
    } catch {
      this.supported = false;
      this.recorder = null;
    }
  }

  stop() {
    if (this.recorder && this.recorder.state === "recording") {
      try {
        this.recorder.stop();
      } catch {
        // Ignore stop errors
      }
    }
  }

  hasClip() {
    return Boolean(this.lastBlob && this.lastBlob.size > 0);
  }

  async shareOrDownload() {
    if (!this.lastBlob) return false;
    const file = new File([this.lastBlob], "snap-ring-clip.webm", { type: "video/webm" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          title: "SNAP RING Replay Clip",
          text: "Check out this SNAP RING cascade!",
          files: [file]
        });
        return true;
      } catch {
        // Fallback to download
      }
    }
    const url = this.lastUrl || URL.createObjectURL(this.lastBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "snap-ring-clip.webm";
    a.click();
    return true;
  }
}
