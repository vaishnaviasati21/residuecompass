const GREETINGS = {
  en: 'Welcome to SUNEHRI. ',
  hi: 'सुनहरी में आपका स्वागत है। ',
  pa: 'ਸੁਨਹਿਰੀ ਵਿੱਚ ਤੁਹਾਡਾ ਸੁਆਗਤ ਹੈ। ',
}

export function withGreeting(text, lang = 'en') {
  const clean = String(text || '').trim()
  if (!clean) return ''
  const greeting = GREETINGS[lang] || GREETINGS.en
  if (clean.startsWith(greeting.trim())) return clean
  return `${greeting}${clean}`
}

function optionName(key, lang) {
  const map = {
    en: { keep: 'Keep in Field (In-Situ)', sell: 'Sell to Buyer', feed: 'Feed / Fodder' },
    hi: { keep: 'खेत में रखें (इन-सीटू)', sell: 'खरीदार को बेचें', feed: 'पशु चारा' },
    pa: { keep: 'ਖੇਤ ਵਿੱਚ ਰੱਖੋ', sell: 'ਖਰੀਦਦਾਰ ਨੂੰ ਵੇਚੋ', feed: 'ਪਸ਼ੂ ਚਾਰਾ' },
  }
  return (map[lang] || map.en)[key] || key
}

function stageName(status, lang) {
  const s = String(status || 'GROWING').toUpperCase()
  const map = {
    en: { GROWING: 'growing', READY_SOON: 'ready soon for harvest', HARVESTED: 'already harvested' },
    hi: { GROWING: 'बढ़वार अवस्था में है', READY_SOON: 'कटाई के लिए तैयार होने वाला है', HARVESTED: 'कटाई हो चुकी है' },
    pa: { GROWING: 'ਵਧਣ ਦੀ ਅਵਸਥਾ ਵਿੱਚ ਹੈ', READY_SOON: 'ਵਾਢੀ ਲਈ ਤਿਆਰ ਹੋਣ ਵਾਲਾ ਹੈ', HARVESTED: 'ਵਾਢੀ ਹੋ ਚੁੱਕੀ ਹੈ' },
  }
  return (map[lang] || map.en)[s] || s
}

