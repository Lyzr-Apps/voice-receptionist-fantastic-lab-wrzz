'use client'

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { callAIAgent, extractText } from '@/lib/aiAgent'
import { KnowledgeBaseUpload } from '@/components/KnowledgeBaseUpload'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  FiPhone,
  FiClock,
  FiCalendar,
  FiSettings,
  FiMessageSquare,
  FiMic,
  FiMicOff,
  FiPhoneOff,
  FiSearch,
  FiChevronDown,
  FiChevronUp,
  FiArrowUp,
  FiArrowDown,
  FiGrid,
  FiSend,
  FiPlus,
  FiTrash2,
  FiEdit,
  FiCheck,
  FiX,
  FiLoader,
  FiPhoneCall,
  FiPhoneIncoming,
  FiUsers,
  FiBookOpen,
  FiActivity,
} from 'react-icons/fi'

// ============================================================
// CONSTANTS
// ============================================================

const VOICE_AGENT_ID = '699fc3257aab67831bf8b87f'
const FAQ_AGENT_ID = '699fc3138d78b3e323bed00c'
const RAG_ID = '699fc2f7f572c99c0ffb74f2'

// ============================================================
// TYPES
// ============================================================

type ScreenId = 'dashboard' | 'history' | 'faq' | 'settings'
type CallOutcome = 'answered' | 'transferred' | 'missed'

interface TranscriptLine {
  speaker: string
  text: string
  time: string
}

interface CallRecord {
  id: string
  caller: string
  time: string
  date: string
  duration: string
  outcome: CallOutcome
  summary: string
  transcript: TranscriptLine[]
}

interface Appointment {
  id: string
  time: string
  name: string
  type: string
}

interface FAQEntry {
  id: string
  category: string
  question: string
  answer: string
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  faqEntries?: FAQEntry[]
}

interface BusinessHours {
  day: string
  enabled: boolean
  open: string
  close: string
}

interface TransferRule {
  id: string
  name: string
  description: string
  enabled: boolean
}

// ============================================================
// MOCK DATA
// ============================================================

const MOCK_CALLS: CallRecord[] = [
  {
    id: '1', caller: '+1 (555) 234-5678', time: '9:15 AM', date: '2026-02-26',
    duration: '3:42', outcome: 'answered',
    summary: 'Asked about business hours and location. Provided directions and store hours.',
    transcript: [
      { speaker: 'AI', text: 'Thank you for calling. How can I help you today?', time: '0:00' },
      { speaker: 'Caller', text: 'Hi, I wanted to know your business hours.', time: '0:05' },
      { speaker: 'AI', text: 'We are open Monday through Friday, 9 AM to 6 PM, and Saturday 10 AM to 4 PM. We are closed on Sundays.', time: '0:08' },
      { speaker: 'Caller', text: 'Great, and where are you located?', time: '0:15' },
      { speaker: 'AI', text: 'We are located at 1234 Heritage Lane, Suite 200, downtown district.', time: '0:18' },
    ]
  },
  {
    id: '2', caller: '+1 (555) 876-5432', time: '10:30 AM', date: '2026-02-26',
    duration: '5:18', outcome: 'transferred',
    summary: 'Emergency plumbing request - transferred to on-call technician for immediate service.',
    transcript: [
      { speaker: 'AI', text: 'Thank you for calling. How may I assist you?', time: '0:00' },
      { speaker: 'Caller', text: 'I have a burst pipe in my basement. I need help immediately!', time: '0:04' },
      { speaker: 'AI', text: 'I understand this is urgent. Let me transfer you to our on-call emergency technician right away.', time: '0:10' },
      { speaker: 'AI', text: 'Transferring you now. Please stay on the line.', time: '0:15' },
    ]
  },
  {
    id: '3', caller: '+1 (555) 111-2233', time: '11:05 AM', date: '2026-02-26',
    duration: '2:15', outcome: 'answered',
    summary: 'Inquired about pricing for annual maintenance plan. Provided standard rates.',
    transcript: [
      { speaker: 'AI', text: 'Good morning! How can I help you today?', time: '0:00' },
      { speaker: 'Caller', text: 'What is the cost of your annual maintenance plan?', time: '0:04' },
      { speaker: 'AI', text: 'Our annual maintenance plan starts at $299 per year, which includes two inspections and priority scheduling.', time: '0:08' },
    ]
  },
  {
    id: '4', caller: '+1 (555) 444-9900', time: '12:20 PM', date: '2026-02-26',
    duration: '0:00', outcome: 'missed',
    summary: 'Caller disconnected before AI could answer. No voicemail left.',
    transcript: []
  },
  {
    id: '5', caller: '+1 (555) 321-7654', time: '1:45 PM', date: '2026-02-26',
    duration: '4:05', outcome: 'answered',
    summary: 'Scheduled an appointment for HVAC inspection next Tuesday at 10 AM.',
    transcript: [
      { speaker: 'AI', text: 'Hello! How can I assist you?', time: '0:00' },
      { speaker: 'Caller', text: 'I would like to schedule an HVAC inspection.', time: '0:05' },
      { speaker: 'AI', text: 'I would be happy to help. We have availability next Tuesday at 10 AM or Thursday at 2 PM. Which works better?', time: '0:09' },
      { speaker: 'Caller', text: 'Tuesday at 10 AM please.', time: '0:15' },
      { speaker: 'AI', text: 'I have you scheduled for Tuesday, March 3rd at 10 AM for an HVAC inspection. You will receive a confirmation email shortly.', time: '0:18' },
    ]
  },
  {
    id: '6', caller: '+1 (555) 999-0011', time: '2:30 PM', date: '2026-02-26',
    duration: '6:22', outcome: 'transferred',
    summary: 'Complex custom pricing request for commercial building - transferred to sales manager.',
    transcript: [
      { speaker: 'AI', text: 'Thank you for calling. How can I help?', time: '0:00' },
      { speaker: 'Caller', text: 'I need a quote for a full HVAC installation in a 50,000 sq ft commercial building.', time: '0:06' },
      { speaker: 'AI', text: 'For commercial installations of that scale, let me connect you with our commercial sales manager who can provide a detailed quote.', time: '0:14' },
    ]
  },
  {
    id: '7', caller: '+1 (555) 777-3344', time: '3:10 PM', date: '2026-02-26',
    duration: '1:55', outcome: 'answered',
    summary: 'Asked about warranty coverage for a recent installation. Confirmed 5-year parts warranty.',
    transcript: [
      { speaker: 'AI', text: 'Hello, how may I assist you today?', time: '0:00' },
      { speaker: 'Caller', text: 'I had an installation done last month. What does my warranty cover?', time: '0:04' },
      { speaker: 'AI', text: 'Your installation comes with a 5-year parts warranty and a 1-year labor warranty. Would you like me to send the details to your email?', time: '0:10' },
    ]
  },
  {
    id: '8', caller: '+1 (555) 222-8877', time: '3:50 PM', date: '2026-02-25',
    duration: '3:10', outcome: 'answered',
    summary: 'Inquiry about weekend emergency service availability. Confirmed 24/7 emergency line.',
    transcript: [
      { speaker: 'AI', text: 'Thank you for calling. How can I help?', time: '0:00' },
      { speaker: 'Caller', text: 'Do you have emergency service available on weekends?', time: '0:04' },
      { speaker: 'AI', text: 'Yes, we offer 24/7 emergency service including weekends and holidays. There is a $75 emergency call-out fee.', time: '0:08' },
    ]
  },
  {
    id: '9', caller: '+1 (555) 666-1122', time: '4:15 PM', date: '2026-02-25',
    duration: '0:00', outcome: 'missed',
    summary: 'Missed call during high volume period. No voicemail recorded.',
    transcript: []
  },
  {
    id: '10', caller: '+1 (555) 555-0099', time: '4:45 PM', date: '2026-02-25',
    duration: '2:48', outcome: 'answered',
    summary: 'Rescheduled existing appointment from Friday to Monday at 2 PM.',
    transcript: [
      { speaker: 'AI', text: 'Good afternoon. How can I assist you?', time: '0:00' },
      { speaker: 'Caller', text: 'I need to reschedule my Friday appointment.', time: '0:04' },
      { speaker: 'AI', text: 'Of course. I have availability on Monday at 2 PM or Wednesday at 11 AM. Which would you prefer?', time: '0:08' },
      { speaker: 'Caller', text: 'Monday at 2 PM works.', time: '0:13' },
      { speaker: 'AI', text: 'Done. Your appointment has been moved to Monday at 2 PM. Is there anything else?', time: '0:16' },
    ]
  },
]

