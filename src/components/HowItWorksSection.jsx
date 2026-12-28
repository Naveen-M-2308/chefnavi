export default function HowItWorksSection() {
  return (
    <section className="container" style={{ marginTop: 32, marginBottom: 40 }}>
      <div id="how-it-works-section" className="how-it-works-journey">
        <div className="journey-header">
          <span className="journey-pill">Simple 3-Step Experience</span>
          <h2 className="journey-title">From Kitchen Flame to Your Doorstep</h2>
          <p className="journey-subtitle">
            Every order on CHEFNAVI is cooked fresh, packed with care, and guided turn-by-turn to your exact map pin.
          </p>
        </div>

        <div className="zigzag-timeline">
          {/* Desktop curved dashed SVG connector progressively drawn via ScrollTrigger */}
          <svg
            className="zigzag-connector-svg"
            viewBox="0 0 1000 760"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <mask id="zigzag-draw-mask">
                <path
                  className="zigzag-draw-path"
                  d="M 260 115 C 260 245, 740 215, 740 365 C 740 505, 260 485, 260 635"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
              </mask>
            </defs>
            <path
              className="zigzag-connector-bg"
              d="M 260 115 C 260 245, 740 215, 740 365 C 740 505, 260 485, 260 635"
              fill="none"
              strokeWidth="2.5"
              strokeDasharray="8 10"
              strokeLinecap="round"
            />
            <path
              className="zigzag-connector-active"
              d="M 260 115 C 260 245, 740 215, 740 365 C 740 505, 260 485, 260 635"
              fill="none"
              strokeWidth="3"
              strokeDasharray="8 10"
              strokeLinecap="round"
              mask="url(#zigzag-draw-mask)"
            />
          </svg>

          {/* STEP 01: Illustration Left, Content Right */}
          <div className="zigzag-step zigzag-step--left" data-step="01">
            <div className="zigzag-visual">
              <div className="step-illustration-float">
                <svg viewBox="0 0 260 190" className="step-svg-art" aria-hidden="true">
                  <rect x="18" y="22" width="224" height="146" rx="22" className="art-pearl" />
                  <path d="M 36 122 Q 95 72, 148 108 T 226 66" fill="none" className="art-route" strokeWidth="4" strokeDasharray="7 7" strokeLinecap="round" />
                  <circle cx="148" cy="108" r="28" className="art-coral-soft" />
                  <circle cx="148" cy="108" r="16" className="art-coral-ring" />
                  <path d="M148 48 C132 48 120 60 120 76 C120 96 148 118 148 118 C148 118 176 96 176 76 C176 60 164 48 148 48 Z" className="art-coral" />
                  <circle cx="148" cy="75" r="9" className="art-pearl" />
                  <rect x="34" y="38" width="76" height="22" rx="11" className="art-navy" />
                  <circle cx="48" cy="49" r="4" className="art-coral" />
                  <rect x="58" y="46" width="40" height="6" rx="3" className="art-pearl" />
                </svg>
              </div>
            </div>

            <div className="zigzag-content step-content">
              <div className="step-meta-row">
                <span className="step-number-badge">01</span>
                <span className="step-icon-badge" aria-hidden="true">📍</span>
              </div>
              <h3>1. Pin Exact Location</h3>
              <p>
                Search by street, landmark, or Tamil Nadu PIN code and fine-tune your delivery pin on the interactive map.
              </p>
            </div>
          </div>

          {/* STEP 02: Content Left, Illustration Right */}
          <div className="zigzag-step zigzag-step--right" data-step="02">
            <div className="zigzag-visual">
              <div className="step-illustration-float">
                <svg viewBox="0 0 260 190" className="step-svg-art" aria-hidden="true">
                  <rect x="18" y="22" width="224" height="146" rx="22" className="art-pearl" />
                  <ellipse cx="130" cy="130" rx="68" ry="16" className="art-navy" />
                  <path d="M 74 124 C 74 84, 186 84, 186 124 Z" className="art-coral" />
                  <circle cx="130" cy="84" r="9" className="art-navy" />
                  <path d="M 104 68 Q 100 54, 108 44" fill="none" className="art-steam" strokeWidth="3.5" strokeLinecap="round" />
                  <path d="M 130 62 Q 126 48, 134 38" fill="none" className="art-steam" strokeWidth="3.5" strokeLinecap="round" />
                  <path d="M 156 68 Q 152 54, 160 44" fill="none" className="art-steam" strokeWidth="3.5" strokeLinecap="round" />
                  <rect x="164" y="36" width="62" height="24" rx="12" className="art-navy" />
                  <rect x="176" y="45" width="38" height="6" rx="3" className="art-coral" />
                </svg>
              </div>
            </div>

            <div className="zigzag-content step-content">
              <div className="step-meta-row">
                <span className="step-number-badge">02</span>
                <span className="step-icon-badge" aria-hidden="true">🍳</span>
              </div>
              <h3>2. Cooked Fresh to Order</h3>
              <p>
                Partner kitchens accept your order live, prepare dishes fresh, and verify rider pickup with a secure pickup code.
              </p>
            </div>
          </div>

          {/* STEP 03: Illustration Left, Content Right */}
          <div className="zigzag-step zigzag-step--left" data-step="03">
            <div className="zigzag-visual">
              <div className="step-illustration-float">
                <svg viewBox="0 0 260 190" className="step-svg-art" aria-hidden="true">
                  <rect x="18" y="22" width="224" height="146" rx="22" className="art-pearl" />
                  <line x1="36" y1="138" x2="224" y2="138" className="art-road" strokeWidth="4" strokeLinecap="round" />
                  <circle cx="88" cy="126" r="16" className="art-navy" />
                  <circle cx="88" cy="126" r="7" className="art-pearl" />
                  <circle cx="168" cy="126" r="16" className="art-navy" />
                  <circle cx="168" cy="126" r="7" className="art-pearl" />
                  <path d="M 88 126 L 116 92 L 154 92 L 168 126" fill="none" className="art-coral-stroke" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
                  <rect x="74" y="70" width="38" height="24" rx="7" className="art-coral" />
                  <path d="M 148 92 L 158 70 L 172 70" fill="none" className="art-navy-stroke" strokeWidth="6" strokeLinecap="round" />
                  <rect x="164" y="38" width="62" height="26" rx="13" className="art-navy" />
                  <circle cx="179" cy="51" r="4" className="art-coral" />
                  <rect x="189" y="48" width="26" height="6" rx="3" className="art-pearl" />
                </svg>
              </div>
            </div>

            <div className="zigzag-content step-content">
              <div className="step-meta-row">
                <span className="step-number-badge">03</span>
                <span className="step-icon-badge" aria-hidden="true">🛵</span>
              </div>
              <h3>3. Live Track &amp; OTP Handoff</h3>
              <p>
                Watch your rider approach in real time and confirm delivery safely using your 4-digit Delivery OTP.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