export function buildFarmerDailyVoiceSummary({ fc, dec, activeMatch, selectedDate, mode, lang = 'en' }) {
  if (!fc) return ''
  const vName = fc.village_name || fc.village_id || ''
  const tonnes = Math.round(Number(fc.straw?.expected_tonnes || 0))
  const days = fc.days_to_harvest
  const bestKey = dec?.best_option || 'sell'
  const bestLabel = optionName(bestKey, lang)
  const netPerTonne = Math.round(Number(dec?.per_tonne_inr?.[bestKey]?.net || 0))
  const totalNet = Math.round(netPerTonne * tonnes)
  const isReplay = mode === 'replay'

  if (lang === 'hi') {
    const modeTag = isReplay ? `खरीफ 2025 रीप्ले (${selectedDate})` : `लाइव अपडेट (${selectedDate})`
    const whenText =
      days > 0
        ? `आपकी फसल ${stageName(fc.harvest?.status, 'hi')} और कटाई में लगभग ${days} दिन बाकी हैं।`
        : `आपकी फसल ${stageName(fc.harvest?.status, 'hi')}।`
    const whyText = activeMatch
      ? `${bestLabel} सबसे अच्छा विकल्प है क्योंकि खरीदार पिकअप उपलब्ध है और गेहूँ बुवाई से पहले खेत खाली हो जाएगा।`
      : `${bestLabel} आज के सैटेलाइट और मौसम आकलन के अनुसार सबसे लाभदायक विकल्प है।`
    const moneyText = `अनुमानित पराली ${tonnes} टन है, जिससे लगभग ${netPerTonne} रुपये प्रति टन यानी कुल ${totalNet} रुपये की शुद्ध आय हो सकती है।`
    return withGreeting(`${modeTag}। ${vName} गाँव के लिए आज का सारांश: ${whenText} ${whyText} ${moneyText}`, 'hi')
  }

  if (lang === 'pa') {
    const modeTag = isReplay ? `ਖਰੀਫ 2025 ਰੀਪਲੇਅ (${selectedDate})` : `ਲਾਈਵ ਅੱਪਡੇਟ (${selectedDate})`
    const whenText =
      days > 0
        ? `ਤੁਹਾਡੀ ਫ਼ਸਲ ${stageName(fc.harvest?.status, 'pa')} ਅਤੇ ਵਾਢੀ ਵਿੱਚ ਲਗਭਗ ${days} ਦਿਨ ਬਾਕੀ ਹਨ।`
        : `ਤੁਹਾਡੀ ਫ਼ਸਲ ${stageName(fc.harvest?.status, 'pa')}।`
    const whyText = activeMatch
      ? `${bestLabel} ਸਭ ਤੋਂ ਵਧੀਆ ਵਿਕਲਪ ਹੈ ਕਿਉਂਕਿ ਖਰੀਦਦਾਰ ਪਿਕਅੱਪ ਉਪਲਬਧ ਹੈ ਅਤੇ ਕਣਕ ਦੀ ਬਿਜਾਈ ਤੋਂ ਪਹਿਲਾਂ ਖੇਤ ਤਿਆਰ ਹੋ ਜਾਵੇਗਾ।`
      : `${bestLabel} ਅੱਜ ਦੇ ਸੈਟੇਲਾਈਟ ਅਤੇ ਮੌਸਮ ਅਨੁਮਾਨ ਮੁਤਾਬਕ ਸਭ ਤੋਂ ਵਧੀਆ ਵਿਕਲਪ ਹੈ।`
    const moneyText = `ਅੰਦਾਜ਼ਨ ਪਰਾਲੀ ${tonnes} ਟਨ ਹੈ, ਜਿਸ ਨਾਲ ਲਗਭਗ ${netPerTonne} ਰੁਪਏ ਪ੍ਰਤੀ ਟਨ ਅਤੇ ਕੁੱਲ ${totalNet} ਰੁਪਏ ਦੀ ਸ਼ੁੱਧ ਕਮਾਈ ਹੋ ਸਕਦੀ ਹੈ।`
    return withGreeting(`${modeTag}। ${vName} ਪਿੰਡ ਲਈ ਅੱਜ ਦਾ ਸਾਰ: ${whenText} ${whyText} ${moneyText}`, 'pa')
  }

  const modeTag = isReplay ? `Kharif 2025 Replay (${selectedDate})` : `Live Update (${selectedDate})`
  const whenText =
    days > 0
      ? `Your paddy crop is currently ${stageName(fc.harvest?.status, 'en')}, with ${days} days left to harvest.`
      : `Your paddy crop is ${stageName(fc.harvest?.status, 'en')}.`
  const whyText = activeMatch
    ? `${bestLabel} is recommended because buyer pickup is available to clear the field before wheat sowing.`
    : `${bestLabel} is your top option based on today's Sentinel-2 crop stage and local market rates.`
  const moneyText = `Estimated residue is ${tonnes} tonnes, giving about ₹${netPerTonne} per tonne or ₹${totalNet} total net return.`
  return withGreeting(`${modeTag} for ${vName}: ${whenText} ${whyText} ${moneyText}`, 'en')
}

