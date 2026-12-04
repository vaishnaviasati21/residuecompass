import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, MessageSquare, Sprout, Truck, XCircle } from 'lucide-react'
import { SunehriShell } from '../../components/layout/SunehriShell.jsx'
import { ConfidenceBadge, DataSourceBadge, StatusChip } from '../../components/ui/Badges.jsx'
import { EmptyState, ErrorBanner, Skeleton } from '../../components/ui/Feedback.jsx'
import { api } from '../../lib/api.js'
import { useAuth } from '../../lib/auth.jsx'
import { formatDate, formatINR, formatTonnes } from '../../lib/format.js'
import { setLanguage } from '../../i18n/index.js'

const STAGES = ['assigned', 'baled', 'in_transit', 'delivered']

const PLAIN_ADVICE = {
  en: {
    keep: 'Keep straw on-farm (mulching/incorporation) — soil nutrient value outweighs current buyer offers.',
    sell: 'Sell straw to a verified buyer — net revenue exceeds on-farm retention and fodder.',
    feed: 'Use straw as dairy fodder — local cattle feed value gives the highest net return.',
  },
  hi: {
    keep: 'पराली खेत में रखें (मल्चिंग) — मिट्टी के पोषक तत्वों का मूल्य वर्तमान खरीद प्रस्ताव से अधिक है।',
    sell: 'खरीदार को पराली बेचें — शुद्ध आय खेत में रखने या चारे से अधिक है।',
    feed: 'पशु चारे के रूप में उपयोग करें — स्थानीय डेयरी चारा मूल्य सबसे अधिक लाभ देता है।',
  },
  pa: {
    keep: 'ਪਰਾਲੀ ਖੇਤ ਵਿੱਚ ਰੱਖੋ (ਮਲਚਿੰਗ) — ਮਿੱਟੀ ਦੇ ਪੋਸ਼ਕ ਤੱਤਾਂ ਦਾ ਮੁੱਲ ਮੌਜੂਦਾ ਖਰੀਦਦਾਰ ਦੀ ਕੀਮਤ ਤੋਂ ਵੱਧ ਹੈ।',
    sell: 'ਖਰੀਦਦਾਰ ਨੂੰ ਪਰਾਲੀ ਵੇਚੋ — ਸ਼ੁੱਧ ਆਮਦਨ ਖੇਤ ਵਿੱਚ ਰੱਖਣ ਜਾਂ ਚਾਰੇ ਨਾਲੋਂ ਵੱਧ ਹੈ।',
    feed: 'ਪਸ਼ੂ ਚਾਰੇ ਵਜੋਂ ਵਰਤੋਂ ਕਰੋ — ਸਥਾਨਕ ਡੇਅਰੀ ਚਾਰੇ ਦਾ ਮੁੱਲ ਸਭ ਤੋਂ ਵੱਧ ਲਾਭ ਦਿੰਦਾ ਹੈ।',
  },
}

