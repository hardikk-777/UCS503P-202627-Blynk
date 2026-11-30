// CameraCapture — the only code that touches the webcam (FR-01, FR-02, FR-20).
// It asks for video only (never audio) and keeps frames in memory.

export class CameraError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'CameraError'
    this.code = code // 'denied' | 'notfound' | 'inuse' | 'unsupported' | 'unknown'
  }
}

export class CameraCapture {
  constructor() {
    this.stream = null
    this.videoElement = null
    this.permissionState = 'prompt' // 'prompt' | 'granted' | 'denied'
    this.onEnded = null
  }

  async requestCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new CameraError(
        'unsupported',
        'This browser cannot access a camera here. Open Blynk over HTTPS (or localhost) in a current version of Chrome.',
      )
    }
    if (this.stream) return this.stream
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })
      this.stream = stream
      this.permissionState = 'granted'
      stream.getVideoTracks().forEach((t) => {
        t.addEventListener('ended', () => {
          if (this.onEnded) this.onEnded()
        })
      })
      return stream
    } catch (err) {
      const name = err && err.name
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        this.permissionState = 'denied'
        throw new CameraError(
          'denied',
          'Camera permission was blocked. Click the camera icon in the address bar, allow camera access for this site, then press Retry.',
        )
      }
      if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        throw new CameraError('notfound', 'No camera was found. Plug in or enable a webcam, then press Retry.')
      }
      if (name === 'NotReadableError' || name === 'AbortError') {
        throw new CameraError('inuse', 'The camera is being used by another application. Close it, then press Retry.')
      }
      throw new CameraError('unknown', 'The camera could not be started: ' + ((err && err.message) || 'unknown error'))
    }
  }

  async attachToVideo(videoElement) {
    if (!this.stream) throw new CameraError('unknown', 'No camera stream to attach.')
    this.videoElement = videoElement
    videoElement.srcObject = this.stream
    videoElement.muted = true
    videoElement.playsInline = true
    await new Promise((resolve) => {
      if (videoElement.readyState >= 2) return resolve()
      videoElement.addEventListener('loadeddata', () => resolve(), { once: true })
    })
    try {
      await videoElement.play()
    } catch (e) {
      /* autoplay can reject if the element is already playing; safe to ignore */
    }
  }

  // Returns the video element when it holds a fresh frame, otherwise null.
  getCurrentFrame() {
    const v = this.videoElement
    if (!v || v.readyState < 2 || v.videoWidth === 0) return null
    return v
  }

  stopCamera() {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop())
      this.stream = null
    }
    if (this.videoElement) {
      this.videoElement.srcObject = null
    }
    this.permissionState = this.permissionState === 'denied' ? 'denied' : 'prompt'
  }

  getPermissionState() {
    return this.permissionState
  }
}
