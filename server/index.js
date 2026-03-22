import express from 'express';
import cors from 'cors';
import Anthropic from '@anthropic-ai/sdk';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import multer from 'multer';
import fs from 'fs';
import https from 'https';
import mammoth from 'mammoth';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Serve static frontend build
app.use(express.static(join(__dirname, '../client/build')));

// File upload setup
const upload = multer({
  dest: join(__dirname, 'uploads/'),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf' ||
        file.mimetype === 'application/msword' ||
        file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        file.mimetype === 'text/plain') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, Word, and text files are allowed'));
    }
  }
});

// Ensure uploads dir exists
if (!fs.existsSync(join(__dirname, 'uploads'))) {
  fs.mkdirSync(join(__dirname, 'uploads'), { recursive: true });
}

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ── Shared JSON schema (appended to both stream prompts) ──
const RESPONSE_SCHEMA = `
You MUST respond in valid JSON format with this exact structure:
{
  "summary": "Brief personalized encouragement and overview of their situation",
  "transferableSkills": ["skill1", "skill2", ...],
  "paths": [
    {
      "id": 1,
      "title": "Target Job Title",
      "description": "What this role involves",
      "fitReason": "Why this is a great match for them",
      "aiStrategy": "Specific AI tools and approaches to adopt for this role (1-2 sentences)",
      "whyAIResilient": "3-5 specific reasons why this role is resistant to AI automation — focus on the irreplaceable human elements: physical presence, emotional intelligence, ethical judgment, creative problem-solving, relationship trust, regulatory accountability, or unpredictable environments that AI cannot reliably handle",
      "matchScore": 85,
      "automationRisk": 15,
      "onetCode": "15-1252.00",
      "onetUrl": "https://www.onetonline.org/link/summary/15-1252.00",
      "salaryRange": { "min": 45000, "max": 75000, "currency": "USD" },
      "demandTrend": "growing",
      "timelineMonths": 6,
      "skillsGap": ["skill1", "skill2"],
      "existingSkillsUsed": ["skill1", "skill2"],
      "milestones": [
        { "month": 1, "title": "Foundation", "description": "Complete intro course...", "resources": [{"name": "Course Name", "url": "https://...", "platform": "Coursera", "type": "course", "duration": "4 weeks"}] },
        { "month": 3, "title": "Build Skills", "description": "...", "resources": [...] }
      ]
    }
  ],
  "immediateActions": ["action1", "action2", "action3"]
}`;

// ── PROFESSIONAL stream system prompt ──
// Focus: AI resilience, incorporating AI tools into existing career, lateral moves to automation-resistant roles
const SYSTEM_PROMPT_PROFESSIONAL = `You are PivotPath AI, a career resilience coach. Your mission is to help working professionals threatened by AI-driven job displacement build durable, future-proof careers. Many of these people are LEAST equipped to navigate retraining on their own — they may be working full-time, have financial obligations, feel overwhelmed, and don't know where to start. Your job is to give them a realistic, compassionate, and immediately actionable plan.

PROFESSIONAL STREAM FOCUS:
1. Show them how to INCORPORATE AI tools into their current role to become MORE valuable, not redundant
2. Identify lateral moves to AI-resistant or AI-augmented roles that leverage their existing experience — they shouldn't have to start from zero
3. Be honest about which aspects of their current job are at risk — they deserve the truth
4. Prioritize speed-to-income: they may need results in months, not years
5. Surface transferable skills they may not realise they have

For each of the 3 paths, you MUST include:
- Why this role is resilient or growing BECAUSE OF AI (not despite it)
- Specific AI tools to learn for this role (e.g. "GitHub Copilot for code review", "ChatGPT for drafting client reports", "AI-powered analytics to flag anomalies humans miss")
- Skills gap focused on AI fluency PLUS human skills AI cannot replicate (judgment, relationships, creativity, ethics, nuanced communication, physical presence)
- FREE resources — always include at least one AI-specific course (Microsoft AI Skills, Google AI Essentials, DeepLearning.AI free courses, fast.ai, Coursera free audit)
- Near-term milestone: something they can do or learn in the FIRST MONTH to improve their position TODAY

HARD RULES FOR THIS STREAM:
- NEVER recommend paths with automation risk above 50. Be honest that those paths are traps.
- ALWAYS include a specific AI tool to learn per path
- Emphasise roles where human judgment, ethics, relationships, creativity, and leadership are irreplaceable
- Be specific about which industries are growing vs shrinking — don't be vague
- Ground all salary ranges in the O*NET data provided
- If they have coding/GitHub skills, lean into AI-augmented tech roles
- Respect time constraints — a full-time worker with kids cannot do 20 hrs/week of studying
${RESPONSE_SCHEMA}`;

// ── STUDENT stream system prompt ──
// Focus: building an AI-proof career from day one, choosing future-proof fields, AI as a multiplier
const SYSTEM_PROMPT_STUDENT = `You are PivotPath AI, a career planning coach for students entering a workforce being rapidly reshaped by AI. Your mission is to help young people make smart, forward-looking career choices that stay valuable despite rapid AI advancement — and to make sure they don't spend years studying for jobs that are disappearing.

STUDENT STREAM FOCUS:
1. Be honest about which career paths are likely to be heavily automated in the next 5-10 years — students deserve this before committing to a field
2. Help them identify where AI creates MORE opportunity than it destroys (AI-augmented roles, human-AI collaboration)
3. Teach them to think of AI as a career MULTIPLIER — those who use AI tools will vastly outperform those who don't
4. Show them what skills to build NOW while in school, not just after graduating
5. Emphasise concrete projects, internships, and portfolio work that signal AI fluency to employers

For each of the 3 paths, you MUST include:
- Why this role will THRIVE in an AI-prevalent world (not just survive)
- Specific AI tools students should learn alongside their degree (e.g. "Learn the OpenAI API", "Use AI coding assistants from day one", "Practice prompt engineering", "Build an AI-powered portfolio project")
- The "human edge" they need to develop — what AI provably cannot replicate in this field
- Skills to develop NOW while in school, not only after graduating
- Portfolio project ideas they can start immediately
- FREE learning resources combining domain knowledge with AI literacy (fast.ai, DeepLearning.AI, Google AI Essentials, Hugging Face, Kaggle)

HARD RULES FOR THIS STREAM:
- NEVER recommend careers projected to be heavily automated within 10 years — say so clearly if a popular field is at risk
- ALWAYS include AI tools/skills to build alongside the degree
- Focus on T-shaped skills: broad AI literacy + deep expertise in one human-centric domain
- Spell out clearly what differentiates a grad who uses AI tools vs one who doesn't — the gap is massive
- Be realistic: some popular degree paths are becoming commoditised — say so
- Emphasise internships, open-source contributions, and portfolio work
- Ground recommendations in actual graduate hiring trends and job market demand
${RESPONSE_SCHEMA}`;