export function buildResidueOptionsVoiceSummary({ fc, dec, selectedDate, mode, lang = 'en' }) {
  if (!dec?.per_tonne_inr) return ''
  const tonnes = Math.round(Number(fc?.straw?.expected_tonnes || 0))
  const entries = ['keep', 'sell', 'feed']
    .map((k) => ({ key: k, net: Math.round(Number(dec.per_tonne_inr[k]?.net || 0)) }))
    .sort((a, b) => b.net - a.net)

  const best = entries[0]
  const runnerUp = entries[1]
  const bestLabel = optionName(best.key, lang)
  const runnerLabel = optionName(runnerUp.key, lang)
  const totalNet = Math.round(best.net * tonnes)
  const diff = best.net - runnerUp.net
  const isReplay = mode === 'replay'

  if (lang === 'hi') {
    const dateNote = isReplay ? `${selectedDate} रीप्ले के अनुसार` : `${selectedDate} के अनुसार`
    const why =
      best.key === 'sell'
        ? 'क्योंकि बेलिंग और परिवहन खर्च घटाने के बाद भी खरीदार से मिलने वाला शुद्ध लाभ सबसे अधिक है।'
        : best.key === 'keep'
          ? 'क्योंकि खाद और मिट्टी की उर्वरता बचत, बेलिंग व ढुलाई खर्च के बाद बेचने से बेहतर है।'
          : 'क्योंकि स्थानीय चारा मांग से मिलने वाला शुद्ध मूल्य अन्य विकल्पों से अधिक है।'
    return withGreeting(`${dateNote}, पराली के लिए नंबर 1 विकल्प ${bestLabel} है, जिसमें ${best.net} रुपये प्रति टन यानी लगभग ${totalNet} रुपये कुल शुद्ध लाभ मिलता है। यह बेहतर है ${why} दूसरे स्थान पर ${runnerLabel} है जिसमें ${runnerUp.net} रुपये प्रति टन मिलता है, यानी ${bestLabel} प्रति टन ${diff} रुपये अधिक देता है।`, 'hi')
  }

  if (lang === 'pa') {
    const dateNote = isReplay ? `${selectedDate} ਰੀਪਲੇਅ ਮੁਤਾਬਕ` : `${selectedDate} ਮੁਤਾਬਕ`
    const why =
      best.key === 'sell'
        ? 'ਕਿਉਂਕਿ ਬੇਲਿੰਗ ਅਤੇ ਆਵਾਜਾਈ ਖਰਚ ਘਟਾਉਣ ਤੋਂ ਬਾਅਦ ਵੀ ਖਰੀਦਦਾਰ ਤੋਂ ਸ਼ੁੱਧ ਮੁਨਾਫ਼ਾ ਸਭ ਤੋਂ ਵੱਧ ਹੈ।'
        : best.key === 'keep'
          ? 'ਕਿਉਂਕਿ ਖਾਦ ਅਤੇ ਜ਼ਮੀਨ ਦੀ ਉਪਜਾਊ ਸ਼ਕਤੀ ਦੀ ਬੱਚਤ, ਬੇਲਿੰਗ ਤੇ ਢੋਆ-ਢੁਆਈ ਖਰਚ ਤੋਂ ਬਾਅਦ ਵੇਚਣ ਨਾਲੋਂ ਵੱਧ ਹੈ।'
          : 'ਕਿਉਂਕਿ ਸਥਾਨਕ ਚਾਰੇ ਦੀ ਮੰਗ ਤੋਂ ਮਿਲਣ ਵਾਲੀ ਸ਼ੁੱਧ ਕਮਾਈ ਬਾਕੀ ਵਿਕਲਪਾਂ ਨਾਲੋਂ ਵੱਧ ਹੈ।'
    return withGreeting(`${dateNote}, ਪਰਾਲੀ ਲਈ ਨੰਬਰ 1 ਵਿਕਲਪ ${bestLabel} ਹੈ, ਜਿਸ ਵਿੱਚ ${best.net} ਰੁਪਏ ਪ੍ਰਤੀ ਟਨ ਅਤੇ ਕੁੱਲ ਲਗਭਗ ${totalNet} ਰੁਪਏ ਸ਼ੁੱਧ ਕਮਾਈ ਹੈ। ਇਹ ਬਿਹਤਰ ਹੈ ${why} ਦੂਜੇ ਨੰਬਰ ਤੇ ${runnerLabel} ਹੈ ਜਿਸ ਵਿੱਚ ${runnerUp.net} ਰੁਪਏ ਪ੍ਰਤੀ ਟਨ ਮਿਲਦੇ ਹਨ, ਯਾਨੀ ${bestLabel} ਪ੍ਰਤੀ ਟਨ ${diff} ਰੁਪਏ ਵੱਧ ਦਿੰਦਾ ਹੈ।`, 'pa')
  }

  const dateNote = isReplay ? `As of ${selectedDate} (Replay)` : `As of ${selectedDate} (Live)`
  const why =
    best.key === 'sell'
      ? 'because buyer demand delivers the highest net margin even after baling and transport costs.'
      : best.key === 'keep'
        ? 'because in-situ fertilizer savings beat selling after baling and haulage deductions.'
        : 'because local fodder demand yields a higher net return than the alternatives.'
  return withGreeting(`${dateNote}, your #1 best residue option is ${bestLabel}, delivering ₹${best.net} per tonne net (around ₹${totalNet} total for ${tonnes} tonnes) ${why} The runner-up is ${runnerLabel} at ₹${runnerUp.net} per tonne, which is ₹${diff} per tonne lower.`, 'en')
}

