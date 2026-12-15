import { FormEvent, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { db } from './lib'
import { MyOrders } from './Orders'

export type Addr = { id: string; name: string; phone: string; line1: string; street: string; city: string; state: string; pin: string; country: string; is_default: boolean }
const fields: [string, string, string?][] = [['name', 'Full name'], ['phone', 'Mobile number (10 digits)', '[6-9][0-9]{9}'], ['line1', 'House or apartment'], ['street', 'Street address'], ['city', 'City'], ['state', 'State'], ['pin', 'PIN code', '[1-9][0-9]{5}'], ['country', 'Country']]

export function useSession() {
  const [s, setS] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    db.auth.getSession().then(({ data }) => setS(data.session))
    const { data } = db.auth.onAuthStateChange((_e, x) => setS(x))
    return () => data.subscription.unsubscribe()
  }, [])
  return s
}

export function Account() {
  const session = useSession()
  const go = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next') === '/checkout' ? '/checkout' : null // allow-list: no open redirects
  useEffect(() => { if (session && next) go(next, { replace: true }) }, [session, next])
  if (session === undefined || (session && next)) return <p className="p-10 text-center">Loading…</p>
  return session ? <Profile uid={session.user.id} email={session.user.email ?? ''} /> : <Entry next={next} />
}

export function AddressForm({ first, onSaved, onCancel }: { first: boolean; onSaved: () => void; onCancel: () => void }) {
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true); setMsg('')
    const { error } = await db.from('addresses').insert({ ...Object.fromEntries(fields.map(([n]) => [n, String(f.get(n)).trim()])), is_default: first })
    setBusy(false)
    if (error) setMsg(error.message); else onSaved()
  }
  return <form onSubmit={save} className="space-y-3">
    {fields.map(([n, ph, pat]) => <input key={n} name={n} placeholder={ph} pattern={pat} defaultValue={n === 'country' ? 'India' : ''} required />)}
    <div className="flex gap-4"><button className="btn" disabled={busy}>Save address</button><button type="button" className="underline" onClick={onCancel}>Cancel</button></div>
    <p role="alert" className="text-sm">{msg}</p>
  </form>
}

function Entry({ next }: { next: string | null }) {
  const [up, setUp] = useState(false)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget), email = String(f.get('email')).trim(), password = String(f.get('password'))
    setMsg('')
    if (up && password.length < 8) return setMsg('Use at least 8 characters.')
    setBusy(true)
    if (!up) {
      const { error } = await db.auth.signInWithPassword({ email, password })
      if (error) setMsg(error.message)
    } else {
      const { data, error } = await db.auth.signUp({ email, password, options: { data: { full_name: String(f.get('name')).trim() }, emailRedirectTo: `${location.origin}/account${next ? `?next=${encodeURIComponent(next)}` : ''}` } })
      if (error) setMsg(error.message)
      else if (!data.session) setMsg('Check your email to confirm your account, then sign in.')
    }
    setBusy(false)
  }
  return <form onSubmit={submit} className="max-w-sm mx-auto px-6 py-20 space-y-5">
    <h1 className="font-display text-3xl">{up ? 'Create account' : 'Sign in'}</h1>
    {next && <p className="text-sm">Sign in or register to continue to checkout. Your cart is saved.</p>}
    {up && <input name="name" placeholder="Full name" required />}
    <input name="email" type="email" placeholder="Email" autoComplete="email" required />
    <input name="password" type="password" placeholder="Password" autoComplete={up ? 'new-password' : 'current-password'} required />
    <button className="btn w-full" disabled={busy}>{busy ? 'Please wait…' : up ? 'Register' : 'Sign in'}</button>
    <p role="alert" className="text-sm">{msg}</p>
    <button type="button" className="underline" onClick={() => { setUp(!up); setMsg('') }}>{up ? 'I already have an account' : 'Create an account'}</button>
  </form>
}

function Profile({ uid, email }: { uid: string; email: string }) {
  const [prof, setProf] = useState<{ full_name: string; phone: string } | null>(null)
  const [addrs, setAddrs] = useState<Addr[]>([])
  const [msg, setMsg] = useState('')
  const [adding, setAdding] = useState(false)
  async function load() {
    const [p, a] = await Promise.all([db.from('profiles').select('full_name,phone').eq('id', uid).maybeSingle(), db.from('addresses').select('*').order('created_at')])
    if (p.error || a.error) return setMsg('Could not load your account. Please refresh.')
    setProf(p.data ?? { full_name: '', phone: '' }); setAddrs((a.data ?? []) as Addr[])
  }
  useEffect(() => { load() }, [uid])
  async function run(job: PromiseLike<{ error: { message: string } | null }>, ok = '') {
    const { error } = await job
    setMsg(error ? error.message : ok)
    if (!error) load()
    return !error
  }
  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    run(db.from('profiles').update({ full_name: String(f.get('full_name')).trim(), phone: String(f.get('phone')).trim() }).eq('id', uid), 'Saved.')
  }
  async function makeDefault(id: string) {
    if (await run(db.from('addresses').update({ is_default: false }).eq('user_id', uid))) run(db.from('addresses').update({ is_default: true }).eq('id', id))
  }
  if (!prof) return <p className="p-10 text-center" role="alert">{msg || 'Loading…'}</p>
  return <main className="max-w-xl mx-auto px-5 py-12 space-y-10">
    <div className="flex justify-between items-end"><h1 className="font-display text-3xl">Account</h1><button className="underline" onClick={() => db.auth.signOut()}>Sign out</button></div>
    <form onSubmit={saveProfile} className="space-y-4">
      <p>{email}</p>
      <input name="full_name" placeholder="Full name" defaultValue={prof.full_name} />
      <input name="phone" placeholder="Phone" defaultValue={prof.phone} />
      <button className="btn">Save profile</button>
    </form>
    <section className="space-y-4"><h2 className="font-display text-2xl">Delivery addresses</h2>
      {!addrs.length && !adding && <p>No saved addresses yet.</p>}
      {addrs.map(a => <div key={a.id} className="border-b border-black/10 pb-4">
        <p>{a.name}{a.is_default && ' (default)'}</p>
        <p className="text-sm">{a.line1}, {a.street}, {a.city}, {a.state} {a.pin}, {a.country}. {a.phone}</p>
        <div className="flex gap-5 underline text-sm mt-2">{!a.is_default && <button onClick={() => makeDefault(a.id)}>Make default</button>}
          <button onClick={() => confirm('Delete this address?') && run(db.from('addresses').delete().eq('id', a.id))}>Delete</button></div></div>)}
      {adding ? <AddressForm first={!addrs.length} onSaved={() => { setAdding(false); setMsg('Address saved.'); load() }} onCancel={() => setAdding(false)} /> : <button className="btn" onClick={() => setAdding(true)}>Add address</button>}
    </section>
    <MyOrders />
    <p role="status">{msg}</p>
  </main>
}
