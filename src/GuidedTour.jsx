import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from './store.jsx';
import { TOURS, shouldAutoStartTour } from './tourData.js';
import './onboarding.css';

const TourContext = createContext(null);

export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error('useTour must be used inside TourProvider');
  return ctx;
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

export function TourProvider({ children }) {
  const { status, user, data, saveOnboarding } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [activeId, setActiveId] = useState(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState(null);
  const [ready, setReady] = useState(false);
  const [viewport, setViewport] = useState(() => ({ width: window.innerWidth, height: window.innerHeight }));
  const targetRef = useRef(null);
  const cardRef = useRef(null);
  const returnFocusRef = useRef(null);
  const steps = useMemo(() => (activeId ? TOURS[activeId].steps : []), [activeId]);
  const step = steps[stepIndex] || null;

  const goTo = useCallback((index) => {
    setStepIndex(index);
    setRect(null);
    setReady(false);
  }, []);

  const startTour = useCallback((id) => {
    if (!TOURS[id]) return;
    returnFocusRef.current = document.activeElement;
    setActiveId(id);
    goTo(0);
  }, [goTo]);

  const endTour = useCallback((outcome = 'skipped') => {
    if (activeId) {
      const stamp = new Date().toISOString();
      saveOnboarding({ completed: true, seen: { [activeId]: { status: outcome, at: stamp } } });
    }
    setActiveId(null);
    setStepIndex(0);
    setRect(null);
    setReady(false);
    const back = returnFocusRef.current;
    returnFocusRef.current = null;
    if (back && typeof back.focus === 'function') {
      setTimeout(() => {
        if (document.contains(back)) back.focus({ preventScroll: true });
      }, 30);
    }
  }, [activeId, saveOnboarding]);

  // First-time activation: open the full tour on the dashboard after setup.
  useEffect(() => {
    if (activeId) return undefined;
    if (!shouldAutoStartTour({ status, user, data, pathname: location.pathname })) return undefined;
    const timer = setTimeout(() => startTour('full'), 700);
    return () => clearTimeout(timer);
  }, [status, user, data, location.pathname, activeId, startTour]);

  // Find the target after navigation, scroll it into view and measure it.
  useEffect(() => {
    if (!activeId || !step) return undefined;
    if (location.pathname !== step.route) {
      navigate(step.route);
      return undefined;
    }
    let cancelled = false;
    let timer = null;
    let tries = 0;

    const measure = () => {
      const el = targetRef.current;
      if (!el) return false;
      const r = el.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height, bottom: r.bottom, right: r.right });
      return true;
    };

    const find = () => {
      if (cancelled) return;
      const el = document.querySelector(step.target);
      if (!el) {
        if (tries < 40) {
          tries += 1;
          timer = setTimeout(find, 75);
        } else {
          targetRef.current = null;
          setRect(null);
          setReady(true);
        }
        return;
      }
      targetRef.current = el;
      try { el.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (e) { /* older browsers */ }
      timer = setTimeout(() => {
        if (cancelled) return;
        const ok = measure();
        setReady(ok);
        if (!ok) {
          targetRef.current = null;
          setRect(null);
          setReady(true);
        }
      }, 90);
    };

    const reposition = () => {
      if (!cancelled && targetRef.current && document.contains(targetRef.current)) measure();
    };
    const onResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
      reposition();
    };

    setReady(false);
    find();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', reposition, true);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [activeId, step, location.pathname, navigate]);

  // Focus the explanation box when a step becomes ready.
  useEffect(() => {
    if (activeId && ready && cardRef.current) {
      cardRef.current.focus({ preventScroll: true });
    }
  }, [activeId, stepIndex, ready]);

  // Keyboard support: Escape skips, arrow keys move, Tab stays in the tour box.
  useEffect(() => {
    if (!activeId) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        endTour('skipped');
        return;
      }
      const plainArrow = !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey;
      if (plainArrow && e.key === 'ArrowRight') {
        e.preventDefault();
        if (stepIndex < steps.length - 1) goTo(stepIndex + 1);
        return;
      }
      if (plainArrow && e.key === 'ArrowLeft') {
        e.preventDefault();
        if (stepIndex > 0) goTo(stepIndex - 1);
        return;
      }
      if (e.key === 'Tab') {
        const card = cardRef.current;
        if (!card) return;
        const items = Array.from(card.querySelectorAll('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'))
          .filter((el) => el.offsetParent !== null || el === document.activeElement);
        if (!items.length) { e.preventDefault(); card.focus(); return; }
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (e.shiftKey) {
          if (active === first || active === card || !card.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeId, stepIndex, steps.length, endTour, goTo]);

  const isLast = stepIndex === steps.length - 1;
  const goNext = () => {
    if (!activeId) return;
    if (isLast) endTour('finished');
    else goTo(stepIndex + 1);
  };
  const goBack = () => {
    if (activeId && stepIndex > 0) goTo(stepIndex - 1);
  };

  const isMobile = viewport.width <= 760;
  // Short landscape screens cannot show the card and a highlighted target side by side.
  const isShort = viewport.height < 460;
  const centeredCard = {
    left: '50%',
    top: '50%',
    transform: 'translate(-50%, -50%)',
    width: 'min(420px, calc(100vw - 32px))',
  };
  let cardStyle = centeredCard;
  let arrowDir = 'up';
  let highlight = false;
  if (activeId && step && rect && !isShort) {
    if (isMobile) {
      cardStyle = { left: 12, right: 12, bottom: 12 };
      highlight = true;
    } else {
      const width = 360;
      const estimate = 230;
      const left = clamp(rect.left + rect.width / 2 - width / 2, 16, Math.max(16, viewport.width - width - 16));
      if (viewport.height - rect.bottom >= estimate + 26) {
        cardStyle = { left, top: rect.bottom + 20, width };
        highlight = true;
      } else if (rect.top >= estimate + 26) {
        cardStyle = { left, top: rect.top - estimate - 20, width };
        arrowDir = 'down';
        highlight = true;
      }
    }
  }

  const value = useMemo(() => ({ startTour }), [startTour]);
  const showSpotlight = !!(rect && ready && highlight);

  return (
    <TourContext.Provider value={value}>
      {children}
      {activeId && step && (
        <>
          <div className={`tour-blocker${showSpotlight ? '' : ' tour-blocker-dim'}`} aria-hidden="true" />
          {showSpotlight && (
            <div
              className="tour-spotlight"
              aria-hidden="true"
              style={{
                top: Math.max(4, rect.top - 6),
                left: Math.max(4, rect.left - 6),
                width: Math.max(0, Math.min(viewport.width - 8, rect.width + 12)),
                height: Math.max(0, rect.height + 12),
              }}
            />
          )}
          <div
            className={`tour-card${showSpotlight ? '' : ' tour-card-centered'}`}
            style={cardStyle}
            role="dialog"
            aria-modal="true"
            aria-labelledby="tour-title"
            aria-describedby="tour-desc"
            tabIndex={-1}
            ref={cardRef}
          >
            {showSpotlight && <span className={`tour-arrow tour-arrow-${arrowDir}`} aria-hidden="true">➜</span>}
            <div className="tour-scroll">
              <div className="tour-top">
                <span className="tour-kicker">{TOURS[activeId].label}</span>
                <span className="tour-count">Step {stepIndex + 1} of {steps.length}</span>
              </div>
              <div
                className="tour-progress"
                role="progressbar"
                aria-label="Tour progress"
                aria-valuemin={1}
                aria-valuemax={steps.length}
                aria-valuenow={stepIndex + 1}
              >
                <span style={{ width: `${Math.round(((stepIndex + 1) / steps.length) * 100)}%` }} />
              </div>
              <h2 id="tour-title">{step.title}</h2>
              <p id="tour-desc">{step.text}</p>
              <p className="sr-only" aria-live="polite">Step {stepIndex + 1} of {steps.length}: {step.title}</p>
              <div className="tour-actions">
                <button type="button" className="btn ghost sm tour-skip" onClick={() => endTour('skipped')}>Skip tour</button>
                <div className="tour-nav">
                  <button type="button" className="btn ghost sm" onClick={goBack} disabled={stepIndex === 0}>Back</button>
                  {isLast ? (
                    <button type="button" className="btn primary sm" onClick={() => endTour('finished')}>Finish</button>
                  ) : (
                    <button type="button" className="btn primary sm" onClick={goNext}>Next</button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </TourContext.Provider>
  );
}