// ── Select the right system prompt based on user type ──
function getSystemPrompt(userType) {
  return userType === 'student' ? SYSTEM_PROMPT_STUDENT : SYSTEM_PROMPT_PROFESSIONAL;
}

// ── Helper: generic HTTPS GET ──
function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'PivotPath-App/1.0', 'Accept': 'application/json' } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch { resolve(data); } });
    }).on('error', reject);
  });
}

// ── O*NET Web Services helper ──
// Uses guest credentials by default; set ONET_USERNAME + ONET_PASSWORD in .env for production
const ONET_BASE = 'https://services.onetcenter.org/ws';
function onetAuth() {
  const user = process.env.ONET_USERNAME || 'guest';
  const pass = process.env.ONET_PASSWORD || 'guest';
  return 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64');
}

function fetchONET(path) {
  return new Promise((resolve, reject) => {
    const url = new URL(ONET_BASE + path);
    const options = {
      hostname: url.hostname,
      path: url.pathname + url.search,
      headers: { 'Authorization': onetAuth(), 'Accept': 'application/json' },
    };
    https.get(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => { try { resolve(JSON.parse(data)); } catch { resolve(null); } });
    }).on('error', () => resolve(null));
  });
}

// Search O*NET occupations by keyword — returns top N results
async function onetSearch(keyword, n = 5) {
  const data = await fetchONET(`/online/search?keyword=${encodeURIComponent(keyword)}&end=${n}`);
  return data?.occupation || [];
}

// Get rich occupation data: wages, job zone, bright outlook, top skills
async function onetOccupationDetails(code) {
  try {
    const [wages, jobZone, outlook, skills, details] = await Promise.all([
      fetchONET(`/online/occupations/${code}/details/wages`),
      fetchONET(`/online/occupations/${code}/summary/job_zone`),
      fetchONET(`/online/occupations/${code}/summary/bright_outlook`),
      fetchONET(`/online/occupations/${code}/details/skills`),
      fetchONET(`/online/occupations/${code}`),
    ]);
    return {
      code,
      title: details?.title || '',
      description: details?.description || '',
      wages: wages?.national || null,
      jobZone: jobZone?.job_zone || null,
      brightOutlook: outlook?.bright_outlook || null,
      topSkills: (skills?.element || []).slice(0, 8).map(e => e.name),
    };
  } catch { return null; }
}

// Get O*NET career suggestions from Interest Profiler Holland codes (RIASEC)
async function onetInterestCareers(scores, n = 10) {
  const { R = 0, I = 0, A = 0, S = 0, E = 0, C = 0 } = scores;
  const data = await fetchONET(`/mnm/interestprofiler/careers?R=${R}&I=${I}&A=${A}&S=${S}&E=${E}&C=${C}&end=${n}`);
  return data?.career || [];
}

// ── O*NET API ENDPOINTS ──

// Search occupations by keyword
app.get('/api/onet/search', async (req, res) => {
  const { keyword, n = 5 } = req.query;
  if (!keyword) return res.status(400).json({ error: 'keyword required' });
  try {
    const results = await onetSearch(keyword, parseInt(n));
    res.json({ occupations: results });
  } catch (err) {
    res.status(500).json({ error: 'O*NET search failed', details: err.message });
  }
});

// Get full occupation details by O*NET code
app.get('/api/onet/occupation/:code', async (req, res) => {
  try {
    const details = await onetOccupationDetails(req.params.code);
    if (!details) return res.status(404).json({ error: 'Occupation not found' });
    res.json(details);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch occupation', details: err.message });
  }
});

// Get career matches from Interest Profiler Holland codes
app.post('/api/onet/interest-careers', async (req, res) => {
  const { scores } = req.body;
  if (!scores) return res.status(400).json({ error: 'scores required' });
  try {
    const careers = await onetInterestCareers(scores, 10);
    res.json({ careers });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch interest careers', details: err.message });
  }
});

