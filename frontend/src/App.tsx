import { useEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, BarChart3, BookOpen, ChevronRight,
  CircleAlert, Filter, Flag, LayoutDashboard, Network, Plus,
  House, Menu, Puzzle, Search, ShieldCheck, X,
} from 'lucide-react'
import { ApiError, demoGraph, mockMode, provider } from './services'
import type { CheckResult, GraphData, ScamReport, RiskLevel } from './types'
import { networkLayout } from './network-layout'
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
  const [turn, setTurn] = useState<{ from: number; to: number } | null>(null)
  const [opening, setOpening] = useState(false)
  const navigate = useNavigate()
  const busy = useRef(false)
  const move = (next: number) => {
    if (busy.current || next < 0 || next >= chapters.length || next === page) return
    const canAnimate = window.matchMedia('(min-width: 651px) and (prefers-reduced-motion: no-preference)').matches
      && document.fonts.status === 'loaded'
    if (canAnimate && page === 0) {
      busy.current = true
      setOpening(true)
    } else if (canAnimate && next > 0 && Math.abs(next - page) === 1) {
      busy.current = true
      setTurn({ from: page, to: next })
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
  const chapter = chapters[page]
  const backwards = Boolean(turn && turn.from > turn.to)
  const spreads = [
    <>
              <div className="copy" data-folio="01 A"><span className="chapter">01 / THE BAIT</span><h2>It starts with<br />one message.</h2><p>An internship offer. A registration fee. A promise that feels too good to miss.</p><span className="scrollhint">↓ KEEP READING</span></div>
              <div data-folio="01 B" className="art"><div className="paper tilted"><small>INCOMING MESSAGE / EXAMPLE</small><h3>Congratulations!</h3><p>You've been selected for an internship. Pay ₹499 to confirm your position.</p><span className="under">demohr@upi</span><b className="stamp">LOOK CLOSER</b></div><div className="orbit" aria-hidden="true">₹</div></div>
    </>,
    <>
              <div className="copy" data-folio="02 A"><span className="chapter">02 / THE PATTERN</span><h2>Different stories.<br />Same clue.</h2><p>What if an event registration and a scholarship request were connected to the same payment ID?</p><span className="scrollhint">↓ LOOK FOR WHAT MATCHES</span></div>
              <div data-folio="02 B" className="art papers"><div className="paper"><small>EVENT / EXAMPLE</small><h3>Reserve your seat.</h3><p>Pay ₹299 to register.</p><span className="under">demohr@upi</span></div><div className="paper"><small>PAYMENT / EXAMPLE</small><h3>Scholarship approved.</h3><p>Pay a processing fee.</p><span className="under">demohr@upi</span></div></div>
    </>,
    <>
              <div className="copy" data-folio="03 A"><span className="chapter">03 / THE REVEAL</span><h2>Follow<br />the evidence.</h2><p>ScamGraph brings reported clues together so you can see the bigger picture.</p><span className="scrollhint">↓ KEEP SCROLLING TO CONNECT THE REPORTS</span></div>
              <div data-folio="03 B" className="art"><svg viewBox="0 0 500 500" role="img" aria-label="Three reports connected by a shared payment identifier"><g fill="none" stroke="#092a3b" strokeWidth="5" strokeDasharray="8 8"><path d="M110 100L250 250 400 100M250 250V405" /></g><g fill="#fff8e8" stroke="#092a3b" strokeWidth="4"><rect x="35" y="55" width="150" height="90" rx="12" /><rect x="325" y="55" width="150" height="90" rx="12" /><rect x="175" y="360" width="150" height="90" rx="12" /></g><circle cx="250" cy="250" r="75" fill="#ffbf9c" stroke="#092a3b" strokeWidth="5" /><g textAnchor="middle" fill="#092a3b" fontSize="18" fontWeight="bold"><text x="110" y="107">Internship</text><text x="400" y="107">Event</text><text x="250" y="412">Payment</text><text x="250" y="247">Shared ID</text><text x="250" y="272">demohr@upi</text></g></svg></div>
    </>,
    <>
              <div className="copy" data-folio="04 A"><span className="chapter">04 / THE NEXT MOVE</span><h2>Be the clue that changes the story.</h2><p>Report suspicious messages anonymously. Help others recognise the pattern.</p><button className="alt" onClick={() => navigate('/workspace/report')}>Report a scam ↗</button></div>
              <div data-folio="04 B" className="art"><div className="stampart">3<br /><small>REPORTS</small><hr />1<br /><small>SUSPECTED CAMPAIGN</small></div><button className="alt" onClick={() => navigate('/workspace')}>Launch workspace ↗</button></div>
    </>,
  ]
  const colours = ['peach','yellow','blue','finalspread']
  const spread = (number: number, active = false) => (
    <section key={number} className={`spread ${colours[number - 1]}${active ? ' active' : ''}`} inert={!active}>
      {spreads[number - 1]}
    </section>
  )
  return (
    <section className="bookroom" id="how-it-works">
      <div className="booktop"><span>SCAMGRAPH PRESS / VOL. 01</span><span>AN INTERACTIVE FIELD GUIDE</span></div>
      <div className="bookstage">
        <div className={`bookobject ${page > 0 ? 'open' : ''}`} aria-live="polite">
          <div className="bookpages">
            {spreads.map((_, index) => spread(index + 1, page === index + 1))}
            <div className="bookgutter" />
          </div>
          <div className={opening ? 'bookcover is-opening' : 'bookcover'} id="bookcover" inert={page > 0}
            onAnimationEnd={() => { busy.current = false; setOpening(false) }}>
            <div className="coverface">
              <span className="coverlabel">SCAMGRAPH PRESENTS<br />THE DIGITAL FIELD GUIDE · 01</span>
              <h1 className="covertitle">Every scam<br />leaves a <i>trace.</i></h1>
              <svg className="coverart" viewBox="0 0 230 190" aria-hidden="true"><g stroke="#f5d561" strokeWidth="2" fill="none"><path d="M25 30Q160 30 115 100T205 160M200 20Q90 45 115 100T30 170" /><circle cx="115" cy="100" r="45" strokeDasharray="3 5" /></g><g fill="#ffbf9c"><circle cx="25" cy="30" r="9" /><circle cx="200" cy="20" r="9" /><circle cx="205" cy="160" r="9" /><circle cx="30" cy="170" r="9" /></g><circle cx="115" cy="100" r="18" fill="#f5d561" /><text x="115" y="106" textAnchor="middle" fontSize="20" fill="#092a3b">✳</text></svg>
              <button id="openbook" onClick={() => move(1)}>Open the book <ArrowRight size={16} /></button>
              <span className="coveredition">A GUIDE TO THE SCAMS WE DON'T SEE.</span>
            </div>
            <div className="coverback" />
          </div>
          {turn && <>
            <div className={`turn-hold ${backwards ? 'right' : 'left'}`} aria-hidden="true" inert>{spread(turn.from)}</div>
            <div id="turnsheet" className={backwards ? 'flipping backwards' : 'flipping'} aria-hidden="true"
              onAnimationEnd={() => { busy.current = false; setTurn(null) }} inert>
              <div className="sheetface front">{spread(backwards ? turn.to : turn.from)}</div>
              <div className="sheetface back">{spread(backwards ? turn.from : turn.to)}</div>
            </div>
          </>}
        </div>
      </div>
      <div className="readingcontrols"><button id="prevbook" aria-label="Previous page" onClick={() => move(page - 1)} disabled={opening || Boolean(turn) || page === 0}>←</button><span id="bookpage">{page ? `${String(page).padStart(2, '0')} / 04` : 'COVER / 04'}</span><div className="readingbar"><i id="bookfill" style={{ width: `${page * 25}%` }} /></div><button id="nextbook" aria-label="Next page" onClick={() => move(page + 1)} disabled={opening || Boolean(turn) || page === 4}>→</button></div>
      <div className="bookchaptername">{chapter.label}</div>
      <div className="bookjump" aria-label="Jump to chapter">{chapters.map((item, index) => <button key={item.label} aria-current={page === index} disabled={opening || Boolean(turn)} onClick={() => move(index)}>{[page ? 'Close book' : 'Cover', '01 · Bait', '02 · Pattern', '03 · Reveal', '04 · Next move'][index]}</button>)}</div>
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
          <MiniGraph data={demoGraph} illustrative />
        </section>
        <section className="landing-section extension-preview">
          <div className="extension-card">
            <div className="extension-brand"><span className="extension-icon"><ShieldCheck size={24} aria-hidden="true" /></span><b>ScamGraph</b></div>
            <small>Illustrative controlled demo</small>
            <p className="extension-site">controlled.fake-demo.example</p>
            <div className="extension-assessment"><strong>82 <small>/ 100</small></strong><span>Dangerous</span></div>
          </div>
          <div><span>BROWSER PROTECTION</span><h2>Check a website before it becomes a problem.</h2><p>Install the unpacked extension locally and test it against controlled fictional websites.</p><Link className="text-cta" to="/workspace/extension">Extension setup <ChevronRight size={18} /></Link></div>
        </section>
        <section className="final-cta"><span>JOIN THE COMMUNITY DEFENCE</span><h2>One report can reveal the pattern.</h2><Link className="gold-button" to="/workspace/report">Submit a clue <ArrowRight size={16} /></Link></section>
      </main>
      <footer><div className="brand"><span className="brand-mark"><ShieldCheck size={20} /></span><b>ScamGraph</b></div><p>Community-powered scam investigation · Demo experience</p></footer>
    </div>
  )
}

function miniNodeLabel(label: string) {
  const match = label.trim().match(/^(.{1,10})\s+(.+)$/)
  if (match) return [match[1], match[2].length > 11 ? match[2].slice(0, 10) + '…' : match[2]]
  return label.length <= 11 ? [label] : [label.slice(0, 10) + '…']
}

function MiniGraph({ data = demoGraph, illustrative = mockMode }: { data?: GraphData; illustrative?: boolean }) {
  const nodes = data.nodes.slice(0, 5)
  const hub = nodes.find((node) => node.type === 'payment') ?? nodes[0]
  const positioned = nodes.map((node) => {
    if (node.id === hub?.id) return { ...node, x: 260, y: 160 }
    const others = nodes.filter((item) => item.id !== hub?.id)
    const index = others.findIndex((item) => item.id === node.id)
    const angle = (2 * Math.PI * index) / Math.max(others.length, 1) - Math.PI / 2
    return { ...node, x: 260 + Math.cos(angle) * 160, y: 160 + Math.sin(angle) * 108 }
  })
  const positions = Object.fromEntries(positioned.map((node) => [node.id, node]))
  return (
    <div className="mini-graph">
      <svg viewBox="45 0 430 320" role="img" aria-label={illustrative ? 'Illustrative mock scam network' : 'Backend investigation graph'}>
        <g className="mini-edge">{data.edges.map((edge) => {
          const a = positions[edge.source]
          const b = positions[edge.target]
          return a && b ? <line key={`${edge.source}-${edge.target}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y}><title>{edge.reason}</title></line> : null
        })}</g>
        {positioned.map((node) => {
          const label = node.type === 'payment' ? ['Shared ID', ...miniNodeLabel(node.label).slice(0, 1)] : miniNodeLabel(node.label)
          return <g className="mini-node" key={node.id} aria-label={node.label}>
            <title>{node.label}</title><circle cx={node.x} cy={node.y} r={node.type === 'payment' ? 47 : 40} />
            <text textAnchor="middle" dominantBaseline="central">{label.map((line, index) =>
              <tspan key={index} x={node.x} y={node.y + (index - (label.length - 1) / 2) * 15}
                textLength={line.length >= 9 ? 61 : undefined} lengthAdjust="spacingAndGlyphs">{line}</tspan>)}</text>
          </g>
        })}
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
  const submissionPending = useRef(false)
  const retry = useRef<{ payload: string; key: string } | null>(null)
  const [stage, setStage] = useState('Extracting evidence…')
  const navigate = useNavigate()
  const categories: ScamReport['category'][] = ['internship', 'phishing', 'rental', 'payment', 'event', 'other']
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (submissionPending.current) return
    if (text.trim().length < 5) { setError('Enter at least five characters before submitting.'); return }
    setError('')
    submissionPending.current = true
    setSubmitting(true)
    setStage('Extracting evidence…')
    const stageTimer = window.setTimeout(() => setStage('Finding connections…'), 300)
    try {
      const input = { category, text: text.trim(), url: url.trim() || undefined }
      const payload = JSON.stringify(input)
      if (retry.current?.payload !== payload) retry.current = { payload, key: crypto.randomUUID() }
      const report = await provider.submitReport(input, retry.current.key)
      retry.current = null
      navigate(`/workspace/analysis/${encodeURIComponent(report.id)}`)
    } catch (reason: unknown) {
      setError(`Submission failed: ${errorText(reason)} Your text has been preserved.`)
    } finally {
      window.clearTimeout(stageTimer)
      submissionPending.current = false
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
          <textarea value={text} onChange={(event) => setText(event.target.value)} maxLength={5000} placeholder="Example: Pay a registration fee to confirm your internship…" />
          <div className="field-footer">{mockMode && <button type="button" onClick={() => setText('Your internship is confirmed. Pay a registration fee to demohr@upi.')}>Use demo message</button>}<span>{text.length} / 5000</span></div>
          <label>Optional URL<input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.example" /></label>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="submit-report" type="submit" disabled={submitting}>{submitting ? stage : <>Submit report <ArrowRight size={18} /></>}</button>
        </div>
        <aside className="privacy-card"><ShieldCheck size={28} /><h3>Your privacy matters</h3><p>{mockMode ? 'Mock submissions are kept in memory only for this browser session.' : 'Your report is sent to the configured ScamGraph backend.'} Do not include passwords, account numbers or private personal information.</p></aside>
      </form>
    </>
  )
}

const riskGuidance: Record<RiskLevel, string> = {
  low: 'Low assessed risk. This does not guarantee safety. Verify unexpected requests through an official, independent channel.',
  suspicious: 'Pause before sending money or information. Verify the request through an official channel you find independently.',
  dangerous: 'Avoid paying, sharing credentials or using links in the message. Verify the request independently and report it if appropriate.',
}

function RiskScoreCard({ risk }: { risk: ScamReport['risk'] }) {
  return <section className={`score-card risk-${risk.level}`}>
    <span>ASSESSED RISK</span>
    <div className="score-ring" style={{ '--score': `${risk.score * 3.6}deg` } as CSSProperties}><strong>{risk.score}</strong><small>/ 100</small></div>
    <RiskBadge level={risk.level} />
    <p>{riskGuidance[risk.level]}</p>
  </section>
}

function AssessmentReasons({ risk, hasUrls }: { risk: ScamReport['risk']; hasUrls: boolean }) {
  const groups = [
    { title: 'Message behaviour', prefix: /^Message behaviour(?::| contributed)/ },
    { title: 'URL structure', prefix: /^URL structure/ },
    { title: 'Exact shared evidence', prefix: /^Exact shared evidence/ },
    { title: 'Weak wording similarity', prefix: /^Weak wording similarity/ },
  ]
  const otherReasons = risk.reasons.filter(reason => !groups.some(group => group.prefix.test(reason)))
  return <section className="panel reasons-panel">
    <span>RISK REASONS</span><h2>What contributed to this score</h2>
    {groups.map(({ title, prefix }) => {
      const reasons = risk.reasons.filter(reason => prefix.test(reason))
      return reasons.length ? <section className="assessment-group" key={title}><h3>{title}</h3>
        <ul>{reasons.map((reason, index) => <li key={index}>{reason.replace(/^Message behaviour: |^Exact shared evidence: /, '')}</li>)}</ul>
      </section> : null
    })}
    {otherReasons.length > 0 && <ul>{otherReasons.map((reason, index) => <li key={index}>{reason}</li>)}</ul>}
    {hasUrls && !risk.reasons.some(reason => /^URL structure/.test(reason)) && <p>URL structure contributed no points.</p>}
    <p className="assessment-note">These are heuristic risk points. URL reputation was not independently verified.</p>
  </section>
}

function useReport(id: string | undefined) {
  const [result, setResult] = useState<{ id: string; report?: ScamReport; error?: string }>()
  useEffect(() => {
    if (!id) return
    let active = true
    provider.getReport(id).then(report => {
      if (active) setResult({ id, report })
    }).catch((reason: unknown) => {
      if (active) setResult({ id, error: errorText(reason) })
    })
    return () => { active = false }
  }, [id])
  const current = result?.id === id ? result : undefined
  return { report: current?.report, error: current?.error, loading: Boolean(id && !current) }
}

function Analysis() {
  const { id } = useParams()
  const { report: data, loading, error } = useReport(id)
  if (loading) return <p role="status">Loading analysis…</p>
  if (error) return <div className="form-error" role="alert">Could not load analysis: {error}</div>
  if (!data) return <div className="empty-state"><CircleAlert /><h2>Report not found</h2><Link to="/workspace/report">Submit another clue</Link></div>
  return (
    <>
      <PageHeader title="Analysis result." subtitle={`Report ${data.id}`} />
      <div className="analysis-grid">
        <RiskScoreCard risk={data.risk} />
        <AssessmentReasons risk={data.risk} hasUrls={data.indicators.urls.length > 0} />
      </div>
      <section className="panel evidence-panel"><span>EXTRACTED EVIDENCE</span><h2>Indicators found in the submitted text</h2><div className="indicator-grid">
        {(Object.entries(data.indicators) as [string, string[]][]).map(([key, values]) => <article key={key}><b>{key.replace('_', ' ')}</b>{values.length ? values.map((value) => <code key={value}>{value}</code>) : <small>No indicators extracted</small>}</article>)}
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
  const [edgeKey, setEdgeKey] = useState('')
  const [camera, setCamera] = useState({ zoom: 1, x: 0, y: 0 })
  const drag = useRef<{ x: number; y: number; scale: number; pointer: number } | null>(null)
  const fit = () => setCamera({ zoom: 1, x: 0, y: 0 })
  const zoom = (factor: number) => setCamera(view => ({ ...view, zoom: Math.min(4, Math.max(0.65, view.zoom * factor)) }))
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
  const campaigns = graphData?.campaigns ?? []
  const campaignByReport = new Map(campaigns.flatMap(campaign => campaign.report_ids.map(id => [id, campaign] as const)))
  const nodes = allNodes.filter((node) => visibleIds.has(node.id)).sort((a, b) =>
    (campaignByReport.get(a.id)?.id ?? '~').localeCompare(campaignByReport.get(b.id)?.id ?? '~'))
  const isPayment = (edge: GraphData['edges'][number]) => /payment id(?:entifier)?/i.test(edge.reason)
    || nodeTypeById.get(edge.source) === 'payment' || nodeTypeById.get(edge.target) === 'payment'
  const keyFor = (edge: GraphData['edges'][number]) => JSON.stringify([edge.source, edge.target])
  const edges = (graphData?.edges ?? []).filter((edge) => visibleIds.has(edge.source) && visibleIds.has(edge.target)
    && (filter !== 'payment' || isPayment(edge)))
  const connected = new Set(edges.flatMap(edge => [edge.source, edge.target]))
  const nodeById = Object.fromEntries(nodes.map((node) => [node.id, node]))
  const { width, height, positions } = networkLayout(nodes.length)
  const viewWidth = width / camera.zoom
  const viewHeight = height / camera.zoom
  const positioned = nodes.map((node, index) => ({ ...node, ...positions[index] }))
  const startPan = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.target !== event.currentTarget || event.button !== 0) return
    const bounds = event.currentTarget.getBoundingClientRect()
    const scale = Math.max(viewWidth / bounds.width, viewHeight / bounds.height)
    drag.current = { x: event.clientX, y: event.clientY, scale, pointer: event.pointerId }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const pan = (event: ReactPointerEvent<SVGSVGElement>) => {
    const previous = drag.current
    if (!previous || previous.pointer !== event.pointerId) return
    setCamera(view => ({ ...view, x: view.x - (event.clientX - previous.x) * previous.scale,
      y: view.y - (event.clientY - previous.y) * previous.scale }))
    drag.current = { ...previous, x: event.clientX, y: event.clientY }
  }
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
  const selectedEdge = edges.find(edge => keyFor(edge) === edgeKey)
  const inspectedCampaign = campaignByReport.get(selected) ?? selectedCampaign
  const campaignColors = ['#086c91', '#674697', '#23764e', '#92552f', '#5c6280']

  return (
    <>
      <PageHeader title="Evidence network." subtitle={mockMode ? 'Illustrative mock graph; shared evidence does not establish a common identity.' : 'Backend-provided graph evidence.'} />
      <div className="network-toolbar"><label><Filter size={16} /><span>Filter</span><select value={filter} onChange={(event: ChangeEvent<HTMLSelectElement>) => { setFilter(event.target.value); setSelected(''); setEdgeKey(''); fit() }} aria-label="Filter graph"><option value="all">All evidence</option><option value="payment">Payment IDs</option>{graphData?.campaigns.map((campaign) => <option key={campaign.id} value={campaign.id}>{campaign.label}</option>)}</select></label><button onClick={() => { setFilter('all'); setSelected(allNodes[0]?.id ?? ''); setEdgeKey(''); fit() }}>Reset selection</button><button type="button" onClick={() => zoom(1 / 1.25)} aria-label="Zoom out">−</button><button type="button" onClick={() => zoom(1.25)} aria-label="Zoom in">+</button><button type="button" onClick={fit}>Fit to view</button></div>
      <div className="network-layout">
        <section className="graph-canvas">
          {loading ? <p className="graph-message" role="status">Loading graph evidence…</p> : error ? <p className="graph-message" role="alert">Could not load graph: {error}</p> : !nodes.length ? <p className="graph-message">No graph evidence is available.</p> : <div className="graph-svg-scroll"><svg viewBox={`${(width - viewWidth) / 2 + camera.x} ${(height - viewHeight) / 2 + camera.y} ${viewWidth} ${viewHeight}`}
            role="group" aria-label="ScamGraph evidence network" tabIndex={0}
            onPointerDown={startPan} onPointerMove={pan} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}
            onKeyDown={event => {
              if (event.target !== event.currentTarget) return
              const steps: Record<string, number[]> = { ArrowLeft: [-25, 0], ArrowRight: [25, 0], ArrowUp: [0, -25], ArrowDown: [0, 25] }
              const delta = steps[event.key]
              if (delta) {
                event.preventDefault()
                setCamera(view => ({ ...view, x: view.x + delta[0], y: view.y + delta[1] }))
              }
            }}>
            {edges.map(edge => {
              const a = positionById[edge.source], b = positionById[edge.target]
              if (!a || !b) return null
              const key = keyFor(edge)
              const select = () => { setSelected(edge.source); setEdgeKey(key) }
              const weak = /^similar wording|^weak wording/i.test(edge.reason)
              return <line key={key} x1={a.x} y1={a.y} x2={b.x} y2={b.y} onClick={select}
                onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select() } }}
                tabIndex={0} role="button" aria-label={`Connection: ${edge.reason}`}
                className={`${key === edgeKey ? 'selected-edge' : ''} ${weak ? 'weak-edge' : ''}`} />
            })}
            {positioned.map(node => {
              const labelLines = wrapNodeLabel(node.label)
              const risk = typeof node.risk === 'object' ? node.risk?.level : node.risk
              const campaign = campaignByReport.get(node.id)
              const isolated = !connected.has(node.id)
              const select = () => { setSelected(node.id); setEdgeKey('') }
              return <g key={node.id} className={`graph-node ${node.type} risk-${risk ?? 'unknown'}`}
                onClick={select} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select() } }}
                tabIndex={0} role="button" aria-pressed={selected === node.id}
                aria-label={`${node.label}${campaign ? ', ' + campaign.label : isolated ? ', isolated in this view' : ''}`}>
                <title>{node.label}</title>
                {campaign && <circle className="campaign-ring" cx={node.x} cy={node.y} r={46}
                  style={{ stroke: campaignColors[campaigns.indexOf(campaign) % campaignColors.length] }} />}
                {(isolated || selected === node.id) && <circle className={selected === node.id ? 'selection-ring' : 'isolation-ring'} cx={node.x} cy={node.y} r={50} />}
                <circle className="node-fill" cx={node.x} cy={node.y} r={39} />
                <text x={node.x} y={node.y + 4} textAnchor="middle">{labelLines.map((line, index) => <tspan key={index} x={node.x} dy={index === 0 ? -(labelLines.length - 1) * 7 : 14}>{line}</tspan>)}</text>
              </g>
            })}
          </svg></div>}
          <div className="graph-legend"><span>Fill shows assessed risk</span><span>Coloured ring shows campaign</span><span>Dashed ring shows isolation</span><span>Dashed edge shows weak wording</span></div>
        </section>
        <aside className="inspector"><span>EVIDENCE INSPECTOR</span><h2>{nodeById[selected]?.label ?? 'Select evidence'}</h2>{selectedEdge ? <><b>Connection reason</b><p>{selectedEdge.reason}</p></> : <p>{selected ? `Evidence type: ${nodeById[selected]?.type ?? 'unknown'}` : 'Select a node or edge to inspect available evidence.'}</p>}{inspectedCampaign && <Link to={`/workspace/campaigns/${inspectedCampaign.id}`}>View {inspectedCampaign.id} campaign <ChevronRight size={15} /></Link>}</aside>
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
  const { report, loading, error } = useReport(id)
  if (loading) return <p role="status">Loading report…</p>
  if (error) return <div className="form-error" role="alert">Could not load report: {error}</div>
  if (!report) return <div className="empty-state"><h2>Report not found</h2><Link to="/workspace/reports">Back to archive</Link></div>
  return (
    <>
      <PageHeader title={`Report ${report.id}`} subtitle={`${report.category} · ${new Date(report.created_at).toLocaleString()}`} />
      <div className="detail-grid">
        <section className="panel"><span>ORIGINAL SUBMITTED MESSAGE</span><h2>Report text</h2><blockquote>{report.text}</blockquote><RiskBadge level={report.risk.level} /></section>
        <RiskScoreCard risk={report.risk} />
      </div>
      <section className="panel evidence-panel"><span>EXTRACTED INDICATORS</span><h2>Evidence available</h2><div className="indicator-grid">{(Object.entries(report.indicators) as [string, string[]][]).map(([key, values]) => <article key={key}><b>{key.replace('_', ' ')}</b>{values.length ? values.map((value) => <code key={value}>{value}</code>) : <small>No indicators extracted</small>}</article>)}</div></section>
      <AssessmentReasons risk={report.risk} hasUrls={report.indicators.urls.length > 0} />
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
    setStatus(null)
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
