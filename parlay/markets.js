// A selection's identity includes its exact handicap. A moving line must never
// silently replace a saved pick. These offers have no player-model projection.
export function unpack(markets, games, players, byId, stamp) {
  const offers = new Map()
  for (const m of markets) {
    games[m.g] ??= {id:m.g, lg:m.lg, start:m.start}
    const choices = []
    for (const runner of m.runners) {
      const {name, line, prices} = runner
      const id = 'fd:'+m.id+':'+runner.id+':'+line
      const point = m.kind==='spread' ? ' '+(line>0?'+':'')+line : m.kind==='total' ? ' '+line : ''
      const bks = Object.fromEntries(Object.entries(prices).map(([b,o])=>[b,{L:line,o,t:stamp}]))
      const l = {id,p:id,market:m,s:m.kind,g:m.g,lg:m.lg,L:line,label:name+point,bks}
      players[id] = {n:l.label+' · '+m.event+' · '+m.title}
      byId[id] = l
      choices.push(l)
    }
    offers.set(m, choices)
  }
  return offers
}

export const types = {moneyline:'Moneyline', spread:'Spread', total:'Total', qualify:'To qualify', future:'Futures'}
export function marketsHTML({offers,S,esc,sel,od,dec,implied,pct,posted,slip,openId,shown,books}) {
  const now = Date.now()
  const all = [...offers.keys()].filter(m=>Date.parse(m.start)>now)
  const active = all.filter(m=>!S.lg||m.lg===S.lg||m.sport===S.lg)
  const events = new Map(active.map(m=>[m.g,m.event+(m.kind==='future'?' · '+m.title:'')]))
  const available = new Set(active.flatMap(m=>m.runners.flatMap(r=>Object.keys(r.prices))))
  const search = S.mq.trim().toLowerCase()
  const matches = []
  let count = 0
  for (const m of active) {
    if (S.event && m.g!==S.event || S.kind && m.kind!==S.kind) continue
    const match = [m.event,m.title,m.comp,m.lg,m.sport].join(' ').toLowerCase().includes(search)
    const rows = []
    for (const l of offers.get(m)) {
      if (!match && !l.label.toLowerCase().includes(search)) continue
      const prices = [...posted(l,'o')].sort((a,b)=>dec(b.am)-dec(a.am))
      const current = S.bk ? prices.find(x=>x.bk===S.bk) : prices[0]
      if (!current || S.compare && prices.length<2) continue
      rows.push({l,prices,current})
    }
    if (rows.length) {matches.push([m,rows]);count+=rows.length}
  }
  const bookOptions = Object.entries(books).filter(([b])=>available.has(b)||S.bk===b)
  const filters = '<div class="fil">'+
    sel('event',[['','All events'],...[...events].map(([k,t])=>[k,esc(t)])],'Event')+
    sel('kind',[['','All markets'],...Object.entries(types)],'Market')+
    sel('bk',[['','Best of all books'],...bookOptions.map(([k,t])=>[k,t+' only'])],'Book')+
    sel('compare',[['','All prices'],['yes','2+ books']],'Price coverage')+
    `<input type="search" id="mq" placeholder="Find team, league or player" aria-label="Search game lines" value="${esc(S.mq)}"></div>`
  function choice({l,prices,current}) {
    const on = slip.some(x=>x.id===l.id), open = l.id===openId
    const rows = open ? prices.map(p=>`<tr class="${p.am===prices[0].am?'win':''}"><th scope="row">${books[p.bk]}</th><td>${od(p.am)}</td><td>${pct(implied(p.am))}</td></tr>`).join('') : ''
    return `<div class="choice">
      <button class="compare" data-open="${esc(l.id)}" data-side="o" aria-expanded="${open}">
        <b>${esc(l.label)}</b><span>${od(current.am)}<small>${books[current.bk]} · ${prices.length===1?'1 book':prices.length+' books'} ${open?'▴':'▾'}</small></span>
      </button>
      <button class="add" data-add="${esc(l.id)}" data-side="o" aria-pressed="${on}" aria-label="${on?'Remove':'Add'} ${esc(l.label)}">${on?'✓':'+'}</button>
    </div>${open?`<div class="det"><table class="bks"><caption>${esc(l.label)} · ${esc(l.market.title)}</caption><thead><tr><th>Book</th><th>Odds</th><th>Implied</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="note">${prices.length>1?'FanDuel Ontario and matching lines from Covers.':'FanDuel Ontario only.'} Prices can change. Implied percentages include the book’s margin.</p><button class="btn sm" data-report="${esc(l.id)}" data-side="o">Report a price</button></div>`:''}`
  }
  let left=shown, body=''
  for (const [m,rows] of matches) {
    if(left<=0)break
    const date = new Date(m.start).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
    const n = rows.length<=3?rows.length:Math.min(rows.length,left)
    const league = [...new Set([m.lg,m.comp])].filter(Boolean).join(' · ')
    body+=`<article class="market"><div class="market-title"><small>${esc(league)} · ${date}</small><h3>${esc(m.event)}</h3><span>${m.kind==='future'?'Futures · ':''}${esc(m.title)}</span></div>${rows.slice(0,n).map(choice).join('')}</article>`
    left-=n
  }
  const remaining = count-shown+left
  return filters+`<div id="market-list"><p class="note"><b>${count.toLocaleString()} selections · ${matches.length.toLocaleString()} markets</b> · Tap a price to compare the same line. Use + to add it to the slip. Prices only. FanDuel decides which legs can be combined.</p>
  ${body||'<p class="empty">No upcoming prices match these filters. <button class="btn" data-reset-lines="1">Clear game filters</button></p>'}
  ${remaining>0?`<button class="btn more" data-more="1">Show more (${remaining} left)</button>`:''}</div>`
}
