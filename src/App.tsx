import { useEffect, useMemo, useRef, useState } from 'react'
import { INGREDIENTS, INGREDIENT_LIST } from './game/data'
import { createOrder, DEFAULT_CONFIG, validateDish } from './game/logic'
import type { IngredientId, Order, ValidationResult } from './game/types'
import ThreeScene from './three/ThreeScene'

export default function App() {
  const randRef = useRef(() => Math.random())
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [running, setRunning] = useState(false)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [mistakes, setMistakes] = useState(0)
  const [plate, setPlate] = useState<IngredientId[]>([])
  const [order, setOrder] = useState<Order | null>(null)
  const [lastResult, setLastResult] = useState<ValidationResult | null>(null)

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 100)
    return () => window.clearInterval(t)
  }, [])

  const timeLeftMs = order ? Math.max(0, order.expiresAtMs - nowMs) : 0
  const timeLeftLabel = useMemo(() => {
    const s = Math.ceil(timeLeftMs / 1000)
    const mm = Math.floor(s / 60)
    const ss = String(s % 60).padStart(2, '0')
    return `${mm}:${ss}`
  }, [timeLeftMs])

  const startGame = () => {
    const now = Date.now()
    setNowMs(now)
    setRunning(true)
    setScore(0)
    setStreak(0)
    setMistakes(0)
    setPlate([])
    setLastResult(null)
    setOrder(createOrder(now, randRef.current, DEFAULT_CONFIG))
  }

  const nextOrder = () => {
    const now = Date.now()
    setNowMs(now)
    setPlate([])
    setLastResult(null)
    setOrder(createOrder(now, randRef.current, DEFAULT_CONFIG))
  }

  // Auto-fail if timer runs out.
  useEffect(() => {
    if (!running || !order) return
    if (nowMs <= order.expiresAtMs) return
    setLastResult({ ok: false, reason: 'Too late — the customer left!', violations: ['Order expired'] })
    setMistakes((m) => m + 1)
    setStreak(0)
  }, [nowMs, order, running])

  const addIngredient = (id: IngredientId) => {
    if (!running || !order) return
    setPlate((p) => [...p, id])
  }

  const removeIngredientAt = (idx: number) => {
    setPlate((p) => p.filter((_, i) => i !== idx))
  }

  const clearPlate = () => setPlate([])

  const submitPlate = () => {
    if (!running || !order) return
    const result = validateDish(order, plate, Date.now())
    setLastResult(result)
    if (result.ok) {
      setScore((s) => s + result.score)
      setStreak((x) => x + 1)
    } else {
      setMistakes((m) => m + 1)
      setStreak(0)
    }
  }

  return (
    <div className="app">
      <header className="header">
        <div className="title">Kitchen Frenzy</div>
        <div className="subtitle">Allergy-aware cooking under pressure</div>
      </header>

      <main className="content">
        <div className="gameLayout">
          <section className="hud panel">
            <div className="hudTop">
              <div className="statRow">
                <div className="stat">
                  <div className="statLabel">Score</div>
                  <div className="statValue">{score}</div>
                </div>
                <div className="stat">
                  <div className="statLabel">Streak</div>
                  <div className="statValue">{streak}</div>
                </div>
                <div className="stat">
                  <div className="statLabel">Mistakes</div>
                  <div className="statValue">{mistakes}</div>
                </div>
              </div>

              <div className={`timer ${timeLeftMs < 10_000 ? 'timerDanger' : ''}`}>
                <div className="timerLabel">Time left</div>
                <div className="timerValue">{order ? timeLeftLabel : '--:--'}</div>
              </div>
            </div>

            <div className="card">
              <div className="cardTitle">Order</div>
              {!running ? (
                <div className="cardBody">
                  <div className="muted">
                    Click <b>Start</b>. Make the dish and respect allergies + diet preferences.
                  </div>
                </div>
              ) : !order ? (
                <div className="cardBody">
                  <div className="muted">Generating order…</div>
                </div>
              ) : (
                <div className="cardBody">
                  <div className="orderName">{order.recipe.name}</div>
                  <div className="orderMeta">
                    <span className="pill">Diet: {order.customer.diet}</span>
                    {order.customer.avoidAllergens.map((a) => (
                      <span key={a} className="pill pillWarn">
                        Allergy: {a}
                      </span>
                    ))}
                    {order.customer.dislikes.map((d) => (
                      <span key={d} className="pill pillSoft">
                        No {INGREDIENTS[d].name}
                      </span>
                    ))}
                  </div>

                  <div className="ruleBlock">
                    <div className="ruleTitle">Required</div>
                    <div className="ruleChips">
                      {order.recipe.required.map((r) => (
                        <span key={r} className="chip">
                          {INGREDIENTS[r].name}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="ruleBlock">
                    <div className="ruleTitle">Optional</div>
                    <div className="ruleChips">
                      {order.recipe.optional.map((o) => (
                        <span key={o} className="chip chipSoft">
                          {INGREDIENTS[o].name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="card">
              <div className="cardTitle">Plate</div>
              <div className="cardBody">
                <div className="plateGrid">
                  {plate.length === 0 ? <div className="muted">Empty plate</div> : null}
                  {plate.map((id, idx) => (
                    <button key={`${id}-${idx}`} className="plateItem" onClick={() => removeIngredientAt(idx)}>
                      <span className="swatch" style={{ background: `#${INGREDIENTS[id].color.toString(16).padStart(6, '0')}` }} />
                      {INGREDIENTS[id].name}
                      <span className="plateRemove">×</span>
                    </button>
                  ))}
                </div>

                <div className="actions">
                  <button className="btn" onClick={clearPlate} disabled={!running || plate.length === 0}>
                    Clear
                  </button>
                  <button className="btn btnPrimary" onClick={submitPlate} disabled={!running || !order}>
                    Serve
                  </button>
                  <button className="btn" onClick={nextOrder} disabled={!running}>
                    New order
                  </button>
                  <button className="btn btnPrimary" onClick={startGame} disabled={running}>
                    Start
                  </button>
                </div>

                {lastResult ? (
                  <div className={`result ${lastResult.ok ? 'resultOk' : 'resultBad'}`}>
                    <div className="resultTitle">{lastResult.ok ? `Success! +${lastResult.score}` : lastResult.reason}</div>
                    {lastResult.ok ? (
                      lastResult.bonuses.length ? (
                        <div className="resultBody">{lastResult.bonuses.join(' • ')}</div>
                      ) : (
                        <div className="resultBody">Clean serve.</div>
                      )
                    ) : (
                      <ul className="resultList">
                        {lastResult.violations.slice(0, 6).map((v, i) => (
                          <li key={i}>{v}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="card">
              <div className="cardTitle">Ingredients</div>
              <div className="cardBody">
                <div className="ingredientGrid">
                  {INGREDIENT_LIST.map((ing) => (
                    <button
                      key={ing.id}
                      className="ingBtn"
                      onClick={() => addIngredient(ing.id)}
                      disabled={!running || !order}
                      title={[
                        ing.tags.length ? `Tags: ${ing.tags.join(', ')}` : '',
                        ing.allergens.length ? `Allergens: ${ing.allergens.join(', ')}` : '',
                      ]
                        .filter(Boolean)
                        .join('\n')}
                    >
                      <span className="swatch" style={{ background: `#${ing.color.toString(16).padStart(6, '0')}` }} />
                      {ing.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="scene panel">
            <ThreeScene order={order} plate={plate} onAddIngredient={addIngredient} nowMs={nowMs} running={running} />
          </section>
        </div>
      </main>
    </div>
  )
}

