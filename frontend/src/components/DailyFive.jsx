import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t, exerciseNameFor, exerciseNameClass } from '../lib/i18n.js'
import { exOr } from '../lib/exercises.js'
import { dailyFivePlan, dailyFiveSeconds, DAILY_FIVE_NAME, DAILY_FIVE_CLOCK } from '../lib/daily-five.js'
import { fmtClock } from '../lib/circuit-copy.js'
import { startBuiltSession } from '../sheets.jsx'
import { Thumb } from './Media.jsx'
import { Button, SelectRow } from './ui.jsx'

export function DailyFive({ close }) {
  const active = useStore(s => s.S.active)
  const [selected, setSelected] = useState([])
  const plan = dailyFivePlan(selected)
  return <>
    <h3>{DAILY_FIVE_NAME} · {t('Full Body')}</h3>
    <p className="small muted">{t('{0} on the clock, get ready included', fmtClock(dailyFiveSeconds(plan)))}</p>
    <p className="small muted">{fmtClock(DAILY_FIVE_CLOCK.work)} {t('Work')} · {fmtClock(DAILY_FIVE_CLOCK.rest)} {t('Rest')}</p>
    <div className="list" style={{ margin: '12px 0' }}>
      {plan.map((cfg, i) => <div key={i} style={{ marginBottom: 8 }}>
        <div className="row" style={{ gap: 8 }}>
          <Thumb ex={exOr(cfg.id)} />
          <span className={exerciseNameClass(exOr(cfg.id))}>{exerciseNameFor(exOr(cfg.id))}</span>
        </div>
        <SelectRow icon="swap" title={t('Swap exercise')} value={cfg.id}
          options={[cfg.id, ...cfg.subs].map(id => ({ value: id, label: exerciseNameFor(exOr(id)) }))}
          onChange={id => setSelected(old => { const next = [...old]; next[i] = id; return next })} />
      </div>)}
    </div>
    <Button variant="primary" icon="play" disabled={!!active}
      onClick={() => startBuiltSession(plan, DAILY_FIVE_NAME, close, { dailyFive: true })}>{t('Start workout')}</Button>
  </>
}

export const dailyFiveSheet = () => useUI.getState().openSheet(close => <DailyFive close={close} />)
