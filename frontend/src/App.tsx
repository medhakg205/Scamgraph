import { useEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type FormEvent } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, BarChart3, BookOpen, ChevronRight,
  CircleAlert, Filter, Flag, LayoutDashboard, Network, Plus,
  House, Menu, Puzzle, Search, ShieldCheck, X,
} from 'lucide-react'
import { ApiError, demoGraph, mockMode, provider } from './services'
import type { CheckResult, GraphData, ScamReport, RiskLevel } from './types'
import PatternWaves from './components/PatternWaves.jsx'
import './landing-book.css'
import './App.css'

function SilkBackground() {
  return (
    <PatternWaves
      className="silk-background"
      preset="silk"
      color="#3791F0"
      backgroundColor="#120F17"
      fade="edges"
      interactive
      cursorSize={50}
      cursorStrength={0.6}
      pattern="dot"
      wave="silk"
      spacing={9}
      markSize={0.95}
      depth={0.95}
      light={0}
      shine={0.8}
      contrast={1.2}
      speed={0.35}
      scale={1}
      direction={20}
      opacity={1}
      fadeSize={0.5}
      characters=".:-=+*#%@"
      intro
    />
  )
}

const chapters = [
  { label: 'THE DIGITAL FIELD GUIDE', title: 'Every scam leaves a trace.', kicker: 'SCAMGRAPH PRESS / VOL. 01', copy: 'An interactive field guide to the clues that connect suspicious messages.' },
  { label: '01 / THE BAIT', title: 'It starts with one message.', kicker: '01 / THE BAIT', copy: 'An internship offer. A registration fee. A promise that feels too good to miss.' },
  { label: '02 / THE PATTERN', title: 'Different stories. Same clue.', kicker: '02 / THE PATTERN', copy: 'What if an event registration and a scholarship request were connected to the same payment ID?' },
  { label: '03 / THE REVEAL', title: 'Follow the evidence.', kicker: '03 / THE REVEAL', copy: 'ScamGraph brings reported clues together so you can see the bigger picture.' },
  { label: '04 / THE NEXT MOVE', title: 'Be the clue that changes the story.', kicker: '04 / THE NEXT MOVE', copy: 'Report suspicious messages anonymously. Help others recognise the pattern.' },
]

