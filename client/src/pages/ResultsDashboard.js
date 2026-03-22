import React, { useState } from 'react';
import PathComparison from '../components/PathComparison';
import ChatPanel from '../components/ChatPanel';

// ── "Start Today" full page view (shown when a path is chosen) ──
function StartTodayPage({ path, userType, onBack }) {
  const isStudent = userType === 'student';
  return (
    <div className="start-today-page">
      <button className="btn-back" onClick={onBack}>← Back to all paths</button>

      <div className="start-today-header">
        <div className={`stream-pill ${isStudent ? 'pill-student' : 'pill-pro'}`}>
          {isStudent ? '🚀 Student Track' : '🛡️ Professional Track'}
        </div>
        <h1>Your Roadmap: {path.title}</h1>
        <p className="start-today-subtitle">{path.description}</p>
      </div>

      {/* AI Strategy callout */}
      {path.aiStrategy && (
        <div className="ai-strategy-callout">
          <div className="ai-strategy-icon">🤖</div>
          <div>
            <div className="ai-strategy-label">
              {isStudent ? 'AI tools to build alongside this career' : 'Your AI advantage strategy'}
            </div>
            <div className="ai-strategy-text">{path.aiStrategy}</div>
          </div>
        </div>
      )}

      {/* Why AI-resilient */}
      {path.whyAIResilient && (
        <div className="why-resilient-callout">
          <div className="why-resilient-icon">🛡️</div>
          <div>
            <div className="why-resilient-label">Why AI cannot replace this role</div>
            <div className="why-resilient-text">{path.whyAIResilient}</div>
          </div>
        </div>
      )}

      {/* Stats row */}
      <div className="start-today-stats">
        <div className="std-stat">
          <div className="std-stat-val">{path.timelineMonths} months</div>
          <div className="std-stat-label">to job-ready</div>
        </div>
        <div className="std-stat">
          <div className="std-stat-val">${Math.round(path.salaryRange?.min / 1000)}k to ${Math.round(path.salaryRange?.max / 1000)}k</div>
          <div className="std-stat-label">salary range</div>
        </div>
        <div className="std-stat">
          <div className={`std-stat-val risk-${path.automationRisk <= 30 ? 'low' : path.automationRisk <= 60 ? 'med' : 'high'}`}>
            {path.automationRisk}% risk
          </div>
          <div className="std-stat-label">automation risk</div>
        </div>
        <div className="std-stat">
          <div className={`std-stat-val demand-${path.demandTrend}`}>
            {path.demandTrend === 'growing' ? '📈 Growing' : path.demandTrend === 'stable' ? '📊 Stable' : '📉 Declining'}
          </div>
          <div className="std-stat-label">job demand</div>
        </div>
      </div>

      {/* Skills */}
      <div className="start-today-section">
        <h3>✅ You already bring these to the table</h3>
        <div className="skills-row">
          {path.existingSkillsUsed?.map((s, i) => <span key={i} className="skill-existing">{s}</span>)}
        </div>
      </div>

      <div className="start-today-section">
        <h3>{isStudent ? '📚 Build these while you are still in school' : '📝 Skills worth adding next'}</h3>
        <div className="skills-row">
          {path.skillsGap?.map((s, i) => <span key={i} className="skill-needed">{s}</span>)}
        </div>
      </div>

      {/* Full milestone timeline */}
      {path.milestones && path.milestones.length > 0 && (
        <div className="start-today-section">
          <h3>🗓️ Your month-by-month plan</h3>
          <div className="std-timeline">
            {path.milestones.map((m, mi) => (
              <div key={mi} className="std-milestone">
                <div className="std-milestone-month">
                  <span>Month {m.month}</span>
                </div>
                <div className="std-milestone-body">
                  <h4>{m.title}</h4>
                  <p>{m.description}</p>
                  {m.resources && m.resources.length > 0 && (
                    <div className="std-resources">
                      {m.resources.map((r, ri) => (
                        <a key={ri} href={r.url} target="_blank" rel="noopener noreferrer" className="std-resource-card">
                          <div className="std-resource-icon">
                            {r.type === 'course' ? '🎓' : r.type === 'video' ? '🎥' : r.type === 'certification' ? '📜' : r.type === 'practice' ? '💻' : '📚'}
                          </div>
                          <div className="std-resource-info">
                            <div className="std-resource-name">{r.name}</div>
                            <div className="std-resource-meta">{r.platform} · {r.duration} · Free</div>
                          </div>
                          <div className="std-resource-arrow">↗</div>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* O*NET link */}
      {path.onetCode && (
        <div className="start-today-section">
          <h3>📊 Labour market data</h3>
          <a href={path.onetUrl || `https://www.onetonline.org/link/summary/${path.onetCode}`}
             target="_blank" rel="noopener noreferrer" className="onet-link" style={{ fontSize: 14, padding: '8px 16px' }}>
            View full O*NET profile for {path.title} ({path.onetCode}) ↗
          </a>
        </div>
      )}

      {/* Jobs hiring now */}
      <div className="start-today-section">
        <h3>💼 Jobs hiring for this right now</h3>
        <p style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 14 }}>
          These live job boards are pre-filtered to <strong>{path.title}</strong>. Start bookmarking roles today even if you are not ready yet. It builds market awareness fast.
        </p>
        <div className="jobs-board-links">
          <a href={`https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(path.title)}`}
             target="_blank" rel="noopener noreferrer" className="job-board-btn linkedin">
            <span className="job-board-icon">🔗</span> LinkedIn Jobs
          </a>
          <a href={`https://www.indeed.com/jobs?q=${encodeURIComponent(path.title)}`}
             target="_blank" rel="noopener noreferrer" className="job-board-btn indeed">
            <span className="job-board-icon">🔍</span> Indeed
          </a>
          <a href={`https://www.glassdoor.com/Job/jobs.htm?sc.keyword=${encodeURIComponent(path.title)}`}
             target="_blank" rel="noopener noreferrer" className="job-board-btn glassdoor">
            <span className="job-board-icon">🏢</span> Glassdoor
          </a>
          <a href={`https://weworkremotely.com/remote-jobs/search?term=${encodeURIComponent(path.title)}`}
             target="_blank" rel="noopener noreferrer" className="job-board-btn remote">
            <span className="job-board-icon">🌍</span> We Work Remotely
          </a>
        </div>
      </div>

      <ChatPanel userProfile={null} results={{ paths: [path] }} />
    </div>
  );
}

function ResultsDashboard({ results, userProfile, onBack }) {
  const [expandedPath, setExpandedPath] = useState(null);
  const [startTodayPath, setStartTodayPath] = useState(null);

  const userType = results.userType || userProfile?.userType || 'professional';
  const isStudent = userType === 'student';

  const togglePath = (id) => {
    setExpandedPath(expandedPath === id ? null : id);
  };

  // Show the full "Start Today" page when a user picks a path
  if (startTodayPath !== null && results.paths) {
    const path = results.paths[startTodayPath];
    if (path) {
      return <StartTodayPage path={path} userType={userType} onBack={() => setStartTodayPath(null)} />;
    }
  }

  const getRiskClass = (risk) => {
    if (risk <= 30) return 'low-risk';
    if (risk <= 60) return 'med-risk';
    return 'high-risk';
  };

  const formatSalary = (num) => {
    return '$' + (num / 1000).toFixed(0) + 'k';
  };

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <button className="btn-back" onClick={onBack}>
          ← Back to assessment
        </button>
        <div className={`stream-pill ${isStudent ? 'pill-student' : 'pill-pro'}`} style={{ marginBottom: 12 }}>
          {isStudent ? '🚀 Student Track: Future-Proof Career Plan' : '🛡️ Professional Track: AI Resilience Plan'}
        </div>
        <h1>{isStudent ? 'Your Future-Proof Career Paths' : 'Your AI Resilience Plan'}</h1>
        <p>
          {isStudent
            ? "Five career paths built for an AI-powered world. Each one grows with AI, not against it."
            : "Five paths to protect your income and build real AI resilience. Grounded in your experience. Designed for your life."}
        </p>
      </div>

      {/* Demo mode banner */}
      {results._demo && (
        <div style={{
          background: 'rgba(245,158,11,0.1)',
          border: '1px solid rgba(245,158,11,0.35)',
          borderRadius: 10,
          padding: '14px 20px',
          marginBottom: 24,
          fontSize: 14,
          color: '#fbbf24',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}>
          <span style={{ fontSize: 18 }}>⚠️</span>
          <span>
            <strong>Preview mode.</strong>{' '}
            These paths are based on your profile but not fully AI-personalised yet.{' '}
            <a href="https://console.anthropic.com/settings/billing" target="_blank" rel="noopener noreferrer"
              style={{ color: '#fbbf24', textDecoration: 'underline' }}>
              Add API credits
            </a>{' '}to unlock your full personalised plan.
          </span>
        </div>
      )}

      {/* Summary */}
      <div className="summary-card">
        <p>{results.summary}</p>
        {results.transferableSkills && results.transferableSkills.length > 0 && (
          <>
            <div style={{ marginTop: 16, fontSize: 14, fontWeight: 600 }}>
              Skills you already have that matter:
            </div>
            <div className="transferable-skills">
              {results.transferableSkills.map((skill, i) => (
                <span key={i} className="skill-tag">{skill}</span>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Comparison Charts */}
      {results.paths && results.paths.length > 0 && (
        <PathComparison paths={results.paths} />
      )}

      {/* Career Paths */}
      <div className="paths-section">
        <h2>{isStudent ? 'Your five paths forward' : 'Five ways to protect and grow your career'}</h2>
        {results.paths && results.paths.map((path, index) => (
          <div
            key={path.id || index}
            className={`path-card ${expandedPath === index ? 'expanded' : ''}`}
            onClick={() => togglePath(index)}
          >
            <div className="path-header">
              <div className="path-rank">#{index + 1}</div>
              <div className="path-info">
                <h3>{path.title}</h3>
                <p className="path-description">{path.description}</p>
              </div>
              <div className="path-match">
                <div className="match-score">{path.matchScore}%</div>
                <div className="match-label">Match</div>
              </div>
            </div>

            <div className="path-stats">
              <div className="stat">
                <div className={`stat-value ${getRiskClass(path.automationRisk)}`}>
                  {path.automationRisk}%
                </div>
                <div className="stat-label">Automation Risk</div>
              </div>
              <div className="stat">
                <div className="stat-value">
                  {formatSalary(path.salaryRange?.min)} to {formatSalary(path.salaryRange?.max)}
                </div>
                <div className="stat-label">Salary Range</div>
              </div>
              <div className="stat">
                <div className={`stat-value ${path.demandTrend}`}>
                  {path.demandTrend === 'growing' ? '📈 Growing' :
                   path.demandTrend === 'stable' ? '📊 Stable' : '📉 Declining'}
                </div>
                <div className="stat-label">Job Demand</div>
              </div>
              <div className="stat">
                <div className="stat-value">
                  {path.timelineMonths} mo
                </div>
                <div className="stat-label">Timeline</div>
              </div>
            </div>

            <div className="path-fit-reason">
              <p><strong>Why this fits you:</strong> {path.fitReason}</p>
              {path.aiStrategy && (
                <div className="path-ai-strategy">
                  <span className="ai-strategy-pill">🤖 AI Strategy</span>
                  <span>{path.aiStrategy}</span>
                </div>
              )}
              {path.whyAIResilient && (
                <div className="path-ai-resilient">
                  <span className="ai-resilient-pill">🛡️ Why AI Can't Replace This</span>
                  <span>{path.whyAIResilient}</span>
                </div>
              )}
              {path.onetCode && (
                <a
                  href={path.onetUrl || `https://www.onetonline.org/link/summary/${path.onetCode}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="onet-link"
                  onClick={e => e.stopPropagation()}
                >
                  <span>O*NET</span> {path.onetCode} ↗
                </a>
              )}
            </div>

            {/* Start Today CTA */}
            <button
              className="btn-start-today"
              onClick={(e) => { e.stopPropagation(); setStartTodayPath(index); }}
            >
              🗓️ This is my path. Show me the full plan.
            </button>

            <button
              className="expand-toggle"
              onClick={(e) => { e.stopPropagation(); togglePath(index); }}
            >
              {expandedPath === index ? '▲ Hide quick details' : '▼ Preview skills & resources'}
            </button>

            {/* Expanded Details */}
            {expandedPath === index && (
              <div className="path-details">
                {/* Skills Analysis */}
                <div className="skills-section">
                  <h4>✅ You already bring these</h4>
                  <div className="skills-row">
                    {path.existingSkillsUsed?.map((skill, i) => (
                      <span key={i} className="skill-existing">{skill}</span>
                    ))}
                  </div>
                </div>

                <div className="skills-section">
                  <h4>📝 Worth adding next</h4>
                  <div className="skills-row">
                    {path.skillsGap?.map((skill, i) => (
                      <span key={i} className="skill-needed">{skill}</span>
                    ))}
                  </div>
                </div>

                {/* Jobs Hiring Now */}
                <div className="jobs-hiring-section">
                  <h4>💼 Jobs hiring for this role right now</h4>
                  <p className="jobs-hiring-hint">These links search live job boards pre-filtered to "{path.title}". Open in a new tab to explore.</p>
                  <div className="jobs-board-links">
                    <a href={`https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(path.title)}`}
                       target="_blank" rel="noopener noreferrer" className="job-board-btn linkedin"
                       onClick={e => e.stopPropagation()}>
                      <span className="job-board-icon">🔗</span> LinkedIn
                    </a>
                    <a href={`https://www.indeed.com/jobs?q=${encodeURIComponent(path.title)}`}
                       target="_blank" rel="noopener noreferrer" className="job-board-btn indeed"
                       onClick={e => e.stopPropagation()}>
                      <span className="job-board-icon">🔍</span> Indeed
                    </a>
                    <a href={`https://www.glassdoor.com/Job/jobs.htm?sc.keyword=${encodeURIComponent(path.title)}`}
                       target="_blank" rel="noopener noreferrer" className="job-board-btn glassdoor"
                       onClick={e => e.stopPropagation()}>
                      <span className="job-board-icon">🏢</span> Glassdoor
                    </a>
                    <a href={`https://weworkremotely.com/remote-jobs/search?term=${encodeURIComponent(path.title)}`}
                       target="_blank" rel="noopener noreferrer" className="job-board-btn remote"
                       onClick={e => e.stopPropagation()}>
                      <span className="job-board-icon">🌍</span> Remote Jobs
                    </a>
                  </div>
                </div>

                {/* Timeline / Milestones */}
                {path.milestones && path.milestones.length > 0 && (
                  <div className="timeline">
                    <h4>🗓️ Your quick-look roadmap</h4>
                    {path.milestones.map((milestone, mi) => (
                      <div key={mi} className="milestone">
                        <div className="milestone-marker">
                          M{milestone.month}
                        </div>
                        <div className="milestone-content">
                          <h5>{milestone.title}</h5>
                          <p>{milestone.description}</p>
                          {milestone.resources && milestone.resources.length > 0 && (
                            <div className="resource-list">
                              {milestone.resources.map((resource, ri) => (
                                <div key={ri} className="resource-item">
                                  <div className="resource-icon">
                                    {resource.type === 'course' ? '🎓' :
                                     resource.type === 'video' ? '🎥' :
                                     resource.type === 'book' ? '📖' :
                                     resource.type === 'practice' ? '💻' :
                                     resource.type === 'certification' ? '📜' : '📚'}
                                  </div>
                                  <div className="resource-info">
                                    <a href={resource.url} target="_blank" rel="noopener noreferrer">
                                      {resource.name}
                                    </a>
                                    <div className="resource-meta">
                                      {resource.platform} • {resource.duration} • Free
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Immediate Actions — while they decide */}
      {results.immediateActions && results.immediateActions.length > 0 && (
        <div className="actions-section">
          <h2>{isStudent ? '⚡ Start now. Do not wait.' : '⚡ Move this week. Not someday.'}</h2>
          <p className="actions-subtitle">
            {isStudent
              ? 'These work regardless of which path you pick. Do them now while you are still deciding.'
              : 'These steps help you no matter which path you choose. Start this week. The people who act first, win.'}
          </p>
          {results.immediateActions.map((action, i) => (
            <div key={i} className="action-item">
              <div className="action-number">{i + 1}</div>
              <div className="action-text">{action}</div>
            </div>
          ))}
          <div className="actions-cta">
            <p>Found a path that resonates? Hit <strong>"This is my path. Show me the full plan."</strong> above to get your complete month-by-month roadmap with every resource you need.</p>
          </div>
        </div>
      )}

      {/* Follow-up Chat */}
      <ChatPanel userProfile={userProfile} results={results} />
    </div>
  );
}

export default ResultsDashboard;