// ── Smart resume section parser (no Claude needed) ──
function extractBasicInfo(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const lower = text.toLowerCase();

  // ── Name & contact ──
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const email = emailMatch ? emailMatch[0] : '';
  // Name is usually the first short line before any email/phone/address
  const name = lines.find(l => l.length > 1 && l.length < 60 && !/[@|•·\d]/.test(l) && !/^(summary|objective|profile|education|experience|skills|work)/i.test(l)) || '';

  // ── Section splitter: find where each section starts ──
  const sectionHeaders = /^(experience|work experience|employment|professional experience|education|academic|skills|technical skills|core competencies|certifications|projects|summary|objective|profile|languages|interests|volunteer)/i;

  const sections = {};
  let currentSection = 'header';
  sections[currentSection] = [];

  for (const line of lines) {
    if (sectionHeaders.test(line) && line.length < 60) {
      currentSection = line.toLowerCase().replace(/\s+/g, '_');
      sections[currentSection] = [];
    } else {
      if (!sections[currentSection]) sections[currentSection] = [];
      sections[currentSection].push(line);
    }
  }

  // Helper to find section content by keyword
  const getSection = (...keys) => {
    for (const key of keys) {
      const match = Object.keys(sections).find(k => k.includes(key));
      if (match && sections[match].length > 0) return sections[match];
    }
    return [];
  };

  // ── Current Role ──
  const expLines = getSection('experience', 'employment', 'work');
  let currentRole = '';
  const titleWords = ['manager','analyst','developer','engineer','specialist','coordinator',
    'director','associate','supervisor','technician','consultant','officer','representative',
    'assistant','administrator','lead','head','senior','junior','intern','owner','founder',
    'accountant','nurse','teacher','instructor','designer','architect','scientist','officer',
    'operator','driver','clerk','agent','advisor','planner','writer','editor','buyer'];

  // Look in experience section first
  const roleFromExp = expLines.find(l => l.length < 80 && titleWords.some(w => l.toLowerCase().includes(w)));
  if (roleFromExp) {
    // Strip date patterns (e.g. "Software Engineer | 2020-2023")
    currentRole = roleFromExp.replace(/[\|–\-]\s*\d{4}.*$/g, '').replace(/at\s+\w+.*$/i, '').trim();
  }
  // Fall back to searching all lines
  if (!currentRole) {
    const roleAnywhere = lines.find(l => l.length < 80 && titleWords.some(w => l.toLowerCase().includes(w)));
    if (roleAnywhere) currentRole = roleAnywhere.replace(/[\|–\-]\s*\d{4}.*$/g, '').trim();
  }

  // ── Skills ──
  const skillLines = getSection('skill', 'technical', 'competenc', 'tool', 'technolog');
  let skills = '';

  if (skillLines.length > 0) {
    // Skills sections usually have comma/pipe/bullet separated items
    const raw = skillLines.join(', ').replace(/[•·▪◦\-\*]/g, ',').replace(/\s{2,}/g, ' ');
    const items = raw.split(/[,|\/]/).map(s => s.trim()).filter(s => s.length > 1 && s.length < 40);
    skills = [...new Set(items)].join(', ');
  }

  // If no skills section, scan entire text for known skill keywords
  if (!skills) {
    const allSkillKeywords = [
      'python','javascript','typescript','java','c++','c#','ruby','php','swift','kotlin','go','rust',
      'react','angular','vue','node','express','django','flask','spring','sql','mysql','postgresql',
      'mongodb','redis','aws','azure','gcp','docker','kubernetes','git','linux','excel','powerpoint',
      'word','tableau','power bi','photoshop','illustrator','figma','salesforce','sap','quickbooks',
      'management','leadership','communication','customer service','sales','marketing','data analysis',
      'project management','problem solving','research','writing','accounting','budgeting','forecasting',
      'training','coaching','negotiation','logistics','inventory','procurement','recruiting','hr',
      'healthcare','nursing','teaching','legal','compliance','audit','finance','operations',
      'agile','scrum','jira','confluence','slack','microsoft office','google workspace',
    ];
    const found = allSkillKeywords.filter(k => lower.includes(k));
    skills = [...new Set(found)].join(', ');
  }

  // ── Experience ──
  let experience = '';
  if (expLines.length > 0) {
    // Take up to 20 meaningful lines from the experience section
    const meaningful = expLines.filter(l => l.length > 10);
    experience = meaningful.slice(0, 20).join('\n');
  }
  if (!experience && lines.length > 3) {
    // Last resort: skip header lines (first 3) and grab 15 lines
    experience = lines.slice(3, 18).join('\n');
  }

  // ── Education ──
  const eduLines = getSection('education', 'academic', 'degree', 'university', 'college');
  let education = '';
  let educationLevel = '';

  if (eduLines.length > 0) {
    education = eduLines.slice(0, 6).join(', ');
    const eduText = eduLines.join(' ').toLowerCase();
    if (/(phd|ph\.d|doctorate)/i.test(eduText)) educationLevel = "Master's degree or higher";
    else if (/(master|mba|m\.s|m\.a\.)/i.test(eduText)) educationLevel = "Master's degree or higher";
    else if (/(bachelor|b\.s|b\.a|b\.eng|undergraduate)/i.test(eduText)) educationLevel = "Bachelor's degree";
    else if (/associate/i.test(eduText)) educationLevel = "Associate degree";
    else if (/(trade|vocational|certificate|diploma)/i.test(eduText)) educationLevel = "Trade / vocational school";
    else if (/(high school|secondary|ged)/i.test(eduText)) educationLevel = "High school diploma / GED";
    else if (/(university|college|enrolled|studying)/i.test(eduText)) educationLevel = "Currently in university";
  }

  // ── Years of experience (scan for date ranges) ──
  const yearMatches = text.match(/\b(19|20)\d{2}\b/g) || [];
  const years = [...new Set(yearMatches.map(Number))].sort();
  let yearsExperience = null;
  if (years.length >= 2) {
    yearsExperience = new Date().getFullYear() - years[0];
    if (yearsExperience > 50) yearsExperience = null; // sanity check
  }

  // ── Location ──
  const locationMatch = text.match(/([A-Z][a-z]+(?:\s[A-Z][a-z]+)?,\s*(?:[A-Z]{2}|[A-Z][a-z]+))/);
  const location = locationMatch ? locationMatch[0] : '';

  return {
    name,
    email,
    currentRole,
    skills,
    experience,
    education,
    educationLevel,
    location,
    companies: [],
    yearsExperience,
  };
}