function Book() {
  const [page, setPage] = useState(0)
  const [turning, setTurning] = useState(false)
  const [turnDirection, setTurnDirection] = useState<'forwards' | 'backwards'>('forwards')
  const navigate = useNavigate()
  const busy = useRef(false)
  const turnTimer = useRef<number | undefined>(undefined)
  const move = (next: number) => {
    if (busy.current || next < 0 || next >= chapters.length || next === page) return
    if (page > 0 && next > 0 && Math.abs(next - page) === 1 && window.innerWidth > 650 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      busy.current = true
      setTurnDirection(next > page ? 'forwards' : 'backwards')
      setTurning(true)
      setPage(next)
      turnTimer.current = window.setTimeout(() => {
        setTurning(false)
        busy.current = false
      }, 760)
      return
    }
    setPage(next)
  }
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && /INPUT|TEXTAREA|SELECT|BUTTON/.test(event.target.tagName)) return
      if (event.key === 'ArrowRight') move(page + 1)
      if (event.key === 'ArrowLeft') move(page - 1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [page])
  useEffect(() => () => window.clearTimeout(turnTimer.current), [])
  const chapter = chapters[page]
  const previous = chapters[Math.max(1, page - 1)]
  return (
    <section className="bookroom" id="how-it-works">
      <div className="booktop"><span>SCAMGRAPH PRESS / VOL. 01</span><span>AN INTERACTIVE FIELD GUIDE</span></div>
      <div className="bookstage">
        <div className={`bookobject ${page > 0 ? 'open' : ''}`} aria-live="polite">
          <div className="bookpages">
            <section className={`spread peach ${page === 1 ? 'active' : ''}`} inert={page !== 1}>
              <div className="copy"><span className="chapter">01 / THE BAIT</span><h2>It starts with<br />one message.</h2><p>An internship offer. A registration fee. A promise that feels too good to miss.</p><span className="scrollhint">↓ KEEP READING</span></div>
              <div className="art"><div className="paper tilted"><small>INCOMING MESSAGE / EXAMPLE</small><h3>Congratulations!</h3><p>You've been selected for an internship. Pay ₹499 to confirm your position.</p><span className="under">demohr@upi</span><b className="stamp">LOOK CLOSER</b></div><div className="orbit" aria-hidden="true">₹</div></div>
            </section>
            <section className={`spread yellow ${page === 2 ? 'active' : ''}`} inert={page !== 2}>
              <div className="copy"><span className="chapter">02 / THE PATTERN</span><h2>Different stories.<br />Same clue.</h2><p>What if an event registration and a scholarship request were connected to the same payment ID?</p><span className="scrollhint">↓ LOOK FOR WHAT MATCHES</span></div>
              <div className="art papers"><div className="paper"><small>EVENT / EXAMPLE</small><h3>Reserve your seat.</h3><p>Pay ₹299 to register.</p><span className="under">demohr@upi</span></div><div className="paper"><small>PAYMENT / EXAMPLE</small><h3>Scholarship approved.</h3><p>Pay a processing fee.</p><span className="under">demohr@upi</span></div></div>
            </section>
            <section className={`spread blue ${page === 3 ? 'active' : ''}`} inert={page !== 3}>
              <div className="copy"><span className="chapter">03 / THE REVEAL</span><h2>Follow<br />the evidence.</h2><p>ScamGraph brings reported clues together so you can see the bigger picture.</p><span className="scrollhint">↓ KEEP SCROLLING TO CONNECT THE REPORTS</span></div>
              <div className="art"><svg viewBox="0 0 500 500" role="img" aria-label="Three reports connected by a shared payment identifier"><g fill="none" stroke="#092a3b" strokeWidth="5" strokeDasharray="8 8"><path d="M110 100L250 250 400 100M250 250V405" /></g><g fill="#fff8e8" stroke="#092a3b" strokeWidth="4"><rect x="35" y="55" width="150" height="90" rx="12" /><rect x="325" y="55" width="150" height="90" rx="12" /><rect x="175" y="360" width="150" height="90" rx="12" /></g><circle cx="250" cy="250" r="75" fill="#ffbf9c" stroke="#092a3b" strokeWidth="5" /><g textAnchor="middle" fill="#092a3b" fontSize="18" fontWeight="bold"><text x="110" y="107">Internship</text><text x="400" y="107">Event</text><text x="250" y="412">Payment</text><text x="250" y="247">Shared ID</text><text x="250" y="272">demohr@upi</text></g></svg></div>
            </section>
            <section className={`spread finalspread ${page === 4 ? 'active' : ''}`} inert={page !== 4}>
              <div className="copy"><span className="chapter">04 / THE NEXT MOVE</span><h2>Be the clue that changes the story.</h2><p>Report suspicious messages anonymously. Help others recognise the pattern.</p><button className="alt" onClick={() => navigate('/workspace/report')}>Report a scam ↗</button></div>
              <div className="art"><div className="stampart">3<br /><small>REPORTS</small><hr />1<br /><small>SUSPECTED CAMPAIGN</small></div><button className="alt" onClick={() => navigate('/workspace')}>Launch workspace ↗</button></div>
            </section>
            <div className="bookgutter" />
          </div>
          <div className="bookcover" id="bookcover" inert={page > 0}>
            <div className="coverface">
              <span className="coverlabel">SCAMGRAPH PRESENTS<br />THE DIGITAL FIELD GUIDE · 01</span>
              <h1 className="covertitle">Every scam<br />leaves a <i>trace.</i></h1>
              <svg className="coverart" viewBox="0 0 230 190" aria-hidden="true"><g stroke="#f5d561" strokeWidth="2" fill="none"><path d="M25 30Q160 30 115 100T205 160M200 20Q90 45 115 100T30 170" /><circle cx="115" cy="100" r="45" strokeDasharray="3 5" /></g><g fill="#ffbf9c"><circle cx="25" cy="30" r="9" /><circle cx="200" cy="20" r="9" /><circle cx="205" cy="160" r="9" /><circle cx="30" cy="170" r="9" /></g><circle cx="115" cy="100" r="18" fill="#f5d561" /><text x="115" y="106" textAnchor="middle" fontSize="20" fill="#092a3b">✳</text></svg>
              <button id="openbook" onClick={() => move(1)}>Open the book <ArrowRight size={16} /></button>
              <span className="coveredition">A GUIDE TO THE SCAMS WE DON'T SEE.</span>
            </div>
            <div className="coverback" />
          </div>
          <div id="turnsheet" className={turning ? `flipping ${turnDirection}` : ''} aria-hidden="true">
            <div className="sheetface">{previous?.title}</div><div className="sheetface back">{chapter.title}</div>
          </div>
        </div>
      </div>
      <div className="readingcontrols"><button id="prevbook" aria-label="Previous page" onClick={() => move(page - 1)} disabled={page === 0}>←</button><span id="bookpage">{page ? `${String(page).padStart(2, '0')} / 04` : 'COVER / 04'}</span><div className="readingbar"><i id="bookfill" style={{ width: `${page * 25}%` }} /></div><button id="nextbook" aria-label="Next page" onClick={() => move(page + 1)} disabled={page === 4}>→</button></div>
      <div className="bookchaptername">{chapter.label}</div>
      <div className="bookjump" aria-label="Jump to chapter">{chapters.map((item, index) => <button key={item.label} aria-current={page === index} onClick={() => move(index)}>{['Cover', '01 · Bait', '02 · Pattern', '03 · Reveal', '04 · Next move'][index]}</button>)}</div>
      <div className="bookbottom"><span>TURN THE PAGE WITH THE ARROWS OR CHOOSE A CHAPTER</span><span>↓ SCROLL FOR THE INVESTIGATION</span></div>
    </section>
  )
}

