// @vitest-environment jsdom
/**
 * A first visit's map view (2026-12-23): once the acknowledgement is
 * answered, nothing else opens over the map. The settings dialog used to
 * open itself once here; it now opens from the Settings pill alone, and the
 * hint above the pill is what says where the choices are.
 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { maplibreStub } from './support/maplibre'

// The map needs WebGL; jsdom has none (design ref §7).
vi.mock('maplibre-gl', () => maplibreStub())
vi.mock('maplibre-gl/dist/maplibre-gl.css', () => ({}))

const { App } = await import('../../app/App')
const { ACK_KEY, ACK_DECLINED } = await import('../../app/ack')
const { SETTINGS_HINT_KEY } = await import('../../app/constants')
const { SETTINGS_HINT_TEXT } = await import('../../app/SettingsHint')

// Radix's Slider measures its thumb with a ResizeObserver, which jsdom does
// not implement.
class NoopResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}
globalThis.ResizeObserver ??= NoopResizeObserver as unknown as typeof ResizeObserver

declare global {
    // eslint-disable-next-line no-var
    var IS_REACT_ACT_ENVIRONMENT: boolean | undefined
}

let host: HTMLDivElement
let root: Root
let realFetch: typeof globalThis.fetch

beforeEach(async () => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    realFetch = globalThis.fetch
    globalThis.fetch = (() => Promise.reject(new Error('no network in this spec'))) as typeof fetch
    window.localStorage.clear()
    window.history.replaceState(null, '', '/')
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    await act(async () => {
        root.render(<App />)
    })
})

afterEach(async () => {
    await act(async () => {
        root.unmount()
    })
    host.remove()
    globalThis.fetch = realFetch
})

/** The one button whose text is `label`, anywhere on the page. */
function button(label: string): HTMLButtonElement {
    const found = Array.from(document.querySelectorAll('button'))
        .filter((b) => b.textContent?.trim() === label)
    expect(found.length, `exactly one ${JSON.stringify(label)} button`).toBe(1)
    return found[0] as HTMLButtonElement
}

async function click(el: HTMLElement): Promise<void> {
    await act(async () => {
        el.click()
    })
    // A turn for anything that would open on the back of the answer.
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0))
    })
}

test('answering the terms opens nothing else: no settings dialog, the hint standing', async () => {
    await click(button('Decline and Use Basic Map'))

    expect(window.localStorage.getItem(ACK_KEY)).toBe(ACK_DECLINED)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(host.querySelector('[role="note"]')?.textContent).toContain(SETTINGS_HINT_TEXT)
    expect(window.localStorage.getItem(SETTINGS_HINT_KEY)).toBeNull()
})

test('the Settings pill still opens the dialog, and answers the hint', async () => {
    await click(button('Decline and Use Basic Map'))
    await click(button('Settings'))

    const dialog = document.querySelector('[role="dialog"]')
    expect(dialog?.textContent).toContain('Text size')
    expect(window.localStorage.getItem(SETTINGS_HINT_KEY)).toBe('1')
})
