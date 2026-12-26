import { useCallback, useEffect, useRef, useState } from 'react'
import {
  BarChart3, BookOpen, Brain, ChevronRight, FileText, GraduationCap,
  LayoutDashboard, Library, Menu, Moon, Plus, Search, Send, Settings,
  Sun, Upload, X, Zap,
} from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import './App.css'

const API = 'http://localhost:8000/api'

type Space = { id: number; name: string; description: string; goal: string }
type Document = { id: number; filename: string; summary: string; size_bytes: number }
type User = { id: number; name: string; email: string }

const nav = [
  { name: 'Dashboard', icon: LayoutDashboard },
  { name: 'Learning Spaces', icon: Library },
  { name: 'AI Tutor', icon: Brain },
  { name: 'Documents', icon: FileText },
  { name: 'Exam Preparation', icon: GraduationCap },
  { name: 'Interview Preparation', icon: Zap },
  { name: 'Quiz & Flashcards', icon: BookOpen },
  { name: 'Learning Roadmaps', icon: Library },
  { name: 'Study Planner', icon: LayoutDashboard },
  { name: 'Analytics', icon: BarChart3 },
]

function App() {
  const [token, setToken] = useState(localStorage.getItem('ls_token') || '')
  const [user, setUser] = useState<User | null>(null)
  const [spaces, setSpaces] = useState<Space[]>([])
  const [currentSpace, setCurrentSpace] = useState<Space | null>(null)
  const [active, setActive] = useState('Dashboard')
  const [dark, setDark] = useState(false)
  const [mobile, setMobile] = useState(false)

  const request = useCallback(async (path: string, options: RequestInit = {}) => {
    const headers = new Headers(options.headers || {})
    if (token) headers.set('Authorization', `Bearer ${token}`)
    const response = await fetch(`${API}${path}`, { ...options, headers })
    if (!response.ok) {
      const body = await response.json().catch(() => ({ detail: 'Request failed' }))
      throw new Error(body.detail || 'Request failed')
    }
    return response.json()
  }, [token])

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])

  useEffect(() => {
    if (!token) return
    request('/me').then(setUser).catch(() => logout())
    request('/spaces').then((items: Space[]) => {
      setSpaces(items)
      setCurrentSpace(items[0] || null)
    })
  }, [request, token])

  function logout() {
    localStorage.removeItem('ls_token')
    setToken('')
    setUser(null)
  }

  if (!token) {
    return <AuthScreen onAuthenticated={(newToken) => {
      localStorage.setItem('ls_token', newToken)
      setToken(newToken)
    }} />
  }

  return (
    <div className="app-shell">
      <aside className={mobile ? 'sidebar open' : 'sidebar'}>
        <div className="brand">
          <div className="brand-mark"><GraduationCap size={22} /></div>
          <span>LearnSphere <b>AI</b></span>
          <button className="icon-button sidebar-close" onClick={() => setMobile(false)}><X size={18} /></button>
        </div>
        <nav className="nav-list">
          {nav.map(({ name, icon: Icon }) => (
            <button key={name} className={active === name ? 'nav-item active' : 'nav-item'} onClick={() => { setActive(name); setMobile(false) }}>
              <Icon size={18} /><span>{name}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <button className="nav-item"><Settings size={18} /><span>Settings</span></button>
          <button className="profile" onClick={logout}>
            <div className="avatar">{user?.name?.[0]?.toUpperCase() || 'U'}</div>
            <div><strong>{user?.name || 'Learner'}</strong><small>View profile</small></div>
          </button>
        </div>
      </aside>
      {mobile && <div className="overlay" onClick={() => setMobile(false)} />}

      <main className="main">
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setMobile(true)}><Menu size={20} /></button>
          <div className="search-box"><Search size={17} /><input placeholder="Search your learning universe..." /></div>
          <button className="icon-button" onClick={() => setDark(!dark)}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
          <div className="top-avatar">{user?.name?.[0]?.toUpperCase() || 'U'}</div>
        </header>
        <div className="content">
          {active === 'Dashboard' && <Dashboard request={request} spaces={spaces} setSpaces={setSpaces} setCurrentSpace={setCurrentSpace} setActive={setActive} />}
          {active === 'Learning Spaces' && <SpacesPage request={request} spaces={spaces} setSpaces={setSpaces} setCurrentSpace={setCurrentSpace} setActive={setActive} />}
          {active === 'AI Tutor' && <TutorPage request={request} space={currentSpace} setActive={setActive} />}
          {active === 'Documents' && <DocumentsPage request={request} space={currentSpace} setActive={setActive} />}
          {active === 'Quiz & Flashcards' && <QuizPage request={request} space={currentSpace} setActive={setActive} />}
          {active === 'Exam Preparation' && <ExamPage setActive={setActive} />}
          {active === 'Interview Preparation' && <InterviewPage setActive={setActive} />}
          {active === 'Learning Roadmaps' && <RoadmapPage request={request} space={currentSpace} setActive={setActive} />}
          {active === 'Study Planner' && <StudyPlannerPage request={request} space={currentSpace} setActive={setActive} />}
          {active === 'Analytics' && <AnalyticsPage request={request} space={currentSpace} setActive={setActive} />}
        </div>
      </main>
    </div>
  )
}

function AuthScreen({ onAuthenticated }: { onAuthenticated: (token: string) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`${API}/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mode === 'register' ? { name, email, password } : { email, password }),
      })
      const body = await response.json()
      if (!response.ok) throw new Error(body.detail || 'Authentication failed')
      onAuthenticated(body.access_token)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-visual">
        <div className="orb orb-one" /><div className="orb orb-two" />
        <div className="auth-brand"><div className="brand-mark"><GraduationCap size={24} /></div><strong>LearnSphere AI</strong></div>
        <div className="auth-copy"><span>YOUR PERSONAL LEARNING UNIVERSE</span><h1>Learn smarter.<br />Grow endlessly.</h1><p>Upload your knowledge, understand every concept, and prepare with confidence.</p></div>
      </div>
      <div className="auth-form-wrap">
        <form className="auth-form" onSubmit={submit}>
          <h2>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
          <p>{mode === 'login' ? 'Continue your learning journey' : 'Start building your learning universe'}</p>
          {mode === 'register' && <label>Full name<input value={name} onChange={e => setName(e.target.value)} required minLength={2} placeholder="Alex Morgan" /></label>}
          <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@example.com" /></label>
          <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} placeholder="At least 8 characters" /></label>
          {error && <div className="error">{error}</div>}
          <button className="primary-button" disabled={loading}>{loading ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}<ChevronRight size={17} /></button>
          <button type="button" className="text-button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
            {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}
          </button>
        </form>
      </div>
    </div>
  )
}

type RequestFn = (path: string, options?: RequestInit) => Promise<any>

function PageHeader({ eyebrow, title, action }: { eyebrow: string; title: string; action?: React.ReactNode }) {
  return <div className="page-header"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1></div>{action}</div>
}

function Dashboard({ spaces, setCurrentSpace, setActive }: { request: RequestFn; spaces: Space[]; setSpaces: (s: Space[]) => void; setCurrentSpace: (s: Space) => void; setActive: (v: string) => void }) {
  return <>
    <PageHeader eyebrow="LEARNING OVERVIEW" title="Good to see you" action={<button className="primary-button" onClick={() => setActive('Learning Spaces')}><Plus size={17} /> New learning space</button>} />
    <div className="stat-grid">
      <Metric label="Study hours" value="0" change="+0 this week" />
      <Metric label="Documents" value="0" change="Ready to upload" />
      <Metric label="Quiz average" value="0%" change="Start practicing" />
      <Metric label="Learning streak" value="0 days" change="Build a streak" />
    </div>
    <div className="dashboard-grid">
      <section className="card chart-card">
        <div className="card-title"><div><span>WEEKLY ACTIVITY</span><h3>Study progress</h3></div><select><option>This week</option></select></div>
        <div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={[{d:'Mon',v:0},{d:'Tue',v:0},{d:'Wed',v:0},{d:'Thu',v:0},{d:'Fri',v:0},{d:'Sat',v:0},{d:'Sun',v:0}]}><defs><linearGradient id="grad" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#6d5dfc" stopOpacity={.28}/><stop offset="95%" stopColor="#6d5dfc" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="d" axisLine={false} tickLine={false}/><YAxis axisLine={false} tickLine={false}/><Tooltip/><Area type="monotone" dataKey="v" stroke="#6d5dfc" fill="url(#grad)" strokeWidth={3}/></AreaChart></ResponsiveContainer></div>
      </section>
      <section className="card continue-card">
        <div className="card-title"><div><span>CONTINUE LEARNING</span><h3>Your spaces</h3></div></div>
        {spaces.length ? spaces.slice(0,3).map(space => <button className="continue-row" key={space.id} onClick={() => { setCurrentSpace(space); setActive('AI Tutor') }}><div className="continue-icon"><Brain size={17}/></div><div><strong>{space.name}</strong><small>{space.goal || 'Personal learning workspace'}</small></div><ChevronRight size={17}/></button>) : <div className="empty-state"><Library size={28}/><p>Create a learning space to begin.</p></div>}
      </section>
    </div>
  </>
}

function Metric({ label, value, change }: { label: string; value: string; change: string }) {
  return <div className="metric card"><span>{label}</span><strong>{value}</strong><small>{change}</small></div>
}

function SpacesPage({ request, spaces, setSpaces, setCurrentSpace, setActive }: { request: RequestFn; spaces: Space[]; setSpaces: (s: Space[]) => void; setCurrentSpace: (s: Space) => void; setActive: (v: string) => void }) {
  const [open, setOpen] = useState(false)
  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const item = await request('/spaces', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ name: form.get('name'), description: form.get('description'), goal: form.get('goal') }) })
    setSpaces([item, ...spaces])
    setCurrentSpace(item)
    setOpen(false)
  }
  return <>
    <PageHeader eyebrow="YOUR LEARNING UNIVERSE" title="Learning spaces" action={<button className="primary-button" onClick={() => setOpen(true)}><Plus size={17}/> Create space</button>} />
    {open && <div className="modal-backdrop"><form className="modal" onSubmit={create}><div className="modal-title"><h3>Create learning space</h3><button type="button" className="icon-button" onClick={() => setOpen(false)}><X size={18}/></button></div><label>Name<input name="name" required placeholder="GATE 2027 Preparation" /></label><label>Goal<input name="goal" placeholder="Master computer science" /></label><label>Description<textarea name="description" placeholder="What do you want to achieve?" /></label><button className="primary-button">Create workspace</button></form></div>}
    <div className="space-grid">{spaces.map((space, i) => <button className="space-card" key={space.id} onClick={() => {setCurrentSpace(space);setActive('AI Tutor')}}><div className={`space-art art-${i % 4}`}><Brain size={28}/></div><div className="space-body"><span>LEARNING SPACE</span><h3>{space.name}</h3><p>{space.description || 'Your personalized learning workspace.'}</p><div className="space-progress"><span>Progress</span><b>0%</b></div><div className="progress-track"><i /></div></div></button>)}</div>
  </>
}

function TutorPage({ request, space, setActive }: { request: RequestFn; space: Space | null; setActive: (page: string) => void }) {
  const [messages, setMessages] = useState<{role: string; content: string}[]>([])
  const [input, setInput] = useState('')
  const [level, setLevel] = useState('beginner')
  const [loading, setLoading] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (!space || !input.trim()) return
    const question = input.trim()
    setInput('')
    setMessages(old => [...old, { role: 'user', content: question }])
    setLoading(true)
    try {
      const result = await request(`/spaces/${space.id}/chat`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ message: question, learning_level: level }) })
      setMessages(old => [...old, { role: 'assistant', content: result.answer }])
    } catch (err) {
      setMessages(old => [...old, { role: 'assistant', content: err instanceof Error ? err.message : 'The tutor could not respond.' }])
    } finally { setLoading(false) }
  }

  if (!space) return <WorkspaceRequired setActive={setActive} />
  return <>
    <PageHeader eyebrow={`WORKSPACE: ${space.name}`} title="AI Personal Tutor" action={<select className="level-select" value={level} onChange={e => setLevel(e.target.value)}><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option></select>} />
    <div className="tutor-layout">
      <aside className="topic-panel"><h3>Ask anything</h3><button onClick={() => setInput('Explain the main concepts in simple terms')}>Explain a concept</button><button onClick={() => setInput('Give me a real-world example')}>Real-world example</button><button onClick={() => setInput('Create practice questions')}>Practice questions</button><button onClick={() => setInput('Summarize the key points')}>Summarize this topic</button></aside>
      <section className="chat-panel">
        <div className="messages">
          {!messages.length && <div className="welcome-tutor"><div className="tutor-avatar"><Brain size={24}/></div><h2>What would you like to learn?</h2><p>I will prioritize material uploaded to <b>{space.name}</b> and distinguish it from general guidance.</p></div>}
          {messages.map((message, i) => <div className={`message ${message.role}`} key={i}><div className="message-avatar">{message.role === 'user' ? 'Y' : <Brain size={16}/>}</div><div className="message-content">{message.content}</div></div>)}
          {loading && <div className="message assistant"><div className="message-avatar"><Brain size={16}/></div><div className="typing"><i/><i/><i/></div></div>}
          <div ref={endRef}/>
        </div>
        <form className="chat-input" onSubmit={send}><input value={input} onChange={e => setInput(e.target.value)} placeholder="Ask a question, upload context, or request an example..." /><button disabled={loading || !input.trim()}><Send size={18}/></button></form>
      </section>
    </div>
  </>
}

function DocumentsPage({ request, space, setActive }: { request: RequestFn; space: Space | null; setActive: (page: string) => void }) {
  const [documents, setDocuments] = useState<Document[]>([])
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (space) {
      setError('')
      request(`/spaces/${space.id}/documents`).then(setDocuments).catch(err => {
        setError(err instanceof Error ? err.message : 'Could not load documents.')
      })
    } else {
      setDocuments([])
    }
  }, [request, space])
  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    if (!space || !e.target.files?.[0]) return
    setUploading(true)
    setError('')
    try {
      const form = new FormData()
      form.append('file', e.target.files[0])
      await request(`/spaces/${space.id}/documents`, { method: 'POST', body: form })
      setDocuments(await request(`/spaces/${space.id}/documents`))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document upload failed.')
    } finally { setUploading(false); e.target.value = '' }
  }
  if (!space) return <div className="empty-state large"><FileText size={36}/><h2>Create a learning space first</h2><p>Documents belong to a learning space.</p><button className="primary-button" onClick={() => setActive('Learning Spaces')}><Plus size={17}/>Open learning spaces</button></div>
  return <>
    <PageHeader eyebrow={`WORKSPACE: ${space.name}`} title="Study documents" action={<label className="primary-button"><Upload size={17}/>{uploading ? 'Uploading...' : 'Upload document'}<input type="file" hidden disabled={uploading} accept=".pdf,.docx,.txt,.md,.pptx,.png,.jpg,.jpeg,.bmp,.tiff" onChange={upload}/></label>} />
    {error && <div className="error upload-error" role="alert">{error}</div>}
    {uploading && <p className="upload-status" role="status">Uploading and extracting document text…</p>}
    <div className="document-grid">{documents.map(doc => <article className="document-card card" key={doc.id}><div className="document-icon"><FileText size={22}/></div><div><h3>{doc.filename}</h3><p>{doc.summary}</p><small>{Math.max(1, Math.round(doc.size_bytes / 1024))} KB</small></div></article>)}</div>
    {!documents.length && !uploading && <div className="upload-empty"><div><Upload size={30}/></div><h3>Upload your first study material</h3><p>PDF, DOCX, PPTX, TXT, Markdown, and image files are supported. Maximum 25 MB.</p><label className="primary-button"><Plus size={17}/>Choose a file<input type="file" hidden disabled={uploading} accept=".pdf,.docx,.txt,.md,.pptx,.png,.jpg,.jpeg,.bmp,.tiff" onChange={upload}/></label></div>}
  </>
}

function QuizPage({ request, space, setActive }: { request: RequestFn; space: Space | null; setActive: (page: string) => void }) {
  const [topic, setTopic] = useState('')
  const [cards, setCards] = useState<any[]>([])
  const [quiz, setQuiz] = useState<any>(null)
  async function generate(type: 'quiz' | 'cards') {
    if (!space) return
    const path = type === 'quiz' ? 'quiz' : 'flashcards'
    const result = await request(`/spaces/${space.id}/${path}`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ topic, difficulty: 'beginner', count: 5 }) })
    if (type === 'quiz') setQuiz(result)
    else setCards(result)
  }
  if (!space) return <WorkspaceRequired setActive={setActive} />
  return <>
    <PageHeader eyebrow={`WORKSPACE: ${space.name}`} title="Quiz & flashcards" />
    <div className="generator-row"><input value={topic} onChange={e => setTopic(e.target.value)} placeholder="Topic or chapter name"/><button className="secondary-button" onClick={() => generate('cards')}><BookOpen size={17}/> Generate flashcards</button><button className="primary-button" onClick={() => generate('quiz')}><Zap size={17}/> Generate quiz</button></div>
    {quiz && <section className="card quiz-card"><div className="card-title"><div><span>QUIZ</span><h3>{quiz.title}</h3></div></div>{quiz.questions.map((q:any) => <div className="question" key={q.id}><strong>{q.id}. {q.question}</strong>{q.options.map((option:string,i:number) => <label key={i}><input type="radio" name={`q-${q.id}`}/>{option}</label>)}</div>)}</section>}
    {!!cards.length && <section className="card flashcard-section"><div className="card-title"><div><span>FLASHCARDS</span><h3>Review deck</h3></div></div><div className="flashcards">{cards.map(card => <article className="flashcard" key={card.id}><span>QUESTION</span><strong>{card.question}</strong><small>{card.answer}</small></article>)}</div></section>}
  </>
}

function ExamPage({ setActive }: { setActive: (page: string) => void }) {
  return <><PageHeader eyebrow="EXAMINATION COACH" title="Exam preparation"/><div className="feature-grid"><Feature icon={<GraduationCap/>} title="Custom exam workspace" text="Create questions for a chapter or topic." action="Create practice quiz" onClick={() => setActive('Quiz & Flashcards')}/><Feature icon={<Zap/>} title="Study plan" text="Build a weekly schedule for your exam date." action="Plan my study" onClick={() => setActive('Study Planner')}/><Feature icon={<BarChart3/>} title="Weak-topic analysis" text="Review your workspace activity and quiz performance." action="View analytics" onClick={() => setActive('Analytics')}/></div></>
}

function InterviewPage({ setActive }: { setActive: (page: string) => void }) {
  return <><PageHeader eyebrow="INTERVIEW COACH" title="Interview preparation"/><div className="feature-grid"><Feature icon={<Brain/>} title="Technical mock interview" text="Start a workspace-based mock interview with the AI tutor." action="Start interview practice" onClick={() => setActive('AI Tutor')}/><Feature icon={<Send/>} title="Practice questions" text="Create topic-based interview questions." action="Generate questions" onClick={() => setActive('Quiz & Flashcards')}/><Feature icon={<BookOpen/>} title="HR & introduction practice" text="Practice your self-introduction with the AI tutor." action="Practice introduction" onClick={() => setActive('AI Tutor')}/></div></>
}

function Feature({ icon, title, text, action, onClick }: {icon: React.ReactNode; title: string; text: string; action: string; onClick: () => void}) {
  return <article className="feature-card card"><div>{icon}</div><h3>{title}</h3><p>{text}</p><button onClick={onClick}>{action} <ChevronRight size={16}/></button></article>
}

function RoadmapPage({ request, space, setActive }: { request: RequestFn; space: Space | null; setActive: (page: string) => void }) {
  const [topic, setTopic] = useState('')
  const [roadmap, setRoadmap] = useState<{ title: string; topics: { title: string; completed: boolean }[] } | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function createRoadmap(e: React.FormEvent) {
    e.preventDefault()
    if (!space) return
    setLoading(true)
    setError('')
    try {
      setRoadmap(await request(`/spaces/${space.id}/roadmap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, count: 5 }),
      }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the roadmap.')
    } finally {
      setLoading(false)
    }
  }

  if (!space) return <WorkspaceRequired setActive={setActive} />
  return <>
    <PageHeader eyebrow={`WORKSPACE: ${space.name}`} title="Learning roadmap" />
    <form className="generator-row" onSubmit={createRoadmap}>
      <input required value={topic} onChange={e => setTopic(e.target.value)} placeholder="What do you want to learn?" />
      <button className="primary-button" disabled={loading}>{loading ? 'Creating…' : 'Create roadmap'}</button>
    </form>
    {error && <div className="error upload-error" role="alert">{error}</div>}
    {roadmap && <section className="card roadmap-card"><div className="card-title"><div><span>YOUR LEARNING PATH</span><h3>{roadmap.title}</h3></div></div><ol>{roadmap.topics.map((item, index) => <li key={index}><span className="roadmap-step">{index + 1}</span><span>{item.title}</span></li>)}</ol></section>}
  </>
}