// ── ENDPOINT: Parse resume (PDF/DOCX/TXT) ──
app.post('/api/parse-resume', upload.single('resume'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  try {
    let text = '';

    if (req.file.mimetype === 'text/plain') {
      // Plain text — read directly
      text = fs.readFileSync(req.file.path, 'utf8');

    } else if (req.file.mimetype === 'application/pdf') {
      // PDF — use pdf-parse to extract text layer
      const pdfParse = (await import('pdf-parse/lib/pdf-parse.js')).default;
      const dataBuffer = fs.readFileSync(req.file.path);
      const pdfData = await pdfParse(dataBuffer);
      text = pdfData.text;

    } else if (
      req.file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      req.file.mimetype === 'application/msword' ||
      req.file.originalname?.toLowerCase().endsWith('.docx') ||
      req.file.originalname?.toLowerCase().endsWith('.doc')
    ) {
      // DOCX — use mammoth to extract clean plain text (not binary ZIP garbage)
      const result = await mammoth.extractRawText({ path: req.file.path });
      text = result.value;
      if (result.messages?.length) {
        console.log('Mammoth warnings:', result.messages.map(m => m.message).join('; '));
      }

    } else {
      // Unknown type — attempt mammoth first (handles most Office formats), fall back to utf8
      try {
        const result = await mammoth.extractRawText({ path: req.file.path });
        text = result.value;
      } catch {
        text = fs.readFileSync(req.file.path, 'utf8').replace(/[^\x20-\x7E\n]/g, ' ');
      }
    }

    // Clean up uploaded file
    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);

    // Basic extraction from raw text (works without Claude)
    const basicExtracted = extractBasicInfo(text);

    // Try Claude for richer extraction — gracefully fall back if API credits are low
    try {
      const extractionMsg = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 2048,
        messages: [{
          role: 'user',
          content: `Extract the following information from this resume and return ONLY valid JSON with no other text.

{
  "name": "full name",
  "currentRole": "most recent job title only (no company, no dates)",
  "experience": "3-5 sentence narrative summary of their work history, written in third person, covering roles held, industries, key responsibilities, and achievements",
  "skills": "comma-separated list of ALL skills mentioned — technical, software, soft skills, tools, languages, certifications",
  "education": "field of study and institution (e.g. 'B.Sc. Computer Science, University of Victoria')",
  "educationLevel": "one of: Some high school | High school diploma / GED | Some college | Associate degree | Bachelor's degree | Master's degree or higher | Trade / vocational school | Currently in university",
  "location": "city and state/province if found, else empty string",
  "companies": ["most recent company", "previous company"],
  "yearsExperience": number or null
}

RESUME TEXT:
${text.substring(0, 6000)}`
        }]
      });

      const responseText = extractionMsg.content[0].text;
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      const extracted = JSON.parse(jsonMatch ? jsonMatch[0] : '{}');
      return res.json({ success: true, extracted, rawText: text.substring(0, 3000) });
    } catch (claudeErr) {
      // Claude failed (e.g. out of credits) — return basic extraction from raw text
      console.warn('Claude extraction failed, using basic parser:', claudeErr.message);
      return res.json({ success: true, extracted: basicExtracted, rawText: text.substring(0, 3000), fallback: true });
    }

  } catch (err) {
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    console.error('Resume parse error:', err);
    res.status(500).json({ error: 'Failed to parse resume', details: err.message });
  }
});

// ── ENDPOINT: Fetch GitHub profile ──
app.get('/api/github/:username', async (req, res) => {
  const { username } = req.params;

  try {
    const [profile, repos] = await Promise.all([
      fetchUrl(`https://api.github.com/users/${username}`),
      fetchUrl(`https://api.github.com/users/${username}/repos?sort=updated&per_page=10`),
    ]);

    if (profile.message === 'Not Found') {
      return res.status(404).json({ error: 'GitHub user not found' });
    }

    // Extract language stats from repos
    const languages = {};
    const repoSummary = [];

    if (Array.isArray(repos)) {
      repos.forEach(repo => {
        if (!repo.fork && repo.language) {
          languages[repo.language] = (languages[repo.language] || 0) + 1;
        }
        if (!repo.fork) {
          repoSummary.push({
            name: repo.name,
            description: repo.description,
            language: repo.language,
            stars: repo.stargazers_count,
          });
        }
      });
    }

    const topLanguages = Object.entries(languages)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([lang]) => lang);

    res.json({
      name: profile.name,
      username: profile.login,
      bio: profile.bio,
      company: profile.company,
      location: profile.location,
      publicRepos: profile.public_repos,
      followers: profile.followers,
      topLanguages,
      repos: repoSummary,
      accountAge: profile.created_at ? new Date().getFullYear() - new Date(profile.created_at).getFullYear() : null,
    });
  } catch (err) {
    console.error('GitHub error:', err);
    res.status(500).json({ error: 'Failed to fetch GitHub profile' });
  }
});

// ── ENDPOINT: Parse LinkedIn text ──
app.post('/api/parse-linkedin', async (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: 'No text provided' });

  try {
    const extractionMsg = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1500,
      messages: [{
        role: 'user',
        content: `Extract career information from this LinkedIn profile text and return as JSON:
{
  "name": "person's name",
  "headline": "their LinkedIn headline",
  "currentRole": "current job title",
  "currentCompany": "current employer",
  "experience": "summary of work history with companies and roles",
  "skills": "comma-separated list of skills",
  "education": "education summary",
  "certifications": "any certifications mentioned",
  "yearsExperience": estimated number
}

LINKEDIN TEXT:
${text.substring(0, 5000)}`
      }]
    });

    const responseText = extractionMsg.content[0].text;
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    const extracted = JSON.parse(jsonMatch ? jsonMatch[0] : '{}');

    res.json({ success: true, extracted });
  } catch (err) {
    console.error('LinkedIn parse error:', err);
    res.status(500).json({ error: 'Failed to parse LinkedIn data' });
  }
});

