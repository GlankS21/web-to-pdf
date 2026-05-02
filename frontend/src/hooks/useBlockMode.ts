import { useState, useEffect } from 'react'
import { isSafeSelector } from '@/lib/security'

// loại bỏ id class
function isDynamic(v: string) {
  return /\d{4,}|[0-9a-f]{8,}|^\d+$/.test(v)
}

const BLOCK_ROOT_HINT = /(cookie|consent|gdpr|popup|modal|dialog|overlay|banner|dropdown|menu|listbox|select|accordion|drawer|sheet|popover|tooltip|notice|alert|panel|submenu|portal)/i
const ROOT_ROLES = new Set(['dialog', 'alertdialog', 'menu', 'listbox', 'tooltip', 'navigation', 'combobox', 'tablist', 'tabpanel'])
const GENERIC_TAGS = new Set(['html', 'body', 'main', 'article', 'section'])
const SOURCE_ATTR = 'data-pdf-block-source'

// tạo css selector
function generateSelector(el: HTMLElement, doc: Document): string {
  const parts: string[] = []
  let node: HTMLElement | null = el
  while (node !== null && node !== doc.body && node !== doc.documentElement) {
    if (node.id && !isDynamic(node.id)) { parts.unshift('#' + CSS.escape(node.id)); break }
    const stableClasses = Array.from(node.classList).filter(c =>
      c.length > 2 &&
      !/^(is-|has-|js-|active|hover|focus|open|visible|hidden|loading|selected|checked|disabled|iframe-)/.test(c) &&
      !isDynamic(c)
    )
    if (stableClasses.length > 0) {
      const sel = node.tagName.toLowerCase() + '.' + stableClasses.map(c => CSS.escape(c)).join('.')
      if (doc.querySelectorAll(sel).length === 1) { parts.unshift(sel); break }
      parts.unshift(sel); node = node.parentElement as HTMLElement | null; continue
    }
    const da = Array.from(node.attributes).find(a =>
      a.name.startsWith('data-') && a.value && a.value.length < 60 && !isDynamic(a.value)
    )
    if (da) {
      const ds = `[${da.name}="${CSS.escape(da.value)}"]`
      if (doc.querySelectorAll(ds).length === 1) { parts.unshift(ds); break }
    }
    const par = node.parentElement as HTMLElement | null
    if (!par) break
    parts.unshift(`${node.tagName.toLowerCase()}:nth-child(${Array.from(par.children).indexOf(node) + 1})`)
    node = par
  }
  return parts.join(' > ')
}

function findBlockRoot(el: HTMLElement, doc: Document): HTMLElement {
  let fallback: HTMLElement | null = null
  for (let node: HTMLElement | null = el; node && node !== doc.body && node !== doc.documentElement; node = node.parentElement) {
    const tag = node.tagName.toLowerCase()
    const role = (node.getAttribute('role') || '').toLowerCase()
    const clsId = `${typeof node.className === 'string' ? node.className : ''} ${node.id || ''}`.toLowerCase()
    const state = `${node.getAttribute('data-state') || ''} ${node.getAttribute('data-open') || ''} ${node.getAttribute('data-expanded') || ''}`.toLowerCase()
    const cs = window.getComputedStyle(node)
    const zIndex = Number.parseInt(cs.zIndex || '', 10)
    const rect = node.getBoundingClientRect()
    const isOverlayLike = ['fixed', 'absolute'].includes(cs.position)
      && Number.isFinite(zIndex)
      && zIndex >= 10
      && rect.width > 80
      && rect.height > 20
    const isStrongRoot = node.getAttribute('aria-modal') === 'true'
      || ROOT_ROLES.has(role)
      || BLOCK_ROOT_HINT.test(clsId)
      || BLOCK_ROOT_HINT.test(state)
      || ['dialog', 'details', 'summary', 'select'].includes(tag)
      || ((tag === 'ul' || tag === 'ol') && (role === 'menu' || role === 'listbox' || BLOCK_ROOT_HINT.test(clsId)))
      || (node.getAttribute('aria-expanded') === 'true' && node.childElementCount > 0)
      || isOverlayLike

    if (isStrongRoot && !GENERIC_TAGS.has(tag)) return node
    if (!fallback && ['li', 'details', 'summary', 'option'].includes(tag)) fallback = node
  }
  return fallback || el
}

