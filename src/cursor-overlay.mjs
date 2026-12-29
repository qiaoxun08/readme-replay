/**
 * Browser-side virtual pointer, click ripple, and optional bottom caption overlay.
 * Pure DOM + inline styles so recorded demos remain crisp without external assets.
 */
export async function installOverlay(page, { showCursor = true } = {}) {
  await page.evaluate(({ cursorEnabled }) => {
    if (window.__README_REPLAY__) return;

    const root = document.createElement('div');
    root.setAttribute('data-readme-replay-overlay', '1');
    Object.assign(root.style, {
      position: 'fixed',
      inset: '0',
      pointerEvents: 'none',
      zIndex: '2147483647',
    });

    let pointer = null;
    if (cursorEnabled) {
      pointer = document.createElement('div');
      Object.assign(pointer.style, {
        position: 'fixed',
        left: '0px',
        top: '0px',
        width: '22px',
        height: '22px',
        marginLeft: '-3px',
        marginTop: '-2px',
        transform: 'translate(220px, 160px)',
        filter: 'drop-shadow(0 2px 5px rgba(15,23,42,0.4))',
        willChange: 'transform',
      });
      pointer.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" xmlns="http://www.w3.org/2000/svg"><path d="M4 2 L20 11 L13 13 L10 20 Z" fill="#111827" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/></svg>`;
      root.appendChild(pointer);
    }

    const caption = document.createElement('div');
    Object.assign(caption.style, {
      position: 'fixed',
      left: '50%',
      bottom: '18px',
      transform: 'translateX(-50%)',
      padding: '8px 16px',
      borderRadius: '999px',
      background: 'rgba(15, 23, 42, 0.88)',
      color: '#f8fafc',
      font: '600 13px/1.2 system-ui, -apple-system, sans-serif',
      letterSpacing: '-0.01em',
      boxShadow: '0 8px 24px rgba(15, 23, 42, 0.28)',
      opacity: '0',
      whiteSpace: 'nowrap',
    });
    root.appendChild(caption);

    const ripple = document.createElement('div');
    Object.assign(ripple.style, {
      position: 'fixed',
      left: '0px',
      top: '0px',
      width: '36px',
      height: '36px',
      marginLeft: '-18px',
      marginTop: '-18px',
      borderRadius: '999px',
      border: '2.5px solid #f43f5e',
      background: 'rgba(244, 63, 94, 0.16)',
      opacity: '0',
      transform: 'translate(-200px, -200px) scale(0.5)',
    });
    root.appendChild(ripple);

    document.documentElement.appendChild(root);

    let posX = 220;
    let posY = 160;
    window.__README_REPLAY__ = {
      moveTo(x, y) {
        posX = x;
        posY = y;
        if (pointer) pointer.style.transform = `translate(${x}px, ${y}px)`;
      },
      position() {
        return { x: posX, y: posY };
      },
      showRipple(x, y, progress) {
        if (progress <= 0 || progress >= 1) {
          ripple.style.opacity = '0';
          return;
        }
        const scale = 0.45 + progress * 1.15;
        const opacity = Math.max(0, 1 - progress);
        ripple.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
        ripple.style.opacity = opacity.toFixed(2);
      },
      setCaption(text) {
        if (!text) {
          caption.style.opacity = '0';
          caption.textContent = '';
          return;
        }
        caption.textContent = text;
        caption.style.opacity = '1';
      },
    };
  }, { cursorEnabled: showCursor });
}
