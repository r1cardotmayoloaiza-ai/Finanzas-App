"use client";

import { createBrowserClient } from "@supabase/ssr";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, PieChart as PieIcon, Plus, TrendingUp, Wallet } from "lucide-react";
import { Area, AreaChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { appConfig } from "../../lib/config";
import {experienceFor} from '../../lib/profile-experience';
import {useExperience} from './experience-context';
import {ExpectedIncomes} from './expected-incomes';

type Account = { id: string; name: string; kind: string };
type Entry = { operation_id: string; account_id: string; amount_cop: number };
type Obligation = {id:string;kind:'payable'|'receivable';description:string};
type ObligationEntry = {obligation_id:string;principal_cop:number};
type Operation = { id: string; kind: string; description: string; occurred_on: string; reverses_id: string | null };
type Category = {id:string;name:string;kind:string};
type Contact = {id:string;name:string};
type ChartRange = "7d" | "30d" | "all";
const format = new Intl.NumberFormat(appConfig.locale, {style:"currency",currency:appConfig.currency,maximumFractionDigits:0});
const accountTypes:Record<string,string>={cash:'Efectivo',bank:'Cuenta bancaria',wallet:'Billetera digital',credit_card:'Tarjeta de crédito'};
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
  const [obligations,setObligations]=useState<Obligation[]|null>(null); const [obligationEntries,setObligationEntries]=useState<ObligationEntry[]>([]);
  const [categories,setCategories]=useState<Category[]>([]);const [contacts,setContacts]=useState<Contact[]>([]);const [detailsAvailable,setDetailsAvailable]=useState(false);
  const [message,setMessage]=useState(""); const [loading,setLoading]=useState(true); const [loadError,setLoadError]=useState(false); const [busy,setBusy]=useState(false);
  const [chartRange, setChartRange] = useState<ChartRange>("30d");
  const pendingMovement=useRef<{signature:string;key:string}|null>(null);
  const movementLock=useRef(false);
  const loadVersion=useRef(0);
  const load=useCallback(async()=>{const version=++loadVersion.current;setLoading(true);setLoadError(false);setMessage("");const db=supabase.schema('finanza_core');
    setObligations(null);const spaces=await db.from('workspaces').select('id').order('created_at').limit(1);
    if(version!==loadVersion.current)return;
    if(spaces.error){setMessage('No fue posible cargar tu espacio. Inténtalo nuevamente.');setLoadError(true);setLoading(false);return;}
    const id=spaces.data?.[0]?.id as string|undefined; if(!id){setWorkspace('');setLoading(false);return;} setWorkspace(id);
    const [cat,con,detail]=await Promise.all([db.from('categories').select('id,name,kind').eq('workspace_id',id).order('name').limit(1000),db.from('contacts').select('id,name').eq('workspace_id',id).eq('archived',false).order('name').limit(1000),db.from('operation_details').select('operation_id').limit(0)]);
    if(version!==loadVersion.current)return;setCategories((cat.data||[]) as Category[]);setContacts((con.data||[]) as Contact[]);setDetailsAvailable(!cat.error&&!con.error&&!detail.error);
    const ac:Account[]=[];let accountsError=false;
    for(let offset=0;;offset+=500){const page=await db.from('accounts').select('id,name,kind').eq('workspace_id',id).eq('archived',false).order('id').range(offset,offset+499);if(version!==loadVersion.current)return;if(page.error){accountsError=true;break}ac.push(...(page.data as Account[]));if(page.data.length<500)break}
    const op=await db.from('operations').select('id,kind,description,occurred_on,reverses_id').eq('workspace_id',id).order('occurred_on',{ascending:false}).order('created_at',{ascending:false}).limit(200);
    if(version!==loadVersion.current)return;
    if(accountsError||op.error){setMessage('No fue posible cargar tus cuentas o movimientos.');setLoadError(true);setLoading(false);return;}
    const all:Entry[]=[]; let offset=0; let readError=false;
    while(true){const page=await db.from('entries').select('operation_id,account_id,amount_cop').eq('workspace_id',id).order('id').range(offset,offset+499);if(version!==loadVersion.current)return;if(page.error){readError=true;break;}all.push(...(page.data as Entry[]));if(page.data.length<500)break;offset+=500;}
    if(readError){setMessage('No fue posible calcular los saldos completos.');setLoadError(true);setLoading(false);return;}
    setAccounts(ac);setOperations(op.data as Operation[]);setEntries(all);
    const debts:Obligation[]=[];const debtEntries:ObligationEntry[]=[];let debtError=false;
    for(let offset=0;;offset+=500){const page=await db.from('obligations').select('id,kind,description').eq('workspace_id',id).order('id').range(offset,offset+499);if(version!==loadVersion.current)return;if(page.error){debtError=true;break}debts.push(...(page.data as Obligation[]));if(page.data.length<500)break}
    if(!debtError)for(let offset=0;;offset+=500){const page=await db.from('obligation_entries').select('obligation_id,principal_cop').eq('workspace_id',id).order('id').range(offset,offset+499);if(version!==loadVersion.current)return;if(page.error){debtError=true;break}debtEntries.push(...(page.data as ObligationEntry[]));if(page.data.length<500)break}
    if(!debtError){setObligations(debts);setObligationEntries(debtEntries)}setLoading(false);
  },[supabase]);
  useEffect(()=>{void load();const handler=()=>void load();window.addEventListener('finanza:refresh',handler);return()=>{++loadVersion.current;window.removeEventListener('finanza:refresh',handler)}},[load]);
  async function createWorkspace(){setBusy(true);const r=await supabase.schema('finanza_core').rpc('create_workspace',{p_name:'Mis finanzas'});if(r.error)setMessage('No fue posible crear el espacio.');else{await load();window.dispatchEvent(new Event('finanza:refresh'));}setBusy(false);}
  async function createAccount(form:FormData){const name=String(form.get('name')||'').trim();const kind=String(form.get('account_kind')||'');if(!name||!['cash','bank','wallet','credit_card'].includes(kind))return;setBusy(true);const r=await supabase.schema('finanza_core').rpc('create_account',{p_workspace:workspace,p_name:name,p_kind:kind});if(r.error)setMessage('No fue posible crear la cuenta.');else{await load();window.dispatchEvent(new Event('finanza:refresh'));}setBusy(false);}
  async function addMovement(form:FormData){
    if(movementLock.current)return;
    const amount=Number(form.get('amount'));const description=String(form.get('description')||'').trim();const account=String(form.get('account')||'');const kind=String(form.get('kind')||'');const date=String(form.get('date')||'');
    if(!Number.isSafeInteger(amount)||amount<=0||!description||!account||!date||!['income','expense'].includes(kind)){setMessage('Completa los datos con un valor entero positivo.');return;}
    movementLock.current=true;setBusy(true);
    try{const category=String(form.get('category')||'')||null;const contact=String(form.get('contact')||'')||null;const notes=String(form.get('notes')||'').trim()||null;const source=String(form.get('source')||'').trim()||null;const receipt=String(form.get('receipt')||'').trim()||null;
      if((category||contact||notes||source||receipt)&&!detailsAvailable){setMessage('No se pueden guardar los detalles en este entorno.');return;}
      if(source&&kind!=='income'){setMessage('La fuente solo se utiliza para ingresos.');return;}if(category&&categories.find(c=>c.id===category)?.kind!==kind){setMessage('Selecciona una categoría del mismo tipo que el movimiento.');return;}
      const signature=JSON.stringify([workspace,kind,account,amount,date,description,category,contact,notes,source,receipt]);if(pendingMovement.current?.signature!==signature)pendingMovement.current={signature,key:crypto.randomUUID()};
      const base={p_workspace:workspace,p_key:pendingMovement.current.key,p_kind:kind,p_account:account,p_amount:amount,p_date:date,p_description:description};
      const r=detailsAvailable?await supabase.schema('finanza_core').rpc('post_detailed_movement',{...base,p_category:category,p_contact:contact,p_source:source,p_notes:notes,p_receipt:receipt}):await supabase.schema('finanza_core').rpc('post_operation',base);
      if(r.error)setMessage('No se pudo registrar el movimiento. Comprueba tus datos y reintenta.');else{pendingMovement.current=null;await load();window.dispatchEvent(new Event('finanza:refresh'));}
    }catch{setMessage('No se pudo confirmar el resultado. Reintenta con los mismos datos para evitar duplicados.');}finally{movementLock.current=false;setBusy(false);}
  }

  const liquidAccounts = useMemo(() => accounts.filter((a) => a.kind !== "credit_card"), [accounts]);
  const accountBalances = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of entries) {
      map.set(e.account_id, (map.get(e.account_id) || 0) + Number(e.amount_cop));
    }
    return map;
  }, [entries]);
  const accountBalance = useCallback((id: string) => accountBalances.get(id) || 0, [accountBalances]);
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
      if (op.kind !== "income" && op.kind !== "expense") continue;
      if (cutoff && op.occurred_on < cutoff) continue;
      const amount = opTotals.get(op.id) || 0;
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
  }, [operations, entries, chartRange, liquidAccounts, accountBalances]);

  if(loading)return <div className="fin-loading" role="status">Preparando tu espacio financiero…</div>;
  if(loadError)return <div className="fin-panel" role="alert"><p>{message}</p><button className="fin-primary" onClick={()=>void load()}>Reintentar</button></div>;

  const obligationTotals=obligations?.map(o=>({...o,balance:obligationEntries.filter(e=>e.obligation_id===o.id).reduce((sum,e)=>sum+Number(e.principal_cop),0)}))||[];
  const totalReceivable = obligationTotals.filter((o) => o.kind === "receivable").reduce((sum, o) => sum + o.balance, 0);
  const totalPayable = obligationTotals.filter((o) => o.kind === "payable").reduce((sum, o) => sum + o.balance, 0);
  const recentOps = operations.slice(0, 20);
  const names:Record<string,string>={income:"Ingreso",expense:"Gasto",transfer:"Transferencia",reversal:"Reversión",loan_received:"Préstamo recibido",loan_given:"Dinero prestado",loan_repayment:"Abono recibido",debt_payment:"Abono a deuda",adjustment_in:"Ajuste positivo",adjustment_out:"Ajuste negativo"};

  return <div className="fin-dashboard">{message&&<p className="fin-alert" role="alert">{message}</p>}{!workspace?<section className="fin-panel fin-empty"><span className="fin-eyebrow">EMPECEMOS</span><h2>Un espacio para tus finanzas</h2><p>Crea tu espacio para comenzar a organizar tus cuentas.</p><button className="fin-primary" disabled={busy} onClick={createWorkspace}>Crear mi espacio <Plus size={17}/></button></section>:<>
    <div className="fin-overview">
      <section className="fin-balance">
        <div className="fin-balance-top">
          <span>{profile?.completed ? `${profile.primary_profile.toLocaleUpperCase('es')} · SALDO LÍQUIDO` : 'TU SALDO LÍQUIDO'}</span>
          <Wallet size={22}/>
        </div>
        <strong className="fin-money">{format.format(liquid)}</strong>
        <p>{experience.title}. Suma de cuentas líquidas, incluidas las reservas; no incluye tarjetas ni compromisos.</p>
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

      <section className="fin-quick" id="registrar"><span className="fin-eyebrow">REGISTRO RÁPIDO</span><h2>¿Qué pasó hoy?</h2><p>Registra un ingreso o gasto en unos pasos.</p><form action={addMovement} className="fin-form"><div className="fin-two"><label>Tipo<select name="kind"><option value="expense">Gasto</option><option value="income">Ingreso</option></select></label><label>Valor en pesos<input name="amount" type="number" inputMode="numeric" min="1" step="1" placeholder="0" required/></label></div><label>Concepto<input name="description" required maxLength={500} placeholder={`Ej. ${experience.categories[0]}`}/></label><label>Fecha<input name="date" type="date" required defaultValue={bogotaToday()} max={bogotaToday()}/></label><label>Cuenta<select name="account" required defaultValue=""><option value="" disabled>Selecciona una cuenta</option>{liquidAccounts.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select></label>{detailsAvailable?<details><summary>Agregar categoría, contacto o detalles</summary><div className="fin-form"><label>Categoría<select name="category" defaultValue=""><option value="">Sin categoría</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name} · {c.kind==='income'?'Ingreso':'Gasto'}</option>)}</select></label><label>Contacto<select name="contact" defaultValue=""><option value="">Sin contacto</option>{contacts.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Fuente (solo ingresos)<input name="source" maxLength={120}/></label><label>Observaciones<textarea name="notes" maxLength={1000}/></label><label>Referencia del comprobante<input name="receipt" maxLength={200}/></label></div></details>:<small>La asociación de categorías y contactos aún no está disponible en este entorno.</small>}<button className="fin-primary" disabled={busy||liquidAccounts.length===0}>{busy?"Guardando…":"Guardar movimiento"} <ArrowUpRight size={17}/></button>{liquidAccounts.length===0&&<small>Crea una cuenta para registrar movimientos.</small>}</form></section>
    </div>

    <div className="fin-charts-grid">
      <section className="fin-panel fin-chart-card" aria-label="Flujo financiero dinámico">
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
                <Area type="monotone" dataKey="ingresos" stroke="#2576ff" strokeWidth={2.6} fill="url(#finIncomeGrad)" />
                <Area type="monotone" dataKey="gastos" stroke="#18d49e" strokeWidth={2.6} fill="url(#finExpenseGrad)" />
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

    <ExpectedIncomes url={url} publicKey={publicKey} workspace={workspace} accounts={accounts}/>
    <section className="fin-panel fin-obligations"><span className="fin-eyebrow">SALDOS DEL LIBRO</span><h2>Mis obligaciones</h2>{obligations===null?<p role="status">No fue posible cargar los saldos de obligaciones.</p>:<div className="fin-context-grid">{(['receivable','payable'] as const).map(kind=><div key={kind}><h3>{kind==='receivable'?'Cuentas por cobrar':'Cuentas por pagar'}</h3><strong className="fin-money">{format.format(kind==='receivable'?totalReceivable:totalPayable)}</strong><p>{obligationTotals.filter(o=>o.kind===kind&&o.balance>0).length} registros con saldo</p></div>)}</div>}<small>La fecha de pago y las reservas aún no están disponibles; estos saldos no se descuentan automáticamente del disponible.</small></section>
    <div className="fin-columns"><section className="fin-panel" id="movimientos"><div className="fin-section-head"><div><span className="fin-eyebrow">TU ACTIVIDAD</span><h2>Últimos movimientos</h2></div><ArrowLeftRightIcon/></div>{recentOps.length===0?<div className="fin-empty"><p>Aún no hay movimientos. Los que registres aparecerán aquí.</p></div>:<ul className="fin-list">{recentOps.map(o=><li key={o.id}><span className="fin-list-icon">{o.kind==="income"?<ArrowDownLeft size={18}/>:<ArrowUpRight size={18}/>}</span><span><strong>{o.description}</strong><small>{names[o.kind]||o.kind}</small></span><time>{o.occurred_on}</time></li>)}</ul>}</section><section className="fin-panel" id="cuentas"><div className="fin-section-head"><div><span className="fin-eyebrow">TU DINERO</span><h2>Mis cuentas</h2></div><Wallet size={20}/></div>{accounts.length===0?<p className="fin-muted">Aún no tienes cuentas. Crea una para empezar.</p>:<ul className="fin-account-list">{accounts.map(a=><li key={a.id}><span className="fin-account-icon"><Wallet size={17}/></span><span><strong>{a.name}</strong><small>{accountTypes[a.kind]||"Cuenta"}</small></span><b className="fin-money">{format.format(accountBalance(a.id))}</b></li>)}</ul>}<form action={createAccount} className="fin-create-account"><label htmlFor="new-account">Nueva cuenta</label><label>Tipo de cuenta<select name="account_kind" defaultValue="cash"><option value="cash">Efectivo</option><option value="bank">Cuenta bancaria</option><option value="wallet">Billetera digital</option><option value="credit_card">Tarjeta de crédito</option></select></label><div><input id="new-account" name="name" required maxLength={120} placeholder="Nombre de la cuenta"/><button aria-label="Crear cuenta" disabled={busy}><Plus size={19}/></button></div></form></section></div></>}</div>;
}

function ArrowLeftRightIcon(){return <span className="fin-section-icon"><ArrowUpRight size={18}/></span>}
