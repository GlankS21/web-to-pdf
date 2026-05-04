import { useState, useEffect, useRef } from 'react'
import { isSafeSelector } from '@/lib/security'

// loại bỏ id class
function isDynamic(v: string) {
  return /\d{4,}|[0-9a-f]{8,}|^\d+$/.test(v)
}

const BLOCK_ROOT_HINT = /(cookie|consent|gdpr|popup|modal|dialog|overlay|banner|dropdown|menu|listbox|select|accordion|drawer|sheet|popover|tooltip|notice|alert|panel|submenu|portal)/i
const ROOT_ROLES = new Set(['dialog', 'alertdialog', 'menu', 'listbox', 'tooltip', 'navigation', 'combobox', 'tablist', 'tabpanel'])
const GENERIC_TAGS = new Set(['html', 'body', 'main', 'article', 'section'])
const BLOCK_STYLE_ID = '__pdf_block_rules'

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

// Write all blocked selectors as CSS rules into a <style> tag in the iframe.
// This avoids per-element inline-style manipulation so undo/reset always
// restores the element's original display (inline or cascaded).
function syncBlockStyle(doc: Document, selectors: string[]) {
  let style = doc.getElementById(BLOCK_STYLE_ID) as HTMLStyleElement | null
  if (!style) {
    style = doc.createElement('style')
    style.id = BLOCK_STYLE_ID
    doc.head?.appendChild(style)
  }
  style.textContent = selectors
    .filter(isSafeSelector)
    .map(sel => `${sel}{display:none!important}`)
    .join('\n')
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
  const [isBlockMode, setIsBlockMode]           = useState(false)
  const [blockedSelectors, setBlockedSelectors] = useState<string[]>([])
  // Ref so the click handler always reads the latest list without stale closure.
  const blockedSelectorsRef = useRef(blockedSelectors)
  useEffect(() => { blockedSelectorsRef.current = blockedSelectors }, [blockedSelectors])

  // Sync blocked selectors as CSS rules into the iframe.
  // Removing a selector from the list removes the CSS rule → element's own display
  // (whether from stylesheet or inline) takes back over → reliably visible again.
  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe || !previewHtml) return
    const apply = () => {
      const doc = iframe.contentDocument
      if (!doc?.head) return
      syncBlockStyle(doc, blockedSelectors)
    }
    apply()
    iframe.addEventListener('load', apply)
    return () => iframe.removeEventListener('load', apply)
  }, [iframeRef, blockedSelectors, previewHtml, bindKey])

  // Attach/detach hover-highlight + click-to-block listeners inside the iframe.
  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe || !previewHtml) return
    const setup = () => {
      const doc = iframe.contentDocument
      if (!doc) return
      if (!doc.getElementById('__block_mode_styles')) {
        const s = doc.createElement('style')
        s.id = '__block_mode_styles'
        s.textContent = `.iframe-hover-highlight{outline:2px solid #f00!important;outline-offset:1px!important;cursor:pointer!important;background:rgba(255,0,0,0.15)!important;z-index:999999!important}`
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
        const next = [...new Set([...blockedSelectorsRef.current, sel])]
        // Apply immediately for instant visual feedback (before React re-render).
        syncBlockStyle(doc, next)
        setBlockedSelectors(next)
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
    const onLoad = () => { teardown?.(); teardown = setup() || undefined }
    iframe.addEventListener('load', onLoad)
    if (iframe.contentDocument?.readyState === 'complete') onLoad()
    return () => { iframe.removeEventListener('load', onLoad); teardown?.() }
  }, [iframeRef, previewHtml, isBlockMode, bindKey])

  const handleUndo    = () => setBlockedSelectors(prev => prev.slice(0, -1))
  const handleReset   = () => setBlockedSelectors([])
  const removeSelector = (sel: string) => setBlockedSelectors(prev => prev.filter(s => s !== sel))

  return {
    isBlockMode, setIsBlockMode,
    blockedSelectors, setBlockedSelectors,
    handleUndo, handleReset, removeSelector,
  }
}