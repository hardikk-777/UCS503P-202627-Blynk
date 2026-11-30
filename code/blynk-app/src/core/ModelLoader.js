// ModelLoader — downloads the MediaPipe WASM runtime and the Face Landmarker model (FR-03).
import { FilesetResolver, FaceLandmarker } from '@mediapipe/tasks-vision'
import { WASM_URL, MODEL_URL } from '../config.js'

const TIMEOUT_MS = 30000
const MAX_AUTO_RETRIES = 3

function withTimeout(promise, ms, what) {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(what + ' timed out')), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export class ModelLoader {
  constructor() {
    this.loadState = 'idle' // idle | loading | ready | failed
    this.retryCount = 0
    this.landmarker = null
    this.fileset = null
    this.error = null
    this.listeners = new Set()
  }

  subscribe(fn) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  _set(state, error = null) {
    this.loadState = state
    this.error = error
    this.listeners.forEach((fn) => fn({ state, error, retryCount: this.retryCount }))
  }

  getLoadState() {
    return this.loadState
  }

  async loadRuntime() {
    this.fileset = await withTimeout(FilesetResolver.forVisionTasks(WASM_URL), TIMEOUT_MS, 'Runtime download')
    return this.fileset
  }

  async loadModel() {
    if (!this.fileset) await this.loadRuntime()

    // Test seam: lets automated tests supply a fake landmarker without any network.
    const factory = globalThis.__BLYNK_LANDMARKER_FACTORY__
    if (factory) {
      this.landmarker = await factory()
      return this.landmarker
    }

    const make = (delegate) =>
      FaceLandmarker.createFromOptions(this.fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: 'VIDEO',
        numFaces: 1,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      })
    try {
      this.landmarker = await withTimeout(make('GPU'), TIMEOUT_MS, 'Model download')
    } catch (gpuErr) {
      this.landmarker = await withTimeout(make('CPU'), TIMEOUT_MS, 'Model download')
    }
    return this.landmarker
  }

  // Loads runtime + model with up to 3 automatic retries (increasing delay).
  async load() {
    if (this.loadState === 'loading' || this.loadState === 'ready') return
    this._set('loading')
    let lastErr = null
    for (let attempt = 0; attempt <= MAX_AUTO_RETRIES; attempt++) {
      try {
        this.retryCount = attempt
        this.fileset = null
        await this.loadRuntime()
        await this.loadModel()
        this._set('ready')
        return
      } catch (err) {
        lastErr = err
        if (attempt < MAX_AUTO_RETRIES) await sleep(800 * (attempt + 1))
      }
    }
    this._set('failed', lastErr)
  }

  // Manual retry after the automatic ones are used up.
  retry() {
    if (this.loadState === 'loading') return Promise.resolve()
    this.loadState = 'idle'
    return this.load()
  }
}
