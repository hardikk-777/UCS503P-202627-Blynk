// FaceLandmarkDetector — runs the landmarker on a frame (FR-06). Landmarks live only in memory.

export class FaceLandmarkDetector {
  constructor(modelLoader) {
    this.modelLoader = modelLoader
    this.lastResult = null // { landmarks, width, height } | null
    this.lastTimestamp = -1
  }

  // Returns { landmarks, width, height } or null when no face is found.
  detect(frame, timestampMs) {
    const landmarker = this.modelLoader.landmarker
    if (!landmarker || !frame) {
      this.lastResult = null
      return null
    }
    // MediaPipe needs strictly increasing timestamps in VIDEO mode.
    const ts = timestampMs > this.lastTimestamp ? timestampMs : this.lastTimestamp + 1
    this.lastTimestamp = ts
    let res
    try {
      res = landmarker.detectForVideo(frame, ts)
    } catch (e) {
      this.lastResult = null
      return null
    }
    const lm = res && res.faceLandmarks && res.faceLandmarks[0]
    if (!lm || lm.length < 400) {
      this.lastResult = null
      return null
    }
    this.lastResult = {
      landmarks: lm,
      width: frame.videoWidth || frame.width || 640,
      height: frame.videoHeight || frame.height || 480,
    }
    return this.lastResult
  }

  isFacePresent() {
    return this.lastResult !== null
  }
}