function StudyPlannerPage({ request, space, setActive }: { request: RequestFn; space: Space | null; setActive: (page: string) => void }) {
  const [examDate, setExamDate] = useState('')
  const [minutes, setMinutes] = useState(60)
  const [subjects, setSubjects] = useState('')
  const [plan, setPlan] = useState<any>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function createPlan(e: React.FormEvent) {
    e.preventDefault()
    if (!space) return
    setLoading(true)
    setError('')
    try {
      setPlan(await request(`/spaces/${space.id}/study-plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exam_date: examDate || null,
          daily_minutes: minutes,
          subjects: subjects.split(',').map(subject => subject.trim()).filter(Boolean),
        }),
      }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the study plan.')
    } finally {
      setLoading(false)
    }
  }

  if (!space) return <WorkspaceRequired setActive={setActive} />
  return <>
    <PageHeader eyebrow={`WORKSPACE: ${space.name}`} title="Study planner" />
    <form className="planner-form card" onSubmit={createPlan}>
      <label>Exam date<input type="date" value={examDate} onChange={e => setExamDate(e.target.value)} /></label>
      <label>Daily study time (minutes)<input type="number" min="15" max="720" value={minutes} onChange={e => setMinutes(Number(e.target.value))} required /></label>
      <label>Subjects (comma-separated)<input value={subjects} onChange={e => setSubjects(e.target.value)} placeholder="DBMS, Operating Systems, Networks" /></label>
      <button className="primary-button" disabled={loading}>{loading ? 'Building plan…' : 'Build study plan'}</button>
    </form>
    {error && <div className="error upload-error" role="alert">{error}</div>}
    {plan && <section className="card roadmap-card"><div className="card-title"><div><span>WEEKLY SCHEDULE</span><h3>{plan.daily_minutes} minutes per day</h3></div></div><ol>{plan.schedule.map((day: { day: string; tasks: string[] }) => <li key={day.day}><span className="roadmap-step">{day.day.slice(0, 1)}</span><span><strong>{day.day}</strong><small className="schedule-task">{day.tasks.join(', ')}</small></span></li>)}</ol></section>}
  </>
}

function WorkspaceRequired({ setActive }: { setActive: (page: string) => void }) {
  return <div className="empty-state large"><Library size={36}/><h2>Create a learning space first</h2><p>Learning plans are saved to a workspace.</p><button className="primary-button" onClick={() => setActive('Learning Spaces')}><Plus size={17}/>Open learning spaces</button></div>
}

function AnalyticsPage({ request, space, setActive }: { request: RequestFn; space: Space | null; setActive: (page: string) => void }) {
  const [data, setData] = useState<any>(null)
  useEffect(() => { if(space) request(`/spaces/${space.id}/analytics`).then(setData).catch(() => setData(null)) }, [request, space])
  if (!space) return <WorkspaceRequired setActive={setActive} />
  return <><PageHeader eyebrow={`WORKSPACE: ${space.name}`} title="Learning analytics"/><div className="stat-grid"><Metric label="Study hours" value={`${data?.study_hours || 0}`} change="Keep learning"/><Metric label="Documents" value={`${data?.documents || 0}`} change="Study sources"/><Metric label="Quizzes" value={`${data?.quiz_count || 0}`} change="Practice attempts"/><Metric label="Readiness" value={`${data?.readiness || 0}%`} change="Your current estimate"/></div></>
}

export default App