const MOCK_APPOINTMENTS: Appointment[] = [
  { id: '1', time: '10:00 AM', name: 'Robert Chen', type: 'HVAC Inspection' },
  { id: '2', time: '11:30 AM', name: 'Maria Garcia', type: 'Plumbing Repair' },
  { id: '3', time: '2:00 PM', name: 'James Wilson', type: 'Furnace Maintenance' },
  { id: '4', time: '4:00 PM', name: 'Sarah Thompson', type: 'AC Installation Consult' },
]

const INITIAL_FAQS: FAQEntry[] = [
  { id: 'faq-1', category: 'Hours & Location', question: 'What are your business hours?', answer: 'We are open Monday through Friday 9 AM to 6 PM, and Saturday 10 AM to 4 PM. Closed on Sundays.' },
  { id: 'faq-2', category: 'Hours & Location', question: 'Where are you located?', answer: '1234 Heritage Lane, Suite 200, downtown district. Free parking available.' },
  { id: 'faq-3', category: 'Services', question: 'Do you offer emergency service?', answer: 'Yes, we provide 24/7 emergency service. There is a $75 emergency call-out fee in addition to standard service rates.' },
  { id: 'faq-4', category: 'Services', question: 'What types of HVAC systems do you service?', answer: 'We service all major brands including Carrier, Trane, Lennox, and Rheem. Both residential and commercial systems.' },
  { id: 'faq-5', category: 'Pricing', question: 'How much does an annual maintenance plan cost?', answer: 'Our annual maintenance plan starts at $299 per year, which includes two inspections and priority scheduling.' },
  { id: 'faq-6', category: 'Pricing', question: 'Do you provide free estimates?', answer: 'Yes, we provide free estimates for all installations and major repairs. Contact us to schedule.' },
  { id: 'faq-7', category: 'Warranty', question: 'What warranty do you offer?', answer: '5-year parts warranty and 1-year labor warranty on all installations. Extended warranties available.' },
]

const INITIAL_BUSINESS_HOURS: BusinessHours[] = [
  { day: 'Monday', enabled: true, open: '09:00', close: '18:00' },
  { day: 'Tuesday', enabled: true, open: '09:00', close: '18:00' },
  { day: 'Wednesday', enabled: true, open: '09:00', close: '18:00' },
  { day: 'Thursday', enabled: true, open: '09:00', close: '18:00' },
  { day: 'Friday', enabled: true, open: '09:00', close: '18:00' },
  { day: 'Saturday', enabled: true, open: '10:00', close: '16:00' },
  { day: 'Sunday', enabled: false, open: '10:00', close: '16:00' },
]

const INITIAL_TRANSFER_RULES: TransferRule[] = [
  { id: 'tr-1', name: 'Emergency Calls', description: 'Transfer all emergency or urgent calls to the on-call technician immediately', enabled: true },
  { id: 'tr-2', name: 'Custom Pricing Requests', description: 'Transfer calls requesting custom or commercial quotes to the sales manager', enabled: true },
  { id: 'tr-3', name: 'Complaint Escalation', description: 'Transfer dissatisfied callers or complaints to the customer service manager', enabled: false },
]

// ============================================================
// HELPER: Markdown Renderer
// ============================================================

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ============================================================
// HELPER: ID Generator
// ============================================================

let idCounter = 0
function genId() {
  idCounter += 1
  return `id-${idCounter}-${Date.now()}`
}

// ============================================================
// ERROR BOUNDARY
// ============================================================

class InlineErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================
// OUTCOME BADGE COMPONENT
// ============================================================

