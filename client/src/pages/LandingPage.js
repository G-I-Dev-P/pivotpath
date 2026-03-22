import React from 'react';

function LandingPage({ onStart }) {
  return (
    <div className="landing">
      <nav className="landing-nav">
        <div className="logo">
          PivotPath<span> AI</span>
        </div>
        <div className="nav-right">
          <div className="nav-badge">UVICHacks 2026</div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="hero">
        {/* Ambient orbs */}
        <div className="hero-orb orb-1" />
        <div className="hero-orb orb-2" />
        <div className="hero-orb orb-3" />

        <div className="hero-content">
          <div className="hero-eyebrow">
            <span>🤖</span>
            <span>Powered by Claude AI · Track 3: Economic Empowerment</span>
          </div>

          <h1>
            Your career isn't ending.<br />
            <span className="gradient-text">It's pivoting.</span>
          </h1>

          <p className="hero-subtitle">
            AI is reshaping every industry. The people hit hardest are often the ones
            with the fewest resources to adapt. PivotPath changes that. We map your
            real skills to real opportunities, with free resources, honest timelines,
            and a plan built for your actual life.
          </p>

          <div className="hero-cta">
            <button className="btn-primary btn-shine" onClick={onStart}>
              Start your free assessment →
            </button>
          </div>

          <p className="hero-disclaimer">
            Takes 5 minutes · No account needed · Always free
          </p>

          {/* Trust stats */}
          <div className="trust-bar">
            <div className="trust-stat">
              <span className="trust-num">5</span>
              <span className="trust-label">Personalised paths</span>
            </div>
            <div className="trust-divider" />
            <div className="trust-stat">
              <span className="trust-num">0%</span>
              <span className="trust-label">Cost to you</span>
            </div>
            <div className="trust-divider" />
            <div className="trust-stat">
              <span className="trust-num">O*NET</span>
              <span className="trust-label">Labour market data</span>
            </div>
            <div className="trust-divider" />
            <div className="trust-stat">
              <span className="trust-num">2</span>
              <span className="trust-label">Streams: Pro + Student</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="how-it-works">
        <div className="hiw-inner">
          <div className="hiw-label">How it works</div>
          <h2 className="hiw-title">Three steps to your next chapter</h2>
          <div className="hiw-steps">
            <div className="hiw-step">
              <div className="hiw-step-num">1</div>
              <div className="hiw-step-body">
                <h3>Tell us your story</h3>
                <p>Share your background, skills, and life constraints. Upload a resume if you have one. No judgment, no gatekeeping.</p>
              </div>
            </div>
            <div className="hiw-connector" />
            <div className="hiw-step">
              <div className="hiw-step-num">2</div>
              <div className="hiw-step-body">
                <h3>Get five real paths</h3>
                <p>Our AI generates five personalised career directions ranked by fit, automation risk, salary, and realistic timeline.</p>
              </div>
            </div>
            <div className="hiw-connector" />
            <div className="hiw-step">
              <div className="hiw-step-num">3</div>
              <div className="hiw-step-body">
                <h3>Start today</h3>
                <p>Pick a path and get your full month-by-month plan, with free courses, job boards, and an AI coach to guide you.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section className="features">
        <div className="feature-card">
          <div className="feature-icon purple">🎯</div>
          <h3>You have more than you think</h3>
          <p>
            Tell us your background and skills. Our AI surfaces transferable strengths
            you may not even realise you have.
          </p>
        </div>
        <div className="feature-card">
          <div className="feature-icon cyan">🗺️</div>
          <h3>Five real paths forward</h3>
          <p>
            Five personalised career paths ranked by fit, with automation risk scores,
            salary data, and real market demand. No vague advice.
          </p>
        </div>
        <div className="feature-card">
          <div className="feature-icon green">📚</div>
          <h3>Free. Always.</h3>
          <p>
            Every path includes curated free courses from Coursera, edX, Google,
            and more. No paywall. No excuses. No hidden costs.
          </p>
        </div>
        <div className="feature-card">
          <div className="feature-icon amber">📊</div>
          <h3>Data you can trust</h3>
          <p>
            Built on O*NET labour market data. We tell you which roles are growing,
            which are shrinking, and where you have the best shot.
          </p>
        </div>
      </section>

      {/* ── Footer CTA banner ── */}
      <section className="landing-footer-cta">
        <div className="footer-cta-inner">
          <p className="footer-cta-title">Ready to find your path?</p>
          <p className="footer-cta-sub">Built at UVICHacks 2026 · Track 3: Economic Empowerment and Education</p>
          <button className="btn-primary btn-shine" onClick={onStart} style={{ marginTop: 24 }}>
            Start free — no account needed →
          </button>
        </div>
      </section>
    </div>
  );
}

export default LandingPage;
