import { useState, useEffect } from 'react'
import { isSafeSelector } from '@/lib/security'

// loại bỏ id class
function isDynamic(v: string) {
  return /\d{4,}|[0-9a-f]{8,}|^\d+$/.test(v)
}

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
        const sel = generateSelector(t, doc)
        if (isSafeSelector(sel)) setBlockedSelectors(prev => [...new Set([...prev, sel])])
        t.classList.remove('iframe-hover-highlight'); t.classList.add('iframe-blocked')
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
    if (!iframe || !previewHtml || !blockedSelectors.length) return
    const apply = () => {
      const doc = iframe.contentDocument
      if (!doc?.body) return
      doc.querySelectorAll('[data-pdf-blocked]').forEach(el => {
        ;(el as HTMLElement).style.removeProperty('display')
        el.removeAttribute('data-pdf-blocked')
        el.classList.remove('iframe-blocked')
      })
      blockedSelectors.forEach(sel => {
        if (!isSafeSelector(sel)) return
        try {
          doc.querySelectorAll(sel).forEach(el => {
            ;(el as HTMLElement).style.setProperty('display', 'none', 'important')
            el.setAttribute('data-pdf-blocked', 'true')
            el.classList.add('iframe-blocked')
          })
        } catch {}
      })
    }
    const timer = setTimeout(apply, 100)
    iframe.addEventListener('load', apply, { once: true })
    return () => { clearTimeout(timer); iframe.removeEventListener('load', apply) }
  }, [blockedSelectors, previewHtml, bindKey])

  const unblockElements = (doc: Document, sel: string) => {
    try {
      doc.querySelectorAll(sel).forEach(el => {
        el.classList.remove('iframe-blocked')
        ;(el as HTMLElement).style.removeProperty('display')
        el.removeAttribute('data-pdf-blocked')
      })
    } catch {}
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
    if (doc) {
      doc.querySelectorAll('[data-pdf-blocked]').forEach(el => {
        el.classList.remove('iframe-blocked')
        ;(el as HTMLElement).style.removeProperty('display')
        el.removeAttribute('data-pdf-blocked')
      })
    }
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