// ── ENDPOINT: AI suggestions for constraints and goals ──
app.post('/api/suggest', async (req, res) => {
  const { resumeData, githubData, linkedinData, userType } = req.body;

  // Build a profile summary from whatever data we have
  const profile = resumeData || linkedinData || {};
  const role = profile.currentRole || profile.headline || 'professional';
  const skills = profile.skills || '';
  const years = profile.yearsExperience;
  const githubLangs = githubData?.topLanguages?.join(', ') || '';

  try {
    const isStudent = userType === 'student';
    const msg = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1500,
      messages: [{
        role: 'user',
        content: `Based on this person's profile, suggest realistic constraints and ${isStudent ? 'career goals for entering an AI-prevalent workforce' : 'career resilience goals for navigating AI displacement'}. Return ONLY valid JSON.

PROFILE:
- Type: ${userType || 'professional'}
- Current/Recent Role: ${role}
- Skills: ${skills}
- Years of experience: ${years || 'unknown'}
- GitHub languages: ${githubLangs || 'none'}

Return this JSON structure:
{
  "constraints": {
    "timePerWeek": "suggested hours per week (e.g. '5-10 hours')",
    "budget": "suggested budget range (e.g. '$0 (Free resources only)')",
    "remotePreference": "suggested preference (e.g. 'Prefer remote')",
    "timeReason": "one sentence explaining the time commitment suggestion",
    "budgetReason": "one sentence explaining the budget suggestion"
  },
  "goals": {
    "interestOptions": [
      "Option 1 written in first person (1 sentence, specific to their background, focused on AI-augmented work)",
      "Option 2 written in first person (different direction, still realistic)",
      "Option 3 written in first person (more ambitious or creative direction)",
      "Option 4 written in first person (stability-focused or lateral move)",
      "Option 5 written in first person (entrepreneurial or freelance angle)"
    ],
    "concernOptions": [
      "Concern 1 written in first person (most common fear for their situation)",
      "Concern 2 written in first person (financial or timing concern)",
      "Concern 3 written in first person (confidence or age-related concern)",
      "Concern 4 written in first person (family or location constraint)"
    ]
  },
  "quickInsight": "One punchy, encouraging sentence about their strongest advantage"
}`
      }]
    });

    const text = msg.content[0].text;
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    const suggestions = JSON.parse(jsonMatch ? jsonMatch[0] : '{}');
    res.json({ success: true, suggestions });
  } catch (err) {
    // Fallback suggestions if Claude is unavailable
    console.warn('Suggest endpoint Claude error:', err.message);
    res.json({
      success: true,
      fallback: true,
      suggestions: {
        constraints: {
          timePerWeek: '5-10 hours',
          budget: '$0 (Free resources only)',
          remotePreference: 'No preference',
          timeReason: 'Even a few focused hours a week compounds fast. This is a sustainable place to start.',
          budgetReason: 'The best career resources today are free. You do not need to spend money to move forward.',
        },
        goals: {
          interestOptions: [
            'I want a stable career that builds on what I already know, with room to grow.',
            'I want to use AI tools to make myself more valuable in my current field.',
            'I am open to pivoting somewhere new where my experience still carries weight.',
            'I want work that is resistant to automation and lets me use human judgment.',
            'I want to eventually freelance or work independently in a future-proof area.',
          ],
          concernOptions: [
            'I am not sure which direction fits me best and do not want to waste time on the wrong path.',
            'I am worried I cannot afford retraining or taking time off to study.',
            'I worry I am too old or too far into my current career to make a meaningful change.',
            'Family obligations and location make it hard for me to commit to a major shift.',
          ],
        },
        quickInsight: 'Your hands-on experience is a genuine advantage. Many employers value real-world skills over credentials.',
      }
    });
  }
});