function ScrollStory() {
  const [progress, setProgress] = useState(0)
  const sectionRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const update = () => {
      const section = sectionRef.current
      if (!section) return
      const next = (window.matchMedia('(prefers-reduced-motion: reduce)').matches || window.innerWidth <= 760)
        ? 1
        : Math.max(0, Math.min(1, -section.getBoundingClientRect().top / Math.max(1, section.offsetHeight - window.innerHeight)))
      setProgress(next)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  const stage = progress < 0.09 ? 0 : progress < 0.24 ? 1 : progress < 0.39 ? 2 : progress < 0.54 ? 3 : progress < 0.69 ? 4 : progress < 0.85 ? 5 : 6
  const status = ['Scroll to uncover the shared evidence.', 'A suspicious internship offer.', 'A seemingly unrelated event.', 'A third payment request.', 'The same payment ID appears in all three.', 'Shared evidence connects the reports.', 'One suspected campaign — not a confirmed identity.'][stage]
  return (
    <section className="scroll-story" id="story" ref={sectionRef}>
      <div className="sticky story-stage">
        <span className="eyebrow">THE CONNECTION / 01 — 06 · INVENTED EXAMPLE</span>
        <h2>Three messages. One network.</h2>
        <p id="storyStatus" aria-live="polite">{status}</p>
        <div className={`storycards ${stage >= 4 ? 'highlight' : ''}`}>
          <article className={`panel storycard ${stage >= 1 ? 'visible' : ''}`}><small>REPORT 01 / INTERNSHIP</small><h3>You're selected!</h3><p>Pay a fee to confirm your internship.</p><code>demohr@upi</code></article>
          <article className={`panel storycard ${stage >= 2 ? 'visible' : ''}`}><small>REPORT 02 / EVENT</small><h3>Reserve your seat.</h3><p>Pay a fee to register for the event.</p><code>demohr@upi</code></article>
          <article className={`panel storycard ${stage >= 3 ? 'visible' : ''}`}><small>REPORT 03 / SCHOLARSHIP</small><h3>Scholarship approved.</h3><p>Pay a processing fee to receive it.</p><code>demohr@upi</code></article>
        </div>
        <svg className={`storylines ${stage >= 5 ? 'draw' : ''}`} viewBox="0 0 900 100" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M150 0 Q150 90 450 98" /><path pathLength="1" d="M450 0 V98" /><path pathLength="1" d="M750 0 Q750 90 450 98" /></svg>
        <div id="shared" className={`shared ${stage >= 5 ? 'visible' : ''}`}>SHARED PAYMENT ID · demohr@upi</div>
        <h3 id="reveal" className={stage >= 6 ? 'visible' : ''}>3 reports. 1 suspected campaign.</h3>
        <div className="progress"><i style={{ width: `${progress * 100}%` }} /></div>
      </div>
    </section>
  )
}

function Landing() {
  const [navOpen, setNavOpen] = useState(false)
  return (
    <div className="landing" id="home">
      <SilkBackground />
      <header className="landing-nav">
        <Link className="brand" to="/"><span className="brand-mark"><ShieldCheck size={20} /></span><b>ScamGraph</b></Link>
        <nav className={navOpen ? 'nav-open' : ''}>
          <Link to="/">Home</Link>
          <a href="#story" onClick={() => setNavOpen(false)}>How it works</a>
          <Link to="/workspace/network" onClick={() => setNavOpen(false)}>Explore network</Link>
          <Link to="/workspace/report" onClick={() => setNavOpen(false)}>Report a scam</Link>
          <Link to="/workspace/extension" onClick={() => setNavOpen(false)}>Browser extension</Link>
        </nav>
        <button className="landing-menu" aria-label="Toggle navigation" aria-expanded={navOpen} onClick={() => setNavOpen(!navOpen)}>{navOpen ? <X size={18} /> : <Menu size={18} />}</button>
        <Link className="nav-launch" to="/workspace">Launch workspace</Link>
      </header>
      <main>
        <Book />
        <ScrollStory />
        <section className="landing-section process" id="process">
          <div className="section-heading"><span>HOW IT WORKS</span><h2>From isolated clue to shared context.</h2></div>
          <div className="process-grid">
            {[['01', 'Report', 'Share suspicious messages, links or payment requests anonymously.'], ['02', 'Detect', 'Extract evidence and produce explainable risk context.'], ['03', 'Connect', 'Link reports that share relevant indicators.'], ['04', 'Protect', 'Use campaign context to make safer decisions.']].map(([num, title, copy]) =>
              <article key={title}><b>{num}</b><h3>{title}</h3><p>{copy}</p></article>)}
          </div>
        </section>
        <section className="landing-section network-preview">
          <div>
            <span>INVESTIGATION NETWORK</span>
            <h2>See the evidence, not just the warning.</h2>
            <p>Explore shared phone numbers, emails, URLs and payment identifiers across reports.</p>
            <Link className="primary-cta" to="/workspace/network">Open network <ArrowRight size={18} /></Link>
          </div>
          <MiniGraph data={demoGraph} />
        </section>
        <section className="landing-section extension-preview">
          <div className="extension-card"><Puzzle size={34} /><b>ScamGraph</b><small>Controlled demo check</small><strong>demo fake website</strong><span>Dangerous · 82</span></div>
          <div><span>BROWSER PROTECTION</span><h2>Check a website before it becomes a problem.</h2><p>Install the unpacked extension locally and test it against controlled fictional websites.</p><Link className="text-cta" to="/workspace/extension">Extension setup <ChevronRight size={18} /></Link></div>
        </section>
        <section className="final-cta"><span>JOIN THE COMMUNITY DEFENCE</span><h2>One report can reveal the pattern.</h2><Link className="gold-button" to="/workspace/report">Submit a clue <ArrowRight size={16} /></Link></section>
      </main>
      <footer><div className="brand"><span className="brand-mark"><ShieldCheck size={20} /></span><b>ScamGraph</b></div><p>Community-powered scam investigation · Demo experience</p></footer>
    </div>
  )
}

function MiniGraph({ data = demoGraph }: { data?: GraphData }) {
  const nodes = data.nodes.slice(0, 5)
  const hub = nodes.find((node) => node.type === 'payment') ?? nodes[0]
  const positioned = nodes.map((node) => {
    if (node.id === hub?.id) return { ...node, x: 260, y: 165 }
    const others = nodes.filter((item) => item.id !== hub?.id)
    const index = others.findIndex((item) => item.id === node.id)
    const angle = (2 * Math.PI * index) / Math.max(others.length, 1) - Math.PI / 2
    return { ...node, x: 260 + Math.cos(angle) * 160, y: 165 + Math.sin(angle) * 110 }
  })
  const positions = Object.fromEntries(positioned.map((node) => [node.id, node]))
  return (
    <div className="mini-graph">
      <svg viewBox="0 0 520 330" role="img" aria-label={mockMode ? 'Illustrative mock scam network' : 'Backend investigation graph'}>
        <g className="mini-edge">{data.edges.map((edge) => {
          const a = positions[edge.source]
          const b = positions[edge.target]
          return a && b ? <line key={`${edge.source}-${edge.target}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y}><title>{edge.reason}</title></line> : null
        })}</g>
        {positioned.map((node) => <g key={node.id}><circle cx={node.x} cy={node.y} r={node.type === 'payment' ? 39 : 27} /><text x={node.x} y={node.y + 4} textAnchor="middle">{node.label.length > 17 ? `${node.label.slice(0, 14)}…` : node.label}</text></g>)}
      </svg>
    </div>
  )
}

function NetworkSnapshot() {
  const [data, setData] = useState<GraphData | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    provider.getGraph().then((result) => {
      if (active) setData(result)
    }).catch((reason: unknown) => {
      if (active) setError(errorText(reason))
    })
    return () => { active = false }
  }, [])
  if (error) return <p className="graph-message" role="alert">Could not load graph preview: {error}</p>
  return data ? <MiniGraph data={data} /> : <p className="graph-message" role="status">Loading graph preview…</p>
}

const navItems = [
  ['/workspace', LayoutDashboard, 'Overview'],
  ['/workspace/report', Plus, 'New report'],
  ['/workspace/network', Network, 'Network'],
  ['/workspace/campaigns', BarChart3, 'Campaigns'],
  ['/workspace/reports', Search, 'All reports'],
  ['/workspace/extension', Puzzle, 'Extension'],
]

function WorkspaceLayout() {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  return (
    <div className="workspace" id="workspace">
      <aside id="workspace-navigation" className={open ? 'sidebar open' : 'sidebar'}>
        <Link className="workspace-brand" to="/"><ShieldCheck size={23} /><b>ScamGraph</b></Link>
        <nav>
          {navItems.map(([path, Icon, label]) => {
            const route = String(path)
            const active = location.pathname === route ||
              (route === '/workspace/report' && location.pathname.startsWith('/workspace/analysis/')) ||
              (route !== '/workspace' && route !== '/workspace/report' && location.pathname.startsWith(`${route}/`))
            return <Link key={route} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined} to={route} onClick={() => setOpen(false)}><Icon size={18} /><span>{label as string}</span></Link>
          })}
        </nav>
        <Link className="return-link" to="/"><ArrowLeft size={16} /> Back to landing</Link>
      </aside>
      {open && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setOpen(false)} />}
      <button className="mobile-menu" aria-label="Toggle navigation" aria-expanded={open} aria-controls="workspace-navigation" onClick={() => setOpen(!open)}>{open ? <X /> : <BookOpen />}</button>
      <main className="workspace-main">
        <div className="mock-banner">{mockMode ? 'Mock mode · Illustrative demo data' : `Live API · ${import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'}`}</div>
        <Routes>
          <Route index element={<Dashboard />} />
          <Route path="report" element={<ReportForm />} />
          <Route path="analysis/:id" element={<Analysis />} />
          <Route path="network" element={<NetworkExplorer />} />
          <Route path="campaigns" element={<CampaignList />} />
          <Route path="campaigns/:id" element={<CampaignDetail />} />
          <Route path="reports" element={<ReportsArchive />} />
          <Route path="reports/:id" element={<ReportDetail />} />
          <Route path="extension" element={<ExtensionPage />} />
          <Route path="*" element={<Navigate to="/workspace" replace />} />
        </Routes>
      </main>
    </div>
  )
}

function PageHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return <header className="page-header"><div><span>INVESTIGATION WORKSPACE</span><h1>{title}</h1></div><p>{subtitle}</p></header>
}

function RiskBadge({ level }: { level: RiskLevel }) {
  return <span className={`risk-badge ${level}`}>{level === 'low' ? 'Low' : level === 'suspicious' ? 'Suspicious' : 'Dangerous'}</span>
}

function errorText(error: unknown) {
  if (error instanceof ApiError) return `${error.message} (${error.code})`
  return error instanceof Error ? error.message : 'An unexpected error occurred.'
}

function useReports() {
  const [reports, setReports] = useState<ScamReport[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    provider.listReports().then((items) => {
      if (active) setReports(items)
    }).catch((reason: unknown) => {
      if (active) setError(errorText(reason))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])
  return { reports, loading, error }
}

function useCampaigns() {
  const [campaigns, setCampaigns] = useState<Awaited<ReturnType<typeof provider.listCampaigns>>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    provider.listCampaigns().then((items) => {
      if (active) setCampaigns(items)
    }).catch((reason: unknown) => {
      if (active) setError(errorText(reason))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])
  return { campaigns, loading, error }
}

function Dashboard() {
  const { reports, loading, error } = useReports()
  const { campaigns, loading: campaignsLoading, error: campaignError } = useCampaigns()
  const navigate = useNavigate()
  const pageError = error || campaignError
  return (
    <>
      <PageHeader title="Good morning, investigator." subtitle="Here is the latest evidence context." />
      {pageError && <div className="form-error" role="alert">Could not load live dashboard data: {pageError}</div>}
      <div className="stat-grid">
        <article><span><Flag size={18} /> Total reports</span><strong>{loading ? '…' : error ? '—' : reports.length}</strong><small>{mockMode ? 'Illustrative mock reports' : 'Reports returned by backend'}</small></article>
        <article><span><Network size={18} /> Suspected campaigns</span><strong>{campaignsLoading ? '…' : campaignError ? '—' : campaigns.length}</strong><small>Suspected relationships, not identity proof</small></article>
        <article><span><CircleAlert size={18} /> High-risk reports</span><strong>{loading ? '…' : error ? '—' : reports.filter((report) => report.risk.level === 'dangerous').length}</strong><small>Risk context, not certainty</small></article>
      </div>
      <div className="dashboard-grid">
        <section className="panel network-panel"><div className="panel-heading"><div><span>NETWORK SNAPSHOT</span><h2>Shared payment evidence</h2></div><button onClick={() => navigate('/workspace/network')}>Open network <ArrowRight size={16} /></button></div><NetworkSnapshot /></section>
        <section className="panel"><div className="panel-heading"><div><span>RECENT CLUES</span><h2>Latest reports</h2></div></div>
          {loading ? <p role="status">Loading recent reports…</p> : error ? <p role="alert">Reports unavailable.</p> : reports.length ? <div className="recent-list">{reports.slice(0, 3).map((report) => <button key={report.id} onClick={() => navigate(`/workspace/reports/${report.id}`)}><div><b>{report.category}</b><small>{report.id} · {new Date(report.created_at).toLocaleDateString()}</small><span className="recent-report-text">{report.text}</span></div><RiskBadge level={report.risk.level} /></button>)}</div> : <p>No reports have been submitted yet.</p>}
        </section>
      </div>
      <button className="quick-report" onClick={() => navigate('/workspace/report')}><Plus size={20} /> Submit a new clue</button>
    </>
  )
}

function ReportForm() {
  const [category, setCategory] = useState<ScamReport['category']>('internship')
  const [text, setText] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [stage, setStage] = useState('Extracting evidence…')
  const navigate = useNavigate()
  const categories: ScamReport['category'][] = ['internship', 'phishing', 'rental', 'payment', 'event', 'other']
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!text.trim()) { setError('Describe the suspicious message before submitting.'); return }
    setError('')
    setSubmitting(true)
    setStage('Extracting evidence…')
    window.setTimeout(() => setStage('Finding connections…'), 300)
    try {
      const report = await provider.submitReport({ category, text: text.trim(), url: url.trim() || undefined })
      navigate(`/workspace/analysis/${encodeURIComponent(report.id)}`, { state: { report } })
    } catch (reason: unknown) {
      setError(`Submission failed: ${errorText(reason)} Your text has been preserved.`)
    } finally {
      setSubmitting(false)
    }
  }
  return (
    <>
      <PageHeader title="Submit a clue." subtitle="Share only the details you are comfortable reporting anonymously." />
      <form className="report-form" onSubmit={handleSubmit}>
        <div className="form-card">
          <span className="form-step">01 · CATEGORY</span>
          <h2>What kind of message did you receive?</h2>
          <div className="category-grid">{categories.map((item) => <button type="button" key={item} className={category === item ? 'selected' : ''} onClick={() => setCategory(item)}>{item === 'rental' && <House size={16} aria-hidden="true" />}{item}</button>)}</div>
        </div>
        <div className="form-card">
          <span className="form-step">02 · THE CLUE</span>
          <h2>Paste the suspicious message</h2>
          <textarea value={text} onChange={(event) => setText(event.target.value)} maxLength={2000} placeholder="Example: Pay a registration fee to confirm your internship…" />
          <div className="field-footer">{mockMode && <button type="button" onClick={() => setText('Your internship is confirmed. Pay a registration fee to demohr@upi.')}>Use demo message</button>}<span>{text.length} / 2000</span></div>
          <label>Optional URL<input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.example" /></label>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="submit-report" type="submit" disabled={submitting}>{submitting ? stage : <>Submit report <ArrowRight size={18} /></>}</button>
        </div>
        <aside className="privacy-card"><ShieldCheck size={28} /><h3>Your privacy matters</h3><p>{mockMode ? 'Mock submissions are kept in memory only for this browser session.' : 'Your report is sent to the configured ScamGraph backend.'} Do not include passwords, account numbers or private personal information.</p></aside>
      </form>
    </>
  )
}

function Analysis() {
  const { id } = useParams()
  const location = useLocation()
  const stateReport = (location.state as { report?: ScamReport } | null)?.report
  const [data, setData] = useState<ScamReport | undefined>(stateReport)
  const [loading, setLoading] = useState(!stateReport)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    if (stateReport) {
      setData(stateReport)
      setLoading(false)
      return () => { active = false }
    }
    if (!id) {
      setLoading(false)
      return () => { active = false }
    }
    provider.getReport(id).then((report) => {
      if (active) setData(report)
    }).catch((reason: unknown) => {
      if (active) setError(errorText(reason))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [id, stateReport])
  if (loading) return <p role="status">Loading analysis…</p>
  if (error) return <div className="form-error" role="alert">Could not load analysis: {error}</div>
  if (!data) return <div className="empty-state"><CircleAlert /><h2>Report not found</h2><Link to="/workspace/report">Submit another clue</Link></div>
  return (
    <>
      <PageHeader title="Analysis result." subtitle={`Report ${data.id}`} />
      <div className="analysis-grid">
        <section className="score-card">
          <span>RISK CONTEXT</span>
          <div className="score-ring" style={{ '--score': `${data.risk.score * 3.6}deg` } as CSSProperties}><strong>{data.risk.score}</strong><small>/ 100</small></div>
          <RiskBadge level={data.risk.level} />
        </section>
        <section className="panel reasons-panel"><span>WHY THIS REPORT NEEDS ATTENTION</span><h2>Explainable indicators</h2><div className="reason-list">{data.risk.reasons.map((reason) => <article key={reason}><ShieldCheck size={18} /><p>{reason}</p></article>)}</div></section>
      </div>
      <section className="panel evidence-panel"><span>EXTRACTED EVIDENCE</span><h2>Indicators found in the submitted text</h2><div className="indicator-grid">
        {(Object.entries(data.indicators) as [string, string[]][]).map(([key, values]) => <article key={key}><b>{key.replace('_', ' ')}</b>{values.length ? values.map((value) => <code key={value}>{value}</code>) : <small>None detected</small>}</article>)}
      </div></section>
      <div className="result-actions"><Link className="outline-button" to={`/workspace/reports/${data.id}`}>View report details</Link>{data.campaign_id && <Link className="submit-report" to={`/workspace/campaigns/${data.campaign_id}`}>View suspected campaign <ArrowRight size={16} /></Link>}</div>
    </>
  )
}

function NetworkExplorer() {
  const [graphData, setGraphData] = useState<GraphData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState('')
  const [selectedReason, setSelectedReason] = useState('')
  const [filter, setFilter] = useState('all')
  useEffect(() => {
    let active = true
    provider.getGraph().then((data) => {
      if (!active) return
      setGraphData(data)
      setSelected(data.nodes[0]?.id ?? '')
    }).catch((reason: unknown) => {
      if (active) setError(errorText(reason))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])
  const allNodes = graphData?.nodes ?? []
  const nodeTypeById = new Map(allNodes.map((node) => [node.id, node.type]))
  const selectedCampaign = graphData?.campaigns.find((campaign) => campaign.id === filter)
  let visibleIds = new Set(allNodes.map((node) => node.id))
  if (filter === 'payment') {
    const paymentEdges = (graphData?.edges ?? []).filter((edge) => /payment id(?:entifier)?/i.test(edge.reason)
      || nodeTypeById.get(edge.source) === 'payment'
      || nodeTypeById.get(edge.target) === 'payment')
    visibleIds = new Set(allNodes.filter((node) => node.type === 'payment').map((node) => node.id))
    paymentEdges.forEach((edge) => {
      visibleIds.add(edge.source)
      visibleIds.add(edge.target)
    })
  } else if (selectedCampaign) {
    const memberIds = new Set(selectedCampaign.report_ids)
    visibleIds = new Set(memberIds)
    for (const { source, target } of graphData?.edges ?? []) {
      if (memberIds.has(source) && nodeTypeById.get(target) !== 'report') visibleIds.add(target)
      if (memberIds.has(target) && nodeTypeById.get(source) !== 'report') visibleIds.add(source)
    }
  }
  const nodes = allNodes.filter((node) => visibleIds.has(node.id))
  const edges = (graphData?.edges ?? []).filter((edge) => visibleIds.has(edge.source) && visibleIds.has(edge.target))
  const nodeById = Object.fromEntries(allNodes.map((node) => [node.id, node]))
  const graphColumns = Math.max(1, Math.ceil(Math.sqrt(nodes.length)))
  const graphRows = Math.ceil(nodes.length / graphColumns)
  const graphWidth = Math.max(700, graphColumns * 150 + 80)
  const graphHeight = Math.max(410, graphRows * 112 + 80)
  const positioned = nodes.map((node, index) => {
    return {
      ...node,
      x: 70 + (index % graphColumns) * 150,
      y: 65 + Math.floor(index / graphColumns) * 112,
    }
  })
  const wrapNodeLabel = (label: string) => {
    const chunks = label.trim().split(/\s+/).flatMap((word) => word.match(/.{1,10}/g) ?? [word])
    const lines: string[] = []
    for (const chunk of chunks) {
      const last = lines[lines.length - 1]
      if (last && last.length + chunk.length + 1 <= 10) lines[lines.length - 1] = `${last} ${chunk}`
      else lines.push(chunk)
    }
    if (lines.length > 3) {
      lines.length = 3
      lines[2] = `${lines[2].slice(0, 9)}…`
    }
    return lines.length ? lines : ['Evidence']
  }
  const positionById = Object.fromEntries(positioned.map((node) => [node.id, node]))
  const selectedEdge = graphData?.edges.find((edge) => edge.reason === selectedReason) ?? graphData?.edges.find((edge) => edge.source === selected || edge.target === selected)
  return (
    <>
      <PageHeader title="Evidence network." subtitle={mockMode ? 'Illustrative mock graph; shared evidence does not establish a common identity.' : 'Backend-provided graph evidence.'} />
      <div className="network-toolbar"><label><Filter size={16} /><span>Filter</span><select value={filter} onChange={(event: ChangeEvent<HTMLSelectElement>) => { setFilter(event.target.value); setSelected(''); setSelectedReason('') }} aria-label="Filter graph"><option value="all">All evidence</option><option value="payment">Payment IDs</option>{graphData?.campaigns.map((campaign) => <option key={campaign.id} value={campaign.id}>{campaign.label}</option>)}</select></label><button onClick={() => { setFilter('all'); setSelected(allNodes[0]?.id ?? ''); setSelectedReason('') }}>Reset selection</button></div>
      <div className="network-layout">
        <section className="graph-canvas">
          {loading ? <p className="graph-message" role="status">Loading graph evidence…</p> : error ? <p className="graph-message" role="alert">Could not load graph: {error}</p> : !nodes.length ? <p className="graph-message">No graph evidence is available.</p> : <div className="graph-svg-scroll"><svg width={graphWidth} height={graphHeight} viewBox={`0 0 ${graphWidth} ${graphHeight}`} role="img" aria-label="ScamGraph evidence network">
            {edges.map((edge) => { const a = positionById[edge.source]; const b = positionById[edge.target]; if (!a || !b) return null; return <line key={`${edge.source}-${edge.target}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} onClick={() => { setSelected(edge.source); setSelectedReason(edge.reason) }} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { setSelected(edge.source); setSelectedReason(edge.reason) } }} tabIndex={0} role="button" aria-label={`Connection: ${edge.reason}`} className={selectedEdge?.reason === edge.reason ? 'selected-edge' : ''} /> })}
            {positioned.map((node) => {
              const labelLines = wrapNodeLabel(node.label)
              return <g key={node.id} className={`graph-node ${node.type} ${selected === node.id ? 'selected' : ''}`} onClick={() => { setSelected(node.id); setSelectedReason('') }} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { setSelected(node.id); setSelectedReason('') } }} tabIndex={0} role="button" aria-label={node.label}><title>{node.label}</title><circle cx={node.x} cy={node.y} r={node.type === 'payment' ? 55 : 38} /><text x={node.x} y={node.y + 4} textAnchor="middle">{labelLines.map((line, index) => <tspan key={`${node.id}-${index}`} x={node.x} dy={index === 0 ? -(labelLines.length - 1) * 7 : 14}>{line}</tspan>)}</text></g>
            })}
          </svg></div>}
          <div className="graph-legend"><span><i className="report-dot" /> Report node</span><span><i className="payment-dot" /> Other evidence node</span><span><i className="connection-dot" /> Connection</span></div>
        </section>
        <aside className="inspector"><span>EVIDENCE INSPECTOR</span><h2>{nodeById[selected]?.label ?? 'Select evidence'}</h2>{selectedEdge ? <><b>Connection reason</b><p>{selectedEdge.reason}</p></> : <p>{selected ? `Evidence type: ${nodeById[selected]?.type ?? 'unknown'}` : 'Select a node or edge to inspect available evidence.'}</p>}{graphData?.campaigns[0] && <Link to={`/workspace/campaigns/${graphData.campaigns[0].id}`}>View {graphData.campaigns[0].id} campaign <ChevronRight size={15} /></Link>}</aside>
      </div>
    </>
  )
}

function CampaignList() {
  const { campaigns, loading, error } = useCampaigns()
  return (
    <>
      <PageHeader title="Suspected campaigns." subtitle={mockMode ? 'Illustrative relationships are not proof of a shared identity.' : 'Campaign data returned by the backend.'} />
      {error && <div className="form-error" role="alert">Could not load campaigns: {error}</div>}
      {loading ? <p role="status">Loading campaigns…</p> : error ? null : campaigns.length ? <div className="campaign-grid">{campaigns.map((campaign) => <Link key={campaign.id} className="campaign-card" to={`/workspace/campaigns/${campaign.id}`}><span>{campaign.id.toUpperCase()}</span><h2>{campaign.label}</h2><p>{campaign.report_count} associated reports</p><b>Open investigation <ArrowRight size={16} /></b></Link>)}</div> : <div className="empty-state"><Network /><h2>No campaigns available</h2></div>}
    </>
  )
}

function CampaignDetail() {
  const { id } = useParams()
  const { campaigns, loading: campaignsLoading, error: campaignsError } = useCampaigns()
  const { reports, loading: reportsLoading, error: reportsError } = useReports()
  const campaign = campaigns.find((item) => item.id === id)
  if (campaignsLoading || reportsLoading) return <p role="status">Loading campaign details…</p>
  if (campaignsError || reportsError) return <div className="form-error" role="alert">Could not load campaign details: {campaignsError || reportsError}</div>
  if (!campaign) return <div className="empty-state"><h2>Campaign not found</h2><Link to="/workspace/campaigns">Back to campaigns</Link></div>
  const reportsById = new Map(reports.map((report) => [report.id, report]))
  const campaignReportIds = campaign.report_ids
  return (
    <>
      <PageHeader title={campaign.label} subtitle={`${campaign.id} · Suspected campaign context`} />
      <section className="campaign-detail-grid">
        <div className="panel"><span>CAMPAIGN MEMBERSHIP</span><h2>{campaign.report_count} reports</h2><p>Membership is provided by the campaign response.</p></div>
        <div className="panel"><span>REPORT IDS</span><h2>{campaignReportIds.length} IDs supplied</h2><p>Only report IDs returned by the API are shown as members.</p></div>
      </section>
      <section className="panel related-reports"><span>ASSOCIATED REPORTS</span><h2>{campaign.report_count} reports</h2>{campaignReportIds.map((reportId) => {
        const report = reportsById.get(reportId)
        return <Link key={reportId} to={`/workspace/reports/${reportId}`}><div><b>{report?.category ?? 'Associated report'}</b><small>{reportId}</small></div>{report && <RiskBadge level={report.risk.level} />}<ChevronRight size={16} /></Link>
      })}{campaignReportIds.length === 0 && <p>No report IDs were returned for this campaign.</p>}</section>
      <Link className="submit-report" to="/workspace/network">Explore in network <ArrowRight size={16} /></Link>
    </>
  )
}

function ReportsArchive() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [risk, setRisk] = useState('all')
  const { reports: allReports, loading, error } = useReports()
  const reports = useMemo(() => allReports.filter((report) => {
    const matchesQuery = report.text.toLowerCase().includes(query.toLowerCase()) || report.id.toLowerCase().includes(query.toLowerCase())
    const matchesCategory = category === 'all' || report.category === category
    const matchesRisk = risk === 'all' || report.risk.level === risk
    return matchesQuery && matchesCategory && matchesRisk
  }), [allReports, query, category, risk])
  return (
    <>
      <PageHeader title="All reports." subtitle="Search and filter the submitted clue archive." />
      {error && <div className="form-error" role="alert">Could not load reports: {error}</div>}
      <div className="archive-tools"><label><Search size={16} /><input aria-label="Search reports or identifiers" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search reports or identifiers" /></label><select aria-label="Filter by category" value={category} onChange={(event: ChangeEvent<HTMLSelectElement>) => setCategory(event.target.value)}><option value="all">All categories</option><option value="internship">Internship</option><option value="phishing">Phishing</option><option value="rental">Rental</option><option value="payment">Payment</option><option value="event">Event</option><option value="other">Other</option></select><select aria-label="Filter by risk" value={risk} onChange={(event: ChangeEvent<HTMLSelectElement>) => setRisk(event.target.value)}><option value="all">All risk levels</option><option value="low">Low</option><option value="suspicious">Suspicious</option><option value="dangerous">Dangerous</option></select>{(query || category !== 'all' || risk !== 'all') && <button onClick={() => { setQuery(''); setCategory('all'); setRisk('all') }}>Clear</button>}</div>
      <div className="reports-table-scroll"><table className="reports-table"><thead><tr><th scope="col">Report</th><th scope="col">Category</th><th scope="col">Risk</th><th scope="col">Campaign</th><th scope="col">Date</th></tr></thead><tbody>{loading ? <tr><td colSpan={5} role="status">Loading reports…</td></tr> : reports.map((report) => <tr key={report.id}><td><Link to={`/workspace/reports/${report.id}`}>{report.id}</Link><small>{report.text}</small></td><td>{report.category}</td><td><RiskBadge level={report.risk.level} /></td><td>{report.campaign_id ?? 'Unlinked'}</td><td>{new Date(report.created_at).toLocaleDateString()}</td></tr>)}{!loading && !error && reports.length === 0 && <tr><td colSpan={5}><div className="empty-state"><Search /><h2>No reports match these filters</h2><p>Try clearing a category or risk filter.</p></div></td></tr>}</tbody></table></div>
    </>
  )
}

function ReportDetail() {
  const { id } = useParams()
  const [report, setReport] = useState<ScamReport | undefined>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    if (!id) {
      setLoading(false)
      return
    }
    provider.getReport(id).then((result) => {
      if (active) setReport(result)
    }).catch((reason: unknown) => {
      if (active) setError(errorText(reason))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [id])
  if (loading) return <p role="status">Loading report…</p>
  if (error) return <div className="form-error" role="alert">Could not load report: {error}</div>
  if (!report) return <div className="empty-state"><h2>Report not found</h2><Link to="/workspace/reports">Back to archive</Link></div>
  return (
    <>
      <PageHeader title={`Report ${report.id}`} subtitle={`${report.category} · ${new Date(report.created_at).toLocaleString()}`} />
      <div className="detail-grid">
        <section className="panel"><span>ORIGINAL SUBMITTED MESSAGE</span><h2>Sanitised text</h2><blockquote>{report.text}</blockquote><RiskBadge level={report.risk.level} /></section>
        <section className="score-card"><span>RISK CONTEXT</span><div className="score-ring" style={{ '--score': `${report.risk.score * 3.6}deg` } as CSSProperties}><strong>{report.risk.score}</strong><small>/ 100</small></div></section>
      </div>
      <section className="panel evidence-panel"><span>EXTRACTED INDICATORS</span><h2>Evidence available</h2><div className="indicator-grid">{(Object.entries(report.indicators) as [string, string[]][]).map(([key, values]) => <article key={key}><b>{key.replace('_', ' ')}</b>{values.length ? values.map((value) => <code key={value}>{value}</code>) : <small>None detected</small>}</article>)}</div></section>
      <section className="panel reasons-panel"><span>RISK REASONS</span>{report.risk.reasons.map((reason) => <p key={reason}>• {reason}</p>)}</section>
      <div className="result-actions"><Link className="outline-button" to="/workspace/network">Explore in network</Link>{report.campaign_id && <Link className="submit-report" to={`/workspace/campaigns/${report.campaign_id}`}>View campaign <ArrowRight size={16} /></Link>}</div>
    </>
  )
}

function ExtensionPage() {
  const [url, setUrl] = useState('https://controlled.fake-demo.example')
  const [status, setStatus] = useState<CheckResult | null>(null)
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')
  const check = async () => {
    setError('')
    setChecking(true)
    try {
      const parsed = new URL(url)
      if (parsed.protocol !== 'https:' || parsed.hostname !== 'controlled.fake-demo.example' || parsed.username || parsed.password) {
        throw new Error('Checks are limited to the approved controlled demo URL.')
      }
      setStatus(await provider.checkUrl(url))
    } catch (reason) {
      setError(errorText(reason))
    } finally {
      setChecking(false)
    }
  }
  return (
    <>
      <PageHeader title="Browser extension." subtitle={`Local unpacked extension demonstration · ${mockMode ? 'Mock check service' : 'Live API'}`} />
      <div className="extension-grid">
        <section className="panel"><span>TEST A CONTROLLED URL</span><h2>Extension status preview</h2><label>Website URL<input type="url" value={url} onChange={(event) => setUrl(event.target.value)} /></label><button className="submit-report" onClick={check} disabled={checking}>{checking ? 'Checking…' : 'Check website'}</button>{error && <p role="alert" className="form-error">{error}</p>}{status && <div className={`check-result ${status.level}`}><strong>{status.known ? 'Previously reported website' : 'Previously unseen website · structural assessment'}</strong><RiskBadge level={status.level} /><strong>{status.score} / 100</strong>{status.reasons.map((reason) => <p key={reason}>{reason}</p>)}</div>}<p>Only the approved controlled demo URL is checked. A low result is not a guarantee of safety.</p></section>
        <section className="panel"><span>LOCAL INSTALLATION</span><h2>Chrome unpacked extension</h2><ol><li>Configure the API and frontend origins in <code>extension/config.js</code>.</li><li>Open <code>chrome://extensions</code>.</li><li>Enable Developer mode.</li><li>Choose “Load unpacked” and select the repository's <code>extension</code> folder.</li><li>From the repository root, run <code>node demo_extension/server.mjs</code>.</li><li>Open <a href="http://127.0.0.1:4174/" target="_blank" rel="noreferrer">the local fixture website</a> and click the ScamGraph toolbar icon.</li></ol><p>The local site uses labelled fictional assessments. Suspicious and dangerous warnings appear in the toolbar popup.</p></section>
      </div>
    </>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/workspace/*" element={<WorkspaceLayout />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
