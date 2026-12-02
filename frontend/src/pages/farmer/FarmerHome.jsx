import { useState } from 'react'
import { CheckCircle2, Home, MessageSquare, Calendar, IndianRupee, Truck } from 'lucide-react'
import LightShell from '../../components/layout/LightShell.jsx'
import { Card } from '../../components/ui/Card.jsx'
import { StatusChip } from '../../components/ui/StatusChip.jsx'
import { SampleBadge, Toast } from '../../components/ui/Feedback.jsx'
import { useAuth } from '../../lib/auth.jsx'
import { useDecision, useMatches, useVillage } from '../../hooks/useCompassData.js'
import { api } from '../../lib/api.js'
import { formatFullDate, inr, rupees } from '../../lib/format.js'

const NAV = [{ to: '/farmer', label: 'My Field', icon: Home, end: true }]

export default function FarmerHome() {
  const { user } = useAuth()
  const villageId = user?.village_id || 'PB-SNG-0142'
  const { data: village } = useVillage(villageId)
  const { data: decision } = useDecision(villageId)
  const { data: mData } = useMatches({ village_id: villageId })

  const [confirmed, setConfirmed] = useState(false)
  const [lang, setLang] = useState('pa')
  const [toast, setToast] = useState(null)

  const match = mData?.items?.[0]
  const netEarn = match?.net_to_farmers_inr || 131200

  const smsPreview =
    lang === 'pa'
      ? `ਖੁਸ਼ਖਬਰੀ! ${match?.buyer?.name || 'Verbio India Biogas'} ਤੁਹਾਡੀ ਪਰਾਲੀ ${match?.pickup_date || '2026-10-25'} ਨੂੰ ਚੁੱਕੇਗਾ। ਤੁਹਾਨੂੰ ${rupees(match?.price_per_tonne_inr || 1920)} ਪ੍ਰਤੀ ਟਨ ਮਿਲੇਗਾ।`
      : lang === 'hi'
        ? `शुभ समाचार! ${match?.buyer?.name || 'Verbio India Biogas'} आपकी पराली ${match?.pickup_date || '2026-10-25'} को उठाएगा। आपको ${rupees(match?.price_per_tonne_inr || 1920)} प्रति टन मिलेगा।`
        : `Good news! ${match?.buyer?.name || 'Verbio India Biogas'} will collect your straw on ${match?.pickup_date || '2026-10-25'} at ${rupees(match?.price_per_tonne_inr || 1920)}/tonne.`

  const handleConfirm = async () => {
    if (!match) return
    await api.confirmMatch(match.match_id)
    setConfirmed(true)
    setToast('Pickup confirmed! SMS/WhatsApp receipt queued.')
    setTimeout(() => setToast(null), 3200)
  }

  return (
    <LightShell
      title="My Field"
      navItems={NAV}
      footerNote={<SampleBadge />}
    >
      <div className="max-w-[780px] mx-auto space-y-4">
        {/* Hero Recommendation Card */}
        <Card className="p-5 bg-gradient-to-br from-[#12301F] to-[#1F7A4A] text-white border-0">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#A7E3C0]">
              Best choice for your field • {village?.village_name || villageId}
            </span>
            <StatusChip status={confirmed ? 'CONFIRMED' : (match?.status || 'PROPOSED')} />
          </div>

          <h2 className="text-[24px] font-extrabold mt-2">
            Sell Straw to {match?.buyer?.name || 'Verbio India Biogas'}
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t border-white/15">
            <div>
              <p className="text-[11px] text-[#C6EBD5] flex items-center gap-1">
                <IndianRupee size={12} /> Estimated Net Income
              </p>
              <p className="text-[22px] font-extrabold tabular-nums mt-0.5">{rupees(netEarn)}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#C6EBD5] flex items-center gap-1">
                <Calendar size={12} /> Pickup Date
              </p>
              <p className="text-[16px] font-bold mt-1">
                {formatFullDate(match?.pickup_date || '2026-10-25')}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-[11px] text-[#C6EBD5] flex items-center gap-1">
                <Truck size={12} /> Rate &amp; Volume
              </p>
              <p className="text-[15px] font-bold mt-1 tabular-nums">
                {inr(match?.tonnes || 410)} T @ {rupees(match?.price_per_tonne_inr || 1920)}/t
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={confirmed}
            onClick={handleConfirm}
            className="mt-5 w-full h-11 rounded-[10px] bg-white text-[#12301F] hover:bg-[#EDF4EC] font-bold text-[13.5px] inline-flex items-center justify-center gap-2 disabled:opacity-75"
          >
            <CheckCircle2 size={16} className="text-[#1F7A4A]" />
            <span>{confirmed ? 'Pickup Confirmed' : 'Confirm Pickup Slot'}</span>
          </button>
        </Card>

        {/* Harvest -> Collection -> Payment Timeline */}
        <Card className="p-4">
          <h3 className="text-[14px] font-bold text-[#16231C] mb-3">
            Harvest → Collection → Payment
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[12px]">
            <div className="p-3 rounded-[10px] bg-[#F4F7F1] border border-[#E3EAE0]">
              <p className="font-bold text-[#1F7A4A]">1. Harvest Ready</p>
              <p className="text-[#5B6B61] mt-1">
                Expected window: {formatFullDate(village?.expected_harvest_date || '2026-10-22')}
              </p>
            </div>
            <div className="p-3 rounded-[10px] bg-[#F4F7F1] border border-[#E3EAE0]">
              <p className="font-bold text-[#1F7A4A]">2. Baler &amp; Truck Collection</p>
              <p className="text-[#5B6B61] mt-1">
                Baler {match?.baler?.id || 'BL-04'} • Truck {match?.truck?.id || 'TR-18'}
              </p>
            </div>
            <div className="p-3 rounded-[10px] bg-[#F4F7F1] border border-[#E3EAE0]">
              <p className="font-bold text-[#1F7A4A]">3. Direct DBT Payment</p>
              <p className="text-[#5B6B61] mt-1">
                Break-even: {rupees(decision?.break_even_price_per_tonne_inr || 880)}/t
              </p>
            </div>
          </div>
        </Card>

        {/* SMS / WhatsApp Preview */}
        <Card className="p-4">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-[14px] font-bold text-[#16231C] flex items-center gap-1.5">
              <MessageSquare size={15} className="text-[#1F7A4A]" /> SMS / WhatsApp Preview
            </h3>
            <div className="flex gap-1.5 text-[11px] font-semibold">
              {['pa', 'hi', 'en'].map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2 py-0.5 rounded ${
                    lang === code ? 'bg-[#1F7A4A] text-white' : 'bg-[#F4F7F1] text-[#5B6B61]'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <p className="p-3 rounded-[10px] bg-[#F4F7F1] border border-[#E3EAE0] text-[12.5px] text-[#16231C] leading-relaxed">
            {smsPreview}
          </p>
        </Card>
      </div>
      <Toast message={toast} onClose={() => setToast(null)} />
    </LightShell>
  )
}