function collectControlledElements(source: HTMLElement, doc: Document): HTMLElement[] {
  const result = new Set<HTMLElement>()

  const addMatches = (selector: string) => {
    if (!selector) return
    try {
      doc.querySelectorAll(selector).forEach(node => {
        if (node instanceof HTMLElement) result.add(node)
      })
    } catch {}
  }

  const addIdRefs = (rawValue: string) => {
    rawValue
      .split(/\s+/)
      .map(token => token.trim())
      .filter(Boolean)
      .forEach(token => addMatches(`#${CSS.escape(token.replace(/^#/, ''))}`))
  }

  ;['aria-controls', 'data-target', 'data-bs-target'].forEach(attr => {
    const rawValue = source.getAttribute(attr)
    if (!rawValue) return
    const normalized = rawValue.trim()
    if (!normalized) return
    if (/^[#.\[]/.test(normalized)) {
      addMatches(normalized)
      return
    }
    addIdRefs(normalized)
  })

  const href = source.getAttribute('href')
  if (href?.startsWith('#') && href.length > 1) addIdRefs(href)
  if (source.id && !isDynamic(source.id)) addMatches(`[aria-labelledby~="${CSS.escape(source.id)}"]`)

  if (source.getAttribute('aria-expanded') === 'true') {
    const sibling = source.nextElementSibling
    if (sibling instanceof HTMLElement) result.add(sibling)
  }

  return Array.from(result)
}

function resolveBlockedElements(doc: Document, selector: string): HTMLElement[] {
  const targets = new Set<HTMLElement>()
  try {
    doc.querySelectorAll(selector).forEach(node => {
      if (!(node instanceof HTMLElement)) return
      const root = findBlockRoot(node, doc)
      targets.add(root)
      collectControlledElements(node, doc).forEach(related => targets.add(findBlockRoot(related, doc)))
      if (root !== node) {
        collectControlledElements(root, doc).forEach(related => targets.add(findBlockRoot(related, doc)))
      }
    })
  } catch {}
  return Array.from(targets)
}

function markBlockedElement(el: HTMLElement, source: string) {
  el.style.setProperty('display', 'none', 'important')
  el.setAttribute('data-pdf-blocked', 'true')
  el.setAttribute(SOURCE_ATTR, source)
  el.classList.add('iframe-blocked')
}

function clearBlockedElements(doc: Document) {
  doc.querySelectorAll('[data-pdf-blocked]').forEach(node => {
    if (!(node instanceof HTMLElement)) return
    node.style.removeProperty('display')
    node.removeAttribute('data-pdf-blocked')
    node.removeAttribute(SOURCE_ATTR)
    node.classList.remove('iframe-blocked')
  })
}

function applyBlockedSelector(doc: Document, selector: string): number {
  const targets = resolveBlockedElements(doc, selector)
  targets.forEach(node => markBlockedElement(node, selector))
  return targets.length
}

function pickBlockSelector(el: HTMLElement, doc: Document): string {
  const root = findBlockRoot(el, doc)
  return generateSelector(root, doc) || generateSelector(el, doc)
}

export function useBlockMode(
  iframeRef: React.RefObject<HTMLIFrameElement | null>,
  previewHtml: string | null,
  bindKey?: string,
) {
  const [isBlockMode, setIsBlockMode]       = useState(false)
  const [blockedSelectors, setBlockedSelectors] = useState<string[]>([])

  // attach/detach click & hover listeners inside iframe
  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe || !previewHtml) return
    const setup = () => {
      const doc = iframe.contentDocument
      if (!doc) return
      if (!doc.getElementById('__block_mode_styles')) {
        const s = doc.createElement('style')
        s.id = '__block_mode_styles'
        s.textContent = `.iframe-hover-highlight{outline:2px solid #f00!important;outline-offset:1px!important;cursor:pointer!important;background:rgba(255,0,0,0.15)!important;z-index:999999!important}.iframe-blocked{display:none!important}`
        doc.head?.appendChild(s)
      }
      const onMove = (e: MouseEvent) => {
        if (!isBlockMode) return
        const t = e.target as HTMLElement
        doc.querySelectorAll('.iframe-hover-highlight').forEach(el => el.classList.remove('iframe-hover-highlight'))
        if (t !== doc.body && t !== doc.documentElement) t.classList.add('iframe-hover-highlight')
      }
      const onClick = (e: MouseEvent) => {
        if (!isBlockMode) return
        e.preventDefault(); e.stopPropagation()
        const t = e.target as HTMLElement
        const sel = pickBlockSelector(t, doc).trim()
        if (!sel || !isSafeSelector(sel)) return

        // Hide immediately in iframe for responsive UX.
        const matched = applyBlockedSelector(doc, sel)
        if (matched === 0) {
          const fallbackRoot = findBlockRoot(t, doc)
          markBlockedElement(fallbackRoot, sel)
          collectControlledElements(fallbackRoot, doc).forEach(node => markBlockedElement(node, sel))
        }

        setBlockedSelectors(prev => [...new Set([...prev, sel])])
        t.classList.remove('iframe-hover-highlight')
      }
      doc.addEventListener('mousemove', onMove)
      doc.addEventListener('click', onClick, true)
      return () => {
        doc.removeEventListener('mousemove', onMove)
        doc.removeEventListener('click', onClick, true)
      }
    }
    let teardown: (() => void) | undefined
    const onLoad = () => {
      teardown?.()
      teardown = setup() || undefined
    }

    iframe.addEventListener('load', onLoad)
    if (iframe.contentDocument?.readyState === 'complete') onLoad()

    return () => {
      iframe.removeEventListener('load', onLoad)
      teardown?.()
    }
  }, [previewHtml, isBlockMode, bindKey])

  // sync blocked selectors into iframe DOM
  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe || !previewHtml) return
    const apply = () => {
      const doc = iframe.contentDocument
      if (!doc?.body) return

      const active = new Set(blockedSelectors)
      doc.querySelectorAll(`[${SOURCE_ATTR}]`).forEach(node => {
        if (!(node instanceof HTMLElement)) return
        const source = node.getAttribute(SOURCE_ATTR) || ''
        if (active.has(source)) return
        node.style.removeProperty('display')
        node.removeAttribute('data-pdf-blocked')
        node.removeAttribute(SOURCE_ATTR)
        node.classList.remove('iframe-blocked')
      })

      blockedSelectors.forEach(sel => {
        if (!isSafeSelector(sel)) return
        const matched = applyBlockedSelector(doc, sel)
        if (matched > 0) return

        // Keep elements already hidden for this selector if selector can't be resolved now.
        const existing = doc.querySelectorAll(`[${SOURCE_ATTR}="${CSS.escape(sel)}"]`)
        existing.forEach(node => {
          if (!(node instanceof HTMLElement)) return
          node.style.setProperty('display', 'none', 'important')
          node.setAttribute('data-pdf-blocked', 'true')
          node.classList.add('iframe-blocked')
        })
      })
    }
    const timer = setTimeout(apply, 100)
    iframe.addEventListener('load', apply, { once: true })
    return () => { clearTimeout(timer); iframe.removeEventListener('load', apply) }
  }, [blockedSelectors, previewHtml, bindKey])

  const unblockElements = (doc: Document, sel: string) => {
    doc.querySelectorAll('[data-pdf-block-source]').forEach(node => {
      if (!(node instanceof HTMLElement)) return
      if (node.getAttribute(SOURCE_ATTR) !== sel) return
      node.classList.remove('iframe-blocked')
      node.style.removeProperty('display')
      node.removeAttribute('data-pdf-blocked')
      node.removeAttribute(SOURCE_ATTR)
    })
  }

  const handleUndo = () => {
    if (!blockedSelectors.length) return
    const last = blockedSelectors[blockedSelectors.length - 1]
    setBlockedSelectors(prev => prev.slice(0, -1))
    const doc = iframeRef.current?.contentDocument
    if (doc) unblockElements(doc, last)
  }

  const handleReset = () => {
    const doc = iframeRef.current?.contentDocument
    if (doc) clearBlockedElements(doc)
    setBlockedSelectors([])
  }

  const removeSelector = (sel: string) => {
    const doc = iframeRef.current?.contentDocument
    if (doc) unblockElements(doc, sel)
    setBlockedSelectors(prev => prev.filter(s => s !== sel))
  }

  return {
    isBlockMode, setIsBlockMode,
    blockedSelectors, setBlockedSelectors,
    handleUndo, handleReset, removeSelector,
  }
}