export function buildOfficerOverviewVoiceSummary({ summary, burnSum, matchSum, selectedDate, mode, lang = 'en' }) {
  if (!summary) return ''
  const villages = Math.round(Number(summary.villages_monitored || 0))
  const tonnes = Math.round(Number(summary.tonnes_expected || 0))
  const matched = Math.round(Number(summary.tonnes_matched || 0))
  const pending = Math.round(Number(burnSum?.by_review_status?.pending ?? burnSum?.total_events ?? 0))
  const confirmed = Math.round(Number(matchSum?.by_status?.CONFIRMED || 0))
  const isReplay = mode === 'replay'

  if (lang === 'hi') {
    const tag = isReplay ? `खरीफ 2025 रीप्ले (${selectedDate})` : `लाइव स्थिति (${selectedDate})`
    return withGreeting(`${tag}। संगरूर और तरनतारन के ${villages} गाँवों में अनुमानित पराली ${tonnes} टन है। ${matched} टन का मिलान हुआ है (${confirmed} पक्के मिलान) और ${pending} आग अलर्ट समीक्षा के लिए लंबित हैं।`, 'hi')
  }
  if (lang === 'pa') {
    const tag = isReplay ? `ਖਰੀਫ 2025 ਰੀਪਲੇਅ (${selectedDate})` : `ਲਾਈਵ ਸਥਿਤੀ (${selectedDate})`
    return withGreeting(`${tag}। ਸੰਗਰੂਰ ਅਤੇ ਤਰਨਤਾਰਨ ਦੇ ${villages} ਪਿੰਡਾਂ ਵਿੱਚ ਅੰਦਾਜ਼ਨ ਪਰਾਲੀ ${tonnes} ਟਨ ਹੈ। ${matched} ਟਨ ਦਾ ਮਿਲਾਣ ਹੋਇਆ ਹੈ (${confirmed} ਪੱਕੇ ਮਿਲਾਣ) ਅਤੇ ${pending} ਅੱਗ ਅਲਰਟ ਜਾਂਚ ਲਈ ਬਾਕੀ ਹਨ।`, 'pa')
  }
  const tag = isReplay ? `Kharif 2025 Replay (${selectedDate})` : `Live Overview (${selectedDate})`
  return withGreeting(`${tag}: Monitoring ${villages} villages across Sangrur and Tarn Taran with ${tonnes} tonnes expected straw. ${matched} tonnes are matched (${confirmed} confirmed), and ${pending} burn alerts are pending review.`, 'en')
}

