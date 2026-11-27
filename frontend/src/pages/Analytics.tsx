import { BarChart3, Heart, MessageCircle, Percent, TrendingUp, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import BarMini from '../components/BarMini'
import { Page } from '../components/Layout'
import StatCard from '../components/StatCard'
import { Badge, Card, Empty, ErrorBanner, Loading, RealBadge } from '../components/ui'
import { useAccounts } from '../hooks/useAccounts'
import { useFetch } from '../hooks/useFetch'
import { api } from '../services/api'
import type { Account } from '../types'
import { dateShort, fmt, signed } from '../utils/format'

export default function Analytics() {
  const { selected, loading } = useAccounts()
  return (
    <Page title="Analytics" subtitle="Engagement and content performance — real data only">
      {loading ? <Loading /> : !selected ? (
        <Card><Empty icon={Users} title="Add an account first"><Link className="btn sm" to="/accounts">Go to Accounts</Link></Empty></Card>
      ) : <Body account={selected} />}
    </Page>
  )
}

function Body({ account }: { account: Account }) {
  const { data: a, error, loading } = useFetch(() => api.analytics(account.id), [account.id])
  if (loading && !a) return <Loading />
  if (!a) return <ErrorBanner error={error} />
  const s = a.summary
  const d30 = a.growth.delta_30d

  return (
    <>
      <ErrorBanner error={error} />
      <div className="grid cols-4">
        <StatCard tone="real" icon={Users} label="Real followers" value={fmt(s.followers)} badge={<RealBadge />}
          foot={<>30-day change <span className={d30 == null ? '' : d30 >= 0 ? 'up' : 'down'}>{signed(d30)}</span></>} />
        <StatCard tone="real" icon={Percent} label="Avg engagement rate" value={s.avg_engagement_rate == null ? '—' : `${s.avg_engagement_rate}%`}
          foot="(likes + comments) ÷ followers" />
        <StatCard tone="real" icon={Heart} label="Avg likes / post" value={fmt(s.avg_likes)} foot={`${s.post_count} posts`} />
        <StatCard tone="real" icon={MessageCircle} label="Avg comments / post" value={fmt(s.avg_comments)} foot={`${s.post_count} posts`} />
      </div>

      {s.post_count === 0 ? (
        <Card><Empty icon={BarChart3} title="No posts to analyse">Add post stats on the <Link to="/growth" className="up">Growth</Link> page or sync via the API.</Empty></Card>
      ) : (
        <>
          <div className="grid cols-3">
            <Card title="By format" hint="avg interactions"><BarMini data={s.by_media_type} x="media_type" y="avg_engagement" /></Card>
            <Card title="By weekday" hint="avg interactions"><BarMini data={a.posting_times.by_weekday} x="day" y="avg_engagement" /></Card>
            <Card title="By caption length" hint="avg interactions"><BarMini data={a.caption_lengths} x="bucket" y="avg_engagement" /></Card>
          </div>
          <Card title="By posting hour (UTC)" hint="avg interactions">
            <BarMini data={a.posting_times.by_hour} x="hour" y="avg_engagement" height={180} />
          </Card>
          <div className="grid cols-2">
            <Card title="Top posts" right={<TrendingUp size={16} className="muted" />}>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Post</th><th>Type</th><th className="num">Likes</th><th className="num">Comments</th><th className="num">ER</th></tr></thead>
                  <tbody>
                    {s.top_posts.map((p) => (
                      <tr key={p.post_id}>
                        <td className="clip" title={p.caption}>{p.permalink ? <a href={p.permalink} target="_blank" rel="noreferrer">{p.caption || p.post_id}</a> : p.caption || p.post_id}
                          <div className="muted small">{dateShort(p.posted_at)}</div></td>
                        <td><Badge>{p.media_type}</Badge></td>
                        <td className="num">{fmt(p.likes)}</td><td className="num">{fmt(p.comments)}</td>
                        <td className="num">{p.engagement_rate == null ? '—' : `${p.engagement_rate}%`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
            <Card title="Hashtag performance">
              {a.hashtags.length === 0 ? <Empty icon={BarChart3} title="No hashtags found in captions" /> : (
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Hashtag</th><th className="num">Uses</th><th className="num">Avg interactions</th></tr></thead>
                    <tbody>
                      {a.hashtags.map((h) => (
                        <tr key={h.hashtag}><td>{h.hashtag}</td><td className="num">{h.uses}</td><td className="num">{fmt(h.avg_engagement)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </>
  )
}