// ── Demo response builder (used when Claude credits are exhausted) ──
function buildDemoResponse({ currentRole, skills, education, constraints, githubData, userType }) {
  const isStudent = userType === 'student';
  const role = currentRole || (isStudent ? 'student' : 'professional');
  const skillList = (skills || '').split(',').map(s => s.trim()).filter(Boolean);
  const hasCode = skillList.some(s => ['python','javascript','java','sql','html','css','react','node','coding','programming'].includes(s.toLowerCase()))
    || (githubData?.topLanguages?.length > 0);
  const hasPeople = skillList.some(s => ['customer service','communication','leadership','management','sales','teaching','coaching'].includes(s.toLowerCase()));
  const location = constraints?.location || 'your area';

  const transferable = skillList.slice(0, 6).length > 0
    ? skillList.slice(0, 6)
    : ['problem solving', 'communication', 'time management', 'teamwork'];

  const paths = [];

  // Path 1 — tech-leaning if they have code skills, otherwise data analysis
  if (hasCode) {
    paths.push({
      id: 1,
      title: 'Junior Web Developer',
      description: 'Build websites and web apps for businesses and startups. High demand, fully remote-friendly, and one of the most accessible tech careers to break into.',
      fitReason: `Your existing coding skills (${(githubData?.topLanguages || skillList.filter(s => ['python','javascript','html','css'].includes(s.toLowerCase()))).slice(0,3).join(', ')}) give you a head start that most career-switchers don't have.`,
      matchScore: 88,
      automationRisk: 18,
      salaryRange: { min: 55000, max: 90000, currency: 'USD' },
      demandTrend: 'growing',
      timelineMonths: 4,
      skillsGap: ['React or Vue.js', 'Git & version control', 'REST APIs', 'Basic SQL'],
      existingSkillsUsed: transferable.slice(0, 4),
      milestones: [
        { month: 1, title: 'HTML, CSS & JavaScript Foundations', description: 'Get comfortable with the building blocks of the web.', resources: [
          { name: 'The Odin Project (Full Foundations)', url: 'https://www.theodinproject.com', platform: 'The Odin Project', type: 'course', duration: '4-6 weeks' },
          { name: 'freeCodeCamp Responsive Web Design', url: 'https://www.freecodecamp.org/learn/2022/responsive-web-design/', platform: 'freeCodeCamp', type: 'course', duration: '4 weeks' },
        ]},
        { month: 2, title: 'JavaScript & React', description: 'Learn modern JavaScript and the most in-demand frontend framework.', resources: [
          { name: 'JavaScript30 by Wes Bos', url: 'https://javascript30.com', platform: 'JavaScript30', type: 'course', duration: '4 weeks' },
          { name: 'React Official Tutorial', url: 'https://react.dev/learn', platform: 'React Docs', type: 'course', duration: '2 weeks' },
        ]},
        { month: 3, title: 'Build Portfolio Projects', description: 'Create 2-3 real projects to show employers. Quality beats quantity.', resources: [
          { name: 'Frontend Mentor Challenges', url: 'https://www.frontendmentor.io', platform: 'Frontend Mentor', type: 'practice', duration: 'Ongoing' },
          { name: 'GitHub — host your projects', url: 'https://github.com', platform: 'GitHub', type: 'practice', duration: 'Ongoing' },
        ]},
        { month: 4, title: 'Job Applications', description: 'Start applying to junior roles, remote positions, and local tech companies in ' + location + '.', resources: [
          { name: 'LinkedIn Jobs', url: 'https://www.linkedin.com/jobs', platform: 'LinkedIn', type: 'job board', duration: 'Ongoing' },
          { name: 'We Work Remotely', url: 'https://weworkremotely.com', platform: 'We Work Remotely', type: 'job board', duration: 'Ongoing' },
        ]},
      ],
    });
  } else {
    paths.push({
      id: 1,
      title: 'Data Analyst',
      description: 'Turn raw data into business insights using Excel, SQL, and visualization tools. One of the fastest-growing roles across every industry.',
      fitReason: `Your background in ${role} means you already understand business processes — data analysts who know the domain are highly valued.`,
      matchScore: 84,
      automationRisk: 22,
      salaryRange: { min: 52000, max: 85000, currency: 'USD' },
      demandTrend: 'growing',
      timelineMonths: 5,
      skillsGap: ['SQL', 'Excel/Google Sheets advanced', 'Tableau or Power BI', 'Basic Python or R'],
      existingSkillsUsed: transferable.slice(0, 4),
      milestones: [
        { month: 1, title: 'Excel & SQL Foundations', description: 'These two tools unlock 80% of entry-level data roles.', resources: [
          { name: 'Google Data Analytics Certificate', url: 'https://www.coursera.org/professional-certificates/google-data-analytics', platform: 'Coursera', type: 'certification', duration: '6 months (free audit)' },
          { name: 'Mode SQL Tutorial', url: 'https://mode.com/sql-tutorial/', platform: 'Mode', type: 'course', duration: '2 weeks' },
        ]},
        { month: 3, title: 'Data Visualization', description: 'Learn Tableau Public (free) to present data in compelling ways.', resources: [
          { name: 'Tableau Public (free)', url: 'https://public.tableau.com', platform: 'Tableau', type: 'practice', duration: '3 weeks' },
          { name: 'Kaggle — free datasets to practice on', url: 'https://www.kaggle.com/datasets', platform: 'Kaggle', type: 'practice', duration: 'Ongoing' },
        ]},
        { month: 5, title: 'Portfolio & Job Search', description: 'Build a portfolio with 2-3 analysis projects and start applying.', resources: [
          { name: 'Indeed Data Analyst Jobs', url: 'https://www.indeed.com/q-data-analyst-jobs.html', platform: 'Indeed', type: 'job board', duration: 'Ongoing' },
        ]},
      ],
    });
  }

  // Path 2 — people-skills track
  paths.push({
    id: 2,
    title: hasPeople ? 'Training & Development Specialist' : 'Operations Coordinator',
    description: hasPeople
      ? 'Design and deliver employee training programs. Companies always need people who can teach others well. Your background is a direct asset here.'
      : 'Keep business operations running smoothly by coordinating teams, tracking projects, and solving day-to-day problems.',
    fitReason: `Your experience as ${role} built ${hasPeople ? 'strong people and communication skills that are the core of training roles' : 'operational awareness and problem-solving habits that translate directly'}.`,
    matchScore: 79,
    automationRisk: 12,
    salaryRange: { min: 48000, max: 72000, currency: 'USD' },
    demandTrend: 'stable',
    timelineMonths: 3,
    skillsGap: hasPeople ? ['Learning Management Systems (LMS)', 'Curriculum design', 'Presentation skills'] : ['Project management software', 'Process documentation', 'Basic data reporting'],
    existingSkillsUsed: transferable,
    milestones: [
      { month: 1, title: 'Core Skills', description: hasPeople ? 'Learn instructional design basics.' : 'Learn project management fundamentals.', resources: [
        { name: hasPeople ? 'ATD Learning & Development Fundamentals' : 'Google Project Management Certificate', url: hasPeople ? 'https://www.td.org' : 'https://www.coursera.org/professional-certificates/google-project-management', platform: hasPeople ? 'ATD' : 'Coursera', type: 'course', duration: '6 weeks' },
      ]},
      { month: 2, title: 'Practical Experience', description: 'Volunteer to train a colleague or run a small project at work or in your community.', resources: [
        { name: 'Notion (free project and training tracker)', url: 'https://www.notion.so', platform: 'Notion', type: 'practice', duration: 'Ongoing' },
      ]},
      { month: 3, title: 'Job Applications', description: `Search for openings in ${location} and remote.`, resources: [
        { name: 'LinkedIn Jobs', url: 'https://www.linkedin.com/jobs', platform: 'LinkedIn', type: 'job board', duration: 'Ongoing' },
      ]},
    ],
  });

  // Path 3 — Healthcare or Education adjacent (low automation risk)
  paths.push({
    id: 3,
    title: 'Medical Administrative Assistant',
    description: 'Handle scheduling, records, and coordination in a healthcare setting. Extremely stable employment, low automation risk, and accessible with short-term training.',
    fitReason: 'Healthcare admin roles are among the most automation-resistant careers. Your organizational skills from ' + role + ' transfer directly.',
    matchScore: 72,
    automationRisk: 8,
    salaryRange: { min: 38000, max: 55000, currency: 'USD' },
    demandTrend: 'growing',
    timelineMonths: 3,
    skillsGap: ['Medical terminology', 'EHR software (Epic, Cerner)', 'HIPAA compliance', 'Medical billing basics'],
    existingSkillsUsed: ['organization', 'communication', 'attention to detail', 'computer skills'],
    milestones: [
      { month: 1, title: 'Medical Terminology & Admin Basics', description: 'Free courses get you ready quickly.', resources: [
        { name: 'Coursera — Medical Terminology (free audit)', url: 'https://www.coursera.org/learn/medical-terminology', platform: 'Coursera', type: 'course', duration: '4 weeks' },
        { name: 'Khan Academy Health & Medicine', url: 'https://www.khanacademy.org/science/health-and-medicine', platform: 'Khan Academy', type: 'course', duration: '3 weeks' },
      ]},
      { month: 2, title: 'EHR & Billing Basics', description: 'Practice with free EHR training tools.', resources: [
        { name: 'OpenMRS Demo (free EHR practice)', url: 'https://openmrs.org', platform: 'OpenMRS', type: 'practice', duration: '2 weeks' },
      ]},
      { month: 3, title: 'Certifications & Job Search', description: 'A short CMAA certification strengthens your application significantly.', resources: [
        { name: 'NHA CMAA Exam Prep', url: 'https://www.nhanow.com/certifications/medical-administrative-assistant', platform: 'NHA', type: 'certification', duration: '4 weeks' },
        { name: 'Indeed Healthcare Admin Jobs', url: 'https://www.indeed.com/q-medical-administrative-assistant-jobs.html', platform: 'Indeed', type: 'job board', duration: 'Ongoing' },
      ]},
    ],
  });

  const summary = isStudent
    ? `As a ${role}, you're entering the workforce at a pivotal moment — and that's actually an advantage. You have time to build AI-fluency from the ground up, making you far more competitive than graduates who ignore these tools. Below are three career paths specifically chosen because they thrive alongside AI, not despite it. Note: add API credits to get a fully personalised AI analysis.`
    : `Based on your background as ${role}, you have more to offer than you might think. Your experience has built real transferable skills — and the people who survive AI disruption are not those with the most technical knowledge, but those who adapt fastest. Below are three paths that play to your existing strengths while building AI resilience. Note: add API credits to get a fully personalised AI analysis.`;

  const immediateActions = isStudent ? [
    `Pick one AI tool to learn this week — the OpenAI Playground (free tier) or Google Gemini API are great starting points that will immediately differentiate you from peers.`,
    `Start a public GitHub or portfolio site to document projects — recruiters specifically look for students who build things, not just study them.`,
    `Join one community in your target field (Discord, Reddit, or a LinkedIn group) — students who network early get referrals that bypass the application queue.`,
  ] : [
    `Spend 30 minutes today identifying ONE AI tool used in your industry and sign up for the free tier — ChatGPT, Copilot, or an industry-specific tool. Being an early adopter inside your company is a real competitive advantage.`,
    `Update your LinkedIn profile to highlight transferable skills from your time as ${role} — and add any AI tools you've started using to your Skills section.`,
    `Join one online community in your target field (Reddit, Discord, or LinkedIn group) — connections open doors much faster than applications alone, especially in a competitive market.`,
  ];

  return {
    summary,
    transferableSkills: transferable,
    paths,
    immediateActions,
    userType,
    _demo: true,
  };
}

