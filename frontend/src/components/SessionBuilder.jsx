import { useMemo, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t, tn, exerciseNameFor, exerciseNameClass, dateLocale } from '../lib/i18n.js'
import { uid } from '../lib/format.js'
import { exOr } from '../lib/exercises.js'
import { MUSCLE_NAME } from '../lib/muscles.js'
import { groupOfTerm } from '../lib/muscle-filter.js'
import { buildSession, swapPick, sessionRoutine, DURATIONS, QUICK_DURATIONS, FULL_BODY_TERMS } from '../lib/session-builder.js'
import { buildQuickSession, swapQuickPick, quickStartConfigs, estimateQuickSeconds, QUICK_CARDIO_ID, QUICK_CARDIO_MINUTES } from '../lib/quick-session.js'
import { fmtClock } from '../lib/circuit-copy.js'
import { startBuiltSession, exerciseDetailSheet } from '../sheets.jsx'
import { nav } from '../lib/nav.js'
import { Thumb } from './Media.jsx'
import Icon from './Icon.jsx'
import { Button, Segmented, SelectRow } from './ui.jsx'
import { gymsOf, switchGym } from '../lib/gym-inventory.js'
import { activeProfile } from '../lib/equipment.js'
import { isoRun } from '../lib/bidi.js'

/* Tap muscles, get a session (lib/session-builder.js). Opened from Exercises → By muscle once a
   muscle or a group is picked: how long you have, the session it makes with a line on why each
   exercise is there, one exercise swapped or the whole thing shuffled, then Start or Save as
   routine. It reads the active gym, the bench, your own kit and what is still recovering. */

const termName = term => { const g = groupOfTerm(term); return g ? t(g.name) : t(MUSCLE_NAME[term] || term) }
const whyLine = why => why.map(w => (w[0] === 'A classic for {0}' ? t(w[0], t(w[1])) : t(...w))).join(' · ')
const amount = c => c.mode === 'cardio' ? t('{0} min', c.min) : isoRun(c.mode === 'time' ? `${c.sets} × ${c.sec} s` : `${c.sets} × ${c.reps}`)

