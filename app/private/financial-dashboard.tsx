"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ChevronDown, PieChart as PieIcon, Plus, TrendingUp, Wallet } from "lucide-react";
import { Area, AreaChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { appConfig } from "../../lib/config";
import {experienceFor} from '../../lib/profile-experience';
import {useExperience} from './experience-context';
import {GoalsDashboard} from './goals-dashboard';

type Account = { id: string; name: string; kind: string };
type Entry = { operation_id: string; account_id: string; amount_cop: number };
type Obligation = {id:string;kind:'payable'|'receivable';description:string};
type ObligationEntry = {obligation_id:string;operation_id:string;principal_cop:number};
type Operation = { id: string; kind: string; description: string; occurred_on: string; created_at:string; reverses_id: string | null; payload?: {interest?:number|string} | null };
type GoalExpense={id:string;description:string;amount_cop:number|string;occurred_on:string;created_at:string};
type ChartRange = "7d" | "30d" | "all";
const format = new Intl.NumberFormat(appConfig.locale, {style:"currency",currency:appConfig.currency,maximumFractionDigits:0});
const CHART_COLORS = ["#1d6eff", "#0ec9a4", "#38bdf8", "#22c55e", "#6366f1"];

function bogotaToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: appConfig.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function shiftDays(isoDate: string, deltaDays: number) {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function FinancialDashboard({url, publicKey}: {url:string; publicKey:string}) {
  const profile=useExperience();
  const experience=experienceFor(profile?.primary_profile,profile?.secondary_profiles);
  const supabase=useMemo(()=>createBrowserClient(url,publicKey),[url,publicKey]);
  const [workspace,setWorkspace]=useState<string>(""); const [accounts,setAccounts]=useState<Account[]>([]); const [entries,setEntries]=useState<Entry[]>([]); const [operations,setOperations]=useState<Operation[]>([]);
  const [goalExpenses,setGoalExpenses]=useState<GoalExpense[]>([]);
  const [obligations,setObligations]=useState<Obligation[]|null>(null); const [obligationEntries,setObligationEntries]=useState<ObligationEntry[]>([]);
  const [message,setMessage]=useState(""); const [loading,setLoading]=useState(true); const [loadError,setLoadError]=useState(false); const [busy,setBusy]=useState(false);
  const [chartRange, setChartRange] = useState<ChartRange>("30d");
  const loadVersion=useRef(0);
  const load=useCallback(async()=>{const version=++loadVersion.current;setLoading(true);setLoadError(false);setMessage("");const db=supabase.schema('finanza_core');
    setObligations(null);const spaces=await db.from('workspaces').select('id').order('created_at').limit(1);
    if(version!==loadVersion.current)return;
    if(spaces.error){setMessage('No fue posible cargar tu espacio. Inténtalo nuevamente.');setLoadError(true);setLoading(false);return;}
    const id=spaces.data?.[0]?.id as string|undefined; if(!id){setWorkspace('');setLoading(false);return;} setWorkspace(id);
    const ac:Account[]=[];let accountsError=false;
    for(let offset=0;;offset+=500){const page=await db.from('accounts').select('id,name,kind').eq('workspace_id',id).eq('archived',false).order('id').range(offset,offset+499);if(version!==loadVersion.current)return;if(page.error){accountsError=true;break}ac.push(...(page.data as Account[]));if(page.data.length<500)break}
    const op=await db.from('operations').select('id,kind,description,occurred_on,created_at,reverses_id,payload').eq('workspace_id',id).order('occurred_on',{ascending:false}).order('created_at',{ascending:false}).limit(200);
    if(version!==loadVersion.current)return;
    if(accountsError||op.error){setMessage('No fue posible cargar tus cuentas o movimientos.');setLoadError(true);setLoading(false);return;}
    const all:Entry[]=[]; let offset=0; let readError=false;
    while(true){const page=await db.from('entries').select('operation_id,account_id,amount_cop').eq('workspace_id',id).order('id').range(offset,offset+499);if(version!==loadVersion.current)return;if(page.error){readError=true;break;}all.push(...(page.data as Entry[]));if(page.data.length<500)break;offset+=500;}
    if(readError){setMessage('No fue posible calcular los saldos completos.');setLoadError(true);setLoading(false);return;}
    const goalExpensePage=await db.from('savings_goal_expenses').select('id,description,amount_cop,occurred_on,created_at').eq('workspace_id',id).is('reversed_at',null).order('occurred_on',{ascending:false}).order('created_at',{ascending:false}).limit(200);
    if(version!==loadVersion.current)return;
    if(goalExpensePage.error&&!['42P01','PGRST205'].includes(goalExpensePage.error.code)){setMessage('No fue posible cargar los gastos de tus metas.');setLoadError(true);setLoading(false);return;}
    setGoalExpenses((goalExpensePage.data||[]) as GoalExpense[]);
    setAccounts(ac);setOperations(op.data as Operation[]);setEntries(all);
    const debts:Obligation[]=[];const debtEntries:ObligationEntry[]=[];let debtError=false;
    for(let offset=0;;offset+=500){const page=await db.from('obligations').select('id,kind,description').eq('workspace_id',id).order('id').range(offset,offset+499);if(version!==loadVersion.current)return;if(page.error){debtError=true;break}debts.push(...(page.data as Obligation[]));if(page.data.length<500)break}
    if(!debtError)for(let offset=0;;offset+=500){const page=await db.from('obligation_entries').select('obligation_id,operation_id,principal_cop').eq('workspace_id',id).order('id').range(offset,offset+499);if(version!==loadVersion.current)return;if(page.error){debtError=true;break}debtEntries.push(...(page.data as ObligationEntry[]));if(page.data.length<500)break}
    if(!debtError){setObligations(debts);setObligationEntries(debtEntries)}setLoading(false);
  },[supabase]);
  useEffect(()=>{void load();const handler=()=>void load();window.addEventListener('finanza:refresh',handler);return()=>{++loadVersion.current;window.removeEventListener('finanza:refresh',handler)}},[load]);
  async function createWorkspace(){setBusy(true);const r=await supabase.schema('finanza_core').rpc('create_workspace',{p_name:'Mis finanzas'});if(r.error)setMessage('No fue posible crear el espacio.');else{await load();window.dispatchEvent(new Event('finanza:refresh'));}setBusy(false);}

  const liquidAccounts = useMemo(() => accounts.filter((a) => a.kind !== "credit_card"), [accounts]);
  const accountBalances = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of entries) {
      map.set(e.account_id, (map.get(e.account_id) || 0) + Number(e.amount_cop));
    }
    return map;
  }, [entries]);
  const liquid = useMemo(
    () => liquidAccounts.reduce((sum, a) => sum + (accountBalances.get(a.id) || 0), 0),
    [liquidAccounts, accountBalances]
  );

  const analytics = useMemo(() => {
    const opTotals = new Map<string, number>();
    for (const e of entries) {
      opTotals.set(e.operation_id, (opTotals.get(e.operation_id) || 0) + Math.abs(Number(e.amount_cop)));
    }
    const reversedIds = new Set(operations.map((o) => o.reverses_id).filter(Boolean) as string[]);
    const today = bogotaToday();
    const cutoff = chartRange === "7d" ? shiftDays(today, -6) : chartRange === "30d" ? shiftDays(today, -29) : "";

    let periodIncome = 0;
    let periodExpenses = 0;
    const byDate = new Map<string, { date: string; ingresos: number; gastos: number }>();

    for (const op of operations) {
      if (op.kind === "reversal" || op.reverses_id || reversedIds.has(op.id)) continue;
      if (op.kind !== "income" && op.kind !== "expense" && op.kind !== "debt_payment") continue;
      if (cutoff && op.occurred_on < cutoff) continue;
      const amount = op.kind === "debt_payment" ? Number(op.payload?.interest || 0) : opTotals.get(op.id) || 0;
      const bucket = byDate.get(op.occurred_on) || { date: op.occurred_on, ingresos: 0, gastos: 0 };
      if (op.kind === "income") {
        periodIncome += amount;
        bucket.ingresos += amount;
      } else {
        periodExpenses += amount;
        bucket.gastos += amount;
      }
      byDate.set(op.occurred_on, bucket);
    }

    for(const expense of goalExpenses){
      if(cutoff&&expense.occurred_on<cutoff)continue;
      const amount=Number(expense.amount_cop);const bucket=byDate.get(expense.occurred_on)||{date:expense.occurred_on,ingresos:0,gastos:0};
      periodExpenses+=amount;bucket.gastos+=amount;byDate.set(expense.occurred_on,bucket);
    }

    const flowSeries = [...byDate.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((item) => ({
        ...item,
        label: new Date(`${item.date}T12:00:00`).toLocaleDateString(appConfig.locale, {
          day: "numeric",
          month: "short",
        }),
      }));

    const accountMix = liquidAccounts
      .map((a, idx) => ({
        name: a.name,
        value: accountBalances.get(a.id) || 0,
        color: CHART_COLORS[idx % CHART_COLORS.length],
      }))
      .filter((a) => a.value > 0)
      .sort((a, b) => b.value - a.value);

    return { periodIncome, periodExpenses, flowSeries, accountMix };
  }, [operations, entries, goalExpenses, chartRange, liquidAccounts, accountBalances]);

  if(loading)return <div className="fin-loading" role="status">Preparando tu espacio financiero…</div>;
  if(loadError)return <div className="fin-panel" role="alert"><p>{message}</p><button className="fin-primary" onClick={()=>void load()}>Reintentar</button></div>;

  const obligationTotals=obligations?.map(o=>({...o,balance:obligationEntries.filter(e=>e.obligation_id===o.id).reduce((sum,e)=>sum+Number(e.principal_cop),0)}))||[];
  const totalReceivable = obligationTotals.filter((o) => o.kind === "receivable").reduce((sum, o) => sum + o.balance, 0);
  const totalPayable = obligationTotals.filter((o) => o.kind === "payable").reduce((sum, o) => sum + o.balance, 0);
  const recentOps = [...operations.map(o=>({...o,source:'account' as const})),...goalExpenses.map(e=>({id:e.id,kind:'goal_expense',description:e.description,occurred_on:e.occurred_on,created_at:e.created_at,reverses_id:null,source:'goal' as const}))].sort((a,b)=>b.occurred_on.localeCompare(a.occurred_on)||b.created_at.localeCompare(a.created_at)).slice(0,4);
  const openingName=(o:Operation)=>{if(o.kind!=='opening'||!obligations)return o.description;const ids=[...new Set(obligationEntries.filter(e=>e.operation_id===o.id).map(e=>e.obligation_id))];return ids.length===1?obligations.find(x=>x.id===ids[0])?.description||o.description:o.description};
  const names:Record<string,string>={income:"Ingreso",expense:"Gasto",transfer:"Transferencia",reversal:"Reversión",loan_received:"Préstamo recibido",loan_given:"Dinero prestado",loan_repayment:"Abono recibido",debt_payment:"Abono a deuda",adjustment_in:"Ajuste positivo",adjustment_out:"Ajuste negativo",opening:"Registro inicial",card_purchase:"Compra con tarjeta",card_payment:"Pago de tarjeta",goal_expense:"Gasto desde una meta"};

  return <div className="fin-dashboard">{message&&<p className="fin-alert" role="alert">{message}</p>}{!workspace?<section className="fin-panel fin-empty"><span className="fin-eyebrow">EMPECEMOS</span><h2>Un espacio para tus finanzas</h2><p>Crea tu espacio para comenzar a organizar tus cuentas.</p><button className="fin-primary" disabled={busy} onClick={createWorkspace}>Crear mi espacio <Plus size={17}/></button></section>:<>
    <div className="fin-overview">
      <section className="fin-balance">
        <div className="fin-balance-top">
          <span>{profile?.completed ? `${profile.primary_profile.toLocaleUpperCase('es')} · SALDO LÍQUIDO` : 'TU SALDO LÍQUIDO'}</span>
          <Wallet size={22}/>
        </div>
        <strong className="fin-money">{format.format(liquid)}</strong>
        <p>{experience.title}. Suma de cuentas líquidas, incluidas las reservas; no incluye tarjetas ni compromisos.</p>
        <div className="fin-flow-visual" role="img" aria-label={`Comparación del período: ingresos ${format.format(analytics.periodIncome)} y gastos ${format.format(analytics.periodExpenses)}`}>
          <div className="fin-flow-visual-head"><span>Así se movió tu dinero</span><span>{chartRange === "7d" ? "Últimos 7 días" : chartRange === "30d" ? "Últimos 30 días" : "Movimientos cargados"}</span></div>
          <div className="fin-flow-track" aria-hidden="true">{analytics.periodIncome + analytics.periodExpenses > 0 ? <><span className="fin-flow-income" style={{width: `${analytics.periodIncome / (analytics.periodIncome + analytics.periodExpenses) * 100}%`}}/><span className="fin-flow-expense" style={{width: `${analytics.periodExpenses / (analytics.periodIncome + analytics.periodExpenses) * 100}%`}}/></> : <span className="fin-flow-empty"/>}</div>
          <div className="fin-flow-legend"><span><i className="fin-flow-dot-income"/>Ingresos</span><span><i className="fin-flow-dot-expense"/>Gastos</span></div>
        </div>
        <div className="fin-hero-stats">
          <div>
            <span>Ingresos ({chartRange === "7d" ? "7d" : chartRange === "30d" ? "30d" : "todo"})</span>
            <b className="fin-money">{format.format(analytics.periodIncome)}</b>
          </div>
          <div>
            <span>Gastos ({chartRange === "7d" ? "7d" : chartRange === "30d" ? "30d" : "todo"})</span>
            <b className="fin-money">{format.format(analytics.periodExpenses)}</b>
          </div>
          <div>
            <span>Balance neto</span>
            <b className="fin-money">{format.format(analytics.periodIncome - analytics.periodExpenses)}</b>
          </div>
        </div>
        <a href="#cuentas">Ver mis cuentas <span aria-hidden="true">↗</span></a>
      </section>


    </div>

    <div className="fin-charts-grid">
      <section className="fin-panel fin-chart-card fin-flow-card" aria-label="Flujo financiero dinámico">
        <div className="fin-chart-head">
          <div>
            <span className="fin-eyebrow">DINÁMICA DE TU DINERO</span>
            <h2>Ingresos vs. gastos</h2>
          </div>
          <div className="fin-period-pills" role="group" aria-label="Rango de gráfica">
            {(["7d", "30d", "all"] as const).map((r) => (
              <button
                key={r}
                type="button"
                className={chartRange === r ? "is-active" : ""}
                onClick={() => setChartRange(r)}
              >
                {r === "7d" ? "7 días" : r === "30d" ? "30 días" : "Todo"}
              </button>
            ))}
          </div>
        </div>
        <p className="fin-chart-scope">Ingresos y gastos de los últimos 200 movimientos cargados.</p>
        {analytics.flowSeries.length > 0 ? (
          <div className="fin-chart-box">
            <ResponsiveContainer width="100%" height={210}>
              <AreaChart data={analytics.flowSeries} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="finIncomeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1d6eff" stopOpacity={0.34} />
                    <stop offset="100%" stopColor="#1d6eff" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="finExpenseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--fin-muted)" }} axisLine={false} tickLine={false} />
                <YAxis hide />
                <Tooltip
                  formatter={(value: number, name: string) => [format.format(value), name === "ingresos" ? "Ingresos" : "Gastos"]}
                  contentStyle={{
                    background: "var(--fin-surface)",
                    border: "1px solid var(--fin-line)",
                    borderRadius: "10px",
                    color: "var(--fin-ink)",
                    fontSize: "12px",
                  }}
                />
                <Area type="monotone" dataKey="ingresos" stroke="#2576ff" strokeWidth={2.6} dot={analytics.flowSeries.length === 1} fill="url(#finIncomeGrad)" />
                <Area type="monotone" dataKey="gastos" stroke="#18d49e" strokeWidth={2.6} dot={analytics.flowSeries.length === 1} fill="url(#finExpenseGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="fin-chart-empty">
            <TrendingUp size={22} />
            <p>Registra ingresos o gastos en este rango para ver tu gráfica de flujo.</p>
          </div>
        )}
      </section>

      <section className="fin-panel fin-chart-card" aria-label="Distribución de cuentas">
        <div className="fin-chart-head">
          <div>
            <span className="fin-eyebrow">TU DISTRIBUCIÓN</span>
            <h2>Dinero por cuenta</h2>
          </div>
          <PieIcon size={18} className="fin-section-icon" />
        </div>
        {analytics.accountMix.length > 0 ? (
          <div className="fin-donut-wrap">
            <div className="fin-donut-canvas">
              <ResponsiveContainer width="100%" height={165}>
                <PieChart>
                  <Pie
                    data={analytics.accountMix}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={44}
                    outerRadius={68}
                    paddingAngle={3}
                  >
                    {analytics.accountMix.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => format.format(value)}
                    contentStyle={{
                      background: "var(--fin-surface)",
                      border: "1px solid var(--fin-line)",
                      borderRadius: "10px",
                      color: "var(--fin-ink)",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="fin-donut-legend">
              {analytics.accountMix.slice(0, 5).map((item) => (
                <li key={item.name}>
                  <span>
                    <i style={{ background: item.color }} />
                    {item.name}
                  </span>
                  <b className="fin-money">{format.format(item.value)}</b>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="fin-chart-empty">
            <Wallet size={22} />
            <p>Cuando tus cuentas líquidas tengan saldo positivo verás su distribución aquí.</p>
          </div>
        )}
      </section>
    </div>

    <GoalsDashboard url={url} publicKey={publicKey}/>
    <section className="fin-panel fin-obligations"><div className="fin-obligations-heading"><div><span className="fin-eyebrow">SALDOS DEL LIBRO</span><h2>Mis obligaciones</h2></div><span className="fin-obligations-icon"><ArrowDownLeft size={19}/><ArrowUpRight size={19}/></span></div>{obligations===null?<p role="status">No fue posible cargar los saldos de obligaciones.</p>:<div className="fin-obligation-rows">{(['receivable','payable'] as const).map(kind=>{const amount=kind==='receivable'?totalReceivable:totalPayable;const count=obligationTotals.filter(o=>o.kind===kind&&o.balance>0).length;const total=Math.max(0,totalReceivable)+Math.max(0,totalPayable);const row=<div className={`fin-obligation-row is-${kind}`}><span className="fin-obligation-symbol">{kind==='receivable'?<ArrowDownLeft size={19}/>:<ArrowUpRight size={19}/>}</span><span className="fin-obligation-copy"><strong>{kind==='receivable'?'Por cobrar':'Por pagar'}</strong><small>{count} {count===1?'registro':'registros'} con saldo</small><span className="fin-obligation-track" aria-hidden="true"><i style={{width:total?`${Math.max(0,amount)/total*100}%`:'0%'}}/></span></span><b className="fin-money">{format.format(amount)}</b></div>;return kind==='payable'?<details className="fin-dashboard-debts" key={kind}><summary aria-label={`Por pagar: ${count} ${count===1?'deuda':'deudas'}. Ver detalle`}>{row}<span className="fin-debt-toggle"><span className="fin-debt-toggle-closed">Ver deudas</span><span className="fin-debt-toggle-open">Ocultar deudas</span><ChevronDown size={16}/></span></summary>{count===0?<p>No tienes deudas con saldo pendiente.</p>:<div>{obligationTotals.filter(o=>o.kind==='payable'&&o.balance>0).map(o=><button key={o.id} type="button" onClick={()=>window.dispatchEvent(new CustomEvent('finanza:open-debt',{detail:o.id}))}><span className="fin-debt-banner-icon"><ArrowUpRight size={18}/></span><span className="fin-debt-banner-copy"><strong>{o.description}</strong><small>Ver deuda</small></span><b className="fin-money">{format.format(o.balance)}</b><ArrowUpRight size={16}/></button>)}</div>}</details>:<div key={kind}>{row}</div>})}</div>}<small>Estos saldos no se descuentan automáticamente del saldo líquido.</small></section>
    <section className="fin-panel fin-recent-banner" id="movimientos"><div className="fin-section-head"><div><span className="fin-eyebrow">TU ACTIVIDAD</span><h2>Últimos movimientos</h2></div></div>{recentOps.length===0?<div className="fin-empty"><p>Aún no hay movimientos. Los que registres aparecerán aquí.</p></div>:<ul className="fin-list">{recentOps.map(o=><li key={o.id} className={`fin-movement-${["income","loan_received","loan_repayment","adjustment_in"].includes(o.kind)?"income":["expense","card_purchase","card_payment","adjustment_out","goal_expense"].includes(o.kind)?"expense":["opening","debt_payment","loan_given"].includes(o.kind)?"debt":"other"}`}><span className="fin-list-icon">{["income","loan_received","loan_repayment","adjustment_in"].includes(o.kind)?<ArrowDownLeft size={18}/>:<ArrowUpRight size={18}/>}</span><span><strong>{openingName(o)}</strong><small>{names[o.kind]||"Movimiento"}</small></span><time dateTime={o.occurred_on}>{o.occurred_on.split("-").reverse().join("/")}</time></li>)}</ul>}<button type="button" className="fin-view-movements" onClick={()=>window.dispatchEvent(new Event('finanza:open-movements'))}><span>Ver movimientos</span><ArrowUpRight size={17}/></button></section></>}</div>;
}
