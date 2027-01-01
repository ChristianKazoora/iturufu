import { PATTERNS } from '../storage.ts'
import type { Pattern } from '../storage.ts'
import { nextScale } from './quality.ts'
import { FRAGMENT, VERTEX } from './shader.ts'

/** CSS pixels inside the canvas. */
export type Point = readonly [x: number, y: number]

export interface Table {
  setPattern(pattern: Pattern): void
  /** Where the stack rests. The spiral coils around it. */
  setHome(at: Point): void
  setLight(at: Point | null): void
  setColoured(on: boolean): void
  /** `reveal` lays the colour down as it spreads; `play` is a light press of the pencil. */
  ripple(at: Point, kind: 'reveal' | 'play'): void
  destroy(): void
}

const RIPPLES = {
  reveal: { power: 1, seconds: 4.4 },
  play: { power: 0.5, seconds: 1.6 },
}

interface Ripple {
  at: Point
  kind: keyof typeof RIPPLES
  startedAt: number
}

const UNIFORMS = [
  'res', 'mid', 'deck', 'light', 'src', 'dpr', 'pattern', 'k', 'wave', 'power', 'tint', 'boil',
] as const
type Uniform = (typeof UNIFORMS)[number]
type Locations = Record<Uniform, WebGLUniformLocation | null>

function build(gl: WebGL2RenderingContext): Locations | null {
  const program = gl.createProgram()
  const shaders: WebGLShader[] = []
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    shaders.push(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) {
      const logs = shaders.map((shader) => gl.getShaderInfoLog(shader))
      console.error('The table could not be built.', gl.getProgramInfoLog(program), ...logs)
    }
    return null
  }
  gl.useProgram(program)
  gl.bindVertexArray(gl.createVertexArray())
  return Object.fromEntries(
    UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Locations
}

/** Hides the canvas whenever it cannot draw; the page then shows a plain floor. */
export function createTable(canvas: HTMLCanvasElement): Table | null {
  canvas.hidden = true
  const context = canvas.getContext('webgl2', {
    antialias: false,
    powerPreference: 'low-power',
    // Without a graphics chip each frame takes seconds and the game freezes.
    failIfMajorPerformanceCaveat: true,
  })
  if (!context) return null
  const gl = context
  const built = build(gl)
  if (!built) return null
  canvas.hidden = false

  let locations = built
  let pattern: Pattern = 'diamonds'
  let home: Point = [0, 0]
  let light: Point | null = null
  let coloured = false
  let ripple: Ripple | null = null
  let frame = 0
  let scale = Math.min(window.devicePixelRatio || 1, 2)
  let lastFrameAt = 0
  let frameTimes: number[] = []

  /** Draws on request only: an untouched table costs nothing. */
  const request = () => {
    if (!frame) frame = requestAnimationFrame(draw)
  }

  const set = (name: Uniform, value: number | Point) => {
    if (typeof value === 'number') gl.uniform1f(locations[name], value)
    else gl.uniform2f(locations[name], value[0], value[1])
  }

  function measure(now: number): void {
    if (lastFrameAt) frameTimes.push(now - lastFrameAt)
    lastFrameAt = now
    const next = nextScale(frameTimes, scale)
    if (next !== scale || frameTimes.length > 60) frameTimes = []
    scale = next
  }

  function draw(now: number): void {
    frame = 0
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height || gl.isContextLost()) return

    let wave = 0
    let power = 0
    let boil = 0
    const source = ripple?.at ?? [0, 0]
    if (ripple) {
      measure(now)
      const { power: strength, seconds } = RIPPLES[ripple.kind]
      const elapsed = Math.max(0, now - ripple.startedAt) / 1000
      if (elapsed >= seconds) {
        if (ripple.kind === 'reveal') coloured = true
        ripple = null
      } else {
        wave = ((elapsed / seconds) * (width * 0.8 + height * 0.6)) * 1.1 - 60
        power = strength * Math.max(0.01, 1 - (elapsed / seconds) ** 2)
        // Outlines are redrawn seven times a second, like a hand-drawn film.
        boil = Math.floor(elapsed * 7) % 4
        request()
      }
    }
    if (!ripple) lastFrameAt = 0

    const pixelWidth = Math.round(width * scale)
    const pixelHeight = Math.round(height * scale)
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth
      canvas.height = pixelHeight
    }
    gl.viewport(0, 0, pixelWidth, pixelHeight)
    set('res', [width, height])
    set('mid', [width / 2, height / 2])
    set('deck', home)
    set('light', light ?? [width * 0.16, height * 0.08])
    set('src', source)
    set('dpr', scale)
    set('pattern', PATTERNS.indexOf(pattern))
    set('k', Math.max(0.62, Math.min(width, height * 1.5) / 1100))
    set('wave', wave)
    set('power', power)
    set('tint', coloured ? 1 : 0)
    set('boil', boil)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  // Phones drop the context after switching apps.
  const onLost = (event: Event) => {
    event.preventDefault()
    canvas.hidden = true
  }
  const onRestored = () => {
    const rebuilt = build(gl)
    if (!rebuilt) return
    locations = rebuilt
    canvas.hidden = false
    request()
  }
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)
  const resize = new ResizeObserver(request)
  resize.observe(canvas)

  return {
    setPattern(next) {
      pattern = next
      request()
    },
    setHome(at) {
      home = at
      request()
    },
    setLight(at) {
      light = at
      request()
    },
    setColoured(on) {
      // A reveal that is still spreading ends coloured by itself.
      if (on && ripple?.kind === 'reveal') return
      coloured = on
      ripple = null
      request()
    },
    ripple(at, kind) {
      // A small ripple must not cut off the one that is laying down the colour.
      if (ripple?.kind === 'reveal' && kind === 'play') return
      ripple = { at, kind, startedAt: performance.now() }
      request()
    },
    destroy() {
      cancelAnimationFrame(frame)
      resize.disconnect()
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
    },
  }
}
