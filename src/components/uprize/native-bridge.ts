'use client'

/* ═══════════════════════════════════════════════════════════════════════════
   UPRIZEOS NATIVE SPATIAL BRIDGE — WebKitGTK / Hyprland Host Bridge

   Connects UprizeOS running inside the native `awnix-uprize-desktop`
   WebKitGTK 6.0 layer-shell host (`window.uprizeNative`) to native OS apps,
   Hyprland workspaces, and A2UI surface spawning, while keeping regular
   browser mode 100% unchanged.
   ═══════════════════════════════════════════════════════════════════════════ */

export interface NativeOsState {
  workspaces?: Array<{
    id: number
    name?: string
    windows?: number
    active?: boolean
  }>
  windows?: Array<{
    address: string
    class: string
    title: string
    workspace?: number
    active?: boolean
  }>
  activeApp?: string
  a2uiCount?: number
  services?: Record<string, boolean>
}

interface UprizeNativeBridge {
  invoke?: (action: string, payload?: Record<string, unknown>) => unknown
}

interface UprizeNativeWindow extends Window {
  uprizeNative?: UprizeNativeBridge
}

/** Returns true when hosted inside the native spatial desktop WebView. */
export function isNativeSpatialDesktop(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as UprizeNativeWindow).uprizeNative?.invoke === 'function'
  )
}

/** Safely invokes a native spatial desktop action via `window.uprizeNative.invoke`. */
export function invokeNativeSpatial(
  action: string,
  payload?: Record<string, unknown>,
): boolean {
  if (typeof window === 'undefined') return false
  const bridge = (window as UprizeNativeWindow).uprizeNative
  if (!bridge || typeof bridge.invoke !== 'function') return false
  try {
    const result = bridge.invoke(action, payload ?? {})
    return result !== false
  } catch (err) {
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn(`[uprize-native-bridge] invoke(${action}) failed:`, err)
    }
    return false
  }
}

/** Subscribes to native host scene switch events (`window` `'uprize:scene'`). */
export function subscribeNativeScene(cb: (scene: string) => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (event: Event) => {
    const custom = event as CustomEvent<{ scene?: string } | null>
    const scene = custom.detail?.scene
    if (typeof scene === 'string' && scene.trim().length > 0) {
      cb(scene.trim())
    }
  }
  window.addEventListener('uprize:scene', handler)
  return () => {
    window.removeEventListener('uprize:scene', handler)
  }
}

/** Subscribes to live native OS state snapshots (`window` `'uprize:os-state'`). */
export function subscribeNativeOsState(cb: (state: NativeOsState) => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const handler = (event: Event) => {
    const custom = event as CustomEvent<NativeOsState | null>
    const detail = custom.detail
    if (detail && typeof detail === 'object') {
      cb(detail)
    }
  }
  window.addEventListener('uprize:os-state', handler)
  return () => {
    window.removeEventListener('uprize:os-state', handler)
  }
}