function OutcomeBadge({ outcome }: { outcome: CallOutcome }) {
  const config: Record<CallOutcome, { label: string; classes: string }> = {
    answered: { label: 'Answered', classes: 'bg-green-100 text-green-800 border-green-200' },
    transferred: { label: 'Transferred', classes: 'bg-amber-100 text-amber-800 border-amber-200' },
    missed: { label: 'Missed', classes: 'bg-red-100 text-red-800 border-red-200' },
  }
  const c = config[outcome] ?? config.answered
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${c.classes}`}>{c.label}</span>
}

// ============================================================
// STAT CARD COMPONENT
// ============================================================

function StatCard({ icon, label, value, trend, trendUp }: { icon: React.ReactNode; label: string; value: string; trend: string; trendUp: boolean }) {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-primary/10 text-primary">{icon}</div>
            <div>
              <p className="text-sm text-muted-foreground tracking-wide font-sans">{label}</p>
              <p className="text-2xl font-semibold font-serif tracking-wide">{value}</p>
            </div>
          </div>
          <div className={`flex items-center gap-1 text-xs font-medium ${trendUp ? 'text-green-600' : 'text-red-500'}`}>
            {trendUp ? <FiArrowUp className="w-3 h-3" /> : <FiArrowDown className="w-3 h-3" />}
            <span>{trend}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================
// SIDEBAR COMPONENT
// ============================================================

function AppSidebar({ activeScreen, setActiveScreen }: { activeScreen: ScreenId; setActiveScreen: (s: ScreenId) => void }) {
  const navItems: { id: ScreenId; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <FiGrid className="w-5 h-5" /> },
    { id: 'history', label: 'Call History', icon: <FiPhone className="w-5 h-5" /> },
    { id: 'faq', label: 'FAQ Management', icon: <FiMessageSquare className="w-5 h-5" /> },
    { id: 'settings', label: 'Settings', icon: <FiSettings className="w-5 h-5" /> },
  ]

  return (
    <div className="w-64 min-h-screen bg-card border-r border-border/30 flex flex-col shrink-0">
      <div className="p-6 border-b border-border/30">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary text-primary-foreground">
            <FiPhoneCall className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-serif font-semibold tracking-wide">VoiceDesk AI</h1>
            <p className="text-xs text-muted-foreground tracking-wide">Intelligent Receptionist</p>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveScreen(item.id)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-sans tracking-wide transition-all duration-200 ${activeScreen === item.id ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
      <div className="p-4 border-t border-border/30">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <FiActivity className="w-3.5 h-3.5 text-green-500" />
          <span className="tracking-wide">System Online</span>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// DASHBOARD SCREEN
// ============================================================

function DashboardScreen({ calls, appointments, sampleMode, setActiveScreen }: { calls: CallRecord[]; appointments: Appointment[]; sampleMode: boolean; setActiveScreen: (s: ScreenId) => void }) {
  const todayCalls = useMemo(() => calls.filter(c => c.date === '2026-02-26'), [calls])
  const totalCallsToday = sampleMode ? todayCalls.length : 0
  const avgDuration = sampleMode ? '3:24' : '0:00'
  const appointmentsBooked = sampleMode ? 3 : 0
  const transfers = sampleMode ? todayCalls.filter(c => c.outcome === 'transferred').length : 0
  const displayCalls = sampleMode ? calls : []
  const displayAppointments = sampleMode ? appointments : []

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-serif font-semibold tracking-wide">Dashboard</h2>
        <p className="text-sm text-muted-foreground tracking-wide leading-relaxed mt-1">Overview of your voice receptionist performance</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard icon={<FiPhoneIncoming className="w-5 h-5" />} label="Total Calls Today" value={String(totalCallsToday)} trend="+12%" trendUp={true} />
        <StatCard icon={<FiClock className="w-5 h-5" />} label="Avg Duration" value={avgDuration} trend="-8%" trendUp={false} />
        <StatCard icon={<FiCalendar className="w-5 h-5" />} label="Appointments Booked" value={String(appointmentsBooked)} trend="+25%" trendUp={true} />
        <StatCard icon={<FiUsers className="w-5 h-5" />} label="Transfers to Human" value={String(transfers)} trend="+5%" trendUp={true} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="font-serif tracking-wide">Recent Calls</CardTitle>
                <CardDescription className="tracking-wide">Last 10 calls handled by your AI receptionist</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => setActiveScreen('history')} className="tracking-wide">
                View All Calls
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {displayCalls.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <FiPhone className="w-10 h-10 mx-auto mb-3 opacity-40" />
                <p className="text-sm tracking-wide">No calls yet. Enable Sample Data to see example call logs.</p>
              </div>
            ) : (
              <ScrollArea className="h-[360px]">
                <div className="space-y-2">
                  {displayCalls.slice(0, 10).map((call) => (
                    <div key={call.id} className="flex items-center justify-between p-3 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors">
                      <div className="flex items-center gap-4 min-w-0 flex-1">
                        <div className="p-2 rounded-full bg-primary/10 text-primary shrink-0">
                          <FiPhone className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium tracking-wide truncate">{call.caller}</p>
                          <p className="text-xs text-muted-foreground tracking-wide">{call.time} - {call.duration}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <OutcomeBadge outcome={call.outcome} />
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="font-serif tracking-wide">Today&apos;s Appointments</CardTitle>
            <CardDescription className="tracking-wide">Upcoming scheduled appointments</CardDescription>
          </CardHeader>
          <CardContent>
            {displayAppointments.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <FiCalendar className="w-10 h-10 mx-auto mb-3 opacity-40" />
                <p className="text-sm tracking-wide">No appointments scheduled.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {displayAppointments.map((apt) => (
                  <div key={apt.id} className="flex items-start gap-3 p-3 rounded-lg bg-secondary/50">
                    <div className="p-2 rounded-full bg-accent/10 text-accent shrink-0 mt-0.5">
                      <FiClock className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium tracking-wide">{apt.time}</p>
                      <p className="text-sm text-foreground tracking-wide">{apt.name}</p>
                      <p className="text-xs text-muted-foreground tracking-wide">{apt.type}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ============================================================
// CALL HISTORY SCREEN
// ============================================================

function CallHistoryScreen({ calls, sampleMode }: { calls: CallRecord[]; sampleMode: boolean }) {
  const [searchQuery, setSearchQuery] = useState('')
  const [outcomeFilter, setOutcomeFilter] = useState<string>('all')
  const [dateFilter, setDateFilter] = useState<string>('all')
  const [expandedCallId, setExpandedCallId] = useState<string | null>(null)

  const displayCalls = sampleMode ? calls : []

  const filteredCalls = useMemo(() => {
    return displayCalls.filter((call) => {
      if (searchQuery && !call.caller.includes(searchQuery)) return false
      if (outcomeFilter !== 'all' && call.outcome !== outcomeFilter) return false
      if (dateFilter !== 'all' && call.date !== dateFilter) return false
      return true
    })
  }, [displayCalls, searchQuery, outcomeFilter, dateFilter])

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-serif font-semibold tracking-wide">Call History</h2>
        <p className="text-sm text-muted-foreground tracking-wide leading-relaxed mt-1">Complete log of all incoming calls</p>
      </div>

      <Card className="shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search by phone number..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10" />
            </div>
            <Select value={outcomeFilter} onValueChange={setOutcomeFilter}>
              <SelectTrigger className="w-full md:w-[180px]">
                <SelectValue placeholder="Filter by outcome" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Outcomes</SelectItem>
                <SelectItem value="answered">Answered</SelectItem>
                <SelectItem value="transferred">Transferred</SelectItem>
                <SelectItem value="missed">Missed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={dateFilter} onValueChange={setDateFilter}>
              <SelectTrigger className="w-full md:w-[180px]">
                <SelectValue placeholder="Filter by date" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Dates</SelectItem>
                <SelectItem value="2026-02-26">Feb 26, 2026</SelectItem>
                <SelectItem value="2026-02-25">Feb 25, 2026</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardContent className="p-0">
          {!sampleMode ? (
            <div className="text-center py-16 text-muted-foreground">
              <FiPhone className="w-12 h-12 mx-auto mb-4 opacity-40" />
              <p className="text-sm tracking-wide font-medium">No call history available</p>
              <p className="text-xs tracking-wide mt-1">Enable Sample Data to see example call logs</p>
            </div>
          ) : filteredCalls.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <FiSearch className="w-12 h-12 mx-auto mb-4 opacity-40" />
              <p className="text-sm tracking-wide font-medium">No calls match your filters</p>
              <p className="text-xs tracking-wide mt-1">Try adjusting your search criteria</p>
            </div>
          ) : (
            <div className="divide-y divide-border/30">
              {filteredCalls.map((call) => {
                const isExpanded = expandedCallId === call.id
                return (
                  <div key={call.id}>
                    <button onClick={() => setExpandedCallId(isExpanded ? null : call.id)} className="w-full flex items-center justify-between p-4 hover:bg-secondary/50 transition-colors text-left">
                      <div className="flex items-center gap-4 min-w-0 flex-1">
                        <div className="p-2 rounded-full bg-primary/10 text-primary shrink-0">
                          <FiPhone className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-3 flex-wrap">
                            <p className="text-sm font-medium tracking-wide">{call.caller}</p>
                            <OutcomeBadge outcome={call.outcome} />
                          </div>
                          <p className="text-xs text-muted-foreground tracking-wide mt-0.5">{call.date} at {call.time} -- Duration: {call.duration}</p>
                          <p className="text-xs text-muted-foreground tracking-wide mt-1 truncate">{call.summary}</p>
                        </div>
                      </div>
                      <div className="shrink-0 ml-4 text-muted-foreground">
                        {isExpanded ? <FiChevronUp className="w-5 h-5" /> : <FiChevronDown className="w-5 h-5" />}
                      </div>
                    </button>
                    {isExpanded && (
                      <div className="px-4 pb-4">
                        <div className="bg-secondary/50 rounded-lg p-4 ml-12">
                          <h4 className="text-sm font-medium tracking-wide mb-3 font-serif">Call Transcript</h4>
                          {!Array.isArray(call?.transcript) || call.transcript.length === 0 ? (
                            <p className="text-xs text-muted-foreground tracking-wide">No transcript available for this call.</p>
                          ) : (
                            <div className="space-y-3">
                              {call.transcript.map((line, idx) => (
                                <div key={idx} className="flex gap-3">
                                  <span className={`text-xs font-medium shrink-0 w-12 pt-0.5 ${line.speaker === 'AI' ? 'text-primary' : 'text-accent'}`}>{line.speaker}</span>
                                  <div>
                                    <p className="text-sm leading-relaxed tracking-wide">{line.text}</p>
                                    <p className="text-xs text-muted-foreground mt-0.5">{line.time}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// ============================================================
// FAQ MANAGEMENT SCREEN
// ============================================================

function FAQManagementScreen({ sampleMode }: { sampleMode: boolean }) {
  const [faqs, setFaqs] = useState<FAQEntry[]>(INITIAL_FAQS)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({ category: '', question: '', answer: '' })
  const [showAddForm, setShowAddForm] = useState(false)
  const [newFaq, setNewFaq] = useState({ category: '', question: '', answer: '' })
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const chatEndRef = useRef<HTMLDivElement>(null)

  const displayFaqs = sampleMode ? faqs : []

  const categories = useMemo(() => {
    const cats = new Set<string>()
    displayFaqs.forEach(f => cats.add(f.category))
    return Array.from(cats)
  }, [displayFaqs])

  const filteredFaqs = useMemo(() => {
    if (selectedCategory === 'all') return displayFaqs
    return displayFaqs.filter(f => f.category === selectedCategory)
  }, [displayFaqs, selectedCategory])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages])

  const handleSendMessage = useCallback(async () => {
    if (!chatInput.trim() || chatLoading) return
    const userMsg: ChatMessage = { id: genId(), role: 'user', content: chatInput.trim() }
    setChatMessages(prev => [...prev, userMsg])
    const inputValue = chatInput.trim()
    setChatInput('')
    setChatLoading(true)
    setActiveAgentId(FAQ_AGENT_ID)

    try {
      const result = await callAIAgent(inputValue, FAQ_AGENT_ID)
      const responseData = result?.response
      let agentMessage = ''
      let faqEntries: FAQEntry[] = []

      if (responseData?.result) {
        let parsed = responseData.result as Record<string, unknown>
        if (typeof parsed === 'string') {
          try { parsed = JSON.parse(parsed) } catch { /* ignore */ }
        }
        if (parsed && typeof parsed === 'object') {
          agentMessage = (parsed.message as string) || ''
          if (Array.isArray(parsed.faq_entries)) {
            faqEntries = (parsed.faq_entries as Array<{ category?: string; question?: string; answer?: string }>).map((entry) => ({
              id: genId(),
              category: entry?.category ?? 'General',
              question: entry?.question ?? '',
              answer: entry?.answer ?? '',
            }))
          }
        }
      }

      if (!agentMessage && responseData) {
        agentMessage = extractText(responseData) || 'I processed your request.'
      }

      if (faqEntries.length > 0) {
        setFaqs(prev => [...prev, ...faqEntries])
      }

      const assistantMsg: ChatMessage = { id: genId(), role: 'assistant', content: agentMessage, faqEntries: faqEntries.length > 0 ? faqEntries : undefined }
      setChatMessages(prev => [...prev, assistantMsg])
    } catch {
      const errorMsg: ChatMessage = { id: genId(), role: 'assistant', content: 'Sorry, I encountered an error processing your request. Please try again.' }
      setChatMessages(prev => [...prev, errorMsg])
    } finally {
      setChatLoading(false)
      setActiveAgentId(null)
    }
  }, [chatInput, chatLoading])

  const handleDeleteFaq = (faqId: string) => {
    setFaqs(prev => prev.filter(f => f.id !== faqId))
    setFeedbackMessage('FAQ entry deleted successfully.')
    setTimeout(() => setFeedbackMessage(null), 3000)
  }

  const handleEditFaq = (faq: FAQEntry) => {
    setEditingFaqId(faq.id)
    setEditForm({ category: faq.category, question: faq.question, answer: faq.answer })
  }

  const handleSaveEdit = () => {
    if (!editingFaqId) return
    setFaqs(prev => prev.map(f => f.id === editingFaqId ? { ...f, ...editForm } : f))
    setEditingFaqId(null)
    setFeedbackMessage('FAQ entry updated successfully.')
    setTimeout(() => setFeedbackMessage(null), 3000)
  }

  const handleAddFaq = () => {
    if (!newFaq.question.trim() || !newFaq.answer.trim()) return
    const entry: FAQEntry = { id: genId(), category: newFaq.category || 'General', question: newFaq.question, answer: newFaq.answer }
    setFaqs(prev => [...prev, entry])
    setNewFaq({ category: '', question: '', answer: '' })
    setShowAddForm(false)
    setFeedbackMessage('New FAQ entry added successfully.')
    setTimeout(() => setFeedbackMessage(null), 3000)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-2xl font-serif font-semibold tracking-wide">FAQ Management</h2>
          <p className="text-sm text-muted-foreground tracking-wide leading-relaxed mt-1">Manage your knowledge base FAQs and chat with the FAQ assistant</p>
        </div>
        <Button onClick={() => setShowAddForm(true)} size="sm" className="tracking-wide">
          <FiPlus className="w-4 h-4 mr-2" /> Add FAQ
        </Button>
      </div>

      {feedbackMessage && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 border border-green-200 text-green-800 text-sm">
          <FiCheck className="w-4 h-4 shrink-0" />
          <span className="tracking-wide">{feedbackMessage}</span>
        </div>
      )}

      {showAddForm && (
        <Card className="shadow-sm border-accent/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-serif tracking-wide">Add New FAQ Entry</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label className="tracking-wide text-sm">Category</Label>
              <Input placeholder="e.g., Services, Pricing, Hours" value={newFaq.category} onChange={(e) => setNewFaq(prev => ({ ...prev, category: e.target.value }))} className="mt-1" />
            </div>
            <div>
              <Label className="tracking-wide text-sm">Question</Label>
              <Input placeholder="Enter the frequently asked question" value={newFaq.question} onChange={(e) => setNewFaq(prev => ({ ...prev, question: e.target.value }))} className="mt-1" />
            </div>
            <div>
              <Label className="tracking-wide text-sm">Answer</Label>
              <Textarea placeholder="Enter the answer" value={newFaq.answer} onChange={(e) => setNewFaq(prev => ({ ...prev, answer: e.target.value }))} rows={3} className="mt-1" />
            </div>
            <div className="flex gap-3">
              <Button onClick={handleAddFaq} disabled={!newFaq.question.trim() || !newFaq.answer.trim()} size="sm" className="tracking-wide">
                <FiCheck className="w-4 h-4 mr-1" /> Save
              </Button>
              <Button variant="outline" size="sm" onClick={() => { setShowAddForm(false); setNewFaq({ category: '', question: '', answer: '' }) }} className="tracking-wide">
                <FiX className="w-4 h-4 mr-1" /> Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: FAQ List */}
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="font-serif tracking-wide">Current FAQs</CardTitle>
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[520px]">
              {filteredFaqs.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <FiBookOpen className="w-10 h-10 mx-auto mb-3 opacity-40" />
                  <p className="text-sm tracking-wide">{sampleMode ? 'No FAQs in this category.' : 'Enable Sample Data to see FAQs.'}</p>
                </div>
              ) : (
                <div className="space-y-3 pr-3">
                  {filteredFaqs.map((faq) => (
                    <div key={faq.id} className="p-4 rounded-lg bg-secondary/50 border border-border/20">
                      {editingFaqId === faq.id ? (
                        <div className="space-y-3">
                          <Input value={editForm.category} onChange={(e) => setEditForm(prev => ({ ...prev, category: e.target.value }))} placeholder="Category" className="text-sm" />
                          <Input value={editForm.question} onChange={(e) => setEditForm(prev => ({ ...prev, question: e.target.value }))} placeholder="Question" className="text-sm" />
                          <Textarea value={editForm.answer} onChange={(e) => setEditForm(prev => ({ ...prev, answer: e.target.value }))} placeholder="Answer" rows={2} className="text-sm" />
                          <div className="flex gap-2">
                            <Button size="sm" onClick={handleSaveEdit} className="tracking-wide"><FiCheck className="w-3 h-3 mr-1" /> Save</Button>
                            <Button size="sm" variant="outline" onClick={() => setEditingFaqId(null)} className="tracking-wide"><FiX className="w-3 h-3 mr-1" /> Cancel</Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <Badge variant="secondary" className="mb-2 text-xs tracking-wide">{faq.category}</Badge>
                            <p className="text-sm font-medium tracking-wide leading-relaxed">{faq.question}</p>
                            <p className="text-sm text-muted-foreground tracking-wide leading-relaxed mt-1">{faq.answer}</p>
                          </div>
                          <div className="flex gap-1 shrink-0">
                            <button onClick={() => handleEditFaq(faq)} className="p-1.5 rounded hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground">
                              <FiEdit className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => handleDeleteFaq(faq.id)} className="p-1.5 rounded hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive">
                              <FiTrash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Right: Chat + KB Upload */}
        <div className="space-y-6">
          <Card className="shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="font-serif tracking-wide">FAQ Assistant</CardTitle>
              <CardDescription className="tracking-wide">Chat with the AI to draft, update, or organize FAQ content</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[320px] mb-4">
                <div className="space-y-4 pr-4">
                  {chatMessages.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <FiMessageSquare className="w-8 h-8 mx-auto mb-3 opacity-40" />
                      <p className="text-sm tracking-wide">Start a conversation with the FAQ assistant.</p>
                      <p className="text-xs tracking-wide mt-1">Try: &quot;Create FAQ entries about our refund policy&quot;</p>
                    </div>
                  ) : (
                    chatMessages.map((msg) => (
                      <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] rounded-lg p-3 ${msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-secondary'}`}>
                          <div className="text-sm tracking-wide leading-relaxed">{renderMarkdown(msg.content)}</div>
                          {Array.isArray(msg?.faqEntries) && msg.faqEntries.length > 0 && (
                            <div className="mt-3 space-y-2 border-t border-border/30 pt-3">
                              <p className="text-xs font-medium tracking-wide">Added FAQ Entries:</p>
                              {msg.faqEntries.map((entry) => (
                                <div key={entry.id} className="text-xs bg-background/50 rounded p-2">
                                  <Badge variant="outline" className="text-[10px] mb-1">{entry.category}</Badge>
                                  <p className="font-medium">{entry.question}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                  {chatLoading && (
                    <div className="flex justify-start">
                      <div className="bg-secondary rounded-lg p-3 flex items-center gap-2">
                        <FiLoader className="w-4 h-4 animate-spin" />
                        <span className="text-sm text-muted-foreground tracking-wide">Thinking...</span>
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>
              </ScrollArea>
              <div className="flex gap-2">
                <Input
                  placeholder="Ask about FAQs..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage() } }}
                  disabled={chatLoading}
                />
                <Button onClick={handleSendMessage} disabled={chatLoading || !chatInput.trim()} size="icon">
                  <FiSend className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="font-serif tracking-wide text-base">Knowledge Base Documents</CardTitle>
              <CardDescription className="tracking-wide">Upload FAQ documents to train the voice receptionist</CardDescription>
            </CardHeader>
            <CardContent>
              <KnowledgeBaseUpload ragId={RAG_ID} />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Agent Status for FAQ page */}
      <Card className="shadow-sm">
        <CardContent className="p-4">
          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${activeAgentId === FAQ_AGENT_ID ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
              <span className="text-muted-foreground tracking-wide">FAQ Management Agent</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ============================================================
// SETTINGS SCREEN
// ============================================================

function SettingsScreen() {
  const [greeting, setGreeting] = useState('Thank you for calling! I am your AI receptionist. How may I assist you today?')
  const [businessHours, setBusinessHours] = useState<BusinessHours[]>(INITIAL_BUSINESS_HOURS)
  const [transferRules, setTransferRules] = useState<TransferRule[]>(INITIAL_TRANSFER_RULES)
  const [transferNumber, setTransferNumber] = useState('+1 (555) 000-1234')
  const [saveSuccess, setSaveSuccess] = useState(false)

  const handleSave = () => {
    setSaveSuccess(true)
    setTimeout(() => setSaveSuccess(false), 3000)
  }

  const toggleDay = (index: number) => {
    setBusinessHours(prev => prev.map((h, i) => i === index ? { ...h, enabled: !h.enabled } : h))
  }

  const updateHours = (index: number, field: 'open' | 'close', value: string) => {
    setBusinessHours(prev => prev.map((h, i) => i === index ? { ...h, [field]: value } : h))
  }

  const toggleTransferRule = (ruleId: string) => {
    setTransferRules(prev => prev.map(r => r.id === ruleId ? { ...r, enabled: !r.enabled } : r))
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-serif font-semibold tracking-wide">Settings</h2>
        <p className="text-sm text-muted-foreground tracking-wide leading-relaxed mt-1">Configure your AI receptionist behavior and preferences</p>
      </div>

      {saveSuccess && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 border border-green-200 text-green-800 text-sm">
          <FiCheck className="w-4 h-4 shrink-0" />
          <span className="tracking-wide">Settings saved successfully.</span>
        </div>
      )}

      {/* Greeting Message */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="font-serif tracking-wide text-base">Greeting Message</CardTitle>
          <CardDescription className="tracking-wide">Customize the opening message for incoming calls</CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea value={greeting} onChange={(e) => setGreeting(e.target.value)} rows={3} className="leading-relaxed tracking-wide" />
        </CardContent>
      </Card>

      {/* Business Hours */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="font-serif tracking-wide text-base">Business Hours</CardTitle>
          <CardDescription className="tracking-wide">Set your operating hours for each day of the week</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {businessHours.map((hours, index) => (
              <div key={hours.day} className="flex items-center gap-4 flex-wrap">
                <div className="w-28 flex items-center gap-3">
                  <Switch checked={hours.enabled} onCheckedChange={() => toggleDay(index)} />
                  <span className={`text-sm tracking-wide ${hours.enabled ? 'text-foreground' : 'text-muted-foreground'}`}>{hours.day}</span>
                </div>
                {hours.enabled ? (
                  <div className="flex items-center gap-2">
                    <Input type="time" value={hours.open} onChange={(e) => updateHours(index, 'open', e.target.value)} className="w-[130px] text-sm" />
                    <span className="text-muted-foreground text-sm">to</span>
                    <Input type="time" value={hours.close} onChange={(e) => updateHours(index, 'close', e.target.value)} className="w-[130px] text-sm" />
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground tracking-wide">Closed</span>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Transfer Rules */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="font-serif tracking-wide text-base">Transfer Rules</CardTitle>
          <CardDescription className="tracking-wide">Configure when calls should be transferred to a human agent</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {transferRules.map((rule) => (
              <div key={rule.id} className="flex items-start gap-4 p-3 rounded-lg bg-secondary/50">
                <Switch checked={rule.enabled} onCheckedChange={() => toggleTransferRule(rule.id)} className="mt-0.5" />
                <div>
                  <p className="text-sm font-medium tracking-wide">{rule.name}</p>
                  <p className="text-xs text-muted-foreground tracking-wide leading-relaxed mt-0.5">{rule.description}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Google Calendar */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="font-serif tracking-wide text-base">Google Calendar</CardTitle>
          <CardDescription className="tracking-wide">Calendar integration for appointment booking</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 p-3 rounded-lg bg-green-50 border border-green-200">
            <div className="p-2 rounded-full bg-green-100">
              <FiCheck className="w-4 h-4 text-green-700" />
            </div>
            <div>
              <p className="text-sm font-medium tracking-wide text-green-800">Calendar Connected</p>
              <p className="text-xs text-green-700 tracking-wide">Google Calendar is linked and syncing appointments</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Human Transfer Number */}
      <Card className="shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="font-serif tracking-wide text-base">Human Transfer Number</CardTitle>
          <CardDescription className="tracking-wide">Phone number to transfer calls when human assistance is needed</CardDescription>
        </CardHeader>
        <CardContent>
          <Input type="tel" value={transferNumber} onChange={(e) => setTransferNumber(e.target.value)} placeholder="+1 (555) 000-0000" className="max-w-xs" />
        </CardContent>
      </Card>

      <Button onClick={handleSave} className="tracking-wide">
        <FiCheck className="w-4 h-4 mr-2" /> Save Settings
      </Button>
    </div>
  )
}

// ============================================================
// VOICE CALL WIDGET
// ============================================================

function VoiceCallWidget() {
  const [isOpen, setIsOpen] = useState(false)
  const [callStatus, setCallStatus] = useState<'idle' | 'connecting' | 'active' | 'ended'>('idle')
  const [isMuted, setIsMuted] = useState(false)
  const isMutedRef = useRef(false)
  const [transcript, setTranscript] = useState<Array<{ role: string; text: string }>>([])
  const [isThinking, setIsThinking] = useState(false)
  const [callDuration, setCallDuration] = useState(0)
  const [callError, setCallError] = useState<string | null>(null)

  const wsRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const silentGainRef = useRef<GainNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const nextPlayTimeRef = useRef(0)
  const sampleRateRef = useRef(24000)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const transcriptEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [transcript, isThinking])

  useEffect(() => {
    isMutedRef.current = isMuted
  }, [isMuted])

  useEffect(() => {
    if (callStatus === 'active') {
      timerRef.current = setInterval(() => {
        setCallDuration(prev => prev + 1)
      }, 1000)
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [callStatus])

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  const playAudioChunk = useCallback((base64Audio: string, sampleRate: number) => {
    if (!audioContextRef.current) return
    try {
      const binaryString = atob(base64Audio)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }
      const pcm16 = new Int16Array(bytes.buffer)
      const float32 = new Float32Array(pcm16.length)
      for (let i = 0; i < pcm16.length; i++) {
        float32[i] = pcm16[i] / 32768
      }
      const buffer = audioContextRef.current.createBuffer(1, float32.length, sampleRate)
      buffer.copyToChannel(float32, 0)
      const sNode = audioContextRef.current.createBufferSource()
      sNode.buffer = buffer
      sNode.connect(audioContextRef.current.destination)
      const now = audioContextRef.current.currentTime
      const startTime = Math.max(now, nextPlayTimeRef.current)
      sNode.start(startTime)
      nextPlayTimeRef.current = startTime + buffer.duration
    } catch {
      /* ignore audio decode errors */
    }
  }, [])

  const endCall = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }
    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }
    if (sourceNodeRef.current) {
      sourceNodeRef.current.disconnect()
      sourceNodeRef.current = null
    }
    if (silentGainRef.current) {
      silentGainRef.current.disconnect()
      silentGainRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {})
      audioContextRef.current = null
    }
    nextPlayTimeRef.current = 0
    setCallStatus('ended')
    setIsThinking(false)
  }, [])

  const startCall = useCallback(async () => {
    setCallStatus('connecting')
    setCallError(null)
    setTranscript([])
    setCallDuration(0)
    nextPlayTimeRef.current = 0

    try {
      const res = await fetch('https://voice-sip.studio.lyzr.ai/session/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: VOICE_AGENT_ID }),
      })

      if (!res.ok) {
        throw new Error('Failed to start voice session')
      }

      const data = await res.json()
      const wsUrl = data?.wsUrl
      const sampleRate = data?.audioConfig?.sampleRate ?? 24000
      sampleRateRef.current = sampleRate

      if (!wsUrl) {
        throw new Error('No WebSocket URL received from server')
      }

      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = async () => {
        setCallStatus('active')
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
          streamRef.current = stream
          const audioContext = new AudioContext({ sampleRate })
          audioContextRef.current = audioContext
          const source = audioContext.createMediaStreamSource(stream)
          sourceNodeRef.current = source
          const processor = audioContext.createScriptProcessor(4096, 1, 1)
          processorRef.current = processor
          const silentGain = audioContext.createGain()
          silentGain.gain.value = 0
          silentGainRef.current = silentGain
          source.connect(processor)
          processor.connect(silentGain)
          silentGain.connect(audioContext.destination)

          processor.onaudioprocess = (e) => {
            if (isMutedRef.current) return
            if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return
            const pcm = e.inputBuffer.getChannelData(0)
            const pcm16 = new Int16Array(pcm.length)
            for (let i = 0; i < pcm.length; i++) {
              pcm16[i] = Math.max(-32768, Math.min(32767, Math.floor(pcm[i] * 32768)))
            }
            const base64 = btoa(String.fromCharCode(...new Uint8Array(pcm16.buffer)))
            wsRef.current.send(JSON.stringify({ type: 'audio', audio: base64, sampleRate }))
          }
        } catch {
          setCallError('Microphone access denied. Please allow microphone access and try again.')
          endCall()
        }
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          switch (msg.type) {
            case 'audio':
              if (msg.audio) {
                playAudioChunk(msg.audio, sampleRateRef.current)
              }
              break
            case 'transcript':
              setIsThinking(false)
              if (msg.text) {
                setTranscript(prev => [...prev, { role: msg.role || 'assistant', text: msg.text }])
              }
              break
            case 'thinking':
              setIsThinking(true)
              break
            case 'clear':
              setIsThinking(false)
              break
            case 'error':
              setCallError(msg.message || 'An error occurred during the call')
              break
          }
        } catch {
          /* ignore parse errors */
        }
      }

      ws.onerror = () => {
        setCallError('WebSocket connection error')
        setCallStatus('ended')
      }

      ws.onclose = () => {
        if (callStatus !== 'ended') {
          setCallStatus('ended')
        }
      }
    } catch (err) {
      setCallError(err instanceof Error ? err.message : 'Failed to start call')
      setCallStatus('ended')
    }
  }, [playAudioChunk, endCall, callStatus])

  const toggleMute = useCallback(() => {
    setIsMuted(prev => !prev)
  }, [])

  const resetCall = useCallback(() => {
    setCallStatus('idle')
    setTranscript([])
    setCallDuration(0)
    setCallError(null)
    setIsThinking(false)
  }, [])

  useEffect(() => {
    return () => {
      if (wsRef.current) wsRef.current.close()
      if (processorRef.current) processorRef.current.disconnect()
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop())
      if (audioContextRef.current) audioContextRef.current.close().catch(() => {})
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [])

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-24 right-6 z-50 p-4 rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 transition-all duration-300 hover:scale-105"
        title="Start Voice Call"
      >
        <FiPhone className="w-6 h-6" />
      </button>
    )
  }

  return (
    <div className="fixed bottom-24 right-6 z-50 w-80 bg-card border border-border/50 rounded-2xl shadow-xl overflow-hidden">
      {/* Header */}
      <div className="bg-primary text-primary-foreground px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FiPhoneCall className="w-4 h-4" />
          <span className="text-sm font-medium tracking-wide">Voice Receptionist</span>
        </div>
        <div className="flex items-center gap-2">
          {callStatus === 'active' && (
            <span className="text-xs tracking-wide opacity-80">{formatDuration(callDuration)}</span>
          )}
          <button onClick={() => { if (callStatus === 'active') endCall(); setIsOpen(false); if (callStatus !== 'active') resetCall() }} className="p-1 hover:bg-white/10 rounded transition-colors">
            <FiX className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-4">
        {callStatus === 'idle' && (
          <div className="text-center py-6">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <FiPhone className="w-7 h-7 text-primary" />
            </div>
            <p className="text-sm font-medium tracking-wide mb-1">Ready to Call</p>
            <p className="text-xs text-muted-foreground tracking-wide mb-4">Connect with the AI receptionist</p>
            <Button onClick={startCall} className="w-full tracking-wide">
              <FiPhone className="w-4 h-4 mr-2" /> Start Call
            </Button>
          </div>
        )}

        {callStatus === 'connecting' && (
          <div className="text-center py-6">
            <div className="w-16 h-16 rounded-full bg-amber-50 flex items-center justify-center mx-auto mb-4">
              <FiLoader className="w-7 h-7 text-amber-600 animate-spin" />
            </div>
            <p className="text-sm font-medium tracking-wide mb-1">Connecting...</p>
            <p className="text-xs text-muted-foreground tracking-wide">Setting up your voice session</p>
          </div>
        )}

        {callStatus === 'active' && (
          <div>
            {/* Audio visualization indicator */}
            <div className="flex items-center justify-center gap-1 mb-3">
              <div className="w-1 h-3 bg-primary rounded-full animate-pulse" />
              <div className="w-1 h-5 bg-primary rounded-full animate-pulse" style={{ animationDelay: '75ms' }} />
              <div className="w-1 h-4 bg-primary rounded-full animate-pulse" style={{ animationDelay: '150ms' }} />
              <div className="w-1 h-6 bg-primary rounded-full animate-pulse" style={{ animationDelay: '225ms' }} />
              <div className="w-1 h-3 bg-primary rounded-full animate-pulse" style={{ animationDelay: '300ms' }} />
              <div className="w-1 h-5 bg-primary rounded-full animate-pulse" style={{ animationDelay: '375ms' }} />
              <div className="w-1 h-4 bg-primary rounded-full animate-pulse" style={{ animationDelay: '450ms' }} />
              <span className="ml-2 text-xs text-muted-foreground tracking-wide">Live</span>
            </div>

            <ScrollArea className="h-48 mb-3">
              <div className="space-y-2 pr-2">
                {transcript.length === 0 && !isThinking ? (
                  <p className="text-xs text-muted-foreground text-center tracking-wide py-4">Listening... Speak to begin.</p>
                ) : (
                  transcript.map((t, idx) => (
                    <div key={idx} className={`flex gap-2 ${t.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] text-xs p-2 rounded-lg ${t.role === 'user' ? 'bg-primary/10 text-foreground' : 'bg-secondary text-foreground'}`}>
                        <span className={`text-[10px] font-medium block mb-0.5 ${t.role === 'user' ? 'text-primary' : 'text-accent'}`}>
                          {t.role === 'user' ? 'You' : 'AI'}
                        </span>
                        {t.text}
                      </div>
                    </div>
                  ))
                )}
                {isThinking && (
                  <div className="flex justify-start">
                    <div className="bg-secondary text-foreground text-xs p-2 rounded-lg flex items-center gap-1.5">
                      <FiLoader className="w-3 h-3 animate-spin" />
                      <span>Thinking...</span>
                    </div>
                  </div>
                )}
                <div ref={transcriptEndRef} />
              </div>
            </ScrollArea>

            <div className="flex items-center justify-center gap-4">
              <button onClick={toggleMute} className={`p-3 rounded-full transition-all duration-200 ${isMuted ? 'bg-destructive text-destructive-foreground' : 'bg-secondary text-foreground hover:bg-secondary/80'}`}>
                {isMuted ? <FiMicOff className="w-5 h-5" /> : <FiMic className="w-5 h-5" />}
              </button>
              <button onClick={endCall} className="p-3 rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-all duration-200">
                <FiPhoneOff className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {callStatus === 'ended' && (
          <div className="text-center py-6">
            <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mx-auto mb-4">
              <FiPhoneOff className="w-7 h-7 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium tracking-wide mb-1">Call Ended</p>
            {callDuration > 0 && (
              <p className="text-xs text-muted-foreground tracking-wide mb-1">Duration: {formatDuration(callDuration)}</p>
            )}
            {transcript.length > 0 && (
              <p className="text-xs text-muted-foreground tracking-wide mb-3">{transcript.length} message{transcript.length !== 1 ? 's' : ''} exchanged</p>
            )}
            <Button onClick={resetCall} variant="outline" className="w-full tracking-wide">
              <FiPhone className="w-4 h-4 mr-2" /> New Call
            </Button>
          </div>
        )}

        {callError && (
          <div className="mt-3 p-2 rounded-lg bg-destructive/10 border border-destructive/20">
            <p className="text-xs text-destructive tracking-wide">{callError}</p>
          </div>
        )}
      </div>
    </div>
  )
}

// ============================================================
// AGENT STATUS PANEL
// ============================================================

function AgentStatusPanel({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: VOICE_AGENT_ID, name: 'Voice Receptionist Agent', purpose: 'Handles inbound voice calls, answers FAQs, books appointments, and transfers calls' },
    { id: FAQ_AGENT_ID, name: 'FAQ Management Agent', purpose: 'Assists in drafting, updating, and organizing FAQ content for the knowledge base' },
  ]

  return (
    <Card className="shadow-sm">
      <CardContent className="p-4">
        <p className="text-xs font-medium text-muted-foreground tracking-wide uppercase mb-3">Agent Status</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {agents.map(agent => (
            <div key={agent.id} className="flex items-start gap-3 p-3 rounded-lg bg-secondary/50 border border-border/20">
              <div className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${activeAgentId === agent.id ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
              <div className="min-w-0">
                <p className="text-sm font-medium tracking-wide truncate">{agent.name}</p>
                <p className="text-xs text-muted-foreground tracking-wide leading-relaxed mt-0.5">{agent.purpose}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================
// MAIN PAGE COMPONENT
// ============================================================

export default function Page() {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard')
  const [sampleMode, setSampleMode] = useState(false)

  return (
    <InlineErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        {/* Sidebar */}
        <AppSidebar activeScreen={activeScreen} setActiveScreen={setActiveScreen} />

        {/* Main Content */}
        <div className="flex-1 min-h-screen overflow-y-auto">
          {/* Top Bar */}
          <div className="sticky top-0 z-30 bg-background/80 backdrop-blur-sm border-b border-border/30 px-6 py-3 flex items-center justify-between">
            <div />
            <div className="flex items-center gap-3">
              <Label htmlFor="sample-toggle" className="text-sm text-muted-foreground tracking-wide cursor-pointer">Sample Data</Label>
              <Switch id="sample-toggle" checked={sampleMode} onCheckedChange={setSampleMode} />
            </div>
          </div>

          {/* Page Content */}
          <div className="p-6">
            {activeScreen === 'dashboard' && (
              <DashboardScreen
                calls={MOCK_CALLS}
                appointments={MOCK_APPOINTMENTS}
                sampleMode={sampleMode}
                setActiveScreen={setActiveScreen}
              />
            )}
            {activeScreen === 'history' && (
              <CallHistoryScreen calls={MOCK_CALLS} sampleMode={sampleMode} />
            )}
            {activeScreen === 'faq' && (
              <FAQManagementScreen sampleMode={sampleMode} />
            )}
            {activeScreen === 'settings' && (
              <SettingsScreen />
            )}

            {/* Agent Status */}
            <div className="mt-8">
              <AgentStatusPanel activeAgentId={null} />
            </div>
          </div>
        </div>

        {/* Voice Call Widget */}
        <VoiceCallWidget />
      </div>
    </InlineErrorBoundary>
  )
}