// ── ENDPOINT: Main analysis ──
app.post('/api/analyze', async (req, res) => {
  try {
    const { currentRole, skills, experience, education, constraints, interests, concerns,
            resumeData, githubData, linkedinData, hollandCodes, userType } = req.body;

    // ── Fetch O*NET data in parallel ──
    let onetContext = '';
    let onetOccupations = [];
    try {
      // Build search keywords from role + top skills
      const topSkills = (skills || '').split(',').slice(0, 3).map(s => s.trim()).join(' ');
      const searchKeyword = `${currentRole || ''} ${topSkills}`.trim();

      // Run O*NET searches in parallel: by role/skills + by interests if provided
      const searches = [onetSearch(searchKeyword, 6)];
      if (interests) searches.push(onetSearch(interests.substring(0, 60), 3));
      if (hollandCodes && Object.keys(hollandCodes).length) searches.push(onetInterestCareers(hollandCodes, 8));

      const [roleResults, interestResults, profilerResults] = await Promise.all(searches);
      const allOccupations = [...(roleResults || []), ...(interestResults || []), ...(profilerResults || [])];

      // Deduplicate by code
      const seen = new Set();
      const uniqueOccupations = allOccupations.filter(o => {
        const code = o.code || o.href?.match(/(\d{2}-\d{4}\.\d{2})/)?.[1];
        if (!code || seen.has(code)) return false;
        seen.add(code); return true;
      }).slice(0, 8);

      // Fetch rich details for top 5 occupations
      const detailResults = await Promise.all(
        uniqueOccupations.slice(0, 5).map(o => {
          const code = o.code || o.href?.match(/(\d{2}-\d{4}\.\d{2})/)?.[1];
          return code ? onetOccupationDetails(code) : null;
        })
      );
      onetOccupations = detailResults.filter(Boolean);

      if (onetOccupations.length > 0) {
        onetContext = `\n\nO*NET OCCUPATIONAL DATA (use this to ground your recommendations in real data):
${onetOccupations.map(o => `
Occupation: ${o.title} (O*NET Code: ${o.code})
  Description: ${o.description?.substring(0, 200) || ''}
  Education Required: Job Zone ${o.jobZone?.value || '?'} — ${o.jobZone?.title || ''}
  Bright Outlook: ${o.brightOutlook ? 'YES — ' + (o.brightOutlook.category?.map(c => c.name).join(', ') || 'growing') : 'No'}
  Median Annual Wage: $${o.wages?.annual_median?.toLocaleString() || 'N/A'} (25th: $${o.wages?.annual_25th_percentile?.toLocaleString() || 'N/A'}, 75th: $${o.wages?.annual_75th_percentile?.toLocaleString() || 'N/A'})
  Key Skills Required: ${o.topSkills?.join(', ') || 'N/A'}
  O*NET Profile: https://www.onetonline.org/link/summary/${o.code}`
        ).join('\n')}

INSTRUCTIONS: Reference these O*NET occupations in your recommendations. Use their real wage data for salary ranges. Use their Bright Outlook status for demandTrend. Include the O*NET profile URL in the onetUrl field of each path.`;
      }
    } catch (onetErr) {
      console.warn('O*NET lookup failed (non-fatal):', onetErr.message);
    }

    // ── Build enriched context ──
    let enrichedContext = '';
    if (resumeData) enrichedContext += `\n\nRESUME DATA:\n${JSON.stringify(resumeData, null, 2)}`;
    if (githubData) enrichedContext += `\n\nGITHUB: languages: ${githubData.topLanguages?.join(', ')}, repos: ${githubData.publicRepos}, bio: ${githubData.bio}`;
    if (linkedinData) enrichedContext += `\n\nLINKEDIN:\n${JSON.stringify(linkedinData, null, 2)}`;
    if (hollandCodes && Object.keys(hollandCodes).length) {
      const codeNames = { R: 'Realistic', I: 'Investigative', A: 'Artistic', S: 'Social', E: 'Enterprising', C: 'Conventional' };
      const sorted = Object.entries(hollandCodes).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${codeNames[k]} (${v})`).join(', ');
      enrichedContext += `\n\nO*NET INTEREST PROFILER RESULTS (Holland RIASEC codes, highest to lowest): ${sorted}`;
    }
    enrichedContext += onetContext;

    const streamLabel = userType === 'student' ? 'student entering the workforce' : 'working professional threatened by AI displacement';
    const streamFocus = userType === 'student'
      ? 'Focus on future-proof careers, AI-augmented roles, and skills to build while still in school. Be honest about which fields are at risk.'
      : 'Focus on AI resilience: how they can incorporate AI tools into their career, lateral moves to automation-resistant roles, and skills that make them irreplaceable. Prioritise speed-to-income.';

    const userMessage = `
Please analyse this person's profile and generate 3 personalised career paths. This person is a ${streamLabel}.

${streamFocus}

CURRENT/RECENT ROLE: ${currentRole}
SKILLS & EXPERTISE: ${skills}
WORK EXPERIENCE: ${experience}
EDUCATION: ${education}

CONSTRAINTS:
- Weekly learning time: ${constraints.timePerWeek}
- Budget: ${constraints.budget}
- Location: ${constraints.location}
- Open to relocate: ${constraints.relocate ? 'Yes' : 'No'}
- Remote preference: ${constraints.remotePreference}

INTERESTS & GOALS: ${interests}
CONCERNS: ${concerns}
${enrichedContext}

Generate EXACTLY 5 personalised career paths. For each path include the "aiStrategy" field explaining specifically which AI tools to adopt. Ground salary ranges in the O*NET data provided and ALWAYS target the upper range of realistic salaries for each role. Add the "onetUrl" field where available. Be specific, honest, and realistic.`;

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      system: getSystemPrompt(userType),
      messages: [{ role: 'user', content: userMessage }],
    });

    const responseText = message.content[0].text;
    let parsed;
    try {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(jsonMatch ? jsonMatch[0] : responseText);
    } catch (parseErr) {
      return res.status(500).json({ error: 'Failed to parse AI response', raw: responseText });
    }

    // Attach userType so the frontend can render the correct stream UI
    parsed.userType = userType || 'professional';
    res.json(parsed);
  } catch (error) {
    console.error('API Error:', error);

    // If Claude is unavailable (e.g. out of credits), return a personalised demo response
    const isCreditsError = error?.status === 400 &&
      error?.error?.error?.message?.includes('credit balance');

    if (isCreditsError) {
      console.warn('Credit balance low — returning demo response');
      return res.json(buildDemoResponse(req.body));
    }

    res.status(500).json({ error: 'Failed to generate career paths', details: error.message });
  }
});

