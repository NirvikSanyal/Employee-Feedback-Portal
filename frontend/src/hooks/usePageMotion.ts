import { useLayoutEffect } from 'react'
import { useLocation } from 'react-router-dom'
import gsap from 'gsap'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import '../styles/motion.css'

const revealSelector = [
  '.login-brand > .brand', '.login-illustration', '.login-brand h1', '.login-copy p',
  '.login-panel > .login-form', '.login-panel > .demo', '.login-panel > .mode-note',
  '.topbar > .brand', '.roster-head', '.roster-list > li',
  '.overview > div', '.ov-block', '.seed', '.ws-head', '.dims', '.compose',
  '.history-side > h2', '.hist', '.emp-hero > div', '.trend', '.section-title',
  '.entry-card', '.insight-card', '.avg-card', '.emp-empty', '.error-screen',
  '.ai-result', '.insight-body', '.ai-note',
].join(', ')

export function usePageMotion() {
  const { pathname } = useLocation()

  useLayoutEffect(() => {
    const root = document.getElementById('root')
    if (!root) return

    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', context => {
      const lenis: Lenis = new Lenis({
        autoRaf: true,
        autoResize: true,
        lerp: 0.1,
        smoothWheel: true,
        syncTouch: false,
        allowNestedScroll: true,
        stopInertiaOnNavigate: true,
        prevent: node => {
          const nativeControl = Boolean(node.closest('textarea, input, select, .roster-list, [data-lenis-prevent]'))
          // Native controls must not inherit a still-running page scroll.
          if (nativeControl) lenis.reset()
          return nativeControl
        },
      })

      const cancelMomentum = () => { lenis.reset() }
      const onNativeScroll = () => {
        // Lenis writes rounded animated positions. A larger difference means
        // the browser, scrollbar, or application deliberately moved the page.
        if (lenis.isScrolling === 'smooth' && Math.abs(lenis.actualScroll - lenis.animatedScroll) > 2) {
          cancelMomentum()
        }
      }
      const onNavigationKey = (event: KeyboardEvent) => {
        if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) cancelMomentum()
      }
      window.addEventListener('scroll', onNativeScroll, { passive: true })
      window.addEventListener('pointerdown', cancelMomentum, true)
      window.addEventListener('keydown', onNavigationKey, true)

      const seen = new WeakSet<Element>()
      const reveals = new WeakMap<Element, gsap.core.Tween>()
      const pending = new Set<Element>()
      let frame = 0
      const viewport = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          reveals.get(entry.target)?.play()
          viewport.unobserve(entry.target)
        }
      }, { rootMargin: '0px 0px 24px 0px', threshold: 0.05 })

      // Context-safe callbacks also clean up animations added by async React renders.
      const reveal = context.add('revealContent', (scope: Element) => {
        const targets = [
          ...(scope.matches(revealSelector) ? [scope] : []),
          ...scope.querySelectorAll(revealSelector),
        ]
        let index = 0
        for (const target of targets) {
          if (seen.has(target) || !target.isConnected) continue
          seen.add(target)
          target.setAttribute('data-motion-reveal', '')
          const inRoster = target.matches('.roster-list > li')
          const belowFold = !inRoster && target.getBoundingClientRect().top >= window.innerHeight - 24
          const isPanel = target.matches('.roster-head, .roster-list > li, .dims, .compose, .hist, .entry-card, .insight-card, .avg-card, .ai-result, .insight-body, .ai-note')
          const tween = gsap.from(target, {
            ...(belowFold ? { opacity: 0.92 } : { autoAlpha: 0 }),
            // Large panels only fade, keeping document height and scroll anchors stable.
            y: isPanel ? 0 : 16,
            duration: inRoster ? 0.4 : 0.65,
            delay: belowFold ? 0 : Math.min(index++ * 0.045, 0.22),
            ease: 'power3.out',
            clearProps: 'opacity,visibility,transform',
            onComplete: () => { target.removeAttribute('data-motion-reveal') },
            paused: belowFold,
            immediateRender: !belowFold,
          })
          reveals.set(target, tween)
          if (belowFold) viewport.observe(target)
        }

        for (const bar of scope.querySelectorAll('.avg-track > i, .progress > span, .segs > .on')) {
          if (seen.has(bar)) continue
          seen.add(bar)
          gsap.from(bar, {
            scaleX: 0, transformOrigin: 'left center', duration: 0.85,
            ease: 'power3.out', clearProps: 'transform,transformOrigin',
          })
        }

        for (const path of scope.querySelectorAll<SVGPathElement>('.trend .line')) {
          if (seen.has(path)) continue
          seen.add(path)
          const length = path.getTotalLength()
          gsap.fromTo(path, { strokeDasharray: length, strokeDashoffset: length }, {
            strokeDashoffset: 0, duration: 1.1, ease: 'power2.out',
            clearProps: 'strokeDasharray,strokeDashoffset',
          })
        }
      })

      const flush = () => {
        frame = 0
        for (const scope of pending) reveal(scope)
        pending.clear()
        // Lenis already observes real size changes. Calling resize here resets
        // its target during in-flight scrolling without stopping the old animation.
      }
      const observer = new MutationObserver(records => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (node instanceof Element) pending.add(node)
          }
        }
        if (pending.size && !frame) frame = requestAnimationFrame(flush)
      })

      // Keyboard focus should never wait for a decorative reveal to finish.
      const onFocus = (event: FocusEvent) => {
        cancelMomentum()
        let target = event.target instanceof Element ? event.target : null
        while (target && target !== root) {
          const tween = reveals.get(target)
          if (tween) {
            viewport.unobserve(target)
            tween.progress(1)
          }
          target = target.parentElement
        }
      }

      reveal(root)
      observer.observe(root, { childList: true, subtree: true })
      root.addEventListener('focusin', onFocus)

      return () => {
        observer.disconnect()
        viewport.disconnect()
        cancelAnimationFrame(frame)
        pending.clear()
        root.removeEventListener('focusin', onFocus)
        for (const target of root.querySelectorAll('[data-motion-reveal]')) target.removeAttribute('data-motion-reveal')
        window.removeEventListener('scroll', onNativeScroll)
        window.removeEventListener('pointerdown', cancelMomentum, true)
        window.removeEventListener('keydown', onNavigationKey, true)
        lenis.destroy()
      }
    }, root)

    return () => { media.revert() }
  }, [pathname])
}
