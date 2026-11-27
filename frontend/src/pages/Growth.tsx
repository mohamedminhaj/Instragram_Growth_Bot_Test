import { Clock, Film, Hash, Heart, ImagePlus, Lightbulb, MessageSquareText, Trash2, Users } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Page } from '../components/Layout'
import { Badge, Card, Empty, ErrorBanner, Field, Loading, RealBadge } from '../components/ui'
import { useAccounts } from '../hooks/useAccounts'
import { useFetch } from '../hooks/useFetch'
import { api, errorMessage } from '../services/api'
import type { Account } from '../types'
import { dateShort, fmt, toLocalInput } from '../utils/format'

const ICONS: Record<string, typeof Lightbulb> = {
  format: Film, timing: Clock, hashtags: Hash, captions: MessageSquareText, engagement: Heart,
}

export default function Growth() {
  const { selected, loading } = useAccounts()
  return (
    <Page title="Real Growth" subtitle="Recommendations from your real content performance">
      {loading ? <Loading /> : !selected ? (
        <Card><Empty icon={Users} title="Add an account first"><Link className="btn sm" to="/accounts">Go to Accounts</Link></Empty></Card>
      ) : <GrowthBody account={selected} />}
    </Page>
  )
}

function GrowthBody({ account }: { account: Account }) {
  const rec = useFetch(() => api.recommendations(account.id), [account.id])
  const posts = useFetch(() => api.content(account.id), [account.id])
  const refresh = async () => { await Promise.all([rec.reload(), posts.reload()]) }

  return (
    <>
      <div className="grid cols-3">
        <Card tone="real" title="Recommendations" className="span-2" right={<RealBadge />}>
          <ErrorBanner error={rec.error} />
          {rec.data && !rec.data.ready && <Empty icon={Lightbulb} title="Not enough data yet">{rec.data.message}</Empty>}
          {rec.data?.ready && (
            <div className="stack">
              {rec.data.items.map((it, i) => {
                const Icon = ICONS[it.category] ?? Lightbulb
                return (
                  <div className="rec" key={i}>
                    <div className="ico"><Icon size={16} /></div>
                    <div><h4>{it.title}</h4><p>{it.detail}</p></div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
        <AddPost account={account} onSaved={refresh} />
      </div>

      <Card title={`Posts · @${account.username}`} hint={`${posts.data?.length ?? 0} tracked`}>
        <ErrorBanner error={posts.error} />
        {!posts.data?.length ? <Empty icon={ImagePlus} title="No posts tracked">Add post stats manually, or sync a connected Creator account.</Empty> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Posted</th><th>Type</th><th>Caption</th><th className="num">Likes</th><th className="num">Comments</th><th className="num">Views</th><th>Source</th><th /></tr></thead>
              <tbody>
                {posts.data.map((p) => (
                  <tr key={p.id}>
                    <td>{dateShort(p.posted_at)}</td><td><Badge>{p.media_type}</Badge></td>
                    <td className="clip" title={p.caption ?? ''}>{p.permalink ? <a href={p.permalink} target="_blank" rel="noreferrer">{p.caption || p.post_id}</a> : p.caption || p.post_id}</td>
                    <td className="num">{fmt(p.likes)}</td><td className="num">{fmt(p.comments)}</td><td className="num">{fmt(p.views)}</td>
                    <td><Badge>{p.source}</Badge></td>
                    <td className="num"><button className="btn sm ghost icon" aria-label="Delete post"
                      onClick={async () => { await api.deleteContent(p.id); await refresh() }}><Trash2 size={13} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  )
}

function AddPost({ account, onSaved }: { account: Account; onSaved: () => Promise<void> }) {
  const empty = { post_id: '', media_type: 'IMAGE', caption: '', likes: '', comments: '', views: '', posted_at: toLocalInput() }
  const [f, setF] = useState(empty)
  const [err, setErr] = useState<string | null>(null)
  const set = (k: keyof typeof empty, v: string) => setF((p) => ({ ...p, [k]: v }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    try {
      await api.upsertContent({
        account_id: account.id, post_id: f.post_id || `manual-${Date.now()}`, media_type: f.media_type,
        caption: f.caption || null, likes: Number(f.likes || 0), comments: Number(f.comments || 0), views: Number(f.views || 0),
        posted_at: new Date(f.posted_at).toISOString(),
      })
      setF({ ...empty, posted_at: toLocalInput() })
      await onSaved()
    } catch (x) { setErr(errorMessage(x)) }
  }

  return (
    <Card title="Add post stats" hint="manual">
      <form className="stack" onSubmit={submit}>
        <ErrorBanner error={err} />
        <div className="form-grid">
          <Field label="Type">
            <select className="input" value={f.media_type} onChange={(e) => set('media_type', e.target.value)}>
              <option value="IMAGE">Image</option><option value="REEL">Reel</option>
              <option value="CAROUSEL_ALBUM">Carousel</option><option value="VIDEO">Video</option>
            </select>
          </Field>
          <Field label="Posted at"><input className="input" type="datetime-local" value={f.posted_at} onChange={(e) => set('posted_at', e.target.value)} /></Field>
          <Field label="Caption (include hashtags)" className="full">
            <textarea className="input" rows={3} maxLength={2200} value={f.caption} onChange={(e) => set('caption', e.target.value)} placeholder="Sunset in Kochi #travel #sunset" />
          </Field>
          <Field label="Likes"><input className="input" type="number" min={0} value={f.likes} onChange={(e) => set('likes', e.target.value)} required /></Field>
          <Field label="Comments"><input className="input" type="number" min={0} value={f.comments} onChange={(e) => set('comments', e.target.value)} required /></Field>
          <Field label="Views"><input className="input" type="number" min={0} value={f.views} onChange={(e) => set('views', e.target.value)} /></Field>
          <Field label="Post ID (optional)" hint="Same ID updates the post"><input className="input" value={f.post_id} onChange={(e) => set('post_id', e.target.value)} /></Field>
        </div>
        <button className="btn primary">Save post</button>
      </form>
    </Card>
  )
}