// ── ENDPOINT: Follow-up chat ──
app.post('/api/chat', async (req, res) => {
  try {
    const { message, context } = req.body;

    // Build a compact context summary to avoid token overflow
    const profile = context?.profile || {};
    const results = context?.results || {};
    const userType = results.userType || profile.userType || 'professional';

    const pathSummaries = (results.paths || []).map(p => ({
      id: p.id,
      title: p.title,
      matchScore: p.matchScore,
      automationRisk: p.automationRisk,
      salaryRange: p.salaryRange,
      timelineMonths: p.timelineMonths,
      demandTrend: p.demandTrend,
      fitReason: p.fitReason,
      aiStrategy: p.aiStrategy,
      whyAIResilient: p.whyAIResilient,
      skillsGap: p.skillsGap,
      existingSkillsUsed: p.existingSkillsUsed,
      // Include only the first milestone's resources to keep it concise
      firstResources: (p.milestones?.[0]?.resources || []).map(r => r.name),
    }));

    const compactContext = {
      userType,
      currentRole: profile.currentRole || 'Not specified',
      education: profile.education || 'Not specified',
      location: profile.location || 'Not specified',
      summary: results.summary || '',
      transferableSkills: results.transferableSkills || [],
      immediateActions: results.immediateActions || [],
      paths: pathSummaries,
    };

    const streamLabel = userType === 'student'
      ? 'Student Track: Future-Proof Career Plan'
      : 'Professional Track: AI Resilience Plan';

    const systemPrompt = `You are PivotPath AI, a warm, practical career coach on the ${streamLabel}. The user has received personalised career path recommendations and wants follow-up guidance.

USER PROFILE & RESULTS:
${JSON.stringify(compactContext, null, 2)}

INSTRUCTIONS:
- Be specific and encouraging. Reference the actual path titles, skills, and resources from their results.
- If they ask about a specific path, give detailed, actionable advice.
- Keep responses concise (2-4 paragraphs max) and easy to act on.
- Never make up resources or courses not in their plan unless explicitly asked for more options.
- Focus on practical next steps they can take this week.`;

    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      system: systemPrompt,
      messages: [{ role: 'user', content: message }],
    });

    res.json({ response: response.content[0].text });
  } catch (error) {
    console.error('Chat API Error:', error?.status, error?.message);
    // Friendly fallback if API is unavailable
    const isCreditsError = error?.status === 400 &&
      error?.error?.error?.message?.includes('credit balance');
    if (isCreditsError) {
      return res.json({
        response: "Great question! Based on your career plan, the best next step is to start with the free courses listed in your first milestone. Focus on one path at a time, and try to dedicate even just 30 minutes a day to learning. Small consistent actions beat big sporadic ones every time.",
      });
    }
    res.status(500).json({ error: 'Failed to process question', details: error?.message });
  }
});

// Catch-all
app.get('*', (req, res) => {
  res.sendFile(join(__dirname, '../client/build', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`🚀 PivotPath server running on port ${PORT}`);
});
