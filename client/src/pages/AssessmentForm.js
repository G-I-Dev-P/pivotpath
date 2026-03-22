import React, { useState, useEffect, useRef } from 'react';

const STEPS = [
  'Who are you?',
  'Connect Profiles',
  'Your Background',
  'Career Interests',
  'Constraints',
  'Goals',
];

// ── Pill that shows a field was auto-filled ──
function AutoBadge({ show, fallback }) {
  if (!show) return null;
  return (
    <span className={`auto-badge ${fallback ? 'auto-badge-fallback' : ''}`}>
      {fallback ? '📋 Extracted from resume' : '✨ Auto-filled by AI'}
    </span>
  );
}

// ── Suggestion chip shown inside a field ──
function SuggestionChip({ text, reason, onAccept }) {
  return (
    <div className="suggestion-chip">
      <div className="suggestion-chip-top">
        <span className="suggestion-label">🤖 AI suggestion:</span>
        <button className="suggestion-accept" onClick={onAccept}>Use this</button>
      </div>
      <div className="suggestion-value">{text}</div>
      {reason && <div className="suggestion-reason">{reason}</div>}
    </div>
  );
}

function AssessmentForm({ onSubmit, onBack, loading, error }) {
  const [step, setStep] = useState(0);
  const [loadingStep, setLoadingStep] = useState(0);
  const [userType, setUserType] = useState('');
  const [aiSuggestions, setAiSuggestions] = useState(null);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [autoFilledFields, setAutoFilledFields] = useState({});

  const [hollandCodes, setHollandCodes] = useState({ R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 });
  const [profilerDone, setProfilerDone] = useState(false);
  const [onetCareers, setOnetCareers] = useState([]);
  const [onetLoading, setOnetLoading] = useState(false);

  // Multi-select goal chips (max 3 each)
  const [selectedInterests, setSelectedInterests] = useState([]);
  const [selectedConcerns, setSelectedConcerns] = useState([]);
  const MAX_PICKS = 3;

  const toggleInterest = (option) => {
    setSelectedInterests(prev =>
      prev.includes(option)
        ? prev.filter(o => o !== option)
        : prev.length >= MAX_PICKS ? prev : [...prev, option]
    );
  };

  const toggleConcern = (option) => {
    setSelectedConcerns(prev =>
      prev.includes(option)
        ? prev.filter(o => o !== option)
        : prev.length >= MAX_PICKS ? prev : [...prev, option]
    );
  };

  const [formData, setFormData] = useState({
    currentRole: '',
    skills: '',
    experience: '',
    educationLevel: '',
    educationField: '',
    constraints: { timePerWeek: '', budget: '', location: '', relocate: false, remotePreference: '' },
    interests: '',
    concerns: '',
    resumeData: null,
    githubData: null,
    linkedinData: null,
  });

  // Connect state
  const [resumeStatus, setResumeStatus] = useState('idle');
  const [resumeName, setResumeName] = useState('');
  const [githubUsername, setGithubUsername] = useState('');
  const [githubStatus, setGithubStatus] = useState('idle');
  const [githubProfile, setGithubProfile] = useState(null);
  const [linkedinText, setLinkedinText] = useState('');
  const [linkedinStatus, setLinkedinStatus] = useState('idle');
  const fileInputRef = useRef();

  // Animate loading steps
  useEffect(() => {
    if (loading && loadingStep < 4) {
      const timer = setTimeout(() => setLoadingStep(s => s + 1), 2000);
      return () => clearTimeout(timer);
    }
  }, [loading, loadingStep]);

  const updateField = (field, value, autoFilled = false) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (autoFilled) setAutoFilledFields(prev => ({ ...prev, [field]: true }));
  };

  const updateConstraint = (field, value) =>
    setFormData(prev => ({ ...prev, constraints: { ...prev.constraints, [field]: value } }));

  // ── Fetch AI suggestions after any profile is connected ──
  const fetchSuggestions = async (resumeData, githubData, linkedinData) => {
    const hasData = resumeData || githubData || linkedinData;
    if (!hasData) return;
    setSuggestionsLoading(true);
    try {
      const res = await fetch('/api/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resumeData, githubData, linkedinData, userType }),
      });
      const data = await res.json();
      if (data.success) setAiSuggestions(data.suggestions);
    } catch { /* silent fail */ }
    finally { setSuggestionsLoading(false); }
  };

  // ── Auto-populate fields from extracted profile data ──
  // Always overwrites when coming from a resume upload; merges carefully for LinkedIn/GitHub
  const autoPopulate = (extracted, source) => {
    const isResume = source === 'resume';
    const updates = {};
    const fields = {};

    // Only overwrite if resume (authoritative), or field is currently empty
    const shouldSet = (currentVal) => isResume || !currentVal;

    if (extracted.currentRole && shouldSet(formData.currentRole)) {
      updates.currentRole = extracted.currentRole;
      fields.currentRole = true;
    }
    if (extracted.skills && shouldSet(formData.skills)) {
      updates.skills = extracted.skills;
      fields.skills = true;
    }
    if (extracted.experience && shouldSet(formData.experience)) {
      updates.experience = extracted.experience;
      fields.experience = true;
    }

    // Education level — use server-extracted level directly if available
    if (extracted.educationLevel && shouldSet(formData.educationLevel)) {
      updates.educationLevel = extracted.educationLevel;
      fields.educationLevel = true;
    } else if (extracted.education && shouldSet(formData.educationLevel)) {
      // Fallback: guess level from education text
      const edu = extracted.education.toLowerCase();
      let level = '';
      if (/(phd|ph\.d|doctorate|master|mba)/i.test(edu)) level = "Master's degree or higher";
      else if (/(bachelor|b\.s|b\.a|b\.eng)/i.test(edu)) level = "Bachelor's degree";
      else if (/associate/i.test(edu)) level = "Associate degree";
      else if (/(high school|ged|secondary)/i.test(edu)) level = "High school diploma / GED";
      else if (/(trade|vocational|certificate)/i.test(edu)) level = "Trade / vocational school";
      else if (/(university|college|enrolled)/i.test(edu)) level = "Currently in university";
      if (level) { updates.educationLevel = level; fields.educationLevel = true; }
    }

    // Education field (descriptive text)
    if (extracted.education && shouldSet(formData.educationField)) {
      updates.educationField = extracted.education;
      fields.educationField = true;
    }

    // Location — from either resume or GitHub
    const newLocation = extracted.location || extracted.city;
    if (newLocation && !formData.constraints.location) {
      setFormData(prev => ({
        ...prev,
        ...updates,
        constraints: { ...prev.constraints, location: newLocation },
      }));
    } else {
      setFormData(prev => ({ ...prev, ...updates }));
    }

    if (Object.keys(fields).length > 0) {
      setAutoFilledFields(prev => ({ ...prev, ...fields }));
    }
  };

  // ── Resume Upload ──
  const handleResumeUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setResumeStatus('uploading');
    setResumeName(file.name);
    const fd = new FormData();
    fd.append('resume', file);
    try {
      const res = await fetch('/api/parse-resume', { method: 'POST', body: fd });
      const data = await res.json();
      if (data.success) {
        setResumeStatus('done');
        const newResumeData = data.extracted;
        setFormData(prev => ({ ...prev, resumeData: newResumeData }));
        autoPopulate(newResumeData, 'resume');
        fetchSuggestions(newResumeData, formData.githubData, formData.linkedinData);
      } else {
        setResumeStatus('error');
      }
    } catch { setResumeStatus('error'); }
  };

  // ── GitHub Connect ──
  const handleGithubConnect = async () => {
    if (!githubUsername.trim()) return;
    setGithubStatus('loading');
    try {
      const res = await fetch(`/api/github/${githubUsername.trim()}`);
      const data = await res.json();
      if (res.ok) {
        setGithubStatus('done');
        setGithubProfile(data);
        setFormData(prev => ({ ...prev, githubData: data }));
        if (!formData.constraints.location && data.location) updateConstraint('location', data.location);
        fetchSuggestions(formData.resumeData, data, formData.linkedinData);
      } else { setGithubStatus('error'); }
    } catch { setGithubStatus('error'); }
  };

  // ── LinkedIn Parse ──
  const handleLinkedinParse = async () => {
    if (!linkedinText.trim()) return;
    setLinkedinStatus('loading');
    try {
      const res = await fetch('/api/parse-linkedin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: linkedinText }),
      });
      const data = await res.json();
      if (data.success) {
        setLinkedinStatus('done');
        setFormData(prev => ({ ...prev, linkedinData: data.extracted }));
        autoPopulate(data.extracted, 'linkedin');
        fetchSuggestions(formData.resumeData, formData.githubData, data.extracted);
      } else { setLinkedinStatus('error'); }
    } catch { setLinkedinStatus('error'); }
  };

  const nextStep = () => setStep(s => Math.min(s + 1, STEPS.length - 1));
  const prevStep = () => setStep(s => Math.max(s - 1, 0));

  // Fetch O*NET career matches from Interest Profiler scores
  const fetchOnetCareers = async (codes) => {
    const hasScores = Object.values(codes).some(v => v > 0);
    if (!hasScores) return;
    setOnetLoading(true);
    try {
      const res = await fetch('/api/onet/interest-careers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scores: codes }),
      });
      const data = await res.json();
      if (data.careers?.length) setOnetCareers(data.careers);
    } catch { /* silent */ }
    finally { setOnetLoading(false); }
  };

  const handleHollandChange = (code, value) => {
    const updated = { ...hollandCodes, [code]: parseInt(value) };
    setHollandCodes(updated);
  };

  const handleProfilerDone = () => {
    setProfilerDone(true);
    fetchOnetCareers(hollandCodes);
  };

  const handleSubmit = () => {
    setLoadingStep(0);
    const education = [formData.educationLevel, formData.educationField].filter(Boolean).join(', ');
    // Combine selected chips with any free text the user typed
    const interests = [...selectedInterests, formData.interests].filter(Boolean).join(' ');
    const concerns  = [...selectedConcerns,  formData.concerns ].filter(Boolean).join(' ');
    onSubmit({
      ...formData,
      interests,
      concerns,
      education,
      userType,
      hollandCodes: profilerDone ? hollandCodes : null,
      aiTools: formData.aiTools || '',
    });
  };

  const statusBadge = (status, doneText) => {
    if (status === 'idle') return null;
    if (status === 'uploading' || status === 'loading') return <span className="status-badge loading">⏳ Processing...</span>;
    if (status === 'done') return <span className="status-badge done">✅ {doneText}</span>;
    if (status === 'error') return <span className="status-badge error">❌ Something went wrong. Try again!</span>;
  };

  // Loading screen
  if (loading) {
    const loadingSteps = [
      'Reading your profile',
      'Spotting your transferable skills',
      'Matching you to real opportunities',
      'Pulling together free resources',
      'Building your personalised plan',
    ];
    return (
      <div className="loading-overlay">
        <div className="loading-spinner" />
        <h2>Building your plan now...</h2>
        <p>Hang tight. We are doing the hard thinking so you do not have to.</p>
        <div className="loading-steps">
          {loadingSteps.map((text, i) => (
            <div key={i} className={`loading-step ${i < loadingStep ? 'done' : i === loadingStep ? 'active' : ''}`}
              style={{ animationDelay: `${i * 0.1}s` }}>
              <div className="loading-dot" />
              <span>{text}{i < loadingStep ? ' ✓' : i === loadingStep ? '...' : ''}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const anyConnected = resumeStatus === 'done' || githubStatus === 'done' || linkedinStatus === 'done';

  return (
    <div className="assessment">
      <div className="assessment-header">
        <button className="btn-back" onClick={onBack}>← Back to home</button>
        <h1>Career Assessment</h1>
        <p>Tell us about yourself so we can build the right plan for you.</p>
      </div>

      <div className="progress-bar-container">
        <div className="progress-bar-steps">
          {STEPS.map((s, i) => (
            <span key={i} className={`progress-step ${i === step ? 'active' : i < step ? 'completed' : ''}`}>
              <span className="progress-step-dot">{i < step ? '✓' : i + 1}</span>
              {s}
            </span>
          ))}
        </div>
        <div className="progress-bar-bg">
          <div className="progress-bar-fill" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>

      {error && <div className="error-banner">⚠️ {error}. Please try again.</div>}

      {/* ── Step 0: Who are you? ── */}
      {step === 0 && (
        <div className="form-step">
          <h2>You're in the right place.</h2>
          <p>AI is changing work fast. Your path forward depends on where you're starting from. Let's figure that out together.</p>

          <div className="user-type-grid">
            <div className={`user-type-card ${userType === 'professional' ? 'selected' : ''}`} onClick={() => setUserType('professional')}>
              <div className="user-type-icon">💼</div>
              <h3>Working Professional</h3>
              <p>I'm employed, recently laid off, or worried about AI replacing my role. I want to stay ahead, use AI to my advantage, and protect what I've built.</p>
              <div className="user-type-tags">
                <span className="stream-tag stream-pro">🛡️ AI Resilience</span>
                <span className="stream-tag stream-pro">⚡ Upskilling</span>
                <span className="stream-tag stream-pro">🔄 Career Pivot</span>
              </div>
            </div>
            <div className={`user-type-card ${userType === 'student' ? 'selected' : ''}`} onClick={() => setUserType('student')}>
              <div className="user-type-icon">🎓</div>
              <h3>Student / Recent Grad</h3>
              <p>I'm in school or recently graduated and want to build a career that grows with AI, not one that gets squeezed out by it.</p>
              <div className="user-type-tags">
                <span className="stream-tag stream-student">🚀 Future-Proof</span>
                <span className="stream-tag stream-student">🤖 AI-Ready</span>
                <span className="stream-tag stream-student">🎯 Career Launch</span>
              </div>
            </div>
          </div>

          {userType && (
            <div className={`stream-selected-banner stream-banner-${userType}`}>
              {userType === 'professional' ? (
                <>
                  <span className="stream-banner-icon">🛡️</span>
                  <div>
                    <strong>Professional track. Let's go.</strong> We'll focus on protecting your income, learning AI tools that make you more valuable, and finding roles where your experience is an unfair advantage.
                  </div>
                </>
              ) : (
                <>
                  <span className="stream-banner-icon">🚀</span>
                  <div>
                    <strong>Student track. Smart move.</strong> We'll focus on careers that grow with AI, skills to build while you're still in school, and how to graduate as exactly the kind of candidate employers are hungry for right now.
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Step 1: Connect Profiles ── */}
      {step === 1 && (
        <div className="form-step">
          <h2>Connect your profiles <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 400 }}>(optional but worth it)</span></h2>
          <p>Upload your resume or connect a profile. We'll auto-fill your background and generate suggestions tailored to your actual experience. Takes 30 seconds. Makes a huge difference.</p>

          {/* Resume */}
          <div className="connect-card">
            <div className="connect-card-header">
              <span className="connect-icon">📄</span>
              <div>
                <h3>Upload your Resume</h3>
                <p>PDF, Word, or plain text. We pull out your role, skills, and experience automatically.</p>
              </div>
              {statusBadge(resumeStatus, resumeName)}
            </div>
            <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept=".pdf,.doc,.docx,.txt" onChange={handleResumeUpload} />
            {resumeStatus === 'done' ? (
              <div className="connect-success">
                <strong>✅ Resume parsed!</strong> Found: {formData.resumeData?.currentRole || 'your role'}{formData.resumeData?.yearsExperience ? `, ${formData.resumeData.yearsExperience} yrs exp` : ''}.
                {suggestionsLoading && <span style={{ color: 'var(--accent-warning)', marginLeft: 8 }}>🤖 Generating suggestions...</span>}
                <button className="btn-link" onClick={() => { setResumeStatus('idle'); setResumeName(''); fileInputRef.current.value = ''; setFormData(p => ({ ...p, resumeData: null })); }}>Remove</button>
              </div>
            ) : (
              <button className="btn-upload" onClick={() => fileInputRef.current.click()} disabled={resumeStatus === 'uploading'}>
                {resumeStatus === 'uploading' ? '⏳ Uploading...' : '+ Upload Resume'}
              </button>
            )}
          </div>

          {/* GitHub */}
          <div className="connect-card">
            <div className="connect-card-header">
              <span className="connect-icon">🐙</span>
              <div>
                <h3>Connect GitHub</h3>
                <p>We'll read your public repos to understand your technical stack and skills</p>
              </div>
              {statusBadge(githubStatus, `@${githubUsername} connected`)}
            </div>
            {githubStatus === 'done' && githubProfile ? (
              <div className="connect-success">
                <strong>✅ GitHub connected!</strong> {githubProfile.publicRepos} repos. Top languages: {githubProfile.topLanguages?.join(', ') || 'none detected'}.
                <button className="btn-link" onClick={() => { setGithubStatus('idle'); setGithubProfile(null); setFormData(p => ({ ...p, githubData: null })); }}>Disconnect</button>
              </div>
            ) : (
              <div className="connect-input-row">
                <input className="form-input" placeholder="Your GitHub username" value={githubUsername} onChange={e => setGithubUsername(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleGithubConnect()} />
                <button className="btn-connect" onClick={handleGithubConnect} disabled={!githubUsername.trim() || githubStatus === 'loading'}>
                  {githubStatus === 'loading' ? '...' : 'Connect'}
                </button>
              </div>
            )}
          </div>

          {/* LinkedIn */}
          <div className="connect-card">
            <div className="connect-card-header">
              <span className="connect-icon">💼</span>
              <div>
                <h3>Import LinkedIn Profile</h3>
                <p>Copy your About + Experience text from LinkedIn and paste it below</p>
              </div>
              {statusBadge(linkedinStatus, 'LinkedIn imported')}
            </div>
            <div className="linkedin-hint">
              <strong>How:</strong> Go to your LinkedIn profile → copy your About section and work history → paste below.
            </div>
            {linkedinStatus === 'done' ? (
              <div className="connect-success">
                <strong>✅ LinkedIn imported!</strong> Found: {formData.linkedinData?.headline || formData.linkedinData?.currentRole || 'your profile'}.
                <button className="btn-link" onClick={() => { setLinkedinStatus('idle'); setLinkedinText(''); setFormData(p => ({ ...p, linkedinData: null })); }}>Remove</button>
              </div>
            ) : (
              <>
                <textarea className="form-textarea" placeholder="Paste your LinkedIn profile text here..." value={linkedinText} onChange={e => setLinkedinText(e.target.value)} rows={5} style={{ marginTop: 12, marginBottom: 8 }} />
                <button className="btn-connect" onClick={handleLinkedinParse} disabled={!linkedinText.trim() || linkedinStatus === 'loading'}>
                  {linkedinStatus === 'loading' ? 'Analyzing...' : 'Import Profile'}
                </button>
              </>
            )}
          </div>

          {anyConnected && aiSuggestions && (
            <div className="ai-insight-banner">
              <span className="ai-insight-icon">💡</span>
              <span>{aiSuggestions.quickInsight}</span>
            </div>
          )}

          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 16 }}>
            No resume or profiles handy? No worries. Just hit Continue and fill things in yourself. It still works great.
          </p>
        </div>
      )}

      {/* ── Step 2: Career Interests (O*NET Interest Profiler) ── */}
      {step === 2 && (
        <div className="form-step">
          <h2>Discover what lights you up</h2>
          <p>The O*NET Interest Profiler matches who you are to real careers. Takes about 5 minutes. Totally optional, but the results are genuinely eye-opening.</p>

          <div className="onet-profiler-card">
            <div className="onet-logo-row">
              <span className="onet-badge">O*NET</span>
              <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>Powered by the US Department of Labor</span>
            </div>
            <h3>Take the Interest Profiler</h3>
            <p>Answer questions about activities you enjoy. You'll get a Holland Code (RIASEC score), a research-backed way to find careers that actually fit who you are.</p>
            <a
              href="https://onetinterestprofiler.org/p/activities"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-onet-launch"
            >
              Open O*NET Interest Profiler ↗
            </a>
            <p className="onet-hint">After completing the profiler, come back here and enter your scores below.</p>
          </div>

          {/* Holland Code input */}
          <div className="holland-grid">
            {[
              { code: 'R', label: 'Realistic', desc: 'Hands-on, practical, mechanical work', emoji: '🔧' },
              { code: 'I', label: 'Investigative', desc: 'Research, analysis, scientific thinking', emoji: '🔬' },
              { code: 'A', label: 'Artistic', desc: 'Creative, expressive, unstructured work', emoji: '🎨' },
              { code: 'S', label: 'Social', desc: 'Helping, teaching, working with people', emoji: '🤝' },
              { code: 'E', label: 'Enterprising', desc: 'Leading, persuading, business-focused', emoji: '📈' },
              { code: 'C', label: 'Conventional', desc: 'Organized, detail-oriented, structured', emoji: '📋' },
            ].map(({ code, label, desc, emoji }) => (
              <div key={code} className="holland-card">
                <div className="holland-emoji">{emoji}</div>
                <div className="holland-label">{code}: {label}</div>
                <div className="holland-desc">{desc}</div>
                <input
                  type="range"
                  min={0} max={40}
                  value={hollandCodes[code]}
                  onChange={e => handleHollandChange(code, e.target.value)}
                  className="holland-slider"
                />
                <div className="holland-value">{hollandCodes[code]}</div>
              </div>
            ))}
          </div>

          {Object.values(hollandCodes).some(v => v > 0) && (
            <div style={{ marginTop: 20 }}>
              <button className="btn-connect" onClick={handleProfilerDone} disabled={onetLoading}>
                {onetLoading ? '⏳ Fetching O*NET matches...' : '🔍 Find Matching O*NET Careers'}
              </button>
            </div>
          )}

          {onetCareers.length > 0 && (
            <div className="onet-careers-preview">
              <h4>O*NET career matches based on your interests:</h4>
              <div className="onet-careers-list">
                {onetCareers.slice(0, 8).map((c, i) => (
                  <a
                    key={i}
                    href={c.href ? `https://www.onetonline.org/link/summary/${c.href.match(/(\d{2}-\d{4}\.\d{2})/)?.[1]}` : 'https://www.onetonline.org'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="onet-career-chip"
                  >
                    {c.title || c.code}
                  </a>
                ))}
              </div>
              <p className="onet-hint">These occupations will be used to personalise your AI recommendations.</p>
            </div>
          )}
        </div>
      )}

      {/* ── Step 3: Background ── */}
      {step === 3 && (
        <div className="form-step">
          <div className={`step-stream-badge ${userType === 'student' ? 'badge-student' : 'badge-pro'}`}>
            {userType === 'student' ? '🎓 Student Track' : '💼 Professional Track'}
          </div>
          <h2>{userType === 'student' ? 'Tell us about your studies' : 'Tell us about your background'}</h2>
          <p>
            {userType === 'student'
              ? "This is your foundation. The more honest you are here, the more powerful your plan will be."
              : "We've pre-filled what we could from your resume. Review it, fix anything off, and add what's missing. The more accurate this is, the better your plan."}
          </p>

          {/* Current Role */}
          <div className="form-group">
            <label>
              {userType === 'student' ? 'Program or field of study' : 'Current or most recent job title'}
              <AutoBadge show={autoFilledFields.currentRole} fallback={formData.resumeData?.fallback} />
            </label>
            <input
              className={`form-input ${autoFilledFields.currentRole ? 'auto-filled' : ''}`}
              placeholder={userType === 'student' ? 'e.g., Computer Science student, recent Business grad' : 'e.g., Warehouse Associate, Data Entry Clerk'}
              value={formData.currentRole}
              onChange={e => updateField('currentRole', e.target.value)}
            />
          </div>

          {/* Skills */}
          <div className="form-group">
            <label>
              Skills & abilities
              <AutoBadge show={autoFilledFields.skills} fallback={formData.resumeData?.fallback} />
            </label>
            <textarea
              className={`form-textarea ${autoFilledFields.skills ? 'auto-filled' : ''}`}
              placeholder="e.g., customer service, Excel, team leadership, Python, project management..."
              value={formData.skills}
              onChange={e => updateField('skills', e.target.value)}
              rows={5}
            />
            {autoFilledFields.skills && (
              <p className="field-hint">✏️ Feel free to add or remove any skills. The more accurate this is, the better your recommendations.</p>
            )}
          </div>

          {/* Experience */}
          <div className="form-group">
            <label>
              Work history & experience
              <AutoBadge show={autoFilledFields.experience} fallback={formData.resumeData?.fallback} />
            </label>
            <textarea
              className={`form-textarea ${autoFilledFields.experience ? 'auto-filled' : ''}`}
              placeholder={userType === 'student' ? 'Internships, part-time jobs, projects, volunteer work... anything counts.' : 'Walk us through your work history. Roles, responsibilities, industries, how long you spent in each.'}
              value={formData.experience}
              onChange={e => updateField('experience', e.target.value)}
              rows={5}
            />
          </div>

          {/* Education */}
          <div className="form-group">
            <label>
              Highest level of education
              <AutoBadge show={autoFilledFields.educationLevel} fallback={formData.resumeData?.fallback} />
            </label>
            <select
              className={`form-select ${autoFilledFields.educationLevel ? 'auto-filled' : ''}`}
              value={formData.educationLevel}
              onChange={e => updateField('educationLevel', e.target.value)}
            >
              <option value="">Select...</option>
              <option>Some high school</option>
              <option>High school diploma / GED</option>
              <option>Some college</option>
              <option>Associate degree</option>
              <option>Bachelor's degree</option>
              <option>Master's degree or higher</option>
              <option>Trade / vocational school</option>
              <option>Currently in university</option>
            </select>
          </div>

          <div className="form-group">
            <label>
              Field of study or relevant training <span className="optional">(optional)</span>
              <AutoBadge show={autoFilledFields.educationField} fallback={formData.resumeData?.fallback} />
            </label>
            <input
              className={`form-input ${autoFilledFields.educationField ? 'auto-filled' : ''}`}
              placeholder="e.g., Business Administration, self-taught coding, trade apprenticeship"
              value={formData.educationField}
              onChange={e => updateField('educationField', e.target.value)}
            />
          </div>

          {/* AI Tools — stream-specific question */}
          <div className="form-group ai-tools-group">
            <label>
              {userType === 'student'
                ? <>AI tools you've tried or want to learn <span className="optional">(optional)</span></>
                : <>AI tools you currently use at work <span className="optional">(optional)</span></>
              }
            </label>
            <div className="ai-tools-hint">
              {userType === 'student'
                ? '🤖 Knowing which AI tools you\'ve already explored helps us recommend where to go deeper.'
                : '🤖 Knowing your current AI tool usage helps us build on what you already know and identify high-value next steps.'}
            </div>
            <input
              className="form-input"
              placeholder={userType === 'student'
                ? 'e.g., ChatGPT, GitHub Copilot, Midjourney... or none yet. All good!'
                : 'e.g., ChatGPT for drafting, Excel Copilot... or none yet. That is fine too!'}
              value={formData.aiTools || ''}
              onChange={e => updateField('aiTools', e.target.value)}
            />
          </div>
        </div>
      )}

      {/* ── Step 4: Constraints ── */}
      {step === 4 && (
        <div className="form-step">
          <h2>What does your life actually look like?</h2>
          <p>Be real with us. We build your plan around your actual situation, not an ideal one. {aiSuggestions ? 'We\'ve already suggested some starting points based on your profile.' : ''}</p>

          {/* Time per week */}
          <div className="form-group">
            <label>Time available for learning per week</label>
            {aiSuggestions?.constraints?.timePerWeek && !formData.constraints.timePerWeek && (
              <SuggestionChip
                text={aiSuggestions.constraints.timePerWeek}
                reason={aiSuggestions.constraints.timeReason}
                onAccept={() => updateConstraint('timePerWeek', aiSuggestions.constraints.timePerWeek)}
              />
            )}
            <select className="form-select" value={formData.constraints.timePerWeek} onChange={e => updateConstraint('timePerWeek', e.target.value)}>
              <option value="">Select...</option>
              <option>1-2 hours</option>
              <option>3-5 hours</option>
              <option>5-10 hours</option>
              <option>10-20 hours</option>
              <option>Full-time (20+ hours)</option>
            </select>
          </div>

          {/* Budget */}
          <div className="form-group">
            <label>Budget for training</label>
            {aiSuggestions?.constraints?.budget && !formData.constraints.budget && (
              <SuggestionChip
                text={aiSuggestions.constraints.budget}
                reason={aiSuggestions.constraints.budgetReason}
                onAccept={() => updateConstraint('budget', aiSuggestions.constraints.budget)}
              />
            )}
            <select className="form-select" value={formData.constraints.budget} onChange={e => updateConstraint('budget', e.target.value)}>
              <option value="">Select...</option>
              <option>$0 (Free resources only)</option>
              <option>Under $100</option>
              <option>$100-$500</option>
              <option>$500-$2000</option>
              <option>$2000+</option>
            </select>
          </div>

          {/* Location + Remote */}
          <div className="form-row">
            <div className="form-group">
              <label>Location</label>
              <input className="form-input" placeholder="e.g., Austin, TX or Remote" value={formData.constraints.location} onChange={e => updateConstraint('location', e.target.value)} />
            </div>
            <div className="form-group">
              <label>Remote work preference</label>
              {aiSuggestions?.constraints?.remotePreference && !formData.constraints.remotePreference && (
                <SuggestionChip
                  text={aiSuggestions.constraints.remotePreference}
                  onAccept={() => updateConstraint('remotePreference', aiSuggestions.constraints.remotePreference)}
                />
              )}
              <select className="form-select" value={formData.constraints.remotePreference} onChange={e => updateConstraint('remotePreference', e.target.value)}>
                <option value="">Select...</option>
                <option>Remote only</option>
                <option>Prefer remote</option>
                <option>Hybrid</option>
                <option>In-person is fine</option>
                <option>No preference</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="checkbox-group">
              <input type="checkbox" checked={formData.constraints.relocate} onChange={e => updateConstraint('relocate', e.target.checked)} />
              I'm open to relocating for the right opportunity
            </label>
          </div>
        </div>
      )}

      {/* ── Step 5: Goals ── */}
      {step === 5 && (
        <div className="form-step">
          <div className={`step-stream-badge ${userType === 'student' ? 'badge-student' : 'badge-pro'}`}>
            {userType === 'student' ? '🚀 Student Track: Future-Proof Goals' : '🛡️ Professional Track: AI Resilience Goals'}
          </div>
          <h2>{userType === 'student' ? 'Your career vision' : 'Your goals and concerns'}</h2>
          <p>Pick what resonates most. You can also add your own words below each one.</p>

          {/* Interests */}
          <div className="form-group">
            <label>
              {userType === 'student'
                ? 'What kind of career do you want to build?'
                : 'What direction do you want to move in?'}
            </label>

            {aiSuggestions?.goals?.interestOptions?.length > 0 && (
              <>
                <div className="goal-pick-header">
                  <span className="goal-pick-hint">Pick up to {MAX_PICKS}</span>
                  <span className={`goal-pick-count ${selectedInterests.length >= MAX_PICKS ? 'maxed' : ''}`}>
                    {selectedInterests.length}/{MAX_PICKS} selected
                  </span>
                </div>
                <div className="goal-pick-list">
                  {aiSuggestions.goals.interestOptions.map((option, i) => {
                    const isSelected = selectedInterests.includes(option);
                    const isDisabled = !isSelected && selectedInterests.length >= MAX_PICKS;
                    return (
                      <button
                        key={i}
                        className={`goal-pick-chip ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
                        onClick={() => toggleInterest(option)}
                        disabled={isDisabled}
                        type="button"
                      >
                        <span className="goal-pick-icon">{isSelected ? '✅' : '○'}</span>
                        {option}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <label style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 12, display: 'block' }}>
              Anything else? Add it here:
            </label>
            <textarea
              className="form-textarea"
              placeholder={userType === 'student'
                ? "e.g., I want a career where I use AI as a tool, not compete against it..."
                : "e.g., I want to stay in my field but become the person who knows how to use AI well..."}
              value={formData.interests}
              onChange={e => updateField('interests', e.target.value)}
              rows={2}
            />
          </div>

          {/* Concerns */}
          <div className="form-group">
            <label>
              {userType === 'student'
                ? 'Any worries about entering an AI-dominated job market? (optional)'
                : 'What concerns do you have about making this change? (optional)'}
            </label>

            {aiSuggestions?.goals?.concernOptions?.length > 0 && (
              <>
                <div className="goal-pick-header">
                  <span className="goal-pick-hint">Pick up to {MAX_PICKS}</span>
                  <span className={`goal-pick-count ${selectedConcerns.length >= MAX_PICKS ? 'maxed' : ''}`}>
                    {selectedConcerns.length}/{MAX_PICKS} selected
                  </span>
                </div>
                <div className="goal-pick-list">
                  {aiSuggestions.goals.concernOptions.map((option, i) => {
                    const isSelected = selectedConcerns.includes(option);
                    const isDisabled = !isSelected && selectedConcerns.length >= MAX_PICKS;
                    return (
                      <button
                        key={i}
                        className={`goal-pick-chip ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
                        onClick={() => toggleConcern(option)}
                        disabled={isDisabled}
                        type="button"
                      >
                        <span className="goal-pick-icon">{isSelected ? '✅' : '○'}</span>
                        {option}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <label style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 12, display: 'block' }}>
              Anything else? Add it here:
            </label>
            <textarea
              className="form-textarea"
              placeholder={userType === 'student'
                ? "e.g., I worry my degree will be less valuable by the time I graduate..."
                : "e.g., I worry I am too old to start over. I cannot afford expensive courses..."}
              value={formData.concerns}
              onChange={e => updateField('concerns', e.target.value)}
              rows={2}
            />
          </div>
        </div>
      )}

      {/* ── Nav ── */}
      <div className="form-actions">
        {step > 0 ? (
          <button className="btn-secondary" onClick={prevStep}>← Previous</button>
        ) : <div />}

        {step === 0 ? (
          <button className="btn-primary" onClick={nextStep} disabled={!userType}>Continue →</button>
        ) : step < STEPS.length - 1 ? (
          <button className="btn-primary" onClick={nextStep}>
            {step === 1 && anyConnected ? 'Continue with connected profiles →' : 'Continue →'}
          </button>
        ) : (
          <button className="btn-primary" onClick={handleSubmit} disabled={!formData.currentRole || !formData.skills}>
            {userType === 'student' ? '🚀 Build My Future-Proof Career Plan →' : '🛡️ Build My AI Resilience Plan →'}
          </button>
        )}
      </div>
    </div>
  );
}

export default AssessmentForm;