export function SessionBuilder ({ terms, close, quick = false }) {
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const [minutes, setMinutes] = useState(40)
  const [seed, setSeed] = useState(1)
  const [cardioMinutes, setCardioMinutes] = useState(0)
  const [swaps, setSwaps] = useState([])   // [index, seed] in order, replayed over the base
  const session = useMemo(() => {
    let out = quick ? buildQuickSession(S, { terms, minutes, seed, cardioMinutes }) : buildSession(S, { terms, minutes, seed })
    for (const [i, sd] of swaps) out = quick ? swapQuickPick(S, out, i, { seed: sd }) : swapPick(S, out, i, { seed: sd })
    return out
  }, [S, terms, minutes, seed, swaps, quick, cardioMinutes])
  const title = quick ? t('Full Body') : terms.map(termName).join(' + ')
  const gyms = quick ? gymsOf(S) : []
  const active = activeProfile(S)
  const chooseGym = id => {
    if (useStore.getState().S.active) return
    update(s => {
      if (s.active) return
      if (!id) { s.equipFilterOn = false; return }
      if (gymsOf(s).some(p => p.id === id)) { switchGym(s, id); s.equipFilterOn = true }
    })
    setSwaps([])
    setCardioMinutes(0)
  }
  const shuffle = () => { setSwaps([]); setSeed(x => x + 1) }
  const swapOne = i => setSwaps(list => [...list, [i, seed * 31 + list.length + 7]])
  const start = () => {
    if (quick && estimateQuickSeconds(useStore.getState().S, session.picks) > session.budgetSeconds) {
      setSwaps([]); setSeed(x => x + 1); return
    }
    startBuiltSession(quick ? quickStartConfigs(session.picks) : session.picks.map(p => p.cfg), title, close)
  }
  const save = () => {
    const r = sessionRoutine(session, { id: uid(), name: title })
    update(s => { s.routines.push(r) })
    close()
    useUI.getState().toast(t('Saved as “{0}”.', r.name))
    nav('/plan/r/' + r.id)
  }
  const empty = !session.picks.length
  return <div className="sb" data-session-builder>
    <h3 style={{ marginBottom: 2 }}>{t('Session for {0}', title)}</h3>
    <div className="muted small" style={{ marginBottom: 12 }}>
      {session.profileName ? t('Built from what “{0}” has.', session.profileName) : t('Built from the whole library. Pick a gym in Settings to narrow it.')}
    </div>
    {quick && gyms.length > 0 && <div className="list" style={{ marginBottom: 12 }}>
      <SelectRow icon="house" title={t('Gym')} value={gyms.some(p => p.id === active?.id) ? active.id : ''}
        options={[{ value: '', label: t('All equipment') }, ...gyms.map(p => ({ value: p.id, label: p.name }))]} onChange={chooseGym} />
    </div>}
    <Segmented value={String(minutes)} onChange={v => { setSwaps([]); setMinutes(Number(v)) }}
      options={(quick ? QUICK_DURATIONS : DURATIONS).map(m => ({ value: String(m), label: t('{0} min', m) }))} />
    {quick && <div className="list" style={{ marginTop: 12 }}>
      <SelectRow icon="figureRun" title={t('Cardio') + ' · ' + exerciseNameFor(exOr(QUICK_CARDIO_ID))} value={String(cardioMinutes)}
        options={QUICK_CARDIO_MINUTES.filter(m => m <= minutes - 10).map(m => ({ value: String(m), label: m ? t('{0} min', m) : t('None') }))}
        onChange={v => { setSwaps([]); setCardioMinutes(Number(v)) }} />
    </div>}
    {session.tired.length > 0 && <div className="sb-note small" data-sb-tired>
      <Icon name="figureStrength" />
      <span>{tn('{1} is still recovering, so it sits this one out.', '{1} are still recovering, so they sit this one out.', session.tired.length, new Intl.ListFormat(dateLocale(), { type: 'conjunction' }).format(session.tired.map(m => t(MUSCLE_NAME[m]))))}</span>
    </div>}
    {session.allTired && <div className="sb-note small" data-sb-alltired>
      <Icon name="info" /><span>{quick ? t('Rest day') : t('Everything you picked is still recovering. Here it is anyway, go easy.')}</span>
    </div>}
    {empty
      ? <div className="empty" style={{ marginTop: 14 }}><div className="ico"><Icon name="kettlebell" /></div>{quick && session.allTired ? t('Rest day') : t('Nothing here trains that with the equipment you have. Try another muscle or Show all equipment.')}</div>
      : <div className="list sb-list" style={{ marginTop: 14 }}>
        {session.picks.map((p, i) => {
          const ex = exOr(p.id)
          return <div key={p.id + ':' + i} className="item sb-item tap-host">
            <Thumb ex={ex} />
            <button type="button" className="grow item-open tap-main" onClick={() => exerciseDetailSheet(ex)}>
              <span className={'tt ' + exerciseNameClass(ex)}>{exerciseNameFor(ex)}</span>
              <span className="ss">{amount(p.cfg)}{p.why.length ? ' · ' + whyLine(p.why) : ''}</span>
            </button>
            {!p.cardio && <button type="button" className="iconbtn" aria-label={t('Swap {0}', exerciseNameFor(ex))} title={t('Swap')} onClick={() => swapOne(i)}><Icon name="swap" /></button>}
          </div>
        })}
      </div>}
    {!empty && <div className="small muted sb-total">{t('About {0} min, {1}.', session.minutes, tn('{0} exercise', '{0} exercises', session.picks.length))}{quick && <> · {fmtClock(session.estimatedSeconds)} / {fmtClock(session.budgetSeconds)}</>}</div>}
    <div className="sb-actions">
      <Button variant="primary" icon="play" disabled={empty} onClick={start}>{t('Start workout')}</Button>
      <div className="sb-actions-2">
        <Button variant="tinted" icon="shuffle" onClick={shuffle}>{t('Shuffle')}</Button>
        <Button variant="tinted" icon="clipboard" disabled={empty} onClick={save}>{t('Save as routine')}</Button>
      </div>
    </div>
  </div>
}

export const sessionBuilderSheet = terms => useUI.getState().openSheet(close => <SessionBuilder terms={terms} close={close} />)

// A shortcut from Today; no separate planner or workout history.
export const fullBodyBuilderSheet = () => useUI.getState().openSheet(close => <SessionBuilder terms={FULL_BODY_TERMS} quick close={close} />)
