export type AccountType = 'personal' | 'creator' | 'business'
export type GrowthCurve = 'linear' | 'exponential' | 'logistic' | 'random_walk'
export type TaskType = 'sync_account' | 'run_analytics' | 'run_simulation_step' | 'publish_reminder'

export interface Account {
  id: number
  username: string
  account_type: AccountType
  connection_mode: 'manual' | 'api'
  ig_user_id: string | null
  is_api_connected: boolean
  last_synced_at: string | null
  last_sync_error: string | null
  created_at: string
  latest_follower_count: number | null
}

export interface FollowerMetric {
  id: number
  account_id: number
  follower_count: number
  following_count: number | null
  media_count: number | null
  source: string
  recorded_at: string
}

export interface ContentMetric {
  id: number
  account_id: number
  post_id: string
  media_type: string
  caption: string | null
  permalink: string | null
  likes: number
  comments: number
  views: number
  source: string
  posted_at: string
}

export interface SimulationRun {
  id: number
  name: string
  starting_count: number
  target_count: number
  current_count: number
  total_steps: number
  steps_done: number
  growth_curve: GrowthCurve
  volatility: number
  churn_rate: number
  seed: number | null
  status: 'running' | 'stopped' | 'completed'
  started_at: string
  ended_at: string | null
}

export interface SimulatedMetric {
  step: number
  follower_count: number
  gained: number
  lost: number
  recorded_at: string
}

export interface SimulationRunDetail extends SimulationRun {
  metrics: SimulatedMetric[]
}

export interface SimulationStartBody {
  name: string
  starting_count: number
  target_count: number
  total_steps: number
  growth_curve: GrowthCurve
  volatility: number
  churn_rate: number
  seed?: number | null
  instant: boolean
}

export interface Task {
  id: number
  task_type: TaskType
  title: string
  payload: Record<string, unknown>
  status: 'pending' | 'running' | 'done' | 'failed' | 'cancelled'
  scheduled_at: string
  repeat_minutes: number | null
  last_run_at: string | null
  created_at: string
}

export interface ActivityLog {
  id: number
  task_id?: number | null
  level: string
  category: string
  message: string
  created_at: string
}

export interface Dashboard {
  real: {
    account_id: number
    username: string
    account_type: AccountType
    connection_mode: string
    is_api_connected: boolean
    followers: number | null
    delta_7d: number | null
    history: { recorded_at: string; follower_count: number }[]
    last_synced_at: string | null
  } | null
  simulation: {
    running_count: number
    latest_run: {
      id: number
      name: string
      status: string
      followers: number
      starting_count: number
      target_count: number
      steps_done: number
      total_steps: number
      history: { step: number; follower_count: number }[]
    } | null
  }
  accounts_count: number
  pending_tasks: number
  scheduler: { running: boolean; jobs: { id: string; next_run: string | null }[] }
  recent_activity: ActivityLog[]
}

export interface EngagementBucket { avg_engagement: number; posts: number }

export interface Analytics {
  summary: {
    post_count: number
    followers: number | null
    avg_likes: number
    avg_comments: number
    avg_engagement_rate: number | null
    by_media_type: { media_type: string; count: number; avg_engagement: number }[]
    top_posts: {
      post_id: string
      media_type: string
      caption: string
      permalink: string | null
      likes: number
      comments: number
      engagement_rate: number | null
      posted_at: string
    }[]
  }
  growth: { delta_7d: number | null; delta_30d: number | null }
  posting_times: {
    by_weekday: ({ day: string } & EngagementBucket)[]
    by_hour: ({ hour: number } & EngagementBucket)[]
  }
  hashtags: { hashtag: string; uses: number; avg_engagement: number }[]
  caption_lengths: ({ bucket: string } & EngagementBucket)[]
}

export interface Recommendations {
  ready: boolean
  message: string
  items: { category: string; title: string; detail: string }[]
  hashtags?: Analytics['hashtags']
}