export default function FarmerHome() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const villageId = user?.village_id
  const [previewLang, setPreviewLang] = useState('pa')
  const [actionErr, setActionErr] = useState(null)

  useEffect(() => {
    if (!localStorage.getItem('sunehri_lang')) {
      setLanguage('pa')
    }
  }, [])

  const fcQ = useQuery({
    queryKey: ['farmer-forecast', villageId],
    queryFn: () => api.forecast(villageId),
    enabled: Boolean(villageId),
  })
  const decQ = useQuery({
    queryKey: ['farmer-decision', villageId],
    queryFn: () => api.decision(villageId),
    enabled: Boolean(villageId),
  })
  const matchQ = useQuery({
    queryKey: ['farmer-matches', villageId],
    queryFn: () => api.matches({ village_id: villageId, limit: 20 }),
    enabled: Boolean(villageId),
  })
  const notifQ = useQuery({
    queryKey: ['farmer-notifs'],
    queryFn: () => api.notifications({ limit: 10 }),
  })

  const confirmMut = useMutation({
    mutationFn: (id) => api.confirmMatch(id),
    onSuccess: () => {
      setActionErr(null)
      qc.invalidateQueries({ queryKey: ['farmer-matches'] })
    },
    onError: (e) => setActionErr(e),
  })
  const cancelMut = useMutation({
    mutationFn: (id) => api.cancelMatch(id),
    onSuccess: () => {
      setActionErr(null)
      qc.invalidateQueries({ queryKey: ['farmer-matches'] })
    },
    onError: (e) => setActionErr(e),
  })

  const fc = fcQ.data
  const dec = decQ.data
  const activeMatch = (matchQ.data || []).find((m) => m.status !== 'CANCELLED') || (matchQ.data || [])[0]

  const smsPreview = activeMatch
    ? {
        en: `Sunehri: Good news! ${activeMatch.buyer.name} will collect your paddy straw on ${activeMatch.pickup_date}. You will receive ₹${activeMatch.price_per_tonne_inr}/tonne.`,
        hi: `सुनेहरी: शुभ समाचार! ${activeMatch.buyer.name} ${activeMatch.pickup_date} को आपकी पराली उठाएगा। आपको ₹${activeMatch.price_per_tonne_inr}/टन मिलेगा।`,
        pa: `ਸੁਨੇਹਰੀ: ਖੁਸ਼ਖਬਰੀ! ${activeMatch.buyer.name} ${activeMatch.pickup_date} ਨੂੰ ਤੁਹਾਡੀ ਪਰਾਲੀ ਚੁੱਕੇਗਾ। ਤੁਹਾਨੂੰ ₹${activeMatch.price_per_tonne_inr}/ਟਨ ਮਿਲੇਗਾ।`,
      }[previewLang]
    : null

  return (
    <SunehriShell title={fc ? `${fc.village_name} (${fc.district})` : 'My Village'}>
      {(fcQ.error || decQ.error || actionErr) && (
        <ErrorBanner error={actionErr || fcQ.error || decQ.error} />
      )}

      {!villageId ? (
        <EmptyState title="No village assigned to your account" />
      ) : (
        <div className="max-w-2xl mx-auto space-y-4">
          {/* Harvest & Straw Card */}
          <div className="glass-panel p-5 space-y-3">
            {fcQ.isLoading ? (
              <Skeleton className="h-28" />
            ) : fc ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#E6F2EA]">
                    <Sprout className="h-5 w-5 text-[#22C55E]" />
                    <span>Harvest &amp; Straw Estimate</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <ConfidenceBadge tag={fc.confidence.tag} reasons={fc.confidence.reasons} />
                    <DataSourceBadge source={fc.data_source} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-3.5">
                    <div className="text-xs text-[#8FA699]">Expected Harvest</div>
                    <div className="text-xl font-extrabold text-[#F5B301] mt-1">
                      {formatDate(fc.harvest.expected_date)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-3.5">
                    <div className="text-xs text-[#8FA699]">Expected Straw</div>
                    <div className="text-xl font-extrabold text-[#22C55E] mt-1 tabular-nums">
                      {formatTonnes(fc.straw.expected_tonnes)}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <EmptyState title="No forecast yet for your village" />
            )}
          </div>

          {/* Recommended Action Card */}
          {dec && (
            <div className="glass-panel p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-[#8FA699] font-semibold">
                  Recommended Action
                </span>
                <DataSourceBadge source={dec.data_source} />
              </div>
              <div className="text-2xl font-extrabold uppercase text-[#22C55E]">{dec.best_option}</div>
              <p className="text-sm text-[#DCECE2]">{PLAIN_ADVICE[previewLang][dec.best_option]}</p>
              <div className="text-xs text-[#F5B301] font-semibold">
                Break-even selling price: {formatINR(dec.break_even_price_per_tonne_inr)}/t
              </div>
            </div>
          )}

          {/* Pickup Offer & Big Touch Confirm */}
          <div className="glass-panel p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#E6F2EA] flex items-center gap-2">
                <Truck className="h-5 w-5 text-[#F5B301]" />
                <span>Pickup Offer</span>
              </h2>
              {activeMatch && <StatusChip status={activeMatch.status} />}
            </div>

            {matchQ.isLoading ? (
              <Skeleton className="h-32" />
            ) : !activeMatch ? (
              <EmptyState title="No pickup offer assigned yet" />
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <div className="text-xs text-[#8FA699]">Buyer</div>
                    <div className="font-bold text-[#E6F2EA]">{activeMatch.buyer.name}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#8FA699]">Offer Price</div>
                    <div className="font-bold text-[#F5B301] tabular-nums">
                      {formatINR(activeMatch.price_per_tonne_inr)}/t
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-[#8FA699]">Pickup Date</div>
                    <div className="font-bold text-[#E6F2EA]">{formatDate(activeMatch.pickup_date)}</div>
                  </div>
                  <div>
                    <div className="text-xs text-[#8FA699]">Volume</div>
                    <div className="font-bold text-[#22C55E] tabular-nums">{formatTonnes(activeMatch.tonnes)}</div>
                  </div>
                </div>

                {/* Stage Tracker */}
                <div className="grid grid-cols-4 gap-1.5 pt-1">
                  {STAGES.map((st, idx) => {
                    const activeIdx = STAGES.indexOf(activeMatch.fulfilment_stage || 'assigned')
                    const done = idx <= activeIdx
                    return (
                      <div
                        key={st}
                        className={`rounded-lg py-1.5 text-center text-[10px] font-bold uppercase border ${
                          done
                            ? 'bg-[#1F7A4A]/30 border-[#22C55E] text-[#22C55E]'
                            : 'bg-[#0E1A15] border-[#1F3A2D] text-[#637D6F]'
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </div>
                    )
                  })}
                </div>

                {activeMatch.status === 'PROPOSED' && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => confirmMut.mutate(activeMatch.match_id)}
                      className="h-12 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#0B1411] font-extrabold text-sm flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 className="h-5 w-5" />
                      <span>Confirm Pickup</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => cancelMut.mutate(activeMatch.match_id)}
                      className="h-12 rounded-xl border border-red-500/40 bg-red-500/10 text-red-300 font-bold text-sm flex items-center justify-center gap-2"
                    >
                      <XCircle className="h-5 w-5" />
                      <span>Decline</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* SMS / WhatsApp Preview */}
          <div className="glass-panel p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#E6F2EA] flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[#22C55E]" />
                <span>SMS / WhatsApp Message Preview</span>
              </h2>
              <div className="flex gap-1">
                {['pa', 'hi', 'en'].map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setPreviewLang(l)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold uppercase ${
                      previewLang === l ? 'bg-[#1F7A4A] text-white' : 'bg-[#0E1A15] text-[#8FA699]'
                    }`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div className="rounded-xl bg-[#0E1A15] border border-[#1F3A2D] p-3.5 text-sm text-[#DCECE2]">
              {smsPreview || (notifQ.data?.items?.[0]?.body ?? 'No SMS messages yet.')}
            </div>
          </div>
        </div>
      )}
    </SunehriShell>
  )
}