export function buildMatchesVoiceSummary({ sum, matches = [], selectedDate, mode, lang = 'en' }) {
  if (!sum && matches.length === 0) return ''
  const totalMatches = Math.round(Number(sum?.total_matches ?? matches.length))
  const totalTonnes = Math.round(Number(sum?.total_tonnes ?? 0))
  const confirmed = Math.round(Number(sum?.by_status?.CONFIRMED || 0))
  const proposed = Math.round(Number(sum?.by_status?.PROPOSED || 0))
  const isReplay = mode === 'replay'

  if (lang === 'hi') {
    const tag = isReplay ? `${selectedDate} रीप्ले के अनुसार` : `${selectedDate} के अनुसार`
    return withGreeting(`${tag}, कुल ${totalMatches} गाँव-से-खरीदार मिलान (${totalTonnes} टन पराली) सक्रिय हैं: ${confirmed} पक्के और ${proposed} प्रस्तावित। आप प्रस्तावित मिलान पक्के करके पिकअप आगे बढ़ा सकते हैं।`, 'hi')
  }
  if (lang === 'pa') {
    const tag = isReplay ? `${selectedDate} ਰੀਪਲੇਅ ਮੁਤਾਬਕ` : `${selectedDate} ਮੁਤਾਬਕ`
    return withGreeting(`${tag}, ਕੁੱਲ ${totalMatches} ਪਿੰਡ-ਤੋਂ-ਖਰੀਦਦਾਰ ਮਿਲਾਣ (${totalTonnes} ਟਨ ਪਰਾਲੀ) ਚਾਲੂ ਹਨ: ${confirmed} ਪੱਕੇ ਅਤੇ ${proposed} ਪ੍ਰਸਤਾਵਿਤ। ਤੁਸੀਂ ਪ੍ਰਸਤਾਵਿਤ ਮਿਲਾਣ ਪੱਕੇ ਕਰਕੇ ਪਿਕਅੱਪ ਅੱਗੇ ਵਧਾ ਸਕਦੇ ਹੋ।`, 'pa')
  }
  const tag = isReplay ? `As of ${selectedDate} (Replay)` : `As of ${selectedDate} (Live)`
  return withGreeting(`${tag}, ${totalMatches} village-to-buyer matches totalling ${totalTonnes} tonnes are active: ${confirmed} confirmed and ${proposed} proposed. Confirm proposed loads or advance baling and transit stages.`, 'en')
}

export function buildBuyerSupplyVoiceSummary({ myCap, matches = [], selectedDate, mode, lang = 'en' }) {
  const plant = myCap?.name || 'Your plant'
  const cap = Math.round(Number(myCap?.capacity_t_per_day || 0))
  const booked = Math.round(Number(myCap?.matched_tonnes || 0))
  const loadCount = matches.length
  const isReplay = mode === 'replay'

  if (lang === 'hi') {
    const tag = isReplay ? `${selectedDate} रीप्ले के अनुसार` : `${selectedDate} के अनुसार`
    return withGreeting(`${tag}, ${plant} की दैनिक क्षमता ${cap} टन में से ${booked} टन बुक है और ${loadCount} गाँव पिकअप सूचीबद्ध हैं।`, 'hi')
  }
  if (lang === 'pa') {
    const tag = isReplay ? `${selectedDate} ਰੀਪਲੇਅ ਮੁਤਾਬਕ` : `${selectedDate} ਮੁਤਾਬਕ`
    return withGreeting(`${tag}, ${plant} ਦੀ ਰੋਜ਼ਾਨਾ ਸਮਰੱਥਾ ${cap} ਟਨ ਵਿੱਚੋਂ ${booked} ਟਨ ਬੁੱਕ ਹੈ ਅਤੇ ${loadCount} ਪਿੰਡ ਪਿਕਅੱਪ ਦਰਜ ਹਨ।`, 'pa')
  }
  const tag = isReplay ? `As of ${selectedDate} (Replay)` : `As of ${selectedDate} (Live)`
  return withGreeting(`${tag}, ${plant} has ${booked} of ${cap} tonnes per day booked across ${loadCount} assigned village pickups.`, 'en')
}
